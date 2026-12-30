# Phase 03B Results (real motion only, scenario S00)

12 subjects, 36 trials, 0 excluded, 289776 frames at 200 Hz (24.14 min).

| Model | Decision coverage | Abstention |
|---|---|---|
| V1 Original | 100% | 0% |
| V1 Common | 0% | 100% |
| V2 Candidate | 0% | 100% |

This matches preregistered H2. The dataset has no pose confidence and no brace pressure, so the gated models abstain. It is not evidence of safety or accuracy. There are no assistance labels, so no accuracy is computed.

**Finding:** 19246 frames (6.6%) have a converted knee angle outside 0-180 degrees. The OpenSim values go past full extension, and the frozen gate rejects them as ANGLE_RANGE. No threshold or converter was changed. This also lowers coverage in Phase 03C.

## Activity summary (mean over trials, not subjects)

| Activity | Trials | Duration s | Knee ROM L / R deg | Peak left velocity deg/s | Mean L-R difference deg | Active segment s |
|---|---|---|---|---|---|---|
| Squat 0 lb | 12 | 16.39 | 119.65 / 119.51 | 205.80 | 4.83 | 1.81 |
| Squat 25 lb | 12 | 17.75 | 123.68 / 123.59 | 219.72 | 6.03 | 1.93 |
| Sit-to-stand | 12 | 86.58 | 98.31 / 97.91 | 255.67 | 3.17 | 1.04 |

Per-subject values: `07_Subject_Level_Analysis.csv`. Trial list: `03_Trial_Manifest.csv`.

## Not done
- H3 (V1 output changes against asymmetry steps) was not tested separately.
