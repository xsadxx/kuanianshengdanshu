import { MathUtils } from 'three'
import { createStage } from './aurora.js'
import { finale } from './flight.js'

const ui=id=>document.getElementById(id)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const viewer=ui('viewer')
const modes=Array.from(ui('dock').children)
let selected=0

function showPhoto(tile,x,y) {
  const photo=ui('photo')
  const first=!viewer.open
  const labels=['雪中松树','红丝带','雪地小狗','圣诞小镇','林间木屋','雪夜漫步',
    '热可可','日照金山','林中列车','圣诞挂球','湖畔晚霞','小雪人']
  const direction=tile===(selected+1)%12 ? 1 : -1
  selected=tile
  photo.style.backgroundPosition=(tile%4)*100/3+'% '+Math.floor(tile/4)*50+'%'
  photo.setAttribute('aria-label',labels[tile])
  ui('count').textContent=String(tile+1).padStart(2,'0')+' / 12'
  if(first) {
    viewer.showModal()
    if(!reduced.matches) {
      const from='translate('+(x-innerWidth/2)+'px,'+(y-innerHeight/2)+'px) scale(.09)'
      viewer.animate([{transform:from,opacity:0},{transform:'none',opacity:1}],
        {duration:360,easing:'cubic-bezier(.2,.82,.24,1)'})
    }
  } else if(!reduced.matches) {
    photo.animate([{opacity:.3,transform:'translateX('+direction*12+'px) scale(.96)'},{opacity:1,transform:'none'}],
      {duration:185,easing:'ease-out'})
  }
}

async function closePhoto() {
  if(viewer.classList.contains('closing')) return
  viewer.classList.add('closing')
  if(!reduced.matches) await viewer.animate([{opacity:1},{opacity:0,transform:'scale(.84)'}],
    {duration:230,easing:'ease-in'}).finished
  viewer.close()
  viewer.classList.remove('closing')
}

ui('album').onclick=()=>showPhoto(selected,innerWidth/2,innerHeight/2)
ui('left').onclick=()=>showPhoto((selected+11)%12)
ui('right').onclick=()=>showPhoto((selected+1)%12)
ui('close').onclick=closePhoto
viewer.onclick=event=>{if(event.target===viewer) closePhoto()}
viewer.oncancel=event=>{event.preventDefault();closePhoto()}

async function boot() {
  const canvas=ui('scene')
  const stage=await createStage(canvas)
  let dirty=true
  function resize() {
    stage.fit(canvas.clientWidth,canvas.clientHeight,devicePixelRatio)
    dirty=true
  }
  resize()
  window.addEventListener('resize',resize)

  let paused=reduced.matches
  let elapsed=paused ? finale : 0
  let angle=0,turn=0,snow=1,snowfall=1,mode=0
  let drag=null,aimed=-1,orbitTime=elapsed
  let start=[1,0,0,0],weights=start,progress=1

  function setMode(i) {
    aim(-1)
    mode=i
    start=weights
    progress=0
    modes.forEach((button,k)=>button.setAttribute('aria-pressed',String(i===k)))
    turn=0
    dirty=true
  }
  modes.forEach((button,i)=>{button.onclick=()=>setMode(i)})
  function setPaused(value) {
    paused=value
    const button=ui('motion')
    button.classList.toggle('active',paused)
    button.setAttribute('aria-label',paused?'播放':'暂停')
  }
  function intro(active) {
    document.body.classList.toggle('intro',active)
    ui('dock').inert=active || document.body.classList.contains('clean')
  }
  function toggleClean() {
    aim(-1)
    const clean=document.body.classList.toggle('clean')
    document.querySelector('header').inert=clean
    ui('dock').inert=clean || elapsed<finale
  }
  intro(elapsed<finale)
  setPaused(paused)
  let sleepControls
  function wake() {
    if(elapsed>=finale) return
    document.body.classList.add('awake')
    clearTimeout(sleepControls)
    sleepControls=setTimeout(()=>document.body.classList.remove('awake'),1650)
  }
  window.addEventListener('pointermove',wake)
  window.addEventListener('pointerdown',wake)
  ui('skip').onclick=()=>{
    elapsed=orbitTime=finale
    intro(false)
    dirty=true
  }
  ui('replay').onclick=()=>{
    elapsed=orbitTime=angle=turn=0
    setMode(0)
    progress=1
    weights=[1,0,0,0]
    intro(true)
    setPaused(false)
    document.body.classList.remove('awake')
    ui('replay').blur()
  }
  reduced.onchange=e=>{
    if(e.matches && elapsed<finale) ui('skip').click()
    setPaused(e.matches)
  }
  ui('motion').onclick=()=>{setPaused(!paused);wake()}
  ui('snow').onclick=()=>{
    snowfall=1-snowfall
    ui('snow').setAttribute('aria-pressed',String(Boolean(snowfall)))
    dirty=true
  }
  ui('hide').onclick=toggleClean
  ui('full').hidden=!document.fullscreenEnabled
  ui('full').onclick=()=>document.fullscreenElement ?
    document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.onfullscreenchange=()=>{
    const full=Boolean(document.fullscreenElement)
    ui('full').classList.toggle('active',full)
    ui('full').setAttribute('aria-label',full ? '退出全屏':'全屏')
  }
  window.onkeydown=e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    if(viewer.open) {
      if(e.code==='ArrowLeft') ui('left').click()
      if(e.code==='ArrowRight') ui('right').click()
      return
    }
    if(e.code==='KeyH' || (e.code==='Escape' && document.body.classList.contains('clean'))) toggleClean()
    if(e.code==='KeyF' && document.fullscreenEnabled) ui('full').click()
    if(e.code==='KeyR') ui('replay').click()
    if(e.code==='Space' && e.target===document.body) ui('motion').click()
    if(e.code==='ArrowLeft') turn-=Math.PI/4
    if(e.code==='ArrowRight') turn+=Math.PI/4
    if(elapsed>=finale && /^[1-4]$/.test(e.key)) setMode(Number(e.key)-1)
  }
  function pick(e) {
    if(elapsed<finale || document.body.classList.contains('clean')) return -1
    return stage.photos.hit(e.clientX,e.clientY,canvas.clientWidth,canvas.clientHeight)
  }
  function aim(tile) {
    if(tile===aimed) return
    aimed=tile
    canvas.classList.toggle('pick',aimed>=0)
    dirty=true
  }
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return
    canvas.setPointerCapture(e.pointerId)
    turn=0
    aim(pick(e))
    drag={x:e.clientX,y:e.clientY,angle,tile:aimed,moved:false,last:e.timeStamp,speed:0}
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary) return
    if(!drag) return aim(pick(e))
    const dx=e.clientX-drag.x
    if(Math.hypot(dx,e.clientY-drag.y)>5) drag.moved=true
    if(drag.moved) {
      aim(-1)
      const next=drag.angle+dx*(6-3*weights[1])/canvas.clientWidth
      const speed=(next-angle)/Math.max(5,e.timeStamp-drag.last)
      drag.speed=.4*drag.speed+.6*speed
      drag.last=e.timeStamp
      angle=next
      dirty=true
    }
  }
  canvas.onpointerup=e=>{
    if(!drag || !e.isPrimary) return
    const {moved,tile,last,speed}=drag
    drag=null
    aim(-1)
    if(moved) {
      if(!paused && !reduced.matches && e.timeStamp-last<85) turn=MathUtils.clamp(speed*64,-.52,.52)
      return
    }
    if(document.body.classList.contains('clean')) return toggleClean()
    if(tile>=0) showPhoto(tile,e.clientX,e.clientY)
    else if(elapsed>=finale) setMode(mode===1 ? 0 : 1)
  }
  canvas.onlostpointercapture=e=>{
    if(e.isPrimary) {drag=null;aim(-1)}
  }
  canvas.onpointerleave=()=>{if(!drag) aim(-1)}

  let last=performance.now()
  document.onvisibilitychange=()=>{last=performance.now()}
  function render(now) {
    const dt=Math.max(0,(now-last)/1000)
    last=now
    if(document.hidden) return
    const {focus}=stage.photos
    const target=aimed>=0 ? 1 : 0
    if(paused && !dirty && progress===1 && !turn && snow===snowfall && focus.emphasis===target) return
    if(aimed>=0 && aimed!==focus.highlight) {
      focus.highlight=aimed
      focus.emphasis=0
    }
    const fade=reduced.matches ? 1 : dt/.15
    focus.emphasis=MathUtils.clamp(focus.emphasis+(target ? fade : -fade),0,1)
    if(!paused) {
      const before=elapsed
      elapsed+=dt
      if(before<finale || (!drag && aimed<0)) orbitTime+=dt
      if(before<finale && elapsed>=finale) intro(false)
    }
    if(progress<1) {
      progress=reduced.matches ? 1 : Math.min(1,progress+dt/.395)
      const ease=MathUtils.smoothstep(progress,0,1)
      weights=start.map((value,i)=>value*(1-ease)+(i===mode ? ease : 0))
    }
    if(turn) {
      const step=reduced.matches || Math.abs(turn)<.002 ? turn : turn*(1-Math.exp(-20*dt))
      angle+=step
      turn-=step
    }
    const step=reduced.matches ? 1 : dt/.2
    snow=MathUtils.clamp(snow+(snowfall ? step : -step),0,1)
    stage.draw(elapsed,angle,snow,weights,orbitTime)
    dirty=false
  }
  render(last)
  stage.renderer.setAnimationLoop(render)
}

boot().catch(error=>{
  ui('error').textContent='无法初始化场景，请检查浏览器是否开启硬件加速。'
  ui('error').hidden=false
  throw error
})
