# 05 — Temporal and Modality Audit

## Timestamp Audit (All 6 Source Files)
No nominal rate was assumed without inspecting actual sample intervals:

| File | Rows | Columns | `t_start` (s) | `t_end` (s) | Span (s) | Actual `dt` (s) | Unique `dt` values | Non-monotonic | Duplicates | Missing / NaN |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `activity_flag.csv` | 2,501 | 3 | 46.5 | 59.0 | 12.5 | `0.005` (200 Hz) | 1 | 0 | 0 | 0 |
| `angle.csv` | 2,501 | 13 | 46.5 | 59.0 | 12.5 | `0.005` (200 Hz) | 1 | 0 | 0 | 0 |
| `velocity.csv` | 2,501 | 13 | 46.5 | 59.0 | 12.5 | `0.005` (200 Hz) | 1 | 0 | 0 | 0 |
| `imu_real.csv` | 2,501 | 49 | 46.5 | 59.0 | 12.5 | `0.005` (200 Hz) | 1 | 0 | 0 | 0 |
| `grf.csv` | 2,501 | 13 | 46.5 | 59.0 | 12.5 | `0.005` (200 Hz) | 1 | 0 | 0 | 0 |
| `emg.csv` | 25,001 | 17 | 46.5 | 59.0 | 12.5 | `0.0005` (2000 Hz) | 1 | 0 | 0 | 0 |

- Maximum absolute timestamp difference between `angle.csv` and `velocity.csv`, `activity_flag.csv`, and `grf.csv`: **`0.0 s`** (exact grid alignment).
- Converted KneeUp `timestamp`: `round((t - 46.5) * 1000, 6)` -> strictly increasing `0, 5, 10, ..., 12500 ms`.
- **Sampling-rate provenance caveat:** Per dataset `readme.txt` and publication, Delsys EMG was natively acquired at **1259 Hz** and upsampled to 2000 Hz, and Delsys IMU was natively acquired at **148.6 Hz** and resampled to 200 Hz. Thus uniform `dt` in the published CSVs reflects repository post-processing, not raw ADC clock jitter. No raw-clock drift audit is possible from `ProcessedData.zip` alone.

## Modality & Unit Verification
| Channel Group | Source File | Unit | Classification | Key Observations |
|---|---|---|---|---|
| `knee_angle_l`, `knee_angle_r` | `angle.csv` | deg | **Measured** (OpenSim IK) | **Actual sign convention: negative = flexion** (`L: -143.10° to -4.40°`, `R: -147.79° to -9.91°`). Transformed via `180 + angle` -> KneeUp interior angle (`L: 36.90° to 175.60°`, `R: 32.21° to 170.09°`). |
| `left_knee_angle`, `right_knee_angle` | Converted output | deg | **Derived** (offset transform) | Genuine human L/R asymmetry reaches **25.62°** during Rep 5 (still below KneeUp `maxDiff = 32°`). |
| `derived_*_angular_velocity` | Converted output | deg/s | **Derived** (backward finite diff) | `(theta[i] - theta[i-1]) / dt_s`; `null` at frame 0. Extension positive, matching KneeUp `motion()`. Max raw `|dθ/dt|`: `L = 320.75 °/s`, `R = 325.02 °/s` (both below `maxSpeed = 350 °/s`). |
| `source_knee_velocity_*` | `velocity.csv` | deg/s | **Derived (source-supplied)** | **Audit discrepancy vs `readme.txt`** — see below. |
| `activity_flag` (`left`, `right`) | `activity_flag.csv` | binary `0/1` | **Measured / annotated mask** | Identical on both sides (`1471/2501` active frames). Identifies 5 squat reps: `[48.885–50.195]`, `[50.720–52.000]`, `[52.550–54.035]`, `[54.435–56.045]`, `[56.370–58.040] s`. **Not** a 4-class movement-phase label. |
| `emg` (16 muscles) | `emg.csv` | V | **Measured (external only)** | `LTA, RTA, LRF, RRF, LBF, RBF, LGMED, RGMED, LMGAS, RMGAS, LVL, RVL, LGRAC, RGRAC, LGMAX, RGMAX`. E.g. `LTA`: `[-0.000910, +0.001127] V`. Not collapsed into a fabricated scalar `emg`. |
| `imu_real` (8 sensors × 6 axes) | `imu_real.csv` | m/s², deg/s | **Measured (external only)** | Not consumed by current V1/V2 schema. |
| `grf` (force plates) | `grf.csv` | N | **Measured (external only)** | Mean total vertical GRF = **`774.8 N`** vs `AB01` weight `78.9 kg × 9.81 m/s² = 774.0 N` (**0.1% match**). **NEVER mapped to pneumatic brace chamber pressure.** |
| `pose_confidence` | — | — | **Unavailable** | Absent in optical mocap / OpenSim IK; left `null`. |
| `pressure_left`, `pressure_right`, `pressure_single` | — | — | **Unavailable** | No pneumatic brace hardware present; left `null`, `pressure_source: "none"`. |
| 4-class `movement_phase` labels | — | — | **Unavailable** | No ground-truth `STANDING/DESCENDING/HOLDING/ASCENDING` labels. |

## Discrepancy Found: `velocity.csv` vs `readme.txt`
Scherpereel `readme.txt` states:
> `_velocity.csv: Joint velocities computed using first-order backward finite differencing of _angle data at 200 Hz (deg/s).`

However, direct comparison on `AB01_squats_1_0lbs` shows:
- Row 0 (`t = 46.5 s`) already contains a non-zero velocity (`knee_velocity_l = 37.2215 °/s`).
- `max |v[i] - backward_diff(angle)| = 35.5043 °/s` (mean `1.6302 °/s`).
- `max |v[i] - central_diff(angle)| = 17.7363 °/s` (mean `0.7197 °/s`).
- Shift tests (`s = -3..+3`) did not yield exact zero error.

This indicates `_velocity.csv` was likely computed on a longer unsliced recording and/or with smoothing/filtering rather than raw backward differencing of the sliced `_angle.csv`. Therefore, the KneeUp conversion pipeline computes its own explicitly documented backward finite difference (`derived_left_angular_velocity`, `derived_right_angular_velocity`) and retains `source_knee_velocity_*` only as a separate reference column.
