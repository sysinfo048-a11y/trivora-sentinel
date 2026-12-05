"""Action executor. Supports live HTTP reset AND real process restart if FlipMart is dead."""
import asyncio
import subprocess
import sys
import time
from pathlib import Path

import httpx

import victim_client
from config import settings

ECOMMERCE_DIR = Path(__file__).resolve().parent.parent / "ecommerce-app" / "backend"
_spawned_procs: list[subprocess.Popen] = []


def _spawn_ecommerce_server() -> int:
    """Launch a fresh FlipMart uvicorn server process on 127.0.0.1:8080."""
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
            "8080",
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=creation_flags,
    )
    _spawned_procs.append(proc)
    return proc.pid


async def execute(action: str) -> dict:
    t0 = time.time()
    if action != "restart_service":
        return {"ok": False, "log": [f"unsupported action: {action}"], "duration_s": 0.0}

    mode = settings.action_mode
    try:
        if mode == "http_reset":
            try:
                data = await victim_client.admin_reset()
                return {
                    "ok": True,
                    "log": [f"POST {settings.victim_url}/admin/reset -> {data}"],
                    "duration_s": round(time.time() - t0, 2),
                }
            except Exception as http_err:
                # Target process is completely down/unreachable -> spawn a fresh uvicorn worker!
                pid = _spawn_ecommerce_server()
                for _ in range(16):
                    await asyncio.sleep(0.5)
                    try:
                        h = await victim_client.health()
                        if h.get("status") == "ok":
                            return {
                                "ok": True,
                                "log": [
                                    f"http reset failed ({type(http_err).__name__}); spawned FlipMart worker PID={pid}",
                                    f"GET {settings.victim_url}/health -> 200 OK",
                                ],
                                "duration_s": round(time.time() - t0, 2),
                            }
                    except Exception:
                        pass
                return {
                    "ok": False,
                    "log": [f"spawned PID={pid} but FlipMart did not become healthy within timeout"],
                    "duration_s": round(time.time() - t0, 2),
                }

        if mode == "render":
            reason = "render credentials absent (RENDER_API_KEY / RENDER_SERVICE_ID)"
            if settings.render_api_key and settings.render_service_id:
                try:
                    async with httpx.AsyncClient(timeout=30) as c:
                        r = await c.post(
                            f"https://api.render.com/v1/services/{settings.render_service_id}/restart",
                            headers={
                                "Authorization": f"Bearer {settings.render_api_key}",
                                "Accept": "application/json",
                            },
                        )
                    if r.status_code < 400:
                        return {
                            "ok": True,
                            "log": [f"POST api.render.com restart -> {r.status_code} {r.text[:160]}"],
                            "duration_s": round(time.time() - t0, 2),
                        }
                    reason = f"render restart rejected: {r.status_code} {r.text[:160]}"
                except Exception as e:
                    reason = f"render restart failed: {e}"
            data = await victim_client.admin_reset()
            return {
                "ok": True,
                "log": [
                    reason,
                    f"used service remediation instead: POST {settings.victim_url}/admin/reset -> {data}",
                ],
                "duration_s": round(time.time() - t0, 2),
            }

        if mode == "command":
            p = subprocess.run(settings.action_command, shell=True, capture_output=True, text=True, timeout=60)
            return {
                "ok": p.returncode == 0,
                "log": [f"command exit={p.returncode}", (p.stdout or "")[-300:], (p.stderr or "")[-300:]],
                "duration_s": round(time.time() - t0, 2),
            }

        return {"ok": False, "log": [f"unknown ACTION_MODE: {mode}"], "duration_s": 0.0}
    except Exception as e:
        return {"ok": False, "log": [f"action failed: {e}"], "duration_s": round(time.time() - t0, 2)}
