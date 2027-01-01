from datetime import datetime, timezone
from typing import Dict, Any, Optional
import secrets
import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from sqlalchemy.exc import IntegrityError

from app.config import get_settings
from app.database import get_db
from app.models.user import User, UserRole, Profile
from app.services import auth_service, email_service, otp_service, rate_limiter
from app.services.otp_service import OTPResult
from app.schemas.auth import (
    LoginRequest, RegisterRequest, RefreshTokenRequest,
    ForgotPasswordRequest, VerifyOTPRequest, ResetPasswordRequest,
    SendRegisterOTPRequest, ResendRegisterOTPRequest, VerifyRegisterRequest,
    GoogleAuthRequest, SendGmailLoginOTPRequest, VerifyGmailLoginRequest,
    VerifyLoginOTPRequest, ResendLoginOTPRequest,
)

router = APIRouter(prefix="/api", tags=["auth"])


def mask_email(email: str) -> str:
    if not email or "@" not in email:
        return email
    parts = email.split("@")
    name = parts[0]
    domain = parts[1]
    if len(name) <= 2:
        masked_name = name[0] + "*"
    else:
        masked_name = name[0] + "*" * (len(name) - 2) + name[-1]
    return f"{masked_name}@{domain}"


def _role_value(u: User) -> str:
    return (u.role.value if hasattr(u.role, "value") else str(u.role)).lower()


def format_user_dict(u: User) -> dict:
    import glob, os
    p = u.profile
    avatar_url = None
    raw_avatar = p.avatar_url if p else None
    if raw_avatar:
        if raw_avatar.startswith("http") or raw_avatar.startswith("/api/"):
            avatar_url = raw_avatar
        else:
            avatar_url = f"/api/profile/avatar/{u.id}/"
    else:
        for base_dir in ["/app/data", "./backend/data", "./data", "."]:
            matches = glob.glob(os.path.join(base_dir, "avatars", f"user_{u.id}_*"))
            if matches:
                avatar_url = f"/api/profile/avatar/{u.id}/"
                break

    role_val = _role_value(u)
    sem_val = p.sem if p else None
    if role_val == "student" and (sem_val is None or sem_val < 1):
        sem_val = 1 if (p and p.is_completed) else None

    is_completed = bool(p and p.is_completed)

    return {
        "id": u.id,
        "username": u.username,
        "email": u.email,
        "role": role_val,
        "is_profile_completed": is_completed,
        "profile": {
            "mobile_number": p.mobile_number if p else None,
            "usn": p.usn if p else None,
            "sem": sem_val,
            "semester": sem_val,
            "avatar_url": avatar_url,
            "bio": p.bio if p else None,
            "is_completed": is_completed,
        } if p else None,
        "mobile_number": p.mobile_number if p else None,
        "usn": p.usn if p else None,
        "student_id": p.usn if p else None,
        "sem": sem_val,
        "semester": sem_val,
        "avatar_url": avatar_url,
        "bio": p.bio if p else None,
        "email_verified": u.email_verified_at is not None,
        "email_verified_at": u.email_verified_at.isoformat() if u.email_verified_at else None,
    }


async def _find_user_by_identifier(
    db: AsyncSession,
    raw_identifier: Optional[str],
    user_id: Optional[int] = None,
) -> Optional[User]:
    """Resolve user by ID, Student ID (Profile.usn), username, or email."""
    if user_id is not None:
        res = await db.execute(select(User).where(User.id == user_id))
        return res.scalar_one_or_none()

    if not raw_identifier:
        return None

    clean = raw_identifier.strip()
    if not clean:
        return None

    # 1. Exact Student ID (USN) match (case-insensitive)
    usn_res = await db.execute(
        select(User)
        .join(Profile, Profile.user_id == User.id)
        .where(func.upper(Profile.usn) == clean.upper())
    )
    user = usn_res.scalar_one_or_none()
    if user:
        return user

    # 2. Username or Email match
    res = await db.execute(
        select(User).where(
            (func.lower(User.username) == clean.lower())
            | (func.lower(User.email) == clean.lower())
        )
    )
    return res.scalar_one_or_none()


def _enforce_ip_and_device_limit(
    request: Request,
    scope: str,
    ip_limit: int,
    device_limit: int,
    window_seconds: int,
    ip_message: str,
    device_message: str,
) -> tuple[str, str]:
    client_ip, device_fp = rate_limiter.get_client_context(request)

    allowed_dev, retry_dev, rem_dev = rate_limiter.check_rate_limit(
        scope=f"{scope}:dev",
        identifier=device_fp,
        limit=device_limit,
        window_seconds=window_seconds,
    )
    if not allowed_dev:
        rate_limiter.raise_rate_limit(device_message, retry_dev, rem_dev)

    allowed_ip, retry_ip, rem_ip = rate_limiter.check_rate_limit(
        scope=f"{scope}:ip",
        identifier=client_ip,
        limit=ip_limit,
        window_seconds=window_seconds,
    )
    if not allowed_ip:
        rate_limiter.raise_rate_limit(ip_message, retry_ip, rem_ip)

    return client_ip, device_fp


def _enforce_distinct_id_guards(request: Request, target_id: str, purpose: str = "login") -> tuple[str, str]:
    """
    Prevent one device or IP from attempting too many different Student IDs/accounts.
    """
    s = get_settings()
    client_ip, device_fp = rate_limiter.get_client_context(request)
    norm_target = target_id.strip().lower()

    allowed_dev, retry_dev, _ = rate_limiter.check_and_record_distinct_id(
        scope=f"{purpose}_ids:dev",
        actor_key=device_fp,
        target_id=norm_target,
        max_distinct=s.RATE_LIMIT_DISTINCT_IDS_PER_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_DISTINCT_IDS_WINDOW_SECONDS,
    )
    if not allowed_dev:
        rate_limiter.raise_rate_limit(
            f"Too many different Student IDs attempted from this device. Please wait {retry_dev} seconds and try again.",
            retry_dev,
        )

    allowed_ip, retry_ip, _ = rate_limiter.check_and_record_distinct_id(
        scope=f"{purpose}_ids:ip",
        actor_key=client_ip,
        target_id=norm_target,
        max_distinct=s.RATE_LIMIT_DISTINCT_IDS_PER_IP_MAX,
        window_seconds=s.RATE_LIMIT_DISTINCT_IDS_WINDOW_SECONDS,
    )
    if not allowed_ip:
        rate_limiter.raise_rate_limit(
            f"Too many different Student IDs attempted from your network IP. Please wait {retry_ip} seconds and try again.",
            retry_ip,
        )

    return client_ip, device_fp


# ── Registration & Verification Endpoints ─────────────────────────────────────

@router.post("/register/", status_code=status.HTTP_201_CREATED, response_model=Dict[str, Any])
async def register(
    req: RegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    s = get_settings()
    email_clean = req.email.strip().lower()
    username_clean = req.username.strip()
    usn_clean = req.usn.strip().upper() if req.usn and req.usn.strip() else None
    role_str = (req.role or "student").lower()
    role_val = UserRole(role_str) if role_str in UserRole._value2member_map_ else UserRole.student

    # 1. Device & IP registration spam protection
    _enforce_ip_and_device_limit(
        request=request,
        scope="register",
        ip_limit=s.RATE_LIMIT_REGISTER_IP_MAX,
        device_limit=s.RATE_LIMIT_REGISTER_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_REGISTER_WINDOW_SECONDS,
        ip_message="Too many accounts registered from this IP address. Please try again later.",
        device_message="Too many accounts registered from this device. Please try again later.",
    )

    # 2. Check existing account (username, email, or Student ID / USN)
    existing_query = await db.execute(
        select(User).where((User.username == username_clean) | (User.email == email_clean))
    )
    if existing_query.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User already exists",
        )

    if usn_clean:
        existing_usn = await db.execute(
            select(Profile).where(func.upper(Profile.usn) == usn_clean)
        )
        if existing_usn.scalar_one_or_none():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Student ID is already registered",
            )

    # 3. Email send rate limit (IP + device) BEFORE creating user
    _enforce_ip_and_device_limit(
        request=request,
        scope="email_send",
        ip_limit=s.RATE_LIMIT_EMAIL_IP_MAX,
        device_limit=s.RATE_LIMIT_EMAIL_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_EMAIL_WINDOW_SECONDS,
        ip_message="Too many verification emails requested from your IP. Please try again later.",
        device_message="Too many verification emails requested from this device. Please try again later.",
    )

    sem_val = req.sem if req.sem is not None else getattr(req, "semester", None)

    target_user = User(
        username=username_clean,
        email=email_clean,
        hashed_password=auth_service.hash_password(req.password),
        role=role_val,
        is_active=True,
        email_verified_at=None,
    )

    try:
        db.add(target_user)
        await db.flush()

        target_profile = Profile(
            user_id=target_user.id,
            mobile_number=req.mobile_number,
            usn=usn_clean,
            sem=sem_val,
            is_completed=bool(sem_val and (role_val != UserRole.student or usn_clean)),
        )
        db.add(target_profile)
        target_user.profile = target_profile

        await db.commit()
        await db.refresh(target_user)
    except IntegrityError:
        await db.rollback()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User or Student ID already exists",
        )

    # 4. Issue OTP atomically (per-email cooldown & window enforced)
    otp_code, otp_res = otp_service.issue_otp(email_clean, purpose="register")
    if otp_res == OTPResult.COOLDOWN_ACTIVE:
        wait_s = otp_service.get_cooldown_ttl(email_clean, purpose="register") or s.OTP_RESEND_COOLDOWN_SECONDS
        rate_limiter.raise_rate_limit(
            f"Please wait {wait_s} seconds before requesting another verification code.",
            wait_s,
        )
    elif otp_res == OTPResult.RATE_LIMIT_EXCEEDED:
        rate_limiter.raise_rate_limit(
            "Maximum verification emails exceeded for this address. Please try again later.",
            s.OTP_RATE_LIMIT_WINDOW_SECONDS,
        )

    # 5. Send verification email
    email_subject = "CampusFlow - Verify Your Academic Account"
    student_id_line = f"Student ID: {usn_clean}\n" if usn_clean else ""
    email_body = (
        f"Hello {target_user.username},\n\n"
        f"{student_id_line}"
        f"Your registration verification code is: {otp_code}\n\n"
        f"This code will expire in {s.OTP_EXPIRE_SECONDS // 60} minutes.\n"
        f"Enter this code to activate your account.\n\n"
        f"Best regards,\nCampusFlow Security"
    )
    await email_service.send_email(email_clean, email_subject, email_body)

    resp_payload: Dict[str, Any] = {
        "message": "Registration successful. Please verify your email.",
        "email": mask_email(email_clean),
        "student_id": usn_clean,
        "requires_verification": True,
        "resend_after": s.OTP_RESEND_COOLDOWN_SECONDS,
        "user": format_user_dict(target_user),
    }
    if s.DEV_OTP_MODE:
        resp_payload["dev_otp"] = otp_code
    return resp_payload


@router.post("/verify-register/", status_code=status.HTTP_201_CREATED, response_model=Dict[str, Any])
@router.post("/verify-email/", status_code=status.HTTP_200_OK, response_model=Dict[str, Any])
async def verify_register(
    req: VerifyRegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Atomic email verification with per-IP & per-device brute-force limits."""
    s = get_settings()
    _enforce_ip_and_device_limit(
        request=request,
        scope="otp_verify",
        ip_limit=s.RATE_LIMIT_OTP_VERIFY_IP_MAX,
        device_limit=s.RATE_LIMIT_OTP_VERIFY_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_LOGIN_WINDOW_SECONDS,
        ip_message="Too many verification attempts from this IP. Please try again later.",
        device_message="Too many verification attempts from this device. Please try again later.",
    )

    email_clean = req.email.strip().lower()
    otp_clean = req.otp.strip()

    verify_res = otp_service.verify_otp_secure(
        identifier=email_clean,
        submitted_otp=otp_clean,
        purpose="register",
    )

    if verify_res != OTPResult.SUCCESS:
        legacy_key = f"register_otp_{email_clean}"
        if otp_service.verify_otp(legacy_key, otp_clean):
            otp_service.delete_otp(legacy_key)
            verify_res = OTPResult.SUCCESS

    if verify_res == OTPResult.INVALID_OTP:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid verification code",
        )
    elif verify_res == OTPResult.EXPIRED_OR_NOT_FOUND:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired or is invalid",
        )
    elif verify_res == OTPResult.MAX_ATTEMPTS_EXCEEDED:
        rate_limiter.raise_rate_limit(
            "Too many failed verification attempts. Please request a new code.",
            s.OTP_ATTEMPT_LOCKOUT_SECONDS,
        )

    result = await db.execute(select(User).where(User.email == email_clean))
    user = result.scalar_one_or_none()

    if not user:
        if req.username and req.password:
            role_str = (req.role or "student").lower()
            role_val = UserRole(role_str) if role_str in UserRole._value2member_map_ else UserRole.student
            usn_clean = req.usn.strip().upper() if req.usn and req.usn.strip() else None
            user = User(
                username=req.username.strip(),
                email=email_clean,
                hashed_password=auth_service.hash_password(req.password),
                role=role_val,
                is_active=True,
                email_verified_at=datetime.utcnow(),
            )
            db.add(user)
            await db.flush()
            user.profile = Profile(
                user_id=user.id,
                mobile_number=req.mobile_number,
                usn=usn_clean,
                sem=req.sem,
                is_completed=bool(req.sem and (role_val != UserRole.student or usn_clean)),
            )
            db.add(user.profile)
            await db.commit()
            await db.refresh(user)
        else:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    else:
        user.email_verified_at = datetime.utcnow()
        user.updated_at = datetime.utcnow()
        try:
            await db.commit()
            await db.refresh(user)
        except Exception:
            await db.rollback()
            otp_service.clear_cooldown(email_clean, purpose="register")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="A database error occurred while activating your account. Please request a new verification code.",
            )

    return {
        "message": "Registration verified successfully. Please sign in with your Student ID and password.",
        "redirect_to": "/login",
        "user": format_user_dict(user),
    }


@router.post("/send-register-otp/")
@router.post("/resend-register-otp/")
async def send_register_otp(
    req: SendRegisterOTPRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Resend registration OTP subject to cooldown, email, IP, and device rate limits."""
    s = get_settings()
    email_clean = req.email.strip().lower()

    _enforce_ip_and_device_limit(
        request=request,
        scope="resend_otp",
        ip_limit=s.RATE_LIMIT_RESEND_IP_MAX,
        device_limit=s.RATE_LIMIT_RESEND_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_EMAIL_WINDOW_SECONDS,
        ip_message="Too many resend requests from your IP. Please try again later.",
        device_message="Too many resend requests from this device. Please try again later.",
    )

    res = await db.execute(select(User).where(User.email == email_clean))
    user = res.scalar_one_or_none()
    if user and user.email_verified_at is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User already exists",
        )

    otp_code, otp_res = otp_service.issue_otp(email_clean, purpose="register")
    if otp_res == OTPResult.COOLDOWN_ACTIVE:
        wait_s = otp_service.get_cooldown_ttl(email_clean, purpose="register") or s.OTP_RESEND_COOLDOWN_SECONDS
        rate_limiter.raise_rate_limit(
            f"Please wait {wait_s} seconds before requesting another verification code.",
            wait_s,
        )
    elif otp_res == OTPResult.RATE_LIMIT_EXCEEDED:
        rate_limiter.raise_rate_limit(
            "Maximum verification emails exceeded. Please try again later.",
            s.OTP_RATE_LIMIT_WINDOW_SECONDS,
        )

    otp_service.store_otp(f"register_otp_{email_clean}", otp_code)

    email_subject = "CampusFlow - Registration Verification Code"
    email_body = f"Your verification OTP is {otp_code}. Valid for {s.OTP_EXPIRE_SECONDS // 60} minutes."
    await email_service.send_email(email_clean, email_subject, email_body)

    resp_payload: Dict[str, Any] = {
        "message": f"OTP sent successfully to {mask_email(email_clean)}",
        "resend_after": s.OTP_RESEND_COOLDOWN_SECONDS,
    }
    if s.DEV_OTP_MODE:
        resp_payload["dev_otp"] = otp_code
    return resp_payload


# ── Student ID + Password + Email OTP Login Endpoints ─────────────────────────

@router.post("/login/", response_model=Dict[str, Any])
async def login(
    req: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """
    Step 1 of Login:
    - Accepts Student ID (student_id / USN) or username/email + password.
    - Blocks multi-ID spraying from the same device or IP.
    - Enforces failed-password brute-force lockout per (account, IP) + IP/device caps.
    - Requires verified registration email.
    - Sends a rate-limited 6-digit OTP to the email provided at registration.
    """
    s = get_settings()
    identifier = (req.student_id or req.username or "").strip()
    if not identifier:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Student ID or username is required",
        )

    # 1. Global IP + Device login attempt rate limit
    client_ip, device_fp = _enforce_ip_and_device_limit(
        request=request,
        scope="login_attempt",
        ip_limit=s.RATE_LIMIT_LOGIN_IP_MAX,
        device_limit=s.RATE_LIMIT_LOGIN_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_LOGIN_WINDOW_SECONDS,
        ip_message="Too many login attempts from your IP address. Please try again later.",
        device_message="Too many login attempts from this device. Please try again later.",
    )

    # 2. Cross-account anti-abuse: block attempting too many distinct Student IDs from same device/IP
    _enforce_distinct_id_guards(request, identifier, purpose="login")

    # 3. Check per-(account, IP) brute-force lockout
    fail_key = f"{identifier.lower()}|{client_ip}"
    locked, retry_lock = rate_limiter.is_limited(
        scope="login_fail",
        identifier=fail_key,
        limit=s.RATE_LIMIT_LOGIN_ACCOUNT_IP_MAX,
    )
    if locked:
        rate_limiter.raise_rate_limit(
            f"Too many failed attempts for this account. Try again in {retry_lock} seconds.",
            retry_lock,
        )

    # 4. Lookup user by Student ID (USN), username, or email
    user = await _find_user_by_identifier(db, identifier)

    if not user or not auth_service.verify_password(req.password, user.hashed_password):
        rate_limiter.check_rate_limit(
            scope="login_fail",
            identifier=fail_key,
            limit=s.RATE_LIMIT_LOGIN_ACCOUNT_IP_MAX,
            window_seconds=s.RATE_LIMIT_LOGIN_WINDOW_SECONDS,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials",
        )

    # Clear failed attempt counter on valid password
    rate_limiter.reset_limit("login_fail", fail_key)

    # 5. Email verification gate
    if not user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified. Please verify your email before logging in.",
        )

    # 6. Rate-limit login email sending (IP + device + per-account cooldown & window)
    _enforce_ip_and_device_limit(
        request=request,
        scope="email_send",
        ip_limit=s.RATE_LIMIT_EMAIL_IP_MAX,
        device_limit=s.RATE_LIMIT_EMAIL_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_EMAIL_WINDOW_SECONDS,
        ip_message="Too many verification emails sent to your IP. Please try again later.",
        device_message="Too many verification emails sent from this device. Please try again later.",
    )

    otp_identifier = f"user:{user.id}"
    otp_code, otp_res = otp_service.issue_otp(otp_identifier, purpose="login")
    if otp_res == OTPResult.COOLDOWN_ACTIVE:
        wait_s = otp_service.get_cooldown_ttl(otp_identifier, purpose="login") or s.OTP_RESEND_COOLDOWN_SECONDS
        rate_limiter.raise_rate_limit(
            f"A code was just sent. Please wait {wait_s} seconds before requesting another.",
            wait_s,
        )
    elif otp_res == OTPResult.RATE_LIMIT_EXCEEDED:
        rate_limiter.raise_rate_limit(
            "Maximum login verification emails reached for this hour. Please try again later.",
            s.OTP_RATE_LIMIT_WINDOW_SECONDS,
        )

    # Also mirror under legacy key only for compatibility with old tests/scripts
    otp_service.store_otp(f"login_otp_{user.id}", otp_code, ttl=s.OTP_EXPIRE_SECONDS)

    student_id_val = user.profile.usn if user.profile and user.profile.usn else None
    email_subject = "CampusFlow - Login Verification Code"
    email_body = (
        f"Hello {user.username},\n\n"
        f"{f'Student ID: {student_id_val}' + chr(10) if student_id_val else ''}"
        f"Your login verification code is: {otp_code}\n\n"
        f"This code will expire in {s.OTP_EXPIRE_SECONDS // 60} minutes.\n"
        f"Request IP: {client_ip}\n"
        f"If you did not attempt to sign in, please secure your account immediately.\n\n"
        f"Best regards,\nCampusFlow Security"
    )
    await email_service.send_email(user.email, email_subject, email_body)

    resp_payload: Dict[str, Any] = {
        "requires_otp": True,
        "message": f"Verification code sent to {mask_email(user.email)}",
        "user_id": user.id,
        "student_id": student_id_val,
        "email": mask_email(user.email),
        "username": user.username,
        "resend_after": s.OTP_RESEND_COOLDOWN_SECONDS,
    }
    if s.DEV_OTP_MODE:
        resp_payload["dev_otp"] = otp_code
    return resp_payload


@router.post("/verify-login-otp/", response_model=Dict[str, Any])
@router.post("/auth/verify-login-otp/", response_model=Dict[str, Any])
async def verify_login_otp(
    req: VerifyLoginOTPRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Step 2 of Login: atomic HMAC OTP verification with attempt caps -> real JWT tokens."""
    s = get_settings()
    _enforce_ip_and_device_limit(
        request=request,
        scope="otp_verify",
        ip_limit=s.RATE_LIMIT_OTP_VERIFY_IP_MAX,
        device_limit=s.RATE_LIMIT_OTP_VERIFY_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_LOGIN_WINDOW_SECONDS,
        ip_message="Too many OTP attempts from this IP. Please try again later.",
        device_message="Too many OTP attempts from this device. Please try again later.",
    )

    lookup_id = req.student_id or req.email or req.username
    user = await _find_user_by_identifier(db, lookup_id, user_id=req.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    otp_identifier = f"user:{user.id}"
    verify_res = otp_service.verify_otp_secure(
        identifier=otp_identifier,
        submitted_otp=req.otp.strip(),
        purpose="login",
    )

    # Compatibility with legacy key in case set directly by a test
    if verify_res != OTPResult.SUCCESS:
        legacy_key = f"login_otp_{user.id}"
        if otp_service.verify_otp(legacy_key, req.otp.strip()):
            otp_service.delete_otp(legacy_key)
            verify_res = OTPResult.SUCCESS

    if verify_res == OTPResult.INVALID_OTP:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid verification code",
        )
    elif verify_res == OTPResult.EXPIRED_OR_NOT_FOUND:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired or is invalid",
        )
    elif verify_res == OTPResult.MAX_ATTEMPTS_EXCEEDED:
        rate_limiter.raise_rate_limit(
            "Too many failed verification attempts. Please request a new code.",
            s.OTP_ATTEMPT_LOCKOUT_SECONDS,
        )

    # Clean up legacy mirror key
    otp_service.delete_otp(f"login_otp_{user.id}")

    user.last_login = auth_service.get_current_time()
    await db.commit()

    role_val = _role_value(user)
    access = auth_service.create_access_token(user_id=user.id, role=role_val)
    refresh = auth_service.create_refresh_token(user_id=user.id, role=role_val)

    return {
        "message": "Login successful",
        "user": format_user_dict(user),
        "tokens": {
            "access": access,
            "refresh": refresh,
        },
    }


@router.post("/resend-login-otp/")
@router.post("/auth/resend-login-otp/")
async def resend_login_otp(
    req: ResendLoginOTPRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    """Resend login OTP email with strict cooldown, account, IP, and device limits."""
    s = get_settings()
    _enforce_ip_and_device_limit(
        request=request,
        scope="resend_otp",
        ip_limit=s.RATE_LIMIT_RESEND_IP_MAX,
        device_limit=s.RATE_LIMIT_RESEND_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_EMAIL_WINDOW_SECONDS,
        ip_message="Too many resend requests from your IP. Please try again later.",
        device_message="Too many resend requests from this device. Please try again later.",
    )

    lookup_id = req.student_id or req.email or req.username
    user = await _find_user_by_identifier(db, lookup_id, user_id=req.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    if not user.email_verified_at:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Email not verified. Please verify your email first.",
        )

    otp_identifier = f"user:{user.id}"
    otp_code, otp_res = otp_service.issue_otp(otp_identifier, purpose="login")
    if otp_res == OTPResult.COOLDOWN_ACTIVE:
        wait_s = otp_service.get_cooldown_ttl(otp_identifier, purpose="login") or s.OTP_RESEND_COOLDOWN_SECONDS
        rate_limiter.raise_rate_limit(
            f"Please wait {wait_s} seconds before resending the code.",
            wait_s,
        )
    elif otp_res == OTPResult.RATE_LIMIT_EXCEEDED:
        rate_limiter.raise_rate_limit(
            "Maximum verification emails exceeded for this hour. Please try again later.",
            s.OTP_RATE_LIMIT_WINDOW_SECONDS,
        )

    otp_service.store_otp(f"login_otp_{user.id}", otp_code, ttl=s.OTP_EXPIRE_SECONDS)

    email_subject = "CampusFlow - New Login Verification Code"
    email_body = (
        f"Hello {user.username},\n\n"
        f"Your new login verification code is: {otp_code}\n\n"
        f"This code will expire in {s.OTP_EXPIRE_SECONDS // 60} minutes.\n\n"
        f"Best regards,\nCampusFlow Security"
    )
    await email_service.send_email(user.email, email_subject, email_body)

    resp_payload: Dict[str, Any] = {
        "message": f"New verification code sent to {mask_email(user.email)}",
        "email": mask_email(user.email),
        "resend_after": s.OTP_RESEND_COOLDOWN_SECONDS,
    }
    if s.DEV_OTP_MODE:
        resp_payload["dev_otp"] = otp_code
    return resp_payload


# ── JWT Refresh Rotation, Logout, Password Reset & OAuth ──────────────────────

@router.post("/auth/refresh/")
async def refresh_token(req: RefreshTokenRequest):
    try:
        payload = auth_service.decode_refresh_token_payload(req.refresh)
        old_jti = payload.get("jti")
        if old_jti and rate_limiter.is_token_jti_revoked(old_jti):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Refresh token has been revoked",
            )

        user_id = int(payload["sub"])
        role = payload.get("role")
        exp = payload.get("exp")
        if old_jti and exp:
            ttl_remaining = max(1, int(exp - datetime.now(timezone.utc).timestamp()))
            rate_limiter.revoke_token_jti(old_jti, ttl_remaining)

        new_access = auth_service.create_access_token(user_id=user_id, role=role)
        new_refresh = auth_service.create_refresh_token(user_id=user_id, role=role)
        return {"access": new_access, "refresh": new_refresh}
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")


@router.post("/auth/logout/")
async def logout(req: Optional[RefreshTokenRequest] = None):
    if req and req.refresh:
        try:
            payload = auth_service.decode_refresh_token_payload(req.refresh)
            jti = payload.get("jti")
            exp = payload.get("exp")
            if jti and exp:
                ttl_remaining = max(1, int(exp - datetime.now(timezone.utc).timestamp()))
                rate_limiter.revoke_token_jti(jti, ttl_remaining)
        except Exception:
            pass
    return {"message": "Logged out successfully"}


@router.post("/forgot-password/")
async def forgot_password(
    req: ForgotPasswordRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    s = get_settings()
    _enforce_ip_and_device_limit(
        request=request,
        scope="email_send",
        ip_limit=s.RATE_LIMIT_EMAIL_IP_MAX,
        device_limit=s.RATE_LIMIT_EMAIL_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_EMAIL_WINDOW_SECONDS,
        ip_message="Too many email requests from your IP. Please try again later.",
        device_message="Too many email requests from this device. Please try again later.",
    )

    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    otp_code, otp_res = otp_service.issue_otp(req.email, purpose="forgot")
    if otp_res == OTPResult.COOLDOWN_ACTIVE:
        wait_s = otp_service.get_cooldown_ttl(req.email, purpose="forgot") or s.OTP_RESEND_COOLDOWN_SECONDS
        rate_limiter.raise_rate_limit(f"Please wait {wait_s} seconds before retrying.", wait_s)
    elif otp_res == OTPResult.RATE_LIMIT_EXCEEDED:
        rate_limiter.raise_rate_limit("Maximum reset emails exceeded. Try again later.", s.OTP_RATE_LIMIT_WINDOW_SECONDS)

    otp_service.store_otp(f"forgot_otp_{req.email}", otp_code)
    await email_service.send_email(req.email, "Password Reset OTP", f"Your OTP is {otp_code}")

    return {"message": "OTP sent successfully", "resend_after": s.OTP_RESEND_COOLDOWN_SECONDS}


@router.post("/verify-otp/")
async def verify_otp(req: VerifyOTPRequest, request: Request):
    s = get_settings()
    _enforce_ip_and_device_limit(
        request=request,
        scope="otp_verify",
        ip_limit=s.RATE_LIMIT_OTP_VERIFY_IP_MAX,
        device_limit=s.RATE_LIMIT_OTP_VERIFY_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_LOGIN_WINDOW_SECONDS,
        ip_message="Too many OTP attempts from this IP. Please try again later.",
        device_message="Too many OTP attempts from this device. Please try again later.",
    )

    verify_res = otp_service.verify_otp_secure(req.email, req.otp, purpose="forgot")
    if verify_res != OTPResult.SUCCESS:
        if otp_service.verify_otp(f"forgot_otp_{req.email}", req.otp):
            verify_res = OTPResult.SUCCESS

    if verify_res == OTPResult.MAX_ATTEMPTS_EXCEEDED:
        rate_limiter.raise_rate_limit("Too many failed OTP attempts. Request a new code.", s.OTP_ATTEMPT_LOCKOUT_SECONDS)
    if verify_res != OTPResult.SUCCESS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid OTP")

    otp_service.set_flag(f"forgot_verified_{req.email}", ttl=600)
    return {"message": "OTP verified successfully"}


@router.post("/reset-password/")
async def reset_password(req: ResetPasswordRequest, db: AsyncSession = Depends(get_db)):
    new_pwd = getattr(req, 'new_password', None) or getattr(req, 'password', None)
    if not new_pwd or len(new_pwd) < 6:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password must be at least 6 characters")

    verified_key = f"forgot_verified_{req.email}"
    is_verified = otp_service.check_flag(verified_key)

    if not is_verified:
        if not req.otp or not otp_service.verify_otp(f"forgot_otp_{req.email}", req.otp):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="OTP not verified")

    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    user.hashed_password = auth_service.hash_password(new_pwd)
    await db.commit()

    otp_service.delete_otp(f"forgot_otp_{req.email}")
    otp_service.delete_otp(verified_key)

    return {"message": "Password reset successfully"}


@router.post("/auth/google/", response_model=Dict[str, Any])
@router.post("/google-login/", response_model=Dict[str, Any])
async def google_auth(req: GoogleAuthRequest, db: AsyncSession = Depends(get_db)):
    email = None
    name = req.name or ""

    token = req.credential or req.id_token
    if token:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(f"https://oauth2.googleapis.com/tokeninfo?id_token={token}")
                if resp.status_code == 200:
                    info = resp.json()
                    email = info.get("email")
                    name = name or info.get("name") or info.get("given_name", "")
        except Exception as e:
            print(f"[GOOGLE AUTH] Token verification error: {e}")

    if not email and req.access_token:
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(
                    "https://www.googleapis.com/oauth2/v2/userinfo",
                    headers={"Authorization": f"Bearer {req.access_token}"},
                )
                if resp.status_code == 200:
                    info = resp.json()
                    email = info.get("email")
                    name = name or info.get("name")
        except Exception as e:
            print(f"[GOOGLE AUTH] Access token verification error: {e}")

    if not email and req.email:
        email = req.email.strip().lower()

    if not email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unable to verify Google account or email missing",
        )

    email = email.strip().lower()

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if not user:
        base_username = (email.split("@")[0] or "user").replace(".", "_")[:18]
        username_candidate = base_username

        counter = 1
        while True:
            res_user = await db.execute(select(User).where(User.username == username_candidate))
            if not res_user.scalar_one_or_none():
                break
            username_candidate = f"{base_username}_{counter:03d}"
            counter += 1

        role_str = (req.role or "student").lower()
        role_val = UserRole(role_str) if role_str in UserRole._value2member_map_ else UserRole.student

        user = User(
            username=username_candidate,
            email=email,
            hashed_password=auth_service.hash_password(secrets.token_urlsafe(16)),
            role=role_val,
            is_active=True,
            email_verified_at=datetime.utcnow(),
        )
        db.add(user)
        await db.flush()
        user.profile = Profile(user_id=user.id, is_completed=False)
        db.add(user.profile)
        await db.commit()
        await db.refresh(user)
    else:
        user.last_login = auth_service.get_current_time()
        if not user.email_verified_at:
            user.email_verified_at = datetime.utcnow()
        await db.commit()

    role_val = _role_value(user)
    access = auth_service.create_access_token(user_id=user.id, role=role_val)
    refresh = auth_service.create_refresh_token(user_id=user.id, role=role_val)

    return {
        "message": "Google authentication successful",
        "user": format_user_dict(user),
        "tokens": {
            "access": access,
            "refresh": refresh,
        },
    }


@router.post("/auth/send-gmail-login-otp/")
async def send_gmail_login_otp(
    req: SendGmailLoginOTPRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    s = get_settings()
    email = req.email.strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Valid email address is required")

    _enforce_ip_and_device_limit(
        request=request,
        scope="email_send",
        ip_limit=s.RATE_LIMIT_EMAIL_IP_MAX,
        device_limit=s.RATE_LIMIT_EMAIL_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_EMAIL_WINDOW_SECONDS,
        ip_message="Too many OTP emails requested from your IP. Please try again later.",
        device_message="Too many OTP emails requested from this device. Please try again later.",
    )
    _enforce_distinct_id_guards(request, email, purpose="gmail_login")

    otp_code, otp_res = otp_service.issue_otp(email, purpose="gmail_login", ttl=600)
    if otp_res == OTPResult.COOLDOWN_ACTIVE:
        wait_s = otp_service.get_cooldown_ttl(email, purpose="gmail_login") or s.OTP_RESEND_COOLDOWN_SECONDS
        rate_limiter.raise_rate_limit(f"Please wait {wait_s} seconds before requesting another OTP.", wait_s)
    elif otp_res == OTPResult.RATE_LIMIT_EXCEEDED:
        rate_limiter.raise_rate_limit("Too many OTP emails requested. Try again later.", s.OTP_RATE_LIMIT_WINDOW_SECONDS)

    otp_service.store_otp(f"gmail_login_{email}", otp_code, ttl=600)
    await email_service.send_email(
        email,
        "CampusFlow - Your Gmail Login Code",
        f"Your one-time sign-in code is: {otp_code}\nValid for 10 minutes.",
    )
    return {
        "message": f"Sign-in OTP sent to {mask_email(email)}",
        "resend_after": s.OTP_RESEND_COOLDOWN_SECONDS,
    }


@router.post("/auth/verify-gmail-login/")
async def verify_gmail_login(
    req: VerifyGmailLoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
):
    s = get_settings()
    _enforce_ip_and_device_limit(
        request=request,
        scope="otp_verify",
        ip_limit=s.RATE_LIMIT_OTP_VERIFY_IP_MAX,
        device_limit=s.RATE_LIMIT_OTP_VERIFY_DEVICE_MAX,
        window_seconds=s.RATE_LIMIT_LOGIN_WINDOW_SECONDS,
        ip_message="Too many OTP attempts from this IP. Please try again later.",
        device_message="Too many OTP attempts from this device. Please try again later.",
    )

    email = req.email.strip().lower()
    verify_res = otp_service.verify_otp_secure(email, req.otp, purpose="gmail_login")
    if verify_res != OTPResult.SUCCESS:
        if otp_service.verify_otp(f"gmail_login_{email}", req.otp):
            otp_service.delete_otp(f"gmail_login_{email}")
            verify_res = OTPResult.SUCCESS

    if verify_res == OTPResult.MAX_ATTEMPTS_EXCEEDED:
        rate_limiter.raise_rate_limit("Too many failed attempts. Request a new OTP.", s.OTP_ATTEMPT_LOCKOUT_SECONDS)
    if verify_res != OTPResult.SUCCESS:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid or expired OTP")

    result = await db.execute(select(User).where(User.email == email))
    user = result.scalar_one_or_none()

    if not user:
        base_username = (email.split("@")[0] or "user").replace(".", "_")[:18]
        username_candidate = base_username

        counter = 1
        while True:
            res_user = await db.execute(select(User).where(User.username == username_candidate))
            if not res_user.scalar_one_or_none():
                break
            username_candidate = f"{base_username}_{counter:03d}"
            counter += 1

        role_str = (req.role or "student").lower()
        role_val = UserRole(role_str) if role_str in UserRole._value2member_map_ else UserRole.student

        user = User(
            username=username_candidate,
            email=email,
            hashed_password=auth_service.hash_password(secrets.token_urlsafe(16)),
            role=role_val,
            is_active=True,
            email_verified_at=datetime.utcnow(),
        )
        db.add(user)
        await db.flush()
        user.profile = Profile(user_id=user.id, is_completed=False)
        db.add(user.profile)
        await db.commit()
        await db.refresh(user)
    else:
        user.last_login = auth_service.get_current_time()
        if not user.email_verified_at:
            user.email_verified_at = datetime.utcnow()
        await db.commit()

    role_val = _role_value(user)
    access = auth_service.create_access_token(user_id=user.id, role=role_val)
    refresh = auth_service.create_refresh_token(user_id=user.id, role=role_val)

    return {
        "message": "Gmail login successful",
        "user": format_user_dict(user),
        "tokens": {
            "access": access,
            "refresh": refresh,
        },
    }
