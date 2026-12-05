# Live Demo & Verification Playbook

## 1. Preflight Check & Render Cold-Start Pre-Warm
Before running a live cloud/Render demo, pre-warm both services so free-tier instances are awake (hit each twice):
```powershell
curl https://nuve-store.onrender.com/api/products
curl https://nuve-store.onrender.com/api/products
curl https://trivora-sentinel.onrender.com/api/health
curl https://trivora-sentinel.onrender.com/api/health
```

Local preflight check:
```powershell
powershell -ExecutionPolicy Bypass -File demo\preflight.ps1
```

## 2. Primary Stage Story: The "Bad Deploy" Multi-Step Trap
1. Open `http://127.0.0.1:8000` (Sentinel Dashboard) and `http://127.0.0.1:8080` (Nuvé. Store).
2. Click **Bad Deploy (trap)** in the Sentinel Test Issue bar (writes `{"slow_ms": 2000, "version": "1.1-slow"}` to `ecommerce-app/backend/deploy.json`).
3. Refresh Nuvé. to see the storefront slow down (`> 2000 ms`).
4. Sentinel's probe monitor detects 2 consecutive SLO breaches (`> 800 ms`), creates a `bad_deploy` incident with clickable evidence chips (`ev-0001`, `ev-0002`, ...), and proposes ranked actions:
   - Rank 1: `reset_state` (low risk)
   - Rank 2: `rollback_deploy` (medium risk)
5. Approve Candidate 1 (`reset_state`): `verifier.py` runs 3 SLO checks, sees `/api/products` is still `> 800 ms`, marks Attempt 1 as **FAILED**, and pauses at **Awaiting Approval** for `rollback_deploy`.
6. Approve Candidate 2 (`rollback_deploy`): Sentinel resets `deploy.json` back to `v1.0` (`slow_ms: 0`), re-runs 3 consecutive probes (`< 800 ms`), and marks the incident **Resolved**.

Automated script version:
```powershell
powershell -ExecutionPolicy Bypass -File demo\trap.ps1
```

## 3. Additional Verification Commands
- Unit & API security tests: `backend\.venv\Scripts\python.exe -m pytest -q backend\tests`
- Full evaluation suite: `backend\.venv\Scripts\python.exe eval\run_eval.py` (8 scenarios)
- Export signed incident post-mortem: `GET /api/incidents/{id}/postmortem`

## 4. Cloud Demo Pre-Warm
Before presenting the Render deployment, hit each service twice to dodge free-tier cold starts:
```powershell
Invoke-WebRequest https://<sentinel>.onrender.com/api/health -UseBasicParsing
Invoke-WebRequest https://<store>.onrender.com/api/products -UseBasicParsing
```
Repeat both once more, then open the dashboard. A cold start can add 30–60 s to first paint.
