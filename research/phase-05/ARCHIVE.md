# KneeUp Research V2 · 交付与作品集索引

[Website](https://bruce666-ppp.github.io/KneeUp/) · [Research Results](https://bruce666-ppp.github.io/KneeUp/lab/research.html#results) · [Repository](https://github.com/Bruce666-ppp/KneeUp) · [Versioned release](https://github.com/Bruce666-ppp/KneeUp/releases/tag/research-v2.0.0)

| Area | Deliverables | Evidence boundary |
|---|---|---|
| Product and prototype | [3D viewer](https://bruce666-ppp.github.io/KneeUp/3d.html), [showcase](https://bruce666-ppp.github.io/KneeUp/#lab), [experimental voice bridge](../../firmware/m5_voice_bridge.ino) | The earlier team recorded inflation and relay switching. No new physical tests or calibrated assistance measurements. |
| Software | [Companion](https://bruce666-ppp.github.io/KneeUp/apps.html), [import and export](https://bruce666-ppp.github.io/KneeUp/lab/), [architecture](../phase-02b/03_System_Architecture.md), [decision rules](../../lab/model.js) | Browser simulation, pose estimation and experimental interfaces have distinct input sources. |
| Human motion | [Provenance](../phase-03a/04_Data_Provenance.md), [trial manifest](../phase-03b/03_Trial_Manifest.csv), [results](../phase-03b/06_Benchmark_Results.md) | 12 participants, three trials each, 289,776 frames. No assistance labels. |
| Simulation | [Matrix](../phase-03c/04_Scenario_Matrix.csv), [outcomes](../phase-03c/06_Results.md), [implementation](../../scripts/synthetic_sensor_benchmark.mjs) | 792 paired runs across S00–S11 including controls. Virtual pressure is generated independently. |
| Analysis | [English paper](../phase-04/Manuscript_EN.md), [interval plot](../../data/benchmark/phase04.svg), [263 statistical rows](../phase-04/stats.csv), [participant data](../phase-04/subjects.csv) | Analysis unit is the participant. Negative results remain visible. |
| Reproduction | [Instructions](../phase-04/README.md), [analysis](../../scripts/phase04.mjs), [audit code](../../scripts/audit-research.mjs), [audit report](AUDIT.md), [version notes](RELEASE.md) | The release ZIP supports offline statistics. Use the full repository for web tests. |

## 简历短版

KneeUp 可穿戴交互与算法研究｜围绕双气囊护膝原型，整合浏览器运动回放、三种算法对照及传感器异常仿真。基于 12 名受试者的 36 次公开运动试验，按受试者计算配对效应和 95% 置信区间，发布可复现的双语研究平台。

## Résumé

KneeUp | Wearable interaction and algorithm evaluation. Integrated a motion replay tool, three decision rules and a sensor fault simulator. Evaluated 36 public motion trials from 12 participants, reported participant-level paired effects with 95% intervals and published a bilingual research dashboard with reproducible analysis.

## 作品集说明

护膝界面上的助力曲线来自哪里？KneeUp 把原型演示与公开动作数据放在同一研究平台，逐项区分人体运动、虚拟压力和软件输出。真实运动记录缺少压力和姿态置信度时，两种设有质量门控的算法全程弃权。补入标称模拟信号后，候选算法的输出总变差反而增加。项目用覆盖率、波动和恢复情况解释这些取舍，并让读者下载试验、核对统计结果。研究没有测量穿戴者获得的实际助力或健康改善。

## Portfolio

Where does the assistance trace on a knee wearable come from? KneeUp brings a pneumatic brace concept and public motion recordings into an interactive research environment. Users can inspect a recorded movement, introduce a simulated sensor fault and compare three rules. The two gated rules withheld every decision when pressure and pose confidence were missing. With nominal simulated inputs, the candidate produced more output variation than its gated comparator. The dashboard pairs coverage with variation and recovery so readers can examine those trade-offs and reproduce the analysis. Physical assistance and health outcomes remain unmeasured.
