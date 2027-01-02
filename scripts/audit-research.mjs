import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const text=p=>fs.readFileSync(p,'utf8').replaceAll('\r','')
const json=p=>JSON.parse(text(p))
for(const item of [...json('data/manifests/baseline_freeze_phase03a.json').files,...json('data/manifests/protocol_hashes.json').protocols]){
  const s=text(item.path)
  assert([s,s.replaceAll('\n','\r\n')].some(v=>createHash('sha256').update(v).digest('hex')===item.sha256),item.path)
}
const load=name=>json('data/benchmark/'+name+'.json')
const b=load('phase03b_results'),c=load('phase03c_results'),d=load('phase04'),q=load('dataset_quality_03b')
const ms=text('research/phase-04/Manuscript_EN.md').replaceAll('−','-')
const sum=a=>a.reduce((x,y)=>x+y,0)
const mean=a=>sum(a)/a.length
const ids=[...new Set(b.trials.map(x=>x.subject_id))]
assert.equal(ids.length,12)
assert.equal(sum(b.trials.map(x=>x.frames)),289776)
assert.equal(sum(q.trials.map(x=>x.angle_oor_frames)),19246)
assert.equal(sum(b.trials.map(x=>x.v1_changes)),32560)
assert(b.trials.every(x=>x.v1_changes>0&&x.v1_coverage===1&&x.v2_coverage===0&&x.v1_common_coverage===0))
assert.equal(c.total_paired_runs,792)
assert.equal(c.total_single_model_evals,2376)
assert.deepEqual(d.h3,{positive200:36,positive50:36,changes200:32560,steps50:958,targets50:917,levels50:8108,coincident50:952})
for(const id of ids){
  const a=b.trials.filter(x=>x.subject_id===id)
  assert.deepEqual(a.map(x=>x.loading).sort(),['0lbs','25lbs','bodyweight_short_noarm'])
  for(const t of a){
    const r=q.trials.find(x=>x.subject_id===id&&x.trial_id===t.trial_id)
    assert.equal(r.rows_200hz,t.frames)
    assert.equal(r.duplicates+r.non_monotonic,0)
    assert(Math.abs(t.v1_changes*60/t.duration_s-t.v1_changes_per_min)<0.00501)
  }
}
function check(group,metric,a){
  const r=d.stats.find(x=>x.group===group&&x.metric===metric)
  const m=mean(a),h=2.200985*Math.sqrt(sum(a.map(x=>(x-m)**2))/132)
  assert.equal(r.n,12)
  for(const [k,x] of [['mean',m],['low',m-h],['high',m+h]]){
    if(k!=='mean'&&Math.max(...a)===Math.min(...a)){assert.equal(r[k],null);continue}
    assert(Math.abs(r[k]-x)<0.00001,group+' '+metric+' '+k)
  }
}
for(const key of ['rate200','asymDeg','romL','peakL']){
  for(const [suffix,load] of [['',''],['_loaded','25lbs'],['_chair','bodyweight_short_noarm']]){
    if(!suffix&&key!=='rate200')continue
    check('S00',key+suffix,ids.map(id=>{
      const a=b.trials.filter(t=>t.subject_id===id)
      const value=l=>{
        const t=a.find(t=>t.loading===l)
        const r=q.trials.find(x=>x.subject_id===id&&x.trial_id===t.trial_id)
        return {rate200:t.v1_changes_per_min,asymDeg:r.asym_mean_deg,romL:r.knee_l_rom,peakL:Math.max(Math.abs(r.vel_l_min),Math.abs(r.vel_l_max))}[key]
      }
      return load?value(load)-value('0lbs'):mean(a.map(t=>value(t.loading)))
    }))
  }
}
for(const r of d.stats.filter(x=>x.metric.includes(' minus '))){
  const [u,,v,k]=r.metric.split(' ')
  check(r.group,r.metric,ids.map(id=>{
    const a=c.subject_scenario_rows.filter(x=>x.subject_id===id&&x.scenario_id===r.group)
    return a.find(x=>x.model===u)[k]-a.find(x=>x.model===v)[k]
  }))
}
for(const r of d.stats.filter((x,i)=>i<7||(['S01','S02'].includes(x.group)&&x.metric==='v2 minus v1_common total_variation_per_min'))){
  assert(ms.includes([r.mean.toFixed(2),r.low.toFixed(2)+' to '+r.high.toFixed(2)].join(' | '))||ms.includes(r.mean.toFixed(2)+' ('+r.low.toFixed(2)+' to '+r.high.toFixed(2)+')'),r.metric)
}
assert(load('web_trial_index').citation.includes('10, 924'))
assert(ms.includes('10, 924'))
console.log('Protocol and baseline hashes, trial accounting, participant contrasts and manuscript tables passed.')
