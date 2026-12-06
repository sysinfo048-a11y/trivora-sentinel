# Trivora Sentinel — Autonomous AI Reliability & Self-Healing Platform

> **Detect. Diagnose. Recover.**  
> Built by **Team Phoenix** (*Jairam CM · Nakkeeran K · Kaushik Prakash*)

[![Live Portal](https://img.shields.io/badge/Live%20Portal-Trivora%20Sentinel-0284C7?style=for-the-badge)](https://trivora-sentinel.onrender.com)
[![Control Panel](https://img.shields.io/badge/Live%20Controls-CPU%20%26%20Speed%20Sliders-7C3AED?style=for-the-badge)](https://trivora-sentinel.onrender.com/control)
[![Target Store](https://img.shields.io/badge/Target%20App-Nuv%C3%A9.%20Storefront-059669?style=for-the-badge)](https://nuve-store-sucj.onrender.com)

---

## Live Demo & Judge Resources

| Surface | Live URL / File | What Judges Can Test |
|---|---|---|
| **Product Homepage** | https://trivora-sentinel.onrender.com | Live 1.5s storefront pulse, architecture overview & instant launch |
| **Operator Login** | https://trivora-sentinel.onrender.com/login | Zero-trust sign-in (`DASH_USER` / `DASH_PASS` / `X-Demo-Token`) + 1-click judge demo |
| **Live Control Room** | https://trivora-sentinel.onrender.com/dashboard | Real-time telemetry, EWMA/MAD charts, **Server Health Meters**, AI RCA & 7 full-UI themes |
| **CPU & Speed Sliders** | https://trivora-sentinel.onrender.com/control | Interactive fault injector (`CPU%`, `RAM%`, `Latency ms`, `Bad Deploy Trap`, `503 Crash`, `504 Freeze`) |
| **Target Storefront (`Nuvé.`)** | https://nuve-store-sucj.onrender.com | Live FastAPI + React e-commerce app monitored every 1.5s |
| **Pitch Deck (PPTX)** | [demo/TRIVORA_SENTINEL_Pitch_Deck.pptx](demo/TRIVORA_SENTINEL_Pitch_Deck.pptx) | Editable 7-slide Light-theme executive presentation |
| **PDF Deck & Simple Guide** | [demo/TRIVORA_SENTINEL_Guide_and_Deck.pdf](demo/TRIVORA_SENTINEL_Guide_and_Deck.pdf) | 8-page easy-English deck + concept cheat sheet |
| **Walkthrough Video** | [demo/trivora_sentinel_demo.mp4](demo/trivora_sentinel_demo.mp4) | Recorded end-to-end live recovery walkthrough (`1440×900`, captioned) |

---

## Why Judges Pick Trivora Sentinel

1. **Solves Silent Slowdowns That Fool `/health` Pings:** Instead of trusting shallow `/health 200 OK` checks, Sentinel probes real business endpoints (`GET /api/products`) and OS metrics (`psutil` CPU%, RSS RAM, disk, p95 latency) every **`1.5s`**.
2. **Catches Its Own Failed Fix (The Bad-Deploy Trap):** When `deploy.json` adds a `2000ms` delay (`v1.1-slow`), Attempt 1 (`reset_state`, low risk) runs first, fails **3 consecutive SLO probes** (`< 800ms`), and automatically escalates to **Awaiting Approval** for Attempt 2 (`rollback_deploy` → `v1.0`).
3. **Evidence-Bound AI (Zero Blind Trust):** Every AI diagnosis cites stored SQLite evidence IDs (`ev-0001`, `ev-0002`, ...). `validate_evidence_ids()` flags uncited claims as `unsupported` (`confidence <= 0.5`), followed by a second adversarial critique pass (`CRITIQUE_SYSTEM`).
4. **3-Tier AI Resilience:** Primary **Adaption Labs (`gemma-4-31b-it`)** → automatic **Google Gemini (`gemini-3.5-flash-lite`)** failover → built-in **deterministic rule fallback** when offline.
5. **Privacy & Security Shield (`sanitizer.py` + Policy Gate):** Redacts emails, `sk-*` keys, `Bearer` tokens, and 13–19 digit card numbers and quarantines prompt-injection attacks before logs reach any LLM. Execution is locked to 4 allowlisted actions, `120s` restart cooldowns, `X-Demo-Token` auth, single-use HMAC chat confirmation tokens, and a global `SENTINEL_KILL_SWITCH`.
6. **Clean Statistical Detection (`detector.py`):** Combines **EWMA ($\alpha = 0.35$)** smoothing, **Robust MAD Z-scores** (`scale = max(1.4826 * MAD, 2.5)`), 2-poll latency breach confirmation, 5-minute predictive memory early warnings, and stale-remediation reconciliation.

---

## Measured Verification & Benchmarks

- **Backend Unit & API Test Suite (`backend/tests/test_sentinel.py`):** **`27 passed`** (`pytest -q backend/tests`)
- **Automated 8-Scenario Chaos Eval (`eval/run_eval.py`):** **`8 / 8 PASS`** (`bad-deploy`, `memory-leak`, `crash`, `kill`, `slow`, `stuck`, `ambiguous` no-op guard, `log-injection` shield)
- **Evaluated Performance:** **`100.0%`** detection accuracy, **`100.0%`** top-1 RCA accuracy, **`100.0%`** recovery rate, **`9.0s`** median MTTR, and **`$0.000204`** mean LLM cost per incident.

---

## Try the 60-Second Live Judge Demo

1. Open the **Live Control Room** ([trivora-sentinel.onrender.com/dashboard](https://trivora-sentinel.onrender.com/dashboard)) — verify **`Healthy`** status and `Auto-Fault: OFF` (faults never fire randomly on boot).
2. Open **CPU & Speed Sliders** ([trivora-sentinel.onrender.com/control](https://trivora-sentinel.onrender.com/control)) in a second tab or phone and click **Bad Update (Rollback Trap)**.
3. Watch Sentinel detect the `2000ms` latency spike, open **Full Report View** to inspect cited `ev-*` records and the failed Attempt 1 check, click **Approve Rollback**, and watch all **3 consecutive health checks pass** (`< 800ms`, `/health 200`, memory `< 75%`).

---

## Architecture Overview

```mermaid
flowchart LR
  Store["Nuvé. Storefront (:8080)<br/>FastAPI + React + deploy.json"] -->|"HTTP Probes (/health, /api/products)<br/>psutil RSS/CPU + p95 + /logs"| Collector["Sentinel Collector (:8000)<br/>Async 1.5s Poll + EWMA/MAD Detector"]
  Collector --> DB["SQLite Ledger<br/>(samples, incidents, ev-*, audit_events)"]
  Collector -->|"PII & Injection Shield"| RCA["TRIVORA RCA Engine<br/>(Gemma 4 / Gemini / Rule Fallback)"]
  RCA -->|"Ranked candidates"| Lifecycle["Lifecycle & Approval Gate<br/>(Kill Switch + HMAC Tokens + Auto-Reconcile)"]
  Lifecycle --> Executor["Safeguarded Executor<br/>(reset_state, restart_*, rollback_deploy)"]
  Executor --> Store
  Executor --> Verifier["3x Consecutive SLO Verifier<br/>(/health 200, /api/products <800ms, mem <75%)"]
```

---

## 3-Minute Local Quickstart (Windows PowerShell)

```powershell
# 1. Configure backend environment
Copy-Item backend\.env.example backend\.env

# 2. Install Python dependencies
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

---

## Team Phoenix

- **Team Lead:** Jairam CM
- **Members:** Nakkeeran K, Kaushik Prakash
- **Repository:** https://github.com/sysinfo048-a11y/trivora-sentinel
