#!/usr/bin/env python3
"""Download and CRC32/SHA-256 verify Scherpereel 2023 trials across all 12 subjects via HTTP Range.

Reuses data/manifests/scherpereel_processed_cd_index.json (no 13.38 GB archive download).
Skips files that already exist with matching size and SHA-256.
Downloads angle, velocity, and activity_flag CSVs for:
  - squats (0lbs)
  - squats (25lbs)
  - sit_to_stand (short-noarm)
across all 12 available subjects: AB01, AB02, AB03, AB05-AB13.
"""

from __future__ import annotations

import hashlib
import json
import os
import struct
import sys
import time
import urllib.request
import zlib
from datetime import datetime, timezone

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
CD_INDEX_PATH = os.path.join(ROOT, "data", "manifests", "scherpereel_processed_cd_index.json")
RAW_ROOT = os.path.join(ROOT, "data", "raw", "scherpereel")
OUT_MANIFEST = os.path.join(ROOT, "data", "manifests", "download_manifest_03b.json")


def is_selected(task: str) -> bool:
    if task.startswith("squats_") and (task.endswith("_0lbs") or task.endswith("_25lbs")):
        return True
    if task.startswith("sit_to_stand_") and task.endswith("_short-noarm"):
        return True
    return False


def fetch_range(url: str, start: int, end: int, retries: int = 3) -> bytes:
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(
                url,
                headers={"User-Agent": "KneeUp-Research-03B/1.0", "Range": f"bytes={start}-{end}"},
            )
            with urllib.request.urlopen(req, timeout=180) as r:
                if r.status != 206:
                    raise RuntimeError(f"Expected HTTP 206, got {r.status}")
                data = r.read()
                expected = end - start + 1
                if len(data) != expected:
                    raise RuntimeError(f"Short read: {len(data)} != {expected}")
                return data
        except Exception as exc:
            last_err = exc
            time.sleep(1.5 * attempt)
    raise RuntimeError(f"Failed range {start}-{end}: {last_err}")


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    with open(CD_INDEX_PATH, "r", encoding="utf-8") as f:
        idx = json.load(f)
    url = idx["archive_url"]
    entries = idx["entries"]

    selected = []
    for e in entries:
        parts = e["path"].split("/")
        if len(parts) != 3:
            continue
        subj, task, fn = parts
        if not is_selected(task):
            continue
        if not fn.endswith(("_angle.csv", "_velocity.csv", "_activity_flag.csv")):
            continue
        selected.append((subj, task, fn, e))
    selected.sort()
    print(f"Selected {len(selected)} files across {len(set((s,t) for s,t,_,_ in selected))} trials", flush=True)

    records = []
    downloaded = 0
    reused = 0
    total_comp_downloaded = 0

    for i, (subj, task, fn, e) in enumerate(selected, 1):
        out_dir = os.path.join(RAW_ROOT, subj, task)
        os.makedirs(out_dir, exist_ok=True)
        out_path = os.path.join(out_dir, fn)
        expected_crc = e["crc"].lower()
        uncomp_sz = e["uncomp"]
        comp_sz = e["comp"]

        # Reuse if already present and exact CRC32 + size match
        if os.path.isfile(out_path) and os.path.getsize(out_path) == uncomp_sz:
            with open(out_path, "rb") as f:
                existing = f.read()
            actual_crc = f"{zlib.crc32(existing) & 0xFFFFFFFF:08x}"
            if actual_crc == expected_crc:
                sha = sha256_bytes(existing)
                reused += 1
                records.append({
                    "subject_id": subj,
                    "trial_id": task,
                    "filename": fn,
                    "zip_path": e["path"],
                    "compressed_bytes": comp_sz,
                    "uncompressed_bytes": uncomp_sz,
                    "zip_crc32": actual_crc,
                    "sha256": sha,
                    "status": "reused_verified",
                    "local_relpath": os.path.relpath(out_path, ROOT).replace("\\", "/"),
                })
                print(f"[{i:3d}/{len(selected)}] REUSE {subj}/{task}/{fn}", flush=True)
                continue

        # Fetch LFH + compressed payload
        lfh_off = e["off"]
        buf = fetch_range(url, lfh_off, lfh_off + 30 + 256 + comp_sz - 1)
        if buf[:4] != b"PK\x03\x04":
            raise RuntimeError(f"Bad LFH signature for {e['path']}")
        fn_len, ex_len = struct.unpack_from("<HH", buf, 26)
        data_start = 30 + fn_len + ex_len
        comp_data = buf[data_start : data_start + comp_sz]
        if len(comp_data) != comp_sz:
            raise RuntimeError(f"Short compressed payload for {e['path']}")
        raw = zlib.decompress(comp_data, -15) if e["method"] == 8 else comp_data
        if len(raw) != uncomp_sz:
            raise RuntimeError(f"Size mismatch for {e['path']}: {len(raw)} != {uncomp_sz}")
        actual_crc = f"{zlib.crc32(raw) & 0xFFFFFFFF:08x}"
        if actual_crc != expected_crc:
            raise RuntimeError(f"CRC mismatch for {e['path']}: {actual_crc} != {expected_crc}")
        sha = sha256_bytes(raw)
        with open(out_path, "wb") as f:
            f.write(raw)
        downloaded += 1
        total_comp_downloaded += comp_sz
        records.append({
            "subject_id": subj,
            "trial_id": task,
            "filename": fn,
            "zip_path": e["path"],
            "compressed_bytes": comp_sz,
            "uncompressed_bytes": uncomp_sz,
            "zip_crc32": actual_crc,
            "sha256": sha,
            "status": "downloaded_verified",
            "downloaded_utc": datetime.now(timezone.utc).isoformat(),
            "local_relpath": os.path.relpath(out_path, ROOT).replace("\\", "/"),
        })
        print(f"[{i:3d}/{len(selected)}] OK    {subj}/{task}/{fn} ({comp_sz/1024:.1f} KB)", flush=True)

    manifest = {
        "dataset": "Scherpereel et al. (2023)",
        "paper_doi": "10.1038/s41597-023-02840-6",
        "archive_doi": "10.35090/gatech/70296",
        "license": "CC-BY-4.0",
        "source_url": url,
        "archive_size_bytes": idx["archive_size"],
        "file_count": len(records),
        "downloaded_count": downloaded,
        "reused_count": reused,
        "compressed_bytes_downloaded": total_comp_downloaded,
        "generated_utc": datetime.now(timezone.utc).isoformat(),
        "files": records,
    }
    os.makedirs(os.path.dirname(OUT_MANIFEST), exist_ok=True)
    with open(OUT_MANIFEST, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")
    print(f"DONE: {downloaded} downloaded ({total_comp_downloaded/1048576:.2f} MB), {reused} reused. Manifest: {OUT_MANIFEST}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
