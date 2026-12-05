"""Real polling loop supporting both degraded metrics and hard process outages."""
import asyncio
import time
from pathlib import Path

import db
import detector
import lifecycle
import rca
import victim_client
from config import settings
from runtime import runtime

_logs: list[str] = []
_logs_at: float = 0.0
_consecutive_down: int = 0
ECOMMERCE_LOG = Path(__file__).resolve().parent.parent / "ecommerce-app" / "backend" / "ecommerce.log"


def cached_logs() -> list[str]:
    return _logs


def cached_logs_age() -> float:
    return round(time.time() - _logs_at, 1) if _logs_at else -1.0


def _read_disk_logs() -> list[str]:
    if not ECOMMERCE_LOG.exists():
        return []
    try:
        lines = ECOMMERCE_LOG.read_text(encoding="utf-8", errors="ignore").splitlines()
        return lines[-60:]
    except OSError:
        return []


async def refresh_logs(force: bool = False) -> list[str]:
    global _logs, _logs_at
    if not force and time.time() - _logs_at < 4:
        return _logs
    try:
        _logs = (await victim_client.logs()).get("lines", [])
        _logs_at = time.time()
    except Exception:
        disk = _read_disk_logs()
        if disk:
            _logs = disk
            _logs_at = time.time()
    return _logs


async def diagnose(iid: str, incident_type: str, evidence: dict) -> None:
    """Run RCA and write the result."""
    logs = await refresh_logs(force=True)
    result = await rca.analyze(incident_type, evidence, logs)
    cur = db.get_incident(iid)
    update_fields: dict = {
        "root_cause": result["root_cause"],
        "confidence": result["confidence"],
        "recommendation": {
            "action": result["action"],
            "risk": result["risk"],
            "reason": result["reason"],
            "alternative": result["alternative"],
            "evidence": result["evidence"],
            "source": result.get("source", "llm"),
            "ai_error": result.get("ai_error"),
            "double_check": result.get("double_check"),
            "safety": result.get("safety"),
        },
    }
    if cur and cur["status"] in ("arming", "detected"):
        update_fields["status"] = "diagnosed"
    db.update_incident(iid, **update_fields)
    db.append_action(
        iid,
        {
            "ts": time.time(),
            "step": "diagnose",
            "detail": f"source={result.get('source')} confidence={result['confidence']}",
        },
    )
    if runtime.autonomous:
        try:
            await lifecycle.approve_incident(iid)
            db.append_action(
                iid,
                {"ts": time.time(), "step": "auto_approve", "detail": "autonomous mode executed the plan"},
            )
        except Exception as e:
            db.append_action(
                iid,
                {"ts": time.time(), "step": "auto_approve", "detail": f"not executed: {e}"},
            )


async def poll_once() -> dict | None:
    """One real poll. Detects both metric degradation and hard server outages."""
    global _consecutive_down
    try:
        m = await victim_client.metrics()
        _consecutive_down = 0
        db.add_sample(m)
        db.set_meta("last_poll", str(time.time()))
        db.set_meta("last_error", "")
        await refresh_logs()
    except Exception as e:
        _consecutive_down += 1
        err_msg = f"{type(e).__name__}: {e}"
        db.set_meta("last_error", err_msg)
        down_sample = {
            "mem_pct": 100.0,
            "mem_mb": 512.0,
            "cpu_pct": 0.0,
            "latency_ms": 5000.0,
            "requests": 0,
            "errors": _consecutive_down,
            "leak_active": False,
            "disk_pct": 41.0,
            "net_mbps": 0.0,
            "uptime_s": 0.0,
        }
        db.add_sample(down_sample)
        await refresh_logs(force=True)
        active = db.active_incident()
        if not active and _consecutive_down >= 1:
            anomaly = {
                "type": "service_outage",
                "severity": "critical",
                "evidence": {
                    "consecutive_failures": _consecutive_down,
                    "target_url": settings.victim_url,
                    "error": "Website server stopped responding",
                    "mem_now_pct": 100.0,
                    "latency_ms_now": 5000.0,
                    "requests_delta": 0,
                },
            }
            inc = db.create_incident(settings.service_id, anomaly)
            db.append_action(
                inc["id"],
                {
                    "ts": time.time(),
                    "step": "detect",
                    "detail": "Website stopped responding — outage alert triggered immediately",
                },
            )
            await diagnose(inc["id"], anomaly["type"], anomaly["evidence"])
        return down_sample

    active = db.active_incident()
    if (m.get("crashed") or m.get("stuck") or m.get("slow") or float(m.get("latency_ms") or 0) >= 1000) and not active:
        is_slow = bool(m.get("slow")) and not bool(m.get("stuck")) and not bool(m.get("crashed"))
        inc_type = "latency_degradation" if is_slow else "service_outage"
        sev = "warning" if is_slow else "critical"
        reason = (
            "Website is loading very slowly (>2s per page)"
            if is_slow
            else "Website is stuck or showing an offline error"
        )
        anomaly = {
            "type": inc_type,
            "severity": sev,
            "evidence": {
                "consecutive_failures": 1,
                "target_url": settings.victim_url,
                "error": reason,
                "mem_now_pct": float(m.get("mem_pct") or 50.0),
                "latency_ms_now": float(m.get("latency_ms") or 2400.0),
                "latency_ms_start": 25.0,
                "window_s": 1.5,
                "requests_delta": 0,
            },
        }
        inc = db.create_incident(settings.service_id, anomaly)
        db.append_action(
            inc["id"],
            {
                "ts": time.time(),
                "step": "detect",
                "detail": f"{reason} — alert triggered automatically",
            },
        )
        await diagnose(inc["id"], anomaly["type"], anomaly["evidence"])
        return m

    anomaly = detector.evaluate(db.recent_samples(20))

    if active:
        if active["status"] == "arming" and anomaly:
            db.update_incident(
                active["id"],
                status="detected",
                severity=anomaly["severity"],
                evidence=anomaly["evidence"],
            )
            db.append_action(
                active["id"],
                {
                    "ts": time.time(),
                    "step": "detect",
                    "detail": f"{anomaly['type']} crossed {runtime.mem_warn_pct:.0f}% threshold",
                },
            )
            await diagnose(active["id"], anomaly["type"], anomaly["evidence"])
        elif active["status"] == "detected" and not active.get("recommendation"):
            await diagnose(active["id"], active["type"], active.get("evidence") or {})
        return m

    if anomaly:
        inc = db.create_incident(settings.service_id, anomaly)
        db.append_action(
            inc["id"],
            {
                "ts": time.time(),
                "step": "detect",
                "detail": f"{anomaly['type']} ({anomaly['severity']})",
            },
        )
        await diagnose(inc["id"], anomaly["type"], anomaly["evidence"])
    return m


async def run() -> None:
    while True:
        try:
            await poll_once()
        except Exception as e:
            db.set_meta("last_error", f"{type(e).__name__}: {e}")
        await asyncio.sleep(settings.poll_seconds)


def arm(evidence: dict | None = None) -> dict:
    existing = db.active_incident()
    if existing:
        return existing
    anomaly = {
        "type": "memory_exhaustion",
        "severity": "warning",
        "evidence": evidence or {"phase": "armed", "note": "waiting for the leak to cross the threshold"},
    }
    inc = db.create_incident(settings.service_id, anomaly)
    db.update_incident(inc["id"], status="arming")
    db.append_action(inc["id"], {"ts": time.time(), "step": "arm", "detail": "fault armed on FlipMart"})
    return db.get_incident(inc["id"])  # type: ignore[return-value]
