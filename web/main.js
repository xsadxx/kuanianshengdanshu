import * as T from 'three'
import { createStage } from './stage.js'
import { memories } from './memories.js'

const ui = id => document.getElementById(id)

async function boot() {
  const canvas = ui('scene')
  const stage = await createStage(canvas)
  const atlas = await new T.TextureLoader().loadAsync('winter.png')
  const prints = memories(stage.scene,atlas)
  let dirty = true
  function resize() {
    stage.fit(canvas.clientWidth,canvas.clientHeight,devicePixelRatio)
    dirty = true
  }
  resize()
  window.addEventListener('resize', resize)
  let angle = 0
  let elapsed = 0
  let snow = 1
  let snowfall = 1
  let drag = null
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let expanded = false
  let progress = 0
  let turn = 0
  ui('expand').onclick = () => {
    expanded = !expanded
    const button = ui('expand')
    button.classList.toggle('active',expanded)
    button.setAttribute('aria-expanded',String(expanded))
    button.querySelector('span').textContent = expanded ? '聚回圣诞树' : '展开记忆'
    dirty = true
  }
  ui('left').onclick = () => { turn -= Math.PI/4 }
  ui('right').onclick = () => { turn += Math.PI/4 }
  let paused = reduced.matches
  function setPaused(value) {
    paused = value
    const button = ui('motion')
    button.classList.toggle('active', paused)
    button.querySelector('span').textContent = paused ? '播放' : '暂停'
    button.setAttribute('aria-label', paused ? '播放' : '暂停')
  }
  setPaused(paused)
  reduced.onchange = e => setPaused(e.matches)
  ui('motion').onclick = () => setPaused(!paused)
  ui('snow').onclick = () => {
    snowfall = 1 - snowfall
    ui('snow').setAttribute('aria-pressed', String(Boolean(snowfall)))
    dirty = true
  }
  ui('full').hidden = !document.fullscreenEnabled
  ui('full').onclick = () => document.fullscreenElement ?
    document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.onfullscreenchange = () => {
    const full = Boolean(document.fullscreenElement)
    ui('full').classList.toggle('active', full)
    ui('full').setAttribute('aria-label', full ? '退出全屏' : '全屏')
  }
  function toggleClean() {
    const clean = document.body.classList.toggle('clean')
    document.querySelector('header').inert = clean
    ui('dock').inert = clean
  }
  ui('hide').onclick = toggleClean
  window.onkeydown = event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.code === 'KeyH' || (event.code === 'Escape' && document.body.classList.contains('clean'))) toggleClean()
    if (event.code === 'KeyF' && document.fullscreenEnabled) ui('full').click()
    if (event.code === 'ArrowLeft') ui('left').click()
    if (event.code === 'ArrowRight') ui('right').click()
  }
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    turn = 0
    drag = { x: event.clientX, angle: angle }
  }
  canvas.onpointermove = event => {
    if (!drag || !event.isPrimary) return
    angle = drag.angle + (event.clientX - drag.x) * 6 / canvas.clientWidth
    dirty = true
  }
  canvas.onpointerup = event => {
    if (drag && Math.abs(event.clientX - drag.x) < 4 && document.body.classList.contains('clean')) toggleClean()
  }
  canvas.onlostpointercapture = () => { drag = null }

  let last = performance.now()
  function render(now) {
    const dt = T.MathUtils.clamp((now - last)/1000,0,.08)
    last = now
    if (document.hidden) return
    const target = Number(expanded)
    if (!dirty && paused && target === progress && !turn && snow === snowfall) return
    if (target !== progress) {
      const step = reduced.matches ? 1 : dt / .39
      progress = T.MathUtils.clamp(progress + (expanded ? step : -step), 0, 1)
      dirty = true
    }
    if (turn) {
      const step = reduced.matches || Math.abs(turn) < .002 ? turn : turn*(1-Math.exp(-20*dt))
      angle += step
      turn -= step
      dirty = true
    }
    if (!paused) {
      elapsed += dt
    }
    const step = reduced.matches ? 1 : dt/.2
    snow = T.MathUtils.clamp(snow + (snowfall ? step : -step),0,1)
    prints(T.MathUtils.smoothstep(progress,0,1),elapsed,stage.span)
    stage.draw(elapsed,angle,snow)
    dirty = false
  }
  render(last)
  stage.renderer.setAnimationLoop(render)
}

boot().catch(error => {
  ui('error').textContent = '无法初始化三维场景，请检查浏览器是否开启硬件加速。'
  ui('error').hidden = false
  throw error
})
