# KneeUp for Self-Directed Knee Exercise
## Signal provenance and output dynamics in a pneumatic brace companion

English manuscript, revised research edition (Phase 04)

### Abstract

A browser can draw a continuous assistance trace even when the recording contains no brace measurements. We examined this problem in KneeUp using existing prototype records, 36 motion trials from 12 people and a separate simulation of missing and degraded sensors. With motion alone, the original rule emitted a level on every frame. Both rules requiring pose confidence and pressure abstained throughout. The original level changed on average 1,798 times per minute (participant-level 95% CI 1,100 to 2,496). A separate audit linked changes in the target to bilateral knee-angle differences. Under nominal simulated inputs, the candidate rule increased output variation relative to a comparator with the same gate. These results characterize software behavior. The recordings cannot determine what assistance a person needed.

### 1. Background and research question

KneeUp combines a two-chamber wearable concept with browser guidance and exercise review. Earlier demonstration records describe relay switching and inflation after a muscle signal crossed a threshold. The earlier manuscript also reported a five-message replay in which the browser rejected the controller format and could generate an angle when a recognized muscle field arrived alone. These historical observations establish why the origin of each displayed signal matters. We did not repeat those demonstrations or connect the benchmark to a pump.

We examined whether motion alone can drive changes in an assistance display, and whether a candidate rule reduces movement of that display when both comparators receive the same sensor information. We retained the original [03B hypotheses](../phase-03b/05_EXPERIMENT_PROTOCOL.md) and [03C design](../phase-03c/03_EXPERIMENT_PROTOCOL.md).

### 2. Methods

**Data and conversion.** Scherpereel et al. [1,2] supplied optical-motion-derived OpenSim kinematics. Phase 03A checked the AB01 unloaded squat (2,501 samples, 12.50 s), recorded file checksums and verified repeatable conversion. Interior angle in degrees equals 180 plus the signed source angle. The pipeline recomputed velocity and preserved missing channels. Ground reaction force cannot substitute for chamber pressure. Binary activity flags delimit activity and supply no four-phase labels.

Phase 03B included one unloaded squat trial, one 25 lb squat trial and one short, no-arm sit-to-stand trial per person. AB04 was absent from the archive. All 36 selected trials passed inclusion checks. AB01–03 and AB05 formed the prior-inspection group. AB06–13 formed the holdout group. The rules were frozen and involved no fitting. H1 remains partially verified because full-cohort repeat conversion hashes were unavailable.

**Figure 1. Data flow and model boundaries**

~~~text
OpenSim angles → conversion and time audit → S00 motion only
                                          ↘ S01–S11 simulation
                                            + synthetic confidence
                                            + virtual pressure and scenario perturbations

Each stream → bilateral angle difference → V1 Original target → rate-limited level
            → shared input quality gate  → V1 Common
                                         → V2 Candidate (phase and pressure terms)
All outputs → within-trial metrics → participant summaries → paired comparisons
~~~

The virtual plant followed an alternating reference (0.36 and 0.56 every three seconds). Its feedback was simulated independently of the algorithm output. The [scenario matrix](../phase-03c/04_Scenario_Matrix.csv) specifies nominal conditions, noise, dropout, pressure loss, low confidence, freezing, drift, latency, range faults and combined faults. Five scenarios used seeds 7, 17 and 29. Seven used seed 7 alone. The existing 792 paired runs yielded 2,376 model evaluations.

**H3.** The protocol predicted that genuine bilateral asymmetry would change V1 Original output across participants without injected faults through discrete SI thresholds. We used the stored S00 counts and changes/min (absolute consecutive level difference above 1e−8). For the additional mechanism audit we used all available 50 Hz playback copies separately. The Lab computes SI as min(100, 100 × |L−R| / 60°). The first increment occurs at 15% (9°), with three assistance points per further five SI points. The target caps at 50 and the level can move by at most ten points/s. We counted adjacent frames changing SI band, target or delivered software level, resetting state per trial. We checked that activity stayed constant and that no separate SI, baseline or fatigue input explained the steps.

**Estimation.** We averaged three trial rates per person with equal weights, then averaged people. Task contrasts subtract the same person's unloaded squat. Model contrasts subtract participant summaries within scenario after trial and seed aggregation. We report exploratory two-sided Student t intervals using the sample SD across participant values or differences divided by √n and n−1 degrees of freedom. Independent people and approximately normal participant means or differences are assumed. With 12 people, skew or outliers can substantially affect coverage. Intervals are marginal, lack multiplicity adjustment and support no confirmatory significance claim. For constant differences we report the observed difference and omit interval bounds. Summary statistics use linear interpolation for quartiles. Stored rate rounding can affect the last digits.

### 3. Results

**Motion alone.** Of 289,776 frames at 200 Hz, 19,246 (6.6%) extended beyond the accepted angle range. These remained in the analysis. V1 Original covered 100% of frames. V1 Common and V2 each covered 0%, consistent with H2 given absent confidence and pressure. All three recorded zero rule violations. This outcome supplies no comparison of assistance accuracy.

**H3 and task effects.** All 12 participants showed changes in each trial (32,560 changed frames in total). The median participant rate was 1,619.85/min (IQR width 1,795.97). The prior-inspection and holdout means were 1,671.39 and 1,861.71/min respectively. The holdout interval was 990.32 to 2,733.09/min.

![Participant estimates with 95% intervals](../../data/benchmark/phase04.svg)

*Figure 2. The top row estimates an absolute rate. The remaining rows estimate paired rate differences relative to unloaded squats.*

| Quantity | Mean | 95% CI |
|---|---:|---:|
| V1 changes/min | 1798.27 | 1100.45 to 2496.09 |
| Loaded minus unloaded, changes/min | 693.51 | −222.92 to 1609.95 |
| Chair minus unloaded, changes/min | −846.76 | −1697.10 to 3.59 |
| Loaded minus unloaded, mean absolute asymmetry (°) | 1.21 | −0.75 to 3.16 |
| Chair minus unloaded, mean absolute asymmetry (°) | −1.66 | −2.69 to −0.63 |
| Loaded minus unloaded, left excursion (°) | 4.03 | −0.18 to 8.24 |
| Chair minus unloaded, left excursion (°) | −21.35 | −35.35 to −7.34 |

All 36 playback trials contained SI band and target changes. At 50 Hz, 958 band changes yielded 917 target changes. Of 8,108 level changes, 952 coincided with a band change. Saturation can hide a step and the rate limiter can continue moving after a step. H3 therefore has descriptive support for the specified mechanism. The data cannot isolate physiological asymmetry from reconstruction error or identify each original 200 Hz transition. Both task contrasts in change rate include zero. Left peak speed differences also span zero, limiting support for a consistent task effect under H4.

**Simulated sensors.** V2 minus V1 Common total variation (sum of absolute level increments per minute) depended on scenario.

| Scenario | Coverage of each gated model | V1 Common | V2 | Paired difference (95% CI), points/min |
|---|---:|---:|---:|---:|
| S01 nominal | 87.3% | 67.0 | 212.0 | 145.04 (121.49 to 168.59) |
| S02 low noise | 17.5% | 7.2 | 4.6 | −2.58 (−5.02 to −0.14) |

The [complete scenario report](../phase-03c/06_Results.md) shows failures obscured by averages. In S03 and S11 gated coverage rounded to 0.0%. S11 noise had already interrupted decisions before the fault window. S10 latched a stop, with zero recoveries in 36 runs. S05 recorded a qualifying transition in 31 of 36 runs. The implementation can count a later transition after an inactive gate reopens. The [audit](../phase-05/AUDIT.md) explains the discrepancy with protocol eligibility. These failures remain in the reported results.

### 4. Discussion

The same motion recording produced either continuous output or complete abstention depending on the model's input requirements. A viewer interpreting a high change count as many distinct requests for assistance would overcount sustained ramps. Showing the target alongside the level and identifying simulated channels makes that distinction testable.

The candidate produced substantially more movement under nominal synthetic inputs. Phase and pressure terms are plausible contributors, but we did not isolate them. Under low noise the candidate moved less while both gated rules rarely made decisions. At 200 Hz, noise can trigger a speed rejection and restart warm-up. Reporting variation without coverage would conceal this failure mode.

### 5. Limitations and conclusion

The sample covers two activity families, with one selected trial per condition. The pooled estimate includes four previously inspected participants. Resampling sensor seeds adds no people. Downsampling can miss brief crossings. Neither the virtual plant nor the imposed noise has been calibrated here against a physical brace. There are no optimal-assistance labels, synchronized chamber measurements or clinical outcomes. These data cannot establish mechanical assistance, safety, usability or therapeutic efficacy.

The benchmark shows when KneeUp changes a displayed level and when its rules withhold a decision. A useful next analysis would compare archived full-rate target traces with the downsampled audit if those traces become available. Any further model comparison should report coverage alongside movement and recovery.

### Sources and reproducibility

1. Scherpereel K, Molinaro D, Inan O, Shepherd M, Young A. A human lower-limb biomechanics and wearable sensors dataset during cyclic and non-cyclic activities. Scientific Data 10, 924 (2023). [Article](https://doi.org/10.1038/s41597-023-02840-6).
2. Scherpereel et al. [Georgia Tech archive](https://doi.org/10.35090/gatech/70296). [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Conversion and attribution](../../data/benchmark/README.md).
3. KneeUp for Self-Directed Knee Exercise, project manuscript V1, sections 5–7. Historical prototype and message replay evidence only.

[Reproduction guide](README.md) · [Participant summaries](subjects.csv) · [All estimates](stats.csv)
