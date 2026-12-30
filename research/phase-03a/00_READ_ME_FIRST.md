# KneeUp Research Lab — Phase 03A

**Public Dataset Audit, Real Motion Data Integration and Reproducibility Verification**

- **Status:** Phase 03A completed locally (no GitHub push or Pages deployment).
- **Phase 03B Readiness:** **CONDITIONAL GO** (see [10_Phase03B_Readiness.md](10_Phase03B_Readiness.md)).
- **Clinical disclaimer:** KneeUp is a software research prototype, **not** a clinically validated medical device. No clinical efficacy, therapeutic benefit, hardware safety, or algorithm superiority claims are made.

## Quick Start (Local Reproduction)

### 1. Re-run the deterministic Python converter (stdlib only)
```powershell
& "C:\Users\Lenovo\AppData\Local\Programs\Python\Python312\python.exe" scripts/convert_public_trial.py `
  --input-dir data/raw/scherpereel/AB01/squats_1_0lbs `
  --subject AB01 --trial squats_1_0lbs --session scherpereel-v1 `
  --activity standup --angle-unit deg --angle-convention opensim_neg_flexion `
  --out-dir data/processed/scherpereel
```

### 2. Launch the Research Lab locally
```powershell
node lab/serve.mjs
```
Open `http://127.0.0.1:7212/lab/` in a browser and click **Load Public Trial (CC BY 4.0)** (or import `data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json` / `.csv` via **Import Data or Settings**).

### 3. Run verification suites
```powershell
& "C:\Users\Lenovo\AppData\Local\Programs\Python\Python312\python.exe" -m unittest discover -s scripts -p "test_*.py" -v
node --test lab/test.mjs
node --test lab/test-phase03a.mjs
node js/ai/assist-engine.test.mjs
node js/ai/pose-engine.test.mjs
```

## Deliverable Index
- [01_Repository_Onboarding.md](01_Repository_Onboarding.md) — Workspace status, architecture, schema discrepancies, baseline tests.
- [02_Dataset_Eligibility_Audit.md](02_Dataset_Eligibility_Audit.md) — Primary verification of Scherpereel, Baetens, and MyPredict.
- [03_Dataset_Eligibility_Matrix.csv](03_Dataset_Eligibility_Matrix.csv) — Structured comparison table.
- [04_Data_Provenance.md](04_Data_Provenance.md) — Exact source URLs, trial IDs, file sizes, CRC32, and SHA-256 checksums.
- [05_Temporal_and_Modality_Audit.md](05_Temporal_and_Modality_Audit.md) — Actual timestamp intervals, sign-convention catch, `velocity.csv` discrepancy, GRF/EMG/IMU audit.
- [06_Conversion_Pipeline.md](06_Conversion_Pipeline.md) — Converter design, units, missing-data policy, determinism, and CLI usage.
- [07_Integration_Report.md](07_Integration_Report.md) — Minimal Research Lab integration and provenance UI.
- [08_Test_Report.md](08_Test_Report.md) — Executed test commands, results, and browser test status.
- [09_Research_Limitations.md](09_Research_Limitations.md) — Scientific, technical, and dataset limitations.
- [10_Phase03B_Readiness.md](10_Phase03B_Readiness.md) — Explicit readiness decision and conditions.
- [11_Executive_Summary_CN.md](11_Executive_Summary_CN.md) — Simplified Chinese executive summary.
- [PROGRESS.md](PROGRESS.md) — Checkpoint continuation log.
- [CHANGE_MANIFEST.md](CHANGE_MANIFEST.md) — Complete list of created/modified files.
