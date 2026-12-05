from __future__ import annotations

import json
import os
from typing import Any
import numpy as np

_ISOLATION_MODEL: Any = None


def _get_isolation_model() -> Any:
    """Lazy-load IsolationForest so FastAPI starts in <1s while keeping ML scoring active."""
    global _ISOLATION_MODEL
    if _ISOLATION_MODEL is None:
        from sklearn.ensemble import IsolationForest

        rng = np.random.default_rng(42)
        baseline = np.column_stack([
            rng.normal(38, 10, 240).clip(10, 72),
            rng.normal(58, 11, 240).clip(20, 78),
            rng.normal(56, 12, 240).clip(15, 79),
            rng.normal(203, 7, 240).clip(185, 226),
            rng.normal(1.2, 0.35, 240).clip(0.3, 2.2),
        ])
        model = IsolationForest(contamination=0.06, random_state=42)
        model.fit(baseline)
        _ISOLATION_MODEL = model
    return _ISOLATION_MODEL


def compute_anomaly_metrics(
    cpu: int, memory: int, disk: int, response_ms: int, network_gbps: float
) -> tuple[float, float, bool]:
    """Return (normalized_anomaly_score_0_to_1, z_score, is_anomalous)."""
    sample = np.array([[float(cpu), float(memory), float(disk), float(response_ms), float(network_gbps)]])
    model = _get_isolation_model()
    raw_score = float(model.decision_function(sample)[0])
    anomaly_score = round(float(np.clip(0.5 - raw_score * 2.2, 0.02, 0.99)), 2)

    means = np.array([38.0, 58.0, 56.0, 203.0, 1.2])
    stds = np.array([10.0, 11.0, 12.0, 7.0, 0.35])
    z_scores = np.abs((sample[0] - means) / stds)
    max_z = round(float(np.max(z_scores)), 2)

    pred = int(model.predict(sample)[0])
    is_anomalous = pred == -1 or max_z >= 2.6 or anomaly_score >= 0.68
    return anomaly_score, max_z, is_anomalous


def generate_ai_rca_with_gemini(context: dict[str, Any]) -> dict[str, Any] | None:
    """Optionally enrich RCA explanation using Google Gemini when GEMINI_API_KEY is present."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        from google import genai  # type: ignore

        client = genai.Client(api_key=api_key)
        prompt = (
            "You are Project Sentinel's Autonomous SRE Root-Cause Investigator. "
            "Given the telemetry, logs, and dependency context below, return compact JSON with keys: "
            "`rootCauseSummary` (2 concise technical sentences citing evidence), "
            "`confidence` (float 0.75-0.99), and `evaluationNote` (1 sentence validating safety). "
            f"Context: {json.dumps(context)}"
        )
        resp = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
        )
        text = (resp.text or "").strip()
        if text.startswith("```"):
            text = text.strip("`").replace("json\n", "", 1).strip()
        parsed = json.loads(text)
        if isinstance(parsed, dict) and "rootCauseSummary" in parsed:
            return parsed
    except Exception:
        return None
    return None
