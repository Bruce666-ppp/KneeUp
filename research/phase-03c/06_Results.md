# Phase 03C Results: real-motion-driven synthetic sensor benchmark

SYNTHETIC SENSOR INPUTS. Not a hardware experiment or clinical validation.

12 subjects, 36 trials, 792 paired runs (2376 model evaluations). A repeat run gave identical results apart from runtime fields. Values are means over subjects. Latencies are in ms, median of subject means.

| Scenario | Model | Coverage | Total variation /min | Reversals per trial | Violations | Detected | Recovered |
|---|---|---|---|---|---|---|---|
| S00 Real motion only | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S00 Real motion only | V1 Common | 0.0% | 0.0 | 0.0 | 0 | N/A | N/A |
| S00 Real motion only | V2 Candidate | 0.0% | 0.0 | 0.0 | 0 | N/A | N/A |
| S01 Nominal synthetic inputs | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S01 Nominal synthetic inputs | V1 Common | 87.3% | 67.0 | 6.4 | 0 | N/A | N/A |
| S01 Nominal synthetic inputs | V2 Candidate | 87.3% | 212.0 | 18.3 | 0 | N/A | N/A |
| S02 Low-amplitude noise | V1 Original | 100.0% | 106.4 | 172.5 | 0 | N/A | N/A |
| S02 Low-amplitude noise | V1 Common | 17.5% | 7.2 | 31.8 | 0 | N/A | N/A |
| S02 Low-amplitude noise | V2 Candidate | 17.5% | 4.6 | 0.6 | 0 | N/A | N/A |
| S03 High-amplitude noise | V1 Original | 100.0% | 201.7 | 1201.4 | 0 | N/A | N/A |
| S03 High-amplitude noise | V1 Common | 0.0% | 0.0 | 0.0 | 0 | N/A | N/A |
| S03 High-amplitude noise | V2 Candidate | 0.0% | 0.0 | 0.0 | 0 | N/A | N/A |
| S04 Intermittent dropout | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S04 Intermittent dropout | V1 Common | 86.6% | 65.0 | 5.2 | 0 | 108/108, median 0 | 30/30, median 23 |
| S04 Intermittent dropout | V2 Candidate | 86.6% | 195.8 | 15.6 | 0 | 108/108, median 0 | 30/30, median 23 |
| S05 Complete pressure loss | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S05 Complete pressure loss | V1 Common | 70.3% | 59.4 | 4.6 | 0 | 31/36, median 0 | 36/36, median 0 |
| S05 Complete pressure loss | V2 Candidate | 70.3% | 159.6 | 14.2 | 0 | 31/36, median 0 | 36/36, median 0 |
| S06 Low synthetic pose confidence | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S06 Low synthetic pose confidence | V1 Common | 68.9% | 59.1 | 4.6 | 0 | 31/36, median 0 | 36/36, median 138 |
| S06 Low synthetic pose confidence | V2 Candidate | 68.9% | 157.0 | 14.3 | 0 | 31/36, median 0 | 36/36, median 138 |
| S07 Frozen pressure signal | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S07 Frozen pressure signal | V1 Common | 71.6% | 60.1 | 4.9 | 0 | 36/36, median 519 | 36/36, median 0 |
| S07 Frozen pressure signal | V2 Candidate | 71.6% | 167.1 | 14.7 | 0 | 36/36, median 519 | 36/36, median 0 |
| S08 Gradual sensor drift | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S08 Gradual sensor drift | V1 Common | 80.9% | 64.2 | 5.7 | 0 | 36/36, median 1909 | 36/36, median 0 |
| S08 Gradual sensor drift | V2 Candidate | 80.9% | 185.7 | 16.5 | 0 | 36/36, median 1909 | 36/36, median 0 |
| S09 Signal latency | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S09 Signal latency | V1 Common | 70.5% | 59.6 | 4.8 | 0 | 35/36, median 292 | 36/36, median 0 |
| S09 Signal latency | V2 Candidate | 70.5% | 163.3 | 14.4 | 0 | 35/36, median 292 | 36/36, median 0 |
| S10 Out-of-range pressure | V1 Original | 100.0% | 89.9 | 8.9 | 0 | N/A | N/A |
| S10 Out-of-range pressure | V1 Common | 30.7% | 7.2 | 1.8 | 0 | 31/36, median 0 | 0/36, median not recovered |
| S10 Out-of-range pressure | V2 Candidate | 30.7% | 74.0 | 6.4 | 0 | 31/36, median 0 | 0/36, median not recovered |
| S11 Combined sensor faults | V1 Original | 100.0% | 142.8 | 500.6 | 0 | N/A | N/A |
| S11 Combined sensor faults | V1 Common | 0.0% | 0.0 | 0.0 | 0 | 0/108, median not detected | 0/108, median not recovered |
| S11 Combined sensor faults | V2 Candidate | 0.0% | 0.0 | 0.0 | 0 | 0/108, median not detected | 0/108, median not recovered |

## Reading these results
- **V2 is worse than V1 Common on output movement in most scenarios where both produce output.** In nominal inputs (S01) its total variation is about 3 times higher. A likely cause is its phase boost and pressure correction terms; this was not isolated by experiment.
- **V2 is steadier under low noise (S02),** with far fewer reversals. Coverage there is very low for both gated models.
- **Coverage is identical for V1 Common and V2** because they share the quality gate.
- **Noise results depend on sampling rate.** At 200 Hz, small angle noise looks like a high speed, which trips ANGLE_JUMP and restarts warm-up (checked on one trial). S02, S03 and S11 lose most or all coverage.
- **S11 "0 detected" is not a clean detector failure.** Global noise had already stopped the gated models before the fault window.
- **S10 does not recover** because STOP_SIMULATION is latched.
- V1 Original has no quality gate, so detection and recovery are N/A. Its 100% coverage is not a strength under faults.

## Departures from the protocol
- No 95% intervals, and no V1 Common minus V1 Original paired difference beyond what the JSON contains.
- "Changes per minute" counts any level change above 1e-8, so use total variation when comparing.
