# 10 — Phase 03B Readiness Decision

## Decision: **CONDITIONAL GO**

Phase 03A successfully verified an eligible CC BY 4.0 public human-motion dataset (`Scherpereel et al., 2023`), extracted and checksum-verified a clean bilateral squat trial (`AB01/squats_1_0lbs`), built a deterministic zero-dependency conversion pipeline, integrated honest real-motion replay into the existing Research Lab without modifying V1/V2 logic, and verified all executable unit/integration tests.

However, formal Phase 03B algorithm comparison is **NOT** yet ready to start unconditionally. Phase 03B may proceed **only after** the following conditions are explicitly resolved and frozen:

### Required Pre-Conditions Before Phase 03B Formal Comparison
1. **Multi-subject & activity expansion:** Expand from 1 subject × 1 trial (`AB01/squats_1_0lbs`) to multiple subjects across `sit_to_stand` and `squats`, with **subject-level train/dev vs holdout splits** (zero subject leakage) frozen prior to any threshold tuning.
2. **Pre-defined missing-channel policy for optical mocap:** Because optical mocap datasets lack MediaPipe `pose_confidence`, Phase 03B must pre-register an explicit evaluation strategy (either separate channel-ablation mode clearly isolated from `camera_real`, or an independent documented quality proxy — **never** hardcoding `pose_confidence = 1.0`).
3. **Clear pressure-channel boundary:** Because no audited public dataset contains pneumatic knee-brace chamber pressure, Phase 03B must separate:
   - Motion-only replay/diagnostics (no pressure fabricated), and
   - Controlled software fault-injection benchmarks (explicitly labeled simulated/hybrid pressure).
4. **Independent labels vs non-label metrics:** Because `activity_flag.csv` is only binary active/inactive, either:
   - Restrict Phase 03B to software constraints, coverage, latency, stability, and perturbation sensitivity, **or**
   - Obtain/verify independent 4-class phase annotations (e.g., from `Segmentation.zip` or a pre-registered manual/kinematic protocol on held-out subjects — never from V2's own outputs).
5. **Pre-registered baselines & frozen config:** Freeze code revision (re-initialize or attach proper Git tracking before Phase 03B), config hash, random seeds, and baseline set (constant, activity-fixed, motion-only, fixed-fusion, no-hysteresis, no-pressure, V1 Original, V1 Common, V2 Candidate) before running comparisons.
6. **Browser verification restoration:** Run `lab/browser.mjs` (and verify `#public-trial` UI click-through) once Playwright + Chrome are configured in the local environment.

### What Is Out of Scope Until Conditions Are Met
- Claiming V2 outperforms V1.
- Reporting 4-class movement-phase classification accuracy against binary `activity_flag` or V2-generated labels.
- Hardware closed-loop, clinical efficacy, or human-subject claims.
