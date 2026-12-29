import {BASE_ASSIST,slewLimit} from '../js/ai/assist-engine.js'
import {symmetry} from '../js/ai/pose-engine.js'

export const defaults=Object.freeze({
  seed:7,virtual:true,delay:180,rise:400,fall:650,noise:0.008,gain:0.96,leak:0,
  confidence:0.55,maxGap:350,maxSpeed:350,maxDiff:32,window:100,dwell:100,
  stand:160,hysteresis:5,enter:14,exit:7,stale:300,freezeMs:600,
  pressureDiff:0.22,error:0.24,holdMs:250,deadband:1,phaseBoost:6,correction:4,
  fault:'none',start:4000,end:6000,angleNoise:0
})
export const faults=['none','angle','pressure','one','multi','conflict','jump','delay','stale','leak','freeze','drop','emg']
export function settings(options={}){
  const c={...defaults,...options}
  for(const [k,v] of Object.entries(c)){
    if(!Object.hasOwn(defaults,k)||typeof v!==typeof defaults[k]||
      typeof v==='number'&&(!Number.isFinite(v)||v<0)) throw Error('Invalid setting: '+k)
  }
  if(!faults.includes(c.fault)||c.end<=c.start||c.enter<=c.exit||c.confidence>1||
    !c.rise||!c.fall||c.stand>180||c.hysteresis>c.stand||!Number.isInteger(c.seed)) throw Error('Check thresholds, seed and fault times. End time must follow start time.')
  return Object.freeze(c)
}
export function motion(c){
  let last,filtered,phase='UNKNOWN',pending,since
  return x=>{
    const {left_knee_angle:l,right_knee_angle:r,pose_confidence:q,timestamp:t}=x
    const dt=last?t-last.t:null
    const both=l!=null&&r!=null
    const sym=both?symmetry(l,r):null
    const out={symmetry_index:sym,si:x.si??(sym==null?null:100-sym),
      left_angular_velocity:null,right_angular_velocity:null,movement_phase:'UNKNOWN'}
    const fail=pose_issue=>{
      phase='UNKNOWN';last=filtered=pending=null
      return {...out,pose_issue}
    }
    if(!both) return fail('ANGLE_MISSING')
    if(Math.min(l,r)<0||Math.max(l,r)>180) return fail('ANGLE_RANGE')
    if(q==null||q<c.confidence||q>1) return fail('POSE_UNCERTAIN')
    if(Math.abs(l-r)>c.maxDiff) return fail('SIDE_CONFLICT')
    if(dt>c.maxGap) return fail('TIME_GAP')
    const a=dt==null?1:dt/(dt+c.window)
    const next=[l,r].map((v,i)=>filtered?filtered[i]+a*(v-filtered[i]):v)
    if(last){
      if(Math.max(Math.abs(l-last.l),Math.abs(r-last.r))*1000/dt>c.maxSpeed) return fail('ANGLE_JUMP')
      ;[out.left_angular_velocity,out.right_angular_velocity]=next.map((v,i)=>(v-filtered[i])*1000/dt)
    }
    last={l,r,t};filtered=next
    const speed=(out.left_angular_velocity+out.right_angular_velocity)/2
    const angle=(next[0]+next[1])/2
    const candidate=speed<-(phase==='DESCENDING'?c.exit:c.enter)?'DESCENDING':
      speed>(phase==='ASCENDING'?c.exit:c.enter)?'ASCENDING':
      angle>=c.stand-(phase==='STANDING'?c.hysteresis:0)?'STANDING':'HOLDING'
    if(candidate!==pending){pending=candidate;since=t}
    if(t-since>=c.dwell) phase=candidate
    return {...out,movement_phase:phase,pose_issue:phase==='UNKNOWN'?'WARMUP':null}
  }
}
export function random(seed){
  let s=seed>>>0
  return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/2147483648-1}
}
const clip=x=>Math.max(0,Math.min(1,x))
export function brace(c){
  const rand=random(c.seed)
  let p=[0,0],last,ref=0,head=0
  const queue=[]
  return (t,command,fault)=>{
    let cursor=last??t
    const leak=c.leak+(fault==='leak'?3:0)
    function advance(until){
      p=p.map((v,i)=>{
        const goal=ref*(i?c.gain:1)
        const k=1000/(goal>v?c.rise:c.fall)
        const equilibrium=goal*k/(k+leak)
        return clip(equilibrium+(v-equilibrium)*Math.exp(-(k+leak)*(until-cursor)/1000))
      })
      cursor=until
    }
    queue.push({at:t+c.delay,command})
    while(head<queue.length&&queue[head].at<=t){
      advance(queue[head].at)
      ref=queue[head++].command
    }
    advance(t)
    last=t
    const [pressure_left,pressure_right]=p.map(v=>clip(v+c.noise*rand()))
    return {pressure_left,pressure_right,pressure_time:t,pressure_source:'simulation',
      pressure_unit:'normalized',reference:command,delayed_reference:ref}
  }
}
export function inject(c){
  const rand=random(c.seed^51)
  let prior
  return (raw,generated,f)=>{
    const x={...raw,...generated},events=[]
    if(c.angleNoise){
      for(const k of ['left_knee_angle','right_knee_angle']) if(x[k]!=null) x[k]+=rand()*c.angleNoise
      events.push('angleNoise')
    }
    if(f==='emg'&&x.emg==null) f='none'
    if(f!=='none') events.push(f)
    switch(f){
      case 'angle': x.left_knee_angle=220;break
      case 'jump': if(x.left_knee_angle!=null&&x.right_knee_angle!=null)
        x.left_knee_angle=x.right_knee_angle=x.left_knee_angle>110?65:165
        break
      case 'pressure': x.pressure_left=1.4;break
      case 'conflict': x.pressure_left=0;x.pressure_right=1;break
      case 'one': x.left_knee_angle=null;break
      case 'multi': x.left_knee_angle=x.right_knee_angle=null
        // fall through
      case 'drop': x.pressure_left=x.pressure_right=null;break
      case 'stale': if(x.pressure_time!=null)x.pressure_time-=c.stale+1;break
      case 'delay': if(prior)Object.assign(x,prior);else x.pressure_left=x.pressure_right=null
        break
      case 'freeze': if(prior){x.pressure_left=prior.pressure_left;x.pressure_right=prior.pressure_right}
        break
      case 'emg': x.emg+=rand()*Math.abs(x.emg);break
    }
    prior={pressure_left:x.pressure_left,pressure_right:x.pressure_right,pressure_time:x.pressure_time}
    return {...x,events}
  }
}
export function feedback(c){
  let last,changed
  return x=>{
    const {pressure_left:l,pressure_right:r,timestamp:t,pressure_time:pt,reference:ref}=x
    const reasons=[]
    if(l==null||r==null||pt==null){last=null;return [l,r].some(v=>v!=null&&(v<0||v>1))?['PRESSURE_RANGE']:['PRESSURE_MISSING']}
    if(l<0||r<0||l>1||r>1) reasons.push('PRESSURE_RANGE')
    if(t-pt>c.stale) reasons.push('STALE')
    if(Math.abs(l-r)>c.pressureDiff) reasons.push('PRESSURE_CONFLICT')
    if(!last||l!==last.l||r!==last.r) changed=t
    last={l,r}
    if(ref!=null&&Math.abs((l+r)/2-ref)>c.error){
      reasons.push('TRACKING')
    }
    if(t-changed>=c.freezeMs && (reasons.includes('TRACKING') || (ref!=null && c.noise>0 && l>0 && r>0))) reasons.push('FREEZE_SUSPECT')
    return reasons
  }
}
export function decision(c,sharedOnly=false){
  let level,time,unreliable,stopped=false
  return (x,v1)=>{
    const t=x.timestamp,dt=time==null?0:Math.min(1,(t-time)/1000)
    time=t
    const reasons=[...x.reason_codes]
    if(stopped||reasons.includes('PRESSURE_RANGE')){
      stopped=true;return {status:'STOP_SIMULATION',level:null,reasons:[...reasons,'LATCHED']}
    }
    if(reasons.length){
      unreliable??=t
      const hold=level!=null&&t-unreliable<c.holdMs&&reasons.every(r=>['PRESSURE_MISSING','TRACKING'].includes(r))
      if(!hold)level=null
      return {status:hold?'HOLD':'ABSTAIN',level:level??null,reasons}
    }
    unreliable=null
    const phase=x.movement_phase
    const change=phase==='ASCENDING'?c.phaseBoost:phase==='DESCENDING'?-c.phaseBoost/2:0
    const err=x.reference==null?0:x.reference-(x.pressure_left+x.pressure_right)/2
    const target=sharedOnly?v1.target:Math.max(0,Math.min(50,BASE_ASSIST[x.activity]+
      x.pose_confidence*(change+Math.min(9,x.si*0.2))+c.correction*err))
    const keep=!sharedOnly&&level!=null&&Math.abs(target-level)<c.deadband
    if(!keep)level=slewLimit(level,target,dt)
    return {status:'ACCEPT',level,target,reasons:[sharedOnly?'V1_TARGET':phase,keep?'DEADBAND':level===target?'TARGET':'RATE_LIMIT']}
  }
}
