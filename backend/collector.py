"""Probe-driven polling loop with async background diagnosis and multi-fault correlation."""
from __future__ import annotations

import asyncio
import time
from collections import deque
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
_consecutive_slow: int = 0
_consecutive_healthy: int = 0
_probe_history: deque[float] = deque(maxlen=60)
_diagnose_locks: dict[str, asyncio.Lock] = {}
_bg_tasks: set[asyncio.Task] = set()

ECOMMERCE_LOG = Path(__file__).resolve().parent.parent / "ecommerce-app" / "backend" / "ecommerce.log"


def cached_logs() -> list[str]:
    return _logs


def cached_logs_age() -> float:
    return round(time.time() - _logs_at, 1) if _logs_at else -1.0


def reset_counters() -> None:
    global _consecutive_down, _consecutive_slow, _consecutive_healthy
    _consecutive_down = 0
    _consecutive_slow = 0
    _consecutive_healthy = 0
    _probe_history.clear()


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


def _record_incident_evidence(
    iid: str,
    probe: dict | None,
    metrics: dict | None,
    logs: list[str],
    deploy_note: str | None = None,
) -> list[dict]:
    if probe is not None:
        db.add_evidence(
            iid,
            kind="probe",
            source=f"{settings.victim_url}/api/products",
            query="GET /api/products",
            result={
                "status_code": probe.get("status_code"),
                "ok": probe.get("ok"),
                "items_count": probe.get("items_count"),
                "latency_ms": probe.get("latency_ms"),
                "error": probe.get("error"),
            },
        )
    if metrics is not None:
        db.add_evidence(
            iid,
            kind="metrics",
            source=f"{settings.victim_url}/metrics",
            query="GET /metrics",
            result={
                "mem_pct": metrics.get("mem_pct"),
                "mem_mb": metrics.get("mem_mb"),
                "cpu_pct": metrics.get("cpu_pct"),
                "latency_ms": metrics.get("latency_ms"),
                "p95_latency_ms": metrics.get("p95_latency_ms"),
                "error_count": metrics.get("error_count"),
                "deploy_version": metrics.get("deploy_version"),
                "deploy_slow_ms": metrics.get("deploy_slow_ms"),
            },
        )
    if deploy_note:
        db.add_evidence(
            iid,
            kind="deploy",
            source="deploy.json",
            query="active release config",
            result={"note": deploy_note, "deploy_slow_ms": (metrics or {}).get("deploy_slow_ms", 0)},
        )
    if logs:
        db.add_evidence(
            iid,
            kind="logs",
            source="ecommerce.log",
            query="tail -n 15",
            result={"lines": logs[-15:]},
        )
    return db.list_evidence(iid)


def _schedule_diagnose(iid: str, incident_type: str, evidence: dict) -> None:
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return
    lock = _diagnose_locks.setdefault(iid, asyncio.Lock())
    if lock.locked():
        return

    async def _runner() -> None:
        async with lock:
            await diagnose(iid, incident_type, evidence)

    task = asyncio.create_task(_runner())
    _bg_tasks.add(task)
    task.add_done_callback(_bg_tasks.discard)


async def diagnose(iid: str, incident_type: str, evidence: dict) -> None:
    """Run evidence-bound RCA in background without stalling poll loop."""
    logs = _logs if incident_type == "service_outage" and _logs else await refresh_logs(force=True)
    ev_items = db.list_evidence(iid)
    if not ev_items:
        ev_items = _record_incident_evidence(
            iid,
            evidence.get("_probe"),
            evidence.get("_metrics"),
            logs,
        )
    result = await rca.analyze(incident_type, evidence, logs, evidence_items=ev_items)
    cur = db.get_incident(iid)
    update_fields: dict = {
        "root_cause": result["root_cause"],
        "confidence": result["confidence"],
        "tokens_in": int(result.get("tokens_in") or 0),
        "tokens_out": int(result.get("tokens_out") or 0),
        "cost_usd": float(result.get("cost_usd") or 0.0),
        "recommendation": {
            "action": result["action"],
            "risk": result["risk"],
            "reason": result["reason"],
            "alternative": result["alternative"],
            "evidence": result["evidence"],
            "evidence_ids": result.get("evidence_ids", []),
            "unsupported": bool(result.get("unsupported")),
            "candidates": result.get("candidates", []),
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
            "detail": (
                f"source={result.get('source')} confidence={result['confidence']} "
                f"ids={','.join(result.get('evidence_ids') or [])} "
                f"tokens={update_fields['tokens_in']}+{update_fields['tokens_out']}"
            ),
        },
    )
    if runtime.autonomous and not runtime.kill_switch:
        try:
            await lifecycle.approve_incident(iid, actor="sentinel")
            db.append_action(
                iid,
                {"ts": time.time(), "step": "auto_approve", "detail": "autonomous mode executed candidate 1"},
            )
        except Exception as e:
            db.append_action(
                iid,
                {"ts": time.time(), "step": "auto_approve", "detail": f"not executed: {e}"},
            )


_SEVERITY_RANK = {"info": 1, "warning": 2, "critical": 3}


def _open_correlated_incident(
    inc_type: str,
    severity: str,
    evidence: dict,
    probe: dict | None,
    metrics: dict | None,
    logs: list[str],
    detail: str,
    deploy_note: str | None = None,
) -> dict | None:
    corr_key = f"{settings.service_id}:{inc_type}"
    active_list = db.active_incidents()
    exact_matches = [e for e in active_list if (e.get("correlation_key") or "").split("#", 1)[0] == corr_key]

    if exact_matches:
        # Check most recent matching active incident
        existing = exact_matches[0]
        if any(x["status"] in ("approved", "executing", "recovering") for x in active_list):
            return existing
        if existing["status"] in ("diagnosed", "recovering"):
            if len(active_list) >= 3:
                db.add_audit_event(
                    actor="collector",
                    ip="",
                    action="open_incident",
                    target=corr_key,
                    decision="denied",
                    reason="Active incident cap (3) reached",
                )
                return None
            # Open linked child incident instead of mutating an already diagnosed/recovering one
            if any(
                (x.get("correlation_key") or "").startswith(f"{corr_key}#")
                and x["status"] not in ("diagnosed", "recovering")
                for x in exact_matches
            ):
                child = next(
                    x for x in exact_matches
                    if (x.get("correlation_key") or "").startswith(f"{corr_key}#")
                    and x["status"] not in ("diagnosed", "recovering")
                )
                db.append_action(child["id"], {"ts": time.time(), "step": "recurrence", "detail": detail})
                _record_incident_evidence(child["id"], probe, metrics, logs, deploy_note=deploy_note)
                if _SEVERITY_RANK.get(severity, 0) > _SEVERITY_RANK.get(child.get("severity", "info"), 0):
                    db.update_incident(child["id"], severity=severity)
                return db.get_incident(child["id"])

            suffix = len(exact_matches) + 1
            child_key = f"{corr_key}#{suffix}"
            child_ev = {**evidence, "parent_incident_id": existing["id"]}
            child = db.create_incident(
                settings.service_id,
                {"type": inc_type, "severity": severity, "evidence": child_ev},
                correlation_key=child_key,
            )
            db.append_action(
                child["id"],
                {"ts": time.time(), "step": "detect", "detail": f"Linked child of {existing['id']}: {detail}"},
            )
            _record_incident_evidence(child["id"], probe, metrics, logs, deploy_note=deploy_note)
            _schedule_diagnose(child["id"], inc_type, child_ev)
            return child

        # Accumulate recurrence evidence (capped at 12 action rows to keep ledger concise) & escalate severity
        cur_actions = existing.get("action_log") or []
        if len(cur_actions) < 12:
            db.append_action(existing["id"], {"ts": time.time(), "step": "recurrence", "detail": detail})
            _record_incident_evidence(existing["id"], probe, metrics, logs, deploy_note=deploy_note)
        updates: dict = {}
        if _SEVERITY_RANK.get(severity, 0) > _SEVERITY_RANK.get(existing.get("severity", "info"), 0):
            updates["severity"] = severity
        if existing["status"] == "arming":
            updates["status"] = "detected"
            updates["evidence"] = evidence
            updates["correlation_key"] = corr_key
        if updates:
            db.update_incident(existing["id"], **updates)
        if existing["status"] == "arming":
            _schedule_diagnose(existing["id"], inc_type, evidence)
        return db.get_incident(existing["id"])

    # Also promote an arming memory_exhaustion placeholder if type matches
    for existing in active_list:
        if existing["status"] == "arming" and inc_type == "memory_exhaustion":
            db.update_incident(
                existing["id"],
                status="detected",
                severity=severity,
                evidence=evidence,
                correlation_key=corr_key,
            )
            db.append_action(existing["id"], {"ts": time.time(), "step": "detect", "detail": detail})
            _record_incident_evidence(existing["id"], probe, metrics, logs, deploy_note=deploy_note)
            _schedule_diagnose(existing["id"], inc_type, evidence)
            return db.get_incident(existing["id"])

    if len(active_list) >= 3:
        db.add_audit_event(
            actor="collector",
            ip="",
            action="open_incident",
            target=corr_key,
            decision="denied",
            reason="Active incident cap (3) reached",
        )
        return None

    inc = db.create_incident(
        settings.service_id,
        {"type": inc_type, "severity": severity, "evidence": evidence},
        correlation_key=corr_key,
    )
    db.append_action(inc["id"], {"ts": time.time(), "step": "detect", "detail": detail})
    _record_incident_evidence(inc["id"], probe, metrics, logs, deploy_note=deploy_note)
    _schedule_diagnose(inc["id"], inc_type, evidence)
    return inc


def _open_predictive_incident(
    anomaly: dict,
    probe: dict | None,
    metrics: dict | None,
    logs: list[str],
) -> dict | None:
    """Create an advisory-only predictive incident. No diagnosis, no remediation."""
    corr_key = f"{settings.service_id}:predictive_warning"
    for existing in db.list_incidents(20):
        if (existing.get("correlation_key") or "").split("#", 1)[0] == corr_key and existing["status"] in ("predicted", "arming", "detected"):
            db.append_action(
                existing["id"],
                {"ts": time.time(), "step": "recurrence", "detail": anomaly["evidence"].get("reason", "trend continued")},
            )
            _record_incident_evidence(existing["id"], probe, metrics, logs)
            return existing
    if len(db.active_incidents()) >= 3:
        db.add_audit_event(
            actor="collector",
            ip="",
            action="open_incident",
            target=corr_key,
            decision="denied",
            reason="Active incident cap (3) reached",
        )
        return None
    reason = anomaly["evidence"].get("reason", "projected threshold crossing")
    inc = db.create_incident(settings.service_id, anomaly, status="predicted", correlation_key=corr_key)
    db.update_incident(
        inc["id"],
        root_cause=reason,
        confidence=0.78,
        recommendation={
            "action": "",
            "risk": "low",
            "reason": "Early predictive warning only — observe trend before remediation.",
            "candidates": [],
            "source": "predictive",
            "evidence": [reason],
        },
    )
    db.append_action(
        inc["id"],
        {"ts": time.time(), "step": "predict", "detail": reason},
    )
    _record_incident_evidence(inc["id"], probe, metrics, logs)
    return db.get_incident(inc["id"])


async def poll_once() -> dict | None:
    """One probe-first poll cycle. Ignores synthetic booleans and measures real HTTP + OS health."""
    global _consecutive_down, _consecutive_slow, _consecutive_healthy

    probe_res: dict | None = None
    metrics_res: dict | None = None

    probe_raw, metrics_raw = await asyncio.gather(
        victim_client.probe_products(),
        victim_client.metrics(),
        return_exceptions=True,
    )

    metrics_err: Exception | None = metrics_raw if isinstance(metrics_raw, Exception) else None
    metrics_res = None if isinstance(metrics_raw, Exception) else metrics_raw
    if isinstance(probe_raw, Exception):
        probe_res = {
            "ok": False,
            "status_code": 0,
            "items_count": 0,
            "latency_ms": 5000.0,
            "error": f"{type(probe_raw).__name__}: {probe_raw}",
        }
    else:
        probe_res = probe_raw

    if metrics_res is None or not probe_res.get("ok"):
        _consecutive_down += 1
        _consecutive_slow = 0
        _consecutive_healthy = 0
        # Ignore a single transient probe timeout while /metrics is still healthy; real 503/504 or refused connection opens immediately
        if metrics_res is not None and probe_res.get("status_code") not in (503, 504) and _consecutive_down < 2:
            return dict(metrics_res)
        raw_err = (
            f"{type(metrics_err).__name__}: {metrics_err}"
            if metrics_err is not None
            else str(probe_res.get("error") or f"HTTP {probe_res.get('status_code')} from storefront probe")
        )
        err_msg = (
            "Store unreachable — connection refused"
            if metrics_err is not None or probe_res.get("status_code") == 0
            else raw_err
        )
        db.set_meta("last_error", err_msg)
        down_sample = {
            "mem_pct": float((metrics_res or {}).get("mem_pct") or (100.0 if probe_res.get("status_code") == 503 else 0.0)),
            "mem_mb": float((metrics_res or {}).get("mem_mb") or 0.0),
            "cpu_pct": float((metrics_res or {}).get("cpu_pct") or 0.0),
            "latency_ms": float(probe_res.get("latency_ms") or 5000.0),
            "requests": int((metrics_res or {}).get("requests") or 0),
            "errors": int((metrics_res or {}).get("errors") or _consecutive_down),
            "leak_active": bool((metrics_res or {}).get("leak_active", False)),
            "disk_pct": float((metrics_res or {}).get("disk_pct") or 41.0),
            "net_mbps": float((metrics_res or {}).get("net_mbps") or 0.0),
            "uptime_s": float((metrics_res or {}).get("uptime_s") or 0.0),
        }
        db.add_sample(down_sample)
        logs = _logs or _read_disk_logs()
        evidence = {
            "consecutive_failures": _consecutive_down,
            "target_url": settings.victim_url,
            "error": err_msg,
            "raw_error": raw_err,
            "mem_now_pct": down_sample["mem_pct"],
            "latency_ms_now": down_sample["latency_ms"],
            "probe_status_code": probe_res.get("status_code"),
        }
        inc = _open_correlated_incident(
            "service_outage",
            "critical",
            evidence,
            probe_res,
            metrics_res,
            logs,
            err_msg,
        )
        if inc and not inc.get("root_cause"):
            db.update_incident(inc["id"], root_cause=err_msg)
        return down_sample

    # Healthy HTTP reachability; evaluate latency and statistical drift from observed series
    _consecutive_down = 0
    probe_lat = float(probe_res.get("latency_ms") or 0.0)
    _probe_history.append(probe_lat)

    sample = dict(metrics_res)
    # Record real measured storefront latency in sample telemetry
    sample["latency_ms"] = round(max(float(metrics_res.get("latency_ms") or 0.0), probe_lat), 2)
    db.add_sample(sample)
    db.set_meta("last_poll", str(time.time()))
    db.set_meta("last_error", "")
    logs = await refresh_logs()

    if probe_lat >= 800.0:
        _consecutive_slow += 1
    else:
        _consecutive_slow = 0

    # Check statistical detector across recent observed samples & probe latencies
    samples = db.recent_samples(30)
    anomaly = detector.evaluate(samples, probe_latencies=list(_probe_history))
    if anomaly:
        ev = dict(anomaly["evidence"])
        ev["deploy_slow_ms"] = metrics_res.get("deploy_slow_ms", 0)
        ev["deploy_version"] = metrics_res.get("deploy_version", "1.0")
        if anomaly["type"] == "predictive_warning":
            _open_predictive_incident(anomaly, probe_res, metrics_res, logs)
        else:
            _open_correlated_incident(
                anomaly["type"],
                anomaly["severity"],
                ev,
                probe_res,
                metrics_res,
                logs,
                f"{anomaly['type']} detected via statistical monitor",
            )

    # Sustained probe SLO breach (>800ms on 2+ consecutive polls): bad_deploy or latency_degradation
    if _consecutive_slow >= 2:
        deploy_slow_ms = int(metrics_res.get("deploy_slow_ms") or 0)
        mem_now = float(sample.get("mem_pct") or 0.0)
        is_bad_deploy = deploy_slow_ms > 0
        inc_type = "bad_deploy" if is_bad_deploy else "latency_degradation"
        ev = {
            "consecutive_slow_probes": _consecutive_slow,
            "latency_ms_now": round(probe_lat, 1),
            "mem_now_pct": round(mem_now, 1),
            "deploy_version": metrics_res.get("deploy_version", "1.0"),
            "deploy_slow_ms": deploy_slow_ms,
            "error": (
                f"Active deploy v{metrics_res.get('deploy_version', '1.0')} adds {deploy_slow_ms}ms latency per product request"
                if deploy_slow_ms > 0
                else f"Storefront probe latency {int(probe_lat)}ms exceeds 800ms SLO"
            ),
        }
        _open_correlated_incident(
            inc_type,
            "critical" if probe_lat >= 1500 else "warning",
            ev,
            probe_res,
            metrics_res,
            logs,
            f"{inc_type}: probe {int(probe_lat)}ms > 800ms for {_consecutive_slow} consecutive polls",
            deploy_note=f"deploy.json slow_ms={deploy_slow_ms}" if deploy_slow_ms > 0 else None,
        )

    # Retry diagnosis if an active incident lacks recommendation
    for act_inc in db.active_incidents():
        if act_inc["status"] == "detected" and not act_inc.get("recommendation"):
            _schedule_diagnose(act_inc["id"], act_inc["type"], act_inc.get("evidence") or {})

    # Unstick any orphaned executing/recovering incident whose background coroutine is no longer active
    import lifecycle
    running_ids = lifecycle.running_incident_ids()
    now_watchdog = time.time()
    for act_inc in db.active_incidents():
        if act_inc["status"] in ("executing", "recovering") and act_inc["id"] not in running_ids:
            age_s = now_watchdog - float(act_inc.get("updated_at") or act_inc["created_at"])
            if age_s >= 30.0:
                db.update_incident(act_inc["id"], status="diagnosed")
                db.append_action(act_inc["id"], {"ts": now_watchdog, "step": "recover_state", "detail": "Returned stalled remediation to Awaiting Approval"})

    # Reconcile stale open alerts automatically if the target has been genuinely healthy for 3 consecutive polls
    deploy_slow = int(metrics_res.get("deploy_slow_ms") or 0)
    mem_pct_now = float(sample.get("mem_pct") or 0.0)
    cpu_pct_now = float(sample.get("cpu_pct") or 0.0)
    if not anomaly and _consecutive_slow == 0 and deploy_slow == 0 and probe_lat < 800.0 and mem_pct_now < runtime.mem_warn_pct and cpu_pct_now < 80.0:
        _consecutive_healthy += 1
        if _consecutive_healthy >= 3:
            now_ts = time.time()
            for open_inc in db.list_incidents(20):
                age_s = now_ts - float(open_inc.get("updated_at") or open_inc["created_at"])
                is_stuck_exec = open_inc["status"] in ("executing", "recovering") and (
                    open_inc["id"] not in running_ids or age_s >= 12.0
                )
                if open_inc["status"] in ("arming", "detected", "diagnosed", "predicted") or is_stuck_exec:
                    now_ts = time.time()
                    ver = {
                        "recovered": True,
                        "duration_s": round(max(1.0, now_ts - (open_inc.get("detected_at") or open_inc["created_at"])), 1),
                        "before": {"mem_pct": open_inc.get("evidence", {}).get("mem_now_pct"), "latency_ms": open_inc.get("evidence", {}).get("latency_ms_now")},
                        "after": {"mem_pct": round(mem_pct_now, 1), "latency_ms": round(probe_lat, 1), "cpu_pct": sample.get("cpu_pct")},
                        "checks": [
                            {"name": "/api/products 200", "observed": f"{probe_res.get('items_count', 0)} items", "threshold": "> 0 items", "passed": True},
                            {"name": "Probe latency", "observed": f"{round(probe_lat, 1)} ms", "threshold": "< 800 ms", "passed": True},
                            {"name": "Process memory", "observed": f"{round(mem_pct_now, 1)}%", "threshold": f"< {runtime.mem_warn_pct:.0f}%", "passed": True},
                        ],
                        "attempts": int((open_inc.get("verification") or {}).get("attempts") or 1),
                        "final_action": "auto_recovered",
                    }
                    db.update_incident(open_inc["id"], status="recovered", resolved_at=now_ts, verification=ver)
                    db.append_action(
                        open_inc["id"],
                        {"ts": now_ts, "step": "verify", "ok": True, "detail": "Storefront recovered cleanly across 3x consecutive healthy probes."},
                    )
    else:
        _consecutive_healthy = 0

    return sample


async def run() -> None:
    while True:
        try:
            await poll_once()
        except Exception as e:
            db.set_meta("last_error", f"{type(e).__name__}: {e}")
        await asyncio.sleep(settings.poll_seconds)


def arm(evidence: dict | None = None) -> dict:
    for inc in db.active_incidents():
        if inc.get("type") == "memory_exhaustion":
            return inc
    anomaly = {
        "type": "memory_exhaustion",
        "severity": "warning",
        "evidence": evidence or {"phase": "armed", "note": "waiting for statistical memory drift"},
    }
    inc = db.create_incident(settings.service_id, anomaly, correlation_key=f"{settings.service_id}:memory_exhaustion")
    db.update_incident(inc["id"], status="arming")
    db.append_action(inc["id"], {"ts": time.time(), "step": "arm", "detail": "fault armed on Nuvé. storefront"})
    return db.get_incident(inc["id"])  # type: ignore[return-value]
