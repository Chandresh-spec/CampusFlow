"""
Application configuration loaded from environment variables.
"""

from pathlib import Path
from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # ── JWT ──────────────────────────────────────────
    SECRET_KEY: str = "change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 50
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7

    # ── Database (PostgreSQL / SQLite) ───────────────
    DATABASE_URL: str = "sqlite+aiosqlite:///./smart_college.db"

    # ── Redis (OTP & Cache) ──────────────────────────
    REDIS_URL: str = "redis://localhost:6379/0"

    # ── AWS S3 ───────────────────────────────────────
    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_REGION: str = "ap-southeast-2"
    S3_BUCKET_NAME: str = ""

    # ── AWS SQS ──────────────────────────────────────
    SQS_QUEUE_URL: str = ""

    # ── Email (AWS SES / SMTP) ─────────────────────────
    # Primary: AWS SES via boto3 (uses AWS credentials or EC2 IAM Role)
    USE_AWS_SES: bool = True
    AWS_SES_REGION: str = ""       # Defaults to AWS_REGION if empty
    DEFAULT_FROM_EMAIL: str = ""   # Must be a verified email/domain in AWS SES

    # Secondary / Alternative: SMTP (AWS SES SMTP or Gmail SMTP)
    EMAIL_HOST: str = ""           # e.g., email-smtp.ap-southeast-2.amazonaws.com or smtp.gmail.com
    EMAIL_PORT: int = 587
    EMAIL_USE_TLS: bool = True
    EMAIL_HOST_USER: str = ""      # SES SMTP username or Gmail address
    EMAIL_HOST_PASSWORD: str = ""  # SES SMTP password or Gmail app password

    # ── OTP & Registration Abuse Protection ───────────
    DEV_OTP_MODE: bool = False
    OTP_SECRET_KEY: str = ""
    OTP_EXPIRE_SECONDS: int = 300
    OTP_RESEND_COOLDOWN_SECONDS: int = 60
    OTP_MAX_SENDS_PER_WINDOW: int = 5
    OTP_RATE_LIMIT_WINDOW_SECONDS: int = 3600
    OTP_MAX_VERIFY_ATTEMPTS: int = 5
    OTP_ATTEMPT_LOCKOUT_SECONDS: int = 900

    # ── Rate Limiting & Multi-ID / Device Abuse Guards ─
    RATE_LIMIT_LOGIN_ACCOUNT_IP_MAX: int = 5
    RATE_LIMIT_LOGIN_WINDOW_SECONDS: int = 900
    RATE_LIMIT_LOGIN_IP_MAX: int = 20
    RATE_LIMIT_LOGIN_DEVICE_MAX: int = 20
    RATE_LIMIT_DISTINCT_IDS_PER_DEVICE_MAX: int = 3
    RATE_LIMIT_DISTINCT_IDS_PER_IP_MAX: int = 5
    RATE_LIMIT_DISTINCT_IDS_WINDOW_SECONDS: int = 1800
    RATE_LIMIT_EMAIL_IP_MAX: int = 10
    RATE_LIMIT_EMAIL_DEVICE_MAX: int = 10
    RATE_LIMIT_EMAIL_WINDOW_SECONDS: int = 3600
    RATE_LIMIT_RESEND_IP_MAX: int = 8
    RATE_LIMIT_RESEND_DEVICE_MAX: int = 8
    RATE_LIMIT_REGISTER_IP_MAX: int = 4
    RATE_LIMIT_REGISTER_DEVICE_MAX: int = 2
    RATE_LIMIT_REGISTER_WINDOW_SECONDS: int = 3600
    RATE_LIMIT_OTP_VERIFY_IP_MAX: int = 15
    RATE_LIMIT_OTP_VERIFY_DEVICE_MAX: int = 15

    # ── AI Providers (Groq = Blazing Fast <0.4s, Gemini = Fast <1s, OpenRouter, HuggingFace) ──
    GROQ_API_KEY: str = ""
    GEMINI_API_KEY: str = ""
    OPENROUTER_API_KEY: str = ""
    HUGGINGFACE_API_KEY: str = ""

    # ── CORS ─────────────────────────────────────────
    FRONTEND_URL: str = "http://localhost:3000"

    # ── Google OAuth ─────────────────────────────────
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""

    model_config = {
        "env_file": [str(Path(__file__).resolve().parent.parent / ".env"), ".env"],
        "env_file_encoding": "utf-8",
        "extra": "ignore",
    }


@lru_cache()
def get_settings() -> Settings:
    return Settings()
