# Trivora Sentinel

Live self-healing operations monitor for the **Nuvé.** fashion storefront (`ecommerce-app/`), combining real process telemetry (`psutil`), probe-based outage and latency detection, evidence-bound AI root-cause analysis (Gemini OpenAI-compatible API + deterministic rule fallback), approval-gated remediation (`reset_state`, `restart_process`, `rollback_deploy`), and 3-pass SLO verification.

## 3-Minute Local Quickstart (Windows PowerShell)

```powershell
# 1. Configure backend environment
Copy-Item backend\.env.example backend\.env
# Optional: set OPENAI_API_KEY in backend\.env to enable live Gemini synthesis (otherwise fallback/replay runs)

# 2. Install backend dependencies into backend\.venv
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt -r ecommerce-app\backend\requirements.txt

# 3. Install & build frontends
pnpm --dir frontend install --frozen-lockfile
pnpm --dir frontend build
pnpm --dir ecommerce-app\frontend install --frozen-lockfile
pnpm --dir ecommerce-app\frontend build

# 4. Launch both services (Store :8080 + Sentinel :8000)
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

Open:
- **Sentinel Dashboard & API:** http://127.0.0.1:8000
- **Nuvé. Storefront:** http://127.0.0.1:8080

## Architecture Overview

```mermaid
flowchart LR
  Store["Nuvé. Storefront (:8080)<br/>FastAPI + React + deploy.json"] -->|"HTTP Probes (/health, /api/products)<br/>psutil RSS/CPU + p95 + /prometheus"| Collector["Sentinel Collector (:8000)<br/>Async Poll + EWMA/Z-score Detector"]
  Collector --> DB["SQLite Ledger<br/>(samples, incidents, evidence ev-*, audit_events)"]
  Collector -->|"Tail logs -> Privacy & Injection Shield"| RCA["TRIVORA RCA Engine<br/>(Gemini / Replay / Rule Fallback)"]
  RCA -->|"Ranked candidates"| Lifecycle["Lifecycle & Approval Gate<br/>(Kill Switch + Risk Policy)"]
  Lifecycle --> Executor["Safeguarded Executor<br/>(reset_state, restart_process, rollback_deploy)"]
  Executor --> Store
  Executor --> Verifier["3x SLO Probe Verifier<br/>(/health 200, /api/products <800ms, mem <75%)"]
```

## Key Features Implemented

- **Probe-First Outage & Latency Detection:** Measures HTTP reachability and wall-clock `GET /api/products` latency rather than trusting self-reported flags; combines EWMA + robust MAD z-score drift analysis.
- **Evidence-Bound AI + Validation Gate:** Captures timestamped probe/metrics/deploy/log records (`ev-0001`, `ev-0002`, ...) in SQLite and rejects ungrounded diagnoses (`confidence <= 0.5`).
- **Multi-Step Recovery & Bad Deploy Trap:** Ranked remediation candidates execute step-by-step: e.g. Attempt 1 (`reset_state`, low risk) fails SLO verification when `deploy.json` injects `slow_ms=2000`, pausing for explicit human approval on Attempt 2 (`rollback_deploy`, medium risk).
- **Security & Cost Controls:** `X-Demo-Token` auth on mutating endpoints, optional Basic Auth (`SENTINEL_DASH_USER`/`PASS`), `SENTINEL_KILL_SWITCH`, prompt-injection + PII redaction (`sanitizer.py`), SSRF host allowlist on LLM `baseUrl`, chat rate limiting (10 req/min/IP), and per-incident LLM token + USD cost tracking.

## Verification & Evaluation

- Unit/API tests: `backend\.venv\Scripts\python.exe -m pytest -q backend\tests`
- Scenario eval harness: `backend\.venv\Scripts\python.exe eval\run_eval.py --scenarios bad-deploy,memory-leak,log-injection`
- Bad-deploy trap verification: `powershell -File demo\trap.ps1`
- Detailed docs: [`docs/architecture.md`](docs/architecture.md), [`docs/ai.md`](docs/ai.md), [`docs/demo.md`](docs/demo.md), [`docs/third-party.md`](docs/third-party.md)
