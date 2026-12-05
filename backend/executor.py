"""Policy-enforced action executor with kill switch, rate limit, and cross-platform psutil restart."""
from __future__ import annotations

import asyncio
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlparse

import psutil

import db
import victim_client
from config import settings
from runtime import runtime

ECOMMERCE_DIR = Path(__file__).resolve().parent.parent / "ecommerce-app" / "backend"
_spawned_procs: list[subprocess.Popen] = []
_LAST_RESTART_PROCESS_TS: float = 0.0
RESTART_COOLDOWN_S = 120.0

ALLOWED_ACTIONS = {"reset_state", "restart_service", "restart_process", "rollback_deploy"}
ALLOWED_SERVICES = {settings.service_id}


def _target_port() -> int:
    parsed = urlparse(settings.victim_url)
    return parsed.port or 8080


def _terminate_port_pid(port: int) -> list[int]:
    killed: list[int] = []
    for conn in psutil.net_connections(kind="inet"):
        if conn.status == psutil.CONN_LISTEN and conn.laddr and conn.laddr.port == port and conn.pid:
            try:
                p = psutil.Process(conn.pid)
                p.terminate()
                p.wait(timeout=4)
                killed.append(conn.pid)
            except Exception:
                try:
                    psutil.Process(conn.pid).kill()
                    killed.append(conn.pid)
                except Exception:
                    pass
    return killed


def _spawn_ecommerce_server() -> int:
    creation_flags = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app:app",
            "--app-dir",
            str(ECOMMERCE_DIR),
            "--host",
            "127.0.0.1",
            "--port",
            str(_target_port()),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=creation_flags,
    )
    _spawned_procs.append(proc)
    return proc.pid


async def execute(action: str, target: str = "", actor: str = "sentinel", ip: str = "") -> dict:
    global _LAST_RESTART_PROCESS_TS
    t0 = time.time()
    svc = target or settings.service_id

    if runtime.kill_switch:
        db.add_audit_event(
            actor=actor,
            ip=ip,
            action=action,
            target=svc,
            decision="denied",
            reason="SENTINEL_KILL_SWITCH is enabled",
        )
        return {
            "ok": False,
            "blocked": True,
            "log": ["Execution blocked: SENTINEL_KILL_SWITCH is ON"],
            "duration_s": 0.0,
        }

    if action not in ALLOWED_ACTIONS or svc not in ALLOWED_SERVICES:
        db.add_audit_event(
            actor=actor,
            ip=ip,
            action=action,
            target=svc,
            decision="denied",
            reason="Action or target service not in policy allowlist",
        )
        return {"ok": False, "log": [f"Policy denied action={action} target={svc}"], "duration_s": 0.0}

    try:
        if action in ("reset_state", "restart_service"):
            try:
                data = await victim_client.admin_reset()
                db.add_audit_event(actor=actor, ip=ip, action=action, target=svc, decision="executed", reason="Runtime state reset", after_state=data)
                return {
                    "ok": True,
                    "log": [f"Reset store runtime state -> healthy (mem {data.get('mem_pct')}%)"],
                    "duration_s": round(time.time() - t0, 2),
                }
            except Exception as http_err:
                if action == "reset_state":
                    return {"ok": False, "log": [f"reset_state failed: {http_err}"], "duration_s": round(time.time() - t0, 2)}
                # Fallback to process respawn if unreachable
                action = "restart_process"

        if action == "restart_process":
            host = (urlparse(settings.victim_url).hostname or "").lower()
            is_local = host in ("127.0.0.1", "localhost", "::1", "")
            if not is_local:
                # Remote/cloud container: use HTTP admin reset on the remote service
                data = await victim_client.admin_reset()
                db.add_audit_event(
                    actor=actor,
                    ip=ip,
                    action="restart_process",
                    target=svc,
                    decision="executed",
                    reason=f"Remote host ({host}) restored via HTTP runtime reset",
                    after_state=data,
                )
                return {
                    "ok": True,
                    "log": [f"Restored remote store ({host}) -> healthy (mem {data.get('mem_pct')}%)"],
                    "duration_s": round(time.time() - t0, 2),
                }

            now = time.time()
            if now - _LAST_RESTART_PROCESS_TS < RESTART_COOLDOWN_S and _LAST_RESTART_PROCESS_TS > 0:
                # Allow if target is currently completely unreachable
                try:
                    await victim_client.health()
                    db.add_audit_event(
                        actor=actor,
                        ip=ip,
                        action="restart_process",
                        target=svc,
                        decision="denied",
                        reason="restart_process rate-limited (1 per 120s)",
                    )
                    return {"ok": False, "log": ["restart_process rate limit active (120s cooldown)"], "duration_s": 0.0}
                except Exception:
                    pass

            killed = _terminate_port_pid(_target_port())
            pid = _spawn_ecommerce_server()
            _LAST_RESTART_PROCESS_TS = time.time()
            for _ in range(18):
                await asyncio.sleep(0.5)
                try:
                    h = await victim_client.health()
                    if h.get("status") in ("ok", "slow"):
                        db.add_audit_event(
                            actor=actor,
                            ip=ip,
                            action="restart_process",
                            target=svc,
                            decision="executed",
                            reason=f"Respawned store PID={pid} (replaced {killed})",
                        )
                        return {
                            "ok": True,
                            "log": [f"Restarted Nuvé. server process (PID={pid})"],
                            "duration_s": round(time.time() - t0, 2),
                        }
                except Exception:
                    pass
            return {"ok": False, "log": [f"Spawned PID={pid} but health check timed out"], "duration_s": round(time.time() - t0, 2)}

        if action == "rollback_deploy":
            data = await victim_client.admin_rollback()
            db.add_audit_event(
                actor=actor,
                ip=ip,
                action="rollback_deploy",
                target=svc,
                decision="executed",
                reason="Rolled back deploy.json to version 1.0 (slow_ms=0)",
                after_state=data,
            )
            return {
                "ok": True,
                "log": [f"Rolled back store deploy config to v{data.get('version', '1.0')} (slow_ms=0)"],
                "duration_s": round(time.time() - t0, 2),
            }

        return {"ok": False, "log": [f"Unhandled action: {action}"], "duration_s": 0.0}
    except Exception as e:
        db.add_audit_event(actor=actor, ip=ip, action=action, target=svc, decision="failed", reason=str(e))
        return {"ok": False, "log": [f"Action failed: {e}"], "duration_s": round(time.time() - t0, 2)}
