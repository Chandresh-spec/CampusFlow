from datetime import datetime, timedelta, timezone
import secrets
from typing import Optional, Dict, Any
from jose import jwt, JWTError
import bcrypt
from app.config import get_settings

settings = get_settings()


def hash_password(password: str) -> str:
    pwd_bytes = password.encode('utf-8')[:72]
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pwd_bytes, salt).decode('utf-8')


def verify_password(plain: str, hashed: str) -> bool:
    try:
        pwd_bytes = plain.encode('utf-8')[:72]
        return bcrypt.checkpw(pwd_bytes, hashed.encode('utf-8'))
    except Exception:
        return False


def create_access_token(
    user_id: int = None,
    data: dict = None,
    role: Optional[str] = None,
) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    uid = user_id if user_id is not None else (data.get("sub") if data else None)
    to_encode: Dict[str, Any] = {
        "sub": str(uid),
        "type": "access",
        "iat": int(now.timestamp()),
        "jti": secrets.token_urlsafe(12),
        "exp": expire,
    }
    if role:
        to_encode["role"] = role.lower()
    elif data and data.get("role"):
        to_encode["role"] = str(data["role"]).lower()
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def create_refresh_token(
    user_id: int = None,
    data: dict = None,
    role: Optional[str] = None,
) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
    uid = user_id if user_id is not None else (data.get("sub") if data else None)
    to_encode: Dict[str, Any] = {
        "sub": str(uid),
        "type": "refresh",
        "iat": int(now.timestamp()),
        "jti": secrets.token_urlsafe(16),
        "exp": expire,
    }
    if role:
        to_encode["role"] = role.lower()
    elif data and data.get("role"):
        to_encode["role"] = str(data["role"]).lower()
    return jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def decode_refresh_token_payload(token: str) -> Dict[str, Any]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if payload.get("type") != "refresh":
            raise ValueError("Invalid token type")
        # Ensure sub is parseable
        int(payload.get("sub"))
        return payload
    except (JWTError, TypeError, ValueError):
        raise ValueError("Invalid token")


def decode_refresh_token(token: str) -> int:
    payload = decode_refresh_token_payload(token)
    return int(payload.get("sub"))


def decode_access_token(token: str) -> int:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        if payload.get("type") != "access":
            raise ValueError("Invalid token type")
        return int(payload.get("sub"))
    except (JWTError, TypeError, ValueError):
        raise ValueError("Invalid token")


def get_current_time() -> datetime:
    return datetime.utcnow()
