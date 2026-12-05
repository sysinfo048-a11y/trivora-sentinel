import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _normalize_url(raw: str, default_scheme: str = "http") -> str:
    val = (raw or "").strip().rstrip("/")
    if val and not val.startswith(("http://", "https://")):
        return f"{default_scheme}://{val}"
    return val


@dataclass(frozen=True)
class Settings:
    # monitored service
    victim_url: str = _normalize_url(os.getenv("VICTIM_URL", "http://127.0.0.1:8080"))
    victim_admin_token: str = os.getenv("VICTIM_ADMIN_TOKEN", "demo-token")
    public_store_url: str = _normalize_url(os.getenv("PUBLIC_STORE_URL", ""), default_scheme="https")
    service_id: str = os.getenv("SERVICE_ID", "nuve-store-01")
    service_name: str = os.getenv("SERVICE_NAME", "Nuvé.")
    service_region: str = os.getenv("SERVICE_REGION", "Coimbatore, India")
    service_region_code: str = os.getenv("SERVICE_REGION_CODE", "IN")
    service_flag: str = os.getenv("SERVICE_FLAG", "🇮🇳")
    service_version: str = os.getenv("SERVICE_VERSION", "v2.4.0")
    service_role: str = os.getenv("SERVICE_ROLE", "Fashion E-Commerce · Nuvé.")

    # storage + loop
    db_path: str = os.getenv("DB_PATH", str(BASE_DIR / "sentinel.db"))
    poll_seconds: float = float(os.getenv("POLL_SECONDS", "1.5"))
    mem_warn_pct: float = float(os.getenv("MEM_WARN_PCT", "75"))
    latency_warn_ms: float = float(os.getenv("LATENCY_WARN_MS", "1000"))
    verify_timeout_s: float = float(os.getenv("VERIFY_TIMEOUT_S", "45"))
    manual_mttr_baseline_s: float = float(os.getenv("MANUAL_MTTR_BASELINE_S", "1800"))

    # remediation
    action_mode: str = os.getenv("ACTION_MODE", "http_reset")  # http_reset | render | command
    action_command: str = os.getenv("ACTION_COMMAND", "")
    render_api_key: str = os.getenv("RENDER_API_KEY", "")
    render_service_id: str = os.getenv("RENDER_SERVICE_ID", "")

    # diagnosis — Adaption Labs primary + Gemini switchable fallback
    adaption_api_key: str = os.getenv("ADAPTION_API_KEY", "")
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "") or os.getenv("ADAPTION_API_KEY", "")
    openai_base_url: str = os.getenv("OPENAI_BASE_URL", "https://api.prod.adaptionlabs.ai/api/v1")
    openai_model: str = os.getenv("OPENAI_MODEL", "gemma-4-31b-it")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    gemini_base_url: str = os.getenv("GEMINI_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/")
    gemini_model: str = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
    llm_input_cost_per_1m: float = float(os.getenv("LLM_INPUT_COST_PER_1M", "0.0"))
    llm_output_cost_per_1m: float = float(os.getenv("LLM_OUTPUT_COST_PER_1M", "0.0"))
    replay_mode: bool = os.getenv("REPLAY_MODE", "0") == "1"

    # security & control plane
    cors_origins: str = os.getenv(
        "CORS_ORIGINS",
        "http://127.0.0.1:5173,http://localhost:5173,http://127.0.0.1:8000",
    )
    demo_mode: bool = os.getenv("DEMO_MODE", "0") == "1"
    demo_token: str = os.getenv("DEMO_TOKEN", "")
    dash_user: str = os.getenv("DASH_USER", "admin")
    dash_pass: str = os.getenv("DASH_PASS", "")
    kill_switch_default: bool = os.getenv("SENTINEL_KILL_SWITCH", "0") == "1"
    allowed_llm_hosts: str = os.getenv(
        "ALLOWED_LLM_HOSTS",
        "api.prod.adaptionlabs.ai,generativelanguage.googleapis.com,api.openai.com,api.groq.com",
    )


settings = Settings()


def validate_security_config(cfg: Settings, env_demo_mode: str | None = None) -> None:
    """Fail closed when DEMO_MODE=1 is explicitly enabled without DEMO_TOKEN."""
    explicit_demo = env_demo_mode if env_demo_mode is not None else os.getenv("DEMO_MODE", "")
    if cfg.demo_mode and not cfg.demo_token and explicit_demo == "1":
        raise RuntimeError("DEMO_MODE=1 requires DEMO_TOKEN to be set. Refusing to start unauthenticated.")


validate_security_config(settings)
