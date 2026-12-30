# Phase 03B — Preregistered Experiment Protocol

Status: **PREREGISTERED BEFORE FORMAL MULTI-SUBJECT BENCHMARK EXECUTION**  
Version: `03b.protocol.v1`  
Frozen baseline reference: `data/manifests/baseline_freeze_phase03a.json`  
Note: Local Git binary is unavailable; protocol integrity is recorded via SHA-256 in `data/manifests/protocol_hashes.json` prior to executing benchmark scripts.

## 1. Hypotheses (Descriptive / Falsifiable)
- **H1:** All valid Scherpereel trials passing schema & timestamp audits convert deterministically with zero non-monotonic/duplicate timestamps and byte-identical outputs on repeat runs.
- **H2:** Because optical mocap / OpenSim IK trials omit `pose_confidence` and pneumatic brace chamber pressure, both `V1 Common` and `V2 Candidate` will exhibit **100% abstention (`0%` decision coverage)** with `0` rule-defined constraint violations, while `V1 Original` will emit continuous outputs (`100%` coverage) on every frame.
- **H3:** Genuine bilateral knee asymmetry will cause `V1 Original` output changes across subjects without any fault injection, reflecting asymmetry crossing V1's discrete `SI` step thresholds (`15%, 20%, 25%, ...`).
- **H4:** `squats (25 lbs)` and `sit_to_stand (short-noarm)` will exhibit distinct knee-flexion excursion and angular velocity profiles relative to `squats (0 lbs)` across subjects.

## 2. Inclusion & Exclusion Criteria
- **Source:** Scherpereel et al. (2023), `ProcessedData.zip` (`10.35090/gatech/70296`, CC BY 4.0).
- **Selected tasks per subject:** `squats_*_0lbs`, `squats_*_25lbs`, `sit_to_stand_*_short-noarm` (all 12 available subjects: `AB01, AB02, AB03, AB05–AB13`; `AB04` absent in official archive).
- **Inclusion criteria:** All 3 files (`_angle.csv`, `_velocity.csv`, `_activity_flag.csv`) pass ZIP64 CRC32 check, strictly increasing timestamps, valid `deg` units matching `opensim_neg_flexion` convention (`max left angle <= +20°`), no non-finite timestamps.
- **Exclusion criteria:** CRC mismatch, missing required columns, non-monotonic/duplicate timestamps, invalid units, or corrupt numeric rows. Every excluded trial (if any) must be recorded with explicit reason in `03_Trial_Manifest.csv`.

## 3. Subject-Level Partition (Zero Frame Leakage)
All three algorithms are frozen rule engines with **no training or fitting**. The partition separates development inspection from independent holdout reporting:
- **Development / prior-inspection split (4 subjects, 12 trials):** `AB01` (inspected in Phase 03A), `AB02`, `AB03`, `AB05`.
- **Independent holdout evaluation split (8 subjects, 24 trials):** `AB06`, `AB07`, `AB08`, `AB09`, `AB10`, `AB11`, `AB12`, `AB13`.
No frame from the same subject may ever appear in both splits.

## 4. Missing-Modality & Data-Classification Policy
- `pose_confidence`: strictly `null` (never set to `1.0`).
- `pressure_left`, `pressure_right`, `pressure_single`, `pressure_time`, `pressure_unit`: strictly `null` (`pressure_source: "none"`, `virtual: false`).
- `grf.csv`: never mapped to brace chamber pressure.
- `activity_flag.csv`: treated solely as binary source annotation for active-cycle segmentation; never used as 4-class phase ground truth.
- `knee_angle_l`, `knee_angle_r`: classified as **motion-capture-derived kinematics** (OpenSim IK), not directly measured raw goniometer angles.

## 5. Primary & Secondary Metrics
- **Primary:** Valid frame coverage, missing-modality rate, decision coverage (`ACCEPT` + `HOLD` / total frames), abstention rate (`ABSTAIN` / total frames), rule-defined constraint violations.
- **Secondary:** Knee angle ROM (deg), recomputed angular velocity peak/IQR (deg/s), bilateral asymmetry `|L-R|` mean/max/p95 (deg), active cycle count & duration (s) from `activity_flag`, `V1 Original` output changes & changes/min, reason-code distribution, runtime (ms/trial).

## 6. Statistical Methods
Subject-level descriptive aggregation (mean, SD, median, IQR across independent subjects). Exploratory paired comparisons between `0 lbs` vs `25 lbs` squats and `squats` vs `sit_to_stand` reported per subject; no over-claimed inferential p-values without checking assumptions/multiplicity.

## 7. Failure Criteria & Claim Boundaries
- Any timestamp violation, silent interpolation, fabricated confidence/pressure, CRC failure, or baseline hash mismatch halts formal evaluation until documented.
- `100% ABSTAIN` is **never** interpreted as superiority or clinical safety.
- No clinical, therapeutic, or hardware-control conclusions may be drawn.
