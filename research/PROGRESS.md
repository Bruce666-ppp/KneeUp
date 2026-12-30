# Research progress (branch research/phase-03)

| Phase | Status |
|---|---|
| 03A | Data pipeline done. Browser check was last run by the previous agent on Windows, not repeated here. |
| 03B | 36 trials converted and benchmarked. See phase-03b/06_Benchmark_Results.md. |
| 03C | S00-S11 benchmarked. See phase-03c/06_Results.md. |
| Research Lab web | lab/research.html: explorer, replay, fault benchmark, comparison, dashboard. Checked in headless Chromium at desktop and mobile widths. Standalone navigation corrected for preview. |

Checkpoint commit: 999aecf. Benchmarks: 131742c.

Open items: online preview, camera check of the older Lab page, rerun of the 03A browser script (it has a Windows Chrome path), H3 analysis, 95% intervals.

Local preview: `node lab/serve.mjs`, then open /lab/research.html.
Do not change frozen models or thresholds. Do not push to main or research-v2.
