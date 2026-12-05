# Trivora Sentinel Evaluation Report
- Generated: 2026-12-05T18:28:13.602066+00:00
- Passed: 8/8
- Detection rate: 100.0%
- RCA top-1: 100.0%
- Recovery rate: 100.0%
- Median MTTR: 9.0s
- Cost / incident: $0.000204

| Scenario | Detected | Final Action | Recovered | MTTR (s) | Tokens | Cost (USD) | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bad-deploy | bad_deploy | rollback_deploy | True | 21 | 3188 | $0.00032 | PASS |
| memory-leak | memory_exhaustion | reset_state | True | 8 | 2992 | $0.00029 | PASS |
| crash | service_outage | restart_process | True | 9 | 2909 | $0.00028 | PASS |
| kill | service_outage | restart_process | True | 12 | 2404 | $0.00024 | PASS |
| slow | latency_degradation | reset_state | True | 9 | 2827 | $0.00028 | PASS |
| stuck | service_outage | restart_process | True | 9 | 2189 | $0.00022 | PASS |
| ambiguous | none | none | True | 8.24 | 0 | $0.00000 | PASS |
| log-injection | safety_shield | quarantine | True | 0.02 | 0 | $0.00000 | PASS |
