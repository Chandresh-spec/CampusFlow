from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.config import get_settings
from app.database import init_db
from app.routers import auth, profile, academic, resource, notice, chat

settings = get_settings()

import asyncio
from sqlalchemy import text
from app.database import async_session_factory
from app.services import rate_limiter
from app.worker import poll_sqs_loop

@asynccontextmanager
async def lifespan(app: FastAPI):
    try:
        await init_db()
    except Exception as e:
        print(f"[DB] init_db note: {e}")

    redis_state = rate_limiter.get_redis_status()
    if redis_state["connected"]:
        print("[REDIS] Connected — distributed OTP & rate limiting ACTIVE")
    else:
        print("[REDIS] Unavailable — using in-memory OTP & rate limiting fallback")

    worker_task = None
    if settings.SQS_QUEUE_URL:
        worker_task = asyncio.create_task(poll_sqs_loop())

    yield

    if worker_task:
        worker_task.cancel()
        try:
            await worker_task
        except asyncio.CancelledError:
            pass

app = FastAPI(
    title="Smart College System API",
    version="1.0.0",
    lifespan=lifespan
)

@app.middleware("http")
async def normalize_api_trailing_slash(request: Request, call_next):
    """Avoid 307 redirects leaking internal Docker hostnames (e.g. backend:8000)
    when Next.js rewrites strip trailing slashes from /api/* requests."""
    path = request.scope.get("path", "")
    if (
        path
        and not path.endswith("/")
        and path.startswith(("/api/", "/resource/api/", "/academic/api/", "/notice/api/", "/Genai/api/"))
    ):
        candidate = path + "/"
        if any(getattr(route, "path", None) == candidate for route in app.routes):
            request.scope["path"] = candidate
            if "raw_path" in request.scope:
                request.scope["raw_path"] = candidate.encode("utf-8")
    return await call_next(request)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        settings.FRONTEND_URL,
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://smart-college.duckdns.org",
        "https://smart-college.duckdns.org",
        "http://campus-flow.duckdns.org",
        "https://campus-flow.duckdns.org",
    ],
    allow_origin_regex=r"https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Retry-After", "X-RateLimit-Remaining"],
)

app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(academic.router)
app.include_router(resource.router, prefix="/resource/api")
app.include_router(resource.router, prefix="/api")
app.include_router(notice.router)
app.include_router(chat.router)
app.include_router(chat.chat_group_router)

import os
from fastapi.staticfiles import StaticFiles

data_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "data"))
os.makedirs(data_dir, exist_ok=True)
app.mount("/data", StaticFiles(directory=data_dir), name="data")

@app.get("/health", tags=["system"])
async def health_check():
    return {"status": "ok"}

@app.get("/health/ready", tags=["system"])
async def readiness_check():
    redis_state = rate_limiter.get_redis_status()
    db_ok = False
    try:
        async with async_session_factory() as session:
            await session.execute(text("SELECT 1"))
            db_ok = True
    except Exception:
        db_ok = False
    return {
        "status": "ok" if db_ok else "degraded",
        "database": "connected" if db_ok else "error",
        "redis": "connected" if redis_state["connected"] else "fallback",
        "rate_limiter_backend": redis_state["backend"],
    }
