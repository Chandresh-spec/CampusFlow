"""
Tests for Student ID + Email OTP JWT authentication, token rotation/revocation,
resend cooldowns, email-send limits, brute-force lockouts, and multi-ID
same-device / same-IP anti-abuse rate limiting.
"""

import re
import pytest
from httpx import AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.models.user import User
from app.services import auth_service, email_service, otp_service, rate_limiter


def _extract_otp(body: str) -> str:
    match = re.search(r"\b(\d{6})\b", body)
    assert match, f"No 6-digit OTP found in email body: {body}"
    return match.group(1)


@pytest.fixture(autouse=True)
def reset_limits_and_capture_emails(monkeypatch):
    """Reset in-memory rate limits and capture outgoing OTP emails per test."""
    rate_limiter.clear_all_in_memory()
    with otp_service._mem_lock:
        otp_service._in_mem_store.clear()
        otp_service._in_mem_counters.clear()

    sent_emails = []

    async def fake_send_email(to: str, subject: str, body: str) -> bool:
        sent_emails.append({"to": to, "subject": subject, "body": body})
        return True

    monkeypatch.setattr(email_service, "send_email", fake_send_email)
    yield sent_emails


@pytest.mark.asyncio
async def test_student_register_login_with_student_id_and_jwt_rotation(
    async_client: AsyncClient,
    db_session: AsyncSession,
    reset_limits_and_capture_emails,
):
    sent = reset_limits_and_capture_emails
    headers = {"X-Device-Id": "device-uuid-alpha-123456"}

    # 1. Register using Student ID (USN), email, password
    reg_res = await async_client.post(
        "/api/register/",
        json={
            "username": "jwt_student_one",
            "email": "jwt.one@example.com",
            "password": "StrongPassword!123",
            "role": "student",
            "usn": "1ms22cs701",
            "sem": 4,
        },
        headers=headers,
    )
    assert reg_res.status_code == 201, reg_res.text
    reg_data = reg_res.json()
    assert reg_data["requires_verification"] is True
    assert reg_data["student_id"] == "1MS22CS701"
    assert reg_data["resend_after"] > 0
    assert len(sent) == 1
    assert sent[0]["to"] == "jwt.one@example.com"
    reg_otp = _extract_otp(sent[0]["body"])

    # 2. Verify registration email -> NO JWT tokens issued; redirects to /login
    ver_res = await async_client.post(
        "/api/verify-register/",
        json={"email": "jwt.one@example.com", "otp": reg_otp},
        headers=headers,
    )
    assert ver_res.status_code == 201, ver_res.text
    ver_data = ver_res.json()
    assert "tokens" not in ver_data
    assert ver_data.get("redirect_to") == "/login"
    assert ver_data["user"]["email_verified"] is True

    # 3. Login using Student ID (case-insensitive) + password -> OTP emailed to registered email
    login_res = await async_client.post(
        "/api/login/",
        json={"student_id": "1ms22cs701", "password": "StrongPassword!123"},
        headers=headers,
    )
    assert login_res.status_code == 200, login_res.text
    login_data = login_res.json()
    assert login_data["requires_otp"] is True
    assert login_data["student_id"] == "1MS22CS701"
    assert len(sent) == 2
    assert sent[1]["to"] == "jwt.one@example.com"
    login_otp = _extract_otp(sent[1]["body"])

    # 4. Immediate resend is blocked by cooldown (429 + Retry-After)
    resend_res = await async_client.post(
        "/api/resend-login-otp/",
        json={"user_id": login_data["user_id"]},
        headers=headers,
    )
    assert resend_res.status_code == 429
    assert int(resend_res.headers.get("Retry-After", "0")) > 0

    # 5. Verify login OTP -> real JWT access + refresh tokens
    verify_login_res = await async_client.post(
        "/api/verify-login-otp/",
        json={"user_id": login_data["user_id"], "otp": login_otp},
        headers=headers,
    )
    assert verify_login_res.status_code == 200, verify_login_res.text
    login_tokens = verify_login_res.json()["tokens"]

    # 6. Refresh token rotation: old refresh token cannot be reused
    refresh_res = await async_client.post(
        "/api/auth/refresh/",
        json={"refresh": login_tokens["refresh"]},
        headers=headers,
    )
    assert refresh_res.status_code == 200, refresh_res.text
    rotated_refresh = refresh_res.json()["refresh"]
    assert rotated_refresh != login_tokens["refresh"]

    reuse_old_res = await async_client.post(
        "/api/auth/refresh/",
        json={"refresh": login_tokens["refresh"]},
        headers=headers,
    )
    assert reuse_old_res.status_code == 401

    # 7. Logout revokes the rotated refresh token
    logout_res = await async_client.post(
        "/api/auth/logout/",
        json={"refresh": rotated_refresh},
        headers=headers,
    )
    assert logout_res.status_code == 200

    after_logout_res = await async_client.post(
        "/api/auth/refresh/",
        json={"refresh": rotated_refresh},
        headers=headers,
    )
    assert after_logout_res.status_code == 401

    # Ensure test user persisted cleanly with USN
    u = (await db_session.execute(select(User).where(User.email == "jwt.one@example.com"))).scalar_one()
    assert u.profile.usn == "1MS22CS701"


@pytest.mark.asyncio
async def test_multi_id_same_device_blocked(async_client: AsyncClient):
    s = get_settings()
    same_device = {"X-Device-Id": "device-abuse-check-99999"}
    # Max distinct IDs per device is 3 by default
    for i in range(s.RATE_LIMIT_DISTINCT_IDS_PER_DEVICE_MAX):
        res = await async_client.post(
            "/api/login/",
            json={"student_id": f"FAKE-ID-00{i}", "password": "WrongPassword!"},
            headers=same_device,
        )
        assert res.status_code == 401, f"Expected 401 on attempt {i+1}, got {res.status_code}"

    # Next distinct Student ID from the SAME device must be blocked with 429
    blocked = await async_client.post(
        "/api/login/",
        json={"student_id": "FAKE-ID-999", "password": "WrongPassword!"},
        headers=same_device,
    )
    assert blocked.status_code == 429
    assert "device" in blocked.json()["detail"].lower()
    assert int(blocked.headers.get("Retry-After", "0")) > 0


@pytest.mark.asyncio
async def test_multi_id_same_ip_blocked_across_devices(async_client: AsyncClient):
    s = get_settings()
    # Different device IDs, same IP
    for i in range(s.RATE_LIMIT_DISTINCT_IDS_PER_IP_MAX):
        res = await async_client.post(
            "/api/login/",
            json={"student_id": f"IP-SPRAY-00{i}", "password": "WrongPassword!"},
            headers={
                "X-Device-Id": f"distinct-device-{i}-abcdefgh",
                "X-Forwarded-For": "203.0.113.42",
            },
        )
        assert res.status_code == 401

    blocked = await async_client.post(
        "/api/login/",
        json={"student_id": "IP-SPRAY-999", "password": "WrongPassword!"},
        headers={
            "X-Device-Id": "distinct-device-99-abcdefgh",
            "X-Forwarded-For": "203.0.113.42",
        },
    )
    assert blocked.status_code == 429
    assert "ip" in blocked.json()["detail"].lower()


@pytest.mark.asyncio
async def test_failed_password_lockout_and_otp_attempt_limit(
    async_client: AsyncClient,
    student_user: User,
    reset_limits_and_capture_emails,
):
    sent = reset_limits_and_capture_emails
    s = get_settings()
    headers = {"X-Device-Id": "device-lockout-test-12345", "X-Forwarded-For": "198.51.100.10"}

    # Exhaust failed password attempts for same account + IP
    for _ in range(s.RATE_LIMIT_LOGIN_ACCOUNT_IP_MAX):
        res = await async_client.post(
            "/api/login/",
            json={"student_id": student_user.profile.usn, "password": "bad-password"},
            headers=headers,
        )
        assert res.status_code == 401

    locked = await async_client.post(
        "/api/login/",
        json={"student_id": student_user.profile.usn, "password": "Secret123!"},
        headers=headers,
    )
    assert locked.status_code == 429
    assert int(locked.headers.get("Retry-After", "0")) > 0

    # From a fresh IP/device, valid password succeeds and triggers OTP email
    fresh_headers = {"X-Device-Id": "device-otp-cap-12345678", "X-Forwarded-For": "198.51.100.20"}
    ok = await async_client.post(
        "/api/login/",
        json={"student_id": student_user.profile.usn, "password": "Secret123!"},
        headers=fresh_headers,
    )
    assert ok.status_code == 200
    assert len(sent) == 1

    # Exhaust OTP verify attempts with wrong codes
    for attempt in range(s.OTP_MAX_VERIFY_ATTEMPTS):
        bad_otp = await async_client.post(
            "/api/verify-login-otp/",
            json={"user_id": student_user.id, "otp": "000000"},
            headers=fresh_headers,
        )
        if attempt < s.OTP_MAX_VERIFY_ATTEMPTS - 1:
            assert bad_otp.status_code in (400, 429)
        else:
            assert bad_otp.status_code == 429
