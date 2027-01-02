import {read,csv} from './data.js'
import {SCENARIOS,SCENARIO_MAP,runScenario,evaluateRun} from '../scripts/synthetic_sensor_benchmark.mjs'

const $=id=>document.getElementById(id)
const DATA='../data/benchmark/'
const MODELS={v1:'V1 Original',v1_common:'V1 Common',v2:'V2 Candidate'}
const STATUS={ACCEPT:'--status-safe',HOLD:'--status-warn',ABSTAIN:'--gray-400',STOP_SIMULATION:'--status-danger'}
const ACTIVITY={squats:'Squat',sit_to_stand:'Sit-to-stand'}
const css=name=>getComputedStyle(document.documentElement).getPropertyValue(name).trim()
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
const num=(v,d=1)=>v==null?'—':typeof v==='number'?v.toFixed(d):v
const pct=v=>v==null?'—':(v*100).toFixed(1)+'%'

let tab='replay',index,inputs=[],rows=[],cursor=0,timer=null,token=0

async function json(path){
  const r=await fetch(DATA+path)
  if(!r.ok)throw Error('Could not load '+path+' (HTTP '+r.status+').')
  return r.json()
}
function fail(e){stop();$('message').dataset.error='true';$('message').textContent=e.message}
function table(node,head,body){
  node.replaceChildren()
  const tr=el('tr');head.forEach(h=>tr.append(el('th',h)));node.append(tr)
  for(const row of body){const r=el('tr');for(const c of row){const td=el('td');c instanceof Node?td.append(c):td.textContent=c;r.append(td)}node.append(r)}
  return node
}
function options(select,values,label=v=>v){
  const prior=select.value
  select.replaceChildren(...values.map(v=>new Option(label(v),v)))
  if(values.includes(prior))select.value=prior
}
const loading=t=>t.loading==='0lbs'?'0 lb':t.loading==='25lbs'?'25 lb':'no arms'
function filter(){
  const mine=index.trials.filter(t=>t.subject_id===$('subject').value)
  options($('activity'),[...new Set(mine.map(t=>t.activity_group))],v=>ACTIVITY[v]??v)
  const list=mine.filter(t=>t.activity_group===$('activity').value)
  options($('trial'),list.map(t=>t.id),id=>{const t=list.find(x=>x.id===id);return t.trial_id+' ('+loading(t)+')'})
}
async function loadTrial(){
  stop()
  const mine=++token,t=index.trials.find(x=>x.id===$('trial').value)
  $('message').dataset.error='false';$('message').textContent='Loading trial…'
  $('motion-download').disabled=true
  rows=[];inputs=[]
  const doc=await json(t.path.replace('data/benchmark/',''))
  if(mine!==token)return
  inputs=read(doc).inputs
  $('motion-download').onclick=()=>{
    const provenance={...doc.provenance,attribution:index.citation,
      license_url:'https://creativecommons.org/licenses/by/4.0/',
      adaptations:'Converted knee angles, recomputed velocity, selected channels, downsampled to 50 Hz. Citation corrected.'}
    download(t.id+'-50Hz.json',JSON.stringify({...doc,provenance}),'application/json')
  }
  $('motion-download').disabled=false
  const meta=$('meta');meta.replaceChildren()
  for(const [k,v] of [['Data provenance',index.citation],['Dataset license',index.license.replaceAll('-',' ')+' (converted and downsampled)'],
    ['Available modalities',t.available.join(', ')],['Missing modalities',t.missing.join(', ')],
    ['Sampling frequency',index.native_hz+' Hz source, '+index.web_replay_hz+' Hz replay'],['Trial duration',t.duration_s+' s'],
    ['Partition',t.split==='dev'?'Development':'Holdout']]){const d=el('div');d.append(el('dt',k),el('dd',v));meta.append(d)}
  $('message').textContent=''
  compute()
}
function compute(){
  if(!inputs.length)return
  stop()
  const fault=tab==='fault',id=fault?$('scenario').value:'S00',sc=SCENARIO_MAP[id]
  const seed=fault?Number($('seed').value):7
  if(!Number.isInteger(seed)||seed<0)return fail(Error('Use a whole number of 0 or more as the seed.'))
  const scalable=['noise','drift','combined'].includes(sc.fault)||sc.fault==='low_conf'
  $('severity').disabled=!scalable
  const severityScale=fault&&scalable?Number($('severity').value):1
  const out=runScenario(inputs,id,seed,{severityScale})
  rows=out.rows
  $('message').dataset.error='false';$('message').textContent=''
  if(fault){
    const windowed=!['S00','S01','S02','S03'].includes(id)
    $('scnote').textContent=sc.description+(windowed?' The shaded area marks the fault window.':' This scenario has no fault window.')+(sc.angleNoise?' With angle noise, this 50 Hz preview differs greatly from the 200 Hz benchmark in Research Results.':'')+(scalable?(sc.fault==='low_conf'?' Only 2× changes this fault.':''):' Severity does not apply to this fault.')
    const m=evaluateRun(rows,out.meta)
    const latency=(v,none)=>v==='N/A'?'Not applicable':v==null?none:v.toFixed(0)+' ms'
    table($('response'),['Model','Coverage','Fault detected after','Recovered after'],Object.entries(MODELS).map(([k,name])=>[name,pct(m[k].coverage),latency(m[k].detect_latency_ms,'Not detected'),latency(m[k].recovery_latency_ms,'Not recovered')]))
  }
  $('seek').max=rows.length-1
  cursor=0
  layout()
  draw()
}
let charts=[]
function chart(parent,title,lo,hi,series){
  const box=el('div',null,'chart'),legend=el('div',null,'legend'),canvas=el('canvas')
  legend.append(el('b',title))
  const spans=series.map(s=>{const span=el('span');span.style.color=css(s.color);legend.append(span);return span})
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',title+' over time')
  box.append(legend,canvas);parent.append(box)
  return {canvas,lo,hi,series,spans}
}
function layout(){
  const host=$('charts'),models=$('models')
  host.replaceChildren();models.replaceChildren();charts=[]
  const pair=(a,b)=>[{name:'Left',color:'--cobalt-300',get:a},{name:'Right',color:'--cobalt-150',get:b}]
  charts.push(chart(host,'Knee angle (°)',0,200,pair(r=>r.left_knee_angle,r=>r.right_knee_angle)))
  charts.push(chart(host,'Angular velocity (°/s, recomputed)',-400,400,pair(r=>r.derived_left_angular_velocity,r=>r.derived_right_angular_velocity)))
  if(tab==='fault'){
    charts.push(chart(host,'Synthetic pressure (0–1)',0,1.5,pair(r=>r.pressure_left,r=>r.pressure_right)))
    charts.push(chart(host,'Synthetic pose confidence',0,1,[{name:'Confidence',color:'--cobalt-300',get:r=>r.pose_confidence}]))
  }
  for(const [key,name] of Object.entries(MODELS)){
    const card=el('article'),value=el('strong'),why=el('p'),strip=el('canvas',null,'strip')
    strip.setAttribute('role','img');strip.setAttribute('aria-label',name+' decision status over time')
    card.append(el('span',name),value,why)
    models.append(card)
    const c=chart(card,'Assistance level',0,50,[{name:'Level',color:'--cobalt-300',get:r=>r[key].level}])
    card.append(strip,el('small','Status: green accept, amber hold, grey abstain, red stop'))
    charts.push(Object.assign(c,{key,value,why,strip}))
  }
}
function context(canvas,h){
  const w=canvas.clientWidth
  canvas.width=w*2;canvas.height=h*2
  const g=canvas.getContext('2d');g.scale(2,2)
  return [g,w]
}
function draw(){
  if(!rows.length||$('player').hidden)return
  const now=rows[cursor],t0=rows[0].timestamp,end=rows.at(-1).timestamp
  const span=Number($('view').value)*1000||end-t0
  const begin=Math.max(t0,Math.min(now.timestamp-span/2,end-span)),stopAt=Math.min(end,begin+span)
  const visible=rows.filter(r=>r.timestamp>=begin&&r.timestamp<=stopAt)
  const faultRows=tab==='fault'&&!['none','noise'].includes(SCENARIO_MAP[now.scenario_id].fault)?visible.filter(r=>r.in_fault_window):[]
  for(const c of charts){
    const [g,w]=context(c.canvas,c.key?100:124),h=c.key?100:124
    const X=t=>36+(w-42)*(t-begin)/(stopAt-begin||1),Y=v=>h-22-(v-c.lo)*(h-32)/(c.hi-c.lo)
    if(faultRows.length){g.fillStyle=css('--status-warn-bg');g.fillRect(X(faultRows[0].timestamp),8,X(faultRows.at(-1).timestamp)-X(faultRows[0].timestamp),h-30)}
    g.font='11px system-ui';g.fillStyle=css('--gray-400');g.strokeStyle=css('--carbon-700')
    for(const v of [c.lo,(c.lo+c.hi)/2,c.hi]){g.fillText(String(v),2,Y(v)+4);g.beginPath();g.moveTo(36,Y(v));g.lineTo(w-6,Y(v));g.stroke()}
    g.textAlign='left';g.fillText(((begin-t0)/1000).toFixed(1)+' s',36,h-5)
    g.textAlign='right';g.fillText(((stopAt-t0)/1000).toFixed(1)+' s',w-6,h-5)
    c.series.forEach((s,i)=>{
      g.strokeStyle=css(s.color);g.lineWidth=1.5;g.setLineDash(i?[4,3]:[]);g.beginPath()
      let open=false
      for(const r of visible){
        const v=s.get(r)
        if(v==null){open=false;continue}
        const x=X(r.timestamp),y=Y(Math.max(c.lo,Math.min(c.hi,v)))
        open?g.lineTo(x,y):g.moveTo(x,y);open=true
      }
      g.stroke();g.setLineDash([])
      const v=s.get(now)
      c.spans[i].textContent=s.name+': '+(v==null?(c.key?'no output':'missing'):v.toFixed(s.name==='Confidence'||c.hi<2?2:1))
    })
    g.strokeStyle=css('--white');g.beginPath();g.moveTo(X(now.timestamp),8);g.lineTo(X(now.timestamp),h-22);g.stroke()
    if(c.key){
      const out=now[c.key],status=out.status??'ACCEPT'
      c.value.textContent=status+(out.level==null?' · no output':' · '+out.level.toFixed(1))
      const reasons=c.key==='v1'?(out.modifiers??[]):out.reasons??[]
      c.why.textContent=(c.key==='v1'?'No quality gate. Modifiers: ':'Reasons: ')+(reasons.join(', ')||'none')
      const [s,sw]=context(c.strip,14)
      for(const r of visible){s.fillStyle=css(STATUS[r[c.key].status??'ACCEPT']);const x=36+(sw-42)*(r.timestamp-begin)/(stopAt-begin||1);s.fillRect(x,0,Math.max(1,(sw-42)*20/(stopAt-begin||1)+.5),14)}
    }
  }
  $('seek').value=cursor
  $('clock').textContent=((now.timestamp-t0)/1000).toFixed(2)+' / '+((end-t0)/1000).toFixed(2)+' s'
}
function stop(){cancelAnimationFrame(timer);timer=null;$('play').textContent='Play'}
function play(){
  if(timer)return stop()
  if(!rows.length)return
  if(cursor>=rows.length-1)cursor=0
  let wall=performance.now(),time=rows[cursor].timestamp
  $('play').textContent='Pause'
  const tick=now=>{
    time+=Math.max(0,now-wall)*Number($('speed').value);wall=now
    while(cursor<rows.length-1&&rows[cursor+1].timestamp<=time)cursor++
    draw()
    if(cursor>=rows.length-1)return stop()
    timer=requestAnimationFrame(tick)
  }
  timer=requestAnimationFrame(tick)
}

let results
function download(name,text,type){
  const a=el('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
const bar=(v,max,label)=>{const s=el('span'),b=el('span',null,'bar');b.style.width=(max?v/max*100:0)+'px';s.append(b,label);return s}
function section(title,note,head,body){
  const s=el('section',null,'panel');s.append(el('h2',title))
  if(note)s.append(el('p',note))
  if(head){const wrap=el('div',null,'scroll');wrap.append(table(el('table'),head,body));s.append(wrap)}
  $('results').append(s);return s
}
async function dashboard(){
  if(results)return
  results=Promise.all([json('dataset_quality_03b.json'),json('phase03b_results.json'),json('phase03c_results.json'),json('phase04.json')])
  let q,b,c,d
  try{[q,b,c,d]=await results}catch(e){results=null;throw e}
  const top=section('Dataset Overview',`${q.subject_count} subjects, ${q.trial_count_included} trials (${q.trial_count_excluded} excluded), ${q.total_duration_min} minutes, ${q.total_frames_200hz.toLocaleString('en')} frames at 200 Hz. ${q.dataset}, ${q.license}.`)
  const links=el('div',null,'downloads')
  const button=(label,fn)=>{const x=el('button',label,'btn btn-ghost');x.onclick=fn;links.append(x)}
  button('Export Results JSON',()=>download('kneeup-phase04-results.json',JSON.stringify({dataset_quality:q,phase03b:b,phase03c:c,phase04:d},null,2),'application/json'))
  button('Export Fault Statistics CSV',()=>download('kneeup-phase03c-subject-statistics.csv',csv(c.subject_scenario_rows),'text/csv'))
  button('Export Trial Quality CSV',()=>download('kneeup-phase03b-trial-quality.csv',csv(q.trials),'text/csv'))
  button('Export Paired Statistics CSV',()=>download('phase04.csv',csv(d.stats),'text/csv'))
  top.append(links)
  const h=d.h3
  const info=section('H3 · Asymmetry and V1 output',
    h.positive200+'/36 real-motion trials showed output changes at 200 Hz. In a separate 50 Hz audit, '+h.steps50+' SI band changes produced '+h.targets50+' target changes. The cap can mask steps and rate limiting spreads changes across frames. These are simulated outputs. No hardware or clinical outcome was tested.')
  const plot=el('img')
  plot.src='../data/benchmark/phase04.svg'
  plot.alt='Mean V1 changes per minute and paired differences with subject-level 95% intervals'
  plot.style.width='100%'
  info.append(plot)
  const labels=['V1 changes/min','25 lb − 0 lb','Chair − 0 lb','Holdout V1 changes/min','S01 synthetic · variation/min','S02 synthetic · variation/min']
  const effects=[...d.stats.slice(0,3),...d.stats.filter(x=>x.group==='holdout'||(['S01','S02'].includes(x.group)&&x.metric==='v2 minus v1_common total_variation_per_min'))]
  section('Subject estimates · 200 Hz',
    'Equal weight per subject. Exploratory two-sided t intervals. Synthetic contrasts are V2 minus V1 Common with virtual pressure. S02 coverage is only 17.5%.',
    ['Measure','People','Mean','95% CI'],effects.map((x,i)=>[labels[i],x.n,num(x.mean,2),num(x.low,2)+' to '+num(x.high,2)]))
  const note=el('p','按受试者等权汇总，95% 区间为探索性估计。H3 获描述性支持，但限速会使一次跨档产生多帧变化。S01 中 V2 波动更大，S02 的波动降低伴随低覆盖率，S10 停止后未恢复。')
  note.lang='zh-Hans'
  info.append(note)
  const subjects=[...new Set(q.trials.map(t=>t.subject_id))]
  const of=s=>q.trials.filter(t=>t.subject_id===s),sum=(a,k)=>a.reduce((x,t)=>x+t[k],0)
  section('Subject Coverage',null,['Subject','Partition','Trials','Duration (s)','Frames'],subjects.map(s=>{const a=of(s);return[s,a[0].split,a.length,sum(a,'duration_s').toFixed(1),sum(a,'rows_200hz')]}))
  const groups=[['Squat 0 lb',t=>t.activity_group==='squats'&&t.loading==='0lbs'],['Squat 25 lb',t=>t.loading==='25lbs'],['Sit-to-stand',t=>t.activity_group==='sit_to_stand']]
  section('Activity Distribution','Bars show recorded seconds.',['Activity','Trials','Duration (s)'],groups.map(([name,f])=>{const a=q.trials.filter(f),d=sum(a,'duration_s');return[name,a.length,bar(d,q.total_duration_s,d.toFixed(1))]}))
  section('Data Quality','Angles outside 0–180° come from knee extension past straight in the source kinematics. The gated models reject those frames.',['Subject','Trial','Missing angles','Outside 0–180°','Max L−R (°)','Over 350°/s'],q.trials.map(t=>[t.subject_id,t.trial_id,t.missing_left_angle+t.missing_right_angle,t.angle_oor_frames,t.asym_max_deg,t.speed_gt350_frames]))
  const pick=el('select');options(pick,c.scenarios.map(s=>s.scenario_id),id=>id+' '+SCENARIO_MAP[id].name);pick.setAttribute('aria-label','Scenario')
  const s=section('Model Comparison, Decision Coverage and Abstention','200 Hz benchmark. Means over 12 subjects. S01–S11 use synthetic sensor inputs. Abstention includes simulation stops.')
  const summary=el('table'),detail=el('table'),w1=el('div',null,'scroll'),w2=el('div',null,'scroll')
  w1.append(summary);w2.append(detail);s.append(pick,w1,el('h2','Subject-Level Statistics'),w2)
  const show=()=>{
    const sc=c.scenarios.find(x=>x.scenario_id===pick.value)
    table(summary,['Model','Decision coverage','Abstention','Total variation /min','Reversals','Violations'],Object.entries(MODELS).map(([k,n])=>{const m=sc.models[k];return[n,bar(m.coverage.mean,1,pct(m.coverage.mean)),pct(m.abstention_rate.mean),num(m.total_variation_per_min.mean),num(m.oscillation_reversals.mean),m.violations_total]}))
    table(detail,['Subject','Model','Coverage','Abstention','Total variation /min','Detection (ms)','Recovery (ms)'],c.subject_scenario_rows.filter(r=>r.scenario_id===pick.value).map(r=>[r.subject_id,MODELS[r.model],pct(r.coverage),pct(r.abstention_rate),num(r.total_variation_per_min),num(r.detect_latency_mean_ms,0),num(r.recovery_latency_mean_ms,0)]))
  }
  pick.onchange=show;show()
  const reasons={}
  for(const t of b.trials)for(const [k,n] of t.v2_top_reasons)reasons[k]=(reasons[k]??0)+n
  section('Abstention Analysis (real motion only)','Top recorded V2 reasons per trial. Pose confidence and pressure are absent from this dataset, so V1 Common and V2 abstain on every frame.',['Reason','Frames','Share of frames'],Object.entries(reasons).sort((a,b)=>b[1]-a[1]).map(([k,n])=>[k,n,bar(n,q.total_frames_200hz,pct(n/q.total_frames_200hz))]))
  const lat=(m,key,count)=>!m[key].applicable_runs?'Not applicable':`${m[key][count]}/${m[key].applicable_runs}`+(m[key].median==null?'':`, ${m[key].median.toFixed(0)} ms`)
  section('Fault Response','Transitions and conditional recoveries, with median of subject means. A late transition can count after the gate reopens. See the audit for eligibility. V1 Original has no quality gate. “Not applicable” in S11 recovery or detection means no run qualified.',['Scenario','Model','Detected','Recovered'],c.scenarios.filter(x=>+x.scenario_id.slice(1)>3).flatMap(x=>['v1_common','v2'].map(k=>[x.scenario_id+' '+x.name,MODELS[k],lat(x.models[k],'detect_latency_ms','detected_runs'),lat(x.models[k],'recovery_latency_ms','recovered_runs')])))
  const limits=el('ul')
  for(const t of ['Motion is real; pressure and pose confidence in S01–S11 are synthetic.','No assistance labels exist, so no accuracy is reported.','Abstaining on every frame does not show that a model is safe or good.','V2 output moves more than V1 Common under nominal synthetic inputs.','Noise results depend on the 200 Hz sampling rate. In S11 global noise stops the gated models before the fault window.','Twelve subjects, two activity types. No clinical or hardware conclusions.'])limits.append(el('li',t))
  section('Research Limitations').append(limits)
}

function show(name){
  tab=name;stop()
  document.querySelectorAll('[role=tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===name))
  $('player').hidden=name==='results';$('results').hidden=name!=='results';$('faultbar').hidden=name!=='fault'
  $('playtitle').textContent=name==='fault'?'Fault Replay (synthetic sensors)':'Real Motion Replay'
  if(name==='results')dashboard().catch(fail);else compute()
}
document.querySelectorAll('[role=tab]').forEach(b=>b.onclick=()=>show(b.dataset.tab))
for(const id of ['subject','activity'])$(id).onchange=()=>{filter();loadTrial().catch(fail)}
$('trial').onchange=()=>loadTrial().catch(fail)
for(const id of ['scenario','severity','seed'])$(id).onchange=()=>compute()
$('play').onclick=play
$('seek').oninput=()=>{stop();cursor=Number($('seek').value);draw()}
$('view').onchange=draw
addEventListener('resize',draw)

options($('scenario'),SCENARIOS.filter(s=>s.id!=='S00').map(s=>s.id),id=>id+' '+SCENARIO_MAP[id].name)
try{
  index=await json('web_trial_index.json')
  options($('subject'),[...new Set(index.trials.map(t=>t.subject_id))])
  filter()
  if(location.hash==='#results')show('results')
  await loadTrial()
}catch(e){fail(e)}
