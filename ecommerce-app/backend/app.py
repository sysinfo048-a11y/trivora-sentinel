"""Nuvé. — Editorial Luxury Fashion E-Commerce Backend.

Serves the built React SPA (`../frontend/dist`) on :8080 alongside SQLite-backed
product catalog, cart checkout, order history, structured operational logs, and
/metrics + /health endpoints monitored by Project Sentinel.
"""
from __future__ import annotations

import asyncio
import json
import os
import random
import sqlite3
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
DIST_DIR = BASE_DIR.parent / "frontend" / "dist"
DB_PATH = BASE_DIR / "store.db"
LOG_PATH = BASE_DIR / "ecommerce.log"
ADMIN_TOKEN = os.getenv("VICTIM_ADMIN_TOKEN", "demo-token")
MEM_LIMIT_MB = 512.0

PRODUCTS = [
    {
        "id": "nuve-deep-brown-blazer",
        "title": "Deep Brown Corduroy Tailored Blazer",
        "brand": "Nuvé. Atelier",
        "category": "Women",
        "price": 400.56,
        "mrp": 500.70,
        "rating": 4.9,
        "reviews": 55,
        "tag": "20%",
        "image": "/images/prod-blazer.jpg",
        "specs": ["100% Italian wide-wale corduroy", "Structured shoulder tailoring", "Cupro satin lining"],
    },
    {
        "id": "nuve-unstructured-blazer",
        "title": "Unstructured Corduroy Blazer",
        "brand": "Nuvé. Menswear",
        "category": "Men",
        "price": 300.06,
        "mrp": 340.00,
        "rating": 4.8,
        "reviews": 80,
        "tag": "New",
        "image": "/images/prod-men-blazer.jpg",
        "specs": ["Relaxed espresso silhouette", "Horn button closure", "Breathable cotton-blend weave"],
    },
    {
        "id": "nuve-camel-cropped-jacket",
        "title": "Camel Wool Cropped Jacket",
        "brand": "Nuvé. Atelier",
        "category": "Women",
        "price": 200.06,
        "mrp": 222.00,
        "rating": 4.8,
        "reviews": 40,
        "tag": "10%",
        "image": "/images/prod-camel.jpg",
        "specs": ["Brushed merino camel wool", "Dropped relaxed sleeve", "Cropped waist hem"],
    },
    {
        "id": "nuve-cashmere-crewneck",
        "title": "Mongolian Cashmere Crewneck",
        "brand": "Nuvé. Craft & Quality",
        "category": "Craft & Quality",
        "price": 245.00,
        "mrp": 295.00,
        "rating": 4.9,
        "reviews": 112,
        "tag": "New",
        "image": "/images/prod-cashmere.jpg",
        "specs": ["Ultra-soft Grade-A cashmere", "Rich warm taupe knit", "Ribbed collar & cuffs"],
    },
    {
        "id": "nuve-gold-watch-ring",
        "title": "Serpent Coil Gold Watch Ring",
        "brand": "Nuvé. Accessories",
        "category": "Accessories",
        "price": 16.99,
        "mrp": 28.00,
        "rating": 4.9,
        "reviews": 210,
        "tag": "Top of the hour",
        "image": "/images/prod-watch.jpg",
        "specs": ["18k gold-plated brass", "Emerald mineral dial", "Flexible coil sizing"],
    },
    {
        "id": "nuve-saddle-tote",
        "title": "Espresso Trim Saddle Tote Bag",
        "brand": "Nuvé. Accessories",
        "category": "Accessories",
        "price": 185.00,
        "mrp": 230.00,
        "rating": 4.8,
        "reviews": 64,
        "tag": "Trending",
        "image": "/images/prod-bag.jpg",
        "specs": ["Full-grain vegetable-tanned leather", "Brushed brass buckle", "Interior suede pouch"],
    },
    {
        "id": "nuve-leather-cuff",
        "title": "Leather Bar Cuff Bracelet",
        "brand": "Nuvé. Accessories",
        "category": "Accessories",
        "price": 30.00,
        "mrp": 42.00,
        "rating": 4.7,
        "reviews": 94,
        "tag": "Bestseller",
        "image": "/images/prod-cuff.jpg",
        "specs": ["Saddle-stitched calfskin", "Polished gold bar clasp", "Adjustable wrist fit"],
    },
    {
        "id": "nuve-camel-fedora",
        "title": "Camel Felt Tailored Fedora",
        "brand": "Nuvé. Menswear",
        "category": "Men",
        "price": 78.00,
        "mrp": 98.00,
        "rating": 4.8,
        "reviews": 48,
        "tag": "Trending",
        "image": "/images/editorial-hat.jpg",
        "specs": ["100% Australian wool felt", "Tooled leather hatband", "Shape-retaining crown"],
    },
    {
        "id": "nuve-suede-overalls",
        "title": "Suede Workwear Bib Overalls",
        "brand": "Nuvé. Editorial",
        "category": "Trending",
        "price": 210.00,
        "mrp": 260.00,
        "rating": 4.9,
        "reviews": 88,
        "tag": "Trending",
        "image": "/images/hero-model.jpg",
        "specs": ["Soft cognac brushed canvas", "Antique brass hardware", "Relaxed wide-leg cut"],
    },
]


class CheckoutItem(BaseModel):
    productId: str
    qty: int = Field(ge=1, le=20)


class CheckoutRequest(BaseModel):
    customerName: str = "Elena Vance"
    address: str = "742 Mercer St, SoHo, New York"
    paymentMethod: str = "Apple Pay / Card"
    promoCode: str = ""
    items: list[CheckoutItem]


class StoreRuntime:
    def __init__(self) -> None:
        self.started_at = time.time()
        self.mem_mb = 172.0
        self.cpu_pct = 21.0
        self.disk_pct = 40.0
        self.net_mbps = 1.8
        self.latency_ms = 22.0
        self.requests = 164
        self.errors = 0
        self.leak_active = False
        self.crashed = False
        self.slow_mode = False
        self.stuck_mode = False
        self.leaked_blocks: list[bytes] = []
        self.logs: deque[str] = deque(maxlen=150)
        self._init_db()
        self.log("INFO  Nuvé. editorial storefront v2.4.0 started on :8080")
        self.log("INFO  GET /api/products 200 OK (22ms) — Autumn/Winter 2026 collection warm")

    def _init_db(self) -> None:
        with sqlite3.connect(DB_PATH) as conn:
            conn.execute(
                """
                CREATE TABLE IF NOT EXISTS orders (
                    id TEXT PRIMARY KEY,
                    customer_name TEXT,
                    address TEXT,
                    payment_method TEXT,
                    total_amount REAL,
                    items_json TEXT,
                    status TEXT,
                    created_at TEXT
                )
                """
            )
            conn.commit()

    def log(self, msg: str) -> None:
        line = f"{datetime.now().strftime('%H:%M:%S')} {msg}"
        self.logs.append(line)
        try:
            with open(LOG_PATH, "a", encoding="utf-8") as fh:
                fh.write(line + "\n")
        except OSError:
            pass

    @property
    def mem_pct(self) -> float:
        return round(min(99.5, (self.mem_mb / MEM_LIMIT_MB) * 100.0), 1)

    def reset(self) -> dict:
        self.leak_active = False
        self.crashed = False
        self.slow_mode = False
        self.stuck_mode = False
        self.leaked_blocks.clear()
        self.started_at = time.time()
        self.mem_mb = 166.0
        self.cpu_pct = 18.0
        self.latency_ms = 21.0
        self.errors = 0
        self.log("INFO  [Sentinel Fix] Nuvé. store restarted cleanly; speed & memory back to normal")
        return self.metrics()

    def start_slow(self) -> dict:
        self.slow_mode = True
        self.cpu_pct = 84.0
        self.latency_ms = 2450.0
        self.log("WARN  Nuvé. store is loading very slowly (2.4s delay per page)")
        return {"ok": True, "slow": True, "latency_ms": self.latency_ms}

    def start_stuck(self) -> dict:
        self.stuck_mode = True
        self.cpu_pct = 96.0
        self.mem_mb = 472.0
        self.latency_ms = 5200.0
        self.errors += 6
        self.log("CRITICAL Nuvé. store is stuck / frozen — pages taking >5s or timing out")
        return {"ok": True, "stuck": True, "latency_ms": self.latency_ms}

    def start_leak(self) -> dict:
        self.leak_active = True
        self.log("WARN  Heap growth detected in Nuvé. session cache worker (+28 MB/s)")
        return {"ok": True, "leak_active": True, "mem_pct": self.mem_pct}

    def crash_app(self) -> dict:
        self.leak_active = True
        self.crashed = True
        self.mem_mb = 494.0
        self.cpu_pct = 95.0
        self.latency_ms = 3200.0
        self.errors += 16
        self.log("CRITICAL OOMPressureError in Nuvé. /api/products — returning 503 Service Unavailable")
        self.log("ERROR    Storefront ingress failing health probes (HTTP 503 App Down)")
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
            "slow": self.slow_mode,
            "stuck": self.stuck_mode,
            "disk_pct": round(self.disk_pct, 1),
            "net_mbps": round(self.net_mbps, 2),
            "uptime_s": round(time.time() - self.started_at, 1),
        }


runtime = StoreRuntime()


async def _background_tick() -> None:
    while True:
        await asyncio.sleep(1.0)
        if runtime.crashed:
            runtime.mem_mb = min(508.0, max(489.0, runtime.mem_mb + random.uniform(-1.0, 2.0)))
            runtime.cpu_pct = round(random.uniform(89.0, 97.0), 1)
            runtime.latency_ms = round(random.uniform(2850.0, 3550.0), 1)
            runtime.errors += 1
        elif runtime.stuck_mode:
            runtime.mem_mb = min(492.0, max(465.0, runtime.mem_mb + random.uniform(-1.0, 2.0)))
            runtime.cpu_pct = round(random.uniform(92.0, 98.0), 1)
            runtime.latency_ms = round(random.uniform(4600.0, 5800.0), 1)
        elif runtime.slow_mode:
            runtime.cpu_pct = round(random.uniform(79.0, 88.0), 1)
            runtime.latency_ms = round(random.uniform(2100.0, 2800.0), 1)
        elif runtime.leak_active:
            runtime.mem_mb = min(507.0, runtime.mem_mb + 28.0)
            runtime.leaked_blocks.append(b"x" * 1024)
            pct = runtime.mem_pct
            runtime.cpu_pct = round(min(96.0, 26.0 + (pct - 33.0) * 0.95), 1)
            runtime.latency_ms = round(35.0 + max(0.0, pct - 55.0) * 64.0, 1)
            if 75.0 <= pct < 85.0:
                runtime.log(f"WARN  Memory threshold crossed: {pct}% ({runtime.mem_mb:.0f}/512 MB)")
            elif pct >= 85.0:
                runtime.errors += 1
                runtime.log(f"CRITICAL GC pause at {pct}% heap — API latency {runtime.latency_ms:.0f}ms")
            if pct >= 95.5:
                runtime.crashed = True
                runtime.log("CRITICAL 503 Service Unavailable — Nuvé. worker crashed due to OOM")
        else:
            runtime.mem_mb = max(158.0, min(188.0, runtime.mem_mb + random.uniform(-1.2, 1.2)))
            runtime.cpu_pct = round(max(15.0, min(31.0, runtime.cpu_pct + random.uniform(-1.5, 1.5))), 1)
            runtime.latency_ms = round(random.uniform(19.0, 32.0), 1)
            runtime.net_mbps = round(random.uniform(1.2, 2.1), 2)


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(_background_tick())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(title="Nuvé. Luxury Fashion Store", version="2.4.0", lifespan=lifespan)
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
    if runtime.crashed or runtime.stuck_mode or runtime.mem_pct >= 95.0:
        return JSONResponse(
            status_code=503,
            content={"status": "down", "mem_pct": runtime.mem_pct, "error": "Service Unavailable / Stuck"},
        )
    if runtime.slow_mode:
        return {"status": "slow", "mem_pct": runtime.mem_pct, "latency_ms": runtime.latency_ms}
    return {"status": "ok", "mem_pct": runtime.mem_pct, "uptime_s": round(time.time() - runtime.started_at, 1)}


@app.get("/metrics")
def metrics() -> dict:
    return runtime.metrics()


@app.get("/logs")
def logs() -> dict:
    return {"lines": list(runtime.logs)}


@app.get("/api/products")
async def get_products(q: str = Query(default=""), category: str = Query(default="ALL")):
    runtime.requests += 1
    if runtime.crashed:
        runtime.errors += 1
        runtime.log("ERROR GET /api/products -> 503 Service Unavailable")
        return JSONResponse(
            status_code=503,
            content={"error": "503 Service Unavailable — Nuvé. storefront is temporarily offline", "served_in_ms": runtime.latency_ms},
        )
    if runtime.stuck_mode:
        runtime.errors += 1
        await asyncio.sleep(3.5)
        return JSONResponse(
            status_code=504,
            content={"error": "504 Request Timed Out — Nuvé. store server is stuck", "served_in_ms": runtime.latency_ms},
        )
    if runtime.slow_mode:
        await asyncio.sleep(2.2)
    elif runtime.leak_active and runtime.mem_pct > 70:
        await asyncio.sleep(min(2.0, (runtime.mem_pct - 65.0) / 18.0))

    items = PRODUCTS
    if category != "ALL":
        items = [p for p in items if p["category"].lower() == category.lower()]
    if q.strip():
        needle = q.strip().lower()
        items = [
            p
            for p in items
            if needle in p["title"].lower()
            or needle in p["brand"].lower()
            or needle in p["category"].lower()
        ]
    return {
        "ok": True,
        "served_in_ms": round(runtime.latency_ms, 1),
        "items": items,
    }


@app.post("/api/checkout")
def checkout(req: CheckoutRequest):
    runtime.requests += 1
    if runtime.crashed:
        runtime.errors += 1
        runtime.log("ERROR POST /api/checkout -> 503 Service Unavailable")
        raise HTTPException(status_code=503, detail="Checkout service unavailable (503)")

    by_id = {p["id"]: p for p in PRODUCTS}
    total = 0.0
    order_items = []
    for entry in req.items:
        prod = by_id.get(entry.productId)
        if not prod:
            raise HTTPException(status_code=404, detail=f"Product {entry.productId} not found")
        total += prod["price"] * entry.qty
        order_items.append({"id": prod["id"], "title": prod["title"], "qty": entry.qty, "price": prod["price"]})

    if req.promoCode.strip().upper() == "NUVE20":
        total = total * 0.8
    total = round(total, 2)
    order_id = f"NV-{uuid.uuid4().hex[:8].upper()}"
    created_at = datetime.now().strftime("%d %b %Y, %I:%M %p")
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT INTO orders (id, customer_name, address, payment_method, total_amount, items_json, status, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (order_id, req.customerName, req.address, req.paymentMethod, total, json.dumps(order_items), "Confirmed", created_at),
        )
        conn.commit()
    runtime.log(f"INFO  Order {order_id} placed by {req.customerName} (${total:,.2f})")
    return {"ok": True, "orderId": order_id, "totalAmount": total, "createdAt": created_at, "items": order_items}


@app.get("/api/orders")
def list_orders():
    if runtime.crashed:
        raise HTTPException(status_code=503, detail="Orders service unavailable (503)")
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute("SELECT * FROM orders ORDER BY rowid DESC LIMIT 20").fetchall()
    return {
        "orders": [
            {
                "orderId": r["id"],
                "customerName": r["customer_name"],
                "address": r["address"],
                "paymentMethod": r["payment_method"],
                "totalAmount": r["total_amount"],
                "items": json.loads(r["items_json"]),
                "status": r["status"],
                "createdAt": r["created_at"],
            }
            for r in rows
        ]
    }


@app.post("/admin/leak")
def admin_leak(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return runtime.start_leak()


@app.post("/admin/crash")
def admin_crash(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return runtime.crash_app()


@app.post("/admin/slow")
def admin_slow(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return runtime.start_slow()


@app.post("/admin/stuck")
def admin_stuck(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return runtime.start_stuck()


@app.post("/admin/reset")
def admin_reset(x_admin_token: str | None = Header(default=None)):
    _check_token(x_admin_token)
    return runtime.reset()


if DIST_DIR.exists():
    if (DIST_DIR / "assets").exists():
        app.mount("/assets", StaticFiles(directory=DIST_DIR / "assets"), name="assets")
    if (DIST_DIR / "images").exists():
        app.mount("/images", StaticFiles(directory=DIST_DIR / "images"), name="images")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if runtime.crashed:
            return JSONResponse(
                status_code=503,
                content={
                    "status": 503,
                    "error": "Service Temporarily Unavailable",
                    "message": "Nuvé. storefront server is experiencing a critical outage (503).",
                },
            )
        candidate = DIST_DIR / full_path
        if full_path and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(DIST_DIR / "index.html")
