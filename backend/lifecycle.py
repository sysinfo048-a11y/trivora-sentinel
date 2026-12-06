"""Incident lifecycle: ranked candidates, approve -> execute -> verify -> fallback -> close."""
import asyncio
import time

import db
import executor
import verifier
from config import settings
from runtime import runtime

_tasks: set[asyncio.Task] = set()
_running_iids: set[str] = set()


def running_incident_ids() -> set[str]:
    return set(_running_iids)


def _sync_siblings(parent_iid: str, service: str, status: str, detail: str) -> None:
    for sibling in db.active_incidents():
        if sibling["id"] != parent_iid and sibling.get("service") == service and sibling["status"] in ("executing", "recovering"):
            kwargs = {"resolved_at": time.time()} if status == "recovered" else {}
            db.update_incident(sibling["id"], status=status, **kwargs)
            db.append_action(sibling["id"], {"ts": time.time(), "step": "sync", "ok": status == "recovered", "detail": detail})


def _candidates_for(inc: dict, action_override: str | None = None) -> list[dict]:
    rec = inc.get("recommendation") or {}
    cands = list(rec.get("candidates") or [])
    if not cands:
        act = rec.get("action") or "reset_state"
        cands = [
            {
                "rank": 1,
                "action": "reset_state" if act == "restart_service" else act,
                "target": settings.service_id,
                "risk": rec.get("risk", "low"),
                "reason": rec.get("reason", "Clear runtime state and restore baseline"),
            }
        ]
    if action_override:
        mapped = "reset_state" if action_override == "restart-service" else action_override
        ordered = [c for c in cands if c.get("action") == mapped]
        if not ordered:
            ordered = [{"rank": 1, "action": mapped, "target": settings.service_id, "risk": "medium", "reason": "Operator selected action"}]
        return ordered + [c for c in cands if c.get("action") != mapped]
    return cands


async def run_incident(iid: str, action_override: str | None = None, actor: str = "sentinel", ip: str = "") -> None:
    inc = db.get_incident(iid)
    if not inc:
        return
    _running_iids.add(iid)
    svc = inc.get("service", settings.service_id)
    try:
        before = db.latest_sample() or {}
        candidates = _candidates_for(inc, action_override=action_override)
        attempts: list[dict] = list((inc.get("verification") or {}).get("attempts_log") or [])
        before_view = {
            "mem_pct": before.get("mem_pct"),
            "latency_ms": before.get("latency_ms"),
            "cpu_pct": before.get("cpu_pct"),
        }

        max_attempts = min(2, len(candidates))
        start_idx = min(len(attempts), max_attempts - 1) if attempts and not action_override else 0
        explicit_approval = actor != "sentinel" or action_override is not None

        for idx in range(start_idx, max_attempts):
            cand = candidates[idx]
            act_name = cand.get("action", "reset_state")
            risk = cand.get("risk", "low")

            # Policy gate: medium/high risk requires explicit approval unless autonomous mode or explicit human approve
            if idx > 0 and risk in ("medium", "high") and runtime.require_approval and not (explicit_approval and idx == start_idx):
                rec_update = dict(inc.get("recommendation") or {})
                rec_update["action"] = act_name
                rec_update["risk"] = risk
                rec_update["reason"] = cand.get("reason", rec_update.get("reason", ""))
                db.update_incident(
                    iid,
                    status="diagnosed",
                    recommendation=rec_update,
                    verification={
                        "recovered": False,
                        "duration_s": 0.0,
                        "before": before_view,
                        "after": attempts[-1].get("after") if attempts else None,
                        "checks": attempts[-1].get("checks", []) if attempts else [],
                        "attempts": len(attempts),
                        "attempts_log": attempts,
                    },
                )
                db.append_action(
                    iid,
                    {
                        "ts": time.time(),
                        "step": "awaiting_approval",
                        "ok": False,
                        "detail": f"Attempt {idx} failed verification; candidate {idx + 1} ({act_name}, {risk} risk) requires approval.",
                    },
                )
                _sync_siblings(iid, svc, "diagnosed", f"Escalated alongside {iid} awaiting approval")
                return

            db.update_incident(iid, status="executing")
            res = await executor.execute(act_name, target=cand.get("target", settings.service_id), actor=actor, ip=ip)
            db.append_action(
                iid,
                {
                    "ts": time.time(),
                    "step": "execute",
                    "action": act_name,
                    "attempt": idx + 1,
                    "ok": res["ok"],
                    "detail": "; ".join(str(x) for x in res["log"]),
                },
            )
            if not res["ok"]:
                attempts.append({"attempt": idx + 1, "action": act_name, "executed": False, "passed": False, "detail": res["log"]})
                if res.get("blocked"):
                    db.update_incident(iid, status="failed")
                    _sync_siblings(iid, svc, "diagnosed", f"Blocked alongside {iid}; returned to diagnosed")
                    return
                continue

            db.update_incident(iid, status="recovering")
            v = await verifier.verify(before_view, attempts=len(attempts) + 1)
            attempts.append({
                "attempt": idx + 1,
                "action": act_name,
                "executed": True,
                "passed": v["recovered"],
                "checks": v.get("checks", []),
                "after": v.get("after"),
            })
            v["attempts_log"] = attempts
            v["final_action"] = act_name
            db.append_action(
                iid,
                {
                    "ts": time.time(),
                    "step": "verify",
                    "action": act_name,
                    "attempt": idx + 1,
                    "ok": v["recovered"],
                    "detail": f"attempt {idx + 1} ({act_name}): " + ("passed 3x SLO checks" if v["recovered"] else "verification FAILED"),
                },
            )
            if v["recovered"]:
                db.update_incident(iid, status="recovered", verification=v)
                _sync_siblings(iid, svc, "recovered", f"Resolved alongside {iid}")
                return
            db.update_incident(iid, verification=v)

        db.update_incident(iid, status="failed")
        _sync_siblings(iid, svc, "diagnosed", f"Attempt ended without recovery on {iid}")
    except Exception as exc:
        db.append_action(iid, {"ts": time.time(), "step": "error", "ok": False, "detail": f"Remediation error: {exc}"})
        db.update_incident(iid, status="failed")
        _sync_siblings(iid, svc, "diagnosed", f"Recovered from error on {iid}")
    finally:
        _running_iids.discard(iid)


async def approve_incident(iid: str, action_override: str | None = None, actor: str = "operator", ip: str = "") -> dict:
    inc = db.get_incident(iid)
    if not inc:
        raise KeyError("incident not found")
    if inc["status"] not in ("arming", "detected", "diagnosed", "failed"):
        raise ValueError(f"cannot approve in status {inc['status']}")
    db.update_incident(iid, status="executing")
    db.append_action(iid, {"ts": time.time(), "step": "approve", "detail": f"approved by {actor} ({action_override or 'plan'})"})
    for sibling in db.active_incidents():
        if sibling["id"] != iid and sibling.get("service") == inc.get("service") and sibling["status"] in ("arming", "detected", "diagnosed", "failed"):
            db.update_incident(sibling["id"], status="executing")
            db.append_action(sibling["id"], {"ts": time.time(), "step": "approve", "detail": f"Remediation approved alongside {iid}"})
    task = asyncio.create_task(run_incident(iid, action_override=action_override, actor=actor, ip=ip))
    _tasks.add(task)
    task.add_done_callback(_tasks.discard)
    return db.get_incident(iid)  # type: ignore[return-value]
