# Trivora Sentinel — Hackathon Deck Outline (5 Slides)

## Slide 1 — Problem: Outages Aren't Single-Click Fixes
- Real web stores fail in layered ways: memory leaks, bad deploys, hung workers, hard process crashes.
- Toy demos fake health booleans and blindly run `restart`, masking config/deploy bugs until users churn again.

## Slide 2 — Solution: Trivora Sentinel
- Live control plane watching the **Nuvé.** e-commerce storefront (`:8080`).
- Probe-first HTTP measurement + real `psutil` OS telemetry + SQLite evidence ledger (`ev-0001`, ...).
- Plain-English **TRIVORA** AI assistant with strict safety guardrails and deterministic fallbacks.

## Slide 3 — Guarded Multi-Step Self-Healing (Live Trap Architecture)
- Every diagnosis cites numbered `ev-*` records (ungrounded claims capped at `<= 0.5`).
- Ranked remediation candidates: low-risk steps run first; 3x SLO probe verification rejects incomplete fixes.
- When `deploy.json` degrades `/api/products` latency (>2000 ms), Attempt 1 (`reset_state`) **fails verification**, automatically escalating to **Human Approval** for `rollback_deploy`.

## Slide 4 — Security, Cost & Reliability Engineering
- `X-Demo-Token` auth + optional Basic Auth, global `SENTINEL_KILL_SWITCH` with audit trail (`audit_events`).
- Prompt-injection quarantine + customer PII redaction before every LLM call (`sanitizer.py`).
- Token & USD cost metering per incident, chat rate limiting (10/min/IP), and `REPLAY_MODE=1` offline deterministic traces.

## Slide 5 — Live Proof & Numbers
- Reproducible eval harness (`eval/run_eval.py`) across `bad-deploy`, `memory-leak`, and `log-injection`.
- Automated pytest regression suite + live trap demo (`demo/trap.ps1`) recovering end-to-end under SLO.
