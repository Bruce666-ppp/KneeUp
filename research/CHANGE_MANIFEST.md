# Change manifest after checkpoint 999aecf

- Added data/benchmark/ (quality report, 03B and 03C results, 50 Hz replay trials, attribution).
- Added data/manifests/trial_manifest_03b.csv and research/phase-03b/03_Trial_Manifest.csv.
- Added result reports and CSVs under research/phase-03b and research/phase-03c.
- Added research/PROGRESS.md and this file.
- .gitignore: excluded the regenerable 200 Hz data.
- No change to algorithms, thresholds, protocols or benchmark scripts. To fit this machine's disk and memory, unused flat CSVs were dropped after conversion and inputs were read from gzip copies.

## Research Lab web
- Added lab/research.html, lab/research.js, lab/research.css.
- lab/index.html: one link to the new page.
- lab/serve.mjs: also serves data/benchmark/ and scripts/synthetic_sensor_benchmark.mjs.
- Updated the Research Lab navigation so the standalone preview links back to its own landing page and routes product links to the official KneeUp site.
