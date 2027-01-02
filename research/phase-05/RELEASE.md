# KneeUp Research V2

[Live results](https://bruce666-ppp.github.io/KneeUp/lab/research.html#results) · [Illustrated paper](https://github.com/Bruce666-ppp/KneeUp/blob/research-v2.0.0/research/phase-04/Manuscript_EN.md) · [Study audit](https://github.com/Bruce666-ppp/KneeUp/blob/research-v2.0.0/research/phase-05/AUDIT.md)

This release connects the motion explorer, frozen three-model comparison and 12 scenarios with participant-level intervals, a separate SI audit and bilingual explanations. It retains the original product website and legacy branch.

All 36 motion trials showed V1 output changes. Both gated rules abstained throughout motion-only replay. Nominal virtual feedback produced greater output variation in V2. No clinical or physical assistance claims follow.

**Offline analysis.** Check the ZIP against SHA256SUMS.txt. Unpack KneeUp-Research-V2.zip and run the following from its root with Node 24. No external data download is needed.

~~~sh
node scripts/phase04.mjs
node scripts/audit-research.mjs
~~~

The compact archive is for analysis. Use the complete repository for the website and build tests. The manuscript and its figure are linked inside the ZIP. Full-rate raw inputs are excluded.

**研究说明**　12 名受试者、36 次运动试验，涵盖真实运动基线、标称仿真和十种扰动条件。结果保留了不利情形。虚拟压力与合成置信度均不代表硬件实测。解压后按上述命令可复现统计结果。

**Data credit.** Scherpereel et al. (2023), Scientific Data 10, 924. [Dataset](https://doi.org/10.35090/gatech/70296), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Derived channels include converted angles, recomputed velocities and downsampled replay. Historical frozen metadata contains a superseded article number. See the audit for citation details.
