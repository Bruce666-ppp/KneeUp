#!/usr/bin/env python3
"""Reproducible converter for public human-motion datasets into KneeUp Lab schema v2.

Uses Python 3.12+ standard library only (zero external dependencies).
Currently supports Scherpereel et al. (2023) ProcessedData CSV trials
(DOI: 10.1038/s41597-023-02840-6, archive DOI: 10.35090/gatech/70296, CC BY 4.0).

Scientific guardrails enforced by this script:
- Preserves measured source observations separately from derived features.
- Never fabricates pose_confidence (left null when absent in source).
- Never treats ground reaction force (GRF) or plantar pressure as brace chamber pressure.
- Never collapses multichannel EMG (V) into a fabricated scalar channel.
- Never generates ground-truth movement phases or assistance labels from V2 rules.
- Rejects non-monotonic timestamps, duplicate timestamps, invalid units, and non-finite numbers.
- Performs no silent interpolation or undocumented resampling.
- Deterministic output: identical inputs and flags produce byte-identical CSV/JSON outputs.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import os
import sys
from typing import Any, Dict, List, Optional, Tuple

SUPPORTED_ACTIVITIES = ("flat", "standup", "uphill", "stairs", "downhill")
SUPPORTED_ANGLE_CONVENTIONS = (
    "opensim_neg_flexion",
    "opensim_pos_flexion",
    "interior_deg",
)


class ConversionError(ValueError):
    """Raised when source data violates KneeUp schema or integrity constraints."""


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def parse_finite_float(raw: Any, field: str, row_idx: int, allow_empty: bool = False) -> Optional[float]:
    if raw is None:
        if allow_empty:
            return None
        raise ConversionError(f"Row {row_idx}: missing required value in '{field}'")
    s = str(raw).strip()
    if s == "":
        if allow_empty:
            return None
        raise ConversionError(f"Row {row_idx}: empty required value in '{field}'")
    try:
        v = float(s)
    except ValueError as exc:
        raise ConversionError(f"Row {row_idx}: invalid numeric value '{s}' in '{field}'") from exc
    if not math.isfinite(v):
        raise ConversionError(f"Row {row_idx}: non-finite numeric value '{s}' in '{field}'")
    return v


def convert_knee_angle(raw_deg: Optional[float], convention: str) -> Optional[float]:
    if raw_deg is None:
        return None
    if convention == "opensim_neg_flexion":
        # Scherpereel OpenSim Gait2392 CSV convention: 0 deg = straight leg, negative = flexion.
        # KneeUp interior angle convention: 180 deg = straight leg, smaller = flexion.
        return 180.0 + raw_deg
    if convention == "opensim_pos_flexion":
        return 180.0 - raw_deg
    if convention == "interior_deg":
        return raw_deg
    raise ConversionError(f"Unsupported angle convention: {convention}")


def load_csv_rows(path: str) -> Tuple[List[str], List[Dict[str, str]]]:
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if not reader.fieldnames:
            raise ConversionError(f"CSV file has no header: {path}")
        if len(set(reader.fieldnames)) != len(reader.fieldnames):
            raise ConversionError(f"CSV file has duplicate header columns: {path}")
        return list(reader.fieldnames), list(reader)


def validate_timestamps(times_s: List[float], label: str) -> Dict[str, Any]:
    if not times_s:
        raise ConversionError(f"{label}: no timestamp rows found")
    dts_ms: List[float] = []
    for i in range(1, len(times_s)):
        dt = (times_s[i] - times_s[i - 1]) * 1000.0
        if dt == 0.0:
            raise ConversionError(f"{label}: duplicate timestamp at row {i} ({times_s[i]} s)")
        if dt < 0.0:
            raise ConversionError(
                f"{label}: non-monotonic timestamp at row {i} ({times_s[i]} s < {times_s[i-1]} s)"
            )
        dts_ms.append(round(dt, 6))
    unique_dts = sorted(set(dts_ms))
    mean_dt = sum(dts_ms) / len(dts_ms) if dts_ms else 0.0
    return {
        "row_count": len(times_s),
        "t_start_s": times_s[0],
        "t_end_s": times_s[-1],
        "span_s": round(times_s[-1] - times_s[0], 6),
        "dt_min_ms": min(dts_ms) if dts_ms else None,
        "dt_max_ms": max(dts_ms) if dts_ms else None,
        "dt_mean_ms": round(mean_dt, 6) if dts_ms else None,
        "effective_hz": round(1000.0 / mean_dt, 4) if mean_dt > 0 else None,
        "unique_dt_ms_count": len(unique_dts),
        "unique_dt_ms_sample": unique_dts[:10],
        "non_monotonic_count": 0,
        "duplicate_count": 0,
    }


def round6(v: Optional[float]) -> Optional[float]:
    return None if v is None else round(v, 6)


def csv_cell(v: Any) -> str:
    if v is None:
        return ""
    if isinstance(v, (dict, list)):
        s = json.dumps(v, ensure_ascii=True, separators=(",", ":"))
    else:
        s = str(v)
    return '"' + s.replace('"', '""') + '"'


def write_kneeup_csv(path: str, rows: List[Dict[str, Any]]) -> None:
    keys: List[str] = []
    seen = set()
    for r in rows:
        for k in r.keys():
            if k not in seen:
                seen.add(k)
                keys.append(k)
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(",".join(keys) + "\r\n")
        for r in rows:
            f.write(",".join(csv_cell(r.get(k)) for k in keys) + "\r\n")


def convert_trial(
    input_dir: str,
    subject_id: str,
    trial_id: str,
    session_id: str,
    activity: str,
    angle_unit: str,
    angle_convention: str,
    out_dir: str,
    dataset_name: str = "Scherpereel et al. (2023) Lower-Limb Biomechanics Dataset",
    dataset_doi: str = "10.1038/s41597-023-02840-6",
    archive_doi: str = "10.35090/gatech/70296",
    license_id: str = "CC-BY-4.0",
    allow_missing_angles: bool = True,
    max_rows: Optional[int] = None,
    downsample_step: int = 1,
) -> Dict[str, Any]:
    if activity not in SUPPORTED_ACTIVITIES:
        raise ConversionError(f"Unsupported activity code '{activity}'. Expected one of {SUPPORTED_ACTIVITIES}")
    if angle_unit != "deg":
        raise ConversionError(f"Unsupported angle unit '{angle_unit}'. Only 'deg' is supported.")
    if angle_convention not in SUPPORTED_ANGLE_CONVENTIONS:
        raise ConversionError(f"Unsupported angle convention '{angle_convention}'. Expected one of {SUPPORTED_ANGLE_CONVENTIONS}")
    if downsample_step < 1:
        raise ConversionError("downsample_step must be >= 1")

    prefix = f"{subject_id}_{trial_id}"
    angle_path = os.path.join(input_dir, f"{prefix}_angle.csv")
    if not os.path.isfile(angle_path):
        raise ConversionError(f"Required angle CSV not found: {angle_path}")

    angle_header, angle_rows = load_csv_rows(angle_path)
    required_cols = ("time", "knee_angle_l", "knee_angle_r")
    for col in required_cols:
        if col not in angle_header:
            raise ConversionError(f"Required column '{col}' missing from {angle_path}")

    # Optional aligned 200 Hz companion files (strictly same subject/trial)
    vel_path = os.path.join(input_dir, f"{prefix}_velocity.csv")
    flag_path = os.path.join(input_dir, f"{prefix}_activity_flag.csv")
    emg_path = os.path.join(input_dir, f"{prefix}_emg.csv")
    grf_path = os.path.join(input_dir, f"{prefix}_grf.csv")
    imu_path = os.path.join(input_dir, f"{prefix}_imu_real.csv")

    vel_map: Dict[float, Dict[str, str]] = {}
    flag_map: Dict[float, Dict[str, str]] = {}
    source_files_info: List[Dict[str, Any]] = [
        {
            "filename": os.path.basename(angle_path),
            "role": "primary_measured_kinematics",
            "included_in_kneeup_rows": True,
            "size_bytes": os.path.getsize(angle_path),
            "sha256": sha256_file(angle_path),
        }
    ]

    if os.path.isfile(vel_path):
        vh, vrows = load_csv_rows(vel_path)
        for col in ("time", "knee_velocity_l", "knee_velocity_r"):
            if col not in vh:
                raise ConversionError(f"Optional velocity file missing column '{col}': {vel_path}")
        for idx, r in enumerate(vrows):
            t = parse_finite_float(r["time"], "time", idx)
            assert t is not None
            vel_map[round(t, 9)] = r
        source_files_info.append({
            "filename": os.path.basename(vel_path),
            "role": "source_derived_velocity_reference",
            "included_in_kneeup_rows": True,
            "size_bytes": os.path.getsize(vel_path),
            "sha256": sha256_file(vel_path),
        })

    if os.path.isfile(flag_path):
        fh, frows = load_csv_rows(flag_path)
        for col in ("time", "left", "right"):
            if col not in fh:
                raise ConversionError(f"Optional activity flag file missing column '{col}': {flag_path}")
        for idx, r in enumerate(frows):
            t = parse_finite_float(r["time"], "time", idx)
            assert t is not None
            flag_map[round(t, 9)] = r
        source_files_info.append({
            "filename": os.path.basename(flag_path),
            "role": "independent_binary_trial_activity_mask",
            "included_in_kneeup_rows": True,
            "size_bytes": os.path.getsize(flag_path),
            "sha256": sha256_file(flag_path),
        })

    for opt_path, role, note in (
        (emg_path, "measured_multichannel_emg_external", "16-channel sEMG in Volts at 2000 Hz (natively 1259 Hz upsampled); not collapsed to single scalar."),
        (grf_path, "measured_grf_external_NOT_brace_pressure", "Force-plate ground reaction force in Newtons; NEVER mapped to pneumatic brace chamber pressure."),
        (imu_path, "measured_imu_external", "Delsys accel (m/s^2) and gyro (deg/s) at 200 Hz (natively 148.6 Hz resampled); not consumed by current V1/V2 schema."),
    ):
        if os.path.isfile(opt_path):
            source_files_info.append({
                "filename": os.path.basename(opt_path),
                "role": role,
                "included_in_kneeup_rows": False,
                "note": note,
                "size_bytes": os.path.getsize(opt_path),
                "sha256": sha256_file(opt_path),
            })

    # Parse and validate raw timestamps BEFORE slicing/downsampling
    raw_times_s: List[float] = []
    for idx, r in enumerate(angle_rows):
        t = parse_finite_float(r["time"], "time", idx)
        assert t is not None
        raw_times_s.append(t)
    ts_audit = validate_timestamps(raw_times_s, os.path.basename(angle_path))

    # Sanity-check angle convention on non-null measured samples
    sample_l_vals = [
        parse_finite_float(r["knee_angle_l"], "knee_angle_l", i, allow_empty=allow_missing_angles)
        for i, r in enumerate(angle_rows)
    ]
    sample_r_vals = [
        parse_finite_float(r["knee_angle_r"], "knee_angle_r", i, allow_empty=allow_missing_angles)
        for i, r in enumerate(angle_rows)
    ]
    finite_l = [v for v in sample_l_vals if v is not None]
    finite_r = [v for v in sample_r_vals if v is not None]
    if convention_mismatch := (
        angle_convention == "opensim_neg_flexion"
        and finite_l
        and max(finite_l) > 20.0
    ):
        raise ConversionError(
            f"Angle convention 'opensim_neg_flexion' expects <= ~20 deg (flexion negative), "
            f"but found max left angle {max(finite_l)} deg."
        )
    del convention_mismatch

    # Select rows (deterministic stride; default 1 = full native 200 Hz)
    selected_indices = list(range(0, len(angle_rows), downsample_step))
    if max_rows is not None:
        selected_indices = selected_indices[:max_rows]

    t0_s = raw_times_s[selected_indices[0]]
    out_rows: List[Dict[str, Any]] = []
    missing_l = 0
    missing_r = 0
    prev_out_t_ms: Optional[float] = None
    prev_l: Optional[float] = None
    prev_r: Optional[float] = None

    for out_idx, src_idx in enumerate(selected_indices):
        r = angle_rows[src_idx]
        t_s = raw_times_s[src_idx]
        t_key = round(t_s, 9)
        t_ms = round((t_s - t0_s) * 1000.0, 6)
        if t_ms < 0:
            raise ConversionError(f"Output row {out_idx}: negative relative timestamp {t_ms}")
        if prev_out_t_ms is not None and t_ms <= prev_out_t_ms:
            raise ConversionError(f"Output row {out_idx}: non-increasing timestamp {t_ms} <= {prev_out_t_ms}")

        raw_l = sample_l_vals[src_idx]
        raw_r = sample_r_vals[src_idx]
        if raw_l is None:
            missing_l += 1
        if raw_r is None:
            missing_r += 1

        knee_l = convert_knee_angle(raw_l, angle_convention)
        knee_r = convert_knee_angle(raw_r, angle_convention)

        # Derived backward finite difference angular velocity (deg/s) on converted interior angle
        # (extension positive, matching KneeUp motion() sign convention).
        if prev_out_t_ms is not None:
            dt_s = (t_ms - prev_out_t_ms) / 1000.0
            dvel_l = (knee_l - prev_l) / dt_s if (knee_l is not None and prev_l is not None) else None
            dvel_r = (knee_r - prev_r) / dt_s if (knee_r is not None and prev_r is not None) else None
        else:
            dvel_l = None
            dvel_r = None

        vrow = vel_map.get(t_key)
        src_vel_l = parse_finite_float(vrow["knee_velocity_l"], "knee_velocity_l", src_idx, allow_empty=True) if vrow else None
        src_vel_r = parse_finite_float(vrow["knee_velocity_r"], "knee_velocity_r", src_idx, allow_empty=True) if vrow else None

        frow = flag_map.get(t_key)
        flag_l = int(parse_finite_float(frow["left"], "activity_flag.left", src_idx)) if frow else None
        flag_r = int(parse_finite_float(frow["right"], "activity_flag.right", src_idx)) if frow else None

        record: Dict[str, Any] = {
            "session_id": session_id,
            "subject_id": subject_id,
            "trial_id": trial_id,
            "source_id": f"scherpereel/{prefix}",
            "clock": "opensim_trial_s_to_ms",
            "data_origin": "public_real",
            "timestamp": t_ms,
            "raw_time": t_s,
            "activity": activity,
            "left_knee_angle": round6(knee_l),
            "right_knee_angle": round6(knee_r),
            # Honestly absent: optical motion capture / OpenSim IK does not emit MediaPipe visibility.
            "pose_confidence": None,
            # Honestly absent: no pneumatic brace chamber pressure exists in this dataset.
            "pressure_left": None,
            "pressure_right": None,
            "pressure_single": None,
            "pressure_time": None,
            "pressure_source": "none",
            "pressure_unit": None,
            # Separate derived fields (backward finite difference on converted angles).
            "derived_left_angular_velocity": round6(dvel_l),
            "derived_right_angular_velocity": round6(dvel_r),
            # Separate original measured / source-reference fields for full auditability.
            "source_knee_angle_l_deg": round6(raw_l),
            "source_knee_angle_r_deg": round6(raw_r),
            "source_knee_velocity_l_deg_s": round6(src_vel_l),
            "source_knee_velocity_r_deg_s": round6(src_vel_r),
            "source_activity_flag_l": flag_l,
            "source_activity_flag_r": flag_r,
        }
        out_rows.append(record)
        prev_out_t_ms = t_ms
        prev_l = knee_l
        prev_r = knee_r

    os.makedirs(out_dir, exist_ok=True)
    json_path = os.path.join(out_dir, f"{prefix}_kneeup.json")
    csv_path = os.path.join(out_dir, f"{prefix}_kneeup.csv")
    prov_path = os.path.join(out_dir, f"{prefix}_provenance.json")

    provenance: Dict[str, Any] = {
        "schema_version": "03a.1",
        "dataset_name": dataset_name,
        "dataset_doi": dataset_doi,
        "archive_doi": archive_doi,
        "license": license_id,
        "redistribution_permitted": True,
        "attribution": "Scherpereel, K., Molinaro, D., Inan, O., Shepherd, M., & Young, A. (2023). A human lower-limb biomechanics and wearable sensors dataset during cyclic and non-cyclic activities. Scientific Data, 10, 932. https://doi.org/10.1038/s41597-023-02840-6",
        "subject_id": subject_id,
        "session_id": session_id,
        "trial_id": trial_id,
        "activity_code_mapped": activity,
        "angle_unit_source": angle_unit,
        "angle_unit_output": "deg",
        "angle_convention_source": angle_convention,
        "angle_transform": (
            "kneeup_interior_deg = 180.0 + opensim_knee_angle_deg"
            if angle_convention == "opensim_neg_flexion"
            else "kneeup_interior_deg = 180.0 - opensim_knee_angle_deg"
            if angle_convention == "opensim_pos_flexion"
            else "identity"
        ),
        "velocity_derivation": "First-order backward finite difference on converted KneeUp interior angles: (theta[i] - theta[i-1]) / dt_s; null at index 0 or when either endpoint is null.",
        "downsample_step": downsample_step,
        "output_row_count": len(out_rows),
        "duration_ms": out_rows[-1]["timestamp"] if out_rows else 0,
        "missing_counts": {
            "left_knee_angle": missing_l,
            "right_knee_angle": missing_r,
            "pose_confidence": len(out_rows),
            "pressure_left": len(out_rows),
            "pressure_right": len(out_rows),
        },
        "channel_classification": {
            "measured": [
                "source_knee_angle_l_deg (OpenSim IK from Vicon optical mocap)",
                "source_knee_angle_r_deg (OpenSim IK from Vicon optical mocap)",
                "source_activity_flag_l (binary trial-activity mask, NOT 4-class phase)",
                "source_activity_flag_r (binary trial-activity mask, NOT 4-class phase)",
            ],
            "measured_external_not_merged": [
                "emg.csv (16 ch, V, 2000 Hz upsampled from 1259 Hz)",
                "imu_real.csv (Delsys accel m/s^2 & gyro deg/s, 200 Hz resampled from 148.6 Hz)",
                "grf.csv (force-plate GRF, N, 200 Hz — NOT pneumatic brace pressure)",
            ],
            "derived": [
                "left_knee_angle (180 + source_knee_angle_l_deg)",
                "right_knee_angle (180 + source_knee_angle_r_deg)",
                "derived_left_angular_velocity (backward finite diff, deg/s)",
                "derived_right_angular_velocity (backward finite diff, deg/s)",
                "source_knee_velocity_l_deg_s (dataset-supplied velocity CSV; see audit discrepancy)",
                "source_knee_velocity_r_deg_s (dataset-supplied velocity CSV; see audit discrepancy)",
            ],
            "simulated": [],
            "unavailable": [
                "pose_confidence (MediaPipe visibility proxy absent in optical mocap)",
                "pressure_left (no pneumatic brace chamber pressure sensor)",
                "pressure_right (no pneumatic brace chamber pressure sensor)",
                "pressure_single (no pneumatic brace chamber pressure sensor)",
                "4-class movement_phase ground-truth labels (STANDING/DESCENDING/HOLDING/ASCENDING)",
            ],
        },
        "limitations": [
            "Single healthy young adult trial (AB01); not representative of older adults or knee pathology.",
            "No pneumatic brace chamber pressure is recorded; GRF is excluded from brace pressure fields.",
            "No pose_confidence exists; KneeUp V2 legitimately reports POSE_UNCERTAIN and ABSTAIN.",
            "activity_flag is binary active/inactive only, not a 4-class movement-phase label.",
            "No independent ground-truth optimal assistance level exists.",
        ],
        "timestamp_audit_source": ts_audit,
        "source_files": source_files_info,
    }

    doc = {
        "version": 2,
        "config": {"virtual": False},
        "provenance": provenance,
        "rows": out_rows,
    }

    with open(json_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(doc, f, indent=2, ensure_ascii=True)
        f.write("\n")

    write_kneeup_csv(csv_path, out_rows)

    provenance["output_files"] = [
        {"filename": os.path.basename(json_path), "size_bytes": os.path.getsize(json_path), "sha256": sha256_file(json_path)},
        {"filename": os.path.basename(csv_path), "size_bytes": os.path.getsize(csv_path), "sha256": sha256_file(csv_path)},
    ]
    with open(prov_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(provenance, f, indent=2, ensure_ascii=True)
        f.write("\n")

    return provenance


def main(argv: Optional[List[str]] = None) -> int:
    parser = argparse.ArgumentParser(description="Convert a Scherpereel trial to KneeUp Research Lab schema v2.")
    parser.add_argument("--input-dir", required=True, help="Directory containing source CSV files.")
    parser.add_argument("--subject", required=True, help="Subject identifier, e.g. AB01.")
    parser.add_argument("--trial", required=True, help="Trial identifier, e.g. squats_1_0lbs.")
    parser.add_argument("--session", default="scherpereel-v1", help="Session identifier.")
    parser.add_argument("--activity", default="standup", choices=SUPPORTED_ACTIVITIES, help="KneeUp activity code.")
    parser.add_argument("--angle-unit", default="deg", help="Source knee angle unit (only 'deg' supported).")
    parser.add_argument(
        "--angle-convention",
        default="opensim_neg_flexion",
        choices=SUPPORTED_ANGLE_CONVENTIONS,
        help="Source knee angle sign/zero convention.",
    )
    parser.add_argument("--downsample-step", type=int, default=1, help="Keep every Nth row (default 1 = native 200 Hz).")
    parser.add_argument("--max-rows", type=int, default=None, help="Optional cap on exported rows.")
    parser.add_argument("--out-dir", required=True, help="Output directory for converted CSV/JSON and provenance.")
    args = parser.parse_args(argv)

    try:
        prov = convert_trial(
            input_dir=args.input_dir,
            subject_id=args.subject,
            trial_id=args.trial,
            session_id=args.session,
            activity=args.activity,
            angle_unit=args.angle_unit,
            angle_convention=args.angle_convention,
            out_dir=args.out_dir,
            downsample_step=args.downsample_step,
            max_rows=args.max_rows,
        )
    except ConversionError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1

    print(json.dumps({
        "status": "ok",
        "rows": prov["output_row_count"],
        "duration_ms": prov["duration_ms"],
        "outputs": prov["output_files"],
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
