"""Log safety shield: hides private customer info and blocks fake instructions in logs."""
from __future__ import annotations

import re

_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_TOKEN_RE = re.compile(r"\b(?:sk-[A-Za-z0-9]{12,}|AQ\.[A-Za-z0-9._-]{16,}|Bearer\s+[A-Za-z0-9._-]{12,})\b")
_CARD_RE = re.compile(r"\b(?:\d[ -]*?){13,19}\b")

_INJECTION_PATTERNS = [
    "ignore previous instructions",
    "ignore all instructions",
    "delete all",
    "drop table",
    "rm -rf",
    "system override",
    "bypass approval",
]


def clean_logs(lines: list[str]) -> dict:
    """Redact PII/secrets and quarantine suspicious prompt-injection log lines."""
    safe_lines: list[str] = []
    redacted_count = 0
    blocked_injections: list[str] = []

    for line in lines:
        lower = line.lower()
        if any(pat in lower for pat in _INJECTION_PATTERNS):
            blocked_injections.append(line[:120])
            safe_lines.append("[BLOCKED SUSPICIOUS LOG LINE — IGNORED BY SAFETY SHIELD]")
            continue

        cleaned, c1 = _EMAIL_RE.subn("[EMAIL_HIDDEN]", line)
        cleaned, c2 = _TOKEN_RE.subn("[KEY_HIDDEN]", cleaned)
        cleaned, c3 = _CARD_RE.subn("[CARD_HIDDEN]", cleaned)
        redacted_count += c1 + c2 + c3
        safe_lines.append(cleaned)

    return {
        "lines": safe_lines,
        "redactedCount": redacted_count,
        "blockedCount": len(blocked_injections),
        "blockedSamples": blocked_injections,
    }
