import fs from 'node:fs'
import assert from 'node:assert/strict'
import {baseline} from '../lab/data.js'
import {symmetry} from '../js/ai/pose-engine.js'
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'))
const root='data/benchmark/'
const b=read(root+'phase03b_results.json'), c=read(root+'phase03c_results.json')
const quality=read(root+'dataset_quality_03b.json').trials
const ids=[...b.subjects_dev,...b.subjects_holdout]
assert.equal(new Set(ids).size,12)
assert.equal(b.trials.length,36)
assert.equal(quality.length,36)
assert.equal(c.subject_scenario_rows.length,432)
const trials=b.trials.map(t=>{
  const {subject_id:id,trial_id:trial,loading,split}=t
  const q=quality.find(x=>x.subject_id===id&&x.trial_id===trial)
  const {rows}=read(q.web_json_relpath)
  assert.equal(rows.length,q.rows_50hz_web)
  const update=baseline()
  let prev,steps=0,targets=0,levels=0,coincident=0
  for(const x of rows){
    assert(x.subject_id===id&&x.trial_id===trial&&x.activity===rows[0].activity)
    assert(x.si==null&&x.fatigue==null&&x.baseline==null&&x.pose_confidence==null)
    const si=100-symmetry(x.left_knee_angle,x.right_knee_angle)
    const bin=Math.max(0,Math.floor((si-10)/5+1e-9))
    const {target,level}=update({...x,si})
    if(prev){
      const step=bin!==prev.bin,change=Math.abs(level-prev.level)>1e-8
      steps+=step
      targets+=target!==prev.target
      levels+=change
      coincident+=step&&change
      assert(step||target===prev.target)
    }
    prev={bin,target,level}
  }
  return {id,trial,split,loading,changes200:t.v1_changes,rate200:t.v1_changes_per_min,
    asymDeg:q.asym_mean_deg,romL:q.knee_l_rom,peakL:Math.max(Math.abs(q.vel_l_min),Math.abs(q.vel_l_max)),
    steps50:steps,targets50:targets,levels50:levels,coincident50:coincident}
})
const mean=a=>a.reduce((v,x)=>v+x,0)/a.length
const stats=[]
function summarize(group,metric,values){
  const a=values.toSorted((x,y)=>x-y),n=a.length,m=mean(a)
  assert([4,8,12].includes(n)&&a.every(Number.isFinite))
  const sd=Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(n-1))
  const half=({4:3.182446,8:2.364624,12:2.200985})[n]*sd/Math.sqrt(n)
  function q(p){
    const i=p*(n-1),j=Math.floor(i)
    return a[j]+(i-j)*(a[j+1]-a[j])
  }
  const round=x=>+x.toFixed(5)
  stats.push({group,metric,n,mean:round(m),sd:round(sd),median:round(q(.5)),iqr:round(q(.75)-q(.25)),
    low:sd?round(m-half):null,high:sd?round(m+half):null})
}
const subjects=ids.map(id=>{
  const a=trials.filter(t=>t.id===id)
  assert.equal(a.length,3)
  const row={id,split:a[0].split,rate200:mean(a.map(t=>t.rate200))}
  for(const k of ['rate200','asymDeg','romL','peakL']){
    const val=l=>a.find(t=>t.loading===l)[k]
    row[k+'_loaded']=val('25lbs')-val('0lbs')
    row[k+'_chair']=val('bodyweight_short_noarm')-val('0lbs')
  }
  return row
})
for(const k of Object.keys(subjects[0]).slice(2))summarize('S00',k,subjects.map(x=>x[k]))
for(const split of ['dev','holdout'])summarize(split,'rate200',subjects.filter(x=>x.split===split).map(x=>x.rate200))
assert.equal(c.scenarios.length,12)
for(const {scenario_id:s} of c.scenarios){
  const a=c.subject_scenario_rows.filter(x=>x.scenario_id===s)
  assert.equal(a.length,36)
  for(const [u,v] of [['v2','v1_common'],['v2','v1'],['v1_common','v1']]){
    for(const k of ['coverage','abstention_rate','changes_per_min','total_variation_per_min','oscillation_reversals','transitions_per_min','violations_sum']){
      summarize(s,u+' minus '+v+' '+k,ids.map(id=>{
        const val=model=>a.find(x=>x.subject_id===id&&x.model===model)[k]
        return val(u)-val(v)
      }))
    }
  }
}
const out='research/phase-04/'
fs.mkdirSync(out,{recursive:true})
for(const [key,a] of Object.entries({trials,subjects,stats})){
  fs.writeFileSync(out+key+'.csv',[Object.keys(a[0]),...a.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n')
}
const h3={positive200:trials.filter(t=>t.changes200>0).length,positive50:trials.filter(t=>t.steps50&&t.targets50).length}
for(const k of ['changes200','steps50','targets50','levels50','coincident50'])h3[k]=trials.reduce((s,x)=>s+x[k],0)
fs.writeFileSync(root+'phase04.json',JSON.stringify({h3,stats,subjects,trials},null,2)+'\n')
console.log(h3)

const pos=x=>245+(x+1800)*.126
const chart=stats.slice(0,3).map(({mean,low,high},i)=>{
  const y=66+i*46
  return `<text x="12" y="${y+6}">${['V1 mean','25 lb − 0 lb','Chair − 0 lb'][i]}</text>
  <path stroke="#087e78" stroke-width="4" d="M${pos(low)} ${y}H${pos(high)}"/>
  <circle cx="${pos(mean)}" cy="${y}" r="7" fill="#113b54"/>`
}).join('')
fs.writeFileSync(root+'phase04.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 218">
<rect width="820" height="218" rx="12" fill="#f3f8fa"/>
<g fill="#15374a" font-family="Arial,sans-serif" font-size="19">
<text x="12" y="27" font-weight="bold">V1 output changes/min · 12 participants · mean and 95% CI</text>
${[-1500,-750,0,750,1500,2250].map(x=>`<path stroke="${x?'#cedde2':'#72878c'}" d="M${pos(x)} 40V181"/><text x="${pos(x)}" y="205" text-anchor="middle">${x}</text>`).join('')}
${chart}</g></svg>\n`)
