# 09 — Research Limitations

## Scientific & Clinical Limitations
1. **Single healthy young-adult pilot trial:** `AB01/squats_1_0lbs` represents one healthy adult (`78.9 kg`; cohort mean age `21.8 ± 3.2 yr`). It cannot generalize to middle-aged/older adults, osteoarthritis, post-surgical rehabilitation, or impaired populations.
2. **Not real pneumatic-brace operation:** No pneumatic knee brace, air pump, valve, or chamber pressure sensor was recorded in any audited public dataset. Force-plate GRF (`grf.csv`) and plantar insoles measure foot-ground contact forces, **not** pneumatic brace chamber pressure.
3. **No clinical or superiority claims:** KneeUp V2 abstaining on missing inputs confirms software constraint behavior only; it does not demonstrate clinical efficacy, patient benefit, medical safety, or superiority over V1.
4. **No independent optimal-assistance ground truth:** Neither Scherpereel nor the other audited candidates specify a ground-truth optimal pneumatic assistance level (`0–50` software scale).
5. **No 4-class movement-phase ground truth in pilot trial:** `activity_flag.csv` provides only a binary active/inactive trial mask (`0`/`1`), not `STANDING`, `DESCENDING`, `HOLDING`, or `ASCENDING` labels. Accuracy cannot be evaluated against V2-generated labels or binary flags.

## Technical & Dataset Limitations
1. **Missing `pose_confidence`:** Optical motion capture / OpenSim IK does not emit MediaPipe-style keypoint visibility (`0–1`). Leaving it `null` honestly causes KneeUp `motion()` to output `UNKNOWN` and V2 to `ABSTAIN` on every frame.
2. **Source resampling hides raw clock drift:** Delsys EMG (`1259 Hz → 2000 Hz`) and IMU (`148.6 Hz → 200 Hz`) were resampled prior to repository publication. `ProcessedData.zip` cannot reveal native wireless packet jitter, drops, or inter-device drift.
3. **Source `velocity.csv` discrepancy:** `_velocity.csv` does not match raw first-order backward differencing of the sliced `_angle.csv` (`max diff = 35.50 °/s`).
4. **200 Hz chart window:** Existing Lab charts display the latest `600` frames (`3.0 s` at 200 Hz), although the full `12.50 s` (`2501`-frame) trial is stored, analyzed, and scrubbable.
5. **Multichannel EMG & IMU not yet integrated into Lab schema:** `emg.csv` (16 muscles, V) and `imu_real.csv` (8 sensors × 6 axes) are archived and checksummed locally, but V1/V2 do not consume them yet.
6. **Secondary repositories partially checked:** Baetens (`10.1038/s41597-026-08739-2`) files were not downloaded (license mirror discrepancy `CC BY 4.0` vs `CC0 1.0` flagged). MyPredict (`10.4121/20418720`) 4TU v2 API timed out during metadata check.
7. **Workspace tooling gaps:** No `.git` metadata (ZIP-extracted workspace), no `node_modules/` (`jsqr` missing for `sync-site-address.mjs --check`), and no local `playwright` package for automated headless Chrome verification during this session.
8. **Missing Phase 01 historical report:** The full Phase 01 literature report (~40 studies) and earlier ChatGPT/Codex logs are not in this workspace and were not fabricated.
