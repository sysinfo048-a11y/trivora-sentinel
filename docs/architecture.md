# System Architecture

Trivora Sentinel operates as two FastAPI services communicating over HTTP with an embedded SQLite operational ledger:

1. **Nuvé. Storefront (`ecommerce-app/backend/app.py`, port `8080`):**
   - Serves catalog/checkout APIs and the built React fashion storefront (`ecommerce-app/frontend/dist`).
   - Collects OS telemetry via `psutil` (`mem_mb`, `mem_pct`, `cpu_pct`, `disk_pct`) and sliding-window request metrics (`request_count`, `error_count`, `p95_latency_ms`) exposed on `GET /metrics` and `GET /prometheus`.
   - Reads active release config from `ecommerce-app/backend/deploy.json` (`version`, `slow_ms`).

2. **Trivora Sentinel Control Plane (`backend/main.py`, port `8000`):**
   - **Collector (`backend/collector.py`):** Runs async `GET /api/products` probes + `GET /metrics` fetches every `POLL_SECONDS`, computing real wall-clock probe latency.
   - **Statistical Detector (`backend/detector.py`):** Evaluates recent samples with EWMA and robust MAD z-scores (ignoring self-reported boolean flags).
   - **Ledger (`backend/db.py`):** Persists `samples`, `incidents`, `evidence` (`ev-0001`, ...), and `audit_events` in SQLite (`backend/sentinel.db`).
   - **Evidence-Bound RCA (`backend/rca.py`):** Sanitizes server logs via `backend/sanitizer.py`, sends indexed `ev-*` evidence records to Adaption Labs (`gemma-4-31b-it` primary) with automatic failover to Gemini (`gemini-3.5-flash-lite`) or `REPLAY_MODE=1` / deterministic fallback, validates every cited `ev-*` ID, caps ungrounded diagnoses at `<= 0.5`, and emits ranked candidates.
   - **Safeguarded Execution & Verification (`backend/executor.py`, `backend/lifecycle.py`, `backend/verifier.py`):** Enforces `SENTINEL_KILL_SWITCH`, risk-based human approval (`medium`/`high` risk), cross-platform `psutil` process restarts, `deploy.json` rollbacks, and 3-pass SLO verification (`/health` 200, `/api/products` > 0 items & `< 800 ms`, memory `< 75%`).

## Cost & Downtime Impact Model (`GET /api/stats` & KPI Strip)
- **Downtime Avoided (`downtime_avoided_s`)**: Computed across recovered incidents as $\sum \max(0, \text{MANUAL\_MTTR\_BASELINE\_S} - \text{actual\_mttr\_s})$. `MANUAL_MTTR_BASELINE_S` defaults to **1800 seconds (30 minutes)** and is explicitly an **env-configured assumption** representing manual alert triage, log inspection, and rollback turnaround.
- **Cost Per Incident (`cost_per_incident_usd`)**: Total tracked LLM token spend (`LLM_INPUT_COST_PER_1M` and `LLM_OUTPUT_COST_PER_1M` from response usage metadata, defaulting to low-cost flash rates when unset) divided by total recorded incidents.

## Cost and impact metrics

`GET /api/stats` reports `downtime_avoided_s` and `cost_per_incident_usd` alongside the recovery counters.

- `downtime_avoided_s` = sum over recovered incidents of `manual_mttr_baseline_s - actual_mttr_s`, floored at zero.
- `manual_mttr_baseline_s` is an **assumption**, configured by `MANUAL_MTTR_BASELINE_S` (default `1800`, i.e. 30 minutes of manual triage + fix + verify). It represents a typical human on-call response and is not measured by the Sentinel.
- `cost_per_incident_usd` = total recorded LLM cost (`tokens_in`/`tokens_out` × configured per-1M pricing) divided by the number of incidents. When `LLM_INPUT_COST_PER_1M` / `LLM_OUTPUT_COST_PER_1M` are left at `0.0`, this reports the metered token volume at zero cost.

## Predictive advisory

`detector.evaluate` also emits `predictive_warning` when the memory growth trend is positive and projected to cross the warn threshold within five minutes while the hard threshold is not yet met. The collector stores this as an advisory `arming` incident: it appears on the dashboard and in the ledger, but it produces no remediation candidate and never triggers an action.

