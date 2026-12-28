import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createPine } from './pine.js'
import { lightTree } from './glow.js'
import { createSnow, winterNight } from './atmosphere.js'
import { decorations } from './ornaments.js'
import { ribbons } from './ribbon.js'

const ui = id => document.getElementById(id)

async function boot() {
  const canvas = ui('scene')
  const lake = await new T.TextureLoader().loadAsync('lake.png')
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
  }
  ui('hide').onclick = toggleClean
  window.onkeydown = event => {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.code === 'KeyH' || (event.code === 'Escape' && document.body.classList.contains('clean'))) toggleClean()
    if (event.code === 'KeyF' && document.fullscreenEnabled) ui('full').click()
  }
  canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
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
    if (!dirty && (paused || document.hidden)) return
    if (!paused) {
      time.value += dt
      if (!drag) tree.rotation.y += dt * .076
    }
    ornaments(0,time.value,span,tree.rotation.y)
    silk(0,time.value,span,tree.rotation.y)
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
