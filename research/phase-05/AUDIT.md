# Research V2 evidence audit

The [protocol](../phase-03b/05_EXPERIMENT_PROTOCOL.md) defines the hypotheses. The local protocol manifest establishes file identity, without independently proving prior registration. No participant, task or failure was removed.

| Question | Evidence and scope |
|---|---|
| H1 deterministic conversion | All 36 recorded timelines pass duplicate and monotonicity checks. Repeat conversion was documented for AB01 in 03A. Full-cohort byte identity on repeat is unconfirmed. |
| H2 missing modalities | All 36 stored trials match the expected 100/0/0 percent coverage. The quality gate can also reject out-of-range angles. Zero rule violations cannot establish safety. |
| H3 bilateral asymmetry | All participants show output movement. The 50 Hz mechanism audit supports a step response, with saturation and rate limiting. It cannot attribute every 200 Hz event to a biological cause. |
| H4 task profiles | Left chair excursion differs descriptively. Both peak speed intervals and the loaded excursion interval span zero. These exploratory left-side summaries alone do not establish distinct bilateral profiles. |
| Robustness | S00 is the real-motion baseline. S01 is nominal simulation. S02–S11 perturb inputs. The 12 scenarios include these two controls. Compare coverage jointly with movement. |

## Corrections and residual uncertainty

[Crossref](https://api.crossref.org/works/10.1038/s41597-023-02840-6) lists Scientific Data 10, **924** (2023), also indexed in [PubMed](https://pubmed.ncbi.nlm.nih.gov/38129422/). This corrects 932 in earlier citations. The frozen 03A converter and its historical outputs retain their original attribution text for checksum continuity. Use the corrected reference above when citing them. [DataCite](https://api.datacite.org/dois/10.35090/gatech/70296) identifies the source archive as [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This applies to the cited dataset, not the whole project. See [transformations and credit](../../data/benchmark/README.md).

The benchmark combines STOP_SIMULATION with ABSTAIN in its exported abstention rate. Detection is the first ACCEPT to non-ACCEPT transition observed inside a fault window. A transition at onset can yield 0 ms. The implementation can count a later transition after an initially inactive gate reopens, whereas the protocol excludes already inactive cases. Archived aggregates cannot resolve every onset state. Treat detection counts as implementation summaries. Recovery is conditional on a non-ACCEPT end state. Missing latency is unavailable, never imputed. No individual fault-window traces were reconstructed.

## Verification

Run the [offline guide](../phase-04/README.md). The independent check covers six protocol and twelve frozen file hashes (allowing line endings), trial identities and rates, paired t intervals and values in the manuscript tables. Regeneration plus Git diff checks the SVG, tables and dashboard JSON. This is a secondary analysis of saved outputs. Full-rate source conversion, clinical outcomes, hardware safety and human usability were outside this audit.
