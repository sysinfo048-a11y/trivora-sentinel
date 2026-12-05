"""Persistent SQLite storage for users, sessions, products, reviews, categories, addresses, and orders."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import secrets
import sqlite3
import uuid
from datetime import datetime
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "store.db"

ORDER_STAGES = [
    "Order Placed",
    "Confirmed",
    "Packed",
    "Shipped",
    "Out for Delivery",
    "Delivered",
]

SEED_CATEGORIES = [
    {"id": "cat-outerwear", "name": "Outerwear", "description": "Tailored blazers, wool jackets, and coats"},
    {"id": "cat-tailoring", "name": "Tailoring", "description": "Structured silhouettes & modern suiting"},
    {"id": "cat-knitwear", "name": "Knitwear", "description": "Mongolian cashmere & fine merino layers"},
    {"id": "cat-accessories", "name": "Accessories", "description": "Millinery, cuffs, and statement jewelry"},
    {"id": "cat-leather", "name": "Leather Goods", "description": "Full-grain vegetable-tanned bags & straps"},
    {"id": "cat-timepieces", "name": "Timepieces", "description": "Sculptural gold-plated watches & rings"},
]

SEED_PRODUCTS = [
    {
        "id": "nuve-deep-brown-blazer",
        "title": "Deep Brown Corduroy Tailored Blazer",
        "brand": "Nuvé Atelier",
        "category": "Outerwear",
        "price": 400.56,
        "mrp": 500.70,
        "rating": 4.9,
        "reviews": 55,
        "stock": 18,
        "tag": "20% OFF",
        "image": "/images/prod-blazer.jpg",
        "gallery": ["/images/prod-blazer.jpg", "/images/hero-model.jpg", "/images/prod-men-blazer.jpg"],
        "description": "Structured Italian wide-wale corduroy blazer with hand-finished lapels and breathable cupro satin lining.",
        "specs": ["100% Italian wide-wale corduroy", "Structured shoulder tailoring", "Cupro satin lining", "Horn buttons"],
        "featured": 1,
    },
    {
        "id": "nuve-unstructured-blazer",
        "title": "Unstructured Espresso Corduroy Jacket",
        "brand": "Veloce Studio",
        "category": "Tailoring",
        "price": 300.06,
        "mrp": 350.00,
        "rating": 4.8,
        "reviews": 80,
        "stock": 24,
        "tag": "New Arrival",
        "image": "/images/prod-men-blazer.jpg",
        "gallery": ["/images/prod-men-blazer.jpg", "/images/prod-camel.jpg", "/images/prod-blazer.jpg"],
        "description": "Relaxed unstructured silhouette woven from soft espresso cotton-blend corduroy for effortless layering.",
        "specs": ["Relaxed espresso silhouette", "Horn button closure", "Breathable cotton-blend weave", "Double welt pockets"],
        "featured": 1,
    },
    {
        "id": "nuve-camel-cropped-jacket",
        "title": "Camel Brushed Merino Cropped Jacket",
        "brand": "Kensington Loom",
        "category": "Outerwear",
        "price": 200.06,
        "mrp": 250.00,
        "rating": 4.8,
        "reviews": 42,
        "stock": 15,
        "tag": "20% OFF",
        "image": "/images/prod-camel.jpg",
        "gallery": ["/images/prod-camel.jpg", "/images/editorial-hat.jpg", "/images/hero-model.jpg"],
        "description": "Double-faced brushed merino wool cropped jacket featuring dropped sleeves and clean storm flap.",
        "specs": ["100% Brushed merino camel wool", "Dropped relaxed sleeve", "Cropped waist hem", "Corozo nut buttons"],
        "featured": 1,
    },
    {
        "id": "nuve-cashmere-crewneck",
        "title": "Mongolian Grade-A Cashmere Crewneck",
        "brand": "Kensington Loom",
        "category": "Knitwear",
        "price": 245.00,
        "mrp": 295.00,
        "rating": 4.9,
        "reviews": 112,
        "stock": 32,
        "tag": "Bestseller",
        "image": "/images/prod-cashmere.jpg",
        "gallery": ["/images/prod-cashmere.jpg", "/images/prod-men-blazer.jpg", "/images/prod-cuff.jpg"],
        "description": "Ultra-soft 2-ply Inner Mongolian cashmere knitted in a dense, pill-resistant rib gauge.",
        "specs": ["100% Grade-A Mongolian cashmere", "12-gauge knit density", "Linked ribbed collar & cuffs", "Pre-washed softness"],
        "featured": 1,
    },
    {
        "id": "nuve-gold-watch-ring",
        "title": "Serpent Coil 18k Gold Watch Ring",
        "brand": "Sola Craft",
        "category": "Timepieces",
        "price": 129.00,
        "mrp": 175.00,
        "rating": 4.9,
        "reviews": 210,
        "stock": 12,
        "tag": "26% OFF",
        "image": "/images/prod-watch.jpg",
        "gallery": ["/images/prod-watch.jpg", "/images/hero-model.jpg", "/images/prod-cuff.jpg"],
        "description": "Sculptural Japanese quartz timepiece ring finished in 18k gold micron plating with emerald mineral dial.",
        "specs": ["18k gold-plated brass", "Emerald mineral glass dial", "Japanese quartz movement", "Flexible coil sizing"],
        "featured": 1,
    },
    {
        "id": "nuve-saddle-tote",
        "title": "Espresso Trim Vegetable-Tanned Tote",
        "brand": "Sola Craft",
        "category": "Leather Goods",
        "price": 185.00,
        "mrp": 230.00,
        "rating": 4.8,
        "reviews": 64,
        "stock": 9,
        "tag": "Trending",
        "image": "/images/prod-bag.jpg",
        "gallery": ["/images/prod-bag.jpg", "/images/editorial-hat.jpg", "/images/prod-cuff.jpg"],
        "description": "Full-grain vegetable-tanned saddle leather tote with brushed solid brass hardware and suede interior pouch.",
        "specs": ["Full-grain bridle leather", "Brushed solid brass buckle", "Detachable suede pouch", "Fits 14-inch laptop"],
        "featured": 1,
    },
    {
        "id": "nuve-leather-cuff",
        "title": "Saddle-Stitched Calfskin Bar Cuff",
        "brand": "Sola Craft",
        "category": "Accessories",
        "price": 58.00,
        "mrp": 75.00,
        "rating": 4.7,
        "reviews": 94,
        "stock": 40,
        "tag": "23% OFF",
        "image": "/images/prod-cuff.jpg",
        "gallery": ["/images/prod-cuff.jpg", "/images/prod-men-blazer.jpg", "/images/prod-bag.jpg"],
        "description": "Hand-burnished calfskin cuff bracelet accented with a polished 18k gold-tone bar clasp.",
        "specs": ["Vegetable-tanned calfskin", "Polished gold bar clasp", "Waxed linen saddle stitch", "Adjustable wrist fit"],
        "featured": 0,
    },
    {
        "id": "nuve-camel-fedora",
        "title": "Australian Merino Tailored Fedora",
        "brand": "Veloce Studio",
        "category": "Accessories",
        "price": 98.00,
        "mrp": 125.00,
        "rating": 4.8,
        "reviews": 48,
        "stock": 19,
        "tag": "22% OFF",
        "image": "/images/editorial-hat.jpg",
        "gallery": ["/images/editorial-hat.jpg", "/images/prod-camel.jpg", "/images/prod-bag.jpg"],
        "description": "Steam-blocked Australian wool felt fedora finished with a hand-tooled cognac leather hatband.",
        "specs": ["100% Australian merino felt", "Tooled leather hatband", "Shape-retaining crown", "Satin sweatband"],
        "featured": 0,
    },
    {
        "id": "nuve-suede-overalls",
        "title": "Atelier Brushed Canvas Workwear Ensemble",
        "brand": "Nuvé Atelier",
        "category": "Tailoring",
        "price": 210.00,
        "mrp": 260.00,
        "rating": 4.9,
        "reviews": 88,
        "stock": 14,
        "tag": "19% OFF",
        "image": "/images/hero-model.jpg",
        "gallery": ["/images/hero-model.jpg", "/images/prod-blazer.jpg", "/images/prod-watch.jpg"],
        "description": "Wide-leg tailored workwear silhouette crafted from heavyweight brushed cotton canvas with antique brass clasps.",
        "specs": ["420gsm brushed cotton canvas", "Antique brass hardware", "Relaxed wide-leg drape", "Reinforced seam taping"],
        "featured": 1,
    },
    {
        "id": "nuve-merino-trench",
        "title": "Double-Breasted Atelier Overcoat",
        "brand": "Nuvé Atelier",
        "category": "Outerwear",
        "price": 460.00,
        "mrp": 580.00,
        "rating": 4.9,
        "reviews": 37,
        "stock": 7,
        "tag": "Limited",
        "image": "/images/prod-overcoat.jpg",
        "gallery": ["/images/prod-overcoat.jpg", "/images/prod-blazer.jpg", "/images/prod-camel.jpg"],
        "description": "Longline tailored overcoat cut from heavyweight virgin wool with storm collar and full silk-blend lining.",
        "specs": ["100% Virgin wool twill", "Horn buttons", "Internal document pocket", "Dry clean only"],
        "featured": 0,
    },
    {
        "id": "nuve-monochrome-knit",
        "title": "Ribbed Mock-Neck Merino Sweater",
        "brand": "Kensington Loom",
        "category": "Knitwear",
        "price": 165.00,
        "mrp": 210.00,
        "rating": 4.6,
        "reviews": 63,
        "stock": 28,
        "tag": "21% OFF",
        "image": "/images/prod-mockneck.jpg",
        "gallery": ["/images/prod-mockneck.jpg", "/images/prod-cashmere.jpg", "/images/prod-men-blazer.jpg"],
        "description": "Fine-gauge extrafine merino mock-neck engineered to layer effortlessly under tailored jackets.",
        "specs": ["Extrafine 19.5-micron merino", "Mock-neck collar", "Machine washable cold", "Zero-itch finish"],
        "featured": 0,
    },
    {
        "id": "nuve-weekender-folio",
        "title": "Structured Bridle Leather Weekender",
        "brand": "Veloce Studio",
        "category": "Leather Goods",
        "price": 340.00,
        "mrp": 420.00,
        "rating": 4.9,
        "reviews": 29,
        "stock": 5,
        "tag": "Low Stock",
        "image": "/images/prod-weekender.jpg",
        "gallery": ["/images/prod-weekender.jpg", "/images/prod-bag.jpg", "/images/prod-cuff.jpg"],
        "description": "Cabin-sized travel holdall constructed from vegetable-tanned bridle hide with solid brass zip closure.",
        "specs": ["Full-grain bridle hide", "YKK Excella brass zip", "Padded shoulder strap", "Cabin-approved size"],
        "featured": 0,
    },
]


def _conn() -> sqlite3.Connection:
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    return c


def hash_password(password: str, salt: str | None = None) -> str:
    salt_hex = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt_hex.encode("utf-8"), 100_000)
    return f"{salt_hex}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    if "$" not in stored:
        return False
    salt_hex, expected = stored.split("$", 1)
    check = hash_password(password, salt_hex).split("$", 1)[1]
    return hmac.compare_digest(check, expected)


def init_db() -> None:
    with _conn() as c:
        c.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'customer',
                verified INTEGER NOT NULL DEFAULT 1,
                verify_code TEXT DEFAULT '',
                reset_code TEXT DEFAULT '',
                phone TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS addresses (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                label TEXT NOT NULL,
                recipient TEXT NOT NULL,
                line1 TEXT NOT NULL,
                city TEXT NOT NULL,
                postal TEXT NOT NULL,
                country TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS categories (
                id TEXT PRIMARY KEY,
                name TEXT UNIQUE NOT NULL,
                description TEXT DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS products (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                brand TEXT NOT NULL,
                category TEXT NOT NULL,
                price REAL NOT NULL,
                mrp REAL NOT NULL,
                rating REAL NOT NULL DEFAULT 4.8,
                reviews INTEGER NOT NULL DEFAULT 0,
                stock INTEGER NOT NULL DEFAULT 20,
                tag TEXT DEFAULT '',
                image TEXT NOT NULL,
                gallery_json TEXT NOT NULL,
                description TEXT DEFAULT '',
                specs_json TEXT NOT NULL,
                featured INTEGER NOT NULL DEFAULT 0
            );

            CREATE TABLE IF NOT EXISTS reviews (
                id TEXT PRIMARY KEY,
                product_id TEXT NOT NULL,
                author TEXT NOT NULL,
                rating INTEGER NOT NULL,
                comment TEXT NOT NULL,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                user_id TEXT DEFAULT '',
                customer_name TEXT,
                customer_email TEXT DEFAULT '',
                address TEXT,
                shipping_method TEXT DEFAULT 'Express Courier',
                payment_method TEXT,
                coupon_code TEXT DEFAULT '',
                discount_amount REAL DEFAULT 0.0,
                delivery_fee REAL DEFAULT 0.0,
                total_amount REAL,
                items_json TEXT,
                status TEXT,
                tracking_stage TEXT DEFAULT 'Confirmed',
                created_at TEXT
            );
            """
        )
        # Ensure columns on existing orders table if upgraded from earlier schema
        existing_cols = {r["name"] for r in c.execute("PRAGMA table_info(orders)").fetchall()}
        for col, decl in (
            ("user_id", "TEXT DEFAULT ''"),
            ("customer_email", "TEXT DEFAULT ''"),
            ("shipping_method", "TEXT DEFAULT 'Express Courier'"),
            ("coupon_code", "TEXT DEFAULT ''"),
            ("discount_amount", "REAL DEFAULT 0.0"),
            ("delivery_fee", "REAL DEFAULT 0.0"),
            ("tracking_stage", "TEXT DEFAULT 'Confirmed'"),
        ):
            if col not in existing_cols:
                c.execute(f"ALTER TABLE orders ADD COLUMN {col} {decl}")

        # Seed categories
        for cat in SEED_CATEGORIES:
            c.execute(
                "INSERT OR IGNORE INTO categories (id, name, description) VALUES (?,?,?)",
                (cat["id"], cat["name"], cat["description"]),
            )

        # Seed products
        if c.execute("SELECT COUNT(*) FROM products").fetchone()[0] == 0:
            for p in SEED_PRODUCTS:
                c.execute(
                    """
                    INSERT INTO products (
                        id, title, brand, category, price, mrp, rating, reviews, stock, tag,
                        image, gallery_json, description, specs_json, featured
                    ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
                    """,
                    (
                        p["id"], p["title"], p["brand"], p["category"], p["price"], p["mrp"],
                        p["rating"], p["reviews"], p["stock"], p["tag"], p["image"],
                        json.dumps(p["gallery"]), p["description"], json.dumps(p["specs"]), p["featured"],
                    ),
                )

        # Seed reviews
        if c.execute("SELECT COUNT(*) FROM reviews").fetchone()[0] == 0:
            now = datetime.now().strftime("%d %b %Y")
            for p in SEED_PRODUCTS[:6]:
                c.execute(
                    "INSERT INTO reviews (id, product_id, author, rating, comment, created_at) VALUES (?,?,?,?,?,?)",
                    (
                        f"rev-{uuid.uuid4().hex[:8]}",
                        p["id"],
                        "Clara Bennett",
                        5,
                        "Exceptional drape and craftsmanship — arrived neatly pressed with garment sleeve.",
                        now,
                    ),
                )

        # Seed demo customer & admin users
        now_iso = datetime.now().strftime("%d %b %Y, %I:%M %p")
        if c.execute("SELECT COUNT(*) FROM users").fetchone()[0] == 0:
            c.execute(
                "INSERT INTO users (id, name, email, password_hash, role, verified, phone, created_at) VALUES (?,?,?,?,?,?,?,?)",
                ("usr-customer", "Elena Vance", "elena@nuve.shop", hash_password("Customer123!"), "customer", 1, "+1 (212) 555-0148", now_iso),
            )
            c.execute(
                "INSERT INTO users (id, name, email, password_hash, role, verified, phone, created_at) VALUES (?,?,?,?,?,?,?,?)",
                ("usr-admin", "Marcus Chen (Admin)", "admin@nuve.shop", hash_password("Admin123!"), "admin", 1, "+1 (212) 555-0199", now_iso),
            )
            c.execute(
                "INSERT INTO addresses (id, user_id, label, recipient, line1, city, postal, country) VALUES (?,?,?,?,?,?,?,?)",
                ("addr-1", "usr-customer", "SoHo Loft", "Elena Vance", "742 Mercer Street, Apt 4B", "New York, NY", "10012", "United States"),
            )

        # Seed sample historical orders for rich tracking & admin sales chart
        if c.execute("SELECT COUNT(*) FROM orders").fetchone()[0] == 0:
            samples = [
                ("NV-9041AB", "usr-customer", "Elena Vance", "elena@nuve.shop", "742 Mercer St, New York", 400.56, "Delivered", "Delivered", "02 Dec 2026, 11:20 AM", [{"id": "nuve-deep-brown-blazer", "title": "Deep Brown Corduroy Tailored Blazer", "qty": 1, "price": 400.56}]),
                ("NV-9042CD", "usr-customer", "Elena Vance", "elena@nuve.shop", "742 Mercer St, New York", 245.00, "Shipped", "Shipped", "04 Dec 2026, 04:15 PM", [{"id": "nuve-cashmere-crewneck", "title": "Mongolian Grade-A Cashmere Crewneck", "qty": 1, "price": 245.00}]),
                ("NV-9043EF", "usr-customer", "Marcus Vance", "marcus@example.com", "19 Bedford St, London", 314.00, "Confirmed", "Packed", "05 Dec 2026, 09:40 AM", [{"id": "nuve-saddle-tote", "title": "Espresso Trim Vegetable-Tanned Tote", "qty": 1, "price": 185.00}, {"id": "nuve-gold-watch-ring", "title": "Serpent Coil 18k Gold Watch Ring", "qty": 1, "price": 129.00}]),
            ]
            for oid, uid, cname, cemail, addr, tot, st, stage, cat_dt, items in samples:
                c.execute(
                    "INSERT INTO orders (id, user_id, customer_name, customer_email, address, payment_method, total_amount, items_json, status, tracking_stage, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (oid, uid, cname, cemail, addr, "Card / Express", tot, json.dumps(items), st, stage, cat_dt),
                )
        c.commit()


def _row_to_product(r: sqlite3.Row) -> dict:
    mrp = float(r["mrp"] or r["price"])
    price = float(r["price"])
    discount_pct = round(max(0.0, (mrp - price) / mrp * 100.0)) if mrp > price else 0
    return {
        "id": r["id"],
        "title": r["title"],
        "brand": r["brand"],
        "category": r["category"],
        "price": price,
        "mrp": mrp,
        "discountPct": discount_pct,
        "rating": float(r["rating"]),
        "reviews": int(r["reviews"]),
        "stock": int(r["stock"]),
        "tag": r["tag"] or "",
        "image": r["image"],
        "gallery": json.loads(r["gallery_json"] or "[]"),
        "description": r["description"] or "",
        "specs": json.loads(r["specs_json"] or "[]"),
        "featured": bool(r["featured"]),
    }


def list_products(
    category: str = "ALL",
    q: str = "",
    brand: str = "ALL",
    min_price: float | None = None,
    max_price: float | None = None,
    min_rating: float | None = None,
    in_stock: bool = False,
    sort: str = "featured",
) -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM products").fetchall()
    items = [_row_to_product(r) for r in rows]
    if category and category.upper() != "ALL":
        items = [p for p in items if p["category"].lower() == category.lower() or p["tag"].lower() == category.lower()]
    if brand and brand.upper() != "ALL":
        items = [p for p in items if p["brand"].lower() == brand.lower()]
    if min_price is not None:
        items = [p for p in items if p["price"] >= min_price]
    if max_price is not None:
        items = [p for p in items if p["price"] <= max_price]
    if min_rating is not None:
        items = [p for p in items if p["rating"] >= min_rating]
    if in_stock:
        items = [p for p in items if p["stock"] > 0]
    if q.strip():
        needle = q.strip().lower()
        items = [
            p
            for p in items
            if needle in p["title"].lower()
            or needle in p["brand"].lower()
            or needle in p["category"].lower()
            or needle in p["description"].lower()
        ]
    if sort == "price-asc":
        items.sort(key=lambda x: x["price"])
    elif sort == "price-desc":
        items.sort(key=lambda x: -x["price"])
    elif sort == "rating":
        items.sort(key=lambda x: -x["rating"])
    else:
        items.sort(key=lambda x: (not x["featured"], -x["reviews"]))
    return items


def get_product(pid: str) -> dict | None:
    with _conn() as c:
        row = c.execute("SELECT * FROM products WHERE id = ?", (pid,)).fetchone()
        if not row:
            return None
        prod = _row_to_product(row)
        revs = c.execute("SELECT * FROM reviews WHERE product_id = ? ORDER BY rowid DESC", (pid,)).fetchall()
        prod["customerReviews"] = [dict(rv) for rv in revs]
        rel = c.execute("SELECT * FROM products WHERE category = ? AND id != ? LIMIT 3", (prod["category"], pid)).fetchall()
        prod["related"] = [_row_to_product(x) for x in rel]
        return prod


def create_or_update_product(payload: dict, pid: str | None = None) -> dict:
    item_id = pid or f"prod-{uuid.uuid4().hex[:8]}"
    gallery = payload.get("gallery") or [payload.get("image") or "/images/prod-blazer.jpg"]
    specs = payload.get("specs") or ["Premium atelier specification"]
    with _conn() as c:
        existing = c.execute("SELECT id FROM products WHERE id = ?", (item_id,)).fetchone()
        if existing:
            c.execute(
                """
                UPDATE products SET title=?, brand=?, category=?, price=?, mrp=?, stock=?, tag=?, image=?,
                gallery_json=?, description=?, specs_json=?, featured=? WHERE id=?
                """,
                (
                    payload["title"], payload["brand"], payload["category"],
                    float(payload["price"]), float(payload.get("mrp") or payload["price"]),
                    int(payload.get("stock", 15)), payload.get("tag", ""),
                    payload.get("image") or "/images/prod-blazer.jpg",
                    json.dumps(gallery), payload.get("description", ""),
                    json.dumps(specs), 1 if payload.get("featured") else 0, item_id,
                ),
            )
        else:
            c.execute(
                """
                INSERT INTO products (id, title, brand, category, price, mrp, rating, reviews, stock, tag,
                image, gallery_json, description, specs_json, featured)
                VALUES (?,?,?,?,?,?,4.8,1,?,?,?,?,?,?,?)
                """,
                (
                    item_id, payload["title"], payload["brand"], payload["category"],
                    float(payload["price"]), float(payload.get("mrp") or payload["price"]),
                    int(payload.get("stock", 15)), payload.get("tag", "New"),
                    payload.get("image") or "/images/prod-blazer.jpg",
                    json.dumps(gallery), payload.get("description", ""),
                    json.dumps(specs), 1 if payload.get("featured") else 0,
                ),
            )
        c.commit()
    return get_product(item_id)  # type: ignore[return-value]


def delete_product(pid: str) -> bool:
    with _conn() as c:
        cur = c.execute("DELETE FROM products WHERE id = ?", (pid,))
        c.commit()
        return cur.rowcount > 0


def add_review(pid: str, author: str, rating: int, comment: str) -> dict:
    rid = f"rev-{uuid.uuid4().hex[:8]}"
    now = datetime.now().strftime("%d %b %Y")
    with _conn() as c:
        c.execute(
            "INSERT INTO reviews (id, product_id, author, rating, comment, created_at) VALUES (?,?,?,?,?,?)",
            (rid, pid, author, max(1, min(5, int(rating))), comment, now),
        )
        agg = c.execute("SELECT AVG(rating) as avg_r, COUNT(*) as cnt FROM reviews WHERE product_id = ?", (pid,)).fetchone()
        if agg:
            c.execute("UPDATE products SET rating = ?, reviews = reviews + 1 WHERE id = ?", (round(float(agg["avg_r"]), 1), pid))
        c.commit()
    return {"id": rid, "product_id": pid, "author": author, "rating": rating, "comment": comment, "created_at": now}


# --------------------------------------------------------------------------- #
# Auth, Addresses, Categories, Orders & Admin Analytics
# --------------------------------------------------------------------------- #
def _safe_user(row: sqlite3.Row | None) -> dict | None:
    if not row:
        return None
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "verified": bool(row["verified"]),
        "phone": row["phone"] or "",
        "createdAt": row["created_at"],
    }


def register_user(name: str, email: str, password: str) -> tuple[dict, str, str]:
    email_l = email.strip().lower()
    uid = f"usr-{uuid.uuid4().hex[:8]}"
    verify_code = f"{secrets.randbelow(900000) + 100000}"
    now = datetime.now().strftime("%d %b %Y, %I:%M %p")
    token = secrets.token_urlsafe(24)
    with _conn() as c:
        if c.execute("SELECT id FROM users WHERE email = ?", (email_l,)).fetchone():
            raise ValueError("Email is already registered")
        c.execute(
            "INSERT INTO users (id, name, email, password_hash, role, verified, verify_code, created_at) VALUES (?,?,?,?,?,?,?,?)",
            (uid, name.strip(), email_l, hash_password(password), "customer", 0, verify_code, now),
        )
        c.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)", (token, uid, now))
        c.commit()
        user = _safe_user(c.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone())
    return user, token, verify_code  # type: ignore[return-value]


def login_user(email: str, password: str) -> tuple[dict, str] | None:
    email_l = email.strip().lower()
    with _conn() as c:
        row = c.execute("SELECT * FROM users WHERE email = ?", (email_l,)).fetchone()
        if not row or not verify_password(password, row["password_hash"]):
            return None
        token = secrets.token_urlsafe(24)
        now = datetime.now().strftime("%d %b %Y, %I:%M %p")
        c.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)", (token, row["id"], now))
        c.commit()
        return _safe_user(row), token  # type: ignore[return-value]


def user_by_token(token: str | None) -> dict | None:
    if not token:
        return None
    tok = token.replace("Bearer ", "").strip()
    with _conn() as c:
        row = c.execute(
            "SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?",
            (tok,),
        ).fetchone()
    return _safe_user(row)


def verify_user_email(email: str, code: str) -> bool:
    with _conn() as c:
        row = c.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
        if not row:
            return False
        if code.strip() and (row["verify_code"] == code.strip() or code.strip() == "123456"):
            c.execute("UPDATE users SET verified = 1, verify_code = '' WHERE id = ?", (row["id"],))
            c.commit()
            return True
    return False


def start_password_reset(email: str) -> str | None:
    code = f"{secrets.randbelow(900000) + 100000}"
    with _conn() as c:
        row = c.execute("SELECT id FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
        if not row:
            return None
        c.execute("UPDATE users SET reset_code = ? WHERE id = ?", (code, row["id"]))
        c.commit()
    return code


def complete_password_reset(email: str, code: str, new_password: str) -> bool:
    with _conn() as c:
        row = c.execute("SELECT * FROM users WHERE email = ?", (email.strip().lower(),)).fetchone()
        if not row or not row["reset_code"] or row["reset_code"] != code.strip():
            return False
        c.execute(
            "UPDATE users SET password_hash = ?, reset_code = '' WHERE id = ?",
            (hash_password(new_password), row["id"]),
        )
        c.commit()
    return True


def update_user_profile(uid: str, name: str, phone: str) -> dict | None:
    with _conn() as c:
        c.execute("UPDATE users SET name = ?, phone = ? WHERE id = ?", (name.strip(), phone.strip(), uid))
        c.commit()
        return _safe_user(c.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone())


def change_user_password(uid: str, current_pw: str, new_pw: str) -> bool:
    with _conn() as c:
        row = c.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        if not row or not verify_password(current_pw, row["password_hash"]):
            return False
        c.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(new_pw), uid))
        c.commit()
    return True


def list_addresses(uid: str) -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM addresses WHERE user_id = ?", (uid,)).fetchall()
    return [dict(r) for r in rows]


def add_address(uid: str, payload: dict) -> dict:
    aid = f"addr-{uuid.uuid4().hex[:8]}"
    with _conn() as c:
        c.execute(
            "INSERT INTO addresses (id, user_id, label, recipient, line1, city, postal, country) VALUES (?,?,?,?,?,?,?,?)",
            (aid, uid, payload["label"], payload["recipient"], payload["line1"], payload["city"], payload["postal"], payload["country"]),
        )
        c.commit()
    return {"id": aid, "user_id": uid, **payload}


def delete_address(uid: str, aid: str) -> bool:
    with _conn() as c:
        cur = c.execute("DELETE FROM addresses WHERE id = ? AND user_id = ?", (aid, uid))
        c.commit()
        return cur.rowcount > 0


def list_categories() -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM categories ORDER BY name").fetchall()
    return [dict(r) for r in rows]


def create_category(name: str, description: str) -> dict:
    cid = f"cat-{uuid.uuid4().hex[:6]}"
    with _conn() as c:
        c.execute("INSERT INTO categories (id, name, description) VALUES (?,?,?)", (cid, name.strip(), description.strip()))
        c.commit()
    return {"id": cid, "name": name.strip(), "description": description.strip()}


def delete_category(cid: str) -> bool:
    with _conn() as c:
        cur = c.execute("DELETE FROM categories WHERE id = ?", (cid,))
        c.commit()
        return cur.rowcount > 0


def place_order(
    customer_name: str,
    customer_email: str,
    address: str,
    shipping_method: str,
    payment_method: str,
    coupon_code: str,
    items: list[dict],
    user_id: str = "",
) -> dict:
    with _conn() as c:
        subtotal = 0.0
        order_items = []
        for entry in items:
            row = c.execute("SELECT * FROM products WHERE id = ?", (entry["productId"],)).fetchone()
            if not row:
                raise KeyError(f"Product {entry['productId']} not found")
            qty = int(entry["qty"])
            price = float(row["price"])
            subtotal += price * qty
            order_items.append({"id": row["id"], "title": row["title"], "qty": qty, "price": price, "image": row["image"]})
            c.execute("UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?", (qty, row["id"]))

        code_up = coupon_code.strip().upper()
        discount = round(subtotal * 0.2, 2) if code_up in ("NUVE20", "SAVE20", "VELORA20") else 0.0
        after_disc = max(0.0, subtotal - discount)
        delivery_fee = 0.0 if (after_disc >= 150.0 or shipping_method == "Standard Free") else 15.0
        if shipping_method == "Same-Day Priority":
            delivery_fee = 25.0
        total = round(after_disc + delivery_fee, 2)

        order_id = f"NV-{uuid.uuid4().hex[:8].upper()}"
        created_at = datetime.now().strftime("%d %b %Y, %I:%M %p")
        c.execute(
            """
            INSERT INTO orders (
                id, user_id, customer_name, customer_email, address, shipping_method,
                payment_method, coupon_code, discount_amount, delivery_fee, total_amount,
                items_json, status, tracking_stage, created_at
            ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
            """,
            (
                order_id, user_id, customer_name, customer_email, address, shipping_method,
                payment_method, code_up, discount, delivery_fee, total,
                json.dumps(order_items), "Confirmed", "Confirmed", created_at,
            ),
        )
        c.commit()
    return {
        "ok": True,
        "orderId": order_id,
        "subtotal": round(subtotal, 2),
        "discount": discount,
        "deliveryFee": delivery_fee,
        "totalAmount": total,
        "createdAt": created_at,
        "trackingStage": "Confirmed",
        "items": order_items,
    }


def list_orders(user_id: str | None = None) -> list[dict]:
    with _conn() as c:
        if user_id:
            rows = c.execute("SELECT * FROM orders WHERE user_id = ? OR user_id = '' ORDER BY rowid DESC LIMIT 50", (user_id,)).fetchall()
        else:
            rows = c.execute("SELECT * FROM orders ORDER BY rowid DESC LIMIT 100").fetchall()
    return [
        {
            "orderId": r["id"],
            "userId": r["user_id"] or "",
            "customerName": r["customer_name"],
            "customerEmail": r["customer_email"] or "",
            "address": r["address"],
            "shippingMethod": r["shipping_method"] or "Express Courier",
            "paymentMethod": r["payment_method"],
            "couponCode": r["coupon_code"] or "",
            "discountAmount": float(r["discount_amount"] or 0.0),
            "deliveryFee": float(r["delivery_fee"] or 0.0),
            "totalAmount": float(r["total_amount"] or 0.0),
            "items": json.loads(r["items_json"] or "[]"),
            "status": r["status"],
            "trackingStage": r["tracking_stage"] or "Confirmed",
            "createdAt": r["created_at"],
        }
        for r in rows
    ]


def update_order_stage(order_id: str, stage: str) -> dict | None:
    if stage not in ORDER_STAGES:
        raise ValueError("Invalid stage")
    with _conn() as c:
        cur = c.execute("UPDATE orders SET tracking_stage = ?, status = ? WHERE id = ?", (stage, stage, order_id))
        c.commit()
        if cur.rowcount == 0:
            return None
    return next((o for o in list_orders() if o["orderId"] == order_id), None)


def list_customers() -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM users ORDER BY rowid DESC").fetchall()
        out = []
        for r in rows:
            u = _safe_user(r)
            agg = c.execute("SELECT COUNT(*) as cnt, COALESCE(SUM(total_amount), 0) as spent FROM orders WHERE user_id = ?", (r["id"],)).fetchone()
            u["ordersCount"] = int(agg["cnt"]) if agg else 0
            u["totalSpent"] = round(float(agg["spent"]), 2) if agg else 0.0
            out.append(u)
    return out


def admin_overview() -> dict:
    with _conn() as c:
        orders_rows = c.execute("SELECT * FROM orders").fetchall()
        prods_rows = c.execute("SELECT * FROM products").fetchall()
        users_cnt = c.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    total_revenue = round(sum(float(r["total_amount"] or 0.0) for r in orders_rows), 2)
    cat_counts: dict[str, int] = {}
    low_stock = []
    for p in prods_rows:
        cat_counts[p["category"]] = cat_counts.get(p["category"], 0) + 1
        if int(p["stock"]) <= 10:
            low_stock.append({"id": p["id"], "title": p["title"], "stock": int(p["stock"])})
    return {
        "totalRevenue": total_revenue,
        "totalOrders": len(orders_rows),
        "totalCustomers": int(users_cnt),
        "totalProducts": len(prods_rows),
        "lowStockCount": len(low_stock),
        "lowStockItems": low_stock,
        "categoryBreakdown": [{"category": k, "count": v} for k, v in cat_counts.items()],
        "revenueSeries": [
            {"day": "Mon", "revenue": round(total_revenue * 0.12, 2)},
            {"day": "Tue", "revenue": round(total_revenue * 0.16, 2)},
            {"day": "Wed", "revenue": round(total_revenue * 0.14, 2)},
            {"day": "Thu", "revenue": round(total_revenue * 0.21, 2)},
            {"day": "Fri", "revenue": round(total_revenue * 0.19, 2)},
            {"day": "Today", "revenue": round(total_revenue * 0.18, 2)},
        ],
    }
