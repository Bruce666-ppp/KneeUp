# 01 — Repository Onboarding

## Workspace & Version Control Status
- **Project root:** `D:\AI-Workspace\KneeUp-main`
- **Git metadata:** Absent (`.git` directory does not exist; ZIP-extracted workspace). Per Phase 03A protocol, original files are preserved locally and all changes are tracked in `research/phase-03a/CHANGE_MANIFEST.md`.
- **Available runtimes:**
  - Node.js: `v26.13.1` (`C:\Program Files\nodejs\node.exe`)
  - Python: `3.12.10` (`C:\Users\Lenovo\AppData\Local\Programs\Python\Python312\python.exe`; pip only, no third-party scientific packages required). Note: default `PATH` masks Python with the WindowsApps stub.
  - `node_modules/`: Absent in ZIP extract (consequently `scripts/sync-site-address.mjs --check` cannot import `jsqr`). Not installed to avoid modifying workspace dependencies unnecessarily.
- **No push / no deploy:** All work remains local inside `D:\AI-Workspace\KneeUp-main`.

## Existing Project Structure & Reviewed Files
All required Phase 02B documents (`research/phase-02b/00_READ_ME_FIRST.md` through `11_Executive_Summary_CN.md`), `README.md`, `package.json`, and all 9 Research Lab files (`lab/index.html`, `lab/lab.css`, `lab/data.js`, `lab/model.js`, `lab/run.js`, `lab/ui.js`, `lab/test.mjs`, `lab/browser.mjs`, `lab/serve.mjs`) were inspected prior to editing.

Historical Phase 01 literature report (approx. 40 studies) and original ChatGPT/Codex transcripts are **not present** in this workspace. No contents of missing reports were fabricated.

## Existing Architecture & Data Interfaces
- **Static ES-module web application:** No build step required for serving the site or Research Lab.
- **V1 baseline (`js/ai/assist-engine.js`, wrapped in `lab/data.js`):**
  - Activity constants: `flat=10`, `standup=25`, `uphill=35`, `stairs=30`, `downhill=20`.
  - Computes `raw = base + 3*D(SI,10,5) + 2*D(fatigue,60,10)`, caps to `[0, 50]`, applies `slewLimit` (`10 pp/s`, `dt` clamped to `[0, 1] s`).
  - Does not consume `pose_confidence`, `movement_phase`, angular velocity, pressure, or EMG.
- **V1 Common & V2 Candidate (`lab/model.js`, `lab/run.js`):**
  - `motion()` requires both knees present, within `[0, 180]`, `pose_confidence` in `[0.55, 1]`, `|L-R| <= 32°`, `dt <= 350 ms`, raw speed `<= 350 °/s`. Otherwise emits `UNKNOWN` phase, `null` angular velocities, and a `pose_issue`.
  - `feedback()` validates bilateral pressures in `[0, 1]`, `timestamp - pressure_time <= 300 ms`, `|pL-pR| <= 0.22`, optional reference tracking error `<= 0.24`, and freeze heuristic (`>= 600 ms`).
  - `decision()` produces `ACCEPT`, `HOLD`, `ABSTAIN`, or latched `STOP_SIMULATION` (software research states, not medical safety guarantees).
- **Supported imports (`lab/data.js`):** UTF-8 JSON array, `{version, config, rows}` object, CSV, or `.jsonl` BLE packet log.
  - Required fields: `session_id`, `trial_id`, `source_id`, `clock`, `data_origin`, `timestamp` (non-negative strictly increasing ms), `raw_time`, `activity`, `left_knee_angle`, `right_knee_angle`.
  - Formula-injection guard rejects string identifiers starting with `=`, `+`, `@`, `-`, or whitespace.
  - `data_origin` enum includes `public_real`, `camera_real`, `hardware_real`, `synthetic`, `simulation`, `original_project`.
  - `emg` is accepted only when `data_origin` is `public_real` or `hardware_real` with a valid `emg_unit`.
  - `lab/ui.js` defaults imported files without `config` to `{virtual: false}` so missing pressure is not silently simulated.

## Documentation vs Implementation Discrepancies Noted
1. **`subject_id` and `pressure_single` dropped from top-level `clean` row in `lab/run.js`:** `04_Data_Schema.md` documents `subject_id` and `pressure_single`, and `lab/data.js` validates them, but pre-03A `lab/run.js` did not copy them out of `row.input` onto the top-level row object. (Addressed minimally in Phase 03A.)
2. **`read()` dropped `doc.provenance`:** Pre-03A `lab/data.js` `read()` returned only `{inputs, config}`. (Extended minimally in Phase 03A.)
3. **`lab/data.js` `numbers` list omitted derived/source-audit columns:** Optional numeric columns such as `derived_left_angular_velocity` would have stayed strings on CSV re-import. (Extended minimally in Phase 03A.)
4. **`lab/serve.mjs` MIME types and path allowlist:** Pre-03A `serve.mjs` did not include `.csv` and only allowed `/lab|vendor|css|js|assets|meniscus/`. (Extended minimally in Phase 03A for read-only `/data/processed/` local preview.)
5. **Default `run(inputs, undefined)` vs `lab/ui.js`:** Calling `run(inputs)` in Node without explicit `{virtual: false}` uses `defaults.virtual = true`, which attaches simulated brace pressure to a CSV lacking `config`. Callers must explicitly pass `{virtual: false}` when auditing measured-only trials.
6. **Baseline `lab/test.mjs` vs `npm test`:** `npm test` requires `jsqr` in `node_modules/` (absent in ZIP extract), whereas `node --test lab/test.mjs`, `node js/ai/assist-engine.test.mjs`, and `node js/ai/pose-engine.test.mjs` run with zero npm installs.

## Baseline Test Results (Pre-Modification)
- `node --test lab/test.mjs`: **25 passed, 0 failed, 0 skipped**.
- `node js/ai/assist-engine.test.mjs`: **72 passed, 0 failed** (expected Node `ExperimentalWarning: localStorage`).
- `node js/ai/pose-engine.test.mjs`: **38 passed, 0 failed**.
- `node scripts/sync-site-address.mjs --check`: **Failed** (`ERR_MODULE_NOT_FOUND: jsqr`, no `node_modules/`).
