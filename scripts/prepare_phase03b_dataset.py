#!/usr/bin/env python3
"""Batch convert, audit, and build browser-ready bundles for Phase 03B (36 Scherpereel trials).

Uses the frozen scripts/convert_public_trial.py without modifying it.
Preserves FULL native 200 Hz outputs in data/processed/scherpereel_03b/ for formal benchmarks.
Also emits lightweight 50 Hz replay JSONs (explicit downsample_step=4) in data/benchmark/trials_50hz/
for snappy lazy-loaded GitHub Pages static preview.
"""

from __future__ import annotations

import csv
import hashlib
import json
import math
import os
import statistics
import sys
from typing import Any, Dict, List

sys.path.insert(0, os.path.dirname(__file__))
import convert_public_trial as conv  # frozen Phase 03A converter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
RAW_ROOT = os.path.join(ROOT, "data", "raw", "scherpereel")
PROC_ROOT = os.path.join(ROOT, "data", "processed", "scherpereel_03b")
WEB_TRIALS_ROOT = os.path.join(ROOT, "data", "benchmark", "trials_50hz")
DL_MANIFEST = os.path.join(ROOT, "data", "manifests", "download_manifest_03b.json")
TRIAL_MANIFEST_CSV = os.path.join(ROOT, "data", "manifests", "trial_manifest_03b.csv")
QUALITY_JSON = os.path.join(ROOT, "data", "benchmark", "dataset_quality_03b.json")

DEV_SUBJECTS = {"AB01", "AB02", "AB03", "AB05"}
HOLDOUT_SUBJECTS = {"AB06", "AB07", "AB08", "AB09", "AB10", "AB11", "AB12", "AB13"}

# Official published subject masses from Scherpereel readme.txt (kg)
SUBJECT_MASS_KG = {
    "AB01": 78.9, "AB02": 82.2, "AB03": 113.5, "AB05": 71.5,
    "AB06": 79.1, "AB07": 62.3, "AB08": 87.6, "AB09": 84.1,
    "AB10": 67.5, "AB11": 65.1, "AB12": 64.0, "AB13": 67.6,
}


def classify_task(trial_id: str) -> Dict[str, str]:
    if trial_id.startswith("squats_"):
        if trial_id.endswith("_0lbs"):
            return {"activity_group": "squats", "loading": "0lbs", "kneeup_activity": "standup"}
        if trial_id.endswith("_25lbs"):
            return {"activity_group": "squats", "loading": "25lbs", "kneeup_activity": "standup"}
    if trial_id.startswith("sit_to_stand_") and trial_id.endswith("_short-noarm"):
        return {"activity_group": "sit_to_stand", "loading": "bodyweight_short_noarm", "kneeup_activity": "standup"}
    return {"activity_group": "other", "loading": "unknown", "kneeup_activity": "standup"}


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def analyze_cycles(rows: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Extract contiguous active segments from binary source_activity_flag_l (OR right)."""
    durations = []
    in_seg = False
    t_start = None
    for r in rows:
        fl = r.get("source_activity_flag_l")
        fr = r.get("source_activity_flag_r")
        active = (fl == 1) or (fr == 1)
        if active and not in_seg:
            in_seg = True
            t_start = r["timestamp"]
        elif not active and in_seg:
            in_seg = False
            durations.append((r["timestamp"] - t_start) / 1000.0)
    if in_seg and t_start is not None:
        durations.append((rows[-1]["timestamp"] - t_start) / 1000.0)
    return {
        "cycle_count": len(durations),
        "cycle_durations_s": [round(d, 3) for d in durations],
        "cycle_duration_mean_s": round(statistics.mean(durations), 3) if durations else None,
        "cycle_duration_median_s": round(statistics.median(durations), 3) if durations else None,
    }


def percentile(vals: List[float], p: float) -> float:
    s = sorted(vals)
    idx = (len(s) - 1) * p / 100.0
    lo = math.floor(idx)
    hi = math.ceil(idx)
    return s[lo] + (s[hi] - s[lo]) * (idx - lo)


def main() -> int:
    with open(DL_MANIFEST, "r", encoding="utf-8") as f:
        dl = json.load(f)

    # Group files by (subject_id, trial_id)
    groups: Dict[tuple, List[Dict[str, Any]]] = {}
    for rec in dl["files"]:
        groups.setdefault((rec["subject_id"], rec["trial_id"]), []).append(rec)

    os.makedirs(PROC_ROOT, exist_ok=True)
    os.makedirs(WEB_TRIALS_ROOT, exist_ok=True)

    manifest_rows = []
    web_index_trials = []
    quality_details = []
    total_frames = 0
    total_duration_s = 0.0

    for (subj, trial_id) in sorted(groups.keys()):
        recs = groups[(subj, trial_id)]
        meta = classify_task(trial_id)
        split = "dev" if subj in DEV_SUBJECTS else "holdout"
        in_dir = os.path.join(RAW_ROOT, subj, trial_id)
        out_dir = os.path.join(PROC_ROOT, subj)
        comp_bytes = sum(r["compressed_bytes"] for r in recs)
        uncomp_bytes = sum(r["uncompressed_bytes"] for r in recs)
        angle_sha = next((r["sha256"] for r in recs if r["filename"].endswith("_angle.csv")), "")

        try:
            prov = conv.convert_trial(
                input_dir=in_dir,
                subject_id=subj,
                trial_id=trial_id,
                session_id="scherpereel-03b-v1",
                activity=meta["kneeup_activity"],
                angle_unit="deg",
                angle_convention="opensim_neg_flexion",
                out_dir=out_dir,
                downsample_step=1,
            )
            full_json_path = os.path.join(out_dir, f"{subj}_{trial_id}_kneeup.json")
            with open(full_json_path, "r", encoding="utf-8") as f:
                doc = json.load(f)
            rows = doc["rows"]

            # Also emit lightweight 50 Hz replay JSON for static web lazy loading (explicit downsample_step=4)
            web_out_dir = os.path.join(WEB_TRIALS_ROOT, subj)
            os.makedirs(web_out_dir, exist_ok=True)
            web_rows = []
            prev_l = prev_r = prev_t = None
            for idx_src in range(0, len(rows), 4):
                r = dict(rows[idx_src])
                # Recompute backward finite difference at 50 Hz step cleanly
                if prev_t is not None:
                    dt_s = (r["timestamp"] - prev_t) / 1000.0
                    vl = (r["left_knee_angle"] - prev_l) / dt_s if (r["left_knee_angle"] is not None and prev_l is not None) else None
                    vr = (r["right_knee_angle"] - prev_r) / dt_s if (r["right_knee_angle"] is not None and prev_r is not None) else None
                else:
                    vl = vr = None
                r["derived_left_angular_velocity"] = None if vl is None else round(vl, 3)
                r["derived_right_angular_velocity"] = None if vr is None else round(vr, 3)
                # Trim verbose source columns from web bundle to keep static JSON compact (preserve core + audit essentials)
                keep = {
                    "session_id": r["session_id"],
                    "subject_id": r["subject_id"],
                    "trial_id": r["trial_id"],
                    "source_id": r["source_id"],
                    "clock": "opensim_trial_s_to_ms_50hz_ds4",
                    "data_origin": "public_real",
                    "timestamp": r["timestamp"],
                    "raw_time": r["raw_time"],
                    "activity": r["activity"],
                    "left_knee_angle": None if r["left_knee_angle"] is None else round(r["left_knee_angle"], 3),
                    "right_knee_angle": None if r["right_knee_angle"] is None else round(r["right_knee_angle"], 3),
                    "pose_confidence": None,
                    "pressure_left": None,
                    "pressure_right": None,
                    "pressure_time": None,
                    "pressure_source": "none",
                    "pressure_unit": None,
                    "derived_left_angular_velocity": r["derived_left_angular_velocity"],
                    "derived_right_angular_velocity": r["derived_right_angular_velocity"],
                    "source_activity_flag_l": r["source_activity_flag_l"],
                    "source_activity_flag_r": r["source_activity_flag_r"],
                }
                web_rows.append(keep)
                prev_t = r["timestamp"]
                prev_l = r["left_knee_angle"]
                prev_r = r["right_knee_angle"]

            web_doc = {
                "version": 2,
                "config": {"virtual": False},
                "provenance": {
                    "dataset_name": prov["dataset_name"],
                    "dataset_doi": prov["dataset_doi"],
                    "archive_doi": prov["archive_doi"],
                    "license": prov["license"],
                    "attribution": prov["attribution"],
                    "subject_id": subj,
                    "subject_mass_kg": SUBJECT_MASS_KG.get(subj),
                    "session_id": "scherpereel-03b-v1",
                    "trial_id": trial_id,
                    "activity_group": meta["activity_group"],
                    "loading_condition": meta["loading"],
                    "split": split,
                    "native_hz": 200,
                    "web_replay_hz": 50,
                    "downsample_step": 4,
                    "angle_convention_source": "opensim_neg_flexion",
                    "angle_transform": "kneeup_interior_deg = 180.0 + opensim_knee_angle_deg",
                    "source_angle_sha256": angle_sha,
                    "channel_classification": {
                        "directly_measured": ["EMG/IMU/GRF exist in archive (excluded from replay JSON; GRF is NOT brace pressure)"],
                        "mocap_derived_kinematics": ["left_knee_angle", "right_knee_angle (OpenSim IK, 180+deg)"],
                        "recomputed_features": ["derived_left_angular_velocity", "derived_right_angular_velocity"],
                        "source_annotations": ["source_activity_flag_l", "source_activity_flag_r (binary mask, NOT 4-class phase)"],
                        "simulated": [],
                        "missing": ["pose_confidence", "pressure_left", "pressure_right", "4-class movement_phase", "optimal assistance level"],
                    },
                },
                "rows": web_rows,
            }
            web_path = os.path.join(web_out_dir, f"{subj}_{trial_id}_50hz.json")
            with open(web_path, "w", encoding="utf-8", newline="\n") as f:
                json.dump(web_doc, f, separators=(",", ":"), ensure_ascii=True)
                f.write("\n")

            # Compute data quality stats on FULL NATIVE 200 Hz rows
            ls = [r["left_knee_angle"] for r in rows if r["left_knee_angle"] is not None]
            rs = [r["right_knee_angle"] for r in rows if r["right_knee_angle"] is not None]
            vls = [r["derived_left_angular_velocity"] for r in rows if r["derived_left_angular_velocity"] is not None]
            vrs = [r["derived_right_angular_velocity"] for r in rows if r["derived_right_angular_velocity"] is not None]
            diffs = [abs(r["left_knee_angle"] - r["right_knee_angle"]) for r in rows if r["left_knee_angle"] is not None and r["right_knee_angle"] is not None]
            cyc = analyze_cycles(rows)
            duration_s = round(prov["duration_ms"] / 1000.0, 3)
            total_frames += len(rows)
            total_duration_s += duration_s

            # Check natural KneeUp motion thresholds exceeded (>32 deg diff or >350 deg/s speed)
            side_conflict_frames = sum(1 for d in diffs if d > 32.0)
            speed_exceed_frames = sum(
                1 for r in rows
                if (r["derived_left_angular_velocity"] is not None and abs(r["derived_left_angular_velocity"]) > 350.0)
                or (r["derived_right_angular_velocity"] is not None and abs(r["derived_right_angular_velocity"]) > 350.0)
            )
            angle_oor_frames = sum(
                1 for r in rows
                if (r["left_knee_angle"] is not None and (r["left_knee_angle"] < 0 or r["left_knee_angle"] > 180))
                or (r["right_knee_angle"] is not None and (r["right_knee_angle"] < 0 or r["right_knee_angle"] > 180))
            )

            # Check velocity.csv vs recomputed backward difference discrepancy
            vel_diffs = []
            for i in range(1, len(rows)):
                dv = rows[i]["derived_left_angular_velocity"]
                sv = rows[i]["source_knee_velocity_l_deg_s"]
                if dv is not None and sv is not None:
                    vel_diffs.append(abs(dv - sv))

            # Deterministic SHA-256 note
            full_sha = sha256_file(full_json_path)

            q = {
                "subject_id": subj,
                "subject_mass_kg": SUBJECT_MASS_KG.get(subj),
                "trial_id": trial_id,
                "activity_group": meta["activity_group"],
                "loading": meta["loading"],
                "split": split,
                "rows_200hz": len(rows),
                "rows_50hz_web": len(web_rows),
                "duration_s": duration_s,
                "effective_hz": prov["timestamp_audit_source"]["effective_hz"],
                "dt_min_ms": prov["timestamp_audit_source"]["dt_min_ms"],
                "dt_max_ms": prov["timestamp_audit_source"]["dt_max_ms"],
                "non_monotonic": 0,
                "duplicates": 0,
                "missing_left_angle": prov["missing_counts"]["left_knee_angle"],
                "missing_right_angle": prov["missing_counts"]["right_knee_angle"],
                "knee_l_min": round(min(ls), 2),
                "knee_l_max": round(max(ls), 2),
                "knee_l_rom": round(max(ls) - min(ls), 2),
                "knee_r_min": round(min(rs), 2),
                "knee_r_max": round(max(rs), 2),
                "knee_r_rom": round(max(rs) - min(rs), 2),
                "vel_l_min": round(min(vls), 2),
                "vel_l_max": round(max(vls), 2),
                "vel_r_min": round(min(vrs), 2),
                "vel_r_max": round(max(vrs), 2),
                "asym_mean_deg": round(statistics.mean(diffs), 2),
                "asym_p95_deg": round(percentile(diffs, 95), 2),
                "asym_max_deg": round(max(diffs), 2),
                "side_conflict_gt32_frames": side_conflict_frames,
                "speed_gt350_frames": speed_exceed_frames,
                "angle_oor_frames": angle_oor_frames,
                "src_vel_vs_recomp_mean": round(statistics.mean(vel_diffs), 3) if vel_diffs else None,
                "src_vel_vs_recomp_max": round(max(vel_diffs), 3) if vel_diffs else None,
                **cyc,
                "full_json_sha256": full_sha,
                "web_json_relpath": os.path.relpath(web_path, ROOT).replace("\\", "/"),
                "web_json_bytes": os.path.getsize(web_path),
            }
            quality_details.append(q)

            manifest_rows.append({
                "subject_id": subj,
                "trial_id": trial_id,
                "activity_group": meta["activity_group"],
                "loading_condition": meta["loading"],
                "split": split,
                "duration_s": duration_s,
                "frames_200hz": len(rows),
                "sampling_hz": prov["timestamp_audit_source"]["effective_hz"],
                "available_modalities": "opensim_ik_knee_angles;source_velocity;binary_activity_flag",
                "missing_modalities": "pose_confidence;brace_chamber_pressure;4class_phase_labels;optimal_assist_label",
                "original_source": "Scherpereel_2023/SMARTech/ProcessedData.zip",
                "license": "CC-BY-4.0",
                "download_compressed_bytes": comp_bytes,
                "download_uncompressed_bytes": uncomp_bytes,
                "angle_sha256": angle_sha,
                "processed_json_sha256": full_sha,
                "conversion_status": "OK",
                "inclusion_status": "INCLUDED",
                "exclusion_reason": "",
            })

            web_index_trials.append({
                "id": f"{subj}__{trial_id}",
                "subject_id": subj,
                "subject_mass_kg": SUBJECT_MASS_KG.get(subj),
                "trial_id": trial_id,
                "activity_group": meta["activity_group"],
                "loading": meta["loading"],
                "split": split,
                "duration_s": duration_s,
                "frames_200hz": len(rows),
                "frames_50hz": len(web_rows),
                "knee_l_rom": q["knee_l_rom"],
                "knee_r_rom": q["knee_r_rom"],
                "asym_max_deg": q["asym_max_deg"],
                "cycle_count": q["cycle_count"],
                "path": q["web_json_relpath"],
                "bytes": q["web_json_bytes"],
                "available": ["OpenSim IK knee angles (L/R)", "Recomputed angular velocity", "Binary activity flag"],
                "missing": ["pose_confidence", "Pneumatic brace pressure", "4-class phase labels"],
            })
            print(f"OK {subj}/{trial_id:28s} | {len(rows):5d} f | {duration_s:5.2f} s | ROM L={q['knee_l_rom']:5.1f} R={q['knee_r_rom']:5.1f} | asymMax={q['asym_max_deg']:5.2f} | cyc={q['cycle_count']:2d} | >32°={side_conflict_frames} | >350°/s={speed_exceed_frames} | OOR={angle_oor_frames}")
        except Exception as exc:
            manifest_rows.append({
                "subject_id": subj,
                "trial_id": trial_id,
                "activity_group": meta["activity_group"],
                "loading_condition": meta["loading"],
                "split": split,
                "duration_s": "",
                "frames_200hz": "",
                "sampling_hz": "",
                "available_modalities": "",
                "missing_modalities": "",
                "original_source": "Scherpereel_2023/SMARTech/ProcessedData.zip",
                "license": "CC-BY-4.0",
                "download_compressed_bytes": comp_bytes,
                "download_uncompressed_bytes": uncomp_bytes,
                "angle_sha256": angle_sha,
                "processed_json_sha256": "",
                "conversion_status": "FAILED",
                "inclusion_status": "EXCLUDED",
                "exclusion_reason": str(exc),
            })
            print(f"FAIL {subj}/{trial_id}: {exc}")

    # Write trial manifest CSV
    os.makedirs(os.path.dirname(TRIAL_MANIFEST_CSV), exist_ok=True)
    with open(TRIAL_MANIFEST_CSV, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(manifest_rows[0].keys()))
        w.writeheader()
        w.writerows(manifest_rows)

    # Write quality report JSON
    summary_quality = {
        "dataset": "Scherpereel et al. (2023)",
        "paper_doi": "10.1038/s41597-023-02840-6",
        "archive_doi": "10.35090/gatech/70296",
        "license": "CC-BY-4.0",
        "subject_count": len(set(q["subject_id"] for q in quality_details)),
        "subjects_dev": sorted(DEV_SUBJECTS),
        "subjects_holdout": sorted(HOLDOUT_SUBJECTS),
        "trial_count_included": len(quality_details),
        "trial_count_excluded": sum(1 for m in manifest_rows if m["inclusion_status"] == "EXCLUDED"),
        "total_frames_200hz": total_frames,
        "total_duration_s": round(total_duration_s, 3),
        "total_duration_min": round(total_duration_s / 60.0, 2),
        "trials": quality_details,
    }
    with open(QUALITY_JSON, "w", encoding="utf-8", newline="\n") as f:
        json.dump(summary_quality, f, indent=2)
        f.write("\n")

    # Write compact web dataset index for Research Lab lazy loader
    web_index_path = os.path.join(ROOT, "data", "benchmark", "web_trial_index.json")
    with open(web_index_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump({
            "dataset": "Scherpereel et al. (2023)",
            "paper_doi": "10.1038/s41597-023-02840-6",
            "archive_doi": "10.35090/gatech/70296",
            "license": "CC-BY-4.0",
            "citation": "Scherpereel, K., Molinaro, D., Inan, O., Shepherd, M., & Young, A. (2023). Scientific Data, 10, 932. https://doi.org/10.1038/s41597-023-02840-6",
            "subject_count": summary_quality["subject_count"],
            "trial_count": summary_quality["trial_count_included"],
            "total_duration_s": summary_quality["total_duration_s"],
            "native_hz": 200,
            "web_replay_hz": 50,
            "trials": web_index_trials,
        }, f, indent=2)
        f.write("\n")

    print(f"SUMMARY: {len(quality_details)} included, {summary_quality['trial_count_excluded']} excluded, {total_frames} frames, {total_duration_s:.2f} s ({total_duration_s/60:.2f} min)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
