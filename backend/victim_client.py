"""HTTP client for the monitored Nuvé. store service. Measures real probe latency."""
import time
import httpx

from config import settings

TIMEOUT = httpx.Timeout(5.0)
ADMIN_TIMEOUT = httpx.Timeout(10.0)


async def metrics() -> dict:
    async with httpx.AsyncClient(timeout=TIMEOUT) as c:
        r = await c.get(f"{settings.victim_url}/metrics")
        r.raise_for_status()
        return r.json()


async def health() -> dict:
    async with httpx.AsyncClient(timeout=TIMEOUT) as c:
        r = await c.get(f"{settings.victim_url}/health")
        r.raise_for_status()
        return r.json()


async def logs() -> dict:
    async with httpx.AsyncClient(timeout=TIMEOUT) as c:
        r = await c.get(f"{settings.victim_url}/logs")
        r.raise_for_status()
        return r.json()


async def admin_reset() -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/reset",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def admin_leak() -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/leak",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def admin_crash() -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/crash",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def admin_slow() -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/slow",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def admin_stuck() -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/stuck",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def admin_deploy(slow_ms: int = 2000, version: str = "1.1-slow") -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/deploy",
            params={"slow_ms": slow_ms, "version": version},
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def admin_rollback() -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/rollback",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def get_deploy() -> dict:
    async with httpx.AsyncClient(timeout=TIMEOUT) as c:
        r = await c.get(
            f"{settings.victim_url}/admin/deploy",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def admin_log_injection() -> dict:
    async with httpx.AsyncClient(timeout=ADMIN_TIMEOUT) as c:
        r = await c.post(
            f"{settings.victim_url}/admin/log-injection",
            headers={"X-Admin-Token": settings.victim_admin_token},
        )
        r.raise_for_status()
        return r.json()


async def probe_products() -> dict:
    """Measure real wall-clock GET /api/products probe (status, item count, latency)."""
    t0 = time.perf_counter()
    async with httpx.AsyncClient(timeout=TIMEOUT) as c:
        r = await c.get(f"{settings.victim_url}/api/products")
        elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
        items_count = 0
        try:
            data = r.json()
            items_count = len(data.get("items") or [])
        except Exception:
            pass
        return {
            "ok": r.status_code == 200 and items_count > 0,
            "status_code": r.status_code,
            "items_count": items_count,
            "latency_ms": elapsed_ms,
        }


async def probe() -> dict:
    return await probe_products()
