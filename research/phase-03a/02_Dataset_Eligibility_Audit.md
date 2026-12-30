# 02 — Dataset Eligibility Audit

## Audit Scope & Criteria
Following `research/phase-02b/09_Phase03_Roadmap.md`, three public lower-limb biomechanics candidates were audited from primary DOI metadata, official repository APIs, dataset documentation, and published papers (where reachable). No restricted data, paid APIs, or legally binding click-through terms were encountered.

Evaluation focused on:
1. Verifiable open license permitting derivative processing and (if bundled) redistribution with attribution.
2. Presence of knee-related daily/exercise movements (prioritizing `sit_to_stand` and `squats`).
3. Bilateral knee joint angle availability with documented units and sign convention.
4. Timestamp structure, sampling frequencies, and modality synchronization.
5. Ability to fetch a small, single-trial subset without downloading an unnecessarily large archive.

## Candidate 1 — Scherpereel et al. (2023) [PRIORITY — SELECTED]
- **Title:** *A Human Lower-Limb Biomechanics and Wearable Sensors Dataset During Cyclic and Non-Cyclic Activities*
- **Authors:** Keaton Scherpereel, Dean Molinaro, Omer Inan, Max Shepherd, Aaron Young
- **Paper DOI:** https://doi.org/10.1038/s41597-023-02840-6 (*Scientific Data*, published 2023-12-21)
- **Dataset / Archive DOI:** https://doi.org/10.35090/gatech/70296 (Georgia Tech SMARTech Handle `1853/70296`, UUID `20860ffb-71fd-4049-a033-cd0ff308339e`, `readme.txt` last modified 2023-10-16; accessioned 2023-03-01)
- **Official REST API inspected:** `https://repository.gatech.edu/server/api/core/items/20860ffb-71fd-4049-a033-cd0ff308339e`
- **Access restrictions:** Open access; no account, login, or DUA required.
- **License:** **CC BY 4.0** (`Attribution 4.0 International`). Verified from three independent sources:
  1. CrossRef work metadata (`https://creativecommons.org/licenses/by/4.0`).
  2. SMARTech item metadata (`dc.rights`: `Attribution 4.0 International`, `dc.rights.uri`: `http://creativecommons.org/licenses/by/4.0/`).
  3. SMARTech `CC-LICENSE` bundle (`license_rdf`, 908 bytes).
- **Derivative processing & redistribution:** **Permitted** with attribution and change indication.
- **Participants & activities:** 12 healthy adults (AB01–AB03, AB05–AB13; 7M/5F, age 21.8 ± 3.2 yr per publication search summary; AB04 absent from archive), 31 activities (20 non-cyclic incl. `sit_to_stand` and `squats`, 11 cyclic).
- **Modalities & sampling rates (verified from `readme.txt` + downloaded `AB01/squats_1_0lbs` CSVs):**
  - OpenSim IK joint angles (`_angle.csv`): 200 Hz, deg (**negative = flexion** in actual CSVs!).
  - OpenSim joint velocities (`_velocity.csv`): 200 Hz, deg/s.
  - Binary activity flag (`_activity_flag.csv`): 200 Hz (`0`/`1` per leg). **Not** 4-class phase labels.
  - Delsys Trigno Avanti sEMG (`_emg.csv`): 16 muscles, V, published at 2000 Hz (natively 1259 Hz upsampled per paper).
  - Delsys real IMU (`_imu_real.csv`): accel (m/s²) & gyro (deg/s), published at 200 Hz (natively 148.6 Hz resampled per paper).
  - Force-plate GRF (`_grf.csv`): N, 200 Hz (plus `_insole_sim.csv` GRF in foot frame). **NOT** pneumatic brace chamber pressure.
  - Simulated IMU (`_imu_sim.csv`): present in archive; explicitly excluded from measured data.
  - **Missing vs KneeUp schema:** No `pose_confidence` (MediaPipe visibility), no pneumatic brace chamber pressure, no 4-class movement-phase ground-truth labels, no optimal assistance-level ground truth.
- **Download feasibility:** Full `ProcessedData.zip` is 13.38 GB (10,308 entries), `RawData.zip` is 28.56 GB, `C3Ds.zip` is 36.20 GB. However, the official SMARTech server supports **`HTTP 206 Partial Content` byte-range requests**, enabling direct, CRC32-verified extraction of a single trial (`AB01/squats_1_0lbs`, 6 CSVs ≈ 4.97 MB compressed) without downloading 13.38 GB.
- **Eligibility decision:** **ELIGIBLE (PILOT INTEGRATION SELECTED)** — matches KneeUp's priority order, verified open CC BY 4.0 license, clean bilateral knee angles during squats, zero missing values in pilot trial, and lightweight verified single-trial extraction.

## Candidate 2 — Baetens et al. (2026) [SECONDARY — NOT DOWNLOADED]
- **Title:** *Lower limb kinematic, kinetic, EMG and pressure data for an extensive set of locomotion activities*
- **Authors:** Robben Baetens, Tom Turcksin, Tom Verstraten, Amélie Chevalier, Mia Loccufier
- **Paper DOI:** https://doi.org/10.1038/s41597-026-08739-2 (*Scientific Data*, CrossRef published date `2026-12-30`)
- **Dataset DOI (NEMAR):** https://doi.org/10.82901/nemar.nm001306 (`https://nemar.org/dataset/nm001306`, issued `2026-12-26`, **1.85 GB / 157 files** on NEMAR; secondary web summary cites ~141 GB on Figshare+)
- **License discrepancy flagged:** CrossRef paper metadata reports **CC BY 4.0**; NEMAR DataCite record reports **CC0 1.0 Universal**. Both are permissive open licenses, though any future use must record the exact license of the downloaded mirror.
- **Reported contents (from web/publication summaries, files NOT downloaded):** 20 healthy subjects, 23 daily-life activities incl. sit-to-stand and squatting, Qualisys optical mocap (100 Hz), 4 force plates, 8-muscle Cometa sEMG (1000 Hz), Moticon OpenGo plantar-pressure insoles with embedded IMUs.
- **Key KneeUp caution:** Plantar insole pressure is **NOT** pneumatic knee-brace chamber pressure.
- **Eligibility decision:** **CANDIDATE / DEFERRED** — strong secondary option for future multi-subject Phase 03B expansion, but deferred because Scherpereel (priority candidate) succeeded immediately and Baetens raw files were not independently inspected.

## Candidate 3 — MyPredict (Schulte, 2023) [SECONDARY — PARTIALLY VERIFIED]
- **Title:** *Roessingh Research & Development-MyLeg database for activity prediction (MyPredict)*
- **Creator:** Robert Schulte
- **Dataset DOI:** https://doi.org/10.4121/20418720 (`https://data.4tu.nl/datasets/01d30db7-95a8-4c39-afb9-4eb1a2f27539`, version `1`, issued `2023-05-26`)
- **License:** **CC BY 4.0** (verified via DataCite API `api.datacite.org/dois/10.4121/20418720`).
- **Verification limitation:** Direct HTTP query to 4TU v2 API (`https://data.4tu.nl/v2/articles/20418720`) timed out during this session, so individual HDF5 file names/sizes could not be independently verified from the repository API.
- **Reported contents (from secondary publication summaries only):** 55 able-bodied subjects across sub-datasets (mean age ~24 ± 2 yr), sit-to-stand / walking / stairs / ramps, Xsens IMUs and sEMG (reported 1000 Hz), optical markers in subset (100 Hz).
- **Eligibility decision:** **CANDIDATE / DEFERRED** — open CC BY 4.0 license confirmed via DataCite, but repository file listing timed out and priority candidate Scherpereel already met Phase 03A pilot criteria.

## Selection Summary
**Scherpereel et al. (2023)** was selected for Phase 03A pilot integration because it is the roadmap's #1 priority candidate, has unambiguous CC BY 4.0 licensing verified directly on both the publication and repository archive, includes clean bodyweight squat trials (`AB01/squats_1_0lbs`), and allows verified single-trial HTTP Range extraction.
