# Phase 03B — Research Questions

Preregistered prior to executing multi-subject benchmark runs.

- **RQ1 (Format & Pipeline Fidelity):** Can lower-limb motion-capture-derived kinematics from all 12 available Scherpereel et al. (2023) subjects across `squats (0 lbs)`, `squats (25 lbs)`, and `sit_to_stand (short-noarm)` be deterministically converted into KneeUp Research Lab schema v2 without silent interpolation, fabrication, or timestamp/unit violations?
- **RQ2 (Cross-Subject, Activity & Loading Variability):** What are the descriptive distributions of knee angle range, recomputed angular velocity, left–right asymmetry, and `activity_flag`-bounded cycle durations across subjects, activity types (`squats` vs `sit_to_stand`), and loading conditions (`0 lbs` vs `25 lbs`)?
- **RQ3 (Missing-Modality Behavior):** When `pose_confidence` and pneumatic brace chamber pressure are honestly preserved as `null`, how do the three frozen algorithms (`V1 Original`, `V1 Common`, `V2 Candidate`) handle every real-motion trial?
- **RQ4 (Decision Coverage, Abstention & Output Dynamics):** How do decision coverage, abstention rate, reason-code distributions, output change frequency, and runtime differ among the three frozen rules under identical real-motion inputs?

## Explicit Non-Goals & Claim Boundaries
- No claim of optimal assistance-level accuracy (no ground-truth optimal level exists).
- No 4-class movement-phase classification accuracy against binary `activity_flag.csv`.
- No clinical efficacy, patient outcome, or medical safety claim.
- No machine-learning training claim (all three algorithms are deterministic rule engines).
