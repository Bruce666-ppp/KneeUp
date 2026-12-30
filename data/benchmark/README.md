# Derived benchmark data

Derived from Scherpereel et al. (2023), *Scientific Data* 10, 932, https://doi.org/10.1038/s41597-023-02840-6 (archive https://doi.org/10.35090/gatech/70296), licensed CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/).

Changes made: knee angles converted to the KneeUp interior convention (180 + OpenSim IK angle), angular velocity recomputed, unused channels removed, replay copies downsampled from 200 Hz to 50 Hz.

`trials_50hz/` is for preview only. Published statistics use the 200 Hz data, which is not committed. To regenerate:

    python3 scripts/download_scherpereel_batch.py
    python3 scripts/prepare_phase03b_dataset.py
    node scripts/run_benchmarks.mjs
