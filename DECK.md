# Trivora Sentinel — Hackathon Deck Outline (8 Slides)

## Slide 1 — Problem: Outages Aren't Single-Click Fixes
- Real web stores fail in layered ways: memory leaks, bad deploys, hung workers, hard process crashes.
- Toy demos fake health booleans and blindly run `restart`, masking config/deploy bugs until users churn again.
- Operators need an agent that measures, explains, asks, fixes, and *proves* the fix — not a dashboard that blinks red.

## Slide 2 — Solution: Trivora Sentinel (Live Demo First)
- Live control plane watching the **Nuvé.** e-commerce storefront (`:8080`) — real product API, real orders, real auth.
- Probe-first HTTP measurement + real `psutil` OS telemetry + SQLite evidence ledger (`ev-0001`, ...).
- Plain-English **TRIVORA** assistant: "is the site healthy?", "why did it slow down?", "fix it".
- Closed loop: detect → diagnose → approve → execute → verify → record.

## Slide 3 — Architecture & Data Flow
- `collector.py` polls the store every 1.5 s: `/api/products`, `/metrics`, `/health`, log tail.
- `detector.py` — explainable EWMA + robust MAD z-score over observed series; never reads victim fault flags.
- `rca.py` — evidence-bound LLM diagnosis against numbered evidence IDs; `lifecycle.py` runs ranked candidates.
- `executor.py` — allowlisted actions only (`reset_state`, `restart_service`, `restart_process`, `rollback_deploy`); `verifier.py` requires 3 consecutive SLO passes.
- SQLite ledger (`db.py`) stores every sample, incident, evidence row, action, and audit event.

## Slide 4 — The Guarded Multi-Step Loop (Live Trap)
- Every diagnosis cites numbered `ev-*` records; ungrounded claims are capped at confidence `<= 0.5`.
- Ranked remediation candidates: low-risk step first; a failed 3x SLO verification escalates to human approval.
- `deploy.json` trap: release adds 2000 ms to `/api/products`; Attempt 1 (`reset_state`) fails verification, escalates to approval for `rollback_deploy`, then 3 consecutive passes close the incident.
- Multi-fault correlation accumulates recurrence evidence, escalates severity, and opens linked child incidents.

## Slide 5 — Evidence Binding & Deterministic Fallbacks
- The model may only cite evidence IDs that exist; invented IDs are rejected and confidence is clipped.
- A second critique pass checks the diagnosis before it reaches the operator.
- Replay and rule-based fallbacks keep the loop working with zero LLM availability (`REPLAY_MODE=1`, `rule_fallback`).
- Predictive signal: positive memory trend projected to cross the warn line within 5 minutes raises an advisory incident with no automatic action.

## Slide 6 — Safety, Control Plane & Responsible Data
- `X-Demo-Token` auth + optional Basic Auth; global `SENTINEL_KILL_SWITCH` halts every action and writes an audit row.
- Chat remediation is two-step: an HMAC-signed, single-use `confirmToken` (120 s) is required — one JSON field cannot execute.
- Prompt-injection quarantine + customer PII redaction before every LLM call (`sanitizer.py`); store `/logs` is token-gated and redacted.
- Action allowlist, per-incident token/USD metering, and chat rate limiting (10/min/IP).

## Slide 7 — Measured Evaluation (8 Scenarios)
- Reproducible harness: `eval/run_eval.py` over bad-deploy, memory-leak, crash, kill, slow, stuck, ambiguous, log-injection.
- Latest report: **8/8 passed**, detection rate **100%**, RCA top-1 **100%**, recovery rate **100%**, median MTTR **9 s**, mean cost per incident **~$0.0002**.
- Ambiguous scenario asserts **no action** is taken — precision is measured, not assumed.
- `pytest backend/tests` covers detector, sanitizer, RCA validation, executor policy, lifecycle escalation, verifier streak, multi-fault correlation, two-step chat, and stats.

## Slide 8 — Limitations & What's Next
- One monitored service today; dependency-graph blast-radius mapping is the next extension.
- Multi-fault correlation covers same-service recurrence and linked children, not cross-service propagation.
- Cloud path is a single Render deployment with generated secrets; free-tier cold starts need a keepalive.
- Next: cross-service dependency mapping, predictive capacity planning, and an on-call escalation policy.
