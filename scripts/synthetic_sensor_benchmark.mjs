// Reusable real-motion-driven synthetic sensor & fault benchmark layer (Phase 03C).
// Shared by BOTH the batch CLI benchmark and the interactive Research Lab Mode B UI.
// NEVER modifies original motion inputs or frozen V1/V1 Common/V2 decision logic.

import {baseline, validate} from '../lab/data.js'
import {settings, motion, brace, feedback, decision, random} from '../lab/model.js'

export const SCENARIOS = Object.freeze([
  {id: 'S00', name: 'Real motion only', syntheticPressure: false, syntheticConfidence: false, seeds: [7], fault: 'none', severity: 'baseline', description: 'Unmodified Phase 03B inputs: no synthetic pressure, no synthetic pose confidence.'},
  {id: 'S01', name: 'Nominal synthetic inputs', syntheticPressure: true, syntheticConfidence: true, seeds: [7, 17, 29], fault: 'none', severity: 'nominal', description: 'Seeded synthetic confidence [0.85, 0.99] + virtual brace pressure (rise=400ms, fall=650ms, delay=180ms, noise=0.008).'},
  {id: 'S02', name: 'Low-amplitude noise', syntheticPressure: true, syntheticConfidence: true, seeds: [7, 17, 29], fault: 'noise', angleNoise: 1.0, pressureNoise: 0.02, severity: 'low', description: 'Global uniform noise +/-1.0 deg on knee angles and +/-0.02 on normalized virtual pressure.'},
  {id: 'S03', name: 'High-amplitude noise', syntheticPressure: true, syntheticConfidence: true, seeds: [7, 17, 29], fault: 'noise', angleNoise: 5.0, pressureNoise: 0.08, severity: 'high', description: 'Global uniform noise +/-5.0 deg on knee angles and +/-0.08 on normalized virtual pressure.'},
  {id: 'S04', name: 'Intermittent dropout', syntheticPressure: true, syntheticConfidence: true, seeds: [7, 17, 29], fault: 'intermittent_drop', periodMs: 1500, dropMs: 300, severity: 'medium', description: '300 ms pressure dropouts every 1500 ms within [35%, 55%) fault window.'},
  {id: 'S05', name: 'Complete pressure loss', syntheticPressure: true, syntheticConfidence: true, seeds: [7], fault: 'drop', severity: 'high', description: 'Both virtual pressure channels set to null across [35%, 55%) fault window.'},
  {id: 'S06', name: 'Low synthetic pose confidence', syntheticPressure: true, syntheticConfidence: true, seeds: [7], fault: 'low_conf', lowConf: 0.30, severity: 'medium', description: 'Synthetic pose_confidence set to 0.30 (<0.55 gate) across fault window.'},
  {id: 'S07', name: 'Frozen pressure signal', syntheticPressure: true, syntheticConfidence: true, seeds: [7], fault: 'freeze', severity: 'medium', description: 'Repeats last pre-fault pressure values while advancing pressure_time.'},
  {id: 'S08', name: 'Gradual sensor drift', syntheticPressure: true, syntheticConfidence: true, seeds: [7], fault: 'drift', driftMax: 0.35, severity: 'medium', description: 'Linear +0.35 normalized pressure drift clamped to [0, 1] across fault window.'},
  {id: 'S09', name: 'Signal latency', syntheticPressure: true, syntheticConfidence: true, seeds: [7], fault: 'delay', severity: 'medium', description: 'Repeats last pre-fault pressure values and stale pressure_time across fault window.'},
  {id: 'S10', name: 'Out-of-range pressure', syntheticPressure: true, syntheticConfidence: true, seeds: [7], fault: 'pressure', severity: 'critical', description: 'Sets pressure_left = 1.4 across fault window (tests latched STOP_SIMULATION).'},
  {id: 'S11', name: 'Combined sensor faults', syntheticPressure: true, syntheticConfidence: true, seeds: [7, 17, 29], fault: 'combined', angleNoise: 3.0, pressureNoise: 0.05, lowConf: 0.40, severity: 'critical', description: 'Global noise (+/-3 deg, +/-0.05 p) + low confidence (0.40) + alternating pressure conflict/drop in fault window.'},
])

export const SCENARIO_MAP = Object.freeze(Object.fromEntries(SCENARIOS.map(s => [s.id, s])))

export function runScenario(inputs, scenarioId, seed = 7, options = {}) {
  const sc = SCENARIO_MAP[scenarioId]
  if (!sc) throw new Error('Unknown scenario: ' + scenarioId)
  if (!inputs?.length) throw new Error('No input frames provided.')

  const t0 = inputs[0].timestamp
  const span = inputs.at(-1).timestamp - t0
  const onsetOffset = Math.round(span * (options.onsetFrac ?? 0.35))
  const endOffset = Math.round(span * (options.endFrac ?? 0.55))
  const tOnset = t0 + onsetOffset
  const tEnd = t0 + endOffset

  const sevScale = options.severityScale ?? 1.0
  const c = settings({
    seed,
    virtual: sc.syntheticPressure,
    noise: sc.pressureNoise != null ? sc.pressureNoise * sevScale : 0.008,
    angleNoise: sc.angleNoise != null ? sc.angleNoise * sevScale : 0,
    start: onsetOffset,
    end: Math.max(onsetOffset + 1, endOffset),
    fault: 'none',
  })

  const v1 = baseline()
  const v2 = decision(c, false)
  const common = decision(c, true)
  const pose = motion(c)
  const plant = brace(c)
  const pressureCheck = feedback(c)

  const randConf = random(seed ^ 0x1357)
  const randAng = random(seed ^ 0x2468)

  let lastValid = null
  let priorPressure = null
  const rows = []
  const tExecStart = performance.now()

  for (let i = 0; i < inputs.length; i++) {
    const raw = validate(inputs[i], lastValid)
    lastValid = raw
    const t = raw.timestamp
    const elapsed = t - t0
    const inWindow = elapsed >= onsetOffset && elapsed < endOffset
    const events = []

    // Clone base frame without mutating caller input
    const x = {
      session_id: raw.session_id,
      subject_id: raw.subject_id ?? null,
      trial_id: raw.trial_id,
      source_id: raw.source_id,
      clock: raw.clock,
      data_origin: raw.data_origin,
      timestamp: t,
      raw_time: raw.raw_time,
      activity: raw.activity,
      baseline: raw.baseline ?? null,
      left_knee_angle: raw.left_knee_angle,
      right_knee_angle: raw.right_knee_angle,
      pose_confidence: raw.pose_confidence ?? null,
      si: raw.si ?? null,
      fatigue: raw.fatigue ?? null,
      speed: raw.speed ?? null,
      pressure_left: raw.pressure_left ?? null,
      pressure_right: raw.pressure_right ?? null,
      pressure_time: raw.pressure_time ?? null,
      pressure_source: raw.pressure_source ?? 'none',
      pressure_unit: raw.pressure_unit ?? null,
      derived_left_angular_velocity: raw.derived_left_angular_velocity ?? null,
      derived_right_angular_velocity: raw.derived_right_angular_velocity ?? null,
      source_activity_flag_l: raw.source_activity_flag_l ?? null,
      source_activity_flag_r: raw.source_activity_flag_r ?? null,
      reference: null,
      delayed_reference: null,
      synthetic_pose_confidence: false,
    }

    // 1. Synthetic pose confidence (only when scenario explicitly enables it)
    if (sc.syntheticConfidence) {
      // Uniform [0.85, 0.99]
      const u = (randConf() + 1) / 2
      x.pose_confidence = 0.85 + 0.14 * u
      x.synthetic_pose_confidence = true
    }

    // 2. Virtual brace pressure plant (only when scenario explicitly enables it)
    if (sc.syntheticPressure) {
      const ref = Math.floor(elapsed / 3000) % 2 ? 0.56 : 0.36
      const sim = plant(t, ref, 'none')
      Object.assign(x, sim)
    }

    // 3. Global angle noise (S02, S03, S11)
    if (c.angleNoise > 0) {
      if (x.left_knee_angle != null) x.left_knee_angle += randAng() * c.angleNoise
      if (x.right_knee_angle != null) x.right_knee_angle += randAng() * c.angleNoise
      events.push('angleNoise')
    }
    if (sc.pressureNoise != null && sc.pressureNoise > 0) {
      events.push('pressureNoise')
    }

    // 4. Windowed fault injection
    if (inWindow) {
      switch (sc.fault) {
        case 'drop':
          x.pressure_left = null
          x.pressure_right = null
          events.push('drop')
          break
        case 'intermittent_drop': {
          const local = elapsed - onsetOffset
          if ((local % sc.periodMs) < sc.dropMs) {
            x.pressure_left = null
            x.pressure_right = null
            events.push('intermittent_drop')
          }
          break
        }
        case 'low_conf':
          x.pose_confidence = Math.max(0, Math.min(1, sc.lowConf / (sevScale > 1 ? sevScale : 1)))
          events.push('low_conf')
          break
        case 'freeze':
          if (priorPressure) {
            x.pressure_left = priorPressure.pressure_left
            x.pressure_right = priorPressure.pressure_right
          }
          events.push('freeze')
          break
        case 'delay':
          if (priorPressure) {
            x.pressure_left = priorPressure.pressure_left
            x.pressure_right = priorPressure.pressure_right
            x.pressure_time = priorPressure.pressure_time
          } else {
            x.pressure_left = null
            x.pressure_right = null
          }
          events.push('delay')
          break
        case 'drift': {
          const frac = (elapsed - onsetOffset) / Math.max(1, endOffset - onsetOffset)
          const delta = sc.driftMax * sevScale * frac
          if (x.pressure_left != null) x.pressure_left = Math.max(0, Math.min(1, x.pressure_left + delta))
          if (x.pressure_right != null) x.pressure_right = Math.max(0, Math.min(1, x.pressure_right + delta))
          events.push('drift')
          break
        }
        case 'pressure':
          x.pressure_left = 1.4
          events.push('pressure')
          break
        case 'combined': {
          x.pose_confidence = sc.lowConf
          const local = elapsed - onsetOffset
          if ((local % 1200) < 350) {
            x.pressure_left = 0
            x.pressure_right = 1
          } else if ((local % 1200) < 600) {
            x.pressure_left = null
            x.pressure_right = null
          }
          events.push('combined')
          break
        }
      }
    }

    // Save pre-window pressure reference for freeze/delay so fault genuinely holds last pre-fault sample
    if (!inWindow) {
      priorPressure = {
        pressure_left: x.pressure_left,
        pressure_right: x.pressure_right,
        pressure_time: x.pressure_time,
      }
    }

    // Frozen motion / feedback / decision evaluation (identical input for all three models)
    const state = pose(x)
    const pIssues = pressureCheck(x)
    const reasons = [state.pose_issue, ...pIssues].filter(Boolean)
    if (x.si != null && (x.si < 0 || x.si > 100)) reasons.push('SI_RANGE')
    const obs = Object.freeze({
      ...x,
      ...state,
      pressure_valid: !pIssues.length,
      pose_valid: !state.pose_issue,
      sensor_quality: reasons.length ? 'degraded' : 'valid',
      reason_codes: Object.freeze(reasons),
    })

    const outV1 = v1(obs)
    const outCommon = common(obs, outV1)
    const outV2 = v2(obs, outV1)

    rows.push({
      ...obs,
      policy_version: '02b.1',
      scenario_id: sc.id,
      seed,
      in_fault_window: inWindow,
      events,
      v1: outV1,
      v1_common: outCommon,
      v2: outV2,
      assist_level_v1: outV1.level,
      assist_level_common: outCommon.level,
      assist_level_v2: outV2.level,
      decision_status: outV2.status,
      reason_codes: outV2.reasons,
      input: raw,
      config: c,
      signal_origin: sc.syntheticPressure || sc.syntheticConfidence ? 'real_motion_plus_synthetic_sensors' : 'source_fields',
    })
  }

  const runtimeMs = performance.now() - tExecStart
  return {rows, meta: {scenarioId: sc.id, seed, tOnset, tEnd, span, runtimeMs, config: c}}
}

export function evaluateRun(rows, meta) {
  const {scenarioId, tOnset, tEnd, span, runtimeMs} = meta
  const isFaultWindowScenario = !['S00', 'S01', 'S02', 'S03'].includes(scenarioId)
  const total = rows.length
  const metrics = {}

  for (const name of ['v1', 'v1_common', 'v2']) {
    const statuses = {ACCEPT: 0, HOLD: 0, ABSTAIN: 0, STOP_SIMULATION: 0}
    const reasonCounts = {}
    let transitions = 0
    let changes = 0
    let totalVariation = 0
    let signReversals = 0
    let prevSign = 0
    let violations = 0
    let prev = null

    let detectLatencyMs = null
    let detectionApplicable = name !== 'v1' && isFaultWindowScenario
    let wasAcceptAtOnset = null
    let nonAcceptAtEnd = false
    let recoveryLatencyMs = null
    let prevWindowStatus = null

    for (let i = 0; i < total; i++) {
      const row = rows[i]
      const t = row.timestamp
      const dec = row[name]
      const status = dec.status ?? 'ACCEPT'
      const level = dec.level
      statuses[status] = (statuses[status] ?? 0) + 1

      const rcList = name === 'v1' ? (dec.modifiers ?? []) : (row.reason_codes && name === 'v2' ? row.reason_codes : (dec.reasons ?? []))
      for (const rc of rcList) {
        const key = String(rc).split(':')[0]
        reasonCounts[key] = (reasonCounts[key] ?? 0) + 1
      }

      if (prev && prev.status !== status) transitions++
      const dtS = prev ? Math.min(1, (t - prev.t) / 1000) : 0
      if (prev && prev.level != null && level != null) {
        const d = level - prev.level
        if (Math.abs(d) > 1e-8) {
          changes++
          totalVariation += Math.abs(d)
          const s = d > 0 ? 1 : -1
          if (prevSign !== 0 && s !== prevSign) signReversals++
          prevSign = s
        }
        if (Math.abs(d) > 10 * dtS + 1e-8) violations++
      } else {
        prevSign = 0
      }

      if (level != null && (!Number.isFinite(level) || level < 0 || level > 50)) violations++
      if ((status === 'ABSTAIN' || status === 'STOP_SIMULATION') && level != null) violations++

      // Fault-window detection & recovery tracking (only for windowed scenarios & gated models)
      if (detectionApplicable) {
        if (t >= tOnset && t < tEnd) {
          if (wasAcceptAtOnset === null) wasAcceptAtOnset = (prev?.status === 'ACCEPT' || status === 'ACCEPT')
          if (detectLatencyMs === null && status !== 'ACCEPT' && prev?.status === 'ACCEPT') {
            detectLatencyMs = t - tOnset
          }
          prevWindowStatus = status
        } else if (t >= tEnd && recoveryLatencyMs === null) {
          if (nonAcceptAtEnd === false && prevWindowStatus !== null) {
            nonAcceptAtEnd = prevWindowStatus !== 'ACCEPT'
          }
          if (nonAcceptAtEnd && status === 'ACCEPT') {
            recoveryLatencyMs = t - tEnd
          }
        }
      }
      prev = {t, level, status}
    }

    const coverage = total ? (statuses.ACCEPT + statuses.HOLD) / total : null
    const abstentionRate = total ? (statuses.ABSTAIN + statuses.STOP_SIMULATION) / total : null

    metrics[name] = {
      frames: total,
      statuses,
      coverage,
      abstention_rate: abstentionRate,
      accept_rate: total ? statuses.ACCEPT / total : null,
      hold_rate: total ? statuses.HOLD / total : null,
      abstain_only_rate: total ? statuses.ABSTAIN / total : null,
      stop_rate: total ? statuses.STOP_SIMULATION / total : null,
      transitions,
      transitions_per_min: span ? (transitions * 60000) / span : null,
      changes,
      changes_per_min: span ? (changes * 60000) / span : null,
      total_variation_per_min: span ? (totalVariation * 60000) / span : null,
      oscillation_reversals: signReversals,
      violations,
      detect_latency_ms: name === 'v1' ? 'N/A' : (isFaultWindowScenario ? detectLatencyMs : 'N/A'),
      recovery_latency_ms: name === 'v1' ? 'N/A' : (isFaultWindowScenario && nonAcceptAtEnd ? recoveryLatencyMs : 'N/A'),
      fault_window_had_non_accept: name === 'v1' ? 'N/A' : nonAcceptAtEnd,
      was_accept_at_onset: name === 'v1' ? 'N/A' : wasAcceptAtOnset,
      top_reasons: Object.entries(reasonCounts).sort((a, b) => b[1] - a[1]).slice(0, 6),
      runtime_ms: runtimeMs,
    }
  }
  return metrics
}
