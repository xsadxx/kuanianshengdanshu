import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createPine } from './pine.js'
import { lightTree } from './glow.js'
import { createSnow, winterNight } from './atmosphere.js'
import { decorations } from './ornaments.js'
import { ribbons } from './ribbon.js'
import { memories } from './memories.js'

const ui = id => document.getElementById(id)

async function boot() {
  const canvas = ui('scene')
  const loader = new T.TextureLoader()
  const [lake, atlas] = await Promise.all(['lake.png','winter.png'].map(path => loader.loadAsync(path)))
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(24, 1, .1, 100)
  camera.position.set(0, 2.97, 23.5)
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room, .04).texture
  scene.environmentIntensity = .65
  pmrem.dispose()
  room.dispose()
  const key = new T.DirectionalLight(0xffe1b3, 2.1)
  key.position.set(-4, 8, 6)
  const rim = new T.DirectionalLight(0xc5fff7, 2.6)
  rim.position.set(3, 4, -5)
  scene.add(key, rim, new T.HemisphereLight(0xfff4de, 0x9fb299, .8))

  const time = { value: 0 }
  const { tree, lamps } = createPine()
  const star = lightTree(tree, lamps, time)
  const snow = createSnow(time)
  scene.add(tree, star, snow)
  const reflect = winterNight(scene, camera, time, lake)
  const ornaments = decorations(scene)
  const silk = ribbons(scene)
  const prints = memories(scene,atlas)
  let dirty = true
  let span
  function resize() {
    const { clientWidth: width, clientHeight: height } = canvas
    camera.aspect = width / height
    const viewHeight = Math.max(10, 6.4 / camera.aspect)
    span = viewHeight * camera.aspect
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(viewHeight / (2 * camera.position.z)))
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(4000000 / (width * height))))
    renderer.setSize(width, height, false)
    dirty = true
  }
  resize()
  window.addEventListener('resize', resize)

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
    snow.visible = !snow.visible
    ui('snow').setAttribute('aria-pressed', String(snow.visible))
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
    drag = { x: event.clientX, angle: tree.rotation.y }
  }
  canvas.onpointermove = event => {
    if (!drag || !event.isPrimary) return
    tree.rotation.y = drag.angle + (event.clientX - drag.x) * 6 / canvas.clientWidth
    dirty = true
  }
  canvas.onpointerup = event => {
    if (drag && Math.abs(event.clientX - drag.x) < 4 && document.body.classList.contains('clean')) toggleClean()
  }
  canvas.onlostpointercapture = () => { drag = null }

  let last = performance.now()
  let nextMirror = 0
  function render(now) {
    const dt = Math.min((now - last) / 1000, .08)
    last = now
    if (document.hidden) return
    const target = Number(expanded)
    if (!dirty && paused && target === progress && !turn) return
    if (target !== progress) {
      const step = reduced.matches ? 1 : dt / .39
      progress = T.MathUtils.clamp(progress + (expanded ? step : -step), 0, 1)
      dirty = true
    }
    if (turn) {
      const step = reduced.matches || Math.abs(turn) < .002 ? turn : turn*(1-Math.exp(-20*dt))
      tree.rotation.y += step
      turn -= step
      dirty = true
    }
    if (!paused) {
      time.value += dt
      if (!drag) tree.rotation.y += dt * .076
    }
    const spread = T.MathUtils.smoothstep(progress,0,1)
    ornaments(spread,time.value,span,tree.rotation.y)
    silk(spread,time.value,span,tree.rotation.y)
    prints(spread,time.value,span)
    if (dirty || now >= nextMirror) {
      reflect(renderer)
      nextMirror = now + 1000/24
    }
    renderer.render(scene, camera)
    dirty = false
  }
  render(last)
  renderer.setAnimationLoop(render)
}

boot().catch(error => {
  ui('error').textContent = '无法初始化三维场景，请检查浏览器是否开启硬件加速。'
  ui('error').hidden = false
  throw error
})
