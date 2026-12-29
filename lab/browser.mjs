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
  page.on('console',m=>{
    if(m.type()==='error'&&!m.location().url.endsWith('favicon.ico'))errors.push(m.text())
  })
  // Serve the same static files at a project prefix without changing document URLs.
  await page.route(url+'/KneeUp/**',route=>route.continue({
    url:route.request().url().replace(url+'/KneeUp/',url+'/')
  }))
  const home=url+'/KneeUp/'
  const lab=home+'lab/'
  const english=async()=>{
    const content=await page.evaluate(()=>[document.body.innerText,...Array.from(
      document.querySelectorAll('[aria-label],option'),el=>el.ariaLabel||el.textContent)].join(' '))
    assert.doesNotMatch(content,/\p{Script=Han}/u)
  }
  for(const width of [1440,768,390]){
    await page.setViewportSize({width,height:width===390?844:1024})
    await page.goto(home,{waitUntil:'domcontentloaded'})
    await page.evaluate(()=>document.fonts.ready)
    const link=page.locator('.nav-links a:visible').filter({hasText:'Research Lab'})
    assert.equal(await link.count(),1)
    assert.ok(await page.locator('.nav-inner').evaluate(n=>n.scrollWidth<=n.clientWidth))
    assert.ok(await page.locator('.hero-actions a[href="lab/"]').isVisible())
    assert.ok(await page.locator('#research a[href="lab/"]').isVisible())
    assert.ok(await page.locator('.nav-menu a[href^="#"]').evaluateAll(links=>links.length===9&&links.every(a=>document.querySelector(a.hash))))
    if(width<1250){
      await page.click('.nav-toggle')
      assert.ok(await page.locator('.nav-menu a[href="#lab"]').isVisible())
      await page.keyboard.press('Escape')
      assert.equal(await page.locator('.nav-toggle').getAttribute('aria-expanded'),'false')
    }
    await link.click()
    await page.waitForURL(lab)
    await page.waitForSelector('tbody tr')
    await english()
    assert.equal(await page.locator('.chart canvas').count(),4)
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      [...document.querySelectorAll('.panel, .chart, .nav-inner, button, select')].every(el=>el.scrollWidth<=el.clientWidth+1) &&
      document.fonts.check('700 32px "Space Grotesk"') &&
      getComputedStyle(document.querySelector('.workspace')).display==='grid'))
    await page.click('.nav-logo')
    await page.waitForURL(home)
    await page.click('.hero-actions a[href="lab/"]')
    await page.waitForURL(lab)
    await page.click('.back')
    await page.waitForURL(home)
    await page.locator('#research').evaluate(el=>el.scrollIntoView({behavior:'instant'}))
    await page.waitForFunction(()=>document.querySelector('#sample-trace').getContext('2d').getImageData(0,0,900,440).data.some(v=>v))
    await page.click('#research a[href="lab/"]')
    await page.waitForURL(lab)
    if(width<1250)await page.click('.nav-toggle')
    await page.click('.nav-menu a[href="../"]')
    await page.waitForURL(home)
    console.log('Home, hero, showcase, Lab and return links OK at',width)
  }
  await page.goto(url+'/lab/')
  await page.waitForSelector('tbody tr')
  await page.fill('[name=end]','1')
  await page.click('.primary')
  await page.waitForSelector('#message[data-error=true]')
  await english()
  await page.fill('[name=end]','6000')
  await page.setInputFiles('#file',{name:'empty.csv',mimeType:'text/csv',buffer:Buffer.from('timestamp,timestamp\n0,0')})
  await page.waitForFunction(()=>document.querySelector('#message').textContent.includes('CSV header'))
  await english()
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
  await page.waitForFunction(()=>document.querySelector('#source').textContent.includes('Camera pose estimates')||document.querySelector('#message').dataset.error==='true',null,{timeout:15000})
  console.log('Mock camera:',await page.innerText('#message'))
  assert.match(await page.innerText('#source'),/Camera pose estimates/)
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
