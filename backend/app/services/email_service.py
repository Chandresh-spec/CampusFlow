import asyncio
from email.message import EmailMessage
import aiosmtplib
import boto3
from botocore.exceptions import ClientError
from app.config import get_settings

settings = get_settings()


def _get_ses_client():
    region = settings.AWS_SES_REGION or settings.AWS_REGION or "ap-southeast-2"
    if settings.AWS_ACCESS_KEY_ID and settings.AWS_SECRET_ACCESS_KEY:
        return boto3.client(
            "ses",
            aws_access_key_id=settings.AWS_ACCESS_KEY_ID,
            aws_secret_access_key=settings.AWS_SECRET_ACCESS_KEY,
            region_name=region,
        )
    # Uses EC2 IAM instance profile credentials when running on AWS without hardcoded keys
    return boto3.client("ses", region_name=region)


async def send_email(to: str, subject: str, body: str) -> bool:
    """
    Sends transactional email (OTP, notifications, password reset).
    Prioritizes native AWS SES via Boto3, falls back to SMTP (SES SMTP or Gmail),
    and falls back to console logging in local development.
    """
    print(f"[EMAIL SERVICE] Preparing message for: {to} | Subject: '{subject}'")
    sender = settings.DEFAULT_FROM_EMAIL or settings.EMAIL_HOST_USER

    # 1. Primary: Native AWS SES via Boto3
    if settings.USE_AWS_SES and sender:
        try:
            loop = asyncio.get_event_loop()

            def _ses_send():
                client = _get_ses_client()
                return client.send_email(
                    Source=sender,
                    Destination={"ToAddresses": [to]},
                    Message={
                        "Subject": {"Data": subject, "Charset": "UTF-8"},
                        "Body": {
                            "Text": {"Data": body, "Charset": "UTF-8"},
                        },
                    },
                )

            res = await loop.run_in_executor(None, _ses_send)
            message_id = res.get("MessageId", "N/A")
            print(f"[AWS SES SUCCESS] Email delivered to {to} (MessageId: {message_id})")
            return True
        except ClientError as e:
            error_code = e.response.get("Error", {}).get("Code", "Unknown")
            error_msg = e.response.get("Error", {}).get("Message", str(e))
            print(f"[AWS SES ERROR] {error_code}: {error_msg}")
            if error_code in ("MessageRejected", "MailboxNotVerifiedException"):
                print("[AWS SES HINT] Recipient email is unverified while account is in AWS SES sandbox. Verify recipient in AWS SES console or request production access.")
        except Exception as e:
            print(f"[AWS SES WARNING] AWS SES call error: {e}")

    # 2. Secondary: SMTP (AWS SES SMTP endpoint or Gmail SMTP)
    if settings.EMAIL_HOST_USER and settings.EMAIL_HOST_PASSWORD:
        smtp_host = settings.EMAIL_HOST
        if not smtp_host:
            if "gmail" in (settings.EMAIL_HOST_USER or "").lower():
                smtp_host = "smtp.gmail.com"
            else:
                region = settings.AWS_SES_REGION or settings.AWS_REGION or "ap-southeast-2"
                smtp_host = f"email-smtp.{region}.amazonaws.com"

        smtp_port = settings.EMAIL_PORT or 587
        msg = EmailMessage()
        msg["From"] = sender or settings.EMAIL_HOST_USER
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content(body)

        try:
            await aiosmtplib.send(
                msg,
                hostname=smtp_host,
                port=smtp_port,
                start_tls=settings.EMAIL_USE_TLS,
                username=settings.EMAIL_HOST_USER,
                password=settings.EMAIL_HOST_PASSWORD,
                timeout=10,
            )
            print(f"[SMTP SUCCESS] Email delivered to {to} via {smtp_host}")
            return True
        except Exception as e:
            print(f"[SMTP WARNING] SMTP error ({e}). OTP for {to} logged in console.")
            return False

    # 3. Development / Localhost Fallback
    print(f"[EMAIL DEV LOG] No AWS SES sender or SMTP credentials configured. Content / OTP:\n{body}")
    return True


# Preserve reference for testing when global autouse mock is active
real_send_email = send_email



