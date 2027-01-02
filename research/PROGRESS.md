# Research progress on main

## Phase 05D · Research V2 handoff
[Delivery and portfolio index](phase-05/ARCHIVE.md) · [Release](https://github.com/Bruce666-ppp/KneeUp/releases/tag/research-v2.0.0) · [Results](https://bruce666-ppp.github.io/KneeUp/lab/research.html#results)
Release preparation dbb0df1 follows 42f85b3 and 98184d2. Resolve research-v2.0.0 for the exact archive commit. The earlier handoff entries below describe historical states. Follow the release audit for corrected citations and limitations. Follow-up research would require full-rate event traces, separate validation data or a separately approved hardware study. No further model tuning is part of this release.

## Phase 04A and 04B · 2027-01-02

- Phase 03 history retained. 999aecf checkpoint, 131742c benchmarks, 658b835 dashboard, b2322d9 navigation. Fast-forward from f126760 to b2322d9 pushed to main. Research branch retained.
- 98aaef8 adds H3, participant intervals, chart, dashboard export, favicon and main deployment trigger. Phase 04B manuscript and guide committed as ceaf169. Use git log -5 --oneline for the release tip.
- [Manuscript](phase-04/Manuscript_EN.md) revises the previous project manuscript in Markdown. [Guide](phase-04/README.md) reproduces the tables without rerunning 03A–C. Six protocol hashes matched allowing newline conversion. Frozen models unchanged.
- 36/36 S00 trials changed, 32,560 changed frames. Equal-person mean 1798.27/min (95% CI 1100.45–2496.09). Separate 50 Hz mechanism audit found 958 band changes and 917 target changes. S01 V2 minus Common variation +145.04 points/min. Keep S02 low coverage, S03/S11 collapse and S10 stop in future reports.
- Local build and QR check passed, engine tests 72 + 38, Lab tests 30 including 5 Phase 03A tests. Headless Chrome 1366 and 390 px passed navigation, replay, comparison, S02, results chart and JSON download. Desktop AB01 CSV and JSON import/export passed. Fixed favicon 404 and rechecked.
- First push left the new page at HTTP 404 because dual-pages only watched research-v2. Check the main release in Actions and /KneeUp/lab/research.html after publishing. Keep the separate research-v2 checkout.
- Open work: full-rate event linkage requires original full-rate traces. Physical mobile devices, live camera, brace and clinical outcomes untested. Do not infer them from the simulation. Preserve original protocols and failed cases.

## Archived Phase 03 handoff (superseded)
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
Do not change frozen models or thresholds. The former branch hold was superseded by the Phase 04 merge request.

## Phase 05A · release audit
Verified protocol and frozen file hashes, paired estimates and article metadata. See [audit](phase-05/AUDIT.md) for corrected article 924, CC BY 4.0, partial H1 and detection eligibility caveat. No benchmark reruns.

## Phase 05B · platform
05A committed as 42f85b3. Bilingual guide, direct #results route, audited report, statistics and selected motion downloads. Both Chrome widths passed download content checks. Verified 38 local link targets after adding the subtitle MIME type to the preview server. Product page icons reuse the existing logo.

## Phase 05C · release checks
05B committed as 98184d2. Build, QR, 110 engine and 30 Lab tests passed, plus 6 converter fixture tests. Two raw CSV integration cases were not repeated. The analysis ZIP extracted and regenerated the estimates offline. Chrome checked home, apps, demo, 3D, Lab and research at 390 and 1366 pixels. External design domain returned NXDOMAIN, so credit remains as text. The archive resolver timed out locally. DataCite metadata and licence were accessible. Release tag research-v2.0.0 runs a separate verification job before GitHub Release creation. Pages remains on dual-pages.
