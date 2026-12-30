import {synthetic,camera,csv,read,packetLog} from './data.js'
import {faults,settings} from './model.js'
import {experiment,run,summary} from './run.js'
import {loadPoseLandmarker} from '../js/ai/mp-loader.js'
import {LOWER_LIMB_EDGES} from '../js/ai/pose-engine.js'

const $=id=>document.getElementById(id),form=$('options'),video=document.querySelector('video')
const labels=['No fault','Angle out of range','Pressure out of range (stop)','One knee missing','Multiple inputs missing','Conflicting pressures','Sudden angle change','Delay until window ends','Stale feedback','Pressure leak','Frozen feedback','Both pressures missing','EMG noise (if available)']
const origins={synthetic:'Synthetic motion',camera_real:'Camera pose estimates',hardware_real:'Hardware recording',public_real:'Public dataset',simulation:'Simulated motion',original_project:'Original project'}
const algorithms={v1:'V1 Original',v1_common:'V1 Common',v2:'V2 Candidate'}
let imported=false,trialProvenance=null
faults.forEach((key,i)=>form.elements.fault.add(new Option(labels[i],key)))
let rows=[],config=settings(),generation=0,stream,model,timer
function options(){
  const invalid=[...form.elements].find(el=>!el.validity.valid)
  if(invalid){
    invalid.focus()
    throw Error('Check the value for '+invalid.closest('label').textContent.trim()+'.')
  }
  const c={...config}
  for(const el of form.elements)if(el.name)c[el.name]=el.type==='checkbox'?el.checked:el.type==='number'?el.valueAsNumber:el.value
  return settings(c)
}
function stop(){
  if(stream&&rows.length)stats()
  generation++
  clearTimeout(timer)
  stream?.getTracks().forEach(track=>track.stop())
  stream=null;video.srcObject=null
  model?.close();model=null
  $('preview').hidden=true
  $('message').dataset.error='false'
  $('message').textContent=''
}
function error(e){
  stop()
  const message=$('message')
  const errors={NotAllowedError:'Camera access was denied. Allow camera access or use a sample.',
    NotFoundError:'No camera was found.',NotReadableError:'The camera is unavailable. Close other camera applications.',
    SyntaxError:'Invalid JSON. Check the file format and try again.',TypeError:'Could not load the input. Check the file structure or browser support.'}
  message.dataset.error='true'
  message.textContent=errors[e?.name]??(e?.message&&!/[^\x00-\x7F]/.test(e.message)?e.message:'The operation could not be completed. Check the input and try again.')
  message.scrollIntoView({block:'center'})
}
const fmt=v=>v==null?'—':v.toFixed(1)
const plots=[
  ['Knee angle (°)',0,180,'left_knee_angle','right_knee_angle'],
  ['Angular velocity (°/s)',-350,350,'left_angular_velocity','right_angular_velocity'],
  ['Pressure (0–1)',0,1,'pressure_left','pressure_right','reference'],
  ['Assistance level',0,50,'assist_level_v1','assist_level_v2','assist_level_common']
].map(([name,lo,hi,...keys],i)=>{
  const box=document.createElement('div'),legend=document.createElement('div'),canvas=document.createElement('canvas')
  box.className='chart'
  legend.className='legend'
  const title=document.createElement('b')
  title.textContent=name
  legend.append(title)
  const names=i===3?['V1','V2','Common']:['Left','Right','Reference']
  const colors=['#729bff','#bdd2ff','#b5b9c2']
  const entries=keys.map((key,j)=>{
    const span=document.createElement('span')
    span.style.color=colors[j]
    legend.append(span)
    return span
  })
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label',name+' over time in seconds')
  box.append(legend,canvas)
  $(i===3?'levels':'plots').append(box)
  return index=>{
    const w=canvas.clientWidth,h=124
    canvas.width=w*2;canvas.height=h*2
    const g=canvas.getContext('2d')
    g.scale(2,2);g.font='12px system-ui'
    const first=Math.max(0,index-599),end=rows[index].timestamp,begin=rows[first].timestamp
    const X=r=>40+(w-47)*(r.timestamp-begin)/(end-begin||1)
    const Y=v=>97-(v-lo)*86/(hi-lo)
    g.fillStyle='#adb2bc'
    for(const part of [0,0.5,1]){
      g.textAlign=part===0?'left':part===1?'right':'center'
      const elapsed=begin-rows[0].timestamp+(end-begin)*part
      g.fillText((elapsed/1000).toFixed(2)+' s',40+part*(w-47),118)
    }
    g.textAlign='left'
    for(const tick of [lo,(hi+lo)/2,hi]){
      g.fillStyle='#adb2bc';g.fillText(tick,0,Y(tick)+4)
      g.fillStyle='#343841';g.fillRect(40,Y(tick),w-47,1)
    }
    keys.forEach((key,j)=>{
      const useDerived=i===1&&j<2&&rows[index][key]==null&&rows[index]['derived_'+key]!=null
      const dataKey=useDerived?'derived_'+key:key
      g.strokeStyle=colors[j]
      entries[j].textContent=(useDerived?'Derived ':'')+names[j]+' '+fmt(rows[index][dataKey])
      g.beginPath();g.lineWidth=1.8
      if(j===2||useDerived)g.setLineDash([3,4]);else g.setLineDash([])
      let connected=false
      for(let k=first;k<=index;k++){
        const r=rows[k],v=r[dataKey]
        if(v==null){connected=false;continue}
        if(k>first&&r.timestamp-rows[k-1].timestamp>config.maxGap)connected=false
        const y=Y(Math.min(hi,Math.max(lo,v)))
        if(connected)g.lineTo(X(r),y);else g.moveTo(X(r),y)
        connected=true
      }
      g.stroke()
    })
  }
})
function show(i){
  const r=rows[i]
  if(!r)return
  $('seek').max=rows.length-1;$('seek').value=i
  $('time').textContent=((r.timestamp-rows[0].timestamp)/1000).toFixed(2)+' s'
  const origin=r.source_id==='NUS-file'?'BLE log':origins[r.data_origin]
  $('source').textContent=(imported?'Imported · ':'')+origin+(r.original_kind?' ('+r.original_kind+')':'')
  $('pressure').textContent=({simulation:'SIMULATED PRESSURE',synthetic:'SYNTHETIC PRESSURE',none:'NO PRESSURE SOURCE',original_project:'PROJECT PRESSURE · '+(r.original_kind??'unknown').toUpperCase()})[r.pressure_source]??'IMPORTED PRESSURE'
  $('pressure').classList.toggle('sim',['simulation','synthetic'].includes(r.pressure_source))
  $('scenario').textContent=labels[faults.indexOf(config.fault)]+(config.angleNoise||config.leak?' · Noise or leak applied':'')
  $('phase').textContent='Movement Phase · '+r.movement_phase
  $('one').textContent=fmt(r.assist_level_v1)
  $('common').textContent=fmt(r.assist_level_common)
  $('two').textContent=fmt(r.assist_level_v2)
  $('status').textContent=r.decision_status
  $('status').dataset.state=r.decision_status
  const explanation={ACCEPT:'Level accepted',HOLD:'Holding the previous level',ABSTAIN:'Insufficient reliable input',STOP_SIMULATION:'Simulation stopped for this trial'}
  $('why').textContent=explanation[r.decision_status]+' · Pose '+(r.pose_valid?'valid':'unreliable')+' · Pressure '+(r.pressure_valid?'valid':'unreliable')+
    ' · V1 base '+r.v1.base+' → target '+r.v1.target+' · '+r.reason_codes.join(' / ')+(r.events.length?' · Injected: '+r.events.join(', '):'')
  const metaEl=$('trial-meta')
  if(trialProvenance||r.data_origin==='public_real'){
    const dur=((rows.at(-1).timestamp-rows[0].timestamp)/1000).toFixed(2)
    const p=trialProvenance
    const simText=config.virtual?'virtual brace pressure (software simulation)':'none'
    const parts=[
      'Dataset: '+(p?p.dataset_name+' ('+p.license+')':r.source_id),
      'Trial: '+(r.subject_id??'unspecified')+' / '+r.session_id+' / '+r.trial_id,
      'Duration: '+dur+' s ('+rows.length+' frames)',
      'Measured: '+(p?p.channel_classification.measured.join(', '):'knee angles (source-declared)'),
      'Derived: '+(p?'angle transform (180+deg), backward finite-diff angular velocity':(r.derived_left_angular_velocity!=null?'backward finite-diff angular velocity':'none')),
      'Simulated: '+simText,
      'Unavailable: '+(p?p.channel_classification.unavailable.join(', '):[r.pose_confidence==null?'pose_confidence':null,r.pressure_left==null&&r.pressure_right==null?'brace pressure':null].filter(Boolean).join(', ')||'none'),
      'Limitation: Not real pneumatic-brace operation; GRF is not brace pressure; V2 abstains when required inputs are absent.'
    ]
    metaEl.hidden=false
    metaEl.textContent=parts.join(' | ')
  }else{
    metaEl.hidden=true
    metaEl.textContent=''
  }
  plots.forEach(draw=>draw(i))
}
function stats(){
  const s=summary(rows)
  $('count').textContent=rows.length+' frames · '+(s.span/1000).toFixed(2)+' s'
  const body=document.querySelector('tbody')
  body.replaceChildren()
  for(const [name,v] of Object.entries(s.stats)){
    const tr=body.insertRow()
    for(const value of [algorithms[name],fmt(v.perMin),v.transitions,v.statuses.HOLD??0,
      v.statuses.ABSTAIN??0,v.statuses.STOP_SIMULATION??0,fmt(v.latency),v.failures.length]){
      const cell=tr.insertCell()
      cell.dataset.label=document.querySelector('thead tr').cells[cell.cellIndex].textContent
      cell.textContent=value
    }
  }
  $('events').textContent=rows.filter((r,i)=>r.decision_status!=='ACCEPT'||r.events.length||r.decision_status!==rows[i-1]?.decision_status)
    .slice(-150).map(r=>[r.timestamp,r.events,r.decision_status,r.reason_codes].join(' · ')).join('\n')||'No events recorded.'
}
function load(inputs,c,isImport=imported,prov=trialProvenance){
  const result=run(inputs,c)
  imported=isImport
  trialProvenance=prov??null
  rows=result;config=rows[0].config
  for(const el of form.elements)if(el.name){
    if(el.type==='checkbox')el.checked=config[el.name];else el.value=config[el.name]
  }
  show(rows.length-1);stats()
}
function action(id,fn){
  $(id).onclick=async()=>{stop();const token=generation
    try{await fn(token)}catch(e){if(token===generation)error(e)}}
}
action('demo',()=>load(synthetic(options().seed),options(),false,null))
action('public-trial',async token=>{
  $('message').textContent='Loading Scherpereel AB01 squats_1_0lbs trial...'
  const res=await fetch('../data/processed/scherpereel/AB01_squats_1_0lbs_kneeup.json')
  if(!res.ok) throw Error('Local public trial not found. Run scripts/convert_public_trial.py or import the converted JSON/CSV manually.')
  const data=read(await res.json())
  if(token===generation){
    load(data.inputs,data.config??{virtual:false},true,data.provenance??null)
    $('message').textContent='Loaded public trial (CC BY 4.0) · '+data.inputs.length+' frames · Real motion replay (no pneumatic brace pressure).'
  }
})
action('stop',()=>{show(rows.length-1);stats()})
form.onsubmit=e=>{e.preventDefault();stop();try{load(rows.map(r=>r.input),options())}catch(e){error(e)}}
$('file').onchange=async e=>{
  stop()
  const token=generation,file=e.target.files[0]
  e.target.value=''
  try{
    const text=await file.text()
    const parsed=text.trim().startsWith('{')&&!file.name.toLowerCase().endsWith('.jsonl')?JSON.parse(text):null
    if(parsed&&Object.hasOwn(parsed,'virtual')&&!parsed.rows){
      if(token===generation){
        load(rows.map(r=>r.input),settings(parsed))
        $('message').textContent='Settings applied · '+file.name
      }
      return
    }
    const data=/\.jsonl$/i.test(file.name)?{inputs:packetLog(text,crypto.randomUUID()),provenance:null}:read(parsed??text)
    if(token===generation){
      load(data.inputs,data.config??{virtual:false},true,data.provenance??null)
      $('message').textContent='Imported · '+file.name
    }
  }catch(err){if(token===generation)error(err)}
}
$('seek').oninput=e=>{stop();show(+e.target.value)}
window.onresize=()=>show(+$('seek').value)
action('play',token=>{
  const zero=performance.now()
  let i=0
  function tick(){
    if(token!==generation)return
    while(i+1<rows.length&&rows[i+1].timestamp-rows[0].timestamp<=performance.now()-zero)i++
    show(i)
    if(i+1<rows.length)timer=setTimeout(tick,25)
  }
  tick()
})
action('camera',async token=>{
  const trial=experiment(options())
  const meta={session_id:crypto.randomUUID(),source_id:'local-video',trial_id:'capture'}
  $('message').textContent='Loading the local pose model…'
  const pose=await loadPoseLandmarker()
  if(token!==generation)return pose.close()
  model=pose
  const media=await navigator.mediaDevices.getUserMedia({video:true,audio:false})
  if(token!==generation)return media.getTracks().forEach(t=>t.stop())
  stream=media;video.srcObject=media;await video.play()
  if(token!==generation)return
  $('preview').hidden=false
  const canvas=$('bones'),g=canvas.getContext('2d')
  canvas.width=video.videoWidth;canvas.height=video.videoHeight
  let start
  $('message').textContent='Capturing joint measurements only. Save the trial before changing inputs.'
  stream.getVideoTracks()[0].onended=()=>{if(token===generation)error(Error('Camera disconnected.'))}
  function frame(now,info){
    if(token!==generation)return
    try{
      const lm=model.detectForVideo(video,now).landmarks?.[0]
      g.clearRect(0,0,canvas.width,canvas.height)
      if(lm)for(const [a,b] of LOWER_LIMB_EDGES){
        g.strokeStyle='#78adff';g.lineWidth=5;g.beginPath()
        g.moveTo(lm[a].x*canvas.width,lm[a].y*canvas.height)
        g.lineTo(lm[b].x*canvas.width,lm[b].y*canvas.height);g.stroke()
      }
      start??=now
      trial.step(camera(meta,now-start,info.mediaTime*1000,lm))
      imported=false
      trialProvenance=null
      rows=trial.rows;config=trial.config;show(rows.length-1)
      if(rows.length%10===1)stats()
      video.requestVideoFrameCallback(frame)
    }catch(e){error(e)}
  }
  video.requestVideoFrameCallback(frame)
})
window.addEventListener('pagehide',stop)
for(const id of ['json','csv','config'])$(id).onclick=()=>{
  const text=id==='csv'?csv(rows):JSON.stringify(id==='config'?config:{version:2,config,summary:summary(rows),rows})
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([text],{type:id==='csv'?'text/csv':'application/json'}))
  a.download='kneeup-'+id+(id==='csv'?'.csv':'.json');a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),4000)
}
$('demo').click()
