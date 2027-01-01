"""
Multi-layer Rate Limiter & Anti-Abuse Service (Redis + Thread-Safe In-Memory Fallback).

Protects authentication and email OTP endpoints against:
- Email flooding / bombing (per-email, per-IP, per-device windows + resend cooldowns)
- Brute-force password & OTP guessing (per-account+IP and per-device/IP lockouts)
- Multi-ID credential stuffing from the same device or IP (distinct Student ID tracking)
- Spam account registration (per-device and per-IP registration caps)
"""

import hashlib
import logging
import math
import threading
import time
from typing import Dict, Set, Tuple, Optional

from fastapi import HTTPException, Request, status
from app.services.otp_service import get_redis_client

logger = logging.getLogger(__name__)


def _hash_key_part(value: str) -> str:
    return hashlib.sha256(value.strip().lower().encode("utf-8")).hexdigest()[:24]


def get_client_ip(request: Request) -> str:
    """Extract the best-effort client IP respecting reverse-proxy headers."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    real_ip = request.headers.get("x-real-ip")
    if real_ip and real_ip.strip():
        return real_ip.strip()
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def get_device_fingerprint(request: Request) -> str:
    """
    Build a stable hashed device fingerprint from:
    - Persistent client-supplied X-Device-Id (UUID stored in localStorage + cookie)
    - User-Agent header
    - Accept-Language header
    """
    device_id = (request.headers.get("x-device-id") or "").strip()
    user_agent = (request.headers.get("user-agent") or "").strip().lower()
    accept_lang = (request.headers.get("accept-language") or "").strip().lower()

    if device_id:
        raw = f"did:{device_id}|ua:{user_agent[:120]}"
    else:
        ip = get_client_ip(request)
        raw = f"ip:{ip}|ua:{user_agent[:160]}|lang:{accept_lang[:40]}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:32]


def get_client_context(request: Request) -> Tuple[str, str]:
    """Return (client_ip, device_fingerprint)."""
    return get_client_ip(request), get_device_fingerprint(request)


# ── In-Memory Atomic Fallback Stores ─────────────────────────────────────────

_lock = threading.Lock()
# {key: (count, window_expiry_ts)}
_counters: Dict[str, Tuple[int, float]] = {}
# {key: (set_of_distinct_ids, window_expiry_ts)}
_distinct_sets: Dict[str, Tuple[Set[str], float]] = {}
# {key: expiry_ts}
_cooldowns: Dict[str, float] = {}


def _prune_expired(now: float) -> None:
    for k in list(_counters.keys()):
        if now >= _counters[k][1]:
            _counters.pop(k, None)
    for k in list(_distinct_sets.keys()):
        if now >= _distinct_sets[k][1]:
            _distinct_sets.pop(k, None)
    for k in list(_cooldowns.keys()):
        if now >= _cooldowns[k]:
            _cooldowns.pop(k, None)


def clear_all_in_memory() -> None:
    """Clear all in-memory rate-limit counters (primarily for tests)."""
    with _lock:
        _counters.clear()
        _distinct_sets.clear()
        _cooldowns.clear()


def get_redis_status() -> Dict[str, object]:
    """Ping Redis and report whether distributed rate limiting is active."""
    r = get_redis_client()
    if not r:
        return {"backend": "memory", "connected": False}
    try:
        r.ping()
        return {"backend": "redis", "connected": True}
    except Exception:
        return {"backend": "memory", "connected": False}


# ── Redis Lua Helpers ────────────────────────────────────────────────────────

LUA_FIXED_WINDOW_INCR = """
local key = KEYS[1]
local limit = tonumber(ARGV[1])
local window = tonumber(ARGV[2])

local current = tonumber(redis.call('GET', key) or '0')
if current >= limit then
    local ttl = redis.call('TTL', key)
    if ttl < 0 then ttl = window end
    return {0, ttl, 0}
end

local next_val = redis.call('INCR', key)
if next_val == 1 then
    redis.call('EXPIRE', key, window)
end
local ttl = redis.call('TTL', key)
if ttl < 0 then ttl = window end
return {1, ttl, math.max(0, limit - next_val)}
"""

LUA_DISTINCT_ID_CHECK = """
local key = KEYS[1]
local member = ARGV[1]
local max_distinct = tonumber(ARGV[2])
local window = tonumber(ARGV[3])

local exists = redis.call('SISMEMBER', key, member)
if exists == 1 then
    local ttl = redis.call('TTL', key)
    if ttl < 0 then ttl = window end
    return {1, ttl, redis.call('SCARD', key)}
end

local count = redis.call('SCARD', key)
if count >= max_distinct then
    local ttl = redis.call('TTL', key)
    if ttl < 0 then ttl = window end
    return {0, ttl, count}
end

redis.call('SADD', key, member)
if count == 0 then
    redis.call('EXPIRE', key, window)
end
local ttl = redis.call('TTL', key)
if ttl < 0 then ttl = window end
return {1, ttl, count + 1}
"""


# ── Public Rate Limit Operations ─────────────────────────────────────────────

def check_rate_limit(
    scope: str,
    identifier: str,
    limit: int,
    window_seconds: int,
) -> Tuple[bool, int, int]:
    """
    Increment and check a fixed-window rate limit.
    Returns (allowed, retry_after_seconds, remaining).
    """
    key = f"rl:{scope}:{_hash_key_part(identifier)}"
    r = get_redis_client()
    if r:
        try:
            res = r.eval(LUA_FIXED_WINDOW_INCR, 1, key, limit, window_seconds)
            allowed = int(res[0]) == 1
            retry_after = max(1, int(res[1]))
            remaining = max(0, int(res[2]))
            return allowed, retry_after, remaining
        except Exception as e:
            logger.warning(f"[RATE LIMIT] Redis check_rate_limit fallback: {e}")

    with _lock:
        now = time.time()
        _prune_expired(now)
        existing = _counters.get(key)
        if existing and now < existing[1]:
            count, exp = existing
            retry_after = max(1, math.ceil(exp - now))
            if count >= limit:
                return False, retry_after, 0
            next_count = count + 1
            _counters[key] = (next_count, exp)
            return True, retry_after, max(0, limit - next_count)
        else:
            exp = now + window_seconds
            _counters[key] = (1, exp)
            return True, window_seconds, max(0, limit - 1)


def check_and_record_distinct_id(
    scope: str,
    actor_key: str,
    target_id: str,
    max_distinct: int,
    window_seconds: int,
) -> Tuple[bool, int, int]:
    """
    Track distinct target IDs (e.g. Student IDs / usernames / emails) attempted
    by a single actor (device fingerprint or IP address) within a window.
    Prevents one device/IP from probing or logging into too many different accounts.
    Returns (allowed, retry_after_seconds, distinct_count).
    """
    key = f"rl:distinct:{scope}:{_hash_key_part(actor_key)}"
    member = _hash_key_part(target_id)
    r = get_redis_client()
    if r:
        try:
            res = r.eval(LUA_DISTINCT_ID_CHECK, 1, key, member, max_distinct, window_seconds)
            allowed = int(res[0]) == 1
            retry_after = max(1, int(res[1]))
            count = int(res[2])
            return allowed, retry_after, count
        except Exception as e:
            logger.warning(f"[RATE LIMIT] Redis distinct check fallback: {e}")

    with _lock:
        now = time.time()
        _prune_expired(now)
        existing = _distinct_sets.get(key)
        if existing and now < existing[1]:
            members, exp = existing
            retry_after = max(1, math.ceil(exp - now))
            if member in members:
                return True, retry_after, len(members)
            if len(members) >= max_distinct:
                return False, retry_after, len(members)
            members.add(member)
            _distinct_sets[key] = (members, exp)
            return True, retry_after, len(members)
        else:
            exp = now + window_seconds
            _distinct_sets[key] = ({member}, exp)
            return True, window_seconds, 1


def is_limited(scope: str, identifier: str, limit: int) -> Tuple[bool, int]:
    """Check WITHOUT incrementing whether a key has reached its limit."""
    key = f"rl:{scope}:{_hash_key_part(identifier)}"
    r = get_redis_client()
    if r:
        try:
            val = r.get(key)
            if val is not None and int(val) >= limit:
                ttl = r.ttl(key)
                return True, max(1, int(ttl if ttl and ttl > 0 else 60))
            return False, 0
        except Exception:
            pass

    with _lock:
        now = time.time()
        _prune_expired(now)
        existing = _counters.get(key)
        if existing and now < existing[1] and existing[0] >= limit:
            return True, max(1, math.ceil(existing[1] - now))
        return False, 0


def reset_limit(scope: str, identifier: str) -> None:
    """Clear a counter key (e.g. failed password attempts after successful login)."""
    key = f"rl:{scope}:{_hash_key_part(identifier)}"
    r = get_redis_client()
    if r:
        try:
            r.delete(key)
        except Exception:
            pass
    with _lock:
        _counters.pop(key, None)


def get_cooldown_remaining(scope: str, identifier: str) -> int:
    """Return remaining cooldown seconds, or 0 if not in cooldown."""
    key = f"rl:cd:{scope}:{_hash_key_part(identifier)}"
    r = get_redis_client()
    if r:
        try:
            ttl = r.ttl(key)
            return int(ttl) if ttl and ttl > 0 else 0
        except Exception:
            pass

    with _lock:
        now = time.time()
        exp = _cooldowns.get(key)
        if exp and now < exp:
            return max(1, math.ceil(exp - now))
        _cooldowns.pop(key, None)
        return 0


def set_cooldown(scope: str, identifier: str, seconds: int) -> None:
    """Set a cooldown marker for `seconds`."""
    key = f"rl:cd:{scope}:{_hash_key_part(identifier)}"
    r = get_redis_client()
    if r:
        try:
            r.setex(key, seconds, "1")
            return
        except Exception:
            pass
    with _lock:
        _cooldowns[key] = time.time() + seconds


def raise_rate_limit(detail: str, retry_after: int, remaining: Optional[int] = 0) -> None:
    """Raise a standardized HTTP 429 response with Retry-After header."""
    retry_sec = max(1, int(retry_after))
    headers = {
        "Retry-After": str(retry_sec),
    }
    if remaining is not None:
        headers["X-RateLimit-Remaining"] = str(max(0, remaining))
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=detail,
        headers=headers,
    )


def revoke_token_jti(jti: str, ttl_seconds: int) -> None:
    """Add a refresh token JTI to the revocation blocklist until its expiry."""
    if not jti or ttl_seconds <= 0:
        return
    key = f"jwt:revoked:{_hash_key_part(jti)}"
    r = get_redis_client()
    if r:
        try:
            r.setex(key, ttl_seconds, "1")
            return
        except Exception:
            pass
    with _lock:
        _cooldowns[key] = time.time() + ttl_seconds


def is_token_jti_revoked(jti: str) -> bool:
    """Check whether a refresh token JTI has been revoked / rotated."""
    if not jti:
        return False
    key = f"jwt:revoked:{_hash_key_part(jti)}"
    r = get_redis_client()
    if r:
        try:
            return r.exists(key) == 1
        except Exception:
            pass
    with _lock:
        now = time.time()
        exp = _cooldowns.get(key)
        if exp and now < exp:
            return True
        _cooldowns.pop(key, None)
        return False
