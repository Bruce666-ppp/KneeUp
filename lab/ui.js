import {synthetic,camera,csv,read,packetLog} from './data.js'
import {faults,settings} from './model.js'
import {experiment,run,summary} from './run.js'
import {loadPoseLandmarker} from '../js/ai/mp-loader.js'
import {LOWER_LIMB_EDGES} from '../js/ai/pose-engine.js'

const $=id=>document.getElementById(id),form=$('options'),video=document.querySelector('video')
const labels=['正常','角度越界','压力越界 · 停止','单膝缺失','多通道缺失','压力冲突','角度突变','反馈延迟至窗口结束','反馈过期','额外泄漏','反馈冻结','双压缺失','肌电噪声（有数据时）']
faults.forEach((key,i)=>form.elements.fault.add(new Option(labels[i],key)))
let rows=[],config=settings(),generation=0,stream,model,timer
function options(){
  if(!form.reportValidity())throw Error('检查设置')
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
  $('message').textContent=''
}
function error(e){stop();$('message').textContent='已停止 · '+(e?.message??String(e))}
const fmt=v=>v==null?'—':v.toFixed(1)
const plots=[
  ['膝角 °',0,180,'left_knee_angle','right_knee_angle'],
  ['角速度 °/s',-350,350,'left_angular_velocity','right_angular_velocity'],
  ['压力 0–1',0,1,'pressure_left','pressure_right','reference'],
  ['软件等级',0,50,'assist_level_v1','assist_level_v2','assist_level_common']
].map((spec,i)=>{
  const canvas=document.createElement('canvas')
  $('plots').append(canvas)
  const [name,lo,hi,...keys]=spec
  return index=>{
    const w=canvas.clientWidth,h=94
    canvas.width=w*2;canvas.height=h*2
    const g=canvas.getContext('2d')
    g.scale(2,2);g.font='12px system-ui'
    const first=Math.max(0,index-599),end=rows[index].timestamp,begin=rows[first].timestamp
    const X=r=>40+(w-47)*(r.timestamp-begin)/(end-begin||1)
    const Y=v=>87-(v-lo)*61/(hi-lo)
    g.fillStyle='#d6deef';g.fillText(name,0,14)
    for(const tick of [lo,(hi+lo)/2,hi]){
      g.fillStyle='#9ba6bc';g.fillText(tick,0,Y(tick)+4)
      g.fillStyle='#343841';g.fillRect(40,Y(tick),w-47,1)
    }
    keys.forEach((key,j)=>{
      g.fillStyle=g.strokeStyle=['#588aff','#bdd2ff','#a3a6ad'][j]
      g.fillText((i===3?['V1','V2','公共']:['左','右','参考'])[j]+' '+fmt(rows[index][key]),95+j*(w-92)/keys.length,14)
      g.beginPath();g.lineWidth=1.8
      if(j===2)g.setLineDash([3,4])
      let connected=false
      for(let k=first;k<=index;k++){
        const r=rows[k],v=r[key]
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
  $('source').textContent=r.data_origin+(r.original_kind?' ('+r.original_kind+')':'')+' · 压力 '+r.pressure_source+' · '+config.fault+(config.angleNoise||config.leak?' · 已扰动':'')
  $('phase').textContent=r.movement_phase;$('one').textContent=fmt(r.assist_level_v1)
  $('two').textContent=fmt(r.assist_level_v2);$('status').textContent=r.decision_status
  $('why').textContent='姿态 '+(r.pose_valid?'✓':'×')+'　压力 '+(r.pressure_valid?'✓':'×')+'　'+r.reason_codes.join(' / ')+
    '　· V1 基值 '+r.v1.base+' → '+r.v1.target+'　'+r.events.join(' ')
  plots.forEach(draw=>draw(i))
}
function stats(){
  const s=summary(rows)
  $('count').textContent=rows.length+' 帧 · '+(s.span/1000).toFixed(2)+' s'
  const body=document.querySelector('tbody')
  body.replaceChildren()
  for(const [name,v] of Object.entries(s.stats)){
    const tr=body.insertRow()
    for(const value of [name==='v1_common'?'V1 公共':name.toUpperCase(),fmt(v.perMin),v.transitions,v.statuses.HOLD??0,
      v.statuses.ABSTAIN??0,v.statuses.STOP_SIMULATION??0,fmt(v.latency),v.failures.length])tr.insertCell().textContent=value
  }
  $('events').textContent=rows.filter((r,i)=>r.decision_status!=='ACCEPT'||r.events.length||r.decision_status!==rows[i-1]?.decision_status)
    .slice(-150).map(r=>[r.timestamp,r.events,r.decision_status,r.reason_codes].join('　')).join('\n')
}
function load(inputs,c){
  const result=run(inputs,c)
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
action('demo',()=>load(synthetic(options().seed),options()))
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
        $('message').textContent='已按配置重算 · '+file.name
      }
      return
    }
    const data=/\.jsonl$/i.test(file.name)?{inputs:packetLog(text,crypto.randomUUID())}:read(parsed??text)
    if(token===generation){
      load(data.inputs,data.config??{virtual:false})
      $('message').textContent='已导入 · '+file.name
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
  $('message').textContent='正在加载本地姿态模型…'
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
  $('message').textContent='采集中 · 仅记录关节数值，下载后再切换输入'
  stream.getVideoTracks()[0].onended=()=>{if(token===generation)error(Error('相机已断开'))}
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
