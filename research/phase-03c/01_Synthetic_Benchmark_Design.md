# Phase 03C — Real-Motion-Driven Synthetic Sensor Benchmark Design

Official benchmark designation: **Real-motion-driven synthetic sensor benchmark**.  
This phase overlays explicitly labeled synthetic sensor signals (`pose_confidence`, normalized bilateral brace chamber pressure) onto real-source OpenSim IK knee kinematics from Scherpereel et al. (2023).

It is **NOT**:
- a clinical trial,
- a real pneumatic pressure experiment,
- a hardware-in-the-loop (HIL) experiment, or
- a medical safety certification test.

## Architecture (Strict Isolation from Phase 03B)
- Raw motion inputs (`left_knee_angle`, `right_knee_angle`, `timestamp`, `activity`) remain unmodified copies of Phase 03B converted trials.
- An independent generator module (`scripts/synthetic_sensor_benchmark.mjs`) produces deterministic, seeded synthetic `pose_confidence` and normalized virtual brace pressure (`0–1`) plus controlled fault injections.
- All three frozen algorithms (`V1 Original`, `V1 Common`, `V2 Candidate`) receive **bit-identical** frame inputs, timestamps, synthetic sensor streams, fault windows, and random seeds for every scenario.
- Fault window convention: relative to trial start, `[0.35 * duration, 0.55 * duration)` half-open interval (adapts cleanly to varying trial durations from ~12 s squats to ~90 s sit-to-stand; always rounded to nearest frame).
- **Important baseline note:** Because `AB01`–`AB13` OpenSim IK data already exhibits real human speed (`<= ~350 °/s`) and asymmetry (`|L-R|`), scenarios explicitly record *both* synthetic fault windows and natural baseline motion triggers (`POSE_UNCERTAIN`, `SIDE_CONFLICT`, `ANGLE_JUMP`, `TIME_GAP`).

## Scenarios (S00–S11)
See `04_Scenario_Matrix.csv` for full machine-readable definitions.
- `S00` Real motion only (`virtual: false`, `pose_confidence: null`, no pressure) — identical sanity anchor to Phase 03B.
- `S01` Nominal synthetic sensor inputs (seeded synthetic `pose_confidence ∈ [0.85, 0.99]`, virtual brace plant `rise=400 ms, fall=650 ms, delay=180 ms, noise=0.008`, no fault).
- `S02` Low-amplitude noise (`angleNoise=1.0°`, `pressureNoise=0.02`).
- `S03` High-amplitude noise (`angleNoise=5.0°`, `pressureNoise=0.08`).
- `S04` Intermittent dropout (periodic 300 ms pressure dropouts every 1500 ms inside fault window).
- `S05` Complete pressure loss (`pressure_left = pressure_right = null` across fault window).
- `S06` Low synthetic pose confidence (`pose_confidence = 0.30` across fault window, below `0.55` gate).
- `S07` Frozen pressure signal (repeats pre-fault pressure values while updating `pressure_time`).
- `S08` Gradual sensor drift (linear pressure drift `+0.35` across fault window, clamped to `[0, 1]` before OOR test).
- `S09` Signal latency (repeats previous pressure and `pressure_time` so measurement age exceeds `300 ms`).
- `S10` Out-of-range sensor values (`pressure_left = 1.4` across fault window — tests latched `STOP_SIMULATION`).
- `S11` Combined sensor faults (low confidence `0.40` + high noise + intermittent pressure dropout + pressure conflict `0.0 / 1.0` inside fault window).

Random seeds for stochastic scenarios (`S01`, `S02`, `S03`, `S04`, `S11`): **`[7, 17, 29]`**.  
Deterministic scenarios (`S00`, `S05`, `S06`, `S07`, `S08`, `S09`, `S10`): seed `7` (invariant across seeds; verified by repeatability test).
