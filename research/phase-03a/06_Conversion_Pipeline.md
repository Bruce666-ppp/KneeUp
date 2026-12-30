# 06 — Conversion Pipeline

## Overview
`scripts/convert_public_trial.py` converts a Scherpereel et al. (2023) `ProcessedData` trial directory into KneeUp Research Lab schema v2 CSV and JSON artifacts plus a machine-readable provenance manifest.

- **Dependencies:** Python `3.12+` standard library only (`argparse`, `csv`, `hashlib`, `json`, `math`, `os`, `sys`, `typing`). Zero third-party packages required.
- **Determinism:** No wall-clock timestamps, random values, or locale-dependent sorting are written into output artifacts. Repeated runs produce byte-identical JSON, CSV, and provenance files.

## Field Mapping & Unit Conversion
| Source Field | KneeUp Field | Transformation | Status |
|---|---|---|---|
| `time` (s) | `timestamp` (ms) | `round((t - t0) * 1000, 6)` (strictly increasing, >= 0) | Derived time offset |
| `time` (s) | `raw_time` (s) | Preserved unchanged (`clock = "opensim_trial_s_to_ms"`) | Measured |
| `knee_angle_l` (deg) | `source_knee_angle_l_deg` | Preserved unchanged (negative = flexion) | Measured |
| `knee_angle_r` (deg) | `source_knee_angle_r_deg` | Preserved unchanged (negative = flexion) | Measured |
| `knee_angle_l/r` (deg) | `left_knee_angle`, `right_knee_angle` | `180.0 + source_deg` (interior angle, 180° = straight) | Derived transform |
| `left_knee_angle`, `right_knee_angle` | `derived_left_angular_velocity`, `derived_right_angular_velocity` | First-order backward finite difference `(theta[i]-theta[i-1])/dt_s`; `null` at frame 0 or if either endpoint missing | Derived |
| `knee_velocity_l/r` (deg/s) | `source_knee_velocity_l_deg_s`, `source_knee_velocity_r_deg_s` | Preserved as reference only (due to `readme.txt` discrepancy) | Derived (source) |
| `activity_flag.left/right` | `source_activity_flag_l`, `source_activity_flag_r` | Binary `0`/`1` preserved unchanged; NOT mapped to 4-class phase | Measured / mask |
| — | `pose_confidence` | Always `null` (never fabricated as `1.0`) | Unavailable |
| — | `pressure_left`, `pressure_right`, `pressure_single`, `pressure_time`, `pressure_unit` | Always `null` (`pressure_source: "none"`); GRF strictly excluded | Unavailable |
| `emg.csv` (16 ch, V, 2000 Hz) | Excluded from frame rows; checksummed in provenance | Not collapsed to a single scalar | Measured external |
| `grf.csv` (N, 200 Hz) | Excluded from frame rows; checksummed in provenance | Never treated as pneumatic brace pressure | Measured external |
| `imu_real.csv` (49 cols, 200 Hz) | Excluded from frame rows; checksummed in provenance | Not consumed by V1/V2 schema | Measured external |

## Validation Rules Enforced
- Rejects unsupported activity codes (outside `flat`, `standup`, `uphill`, `stairs`, `downhill`).
- Rejects unsupported angle units (only `deg` accepted) and unknown conventions.
- Rejects `opensim_neg_flexion` if measured maximum left knee angle exceeds `+20°` (prevents silent sign-convention errors).
- Rejects missing required files/columns (`time`, `knee_angle_l`, `knee_angle_r`), duplicate CSV headers, non-finite numbers (`NaN`, `Inf`), non-numeric strings, duplicate timestamps, and non-monotonic timestamps.
- Preserves blank/missing optional angle cells as `null` / `""` with **no silent interpolation**; derived angular velocity is also `null` adjacent to any missing endpoint.

## Execution Command
```powershell
& "C:\Users\Lenovo\AppData\Local\Programs\Python\Python312\python.exe" scripts/convert_public_trial.py `
  --input-dir data/raw/scherpereel/AB01/squats_1_0lbs `
  --subject AB01 `
  --trial squats_1_0lbs `
  --session scherpereel-v1 `
  --activity standup `
  --angle-unit deg `
  --angle-convention opensim_neg_flexion `
  --out-dir data/processed/scherpereel
```

Optional flags: `--downsample-step N` (default `1` = native 200 Hz) and `--max-rows N` (default `None` = full trial).

## Verified Output Checksums
- `AB01_squats_1_0lbs_kneeup.json`: `2,433,447` bytes, SHA-256 `b31c029f99fbbbbf1a3948d0b220b3d91a0c67ff71c308f5549962e444f3c6c6`
- `AB01_squats_1_0lbs_kneeup.csv`: `654,730` bytes, SHA-256 `dba76a694a6aa3a6fb8e871a7a4331ff259d4d04f23e8e6d3f11ea071d845655`
- Repeated consecutive executions matched bit-for-bit.
