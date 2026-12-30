import {baseline,validate} from './data.js'
import {settings,motion,brace,inject,feedback,decision} from './model.js'

export function experiment(options,extra={}){
  const c=settings(options),v1=baseline(),v2=decision(c),common=decision(c,true)
  const pose=motion(c),plant=brace(c),disturb=inject(c),pressure=feedback(c)
  let last,start
  const rows=[]
  function step(sample){
    const input=structuredClone(validate(sample,last))
    last=input
    start??=input.timestamp
    const t=input.timestamp,elapsed=t-start
    const f=elapsed>=c.start&&elapsed<c.end?c.fault:'none'
    if(!c.virtual&&c.fault==='leak') throw Error('Enable virtual pressure before injecting a leak.')
    const ref=Math.floor(elapsed/3000)%2?0.56:0.36
    const sim=c.virtual?plant(t,ref,f):{reference:null,delayed_reference:null}
    const clean={session_id:input.session_id,trial_id:input.trial_id,source_id:input.source_id,
      ...(input.subject_id!=null?{subject_id:input.subject_id}:{}),
      timestamp:t,raw_time:input.raw_time,clock:input.clock,data_origin:input.data_origin,
      original_kind:input.original_kind??null,activity:input.activity,baseline:input.baseline??null,
      left_knee_angle:input.left_knee_angle,right_knee_angle:input.right_knee_angle,
      pose_confidence:input.pose_confidence??null,si:input.si??null,fatigue:input.fatigue??null,
      speed:input.speed??null,pressure_left:input.pressure_left??null,pressure_right:input.pressure_right??null,
      ...(input.pressure_single!=null?{pressure_single:input.pressure_single}:{}),
      pressure_time:input.pressure_time??null,pressure_source:input.pressure_source??'none',
      pressure_unit:input.pressure_unit??null,...(input.emg!=null?{emg:input.emg,emg_unit:input.emg_unit}:{}),
      ...(Object.hasOwn(input,'derived_left_angular_velocity')?{derived_left_angular_velocity:input.derived_left_angular_velocity}:{}),
      ...(Object.hasOwn(input,'derived_right_angular_velocity')?{derived_right_angular_velocity:input.derived_right_angular_velocity}:{}),
      ...(Object.hasOwn(input,'source_activity_flag_l')?{source_activity_flag_l:input.source_activity_flag_l}:{}),
      ...(Object.hasOwn(input,'source_activity_flag_r')?{source_activity_flag_r:input.source_activity_flag_r}:{})}
    const observed=disturb(clean,sim,f)
    const state=pose(observed),issues=pressure(observed)
    const reasons=[state.pose_issue,...issues].filter(Boolean)
    if(observed.si!=null&&(observed.si<0||observed.si>100))reasons.push('SI_RANGE')
    const x=Object.freeze({...observed,...state,pressure_valid:!issues.length,pose_valid:!state.pose_issue,
      sensor_quality:reasons.length?'degraded':'valid',reason_codes:Object.freeze(reasons)})
    const original=v1(x),guarded=common(x,original),candidate=v2(x,original)
    const row={...x,policy_version:'02b.1',input,config:c,v1:original,v1_common:guarded,v2:candidate,
      assist_level_v1:original.level,assist_level_common:guarded.level,assist_level_v2:candidate.level,
      decision_status:candidate.status,reason_codes:candidate.reasons,
      signal_origin:observed.events.length||(c.leak&&c.virtual)?'perturbed':'source_fields',other:Object.fromEntries(Object.entries(extra).map(([key,fn])=>[key,fn(structuredClone(x))]))}
    rows.push(row)
    return row
  }
  return {step,rows,config:c}
}
export function run(inputs,options,extra){
  const trial=experiment(options,extra)
  inputs.forEach(trial.step)
  return trial.rows
}
export function summary(rows){
  if(!rows.length)return {}
  const start=rows[0].timestamp,span=rows.at(-1).timestamp-start
  const fault=rows[0].config.fault
  const onset=rows.find(r=>r.events.includes(fault))?.timestamp
  const stats={}
  for(const name of ['v1','v1_common','v2']){
    let changes=0,transitions=0,previous,latency=null
    const statuses={},failures=[]
    for(const row of rows){
      const {level,status='ACCEPT'}=row[name],t=row.timestamp
      if(previous&&previous.status!==status)transitions++
      statuses[status]=(statuses[status]??0)+1
      if(t>=onset&&row.events.includes(fault)&&latency===null&&status!=='ACCEPT'&&previous?.status==='ACCEPT') latency=t-onset
      const diff=previous?.level!=null&&level!=null?Math.abs(level-previous.level):0
      if(diff>1e-8) changes++
      if((level!=null&&(!Number.isFinite(level)||level<0||level>50))||
         diff>10*Math.min(1,(t-(previous?.t??t))/1000)+1e-8||
         (['ABSTAIN','STOP_SIMULATION'].includes(status)&&level!=null)) failures.push(t)
      previous={t,level,status}
    }
    stats[name]={changes,transitions,perMin:span?changes*60000/span:null,statuses,latency,failures}
  }
  return {frames:rows.length,span,onset:onset??null,stats}
}
