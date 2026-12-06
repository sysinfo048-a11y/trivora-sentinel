# Trivora Sentinel — Hackathon Deck (8 Slides)

## Slide 1 — Problem: Outages Aren't Single-Click Fixes
- Online stores fail in layered ways: memory leaks, bad config deploys, hung workers, hard process crashes, and log poisoning.
- Shallow auto-restart tools mask config regressions (`deploy.json`), cite unverified guesses, and execute unapproved production changes without verifying recovery.

## Slide 2 — Live Demo: Nuvé Marketplace + Trivora Sentinel Control Plane
- Live e-commerce storefront (`https://nuve-store-sucj.onrender.com`) paired with the Trivora Sentinel portal (`https://trivora-sentinel.onrender.com`, `/login`, `/dashboard`, `/control`).
- Real OS telemetry (`psutil` RSS, CPU%, disk, request latency p95) alongside full catalog, cart/checkout, customer accounts, and 6-stage order tracking.

## Slide 3 — Architecture: Two-Service Control Plane & SQLite Ledger
- Storefront backend exposes `/api/products`, `/health`, `/metrics`, `/prometheus`, and token-authenticated redacted `/logs`.
- Sentinel polls `/api/products` and `/metrics` every `1.5s`, persists samples, incidents, numbered evidence (`ev-*`), and immutable `audit_events` in SQLite, and drives Adaption Labs (`gemma-4-31b-it` primary) with automatic Gemini (`gemini-3.5-flash-lite`) failover.

## Slide 4 — The Closed Self-Healing Loop (Detect → Diagnose → Approve → Execute → Verify)
- Statistical detection combines EWMA, robust MAD z-scores, sustained 2-poll latency breaches, and a 5-minute predictive memory trend early warning (`status="predicted"`, no premature action).
- Remediation execution (`executor.py`) enforces action/service allowlists, 120s restart cooldowns, `SENTINEL_KILL_SWITCH`, risk-gated human approval, and two-step single-use HMAC confirmation tokens in chat.
- Verification (`verifier.py`) requires 3 consecutive passing checks (`/health 200`, `/api/products > 0 items & < 800 ms`, memory `< 75%`).

## Slide 5 — Evidence Binding & Prompt-Injection Defense
- Every diagnosis references stored SQLite `ev-*` evidence records (`probe`, `metrics`, `deploy`, `logs`).
- Citations are checked by `validate_evidence_ids()`: uncited or invented claims are flagged `unsupported` and capped at `<= 0.5` confidence, followed by an adversarial critique pass.
- Both store `/logs` and Sentinel `sanitizer.py` redact emails, `sk-*` keys, `Bearer` tokens, and 13–19 digit card numbers, and quarantine prompt-injection strings before reaching any LLM.

## Slide 6 — Safeguards, Kill Switch & The Failed-Fix Trap
- Live Trap (`demo/trap.ps1`): Deploying `slow_ms=2000` (`deploy.json`) degrades `/api/products` while `/health` still returns 200.
- Attempt 1 (`reset_state`, low risk) runs first and **fails** 3x SLO probe verification because latency stays above `800 ms`.
- Lifecycle automatically escalates and pauses at **Awaiting Approval** for Attempt 2 (`rollback_deploy`, medium risk); after operator approval, `deploy.json` reverts to `v1.0` and all 3 probes pass.

## Slide 7 — Measured Evaluation Numbers & Impact
- Automated 8-scenario evaluation suite (`eval/run_eval.py`): **8/8 PASS** (`bad-deploy`, `memory-leak`, `crash`, `kill`, `slow`, `stuck`, `ambiguous` no-op guard, `log-injection` shield).
- **100.0%** detection rate, **100.0%** RCA top-1 accuracy, **100.0%** recovery rate, **9.0s** median MTTR, and **$0.000204** mean LLM cost per incident.
- Impact baseline (`MANUAL_MTTR_BASELINE_S=1800s` assumption) surfaced on `/api/stats` and the KPI strip as total downtime avoided and cost/incident.

## Slide 8 — Honest Limitations & Next Steps
- **Current scope**: Monitors a single storefront service (`nuve-store-01`) with a closed catalog of 4 remediation actions (`reset_state`, `restart_service`, `restart_process`, `rollback_deploy`).
- **Cold starts & scale**: Render free-tier services sleep when idle (pre-warm before live demos); production scale requires multi-service trace context, distributed locking, and Kubernetes/ECS native executors.
