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
   - **Evidence-Bound RCA (`backend/rca.py`):** Sanitizes server logs via `backend/sanitizer.py`, sends indexed `ev-*` evidence records to Gemini (or `REPLAY_MODE=1` / deterministic fallback), validates every cited `ev-*` ID, caps ungrounded diagnoses at `<= 0.5`, and emits ranked candidates.
   - **Safeguarded Execution & Verification (`backend/executor.py`, `backend/lifecycle.py`, `backend/verifier.py`):** Enforces `SENTINEL_KILL_SWITCH`, risk-based human approval (`medium`/`high` risk), cross-platform `psutil` process restarts, `deploy.json` rollbacks, and 3-pass SLO verification (`/health` 200, `/api/products` > 0 items & `< 800 ms`, memory `< 75%`).
