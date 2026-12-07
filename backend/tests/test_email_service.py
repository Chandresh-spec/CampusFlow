import pytest
from unittest.mock import MagicMock, patch
from botocore.exceptions import ClientError
from app.services import email_service
from app.config import get_settings

settings = get_settings()


@pytest.mark.asyncio
async def test_send_email_via_aws_ses_success(monkeypatch):
    """Verifies email is sent successfully via AWS SES boto3 client."""
    mock_ses_client = MagicMock()
    mock_ses_client.send_email.return_value = {"MessageId": "ses-msg-12345"}

    monkeypatch.setattr(email_service, "send_email", email_service.real_send_email)
    monkeypatch.setattr(settings, "USE_AWS_SES", True)
    monkeypatch.setattr(settings, "DEFAULT_FROM_EMAIL", "verified@campus.edu")
    monkeypatch.setattr(email_service, "_get_ses_client", lambda: mock_ses_client)

    result = await email_service.send_email(
        to="student@campus.edu",
        subject="Your OTP Code",
        body="Your code is 123456"
    )

    assert result is True
    mock_ses_client.send_email.assert_called_once()
    call_args = mock_ses_client.send_email.call_args[1]
    assert call_args["Source"] == "verified@campus.edu"
    assert call_args["Destination"]["ToAddresses"] == ["student@campus.edu"]
    assert call_args["Message"]["Subject"]["Data"] == "Your OTP Code"


@pytest.mark.asyncio
async def test_send_email_ses_client_error_fallback(monkeypatch):
    """Verifies graceful handling when AWS SES returns ClientError (e.g. sandbox restriction)."""
    mock_ses_client = MagicMock()
    mock_ses_client.send_email.side_effect = ClientError(
        {"Error": {"Code": "MessageRejected", "Message": "Email address is not verified."}},
        "SendEmail"
    )

    monkeypatch.setattr(email_service, "send_email", email_service.real_send_email)
    monkeypatch.setattr(settings, "USE_AWS_SES", True)
    monkeypatch.setattr(settings, "DEFAULT_FROM_EMAIL", "verified@campus.edu")
    monkeypatch.setattr(settings, "EMAIL_HOST_USER", "")
    monkeypatch.setattr(settings, "EMAIL_HOST_PASSWORD", "")
    monkeypatch.setattr(email_service, "_get_ses_client", lambda: mock_ses_client)

    # Should not crash; logs error and returns True for dev fallback when no other credentials
    result = await email_service.send_email(
        to="unverified@campus.edu",
        subject="Your OTP Code",
        body="Your code is 654321"
    )
    assert result is True


@pytest.mark.asyncio
async def test_send_email_no_credentials_dev_fallback(monkeypatch):
    """Verifies that with no credentials configured, email doesn't crash and returns True."""
    monkeypatch.setattr(email_service, "send_email", email_service.real_send_email)
    monkeypatch.setattr(settings, "USE_AWS_SES", False)
    monkeypatch.setattr(settings, "DEFAULT_FROM_EMAIL", "")
    monkeypatch.setattr(settings, "EMAIL_HOST_USER", "")
    monkeypatch.setattr(settings, "EMAIL_HOST_PASSWORD", "")

    result = await email_service.send_email(
        to="test@campus.edu",
        subject="Test OTP",
        body="123456"
    )
    assert result is True
