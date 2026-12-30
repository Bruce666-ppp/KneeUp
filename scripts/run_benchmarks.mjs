#!/usr/bin/env node
// Runs BOTH preregistered benchmarks on FULL native 200 Hz data across all valid Phase 03B trials:
//  - Phase 03B: Real-motion-only benchmark (S00, unmodified null pose_confidence / null pressure)
//  - Phase 03C: Real-motion-driven synthetic sensor robustness benchmark (S00-S11, multi-seed)
// Exports compact JSON & CSV results for analysis, plotting, and Research Lab Results Dashboard.

import fs from 'node:fs'
import path from 'node:path'
import {read} from '../lab/data.js'
import {SCENARIOS, runScenario, evaluateRun} from './synthetic_sensor_benchmark.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const QUALITY_PATH = path.join(ROOT, 'data', 'benchmark', 'dataset_quality_03b.json')
const PROC_ROOT = path.join(ROOT, 'data', 'processed', 'scherpereel_03b')
const OUT_DIR = path.join(ROOT, 'data', 'benchmark')
fs.mkdirSync(OUT_DIR, {recursive: true})

const mean = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null
const sd = arr => {
  if (arr.length < 2) return null
  const m = mean(arr)
  return Math.sqrt(arr.reduce((s, x) => s + (x - m) ** 2, 0) / (arr.length - 1))
}
const quantile = (arr, q) => {
  if (!arr.length) return null
  const s = [...arr].sort((a, b) => a - b)
  const pos = (s.length - 1) * q
  const lo = Math.floor(pos), hi = Math.ceil(pos)
  return s[lo] + (s[hi] - s[lo]) * (pos - lo)
}
const round = (v, d = 4) => v == null || !Number.isFinite(v) ? v : Number(v.toFixed(d))

function summarizeNumbers(arr) {
  const clean = arr.filter(v => typeof v === 'number' && Number.isFinite(v))
  if (!clean.length) return {n: 0, mean: null, sd: null, median: null, iqr: null, min: null, max: null}
  const q1 = quantile(clean, 0.25), q3 = quantile(clean, 0.75)
  return {
    n: clean.length,
    mean: round(mean(clean)),
    sd: round(sd(clean)),
    median: round(quantile(clean, 0.5)),
    iqr: round(q3 - q1),
    min: round(Math.min(...clean)),
    max: round(Math.max(...clean)),
  }
}

function main() {
  const quality = JSON.parse(fs.readFileSync(QUALITY_PATH, 'utf8'))
  const trials = quality.trials
  console.log(`Loaded ${trials.length} valid trials across ${quality.subject_count} subjects`)

  const allRuns = []
  const phase03bTrials = []
  const tStartAll = performance.now()

  for (const tInfo of trials) {
    const jsonPath = path.join(ROOT, 'data', 'processed', 'scherpereel_03b', tInfo.subject_id, `${tInfo.subject_id}_${tInfo.trial_id}_kneeup.json`)
    const doc = read(fs.readFileSync(jsonPath, 'utf8'))
    const inputs = doc.inputs

    for (const sc of SCENARIOS) {
      for (const seed of sc.seeds) {
        const {rows, meta} = runScenario(inputs, sc.id, seed)
        const evalRes = evaluateRun(rows, meta)
        const rec = {
          subject_id: tInfo.subject_id,
          trial_id: tInfo.trial_id,
          activity_group: tInfo.activity_group,
          loading: tInfo.loading,
          split: tInfo.split,
          scenario_id: sc.id,
          seed,
          duration_s: tInfo.duration_s,
          frames: rows.length,
          metrics: evalRes,
        }
        allRuns.push(rec)
        if (sc.id === 'S00') {
          phase03bTrials.push(rec)
        }
      }
    }
    console.log(`DONE ${tInfo.subject_id}/${tInfo.trial_id} (${inputs.length} frames × ${SCENARIOS.reduce((s, x) => s + x.seeds.length, 0)} runs)`)
  }
  const totalRuntimeMs = Math.round(performance.now() - tStartAll)
  console.log(`All ${allRuns.length} paired runs (${allRuns.length * 3} single-model evaluations) finished in ${totalRuntimeMs} ms`)

  // Subject-level aggregation per scenario & model (avoids pseudo-replication across frames/trials/seeds)
  const subjects = [...new Set(trials.map(t => t.subject_id))].sort()
  const models = ['v1', 'v1_common', 'v2']
  const scenarioSummary = []
  const subjectScenarioRows = []

  for (const sc of SCENARIOS) {
    const scRuns = allRuns.filter(r => r.scenario_id === sc.id)
    const entry = {
      scenario_id: sc.id,
      name: sc.name,
      severity: sc.severity,
      seeds: sc.seeds,
      total_runs: scRuns.length,
      subjects_n: subjects.length,
      models: {},
      paired_diffs_subject_level: {},
    }

    const bySubjModel = {}
    for (const m of models) {
      bySubjModel[m] = {}
      const subjCov = [], subjAbs = [], subjTrans = [], subjChg = [], subjTv = [], subjOsc = [], subjViol = [], subjDet = [], subjRec = []
      let detNotNull = 0, recNotNull = 0, detTotal = 0, recTotal = 0

      for (const s of subjects) {
        const sr = scRuns.filter(r => r.subject_id === s)
        const cov = mean(sr.map(r => r.metrics[m].coverage))
        const abs = mean(sr.map(r => r.metrics[m].abstention_rate))
        const trn = mean(sr.map(r => r.metrics[m].transitions_per_min))
        const chg = mean(sr.map(r => r.metrics[m].changes_per_min))
        const tv = mean(sr.map(r => r.metrics[m].total_variation_per_min))
        const osc = mean(sr.map(r => r.metrics[m].oscillation_reversals))
        const vio = sr.reduce((a, r) => a + r.metrics[m].violations, 0)

        const detVals = sr.map(r => r.metrics[m].detect_latency_ms).filter(v => typeof v === 'number')
        const recVals = sr.map(r => r.metrics[m].recovery_latency_ms).filter(v => typeof v === 'number')
        detTotal += sr.filter(r => r.metrics[m].detect_latency_ms !== 'N/A').length
        recTotal += sr.filter(r => r.metrics[m].recovery_latency_ms !== 'N/A').length
        detNotNull += detVals.length
        recNotNull += recVals.length

        const detM = detVals.length ? mean(detVals) : null
        const recM = recVals.length ? mean(recVals) : null

        subjCov.push(cov); subjAbs.push(abs); subjTrans.push(trn); subjChg.push(chg)
        subjTv.push(tv); subjOsc.push(osc); subjViol.push(vio)
        if (detM != null) subjDet.push(detM)
        if (recM != null) subjRec.push(recM)

        bySubjModel[m][s] = {cov, abs, trn, chg, tv, osc, vio, detM, recM}
        subjectScenarioRows.push({
          scenario_id: sc.id,
          subject_id: s,
          split: trials.find(t => t.subject_id === s).split,
          model: m,
          runs_n: sr.length,
          coverage: round(cov),
          abstention_rate: round(abs),
          transitions_per_min: round(trn),
          changes_per_min: round(chg),
          total_variation_per_min: round(tv),
          oscillation_reversals: round(osc),
          violations_sum: vio,
          detect_latency_mean_ms: m === 'v1' ? 'N/A' : round(detM),
          recovery_latency_mean_ms: m === 'v1' ? 'N/A' : round(recM),
        })
      }

      entry.models[m] = {
        coverage: summarizeNumbers(subjCov),
        abstention_rate: summarizeNumbers(subjAbs),
        transitions_per_min: summarizeNumbers(subjTrans),
        changes_per_min: summarizeNumbers(subjChg),
        total_variation_per_min: summarizeNumbers(subjTv),
        oscillation_reversals: summarizeNumbers(subjOsc),
        violations_total: scRuns.reduce((a, r) => a + r.metrics[m].violations, 0),
        detect_latency_ms: m === 'v1' ? 'N/A' : {...summarizeNumbers(subjDet), detected_runs: detNotNull, applicable_runs: detTotal},
        recovery_latency_ms: m === 'v1' ? 'N/A' : {...summarizeNumbers(subjRec), recovered_runs: recNotNull, applicable_runs: recTotal},
        runtime_ms_mean: round(mean(scRuns.map(r => r.metrics[m].runtime_ms)), 2),
      }
    }

    // Subject-level paired difference: V2 - V1 Common
    const dCov = subjects.map(s => bySubjModel.v2[s].cov - bySubjModel.v1_common[s].cov)
    const dChg = subjects.map(s => bySubjModel.v2[s].chg - bySubjModel.v1_common[s].chg)
    const dTv = subjects.map(s => bySubjModel.v2[s].tv - bySubjModel.v1_common[s].tv)
    const dOsc = subjects.map(s => bySubjModel.v2[s].osc - bySubjModel.v1_common[s].osc)
    const dCovV2V1 = subjects.map(s => bySubjModel.v2[s].cov - bySubjModel.v1[s].cov)
    entry.paired_diffs_subject_level = {
      v2_minus_v1_common_coverage: summarizeNumbers(dCov),
      v2_minus_v1_common_changes_per_min: summarizeNumbers(dChg),
      v2_minus_v1_common_tv_per_min: summarizeNumbers(dTv),
      v2_minus_v1_common_oscillation: summarizeNumbers(dOsc),
      v2_minus_v1_coverage: summarizeNumbers(dCovV2V1),
    }

    scenarioSummary.push(entry)
  }

  // Write Phase 03B results JSON & subject-level CSV
  const phase03bSummary = {
    protocol_version: '03b.protocol.v1',
    subjects_n: quality.subject_count,
    trials_n: trials.length,
    total_frames_200hz: quality.total_frames_200hz,
    total_duration_s: quality.total_duration_s,
    subjects_dev: quality.subjects_dev,
    subjects_holdout: quality.subjects_holdout,
    scenario_s00: scenarioSummary.find(s => s.scenario_id === 'S00'),
    trials: phase03bTrials.map(r => ({
      subject_id: r.subject_id,
      trial_id: r.trial_id,
      activity_group: r.activity_group,
      loading: r.loading,
      split: r.split,
      duration_s: r.duration_s,
      frames: r.frames,
      v1_coverage: r.metrics.v1.coverage,
      v1_changes: r.metrics.v1.changes,
      v1_changes_per_min: round(r.metrics.v1.changes_per_min, 2),
      v1_violations: r.metrics.v1.violations,
      v1_common_coverage: r.metrics.v1_common.coverage,
      v1_common_abstention: r.metrics.v1_common.abstention_rate,
      v1_common_violations: r.metrics.v1_common.violations,
      v2_coverage: r.metrics.v2.coverage,
      v2_abstention: r.metrics.v2.abstention_rate,
      v2_violations: r.metrics.v2.violations,
      v2_top_reasons: r.metrics.v2.top_reasons,
    })),
  }
  fs.writeFileSync(path.join(OUT_DIR, 'phase03b_results.json'), JSON.stringify(phase03bSummary, null, 2) + '\n')

  // Write Phase 03C summary JSON (compact for dashboard + GitHub)
  const phase03cSummary = {
    protocol_version: '03c.protocol.v1',
    designation: 'Real-motion-driven synthetic sensor benchmark',
    subjects_n: quality.subject_count,
    trials_n: trials.length,
    total_paired_runs: allRuns.length,
    total_single_model_evals: allRuns.length * 3,
    total_runtime_ms: totalRuntimeMs,
    scenarios: scenarioSummary,
    subject_scenario_rows: subjectScenarioRows,
  }
  fs.writeFileSync(path.join(OUT_DIR, 'phase03c_results.json'), JSON.stringify(phase03cSummary, null, 2) + '\n')

  // Write Phase 03C CSV (compact model comparison results)
  const csvKeys = Object.keys(subjectScenarioRows[0])
  const csvLines = [csvKeys.join(',')]
  for (const r of subjectScenarioRows) {
    csvLines.push(csvKeys.map(k => r[k] == null ? '' : String(r[k])).join(','))
  }
  fs.writeFileSync(path.join(ROOT, 'research', 'phase-03c', '05_Model_Comparison_Results.csv'), csvLines.join('\r\n') + '\r\n')

  // Write Phase 03B subject-level analysis CSV
  const subjCsvRows = []
  for (const s of subjects) {
    const qt = trials.filter(t => t.subject_id === s)
    const rt = phase03bTrials.filter(r => r.subject_id === s)
    subjCsvRows.push({
      subject_id: s,
      split: qt[0].split,
      mass_kg: qt[0].subject_mass_kg,
      trials_n: qt.length,
      total_duration_s: round(qt.reduce((a, x) => a + x.duration_s, 0), 2),
      total_frames_200hz: qt.reduce((a, x) => a + x.rows_200hz, 0),
      knee_l_rom_mean_deg: round(mean(qt.map(x => x.knee_l_rom)), 2),
      knee_r_rom_mean_deg: round(mean(qt.map(x => x.knee_r_rom)), 2),
      asym_max_deg: round(Math.max(...qt.map(x => x.asym_max_deg)), 2),
      v1_coverage: round(mean(rt.map(r => r.metrics.v1.coverage)), 4),
      v1_changes_per_min_mean: round(mean(rt.map(r => r.metrics.v1.changes_per_min)), 2),
      v1_common_abstention: round(mean(rt.map(r => r.metrics.v1_common.abstention_rate)), 4),
      v2_abstention: round(mean(rt.map(r => r.metrics.v2.abstention_rate)), 4),
      side_conflict_gt32_frames: qt.reduce((a, x) => a + x.side_conflict_gt32_frames, 0),
      speed_gt350_frames: qt.reduce((a, x) => a + x.speed_gt350_frames, 0),
    })
  }
  const sKeys = Object.keys(subjCsvRows[0])
  fs.writeFileSync(
    path.join(ROOT, 'research', 'phase-03b', '07_Subject_Level_Analysis.csv'),
    [sKeys.join(','), ...subjCsvRows.map(r => sKeys.map(k => r[k]).join(','))].join('\r\n') + '\r\n',
  )

  console.log('Wrote phase03b_results.json, phase03c_results.json, 05_Model_Comparison_Results.csv, 07_Subject_Level_Analysis.csv')
}

main()
