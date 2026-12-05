"""SQLite storage. Thin, explicit, no ORM magic."""
import json
import sqlite3
import time
import uuid
from typing import Any

from config import settings

ACTIVE_STATUSES = ("arming", "detected", "diagnosed", "approved", "executing", "recovering")


def _conn() -> sqlite3.Connection:
    c = sqlite3.connect(settings.db_path, timeout=10)
    c.row_factory = sqlite3.Row
    return c


def init() -> None:
    with _conn() as c:
        c.executescript(
            """
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS samples(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ts REAL NOT NULL,
                mem_pct REAL, mem_mb REAL, cpu_pct REAL, latency_ms REAL,
                requests INTEGER, errors INTEGER, leak_active INTEGER,
                disk_pct REAL, net_mbps REAL, uptime_s REAL
            );
            CREATE TABLE IF NOT EXISTS incidents(
                id TEXT PRIMARY KEY,
                service TEXT NOT NULL,
                type TEXT NOT NULL,
                severity TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at REAL NOT NULL,
                updated_at REAL NOT NULL,
                detected_at REAL,
                resolved_at REAL,
                evidence TEXT,
                root_cause TEXT,
                confidence REAL,
                recommendation TEXT,
                action_log TEXT NOT NULL DEFAULT '[]',
                verification TEXT,
                tokens_in INTEGER DEFAULT 0,
                tokens_out INTEGER DEFAULT 0,
                cost_usd REAL DEFAULT 0.0,
                correlation_key TEXT
            );
            CREATE TABLE IF NOT EXISTS evidence(
                id TEXT PRIMARY KEY,
                incident_id TEXT NOT NULL,
                kind TEXT NOT NULL,
                source TEXT NOT NULL,
                query TEXT NOT NULL,
                result TEXT NOT NULL,
                created_at REAL NOT NULL
            );
            CREATE TABLE IF NOT EXISTS audit_events(
                id TEXT PRIMARY KEY,
                ts REAL NOT NULL,
                actor TEXT NOT NULL,
                ip TEXT,
                action TEXT NOT NULL,
                target TEXT NOT NULL,
                params TEXT,
                decision TEXT NOT NULL,
                reason TEXT,
                before_state TEXT,
                after_state TEXT
            );
            CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT);
            """
        )
        have_samples = {row[1] for row in c.execute("PRAGMA table_info(samples)").fetchall()}
        for col, decl in (("disk_pct", "REAL"), ("net_mbps", "REAL"), ("uptime_s", "REAL")):
            if col not in have_samples:
                c.execute(f"ALTER TABLE samples ADD COLUMN {col} {decl}")

        have_inc = {row[1] for row in c.execute("PRAGMA table_info(incidents)").fetchall()}
        for col, decl in (
            ("detected_at", "REAL"),
            ("resolved_at", "REAL"),
            ("tokens_in", "INTEGER DEFAULT 0"),
            ("tokens_out", "INTEGER DEFAULT 0"),
            ("cost_usd", "REAL DEFAULT 0.0"),
            ("correlation_key", "TEXT"),
        ):
            if col not in have_inc:
                c.execute(f"ALTER TABLE incidents ADD COLUMN {col} {decl}")


def add_sample(m: dict[str, Any]) -> None:
    with _conn() as c:
        c.execute(
            "INSERT INTO samples(ts, mem_pct, mem_mb, cpu_pct, latency_ms, requests, errors, leak_active, "
            "disk_pct, net_mbps, uptime_s) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (
                time.time(),
                m.get("mem_pct"),
                m.get("mem_mb"),
                m.get("cpu_pct"),
                m.get("latency_ms"),
                m.get("requests"),
                m.get("errors"),
                1 if m.get("leak_active") else 0,
                m.get("disk_pct"),
                m.get("net_mbps"),
                m.get("uptime_s"),
            ),
        )


def recent_samples(limit: int = 30) -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM samples ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
    return [dict(r) for r in reversed(rows)]


def samples_since(cutoff_ts: float, limit: int = 1000) -> list[dict]:
    with _conn() as c:
        rows = c.execute(
            "SELECT * FROM samples WHERE ts >= ? ORDER BY id DESC LIMIT ?",
            (cutoff_ts, limit),
        ).fetchall()
    return [dict(r) for r in reversed(rows)]


def latest_sample() -> dict | None:
    with _conn() as c:
        row = c.execute("SELECT * FROM samples ORDER BY id DESC LIMIT 1").fetchone()
    return dict(row) if row else None


def active_incident() -> dict | None:
    q = f"SELECT * FROM incidents WHERE status IN ({','.join('?' * len(ACTIVE_STATUSES))}) ORDER BY created_at DESC LIMIT 1"
    with _conn() as c:
        row = c.execute(q, ACTIVE_STATUSES).fetchone()
    return _row_to_incident(row) if row else None


def active_incidents() -> list[dict]:
    q = f"SELECT * FROM incidents WHERE status IN ({','.join('?' * len(ACTIVE_STATUSES))}) ORDER BY created_at DESC"
    with _conn() as c:
        rows = c.execute(q, ACTIVE_STATUSES).fetchall()
    return [_row_to_incident(r) for r in rows]


def create_incident(service: str, anomaly: dict, status: str = "detected", correlation_key: str | None = None) -> dict:
    iid = uuid.uuid4().hex[:12]
    now = time.time()
    detected_at = now if status == "detected" else None
    with _conn() as c:
        c.execute(
            "INSERT INTO incidents(id, service, type, severity, status, created_at, updated_at, detected_at, evidence, correlation_key) "
            "VALUES (?,?,?,?,?,?,?,?,?,?)",
            (
                iid,
                service,
                anomaly["type"],
                anomaly["severity"],
                status,
                now,
                now,
                detected_at,
                json.dumps(anomaly["evidence"]),
                correlation_key,
            ),
        )
    return get_incident(iid)  # type: ignore[return-value]


def get_incident(iid: str) -> dict | None:
    with _conn() as c:
        row = c.execute("SELECT * FROM incidents WHERE id=?", (iid,)).fetchone()
    return _row_to_incident(row) if row else None


def list_incidents(limit: int = 50) -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM incidents ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
    return [_row_to_incident(r) for r in rows]


def update_incident(iid: str, **fields: Any) -> None:
    allowed = {
        "status",
        "evidence",
        "root_cause",
        "confidence",
        "recommendation",
        "verification",
        "severity",
        "detected_at",
        "resolved_at",
        "tokens_in",
        "tokens_out",
        "cost_usd",
        "correlation_key",
    }
    sets, vals = [], []
    now = time.time()
    for k, v in fields.items():
        if k not in allowed:
            continue
        sets.append(f"{k}=?")
        vals.append(json.dumps(v) if isinstance(v, (dict, list)) else v)
    if fields.get("status") == "detected" and "detected_at" not in fields:
        sets.append("detected_at=COALESCE(detected_at, ?)")
        vals.append(now)
    if fields.get("status") == "recovered" and "resolved_at" not in fields:
        sets.append("resolved_at=?")
        vals.append(now)
    sets.append("updated_at=?")
    vals.append(now)
    vals.append(iid)
    with _conn() as c:
        c.execute(f"UPDATE incidents SET {', '.join(sets)} WHERE id=?", vals)


def append_action(iid: str, entry: dict) -> None:
    inc = get_incident(iid)
    if not inc:
        return
    log = inc.get("action_log") or []
    log.append(entry)
    with _conn() as c:
        c.execute("UPDATE incidents SET action_log=?, updated_at=? WHERE id=?", (json.dumps(log), time.time(), iid))


def add_evidence(incident_id: str, kind: str, source: str, query: str, result: Any) -> str:
    with _conn() as c:
        row = c.execute("SELECT COUNT(*) AS cnt FROM evidence").fetchone()
        idx = int(row["cnt"] or 0) + 1
        ev_id = f"ev-{idx:04d}"
        res_str = result if isinstance(result, str) else json.dumps(result, default=str)
        c.execute(
            "INSERT INTO evidence(id, incident_id, kind, source, query, result, created_at) VALUES (?,?,?,?,?,?,?)",
            (ev_id, incident_id, kind, source, query, res_str[:4000], time.time()),
        )
    return ev_id


def list_evidence(incident_id: str) -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM evidence WHERE incident_id=? ORDER BY id ASC", (incident_id,)).fetchall()
    return [dict(r) for r in rows]


def get_evidence(ev_id: str) -> dict | None:
    with _conn() as c:
        row = c.execute("SELECT * FROM evidence WHERE id=?", (ev_id,)).fetchone()
    return dict(row) if row else None


def add_audit_event(
    actor: str,
    action: str,
    target: str,
    decision: str,
    reason: str = "",
    ip: str = "",
    params: Any = None,
    before_state: Any = None,
    after_state: Any = None,
) -> None:
    with _conn() as c:
        c.execute(
            "INSERT INTO audit_events(id, ts, actor, ip, action, target, params, decision, reason, before_state, after_state) "
            "VALUES (?,?,?,?,?,?,?,?,?,?,?)",
            (
                uuid.uuid4().hex[:12],
                time.time(),
                actor,
                ip,
                action,
                target,
                json.dumps(params, default=str) if params is not None else None,
                decision,
                reason,
                json.dumps(before_state, default=str) if before_state is not None else None,
                json.dumps(after_state, default=str) if after_state is not None else None,
            ),
        )


def list_audit_events(limit: int = 100) -> list[dict]:
    with _conn() as c:
        rows = c.execute("SELECT * FROM audit_events ORDER BY ts DESC LIMIT ?", (limit,)).fetchall()
    return [dict(r) for r in rows]


def set_meta(k: str, v: str) -> None:
    with _conn() as c:
        c.execute("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, v))


def get_meta(k: str, default: str = "") -> str:
    with _conn() as c:
        row = c.execute("SELECT v FROM meta WHERE k=?", (k,)).fetchone()
    return row["v"] if row else default


def _row_to_incident(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["evidence"] = json.loads(d["evidence"]) if d.get("evidence") else None
    d["recommendation"] = json.loads(d["recommendation"]) if d.get("recommendation") else None
    d["action_log"] = json.loads(d["action_log"]) if d.get("action_log") else []
    d["verification"] = json.loads(d["verification"]) if d.get("verification") else None
    return d
