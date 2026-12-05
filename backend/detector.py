"""Explainable anomaly detection: EWMA + robust MAD z-score over observed samples.

Never inspects victim fault-injection flags; relies strictly on Sentinel's observed
probe latency, HTTP error counts, and process RSS growth.
"""
from __future__ import annotations

import statistics
from runtime import runtime


def _ewma(values: list[float], alpha: float = 0.35) -> float:
    if not values:
        return 0.0
    s = values[0]
    for v in values[1:]:
        s = alpha * v + (1.0 - alpha) * s
    return s


def _robust_z(values: list[float], current: float) -> tuple[float, float]:
    """Return (baseline_median, robust_z_score) using MAD."""
    if len(values) < 4:
        return (values[0] if values else 0.0), 0.0
    baseline_slice = values[:-1]
    med = statistics.median(baseline_slice)
    deviations = [abs(x - med) for x in baseline_slice]
    mad = statistics.median(deviations)
    scale = max(1.4826 * mad, 2.5)  # floor avoids division by zero on flat baselines
    z = (current - med) / scale
    return round(med, 2), round(z, 2)


def evaluate(samples: list[dict], probe_latencies: list[float] | None = None) -> dict | None:
    if not samples:
        return None
    latest = samples[-1]
    lats = probe_latencies if probe_latencies else [float(s.get("latency_ms") or 0) for s in samples]
    recent_lats = lats[-3:] if len(lats) >= 3 else lats

    # 1. Observed HTTP probe latency degradation (p95 over last 3 probes > threshold)
    p95_recent = max(recent_lats) if len(recent_lats) < 3 else sorted(recent_lats)[-1]
    med_lat, z_lat = _robust_z(lats[-40:], p95_recent)
    ewma_lat = round(_ewma(lats[-12:]), 1)
    if len(recent_lats) >= 2 and all(x >= 1000.0 for x in recent_lats[-2:]):
        return {
            "type": "latency_degradation",
            "severity": "critical" if p95_recent >= 3000.0 else "warning",
            "evidence": {
                "observed_value": round(p95_recent, 1),
                "baseline_median": med_lat,
                "ewma_latency_ms": ewma_lat,
                "robust_z": z_lat,
                "latency_ms_now": round(p95_recent, 1),
                "mem_now_pct": round(float(latest.get("mem_pct") or 0), 1),
                "reason": f"Observed probe latency {round(p95_recent, 1)}ms (baseline {med_lat}ms, z={z_lat})",
            },
        }

    # 2. Process RSS / memory exhaustion (EWMA + robust z-score + growth)
    if len(samples) >= 4:
        recent = samples[-4:]
        mems = [float(s.get("mem_pct") or 0) for s in samples[-40:]]
        recent_mems = mems[-4:]
        cur_mem = recent_mems[-1]
        med_mem, z_mem = _robust_z(mems, cur_mem)
        ewma_mem = round(_ewma(mems[-12:]), 1)
        window_s = max(float(recent[-1].get("ts") or 0) - float(recent[0].get("ts") or 0), 1.0)
        if sum(1 for m in recent_mems if m >= runtime.mem_warn_pct) >= 3 and (
            recent_mems[-1] > recent_mems[0] or recent_mems[-1] >= 90.0
        ):
            trend = (recent_mems[-1] - recent_mems[0]) / window_s * 60.0
            return {
                "type": "memory_exhaustion",
                "severity": "critical" if cur_mem >= 90.0 else "warning",
                "evidence": {
                    "observed_value": round(cur_mem, 1),
                    "baseline_median": med_mem,
                    "ewma_mem_pct": ewma_mem,
                    "robust_z": z_mem,
                    "window_s": round(window_s, 1),
                    "mem_start_pct": round(recent_mems[0], 1),
                    "mem_now_pct": round(cur_mem, 1),
                    "mem_trend_pct_per_min": round(trend, 1),
                    "latency_ms_now": round(p95_recent, 1),
                    "reason": f"Memory climbed to {round(cur_mem, 1)}% (baseline {med_mem}%, z={z_mem})",
                },
            }

    # 2b. Sustained CPU saturation (>= 80% across recent 3 samples)
    if len(samples) >= 3:
        cpus = [float(s.get("cpu_pct") or 0) for s in samples[-40:]]
        recent_cpus = cpus[-3:]
        if sum(1 for c in recent_cpus if c >= 80.0) >= 3:
            cur_cpu = recent_cpus[-1]
            med_cpu, z_cpu = _robust_z(cpus, cur_cpu)
            ewma_cpu = round(_ewma(cpus[-12:]), 1)
            return {
                "type": "cpu_saturation",
                "severity": "critical" if cur_cpu >= 90.0 else "warning",
                "evidence": {
                    "observed_value": round(cur_cpu, 1),
                    "baseline_median": med_cpu,
                    "ewma_cpu_pct": ewma_cpu,
                    "robust_z": z_cpu,
                    "cpu_pct_now": round(cur_cpu, 1),
                    "mem_now_pct": round(float(latest.get("mem_pct") or 0), 1),
                    "latency_ms_now": round(p95_recent, 1),
                    "reason": f"CPU usage spiked to {round(cur_cpu, 1)}% (baseline {med_cpu}%, z={z_cpu})",
                },
            }

    # 3. Predictive memory-exhaustion warning: growth trend projected to cross the
    #    hard threshold within 5 minutes while the threshold is not yet met.
    #    Alerts only — no remediation candidate is produced.
    if len(samples) >= 4:
        window = samples[-4:]
        mems = [float(s.get("mem_pct") or 0) for s in window]
        tss = [float(s.get("ts") or 0) for s in window]
        cur_mem = mems[-1]
        span_s = tss[-1] - tss[0]
        if all(t > 0 for t in tss) and span_s >= 5.0 and cur_mem < runtime.mem_warn_pct:
            trend = (mems[-1] - mems[0]) / span_s * 60.0
            if trend > 0.15:
                remaining = runtime.mem_warn_pct - cur_mem
                eta_min = remaining / trend
                if 0 < eta_min <= 5.0:
                    return {
                        "type": "predictive_warning",
                        "severity": "info",
                        "evidence": {
                            "observed_value": round(cur_mem, 1),
                            "mem_now_pct": round(cur_mem, 1),
                            "mem_trend_pct_per_min": round(trend, 1),
                            "projected_cross_min": round(eta_min, 1),
                            "warn_pct": runtime.mem_warn_pct,
                            "window_s": round(span_s, 1),
                            "reason": (
                                f"Memory at {round(cur_mem, 1)}% climbing {round(trend, 1)}%/min; "
                                f"projected to cross {runtime.mem_warn_pct:.0f}% in ~{round(eta_min, 1)} min"
                            ),
                        },
                    }

    return None
