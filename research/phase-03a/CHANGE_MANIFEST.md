# Phase 03A Change Manifest

Workspace: `D:\AI-Workspace\KneeUp-main` (no `.git` metadata; ZIP-extracted workspace).
No files were deleted. No files in `js/`, `css/`, `assets/`, `firmware/`, `meniscus/`, `docs/`, `research/phase-02b/`, `lab/model.js`, or `lab/test.mjs` were modified.

## Created Files

| Path | Purpose |
|---|---|
| `scripts/convert_public_trial.py` | Deterministic zero-dependency Python 3.12 converter (Scherpereel CSV -> KneeUp schema v2 CSV/JSON + provenance). |
| `scripts/test_convert_public_trial.py` | 8 focused unit/integration tests for converter validation, separation, missing data, and determinism. |
| `lab/test-phase03a.mjs` | 5 focused Node tests for real-motion JSON/CSV replay, provenance, signal separation, synthetic compatibility, and server route allowlist. |
| `data/raw/scherpereel/AB01/squats_1_0lbs/AB01_squats_1_0lbs_*.csv` (6 files) | Read-only original CC BY 4.0 trial CSVs extracted via HTTP Range (`activity_flag`, `angle`, `emg`, `grf`, `imu_real`, `velocity`), CRC32 & SHA-256 verified. |
| `data/raw/scherpereel/AB01/squats_1_0lbs/DOWNLOAD_MANIFEST.json` | Source URL, archive MD5, byte offsets, CRC32, SHA-256, and UTC download timestamps. |
| `data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json` | Deterministic converted schema v2 JSON (2,501 frames, 12.50 s, `config.virtual=false`, embedded `provenance`). |
| `data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.csv` | Deterministic converted flat CSV (2,501 frames). |
| `data/processed/scherpereel/AB01_squats_1_0lbs_provenance.json` | Standalone machine-readable provenance manifest with source/output SHA-256s. |
| `research/phase-03a/00_READ_ME_FIRST.md` | Phase 03A overview, quick-start commands, and index. |
| `research/phase-03a/01_Repository_Onboarding.md` | Onboarding audit, baseline tests, docs-vs-code discrepancies. |
| `research/phase-03a/02_Dataset_Eligibility_Audit.md` | Verification of Scherpereel, Baetens, and MyPredict. |
| `research/phase-03a/03_Dataset_Eligibility_Matrix.csv` | Structured candidate comparison matrix. |
| `research/phase-03a/04_Data_Provenance.md` | Trial provenance, file sizes, checksums, attribution. |
| `research/phase-03a/05_Temporal_and_Modality_Audit.md` | Timestamp, unit, sign-convention, velocity discrepancy, and modality audit. |
| `research/phase-03a/06_Conversion_Pipeline.md` | Mapping, validation rules, CLI usage, determinism hashes. |
| `research/phase-03a/07_Integration_Report.md` | Minimal Research Lab integration summary and observed replay behavior. |
| `research/phase-03a/08_Test_Report.md` | Actual executed test commands, results, and browser verification status. |
| `research/phase-03a/09_Research_Limitations.md` | Scientific, technical, and dataset limitations. |
| `research/phase-03a/10_Phase03B_Readiness.md` | CONDITIONAL GO decision and pre-conditions. |
| `research/phase-03a/11_Executive_Summary_CN.md` | Simplified Chinese executive summary. |
| `research/phase-03a/PROGRESS.md` | Checkpoint-based continuation record. |
| `research/phase-03a/CHANGE_MANIFEST.md` | This manifest. |

## Modified Files

| Path | Summary of Minimal Change | Reason |
|---|---|---|
| `lab/data.js` | Added optional derived/source numeric column names to `numbers`; returned `provenance: doc.provenance ?? null` from `read()`. | Preserve numeric types on CSV re-import and pass JSON provenance metadata to UI. |
| `lab/run.js` | Passed optional `subject_id`, `pressure_single`, `derived_*_angular_velocity`, `source_activity_flag_*` through `clean`. | Expose provenance and separate derived/measured channels without altering V1/V2 logic. |
| `lab/serve.mjs` | Added `.csv` MIME type and allowed read-only `/data/processed/` path (raw data remains `404`). | Enable local Research Lab loading of converted CC BY 4.0 trial. |
| `lab/index.html` | Added `#public-trial` button and `#trial-meta` provenance strip. | One-click local replay entry and explicit provenance/limitation display. |
| `lab/lab.css` | Added `.trial-meta` styling (2 lines) using existing design tokens. | Match existing dark carbon panel theme with zero redesign. |
| `lab/ui.js` | Wired `#public-trial` fetch, `trialProvenance` display/reset, real-time `Simulated:` status update, and dashed fallback trace for `derived_*_angular_velocity` when `motion()` withholds velocity. | Clear measured vs derived vs simulated vs unavailable display while keeping V2 `ABSTAIN` intact. |
