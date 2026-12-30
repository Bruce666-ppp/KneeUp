# 08 — Test Report

Test environment: Windows, Node.js `v26.13.1`, Python `3.12.10` (`C:\Users\Lenovo\AppData\Local\Programs\Python\Python312\python.exe`). Date: `2026-12-30`.

## Executed Automated Tests (148 Passed, 0 Failed)

| Command | Result | Coverage |
|---|---|---|
| `python.exe -m unittest discover -s scripts -p "test_*.py" -v` | **8 passed, 0 failed** (0.771 s) | Valid real-motion trial (`AB01/squats_1_0lbs`), deterministic SHA-256 conversion, missing optional modalities & blank angle preserved (no interpolation), missing required file/column, non-monotonic timestamps rejected, duplicate timestamps rejected, invalid unit/activity/convention rejected, invalid numeric values (`NaN`/`inf`/`abc`) rejected. |
| `node --test lab/test.mjs` | **25 passed, 0 failed, 0 skipped** (224.9 ms) | Existing Research Lab regression suite (baseline & post-modification identical). |
| `node --test lab/test-phase03a.mjs` | **5 passed, 0 failed** | `public_real` JSON provenance + legitimate `ABSTAIN` (2501/2501), CSV round-trip with `virtual: false`, `virtual: true` separation keeping `data_origin: 'public_real'` and `pose_confidence: null`, synthetic replay unchanged (241 frames, 234 ACCEPT / 7 ABSTAIN), `serve.mjs` serves `/data/processed/` (`200`) and blocks `/data/raw/` (`404`). Note: took ~30 s solely due to HTTP keep-alive socket draining on `server.close()`. |
| `node js/ai/assist-engine.test.mjs` | **72 passed, 0 failed** | Original V1 assist engine, sim source, BLE parser, voice parser. Expected Node `ExperimentalWarning: localStorage`. |
| `node js/ai/pose-engine.test.mjs` | **38 passed, 0 failed** | Original pose geometry, median buffer, symmetry, RepCounter, qualityScore, OneEuro filter. |

## Additional Static & Local HTTP Checks Executed
- `node --check lab/data.js`, `lab/run.js`, `lab/ui.js`, `lab/serve.mjs`: **all exit code 0**.
- English-only regex check (`/\p{Script=Han}/u`) across `lab/index.html`, `lab/ui.js`, `lab/data.js`, `lab/run.js`, `lab/lab.css`, `lab/serve.mjs`: **PASS (`ENGLISH_ONLY_OK`)**.
- Local HTTP probe against `serve(0)`:
  - `200 text/html /lab/`
  - `200 text/javascript /lab/ui.js`
  - `200 text/css /lab/lab.css`
  - `200 application/json /data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json`
  - `200 text/csv /data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.csv`
  - `404 /data/raw/scherpereel/AB01/squats_1_0lbs/AB01_squats_1_0lbs_angle.csv` (raw data blocked).
- Deterministic conversion check (two consecutive runs of `scripts/convert_public_trial.py`): **byte-identical SHA-256** for both JSON (`b31c029f99fbbbbf1a3948d0b220b3d91a0c67ff71c308f5549962e444f3c6c6`) and CSV (`dba76a694a6aa3a6fb8e871a7a4331ff259d4d04f23e8e6d3f11ea071d845655`).

## Checks NOT Executed (Documented Gaps)
- **`node scripts/sync-site-address.mjs --check` (part of `npm test`):** **Failed** at baseline and post-check with `ERR_MODULE_NOT_FOUND: Cannot find package 'jsqr'` because `node_modules/` is absent in this ZIP-extracted workspace. Not installed to avoid unnecessary dependency changes.
- **Automated headless browser check (`node lab/browser.mjs`):** **Not executed** because `playwright` is not installed locally (`ERR_MODULE_NOT_FOUND`). Proposed manual check once Playwright or a local browser is used:
  1. Run `node lab/serve.mjs` and open `http://127.0.0.1:7212/lab/`.
  2. Click **Load Public Trial (CC BY 4.0)**, verify `#trial-meta` displays CC BY 4.0 provenance, measured/derived/simulated/unavailable channels, and limitation notice.
  3. Confirm knee angle chart shows 5 squat cycles, derived velocity chart shows dashed trace, `V2 Decision` shows `ABSTAIN`, and console has zero errors.
  4. Scrub seek slider and click **Replay from Start**.
  5. Toggle **Virtual Pressure**, click **Run with Settings**, confirm `#pressure` turns to `SIMULATED PRESSURE` while `V2 Decision` remains `ABSTAIN`.
  6. Click **Generate Squat Sample**, confirm `#trial-meta` hides and synthetic demo works unchanged.

## Note on Scientific Validity
Passing software tests verifies deterministic conversion, schema/provenance handling, and constraint enforcement only. It does **not** prove algorithm superiority, clinical effectiveness, or hardware safety.
