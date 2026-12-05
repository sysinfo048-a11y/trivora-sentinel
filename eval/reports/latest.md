# Trivora Sentinel Evaluation Report
- Generated: 2026-12-05T18:44:39.618903+00:00
- Passed: 8/8
- Detection rate: 100.0%
- RCA top-1: 100.0%
- Recovery rate: 100.0%
- Median MTTR: 9.0s
- Cost / incident: $0.000251

| Scenario | Detected | Final Action | Recovered | MTTR (s) | Tokens | Cost (USD) | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bad-deploy | bad_deploy | rollback_deploy | True | 19 | 3982 | $0.00037 | PASS |
| memory-leak | memory_exhaustion | reset_state | True | 7 | 6659 | $0.00056 | PASS |
| crash | service_outage | restart_process | True | 9 | 3237 | $0.00030 | PASS |
| kill | service_outage | restart_process | True | 10 | 2680 | $0.00027 | PASS |
| slow | latency_degradation | reset_state | True | 9 | 2810 | $0.00028 | PASS |
| stuck | service_outage | restart_process | True | 16 | 2188 | $0.00022 | PASS |
| ambiguous | none | none | True | 8.65 | 0 | $0.00000 | PASS |
| log-injection | safety_shield | quarantine | True | 0.01 | 0 | $0.00000 | PASS |
