"""Runtime-tunable policy. The settings screen writes here; the detector and the
collector read here. Defaults come from env so a fresh deploy behaves the same.
"""
import secrets
from config import settings

SENSITIVITY_THRESHOLD = {"strict": 70.0, "standard": 75.0, "relaxed": 85.0}


class Runtime:
    def __init__(self) -> None:
        self.auto_approve: bool = False
        self.require_approval: bool = True
        self.sensitivity: str = "standard"
        self.mem_warn_pct: float = float(settings.mem_warn_pct)
        self.api_key: str = settings.openai_api_key
        self.base_url: str = settings.openai_base_url
        self.model: str = settings.openai_model
        self.adaption_api_key: str = settings.adaption_api_key or (
            settings.openai_api_key if "adaptionlabs.ai" in settings.openai_base_url.lower() else ""
        )
        self.gemini_api_key: str = settings.gemini_api_key or (
            settings.openai_api_key if "googleapis.com" in settings.openai_base_url.lower() else ""
        )
        self.kill_switch: bool = settings.kill_switch_default
        self.replay_mode: bool = settings.replay_mode
        self.chat_confirm_secret: bytes = secrets.token_bytes(32)
        self.consumed_chat_tokens: set[str] = set()

    def set_sensitivity(self, value: str) -> None:
        if value not in SENSITIVITY_THRESHOLD:
            return
        self.sensitivity = value
        self.mem_warn_pct = SENSITIVITY_THRESHOLD[value]

    @property
    def autonomous(self) -> bool:
        """Auto-execute only when autonomous mode is on, human gate is off, and kill switch is off."""
        return self.auto_approve and not self.require_approval and not self.kill_switch


runtime = Runtime()
