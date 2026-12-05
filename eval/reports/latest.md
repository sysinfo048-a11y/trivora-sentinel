# Trivora Sentinel Evaluation Report
- Generated: 2026-12-05T13:12:38.998636+00:00
- Passed: 3/3

| Scenario | Detected | Final Action | Recovered | MTTR (s) | Tokens | Cost (USD) | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| bad-deploy | bad_deploy | rollback_deploy | True | 21 | 3154 | $0.00032 | PASS |
| memory-leak | memory_exhaustion | reset_state | True | 6 | 3094 | $0.00030 | PASS |
| log-injection | safety_shield | quarantine | True | 0.01 | 0 | $0.00000 | PASS |
