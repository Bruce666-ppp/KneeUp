const toggle = document.querySelector('.nav-toggle')
const closeMenu = () => toggle.setAttribute('aria-expanded', 'false')
toggle.addEventListener('click', () => {
  toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'))
})
document.addEventListener('click', e => {
  if (!toggle.contains(e.target)) closeMenu()
})
document.addEventListener('focusin', e => {
  if (!e.target.closest('.nav-links')) closeMenu()
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    closeMenu()
    toggle.focus()
  }
})
window.addEventListener('pageshow', closeMenu)

// Generate the preview from the same trial as the lab, only when it comes into view.
const trace = document.getElementById('sample-trace')
if (trace) {
  const observer = new IntersectionObserver(async entries => {
    if (!entries.some(entry => entry.isIntersecting)) return
    observer.disconnect()
    const { synthetic } = await import('../lab/data.js')
    const { run } = await import('../lab/run.js')
    const rows = run(synthetic())
    const ctx = trace.getContext('2d')
    ctx.scale(2, 2)
    ctx.font = '500 17px "Space Grotesk", sans-serif'
    function draw(key, title, color, y, max) {
      ctx.fillStyle = color
      ctx.fillText(title, 0, y + 17)
      ctx.fillStyle = '#3B3E45'
      for (const offset of [30,65,100]) ctx.fillRect(0, y + offset, 450, 1)
      ctx.strokeStyle = color
      ctx.lineWidth = 2.4
      ctx.beginPath()
      for (const r of rows) ctx.lineTo(r.timestamp * 450 / rows.at(-1).timestamp, y + 100 - r[key] * 70 / max)
      ctx.stroke()
    }
    draw('left_knee_angle', 'Left knee angle (°)', '#9DB8F7', 0, 180)
    draw('pressure_left', 'Simulated left pressure (0–1)', '#4376EB', 112, 1)
  })
  observer.observe(trace)
}
