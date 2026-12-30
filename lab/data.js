import {AssistEngine,BASE_ASSIST} from '../js/ai/assist-engine.js'
import {createSimSource} from '../js/ai/sim-source.js'
import {parseBleLine} from '../js/ai/ble-source.js'
import {kneeAngle} from '../js/ai/pose-engine.js'

export function baseline(){
  const engine=new AssistEngine()
  return x=>engine.update({activity:x.activity,si:x.si,fatigue:x.fatigue,
    baseline:x.baseline,kneeAngle:x.left_knee_angle,speed:x.speed},x.timestamp)
}

const origins=['public_real','camera_real','hardware_real','synthetic','simulation','original_project']
const numbers=['timestamp','raw_time','left_knee_angle','right_knee_angle','pose_confidence',
 'pressure_left','pressure_right','pressure_single','pressure_time','fatigue','speed','si','emg',
 'derived_left_angular_velocity','derived_right_angular_velocity','source_knee_angle_l_deg',
 'source_knee_angle_r_deg','source_knee_velocity_l_deg_s','source_knee_velocity_r_deg_s',
 'source_activity_flag_l','source_activity_flag_r']
export function validate(x,prev){
  for(const k of ['session_id','trial_id','source_id','clock','data_origin'])
    if(typeof x[k]!=='string'||!x[k].trim()||/^[=+@\-\s]|\r|\n/.test(x[k])) throw Error('Missing or invalid field: '+k)
  if(!origins.includes(x.data_origin)||!Number.isFinite(x.timestamp)||x.timestamp<0||
    (prev && (x.timestamp<=prev.timestamp||['session_id','trial_id','data_origin','source_id','clock','original_kind','subject_id','pressure_source','pressure_unit'].some(k=>prev[k]!==x[k]))))
    throw Error('Use one source and trial with strictly increasing timestamps in milliseconds.')
  if(x.data_origin!=='original_project'&&x.original_kind!=null) throw Error('Only original project records can include original_kind.')
  if(x.data_origin==='original_project'&&!['real','simulated','unknown'].includes(x.original_kind)) throw Error('Specify original_kind as real, simulated or unknown.')
  for(const k of numbers) if(x[k]!=null&&!Number.isFinite(x[k])) throw Error('Invalid number in '+k)
  if(x.pressure_unit!=null&&x.pressure_unit!=='normalized') throw Error('Set pressure_unit to normalized.')
  if(!Object.hasOwn(x,'left_knee_angle')||!Object.hasOwn(x,'right_knee_angle')||
    !Object.hasOwn(BASE_ASSIST,x.activity)||x.raw_time==null) throw Error('Include both knee columns, raw_time and a supported activity code.')
  if(x.baseline!=null&&!Number.isFinite(x.baseline)&&
    (typeof x.baseline!=='object'||!Object.values(x.baseline).every(Number.isFinite))) throw Error('Use a numeric baseline or an activity map.')
  if(x.pressure_source!=null&&!['none',...origins].includes(x.pressure_source)) throw Error('Choose a supported pressure source.')
  if([x.pressure_left,x.pressure_right,x.pressure_single].some(v=>v!=null)){
    if(!['simulation','synthetic',x.data_origin].includes(x.pressure_source)||x.pressure_unit!=='normalized'||
      x.pressure_time==null||x.pressure_time>x.timestamp) throw Error('Use normalized pressure from the same source or a simulation, with a valid pressure timestamp.')
  }
  if(x.emg_unit!=null&&!/^[a-zA-Zµμ%0-9_/]+$/.test(x.emg_unit)) throw Error('Provide a valid EMG unit.')
  if(x.emg!=null&&(!['public_real','hardware_real'].includes(x.data_origin)||!x.emg_unit)) throw Error('EMG requires a measured source and a unit.')
  return x
}
function frame(meta,t,l,r,q){
  return {...meta,timestamp:t,raw_time:t,left_knee_angle:l,right_knee_angle:r,pose_confidence:q,activity:'standup'}
}
export function synthetic(seed=7){
  // Take only the seeded noise from the original source. Drive the cycle with trial time.
  const src=createSimSource({seed,minDeg:100,maxDeg:100}).start()
  return Array.from({length:241},(_,i)=>{
    const t=i*50,f=src.frame(t),offset=30+40*Math.cos(2*Math.PI*t/3000)
    return frame({session_id:'dev-'+seed,trial_id:'squat',source_id:'sim-source/'+seed,
      data_origin:'synthetic',clock:'script_ms'},t,f.angleL+offset,f.angleR+offset,1)
  })
}
export function camera(meta,t,mediaMs,lm){
  const pts=[23,24,25,26,27,28].map(i=>lm?.[i])
  function side(i){
    const [a,b,c]=[pts[i],pts[i+2],pts[i+4]]
    if(![a,b,c].every(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.y))||
      [a,c].some(p=>p.x===b.x&&p.y===b.y)) return null
    return kneeAngle(a,b,c)
  }
  return {...frame({...meta,data_origin:'camera_real',clock:'video_ms'},t,side(0),side(1),
    Math.min(...pts.map(p=>p?.visibility??0))),raw_time:mediaMs}
}
// Offline telemetry only. Require an explicit device clock and retain pre-clamp values.
export function telemetry(line,meta,t){
  const f=parseBleLine(line),o=JSON.parse(line)
  if(!f||!Number.isFinite(o.ts)) throw Error('Each BLE packet needs a timestamp (ts) and at least one knee angle.')
  return {...frame(meta,t,o.kneeAngleL??o.angleL??null,o.kneeAngleR??o.angleR??null,null),
    raw_time:f.ts,activity:f.activity??'standup',pressure_single:o.pressure??null,
    pressure_left:o.pressureL??null,pressure_right:o.pressureR??null,
    pressure_unit:'normalized',pressure_source:meta.data_origin,pressure_time:t,packet:line}
}
export function packetLog(text,id){
  const lines=text.trim().split(/\r?\n/)
  const meta={session_id:id,trial_id:'ble-log',clock:'device_ms',source_id:'NUS-file',
    data_origin:'original_project',original_kind:'unknown'}
  const start=JSON.parse(lines[0]).ts
  return lines.map(line=>telemetry(line,meta,JSON.parse(line).ts-start))
}
export function csv(rows){
  const keys=[...new Set(rows.flatMap(Object.keys))]
  function cell(v){
    const s=v==null?'':typeof v==='object'?JSON.stringify(v):String(v)
    return '"'+s.replaceAll('"','""')+'"'
  }
  return [keys.join(','),...rows.map(r=>keys.map(k=>cell(r[k])).join(','))].join('\r\n')
}
function parseCSV(s){
  const matrix=[]
  let row=[],v='',quoted=false
  for(let i=0;i<s.length;i++){
    const c=s[i]
    if(c==='"'){
      if(quoted&&s[i+1]==='"'){v+='"';i++}else quoted=!quoted
    }else if(!quoted&&(c===','||c==='\n')){
      row.push(v);v=''
      if(c==='\n'){matrix.push(row);row=[]}
    }else if(quoted||c!=='\r') v+=c
  }
  if(quoted) throw Error('Close the quoted CSV field.')
  if(row.length||v) matrix.push([...row,v])
  const header=matrix.shift()
  if(!header||new Set(header).size!==header.length) throw Error('Check the CSV header for missing or duplicate columns.')
  return matrix.map(cols=>{
    if(cols.length!==header.length) throw Error('The CSV row does not match the header.')
    return Object.fromEntries(header.map((k,i)=>{
      const val=cols[i]
      return [k,val===''?null:numbers.includes(k)?(val.trim()?Number(val):NaN):
        ['input','config','baseline'].includes(k)?JSON.parse(val):val]
    }))
  })
}
export function read(text){
  const s=typeof text==='string'?text.trim():'',doc=typeof text==='object'?text:/^[\[{]/.test(s)?JSON.parse(s):parseCSV(s)
  const list=Array.isArray(doc)?doc:doc.rows
  if(!list?.length) throw Error('Import frame records. A session summary cannot be replayed.')
  const inputs=list.map(r=>r.input??r)
  if(list.some(r=>r.config&&JSON.stringify(r.config)!==JSON.stringify(doc.config??list[0].config))) throw Error('Use a single configuration per trial.')
  inputs.forEach((r,i)=>validate(r,inputs[i-1]))
  return {inputs,config:doc.config??list[0].config,provenance:doc.provenance??null}
}
