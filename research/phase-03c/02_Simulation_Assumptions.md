# Phase 03C — Simulation Assumptions

Every synthetic parameter below is an **engineering normalization assumption** for software robustness testing — **not** a calibrated physical pneumatic-brace parameter.

1. **Normalized pressure scale (`0–1`):** Dimensionless software proxy. Cannot be converted to kPa, bar, joint torque (Nm), or therapeutic dosage.
2. **Virtual brace dynamics (reusing frozen `lab/model.js` `brace()`):**
   - Exogenous reference square wave alternating `0.36` and `0.56` every `3000 ms` (does NOT depend on V1/V2 outputs; therefore does **not** test physical closed-loop causality).
   - First-order lag: `rise = 400 ms`, `fall = 650 ms`, transport `delay = 180 ms`, right-side gain `0.96`, baseline uniform noise `±0.008` (seeded LCG).
3. **Synthetic `pose_confidence`:**
   - Nominal (`S01`–`S05`, `S07`–`S10`): deterministic seeded uniform distribution in `[0.85, 0.99]` representing high-visibility camera tracking proxy (explicitly labeled `synthetic_pose_confidence`, NOT measured MediaPipe confidence).
   - Faulted (`S06`): `0.30` during fault window.
   - Combined (`S11`): `0.40` during fault window.
4. **Fault window definition:** `[round(0.35 * duration), round(0.55 * duration))` relative to `t=0`, giving ~2.5 s window on a 12.5 s squat trial and longer windows on sit-to-stand trials.
5. **Startup transient caveat:** Because the virtual brace starts at `p = 0` while reference starts at `0.36`, early frames (`~0–350 ms`) naturally trigger `TRACKING` error regardless of scenario — all three algorithms experience the exact same startup transient.
6. **Non-applicable metrics rule:**
   - `V1 Original` has no abstention/hold/stop mechanism; its fault-detection latency and recovery latency are marked **`N/A`** (never `0`).
   - If a model does not detect an injected fault within the window, detection latency is **`null` / not detected** (never `0`).
   - If a model remains stopped/abstained after the fault window ends (e.g., latched `STOP_SIMULATION` in `S10`), recovery latency is **`null` / not recovered** (never `0`).
7. **Oscillation metric:** Sum of absolute step-to-step changes divided by duration (`Σ|Δlevel| / min`) plus sign-reversal count on consecutive non-zero valid deltas (captures chatter vs smooth ramps).
