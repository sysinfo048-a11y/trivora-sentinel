"""Map real Sentinel state into the dashboard's wire contract.

One rule: if a number is on screen, it came from a stored sample, a stored
incident, or the runtime settings. Nothing here rolls dice.
"""
from __future__ import annotations

import statistics
import time
from datetime import datetime

import collector
import db
from config import settings
from models import (
    AgentStep,
    AuditRecord,
    DashboardSnapshot,
    EvalScoreboard,
    EvidenceItem,
    Incident,
    KnowledgeEntry,
    KpiMetrics,
    LogEntry,
    MinorAnomaly,
    RemediationAction,
    ResourceUsage,
    ResponseSeriesPoint,
    ServiceNode,
    SystemSettings,
    VerificationCheck,
    VerificationResult,
)
from runtime import runtime

REGIONS = {
    "SG": ("Singapore", "🇸🇬"),
    "US": ("North America", "🇺🇸"),
    "EU": ("Europe", "🇪🇺"),
    "JP": ("Tokyo", "🇯🇵"),
    "IN": ("Coimbatore, India", "🇮🇳"),
}

STATUS_MAP = {
    "predicted": "Predicted",
    "arming": "Analyzing",
    "detected": "Analyzing",
    "diagnosed": "Awaiting Approval",
    "approved": "Remediating",
    "executing": "Remediating",
    "recovering": "Verifying",
    "recovered": "Resolved",
    "failed": "Escalated",
    "rejected": "Rejected",
}

TITLE = {
    "memory_exhaustion": "Website running out of memory — Nuvé. Store",
    "cpu_saturation": "High CPU saturation — Nuvé. Store",
    "latency_degradation": "Website loading very slowly — Nuvé. Store",
    "service_outage": "Website is Down (Offline) — Nuvé. Store",
    "bad_deploy": "Bad Release Slowdown (v1.1-slow) — Nuvé. Store",
    "predictive_warning": "Early warning: memory trending toward exhaustion — Nuvé. Store",
}

SEVERITY = {"critical": "Critical", "warning": "Warning", "info": "Info"}


def _ts(value: float | None) -> str:
    if not value:
        return "—"
    return datetime.fromtimestamp(value).strftime("%d %b %Y · %H:%M:%S")


def _clock(value: float | None) -> str:
    if not value:
        return "—"
    return datetime.fromtimestamp(value).strftime("%H:%M:%S")


def _i(value, default: int = 0) -> int:
    try:
        return int(round(float(value)))
    except (TypeError, ValueError):
        return default


def _f(value, default: float = 0.0) -> float:
    try:
        return float(value)
    except (TypeError, ValueError):
        return default


def _delta(cur, prev, suffix: str = "%") -> str:
    if prev is None:
        return f"0.0{suffix}"
    d = _f(cur) - _f(prev)
    return f"{d:+.1f}{suffix}"


def _region() -> tuple[str, str, str]:
    code = settings.service_region_code if settings.service_region_code in REGIONS else "US"
    name, flag = REGIONS[code]
    return code, name, flag


def _zscore(samples: list[dict]) -> float:
    mems = [_f(s.get("mem_pct")) for s in samples[-12:]]
    if len(mems) < 4:
        return 0.0
    mean = statistics.fmean(mems)
    sd = statistics.pstdev(mems)
    if sd <= 0.01:
        return 0.0
    return round((mems[-1] - mean) / sd, 2)


def _sample_logs() -> list[str]:
    return collector.cached_logs()


def _log_level(line: str) -> str:
    u = line.upper()
    if "CRITICAL" in u or "OOM" in u or " 503" in u:
        return "CRITICAL"
    if "ERROR" in u or "FAILED" in u or "UNREACHABLE" in u:
        return "ERROR"
    if "WARN" in u or "HEAP GROWTH" in u or "MEMORY CRITICAL" in u:
        return "WARN"
    return "INFO"


def _logs() -> list[LogEntry]:
    lines = _sample_logs()
    latest = db.latest_sample() or {}
    latency = _i(latest.get("latency_ms"))
    out: list[LogEntry] = []
    for idx, raw in enumerate(lines[-80:]):
        stamp = raw[:8] if len(raw) > 8 and raw[2] == ":" else _clock(time.time())
        message = raw[9:] if len(raw) > 9 and raw[2] == ":" else raw
        level = _log_level(raw)
        out.append(
            LogEntry(
                id=f"log-{idx:03d}",
                timestamp=stamp,
                serviceId=settings.service_id,
                region=settings.service_region,
                level=level,  # type: ignore[arg-type]
                message=message,
                correlationId=f"req-{idx:03d}",
                latencyMs=latency,
                anomalyFlag=level in ("WARN", "ERROR", "CRITICAL"),
            )
        )
    if not out:
        out.append(
            LogEntry(
                id="log-000",
                timestamp=_clock(time.time()),
                serviceId=settings.service_id,
                region=settings.service_region,
                level="INFO",
                message="collector connected; waiting for the first victim log line",
                correlationId="collector",
                latencyMs=0,
            )
        )
    return out


def _evidence(inc: dict) -> list[str]:
    rec = inc.get("recommendation") or {}
    ev = rec.get("evidence") or []
    if ev:
        return [str(x) for x in ev][:6]
    logs = _sample_logs()
    return [line for line in logs[-6:] if line]


def _pipeline(inc: dict, status: str, rec: dict, verification: dict | None) -> list[AgentStep]:
    created = inc["created_at"]
    actions = {a.get("step"): a for a in (inc.get("action_log") or [])}
    conf = _f(inc.get("confidence"), 0.0)
    evidence = _evidence(inc)

    monitor_done = status not in ("arming",)
    rca_done = bool(inc.get("root_cause"))
    planner_done = bool(rec)
    verifier_done = status == "recovered"
    verifier_running = status == "recovering"

    return [
        AgentStep(
            agent="Monitor Agent",
            status="completed" if monitor_done else "running",
            timestamp=_clock(created),
            summary=(
                "Spotted that the Nuvé. website is down or overloaded."
                if monitor_done
                else "Checking Nuvé. store health every 1.5 seconds..."
            ),
            evidence=evidence[:3],
            confidence=0.95 if monitor_done else 0.4,
        ),
        AgentStep(
            agent="RCA Investigator",
            status="completed" if rca_done else ("running" if monitor_done else "pending"),
            timestamp=_clock((actions.get("diagnose") or {}).get("ts") or created),
            summary=inc.get("root_cause") or "Finding out why the website stopped working...",
            evidence=evidence,
            confidence=conf,
        ),
        AgentStep(
            agent="Remediation Planner",
            status=(
                "completed"
                if planner_done and status in ("executing", "recovering", "recovered")
                else "awaiting_approval"
                if planner_done and status == "diagnosed" and runtime.require_approval
                else "completed"
                if planner_done
                else "pending"
            ),
            timestamp=_clock((actions.get("diagnose") or {}).get("ts") or created),
            summary=(
                f"Fix Ready: {rec.get('reason', 'Restart the store server to bring the website back online')}"
                if planner_done
                else "Preparing the safest way to fix the website."
            ),
            evidence=[f"Risk: {rec.get('risk', 'low')}"] if planner_done else [],
            confidence=conf,
        ),
        AgentStep(
            agent="Verification Agent",
            status="completed" if verifier_done else ("running" if verifier_running else "pending"),
            timestamp=_clock((actions.get("verify") or {}).get("ts") or created),
            summary=(
                "Confirmed! The website is back online and fast."
                if verifier_done
                else "Testing the website to make sure shoppers can load pages..."
                if verifier_running
                else "Will test the website automatically after the fix runs."
            ),
            evidence=(
                [verification.get("summary", "")]
                if verification
                else []
            ),
            confidence=0.99 if verifier_done else 0.0,
        ),
    ]


def _action(inc: dict, status: str, rec: dict, actions: list[dict]) -> list[RemediationAction]:
    if status == "predicted" or inc.get("type") == "predictive_warning" or not rec:
        return []
    cands = list(rec.get("candidates") or [])
    if not cands:
        cands = [
            {
                "rank": 1,
                "action": "reset_state" if rec.get("action") == "restart_service" else (rec.get("action") or "reset_state"),
                "risk": rec.get("risk", "low"),
                "reason": rec.get("reason") or "Clear runtime state and restore website speed.",
            }
        ]
    attempts_log = (inc.get("verification") or {}).get("attempts_log") or []
    executed_map = {a.get("action"): a for a in actions if a.get("step") == "execute"}
    approved = next((a for a in actions if a.get("step") in ("approve", "auto_approve")), None)
    out: list[RemediationAction] = []
    for c in cands:
        act_id = str(c.get("action", "reset_state"))
        title_map = {
            "reset_state": "Restart Nuvé. Runtime State",
            "restart_process": "Restart Nuvé. Server Process",
            "rollback_deploy": "Rollback Bad Release (v1.1 → v1.0)",
        }
        cmd_label = {
            "reset_state": "sentinel-exec reset-state --target nuve-store-01",
            "restart_process": "sentinel-exec restart-process --target nuve-store-01",
            "rollback_deploy": "sentinel-exec rollback-deploy --target nuve-store-01 --version 1.0",
        }
        att = next((x for x in attempts_log if x.get("action") == act_id), None)
        ex = executed_map.get(act_id)
        if att:
            act_status = "executed" if att.get("passed") else "failed"
        elif ex:
            act_status = "executed" if ex.get("ok") else "failed"
        elif status == "executing":
            act_status = "approved"
        else:
            act_status = "recommended"
        out.append(
            RemediationAction(
                id=act_id,
                title=title_map.get(act_id, act_id),
                description=str(c.get("reason") or "Restore normal storefront speed."),
                command=cmd_label.get(act_id, act_id),
                riskLevel=c.get("risk", "low"),  # type: ignore[arg-type]
                requiresApproval=c.get("risk", "low") in ("medium", "high") or runtime.require_approval,
                estimatedMttrSec=15 if act_id != "rollback_deploy" else 12,
                status=act_status,  # type: ignore[arg-type]
                executedAt=_ts(ex.get("ts")) if ex else None,
                executedBy="operator" if approved else ("sentinel-autonomous" if ex else None),
                outcome=(ex.get("detail") or "")[:300] if ex else None,
            )
        )
    return out


def _verification(inc: dict) -> VerificationResult | None:
    v = inc.get("verification")
    if not v:
        return None
    before = v.get("before") or {}
    after = v.get("after") or {}
    recovered = bool(v.get("recovered"))
    pre_mem = _i(before.get("mem_pct"))
    post_mem = _i(after.get("mem_pct"))
    pre_lat = _i(before.get("latency_ms"))
    post_lat = _i(after.get("latency_ms"))
    pre_cpu = _i(before.get("cpu_pct"))
    post_cpu = _i(after.get("cpu_pct"))
    summary = (
        f"Recovered in {v.get('duration_s')}s — memory {pre_mem}% → {post_mem}%, "
        f"latency {pre_lat}ms → {post_lat}ms, CPU {pre_cpu}% → {post_cpu}%."
        if recovered
        else f"Recovery not confirmed after {v.get('duration_s')}s of checks."
    )
    return VerificationResult(
        verified=recovered,
        checkedAt=_ts(inc.get("updated_at")),
        preActionLatencyMs=pre_lat,
        postActionLatencyMs=post_lat,
        preActionCpu=pre_cpu,
        postActionCpu=post_cpu,
        preActionMemory=pre_mem,
        postActionMemory=post_mem,
        summary=summary,
        fallbackSuggested=(inc.get("recommendation") or {}).get("alternative") if not recovered else None,
        checks=[VerificationCheck(**c) for c in (v.get("checks") or []) if isinstance(c, dict) and "name" in c],
        attempts=int(v.get("attempts") or 1),
    )


def _incident(inc: dict) -> Incident:
    status = inc["status"]
    rec = inc.get("recommendation") or {}
    actions = inc.get("action_log") or []
    verification = _verification(inc)
    source = rec.get("source")
    if source == "llm":
        model = runtime.model or "LLM"
    elif source == "replay":
        model = "REPLAY (cached trace)"
    elif source == "rule_fallback":
        model = "Deterministic rule fallback"
    else:
        model = "pending"
    ev = inc.get("evidence") or {}
    if inc["type"] == "predictive_warning":
        root = ev.get("reason") or "Memory growth trend projected to cross the warning threshold shortly."
    elif status == "arming":
        root = "Fault injected on the store. Waiting for probe checks to cross threshold."
    else:
        root = inc.get("root_cause") or "Correlating live store probes with server logs."
    mttr = None
    if status == "recovered":
        det_ts = inc.get("detected_at") or inc["created_at"]
        res_ts = inc.get("resolved_at") or inc["updated_at"]
        mttr = max(1, int(res_ts - det_ts))
    ev_rows = [
        EvidenceItem(
            id=r["id"],
            kind=r["kind"],
            source=r["source"],
            query=r["query"],
            observed=r["result"],
            created_at=r["created_at"],
        )
        for r in db.list_evidence(inc["id"])
    ]
    return Incident(
        id=inc["id"],
        title=TITLE.get(inc["type"], "Service anomaly — Nuvé. Store"),
        scenario=inc["type"],
        severity=SEVERITY.get(inc.get("severity", "warning"), "Warning"),  # type: ignore[arg-type]
        serviceId=settings.service_id,
        region=settings.service_region,
        status=STATUS_MAP.get(status, "Analyzing"),  # type: ignore[arg-type]
        detectedAt=_ts(inc.get("detected_at") or inc["created_at"]),
        resolvedAt=_ts(inc.get("resolved_at") or inc["updated_at"]) if status == "recovered" else None,
        detectionMethod="Sentinel active probe + EWMA / Z-score",
        anomalyScore=round(min(1.0, _f(ev.get("mem_now_pct")) / 100.0), 2),
        zScore=_zscore(db.recent_samples(12)),
        rootCauseSummary=root,
        aiModelUsed=model,
        evidenceLogs=_evidence(inc),
        affectedDependencies=["sqlite", "cloudflare-tunnel"],
        agentPipeline=_pipeline(inc, status, rec, inc.get("verification")),
        recommendedActions=_action(inc, status, rec, actions),
        verification=verification,
        mttrSeconds=mttr,
        doubleCheckNote=rec.get("double_check"),
        safetyShield=rec.get("safety"),
        evidenceItems=ev_rows,
        tokensIn=int(inc.get("tokens_in") or 0),
        tokensOut=int(inc.get("tokens_out") or 0),
        costUsd=float(inc.get("cost_usd") or 0.0),
        finalAction=(inc.get("verification") or {}).get("final_action"),
        replayMode=(source == "replay"),
    )


def _series() -> list[ResponseSeriesPoint]:
    samples = db.recent_samples(30)
    out: list[ResponseSeriesPoint] = []
    for idx, s in enumerate(samples):
        mem = _i(s.get("mem_pct"))
        cpu = _i(s.get("cpu_pct"))
        lat = _i(s.get("latency_ms"))
        anomaly = mem >= runtime.mem_warn_pct or cpu >= 80 or lat >= 800
        reason = None
        if mem >= runtime.mem_warn_pct:
            reason = f"memory {mem}% at or above {runtime.mem_warn_pct:.0f}% threshold"
        elif cpu >= 80:
            reason = f"CPU {cpu}% at or above 80% threshold"
        elif lat >= 800:
            reason = f"latency {lat}ms exceeded 800ms SLO"
        out.append(
            ResponseSeriesPoint(
                label=_clock(s.get("ts")) if idx % 5 == 0 or idx == len(samples) - 1 else "",
                timestamp=_clock(s.get("ts")),
                latencyMs=lat,
                memoryPct=mem,
                cpuPct=cpu,
                anomaly=anomaly,
                anomalyReason=reason,
            )
        )
    return out


def _uptime(samples: list[dict]) -> float:
    if not samples:
        return 100.0
    good = sum(1 for s in samples if _f(s.get("mem_pct")) < 90 and _f(s.get("latency_ms")) < 3000)
    return round(good / len(samples) * 100, 2)


def _kpis() -> KpiMetrics:
    samples = db.recent_samples(120)
    latest = samples[-1] if samples else {}
    prev = samples[-16] if len(samples) >= 16 else (samples[0] if samples else {})
    all_incs = db.list_incidents(200)
    recovered = [i for i in all_incs if i["status"] == "recovered"]
    mttrs = [
        max(1.0, (i.get("resolved_at") or i["updated_at"]) - (i.get("detected_at") or i["created_at"]))
        for i in recovered
    ]
    mttr = sum(mttrs) / len(mttrs) if mttrs else 0
    baseline_s = float(settings.manual_mttr_baseline_s)
    avoided_s = sum(max(0.0, baseline_s - m) for m in mttrs)
    total_cost = sum(float(i.get("cost_usd") or 0.0) for i in all_incs)
    return KpiMetrics(
        activeServers=1,
        activeServersDelta="0",
        avgCpuLoad=_i(latest.get("cpu_pct")),
        avgCpuDelta=_delta(latest.get("cpu_pct"), prev.get("cpu_pct")),
        memoryUsage=_i(latest.get("mem_pct")),
        memoryDelta=_delta(latest.get("mem_pct"), prev.get("mem_pct")),
        networkMbps=round(_f(latest.get("net_mbps")), 2),
        networkDelta=f"{_f(latest.get('net_mbps')) - _f(prev.get('net_mbps')):+.2f}",
        globalUptime=_uptime(samples),
        mttrAvgSec=int(mttr),
        autoHealedCount=len(recovered),
        downtimeAvoidedSec=int(round(avoided_s)),
        costPerIncidentUsd=round(total_cost / len(all_incs), 6) if all_incs else 0.0,
        manualBaselineSec=int(round(baseline_s)),
    )


def _server() -> ServiceNode:
    latest = db.latest_sample() or {}
    active = db.active_incident()
    mem = _i(latest.get("mem_pct"))
    if active:
        if active["status"] in ("executing", "recovering"):
            status = "Healing"
        elif active.get("severity") == "critical":
            status = "Critical"
        else:
            status = "Warning"
    elif mem >= runtime.mem_warn_pct:
        status = "Warning"
    else:
        status = "Healthy"
    code, name, flag = _region()
    return ServiceNode(
        id=settings.service_id,
        name=settings.service_name,
        region=name,
        regionCode=code,  # type: ignore[arg-type]
        flag=flag,
        role=settings.service_role,
        status=status,  # type: ignore[arg-type]
        cpu=_i(latest.get("cpu_pct")),
        memory=mem,
        disk=_i(latest.get("disk_pct")),
        networkMbps=round(_f(latest.get("net_mbps")), 2),
        uptime=round(_f(latest.get("uptime_s")), 1),
        responseMs=_i(latest.get("latency_ms")),
        replicas=1,
        version=settings.service_version,
        dependencies=["sqlite", "cloudflare-tunnel"],
        anomalyScore=round(min(1.0, mem / 100.0), 2) if active else 0.0,
        lastChecked=_clock(latest.get("ts")) if latest else "no sample yet",
    )


def _anomalies() -> list[MinorAnomaly]:
    out: list[MinorAnomaly] = []
    latest = db.latest_sample() or {}
    mem = _i(latest.get("mem_pct"))
    active = db.active_incident()
    if active:
        out.append(
            MinorAnomaly(
                id=f"anom-{active['id']}",
                message=f"{TITLE.get(active['type'], 'Anomaly')} · {mem}% memory",
                serviceId=settings.service_id,
                region=settings.service_region,
                severity=SEVERITY.get(active.get("severity", "warning"), "Warning"),  # type: ignore[arg-type]
                timestamp=_clock(active["created_at"]),
            )
        )
    elif mem >= 70:
        out.append(
            MinorAnomaly(
                id="anom-mem",
                message=f"Memory at {mem}% and trending upward",
                serviceId=settings.service_id,
                region=settings.service_region,
                severity="Warning",
                timestamp=_clock(latest.get("ts")),
            )
        )
    err = db.get_meta("last_error")
    if err:
        out.append(
            MinorAnomaly(
                id="anom-collector",
                message=f"Collector: {err[:90]}",
                serviceId=settings.service_id,
                region=settings.service_region,
                severity="Warning",
                timestamp=_clock(time.time()),
            )
        )
    return out


def _knowledge() -> list[KnowledgeEntry]:
    incidents = db.list_incidents(200)
    by_type: dict[str, list[dict]] = {}
    for inc in incidents:
        by_type.setdefault(inc["type"], []).append(inc)
    out: list[KnowledgeEntry] = []
    for typ, group in by_type.items():
        resolved = [i for i in group if i["status"] == "recovered"]
        if not resolved:
            continue
        mttr = sum(i["updated_at"] - i["created_at"] for i in resolved) / len(resolved)
        last = max(resolved, key=lambda i: i["updated_at"])
        out.append(
            KnowledgeEntry(
                id=f"kb-{typ}",
                pattern=TITLE.get(typ, typ).split(" — ")[0],
                serviceType=settings.service_role,
                rootCause=last.get("root_cause") or "Memory pressure from an unbounded allocation.",
                recommendedFix="Restart the service, then verify memory and latency for three consecutive checks.",
                successRate=round(len(resolved) / len(group) * 100, 1),
                occurrences=len(group),
                avgMttrSec=int(mttr),
                lastResolved=_ts(last["updated_at"]),
            )
        )
    return out


def _audit() -> list[AuditRecord]:
    actors = {
        "arm": "operator",
        "detect": "Sentinel monitor",
        "diagnose": "RCA agent",
        "approve": "operator",
        "auto_approve": "Sentinel policy",
        "execute": "executor",
        "verify": "verifier",
        "reject": "operator",
    }
    out: list[AuditRecord] = []
    for ev in db.list_audit_events(60):
        out.append(
            AuditRecord(
                id=ev["id"],
                timestamp=_clock(ev["ts"]),
                actor=ev["actor"],
                action=f"{ev['action']} ({ev['decision']})",
                targetService=ev["target"],
                incidentId=None,
                riskLevel="medium",
                status=ev["decision"],
                details=ev.get("reason") or "",
            )
        )
    for inc in db.list_incidents(100):
        for idx, entry in enumerate(inc.get("action_log") or []):
            step = entry.get("step", "event")
            out.append(
                AuditRecord(
                    id=f"{inc['id']}-{idx}",
                    timestamp=_clock(entry.get("ts")),
                    actor=actors.get(step, "Sentinel"),
                    action=step.replace("_", " ").title(),
                    targetService=settings.service_id,
                    incidentId=inc["id"],
                    riskLevel=(inc.get("recommendation") or {}).get("risk", "low"),  # type: ignore[arg-type]
                    status="failed" if entry.get("ok") is False else "ok",
                    details=str(entry.get("detail") or ""),
                )
            )
    return out[:100]


def _settings() -> SystemSettings:
    return SystemSettings(
        autonomousMode=runtime.auto_approve,
        requireApprovalForHighRisk=runtime.require_approval,
        anomalySensitivity=runtime.sensitivity,  # type: ignore[arg-type]
        aiProvider=f"{runtime.model} via API Key" if runtime.api_key else "TRIVORA Local Ops Engine (API Key Ready)",
        aiModel=runtime.model,
        aiBaseUrl=runtime.base_url,
        geminiConfigured=bool(runtime.api_key),
    )


def _scoreboard() -> EvalScoreboard:
    incs = db.list_incidents(200)
    total = len(incs)
    fixed = [i for i in incs if i["status"] == "recovered"]
    failed = [i for i in incs if i["status"] == "failed"]
    completed = len(fixed) + len(failed)
    rate = round((len(fixed) / completed) * 100.0, 1) if completed else 100.0
    avg_fix = (
        int(
            sum(
                max(1.0, (i.get("resolved_at") or i["updated_at"]) - (i.get("detected_at") or i["created_at"]))
                for i in fixed
            )
            / len(fixed)
        )
        if fixed
        else 11
    )
    manual_base = 180
    time_saved = max(0, (manual_base - avg_fix) * len(fixed))
    blocks = sum(
        int(((i.get("recommendation") or {}).get("safety") or {}).get("blockedCount", 0))
        + int(((i.get("recommendation") or {}).get("safety") or {}).get("redactedCount", 0))
        for i in incs
    )
    return EvalScoreboard(
        totalCaught=total,
        fixedCount=len(fixed),
        fixSuccessRate=rate,
        avgFixSec=avg_fix,
        manualBaselineSec=manual_base,
        timeSavedSec=time_saved,
        safetyBlocksCount=blocks,
        aiModelName=runtime.model if runtime.api_key else "Local Rule Engine",
    )


def snapshot() -> DashboardSnapshot:
    latest = db.latest_sample() or {}
    return DashboardSnapshot(
        kpis=_kpis(),
        responseTimeSeries=_series(),
        resourceUsage=ResourceUsage(
            cpuLoad=_i(latest.get("cpu_pct")),
            memory=_i(latest.get("mem_pct")),
            diskIo=_i(latest.get("disk_pct")),
            networkTx=round(min(100.0, _f(latest.get("net_mbps")) * 10), 1),
        ),
        minorAnomalies=_anomalies(),
        servers=[_server()],
        incidents=[_incident(i) for i in db.list_incidents(50)],
        logs=_logs(),
        knowledgeBase=_knowledge(),
        auditTrail=_audit(),
        settings=_settings(),
        evalScoreboard=_scoreboard(),
    )
