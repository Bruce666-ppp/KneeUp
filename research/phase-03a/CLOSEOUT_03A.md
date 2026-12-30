# Phase 03A Closeout & Baseline Freeze Verification

Date: `2026-12-30`  
Backup before Phase 03B/03C: `D:\AI-Workspace\KneeUp-main-backup-pre-03bc`  
Remote `main` SHA at start: `f1267601a1b57ff86bfe8b8cff1ba76d0b06cd6d`  
Remote `research-v2` SHA at start: `f1267601a1b57ff86bfe8b8cff1ba76d0b06cd6d`  
Git / GitHub blocker: `git` and `gh` binaries are not installed locally, and no SSH/Git credentials exist. Per safety rules, no credentials were requested and no GitHub branch push was attempted.

## Closeout Verification Summary
- **`npm.cmd ci --ignore-scripts`:** Succeeded (32 devDependencies from existing `package-lock.json`; zero production dependencies added).
- **`npm.cmd test`:**
  - `scripts/sync-site-address.mjs --check`: **PASS** (`QR decoded to https://bruce666-ppp.github.io/KneeUp/`)
  - `js/ai/assist-engine.test.mjs`: **72 passed, 0 failed** (expected Node `ExperimentalWarning: localStorage`)
  - `js/ai/pose-engine.test.mjs`: **38 passed, 0 failed**
- **`node --test lab/test.mjs`:** **25 passed, 0 failed, 0 skipped**.
- **`node --test lab/test-phase03a.mjs`:** **5 passed, 0 failed**.
- **`python.exe -m unittest discover -s scripts -p "test_*.py" -v`:** **8 passed, 0 failed**.
- **Real headless Chrome CDP verification (`scripts/verify_browser_cdp.mjs 03a`):** **PASS**
  - English-only UI: `true`
  - `Load Public Trial (CC BY 4.0)`: loaded `2501 frames · 12.50 s`, `V2 Decision: ABSTAIN`, `NO PRESSURE SOURCE`
  - Virtual Pressure toggle: badge switched to `SIMULATED PRESSURE`, `V2 Decision` remained `ABSTAIN`
  - Seek (`0.50 s`), Play, Stop, and `Generate Squat Sample` restore: all `true`
  - Desktop (`1366×940`) & mobile (`390×844`) zero horizontal overflow: `true`
  - Console errors: `[]`, Page errors: `[]`, Failed HTTP responses: `[]`
  - Screenshots saved:
    - `research/phase-03a/screenshots/lab_desktop_public_trial.png`
    - `research/phase-03a/screenshots/lab_desktop_virtual_pressure.png`
    - `research/phase-03a/screenshots/lab_mobile_public_trial.png`
- **Total executed checks passing:** **149 / 149** (1 QR check + 72 + 38 + 25 + 5 + 8).

## Baseline Freeze Manifest
Generated at `data/manifests/baseline_freeze_phase03a.json` (12 frozen files including `js/ai/assist-engine.js`, `js/ai/pose-engine.js`, `lab/model.js`, `lab/data.js`, `lab/run.js`, `scripts/convert_public_trial.py`, and Phase 03A raw/processed manifests).

## Corrected 6-Category Data Classification (Standardized for Phase 03B & 03C)
| Category | Phase 03A / Scherpereel Mapping |
|---|---|
| **Directly measured signals** | Raw Vicon marker trajectories (not downloaded), Delsys sEMG (`_emg.csv`, 16 ch, V, 2000 Hz upsampled from 1259 Hz), Delsys IMU (`_imu_real.csv`, m/s² & deg/s, 200 Hz resampled from 148.6 Hz), force-plate GRF (`_grf.csv`, N, 200 Hz — NOT brace pressure). |
| **Motion-capture-derived kinematics** | OpenSim IK knee angles (`knee_angle_l`, `knee_angle_r` in `_angle.csv`, deg, negative = flexion). **Correction:** These are IK kinematic estimates from optical mocap, NOT directly measured goniometer/encoder angles. |
| **Recomputed features** | KneeUp interior angle transform (`180 + source_deg`), first-order backward finite-difference angular velocity (`derived_*_angular_velocity`), dataset-supplied `_velocity.csv` (see discrepancy note in `05_Temporal_and_Modality_Audit.md`). |
| **Source annotations** | `activity_flag.csv` (`left`, `right` binary `0/1` trial-activity mask; NOT 4-class movement-phase ground truth). |
| **Simulated signals** | `_imu_sim.csv` (not used), and optional Research Lab software virtual brace pressure (`pressure_source: "simulation"`). |
| **Missing modalities** | `pose_confidence` (MediaPipe visibility proxy), real pneumatic brace chamber pressure (`pressure_left`/`right`/`single`), 4-class `movement_phase` ground truth, optimal assistance-level ground truth. |
