#!/usr/bin/env python3
"""Freeze Phase 03A baseline files and record SHA-256 checksums."""

import hashlib
import json
import os
from datetime import datetime, timezone

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
FROZEN_FILES = [
    "js/ai/assist-engine.js",
    "js/ai/pose-engine.js",
    "js/ai/sim-source.js",
    "js/ai/ble-source.js",
    "lab/model.js",
    "lab/data.js",
    "lab/run.js",
    "scripts/convert_public_trial.py",
    "data/raw/scherpereel/AB01/squats_1_0lbs/DOWNLOAD_MANIFEST.json",
    "data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json",
    "data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.csv",
    "data/processed/scherpereel/AB01_squats_1_0lbs_provenance.json",
]


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main():
    entries = []
    for rel in FROZEN_FILES:
        full = os.path.join(ROOT, rel)
        entries.append({
            "path": rel,
            "size_bytes": os.path.getsize(full),
            "sha256": sha256_file(full),
        })
    manifest = {
        "freeze_id": "phase-03a-baseline-v1",
        "frozen_utc": datetime.now(timezone.utc).isoformat(),
        "remote_main_sha_at_start": "f1267601a1b57ff86bfe8b8cff1ba76d0b06cd6d",
        "remote_research_v2_sha_at_start": "f1267601a1b57ff86bfe8b8cff1ba76d0b06cd6d",
        "algorithms_frozen": ["V1 Original (AssistEngine)", "V1 Common (shared gate)", "V2 Candidate (02b.1)"],
        "thresholds_modified": False,
        "files": entries,
    }
    out_dir = os.path.join(ROOT, "data", "manifests")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "baseline_freeze_phase03a.json")
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")
    print(f"Wrote {out_path} ({len(entries)} files)")


if __name__ == "__main__":
    main()
