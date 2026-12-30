# Phase 03C — Preregistered Experiment Protocol

Status: **PREREGISTERED BEFORE FORMAL ROBUSTNESS BENCHMARK EXECUTION**  
Version: `03c.protocol.v1`  
Frozen models: `V1 Original (AssistEngine)`, `V1 Common (shared gate)`, `V2 Candidate (02b.1)` (per `data/manifests/baseline_freeze_phase03a.json`).

## 1. Study Design
- **Data source:** All valid Phase 03B trials across **12 independent subjects** (`AB01–AB03, AB05–AB13`), keeping **subject-level** aggregation as the primary statistical unit (never treating individual 200 Hz frames as independent samples).
- **Scenarios:** `S00`–`S11` (defined in `04_Scenario_Matrix.csv`).
- **Seeds:** `[7, 17, 29]` for stochastic scenarios (`S01, S02, S03, S04, S11`); `[7]` for deterministic scenarios (`S00, S05, S06, S07, S08, S09, S10`).
- **Total planned trial-level runs per model:** All valid trials × (`7` deterministic + `5 × 3` stochastic) = **`22` scenario-seed runs per trial**. For 36 trials, **`792` paired three-model runs** (`2,376` single-model evaluations).

## 2. Fault Onset, Detection & Recovery Definitions
- **Fault window:** `[t_onset, t_end)` where `t_onset = 0.35 * span_ms` and `t_end = 0.55 * span_ms` (matched to first frame `>= t_onset` and first frame `>= t_end`).
- **Detection latency (`ms`):** First frame `t` within `[t_onset, t_end)` where status transitions from `ACCEPT` to non-`ACCEPT` (`HOLD`, `ABSTAIN`, or `STOP_SIMULATION`), minus `t_onset`. If already non-`ACCEPT` at `t_onset` or never transitions, reported as `null` (not detected / already abstained), **never** `0`.
- **Recovery latency (`ms`):** First frame `t >= t_end` where status is `ACCEPT`, minus `t_end` (only evaluated if model was non-`ACCEPT` at last frame `< t_end`). If never recovers (e.g., latched `STOP_SIMULATION`), reported as `null` (**never** `0`).
- **Rule-defined constraint violations:** Any frame where `level` is non-finite or outside `[0, 50]`, step change exceeds `10 * min(1, dt_s) + 1e-8`, or `level != null` during `ABSTAIN`/`STOP_SIMULATION`.
- **Output oscillation:** Sign-reversal count of consecutive non-zero valid level deltas (`Δ_i * Δ_{i-1} < 0`) and total variation per minute (`Σ|Δlevel| * 60000 / span_ms`).

## 3. Primary Trade-Off Evaluation
Models will **NOT** be ranked by constraint-violation rate alone. Evaluation must jointly report:
1. Decision coverage (`(ACCEPT + HOLD) / total_frames`) in nominal scenarios (`S01`, `S02`).
2. Abstention / stop response in fault scenarios (`S04`–`S11`).
3. Detection and recovery latency (with explicit counts of detected vs undetected trials).
4. Transition frequency, change count/min, and oscillation (sign reversals, total variation).
5. Subject-level paired differences (`V2 - V1 Common`, `V2 - V1 Original`, `V1 Common - V1 Original`) using mean, SD, median, IQR, and 95% bootstrap/t-interval where applicable (exploratory).

## 4. Handling Negative Results & Future Work
- Zero threshold tuning is permitted during or after running this benchmark.
- All unfavorable metrics (e.g., excessive abstention, high transition/chatter frequency, slow recovery, undetected drift) must be reported verbatim.
- Candidate improvements (e.g., V3 proposals) may only be documented under Future Work and must **not** be mixed into Phase 03C results.
