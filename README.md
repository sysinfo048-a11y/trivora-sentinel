# TRIVORA 2026: Project Sentinel

AI-Powered Autonomous Operations & Self-Healing Infrastructure System.

## Architecture Overview

1. **Telemetry & Infrastructure Monitoring (`backend/telemetry.py`)**
   - Tracks multi-region clusters (`SG`, `US`, `EU`, `JP`) across CPU, memory, disk I/O, network traffic, uptime, and p95 latency.
   - Maintains rolling operational logs, dependency graphs, and SQLite incident persistence (`sentinel.db`).

2. **Intelligent Anomaly Detection & Multi-Agent AI (`backend/ai_engine.py`)**
   - Uses `scikit-learn` `IsolationForest` trained on healthy baseline telemetry combined with Z-score statistical drift checks.
   - Coordinates four specialized autonomous agents:
     - **Monitor Agent**: Detects abnormal spikes and latency drift.
     - **RCA Investigator**: Correlates error logs, blast-radius dependencies, and historical Knowledge Base entries (optionally enriched by Google Gemini 2.5 Flash when `GEMINI_API_KEY` is configured).
     - **Remediation Planner**: Synthesizes safeguarded playbooks tagged `low`, `medium`, or `high` risk.
     - **Verification Agent**: Compares pre/post-remediation metrics and flags failed recoveries with fallback strategies.

3. **Dark Obsidian Operational Dashboard (`frontend/`)**
   - Built with React, TypeScript, Tailwind CSS v4, and Lucide icons.
   - Features interactive multi-region latency graphs, 24h segmented resource telemetry, live incident drawer, Self-Healing Operations Challenge fault injector, and safeguard approval gates.

## Running Locally

### Backend (FastAPI)
```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

### Frontend (Vite + React)
```powershell
cd frontend
pnpm dev
```
Open `http://localhost:5173`.
