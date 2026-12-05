# AI Pipeline, Grounding & Cost Controls

- **Model Interface:** OpenAI-compatible client (`openai` Python SDK) configured via `OPENAI_BASE_URL` (validated against `ALLOWED_LLM_HOSTS`), `OPENAI_API_KEY`, and `OPENAI_MODEL` (default `gemini-3.5-flash-lite`).
- **Prompt-Injection & Privacy Shield (`backend/sanitizer.py`):**
  - Redacts emails, API tokens (`sk-`, `AQ.`, `Bearer`), credit card numbers, and `Order ... placed by <name>` patterns into `[customer]`.
  - Quarantines instruction-injection strings (`ignore previous instructions`, `bypass approval`, `rm -rf`, etc.) before sending logs to the model, recording `blockedCount` and `suspicious_marker`.
- **Evidence Grounding (`backend/rca.py`):**
  - Every detected incident collects structured `ev-*` records (HTTP probes, `psutil` metrics, `deploy.json`, sanitized logs).
  - Model diagnoses must cite valid `ev-*` IDs (`validate_evidence_ids`). Missing or invented IDs mark `unsupported: true` and cap confidence at `0.50`.
  - A second adversarial critique prompt verifies the draft diagnosis against the raw evidence ledger.
- **Deterministic Replay & Fallbacks:**
  - Setting `REPLAY_MODE=1` returns deterministic cached traces (`source="replay"`, `tokens=0`, `cost=$0.00`).
  - Network/provider failures automatically degrade to deterministic rule-based RCA (`source="rule_fallback"`) with ranked recovery steps.
- **Cost & Rate Guardrails:**
  - Token usage (`tokens_in`, `tokens_out`) and estimated USD cost (`LLM_IN_COST_PER_1K`, `LLM_OUT_COST_PER_1K`) are recorded per incident and surfaced in the RCA Drawer and `eval/reports/latest.json`.
  - Chat operator endpoint enforces a 500-character message limit, 10 requests/minute per IP rate limit, and explicit confirmation + token auth before remediation execution.
