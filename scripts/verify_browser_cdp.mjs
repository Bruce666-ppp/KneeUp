import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import assert from 'node:assert/strict'
import {serve} from '../lab/serve.mjs'

const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const mode = process.argv[2] || '03a'
const outDir = path.resolve(mode === '03a' ? 'research/phase-03a/screenshots' : 'research/phase-03c/screenshots')
fs.mkdirSync(outDir, {recursive: true})

const sleep = ms => new Promise(r => setTimeout(r, ms))

async function run() {
  const server = serve(0)
  await once(server, 'listening')
  const baseUrl = `http://127.0.0.1:${server.address().port}`
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kneeup-chrome-'))
  const debugPort = 9222 + Math.floor(Math.random() * 500)

  const chrome = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    '--no-first-run',
    '--disable-dev-shm-usage',
    `--remote-debugging-port=${debugPort}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ], {stdio: 'ignore'})

  let ws
  try {
    let target
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`)
        const list = await res.json()
        target = list.find(t => t.type === 'page')
        if (target?.webSocketDebuggerUrl) break
      } catch {}
      await sleep(250)
    }
    assert.ok(target?.webSocketDebuggerUrl, 'Could not connect to Chrome CDP')

    ws = new WebSocket(target.webSocketDebuggerUrl)
    await once(ws, 'open')
    let nextId = 1
    const pending = new Map()
    const consoleErrors = []
    const pageErrors = []
    const failedResponses = []

    ws.addEventListener('message', ev => {
      const msg = JSON.parse(String(ev.data))
      if (msg.id && pending.has(msg.id)) {
        const {resolve, reject} = pending.get(msg.id)
        pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message))
        else resolve(msg.result)
      } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        consoleErrors.push(msg.params.args.map(a => a.value ?? a.description).join(' '))
      } else if (msg.method === 'Runtime.exceptionThrown') {
        pageErrors.push(msg.params.exceptionDetails?.text || 'exception')
      } else if (msg.method === 'Network.responseReceived') {
        const {status, url} = msg.params.response
        if (status >= 400 && !url.endsWith('favicon.ico')) failedResponses.push(`${status} ${url}`)
      }
    })

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, {resolve, reject})
      ws.send(JSON.stringify({id, method, params}))
    })
    const evalJs = async expr => {
      const r = await send('Runtime.evaluate', {expression: expr, returnByValue: true, awaitPromise: true})
      if (r.exceptionDetails) throw new Error('JS error: ' + JSON.stringify(r.exceptionDetails))
      return r.result.value
    }
    const waitFor = async (expr, timeoutMs = 10000) => {
      const start = Date.now()
      while (Date.now() - start < timeoutMs) {
        if (await evalJs(expr)) return true
        await sleep(150)
      }
      throw new Error('Timeout waiting for: ' + expr)
    }
    const shot = async name => {
      const {data} = await send('Page.captureScreenshot', {format: 'png'})
      const p = path.join(outDir, name)
      fs.writeFileSync(p, Buffer.from(data, 'base64'))
      return p
    }
    const setViewport = (width, height) => send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: width < 600})

    await send('Page.enable')
    await send('Runtime.enable')
    await send('Network.enable')

    const labUrl = `${baseUrl}/lab/`
    await setViewport(1366, 940)
    await send('Page.navigate', {url: labUrl})
    await waitFor(`document.querySelector('tbody tr') !== null`)
    await sleep(300)

    const report = {mode, url: labUrl, checks: {}, screenshots: []}

    // Check English only
    const hasHan = await evalJs(`/\\p{Script=Han}/u.test(document.body.innerText)`)
    assert.equal(hasHan, false, 'Found Han character in English Lab UI')
    report.checks.englishOnly = true

    if (mode === '03a') {
      // Click Load Public Trial
      await evalJs(`document.getElementById('public-trial').click()`)
      await waitFor(`!document.getElementById('trial-meta').hidden && document.getElementById('count').textContent.includes('2501')`)
      await sleep(300)
      report.checks.publicTrialCount = await evalJs(`document.getElementById('count').textContent`)
      report.checks.v2Status = await evalJs(`document.getElementById('status').textContent`)
      report.checks.trialMeta = await evalJs(`document.getElementById('trial-meta').textContent`)
      report.checks.sourceBadge = await evalJs(`document.getElementById('source').textContent`)
      report.checks.pressureBadge = await evalJs(`document.getElementById('pressure').textContent`)
      report.checks.desktopOverflow = await evalJs(`document.documentElement.scrollWidth <= window.innerWidth`)
      assert.equal(report.checks.v2Status, 'ABSTAIN')
      assert.equal(report.checks.desktopOverflow, true)
      report.screenshots.push(await shot('lab_desktop_public_trial.png'))

      // Toggle Virtual Pressure ON & run
      await evalJs(`document.querySelector('input[name="virtual"]').checked = true; document.getElementById('options').requestSubmit()`)
      await sleep(350)
      report.checks.virtualPressureBadge = await evalJs(`document.getElementById('pressure').textContent`)
      report.checks.virtualV2Status = await evalJs(`document.getElementById('status').textContent`)
      assert.equal(report.checks.virtualPressureBadge, 'SIMULATED PRESSURE')
      assert.equal(report.checks.virtualV2Status, 'ABSTAIN')
      report.screenshots.push(await shot('lab_desktop_virtual_pressure.png'))

      // Test seek & replay
      await evalJs(`const s=document.getElementById('seek'); s.value=100; s.dispatchEvent(new Event('input'))`)
      await sleep(150)
      report.checks.seekTime = await evalJs(`document.getElementById('time').textContent`)
      await evalJs(`document.getElementById('play').click()`)
      await sleep(300)
      await evalJs(`document.getElementById('stop').click()`)
      report.checks.playbackOk = true

      // Mobile layout check
      await setViewport(390, 844)
      await sleep(300)
      report.checks.mobileOverflow = await evalJs(`document.documentElement.scrollWidth <= window.innerWidth`)
      report.screenshots.push(await shot('lab_mobile_public_trial.png'))

      // Switch back to Generate Squat Sample
      await setViewport(1366, 940)
      await evalJs(`document.getElementById('demo').click()`)
      await waitFor(`document.getElementById('trial-meta').hidden && document.getElementById('status').textContent === 'ACCEPT'`)
      report.checks.demoRestoreOk = true
    } else {
      // Upgraded Research Lab verification (Checkpoint 06)
      await waitFor(`document.getElementById('subject-select')?.options?.length > 1 || document.querySelectorAll('#results-dashboard canvas, #dashboard-summary .stat-card').length > 0`, 12000)
      await sleep(400)
      report.checks.desktopOverflow = await evalJs(`document.documentElement.scrollWidth <= window.innerWidth`)
      report.screenshots.push(await shot('lab_03bc_desktop_default.png'))

      // Check Mode A Real Motion Replay with multi-subject selector
      await evalJs(`document.getElementById('mode-real').click()`)
      await sleep(500)
      report.checks.subjects = await evalJs(`Array.from(document.getElementById('subject-select').options).map(o=>o.value)`)
      report.checks.trials = await evalJs(`Array.from(document.getElementById('trial-select').options).map(o=>o.value)`)
      await evalJs(`document.getElementById('load-selected').click()`)
      await waitFor(`document.getElementById('status').textContent === 'ABSTAIN' && !document.getElementById('trial-meta').hidden`, 10000)
      await sleep(400)
      report.checks.realModeCount = await evalJs(`document.getElementById('count').textContent`)
      report.checks.realModeMeta = await evalJs(`document.getElementById('trial-meta').textContent`)
      report.screenshots.push(await shot('lab_03bc_desktop_real_replay.png'))

      // Check Mode B Synthetic Fault Benchmark
      await evalJs(`document.getElementById('mode-synthetic').click()`)
      await sleep(300)
      await evalJs(`document.getElementById('synth-scenario').value='S05'; document.getElementById('synth-scenario').dispatchEvent(new Event('change')); document.getElementById('run-synth').click()`)
      await sleep(500)
      report.checks.synthBanner = await evalJs(`document.getElementById('synth-warning')?.textContent || ''`)
      report.checks.synthBadge = await evalJs(`document.getElementById('pressure').textContent`)
      report.checks.synthV2Status = await evalJs(`document.getElementById('status').textContent`)
      report.screenshots.push(await shot('lab_03bc_desktop_synthetic_fault.png'))

      // Scroll to Research Results Dashboard
      await evalJs(`document.getElementById('dashboard')?.scrollIntoView({behavior:'instant'})`)
      await sleep(500)
      report.checks.dashboardText = await evalJs(`document.getElementById('dashboard')?.innerText?.slice(0, 260) || ''`)
      report.screenshots.push(await shot('lab_03bc_desktop_dashboard.png'))

      // Check mobile layout
      await setViewport(390, 844)
      await evalJs(`window.scrollTo(0, 0)`)
      await sleep(400)
      report.checks.mobileOverflow = await evalJs(`document.documentElement.scrollWidth <= window.innerWidth`)
      report.screenshots.push(await shot('lab_03bc_mobile.png'))
    }

    report.consoleErrors = consoleErrors
    report.pageErrors = pageErrors
    report.failedResponses = failedResponses
    console.log(JSON.stringify(report, null, 2))
    assert.deepEqual(consoleErrors, [], 'Console errors: ' + consoleErrors.join('; '))
    assert.deepEqual(pageErrors, [], 'Page errors: ' + pageErrors.join('; '))
    assert.deepEqual(failedResponses, [], 'Failed HTTP responses: ' + failedResponses.join('; '))
  } finally {
    ws?.close()
    chrome.kill('SIGKILL')
    server.closeAllConnections?.()
    server.close()
    await sleep(300)
    try { fs.rmSync(userDataDir, {recursive: true, force: true}) } catch {}
  }
}

run().catch(err => { console.error(err); process.exit(1) })
