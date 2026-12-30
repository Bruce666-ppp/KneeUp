# 04 — Data Provenance

## Selected Dataset & Trial
- **Dataset:** *A Human Lower-Limb Biomechanics and Wearable Sensors Dataset During Cyclic and Non-Cyclic Activities*
- **Citation:** Scherpereel, K., Molinaro, D., Inan, O., Shepherd, M., & Young, A. (2023). *Scientific Data*, 10, 932. https://doi.org/10.1038/s41597-023-02840-6
- **Archive DOI:** https://doi.org/10.35090/gatech/70296 (SMARTech handle `1853/70296`)
- **Archive bitstream:** `ProcessedData.zip` (`13,378,286,332` bytes, repository MD5 `3d8e5dbd208da9c0030c6d117e2e33a1`)
- **Bitstream download URL:** `https://repository.gatech.edu/server/api/core/bitstreams/03f9679f-28ce-4d8b-b195-4b3b1aa4adc9/content`
- **License:** `CC-BY-4.0` (`http://creativecommons.org/licenses/by/4.0/`)
- **Download method:** HTTP Range extraction (`HTTP 206 Partial Content`) of individual ZIP64 entries verified by both official ZIP64 CRC32 and local SHA-256.
- **Download date:** `2026-12-30` (UTC timestamps recorded per file in `data/raw/scherpereel/AB01/squats_1_0lbs/DOWNLOAD_MANIFEST.json`).
- **Subject ID:** `AB01` (mass `78.9 kg` per official `readme.txt`)
- **Session ID (KneeUp assigned):** `scherpereel-v1`
- **Trial ID:** `squats_1_0lbs` (bodyweight squats, 0 lbs added load; 5 repetitions over 12.50 s)
- **Anatomical side & convention:** Bilateral (`l` = left, `r` = right). Actual OpenSim CSV knee angle convention is `0°` = full extension, **negative = flexion**. Converted to KneeUp interior convention (`180°` = straight leg, decreasing with flexion) via `kneeup_interior_deg = 180.0 + opensim_knee_angle_deg`.

## Original Read-Only Source Files
Stored in `data/raw/scherpereel/AB01/squats_1_0lbs/` (outside public web directories):

| File | Uncompressed Bytes | Compressed Bytes | ZIP CRC32 | SHA-256 | Role |
|---|---:|---:|---|---|---|
| `AB01_squats_1_0lbs_activity_flag.csv` | 28,626 | 2,841 | `84d53bb1` | `22179b3bd01202352a184981183e544a13a2319c0ba29969b61b600eb08b95a4` | Binary trial-activity mask (0/1) |
| `AB01_squats_1_0lbs_angle.csv` | 385,740 | 162,742 | `67f09c14` | `eeda45487384755682226d0f86440d4186f3d363e0fcba1a9cd5b515c160cff4` | Primary bilateral knee angles (OpenSim IK, deg) |
| `AB01_squats_1_0lbs_emg.csv` | 8,834,278 | 3,477,134 | `39c83313` | `134bf28adc06a925ebce9fcdcb9425ac4ae0c2d2f14c1b101c42f72261c2755a` | External audit only (16-ch sEMG, V, 2000 Hz) |
| `AB01_squats_1_0lbs_grf.csv` | 281,397 | 96,989 | `1149c7c4` | `12d639eff0eb3c4a77d7ede644fbe3024f3028b140d84f54d85ebf93bca06d17` | External audit only (GRF, N; NOT brace pressure) |
| `AB01_squats_1_0lbs_imu_real.csv` | 2,124,074 | 977,437 | `89887e91` | `b7d04d98c273d238c05f0ed903674a2735f2ae8cc9bc7558f7afbf016691a9ed` | External audit only (Delsys accel/gyro, 200 Hz) |
| `AB01_squats_1_0lbs_velocity.csv` | 543,499 | 251,681 | `da4aa0f8` | `638ad76047ae0222ff54343e98a9d6abb9701d0e0a81b4f26f83b0ba85931dcd` | Source-supplied velocity reference (deg/s) |

## Converted KneeUp Output Artifacts
Generated deterministically by `scripts/convert_public_trial.py` into `data/processed/scherpereel/`:

| File | Bytes | SHA-256 | Notes |
|---|---:|---|---|
| `AB01_squats_1_0lbs_kneeup.json` | 2,433,447 | `b31c029f99fbbbbf1a3948d0b220b3d91a0c67ff71c308f5549962e444f3c6c6` | Schema v2 JSON with `config: {virtual: false}` and embedded `provenance` |
| `AB01_squats_1_0lbs_kneeup.csv` | 654,730 | `dba76a694a6aa3a6fb8e871a7a4331ff259d4d04f23e8e6d3f11ea071d845655` | Flat CSV (2,501 rows, 12.50 s) |
| `AB01_squats_1_0lbs_provenance.json` | Machine-readable provenance | Stored alongside outputs | Lists source checksums, output checksums, channel classifications, and limitations |

Two independent consecutive conversion runs produced **byte-identical SHA-256 hashes** for JSON and CSV outputs.
