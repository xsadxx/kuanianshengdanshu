import { MathUtils } from 'three'
import { createStage } from './aurora.js'
import { createAlbum } from './album.js'
import { handPanel } from './hands.js'
import { finale } from './flight.js'
import { edition } from './keepsake.js'
import { personalize } from './editor.js'
import { yearFrame, duration, months } from './year.js'

const ui=id=>document.getElementById(id)
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const viewer=ui('viewer')
const modes=Array.from(ui('dock').children)
const shapes={fist:0,victory:2,heart:3}

async function boot() {
  const page=edition()
  const canvas=ui('scene')
  const stage=await createStage(canvas)
  let dirty=true
  const redraw=()=>{dirty=true}
  const report=await personalize(stage,page,reduced,()=>{
    if(!ui('hands').inert) closeHands()
    releaseHand()
    aim(-1)
    drag=null
  },redraw)
  const showPhoto=createAlbum(stage.photos,reduced,redraw)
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
    releaseHand()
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
    menu(false)
    if(!ui('hands').inert && !ui('hands').classList.contains('live')) closeHands()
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
    if(!paused) sleepControls=setTimeout(()=>document.body.classList.remove('awake'),1650)
  }
  window.addEventListener('pointermove',wake)
  window.addEventListener('pointerdown',wake)
  ui('skip').onclick=()=>{
    elapsed=orbitTime=finale
    intro(false)
    dirty=true
  }
  ui('replay').onclick=()=>{
    if(!ui('hands').inert) closeHands()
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
    if(recap.open) holding(e.matches)
  }
  ui('motion').onclick=()=>{setPaused(!paused);wake()}
  ui('snow').onclick=()=>{
    snowfall=1-snowfall
    ui('snow').setAttribute('aria-pressed',String(Boolean(snowfall)))
    dirty=true
  }
  const more=ui('more')
  const compact=matchMedia('(max-width: 779px)')
  function menu(open) {
    more.setAttribute('aria-expanded',String(open))
    more.classList.toggle('active',open)
    ui('tools').inert=compact.matches && !open
  }
  compact.onchange=()=>menu(false)
  menu(false)
  more.onclick=()=>menu(!more.classList.contains('active'))
  document.addEventListener('click',e=>{
    if(more.classList.contains('active') && !more.contains(e.target)) menu(false)
  })
  ui('hide').onclick=toggleClean
  ui('full').hidden=!document.fullscreenEnabled
  ui('full').onclick=()=>document.fullscreenElement ?
    document.exitFullscreen() : document.documentElement.requestFullscreen()
  document.onfullscreenchange=()=>{
    const full=Boolean(document.fullscreenElement)
    ui('full').classList.toggle('active',full)
    ui('full').setAttribute('aria-label',full ? '退出全屏':'全屏')
  }
  const recap=ui('recap'),hold=ui('hold')
  let playhead=0,held=false,closingAt,preparing=false
  function holding(value) {
    held=value
    hold.classList.toggle('active',value)
    hold.setAttribute('aria-label',value ? '继续回顾':'暂停回顾')
    redraw()
  }
  ui('annual').onclick=async()=>{
    menu(false)
    releaseHand()
    aim(-1)
    drag=null
    playhead=0
    closingAt=undefined
    ui('timeline').style.transform='scaleX(0)'
    ui('chapterTitle').textContent=''
    holding(reduced.matches)
    recap.classList.remove('leaving')
    recap.showModal()
    preparing=true
    try {
      await stage.photos.prepare(stage.photos.pictures)
    } catch(error) {
      console.error(error)
      report('无法载入年度照片，请在定制面板中检查图片')
      leave()
    } finally {
      preparing=false
    }
    resume()
  }
  hold.onclick=()=>holding(!held)
  function leave() {
    if(closingAt!==undefined) return
    closingAt=0
    recap.classList.add('leaving')
    redraw()
  }
  ui('leave').onclick=leave
  recap.oncancel=e=>{e.preventDefault();leave()}
  window.onkeydown=e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey || ui('editor').open) return
    if(recap.open) {
      if(e.code==='Space' && !reduced.matches && e.target!==ui('leave')) {
        e.preventDefault()
        holding(!held)
      }
      return
    }
    if(e.code==='Escape' && more.classList.contains('active')) return menu(false)
    if(e.code==='KeyG' && !ui('hands').inert) return closeHands()
    if(viewer.open) return
    if(e.code==='Escape' && !ui('hands').inert) return closeHands()
    if(e.target===ui('devices')) return
    if(e.code==='KeyG' && elapsed>=finale && !document.body.classList.contains('clean')) ui('gesture').click()
    if(e.code==='KeyH' || (e.code==='Escape' && document.body.classList.contains('clean'))) toggleClean()
    if(e.code==='KeyF' && document.fullscreenEnabled) ui('full').click()
    if(e.code==='KeyR') ui('replay').click()
    if(e.code==='Space' && e.target===document.body) ui('motion').click()
    if(e.code==='ArrowLeft' || e.code==='ArrowRight') {
      aim(-1)
      turn+=(e.code==='ArrowLeft' ? -1 : 1)*Math.PI/4
    }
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
  const pointer=ui('pointer'), target=ui('target')
  let pointing=false
  function releaseHand() {
    if(!pointing) return
    pointing=false
    pointer.classList.remove('aiming')
    target.classList.remove('aiming')
    aim(-1)
  }
  function pointAt(tip) {
    const w=canvas.clientWidth,h=canvas.clientHeight
    const x=tip.x*w,y=tip.y*h
    turn=0
    pointing=true
    aim(stage.photos.hit(x,y,w,h,true))
    pointer.style.transform='translate('+x+'px,'+y+'px)'
    pointer.classList.add('aiming')
    const ball=stage.photos.balls.find(b=>b.tile===aimed)
    target.classList.toggle('aiming',Boolean(ball))
    if(!ball) return
    const size=Math.max(36,ball.radius*h*2.24)
    target.classList.toggle('round',mode!==1)
    target.style.transform='translate('+ball.x*w+'px,'+ball.top*h+'px) rotate('+
      -ball.roll+'rad) scale('+size/100+')'
  }
  const closeHands=handPanel(({tip,action,dx,swipe})=>{
    if(recap.open || drag || elapsed<finale || viewer.classList.contains('closing')) return
    const shape=shapes[action]
    if(viewer.open) {
      if(shape!==undefined) {
        viewer.addEventListener('close',()=>setMode(shape),{once:true})
        ui('close').click()
      } else if(action==='pinch') ui('zoom').click()
      else if(swipe) ui(swipe>0 ? 'right':'left').click()
      return
    }
    if(shape!==undefined || action==='palm') {
      const next=action==='palm' ? 1 : shape
      if(next!==mode) setMode(next)
    }
    if(tip && progress===1 && !action) pointAt(tip)
    else if(action==='pinch' && progress===1) {
      pointAt(tip)
      const tile=aimed
      releaseHand()
      if(tile>=0) showPhoto(tile)
    } else releaseHand()
    if(dx && !pointing) {
      aim(-1)
      turn+=dx*(mode===1 ? 4.5 : 7)
    }
  })
  viewer.addEventListener('beforetoggle',releaseHand)
  canvas.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return
    if(more.classList.contains('active')) return menu(false)
    releaseHand()
    canvas.setPointerCapture(e.pointerId)
    turn=0
    aim(pick(e))
    drag={x:e.clientX,y:e.clientY,angle,tile:aimed,moved:false,last:e.timeStamp,speed:0}
  }
  canvas.onpointermove=e=>{
    if(!e.isPrimary) return
    releaseHand()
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
    if(tile>=0) showPhoto(tile)
    else if(elapsed>=finale) setMode(mode===1 ? 0 : 1)
  }
  canvas.onlostpointercapture=e=>{
    if(e.isPrimary) {drag=null;aim(-1)}
  }
  canvas.onpointerleave=()=>{if(!drag && !pointing) aim(-1)}

  stage.start(elapsed)
  dirty=false
  let last=performance.now(),space=1,contextLost=false
  function resume() {
    last=performance.now()
    redraw()
  }
  document.onvisibilitychange=resume
  canvas.addEventListener('webglcontextlost',()=>{contextLost=true})
  canvas.addEventListener('webglcontextrestored',()=>{
    contextLost=false
    resume()
  })
  function render(now) {
    const dt=Math.max(0,(now-last)/1000)
    last=now
    if(document.hidden || contextLost) return
    if(recap.open) {
      if(preparing) return
      if(closingAt!==undefined) closingAt=reduced.matches ? 1 : closingAt+dt/.35
      else if(!held) {
        playhead+=dt
        if(!paused) elapsed+=dt
      } else if(!dirty) return
      if(playhead<duration && !(closingAt>=1)) {
        const frame=yearFrame(playhead,canvas.clientWidth/canvas.clientHeight,reduced.matches)
        if(closingAt!==undefined) frame.mix*=1-MathUtils.smoothstep(closingAt,0,1)
        if(playhead>duration-.3) recap.classList.add('leaving')
        stage.photos.focus.emphasis=0
        stage.draw(elapsed,angle,snow,weights,orbitTime,1,frame)
        const title=frame.month>=0 ? months[frame.month] : frame.digit==='2027' ? '2027 新年快乐' : frame.digit
        if(ui('chapterTitle').textContent!==title) ui('chapterTitle').textContent=title
        ui('timeline').style.transform='scaleX('+playhead/duration+')'
        dirty=false
        return
      }
      stage.photos.release()
      recap.close()
      if(compact.matches) more.focus()
      dirty=true
    }
    if(ui('editor').open || space!==1) {
      // The panel slides the canvas by half its occupied width. Follow its
      // actual transform so paused previews and reduced motion stay in sync.
      const {left,width}=canvas.getBoundingClientRect()
      const available=1+2*left/width
      if(space!==available) {space=available;dirty=true}
    }
    if(viewer.open) {
      if(dirty) stage.draw(elapsed,angle,snow,weights,orbitTime)
      dirty=false
      return
    }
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
      // Occluded windows can still report visible while receiving one frame a second.
      // Limit the jump in the scene without stretching control transitions.
      const playback=Math.min(dt,1/15)
      elapsed+=playback
      if(before<finale || (!drag && aimed<0)) orbitTime+=playback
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
    stage.draw(elapsed,angle,snow,weights,orbitTime,space)
    dirty=false
  }
  stage.renderer.setAnimationLoop(render)
}

boot().catch(error=>{
  ui('error').textContent='无法初始化场景，请检查浏览器是否开启硬件加速。'
  ui('error').hidden=false
  throw error
})
