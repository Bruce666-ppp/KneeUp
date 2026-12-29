import test from 'node:test'
import assert from 'node:assert/strict'
import {AssistEngine} from '../js/ai/assist-engine.js'
import {baseline,synthetic,validate,read,csv,telemetry,camera,packetLog} from './data.js'
import {brace,settings,motion} from './model.js'
import {run,summary} from './run.js'

const xs=synthetic(),normal=run(xs)
const at=(rows,t)=>rows.find(x=>x.timestamp===t)
const scenario=fault=>run(xs,{fault})
test('original adapter, boundary values, custom bases and arbitrary time steps',()=>{
  const ref=new AssistEngine(),fn=baseline()
  let t=0
  for(const activity of ['flat','standup','uphill','stairs','downhill'])
    for(const si of [null,0,10,14.99,15,35,100,120])
      for(const fatigue of [null,60,69,70,100])
        for(const base of [undefined,0,55,{standup:31}]){
          t+=si===100?2100:33
          assert.deepEqual(fn({activity,si,fatigue,baseline:base,timestamp:t}),
            ref.update({activity,si,fatigue,baseline:base},t))
        }
})
test('independent baseline gets the same disturbed values',()=>{
  const r=run(xs,{fault:'one'},{mirror:x=>[x.timestamp,x.si,x.left_knee_angle,x.pressure_left]})
  for(const x of r)assert.deepEqual(x.other.mirror,[x.timestamp,x.si,x.left_knee_angle,x.pressure_left])
  assert.equal(at(r,4000).v1.level,25)
  assert.equal(at(r,4000).v1_common.level,null)
})
test('zero, null, source, unit, subject and time checks',()=>{
  const x=xs[0]
  validate({...x,left_knee_angle:null,right_knee_angle:0})
  for(const patch of [{timestamp:0},{timestamp:-1},{timestamp:NaN},{trial_id:'b'},{subject_id:'p2'},
    {clock:'mismatch'},{source_id:'z'},{pressure_left:0},{data_origin:'xxx'},{si:'0'}])
    assert.throws(()=>validate({...xs[1],...patch},x))
  assert.throws(()=>read('{"sessions":[]}'))
  assert.throws(()=>run([{...x,data_origin:'original_project'}]))
})
test('raw csv, variable interval and null clock gaps',()=>{
  const r=read(csv(xs.slice(0,3).map((x,i)=>({...x,source_id:'unit,"a"',timestamp:[0,38,800][i]}))))
  assert.equal(r.inputs[0].source_id,'unit,"a"')
  assert.equal(run(r.inputs)[2].pose_issue,'TIME_GAP')
  assert.throws(()=>read('timestamp,timestamp\n0,0'))
})
test('original BLE parser preserves packet time and pre-clamp pressure without duplicating single channel',()=>{
  const z=telemetry('{"ts":123,"angleL":99,"pressure":0,"pressureR":1.3}',xs[0],0)
  assert.equal(z.raw_time,123);assert.equal(z.pressure_single,0);assert.equal(z.pressure_left,null)
  assert.equal(run([z],{virtual:false})[0].decision_status,'STOP_SIMULATION')
  assert.throws(()=>telemetry('{"pressure":0}',xs[0],0))
})
test('camera geometry and occlusion',()=>{
  const lm=[]
  for(const i of [23,24,25,26,27,28]) lm[i]={x:i%2,y:Math.floor((i-23)/2),visibility:0.8}
  assert.equal(camera({},25,100,lm).left_knee_angle,180)
  assert.equal(camera({},25,100,null).left_knee_angle,null)
  assert.equal(motion(settings())({...xs[0],pose_confidence:0.1}).pose_issue,'POSE_UNCERTAIN')
})
test('phase dwell and bilateral movement',()=>{
  assert.equal(normal[0].movement_phase,'UNKNOWN')
  assert.deepEqual(new Set(normal.map(x=>x.movement_phase)),new Set(['UNKNOWN','STANDING','ASCENDING','DESCENDING','HOLDING']))
  assert.equal(motion(settings())({...xs[0],right_knee_angle:80}).pose_issue,'SIDE_CONFLICT')
  assert.throws(()=>settings({enter:4,exit:5}))
})
test('causal delay, rise, decay, unequal sides and leak',()=>{
  const p=brace(settings({noise:0,delay:100}))
  assert.equal(p(0,1).pressure_left,0)
  assert.equal(p(100,1).pressure_left,0)
  const v=p(500,0)
  assert.ok(Math.abs(v.pressure_left-(1-Math.exp(-1)))<1e-9)
  assert.ok(v.pressure_right<v.pressure_left)
  assert.ok(p(1500,0).pressure_left<v.pressure_left)
  assert.ok(at(scenario('leak'),5000).pressure_left<normal[100].pressure_left)
})
test('seeded simulation and injection repeat',()=>{
  assert.deepEqual(xs,synthetic())
  assert.notDeepEqual(xs,synthetic(8))
  assert.deepEqual(run(xs,{angleNoise:2}),run(xs,{angleNoise:2}))
  assert.equal(run(xs,{virtual:false})[20].pressure_left,null)
})
for(const [fault,reason] of Object.entries({one:'ANGLE_MISSING',multi:'PRESSURE_MISSING',
  delay:'STALE',freeze:'FREEZE_SUSPECT',conflict:'PRESSURE_CONFLICT',angle:'ANGLE_RANGE',
  jump:'ANGLE_JUMP',pressure:'PRESSURE_RANGE',leak:'TRACKING',stale:'STALE',drop:'PRESSURE_MISSING'})){
  test('fault window '+fault,()=>{
    const rows=scenario(fault)
    assert.equal(rows.filter(r=>r.events.includes(fault)).length,40)
    assert.ok(rows.some(r=>r.events.includes(fault)&&r.reason_codes.includes(reason)))
    for(const stat of Object.values(summary(rows).stats)) assert.deepEqual(stat.failures,[])
  })
}
test('no synthetic EMG inserted',()=>assert.ok(scenario('emg').every(r=>!('emg' in r)&&!r.events.length)))
test('hold expires, recovery and latched stop',()=>{
  const r=scenario('drop')
  assert.equal(at(r,4000).decision_status,'HOLD')
  assert.equal(at(r,4250).decision_status,'ABSTAIN')
  assert.equal(at(r,6000).decision_status,'ACCEPT')
  assert.equal(scenario('pressure').at(-1).decision_status,'STOP_SIMULATION')
  assert.equal(summary(scenario('delay')).stats.v2.latency,300)
})
test('JSON and CSV repeat from clean input, no double injection',()=>{
  const rows=run(xs,{fault:'multi',angleNoise:0.35})
  for(const text of [JSON.stringify({config:rows[0].config,rows}),csv(rows)]){
    const {inputs,config}=read(text)
    assert.deepEqual(run(inputs,config),rows)
  }
})
test('violation ledger and no inferred latency for absent event',()=>{
  const rows=structuredClone(normal)
  rows[12].v2.level=60
  const s=summary(rows)
  assert.ok(s.stats.v2.failures.includes(600))
  assert.equal(s.stats.v2.latency,null)
})
test('NUS file is unverified and does not assume pose confidence',()=>{
  const lines=[7000,7053].map(ts=>JSON.stringify({ts,angleL:95,angleR:98,pressureL:0,pressureR:0.1})).join('\n')
  const rows=run(packetLog(lines,'test'),{virtual:false})
  assert.equal(rows[1].raw_time,7053)
  assert.equal(rows[1].timestamp,53)
  assert.equal(rows[1].original_kind,'unknown')
  assert.equal(rows[1].pressure_left,0)
  assert.equal(rows[1].pose_confidence,null)
  assert.equal(rows[1].decision_status,'ABSTAIN')
})
