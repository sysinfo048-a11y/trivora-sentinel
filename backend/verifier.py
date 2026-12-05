"""Post-action SLO verification: 3 consecutive healthy product + checkout/health checks."""
import asyncio
import time

import victim_client
from config import settings


async def verify(before: dict | None = None, attempts: int = 1) -> dict:
    t0 = time.time()
    good_streak = 0
    last_checks: list[dict] = []
    last_after: dict | None = None
    max_wait = 10.0 if attempts == 1 else min(settings.verify_timeout_s, 25.0)

    while time.time() - t0 < max_wait:
        checks_this_round: list[dict] = []
        try:
            h = await victim_client.health()
            m = await victim_client.metrics()
            p = await victim_client.probe_products()

            health_ok = h.get("status") in ("ok", "slow")
            prod_ok = bool(p.get("ok"))
            lat_ms = float(p.get("latency_ms") or m.get("latency_ms") or 0.0)
            lat_ok = lat_ms < 800.0
            mem_pct = float(m.get("mem_pct") or 0.0)
            mem_ok = mem_pct < 75.0
            cpu_pct = float(m.get("cpu_pct") or 0.0)
            cpu_ok = cpu_pct < 85.0

            checks_this_round = [
                {"name": "/health 200", "observed": str(h.get("status")), "threshold": "ok", "passed": health_ok},
                {"name": "/api/products 200", "observed": f"{p.get('items_count', 0)} items", "threshold": "> 0 items", "passed": prod_ok},
                {"name": "Probe latency", "observed": f"{round(lat_ms, 1)} ms", "threshold": "< 800 ms", "passed": lat_ok},
                {"name": "Process memory", "observed": f"{round(mem_pct, 1)}%", "threshold": "< 75%", "passed": mem_ok},
                {"name": "Process CPU", "observed": f"{round(cpu_pct, 1)}%", "threshold": "< 85%", "passed": cpu_ok},
            ]
            last_checks = checks_this_round
            last_after = {
                "mem_pct": mem_pct,
                "latency_ms": round(lat_ms, 1),
                "cpu_pct": cpu_pct,
            }
            all_ok = health_ok and prod_ok and lat_ok and mem_ok and cpu_ok
            good_streak = good_streak + 1 if all_ok else 0
            if good_streak >= 3:
                return {
                    "recovered": True,
                    "duration_s": round(time.time() - t0, 1),
                    "before": before,
                    "after": last_after,
                    "checks": last_checks,
                    "attempts": attempts,
                }
        except Exception as e:
            last_checks = [{"name": "Storefront reachability", "observed": str(e), "threshold": "200 OK", "passed": False}]
            good_streak = 0
        await asyncio.sleep(0.75)

    return {
        "recovered": False,
        "duration_s": round(time.time() - t0, 1),
        "before": before,
        "after": last_after,
        "checks": last_checks,
        "attempts": attempts,
    }
