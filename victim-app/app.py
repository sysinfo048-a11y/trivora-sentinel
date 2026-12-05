"""ShopEasy — Live Monitored Target Website & API for Project Sentinel.

Runs on http://127.0.0.1:8080.
Provides a real interactive storefront website that can be intentionally degraded
(memory leak) or crashed (HTTP 503 App Down), and healed cleanly by Project Sentinel
via POST /admin/reset.
"""
from __future__ import annotations

import asyncio
import os
import random
import time
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse

ADMIN_TOKEN = os.getenv("VICTIM_ADMIN_TOKEN", "demo-token")
MEM_LIMIT_MB = 512.0


class VictimState:
    def __init__(self) -> None:
        self.started_at = time.time()
        self.mem_mb = 174.0
        self.cpu_pct = 24.0
        self.disk_pct = 42.0
        self.net_mbps = 1.4
        self.latency_ms = 26.0
        self.requests = 128
        self.errors = 0
        self.leak_active = False
        self.crashed = False
        self.leaked_blocks: list[bytes] = []
        self.logs: deque[str] = deque(maxlen=120)
        self.log("INFO  ShopEasy storefront v1.4.0 started cleanly on :8080")
        self.log("INFO  GET /api/products 200 OK (24ms) · catalog warm")

    def log(self, msg: str) -> None:
        stamp = datetime.now().strftime("%H:%M:%S")
        self.logs.append(f"{stamp} {msg}")

    @property
    def mem_pct(self) -> float:
        return round(min(99.5, (self.mem_mb / MEM_LIMIT_MB) * 100.0), 1)

    def reset(self) -> dict:
        self.leak_active = False
        self.crashed = False
        self.leaked_blocks.clear()
        self.started_at = time.time()
        self.mem_mb = 168.0
        self.cpu_pct = 21.0
        self.latency_ms = 24.0
        self.errors = 0
        self.log("INFO  [Sentinel Remediation] Service restarted cleanly; heap freed (32.8% mem)")
        return self.metrics()

    def start_leak(self) -> dict:
        self.leak_active = True
        self.log("WARN  Heap growth detected in checkout cache buffer (+26 MB/s)")
        return {"ok": True, "leak_active": True, "mem_pct": self.mem_pct}

    def crash_app(self) -> dict:
        self.leak_active = True
        self.crashed = True
        self.mem_mb = 493.5
        self.cpu_pct = 94.0
        self.latency_ms = 3150.0
        self.errors += 14
        self.log("CRITICAL Unhandled OOMPressureError in /api/products — returning 503 Service Unavailable")
        self.log("ERROR    Health probe failing (503 APP DOWN); worker queue stalled")
        return {"ok": True, "crashed": True, "mem_pct": self.mem_pct}

    def metrics(self) -> dict:
        return {
            "mem_pct": self.mem_pct,
            "mem_mb": round(self.mem_mb, 1),
            "cpu_pct": round(self.cpu_pct, 1),
            "latency_ms": round(self.latency_ms, 1),
            "requests": self.requests,
            "errors": self.errors,
            "leak_active": self.leak_active,
            "crashed": self.crashed,
            "disk_pct": round(self.disk_pct, 1),
            "net_mbps": round(self.net_mbps, 2),
            "uptime_s": round(time.time() - self.started_at, 1),
        }


state = VictimState()


async def _background_tick() -> None:
    while True:
        await asyncio.sleep(1.0)
        if state.crashed:
            state.mem_mb = min(508.0, max(488.0, state.mem_mb + random.uniform(-1.0, 2.0)))
            state.cpu_pct = round(random.uniform(89.0, 97.0), 1)
            state.latency_ms = round(random.uniform(2800.0, 3500.0), 1)
            state.errors += 1
        elif state.leak_active:
            # Leak ramps steadily so Sentinel detects within ~6-8 seconds
            state.mem_mb = min(506.0, state.mem_mb + 28.0)
            state.leaked_blocks.append(b"x" * 1024)
            pct = state.mem_pct
            state.cpu_pct = round(min(96.0, 28.0 + (pct - 33.0) * 0.95), 1)
            state.latency_ms = round(40.0 + max(0.0, pct - 55.0) * 62.0, 1)
            if pct >= 75.0 and pct < 85.0:
                state.log(f"WARN  Memory critical threshold crossed: {pct}% ({state.mem_mb:.0f}/512 MB)")
            elif pct >= 85.0:
                state.errors += 1
                state.log(f"CRITICAL GC thrashing at {pct}% heap — latency {state.latency_ms:.0f}ms")
            if pct >= 95.5:
                state.crashed = True
                state.log("CRITICAL 503 Service Unavailable — ShopEasy app crashed due to heap exhaustion")
        else:
            state.mem_mb = max(158.0, min(190.0, state.mem_mb + random.uniform(-1.2, 1.2)))
            state.cpu_pct = round(max(16.0, min(32.0, state.cpu_pct + random.uniform(-1.5, 1.5))), 1)
            state.latency_ms = round(random.uniform(21.0, 34.0), 1)
            state.net_mbps = round(random.uniform(1.1, 1.8), 2)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(_background_tick())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(title="ShopEasy Storefront (Monitored Target App)", version="1.4.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _check_token(x_admin_token: str | None) -> None:
    if x_admin_token != ADMIN_TOKEN:
        raise HTTPException(status_code=403, detail="Invalid X-Admin-Token")


@app.get("/health")
def health():
    if state.crashed or state.mem_pct >= 95.0:
        return JSONResponse(
            status_code=503,
            content={"status": "down", "mem_pct": state.mem_pct, "error": "Service Unavailable (OOM / Crashed)"},
        )
    return {"status": "ok", "mem_pct": state.mem_pct, "uptime_s": round(time.time() - state.started_at, 1)}


@app.get("/metrics")
def metrics() -> dict:
    return state.metrics()


@app.get("/logs")
def logs() -> dict:
    return {"lines": list(state.logs)}


@app.get("/api/products")
async def products():
    state.requests += 1
    if state.crashed:
        state.errors += 1
        state.log("ERROR GET /api/products -> 503 Service Unavailable (worker down)")
        return JSONResponse(
            status_code=503,
            content={"error": "503 Service Unavailable — ShopEasy storefront crashed", "served_in_ms": state.latency_ms},
        )
    if state.leak_active and state.mem_pct > 70:
        await asyncio.sleep(min(2.2, (state.mem_pct - 65.0) / 18.0))
    return {
        "ok": True,
        "served_in_ms": round(state.latency_ms, 1),
        "items": [
            {"id": 1, "name": "Sentinel Cloud Edge Node", "price": 129, "stock": 14},
            {"id": 2, "name": "Neural Telemetry Gateway", "price": 249, "stock": 8},
            {"id": 3, "name": "Zero-Trust Hardware Key", "price": 69, "stock": 32},
            {"id": 4, "name": "Auto-Failover Load Balancer", "price": 189, "stock": 5},
        ],
    }


@app.post("/admin/leak")
def admin_leak(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return state.start_leak()


@app.post("/admin/crash")
def admin_crash(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return state.crash_app()


@app.post("/admin/reset")
def admin_reset(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return state.reset()


@app.get("/", response_class=HTMLResponse)
def storefront_ui():
    down = state.crashed
    status_code = 503 if down else 200
    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>ShopEasy — Live Target Website</title>
  <style>
    * {{ box-sizing: border-box; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; }}
    body {{ margin: 0; background: #09090b; color: #f4f4f5; min-height: 100vh; }}
    .wrap {{ max-width: 980px; margin: 0 auto; padding: 28px 20px; }}
    .top {{ display: flex; justify-content: space-between; align-items: center; gap: 16px; border-bottom: 1px solid #1e1e24; padding-bottom: 18px; flex-wrap: wrap; }}
    .brand {{ display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 18px; }}
    .dot {{ width: 10px; height: 10px; border-radius: 999px; background: {"#ef4444" if down else "#22c55e"}; box-shadow: 0 0 12px {"#ef4444" if down else "#22c55e"}; }}
    .badge {{ padding: 5px 10px; border-radius: 6px; font-size: 12px; font-weight: 600; border: 1px solid {"rgba(239,68,68,0.4)" if down else "rgba(34,197,94,0.35)"}; background: {"rgba(239,68,68,0.14)" if down else "rgba(34,197,94,0.12)"}; color: {"#f87171" if down else "#4ade80"}; }}
    .controls {{ margin-top: 20px; padding: 16px; border-radius: 10px; background: #111114; border: 1px solid #222229; display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; }}
    .btns {{ display: flex; flex-wrap: wrap; gap: 10px; }}
    button {{ cursor: pointer; border-radius: 7px; padding: 9px 14px; font-size: 12.5px; font-weight: 600; border: 1px solid transparent; transition: 0.15s; }}
    .btn-crash {{ background: #ef4444; color: #fff; }}
    .btn-crash:hover {{ background: #dc2626; }}
    .btn-leak {{ background: #26140e; color: #fb923c; border-color: #6b2b15; }}
    .btn-leak:hover {{ background: #351b13; }}
    .btn-test {{ background: #18181d; color: #e4e4e7; border-color: #2c2c35; }}
    .metrics {{ display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 16px; }}
    .card {{ background: #111114; border: 1px solid #1e1e24; border-radius: 10px; padding: 14px; }}
    .k {{ font-size: 11.5px; color: #8a8a96; }}
    .v {{ font-size: 22px; font-weight: 700; margin-top: 6px; font-variant-numeric: tabular-nums; }}
    .outage {{ margin-top: 20px; padding: 28px; border-radius: 12px; background: #1a0d0f; border: 1px solid #5b1d22; text-align: center; }}
    .grid {{ margin-top: 20px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 14px; }}
    .prod {{ background: #111114; border: 1px solid #1e1e24; border-radius: 10px; padding: 16px; display: flex; justify-content: space-between; align-items: center; }}
    a {{ color: #fb923c; text-decoration: none; font-size: 12.5px; font-weight: 600; }}
    @media (max-width: 720px) {{ .metrics, .grid {{ grid-template-columns: 1fr; }} }}
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div class="brand">
        <span class="dot" id="statusDot"></span>
        <span>ShopEasy Storefront</span>
        <span style="font-size:12px;color:#71717a;font-weight:500;">(Monitored Target App · :8080)</span>
      </div>
      <div style="display:flex;align-items:center;gap:12px;">
        <span class="badge" id="statusBadge">{"503 SERVICE UNAVAILABLE (APP DOWN)" if down else "200 OK · HEALTHY"}</span>
        <a href="http://127.0.0.1:5173" target="_blank">Open Sentinel Dashboard →</a>
      </div>
    </div>

    <div class="controls">
      <div>
        <div style="font-weight:600;font-size:13.5px;">Chaos Engineering &amp; Outage Controls</div>
        <div style="font-size:12px;color:#8a8a96;margin-top:2px;">Break this website intentionally, then watch Project Sentinel detect, diagnose, and auto-heal it.</div>
      </div>
      <div class="btns">
        <button class="btn-crash" onclick="trigger('/admin/crash')">Crash Website (503 Down)</button>
        <button class="btn-leak" onclick="trigger('/admin/leak')">Inject Memory Leak</button>
        <button class="btn-test" onclick="probeApi()">Test /api/products</button>
      </div>
    </div>

    <div class="metrics">
      <div class="card"><div class="k">Memory Usage</div><div class="v" id="mMem">{state.mem_pct}%</div></div>
      <div class="card"><div class="k">CPU Load</div><div class="v" id="mCpu">{state.cpu_pct}%</div></div>
      <div class="card"><div class="k">API Latency</div><div class="v" id="mLat">{round(state.latency_ms)} ms</div></div>
      <div class="card"><div class="k">Error Count</div><div class="v" id="mErr">{state.errors}</div></div>
    </div>

    <div id="contentArea"></div>
  </div>

  <script>
    const TOKEN = "demo-token";
    async function trigger(path) {{
      await fetch(path, {{ method: "POST", headers: {{ "X-Admin-Token": TOKEN }} }});
      await refresh();
    }}
    async function probeApi() {{
      const res = await fetch("/api/products");
      const txt = await res.text();
      alert("HTTP " + res.status + "\\n\\n" + txt);
    }}
    async function refresh() {{
      try {{
        const m = await (await fetch("/metrics")).json();
        document.getElementById("mMem").textContent = m.mem_pct + "%";
        document.getElementById("mCpu").textContent = m.cpu_pct + "%";
        document.getElementById("mLat").textContent = Math.round(m.latency_ms) + " ms";
        document.getElementById("mErr").textContent = m.errors;

        const badge = document.getElementById("statusBadge");
        const dot = document.getElementById("statusDot");
        const area = document.getElementById("contentArea");

        if (m.crashed || m.mem_pct >= 95) {{
          badge.textContent = "503 SERVICE UNAVAILABLE (APP DOWN)";
          badge.style.color = "#f87171";
          badge.style.borderColor = "rgba(239,68,68,0.4)";
          badge.style.background = "rgba(239,68,68,0.14)";
          dot.style.background = "#ef4444";
          dot.style.boxShadow = "0 0 12px #ef4444";
          area.innerHTML = `
            <div class="outage">
              <h2 style="margin:0;color:#f87171;">503 Service Unavailable — ShopEasy Storefront Is Down</h2>
              <p style="color:#d4d4d8;font-size:13.5px;max-width:560px;margin:10px auto 0;">
                Heap pressure reached ${{m.mem_pct}}% and worker latency spiked to ${{Math.round(m.latency_ms)}}ms.
                Project Sentinel is monitoring this outage on port 5173 and will restore the site once remediated.
              </p>
            </div>`;
        }} else {{
          badge.textContent = m.leak_active ? "WARNING · MEMORY LEAK ACTIVE" : "200 OK · HEALTHY";
          badge.style.color = m.leak_active ? "#fbbf24" : "#4ade80";
          badge.style.borderColor = m.leak_active ? "rgba(245,158,11,0.4)" : "rgba(34,197,94,0.35)";
          badge.style.background = m.leak_active ? "rgba(245,158,11,0.14)" : "rgba(34,197,94,0.12)";
          dot.style.background = m.leak_active ? "#f59e0b" : "#22c55e";
          dot.style.boxShadow = m.leak_active ? "0 0 12px #f59e0b" : "0 0 12px #22c55e";
          const prodRes = await fetch("/api/products");
          const prodData = await prodRes.json();
          area.innerHTML = `<div class="grid">${{prodData.items.map(i => `
            <div class="prod">
              <div>
                <div style="font-weight:600;font-size:14px;">${{i.name}}</div>
                <div style="font-size:12px;color:#8a8a96;margin-top:3px;">In stock: ${{i.stock}} units</div>
              </div>
              <div style="font-weight:700;color:#fb923c;">$${{i.price}}</div>
            </div>`).join("")}}</div>`;
        }}
      }} catch (e) {{}}
    }}
    refresh();
    setInterval(refresh, 2000);
  </script>
</body>
</html>"""
    return HTMLResponse(content=html, status_code=status_code)
