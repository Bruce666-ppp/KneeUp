import {serve} from './serve.mjs'
import assert from 'node:assert/strict'
import {once} from 'node:events'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const server=serve(0)
await once(server,'listening')
const url='http://127.0.0.1:'+server.address().port
let browser
try{
  browser=await chromium.launch({channel:'chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:1366,height:940}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('favicon.ico')) console.warn(r.status(),r.url())})
  await page.goto(url+'/lab/')
  await page.waitForSelector('tbody tr')
  assert.match(await page.innerText('#count'),/241/)
  for(const width of [390,1366]){
    await page.setViewportSize({width,height:940})
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  if(process.env.PREVIEW)await page.screenshot({path:process.env.PREVIEW,fullPage:true})
  await page.selectOption('select','pressure')
  await page.click('.primary')
  assert.equal(await page.innerText('#status'),'STOP_SIMULATION')
  for(const id of ['json','csv','config']){
    const [d]=await Promise.all([page.waitForEvent('download'),page.click('#'+id)])
    assert.equal(await d.failure(),null)
    if(id==='config'){
      await page.selectOption('select','none')
      await page.click('.primary')
      assert.equal(await page.innerText('#status'),'ACCEPT')
      await page.setInputFiles('#file',await d.path())
      await page.waitForFunction(()=>document.querySelector('#status').textContent==='STOP_SIMULATION')
      continue
    }
    await page.selectOption('select','none')
    await page.click('#demo')
    assert.equal(await page.innerText('#status'),'ACCEPT')
    await page.setInputFiles('#file',await d.path())
    await page.waitForFunction(()=>document.querySelector('#status').textContent==='STOP_SIMULATION')
  }
  await page.click('#play')
  await page.waitForFunction(()=>document.querySelector('#status').textContent==='ACCEPT')
  await page.click('#stop')
  console.log('Lab layout, injection, export and replay OK')
  await page.setInputFiles('#file',{name:'test.jsonl',mimeType:'application/json',buffer:Buffer.from('{"ts":15,"angleL":120,"angleR":118,"pressureL":0.2,"pressureR":0.3}')})
  await page.waitForFunction(()=>document.querySelector('#source').textContent.includes('unknown'))
  assert.equal(await page.innerText('#status'),'ABSTAIN')
  await page.click('#camera')
  await page.waitForFunction(()=>document.querySelector('#source').textContent.includes('camera_real')||document.querySelector('#message').textContent.includes('已停止'),null,{timeout:15000})
  console.log('Mock camera:',await page.innerText('#message'))
  assert.match(await page.innerText('#source'),/camera_real/)
  await page.click('#stop')
  for(const path of ['index.html','apps.html#/patient','apps.html#/coach','apps.html#/assist','demo.html#demo','3d.html']){
    await page.goto(url+'/'+path)
    await page.waitForTimeout(700)
    const body=await page.innerText('body')
    assert.ok(body.trim().length>10)
    console.log(path,body.trim().slice(0,55))
  }
  assert.deepEqual(errors,[])
}finally{await browser?.close();server.close()}
