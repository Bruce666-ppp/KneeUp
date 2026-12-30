import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {once} from 'node:events'
import {read, synthetic} from './data.js'
import {run, summary} from './run.js'
import {serve} from './serve.mjs'

const jsonText = fs.readFileSync(new URL('../data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json', import.meta.url), 'utf8')
const csvText = fs.readFileSync(new URL('../data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.csv', import.meta.url), 'utf8')

test('public_real JSON preserves provenance and V2 legitimately abstains', () => {
  const {inputs, config, provenance} = read(jsonText)
  assert.equal(inputs.length, 2501)
  assert.equal(config.virtual, false)
  assert.equal(provenance.license, 'CC-BY-4.0')
  assert.equal(provenance.subject_id, 'AB01')
  const rows = run(inputs, config)
  const s = summary(rows)
  assert.equal(s.frames, 2501)
  assert.equal(s.span, 12500)
  assert.equal(s.stats.v2.statuses.ABSTAIN, 2501)
  assert.equal(s.stats.v1_common.statuses.ABSTAIN, 2501)
  assert.deepEqual(s.stats.v2.failures, [])
  assert.deepEqual(s.stats.v1_common.failures, [])
  assert.equal(rows[0].subject_id, 'AB01')
  assert.equal(rows[0].pose_confidence, null)
  assert.equal(rows[0].pressure_left, null)
  assert.equal(rows[0].pressure_source, 'none')
  assert.equal(rows[0].movement_phase, 'UNKNOWN')
  assert.equal(rows[1].derived_left_angular_velocity != null, true)
  assert.equal(rows[0].source_activity_flag_l, 0)
})

test('public_real CSV round-trips and enforces virtual:false when caller specifies it', () => {
  const {inputs, config, provenance} = read(csvText)
  assert.equal(inputs.length, 2501)
  assert.equal(config, undefined)
  assert.equal(provenance, null)
  const rows = run(inputs, {virtual: false})
  assert.equal(rows[0].pressure_left, null)
  assert.equal(rows[0].pressure_source, 'none')
  assert.equal(rows[0].decision_status, 'ABSTAIN')
  assert.equal(rows[1].derived_left_angular_velocity != null, true)
})

test('virtual pressure remains visibly separated from public_real motion', () => {
  const {inputs} = read(jsonText)
  const rows = run(inputs, {virtual: true})
  assert.equal(rows[0].data_origin, 'public_real')
  assert.equal(rows[0].pressure_source, 'simulation')
  assert.equal(rows[0].pose_confidence, null)
  // Still abstains because pose_confidence is absent
  assert.equal(rows[0].decision_status, 'ABSTAIN')
})

test('synthetic replay remains unchanged', () => {
  const rows = run(synthetic(), {fault: 'none'})
  const s = summary(rows)
  assert.equal(s.frames, 241)
  assert.equal(s.stats.v2.statuses.ACCEPT, 234)
  assert.equal(s.stats.v2.statuses.ABSTAIN, 7)
  assert.deepEqual(s.stats.v2.failures, [])
})

test('local server serves processed public trial read-only and blocks raw directory', async () => {
  const server = serve(0)
  await once(server, 'listening')
  const base = 'http://127.0.0.1:' + server.address().port
  try {
    const rJson = await fetch(base + '/data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json')
    assert.equal(rJson.status, 200)
    const rCsv = await fetch(base + '/data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.csv')
    assert.equal(rCsv.status, 200)
    assert.match(rCsv.headers.get('content-type') || '', /text\/csv/)
    const rRaw = await fetch(base + '/data/raw/scherpereel/AB01/squats_1_0lbs/AB01_squats_1_0lbs_angle.csv')
    assert.equal(rRaw.status, 404)
  } finally {
    server.close()
  }
})
