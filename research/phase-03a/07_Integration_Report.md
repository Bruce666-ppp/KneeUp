# 07 — Research Lab Integration Report

## Integration Principles
- Preserved the existing visual design, navigation, synthetic squat generator, camera pose workflow, and V1 / V1 Common / V2 decision logic **unchanged**.
- `lab/model.js` and `js/ai/*` were **not modified**. No thresholds were tuned or weakened.
- All new UI labels are English (matching existing Research Lab convention and `lab/browser.mjs` `english()` check).

## Minimal Changes Made
1. **`lab/data.js`:**
   - Added optional Phase 03A numeric audit/derived columns (`derived_left_angular_velocity`, `derived_right_angular_velocity`, `source_knee_angle_l_deg`, `source_knee_angle_r_deg`, `source_knee_velocity_l_deg_s`, `source_knee_velocity_r_deg_s`, `source_activity_flag_l`, `source_activity_flag_r`) to `numbers` so CSV round-trips preserve numeric types.
   - Extended `read()` to return `{inputs, config, provenance: doc.provenance ?? null}`.
2. **`lab/run.js`:**
   - Passed optional `subject_id`, `pressure_single`, `derived_left_angular_velocity`, `derived_right_angular_velocity`, `source_activity_flag_l`, and `source_activity_flag_r` through `clean` so exported/displayed rows retain provenance and separation without modifying `v1`, `v1_common`, or `v2`.
3. **`lab/serve.mjs`:**
   - Added `.csv: 'text/csv'` MIME type.
   - Allowed read-only serving of `/data/processed/` so local preview can fetch the converted CC BY 4.0 trial while `/data/raw/` remains blocked (`404`).
4. **`lab/index.html` & `lab/lab.css`:**
   - Added one button: `Load Public Trial (CC BY 4.0)` (`#public-trial`).
   - Added one unobtrusive provenance bar: `#trial-meta` (hidden for synthetic/camera modes, visible when `public_real` or provenance metadata is loaded).
5. **`lab/ui.js`:**
   - Preserved `trialProvenance` across `Run with Settings` / settings import; cleared it on synthetic demo, camera capture, or `.jsonl` import.
   - Wired `#public-trial` to fetch `../data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json` with a clear fallback error if missing (e.g., if deployed statically without `data/processed/`).
   - Updated `#trial-meta` to display: dataset name & license, subject/session/trial ID, duration & frame count, measured channels, derived channels, simulated channels (`none` vs `virtual brace pressure (software simulation)`), unavailable channels, and research limitations.
   - In the angular velocity chart, when `left_angular_velocity` / `right_angular_velocity` are `null` (because `motion()` legitimately withheld phase/velocity under `POSE_UNCERTAIN`) and `derived_*_angular_velocity` are present, plots the derived velocity as a dashed trace labeled `Derived Left` / `Derived Right`. Decision logic and `row.movement_phase` (`UNKNOWN`) remain completely untouched.

## Observed Behavior on `AB01/squats_1_0lbs` (Real Motion Replay)
- **With `virtual: false` (default on import):**
  - Knee angle plot shows 5 complete human bodyweight squat cycles (`~172°` standing down to `~32°` deep flexion), including genuine human asymmetry in Reps 4–5 (up to `25.62°` L/R difference).
  - `V1 Original`: `2501` frames, `609` level changes (`2923.2 / min` scaled from 12.5 s at 200 Hz, driven by real L/R asymmetry entering SI bands), `0` constraint violations.
  - `V1 Common`: `ABSTAIN` on `2501 / 2501` frames, `0` violations.
  - `V2 Candidate`: `ABSTAIN` on `2501 / 2501` frames (`POSE_UNCERTAIN`, `PRESSURE_MISSING`), `0` violations.
- **With `virtual: true` (manual user toggle for software-compatibility inspection):**
  - `data_origin` stays `public_real`; `pressure_source` becomes `simulation`; `#pressure` badge shows `SIMULATED PRESSURE`; `#trial-meta` updates `Simulated:` to `virtual brace pressure (software simulation)`.
  - `V2` still legitimately outputs `ABSTAIN` because `pose_confidence` remains `null`.

## Known UI Limitations
- The Research Lab chart viewport renders the latest `600` frames; at 200 Hz this equals a `3.0 s` sliding window (users can scrub across the full `12.50 s` trial using the seek slider).
- Static GitHub Pages deployments without `data/processed/` will not serve the one-click trial URL; users can still download, convert, and import locally via **Import Data or Settings**.
