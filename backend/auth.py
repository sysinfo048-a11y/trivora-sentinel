"""Control-plane authentication, basic-auth middleware, and per-IP chat rate limiting."""
from __future__ import annotations

import base64
import hmac
import time
from collections import defaultdict, deque
from urllib.parse import urlparse

from fastapi import Header, HTTPException, Request
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse, Response

from config import settings

_CHAT_BUCKETS: dict[str, deque[float]] = defaultdict(deque)
CHAT_LIMIT_PER_MIN = 10


def verify_demo_token_value(token: str | None) -> bool:
    if not settings.demo_token:
        return True
    if not token:
        return False
    return hmac.compare_digest(token.strip(), settings.demo_token)


def require_demo_token(x_demo_token: str | None = Header(default=None)) -> None:
    if not verify_demo_token_value(x_demo_token):
        raise HTTPException(status_code=401, detail="Authentication required")


def check_chat_rate_limit(request: Request) -> None:
    ip = request.client.host if request.client else "unknown"
    now = time.time()
    bucket = _CHAT_BUCKETS[ip]
    while bucket and now - bucket[0] > 60.0:
        bucket.popleft()
    if len(bucket) >= CHAT_LIMIT_PER_MIN:
        raise HTTPException(status_code=429, detail="Rate limit exceeded (10 requests/min)")
    bucket.append(now)


def validate_llm_base_url(url: str) -> str:
    clean = url.strip()
    if not clean:
        return ""
    parsed = urlparse(clean)
    allowed = {h.strip().lower() for h in settings.allowed_llm_hosts.split(",") if h.strip()}
    if parsed.scheme != "https" or (parsed.hostname or "").lower() not in allowed:
        raise HTTPException(status_code=400, detail="Disallowed LLM baseUrl host or non-HTTPS scheme")
    return clean


class BasicAuthMiddleware(BaseHTTPMiddleware):
    """Enforce HTTP Basic Auth on sensitive raw-log proxy routes when DASH_PASS is configured."""

    async def dispatch(self, request: Request, call_next) -> Response:
        if not settings.dash_pass:
            return await call_next(request)
        path = request.url.path
        # Protect sensitive raw log endpoints; keep dashboard UI and mutating actions (protected by X-Demo-Token) accessible without repeated browser popups
        if not path.endswith("/logs"):
            return await call_next(request)

        auth_hdr = request.headers.get("Authorization", "")
        if not auth_hdr.startswith("Basic "):
            return Response(
                status_code=401,
                headers={"WWW-Authenticate": 'Basic realm="Project Sentinel"'},
                content="Authentication required",
            )
        try:
            decoded = base64.b64decode(auth_hdr[6:]).decode("utf-8")
            user, password = decoded.split(":", 1)
        except Exception:
            return JSONResponse(status_code=403, content={"detail": "Invalid credentials"})

        user_ok = hmac.compare_digest(user, settings.dash_user)
        pass_ok = hmac.compare_digest(password, settings.dash_pass)
        if not (user_ok and pass_ok):
            return JSONResponse(status_code=403, content={"detail": "Invalid credentials"})

        return await call_next(request)
