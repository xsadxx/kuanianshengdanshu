import { position } from './photos.js'

const labels=['雪中松树','红丝带','雪地小狗','圣诞小镇','林间木屋','雪夜漫步',
  '热可可','日照金山','林中列车','圣诞挂球','湖畔晚霞','小雪人']

export function photoTransform(ball,frame,width,height) {
  const x=ball.x*width-frame.left-frame.width/2
  const y=ball.top*height-frame.top-frame.height/2
  const scale=2*ball.radius*height/frame.width
  return `translate(${x}px,${y}px) rotate(${-ball.roll}rad) scale(${scale})`
}

const center={x:0,y:0}
const whole={x:0,y:0,scale:1}

// Offsets are fractions of the unscaled image, independent of viewport size.
export function zoomAt(view,scale,from,to) {
  scale=Math.min(2.5,Math.max(1,scale))
  const edge=(scale-1)/2
  const limit=value=>Math.max(-edge,Math.min(edge,value))
  return {
    scale,
    x:limit(to.x-(from.x-view.x)*scale/view.scale),
    y:limit(to.y-(from.y-view.y)*scale/view.scale)
  }
}

export function bindZoom(photo,zoom,turn) {
  const mount=photo.parentElement
  const pointers=new Map()
  let view=whole, tap
  function apply(next) {
    view=next
    photo.style.transform=`translate(${100*view.x}%,${100*view.y}%) scale(${view.scale})`
    const enlarged=view.scale>1
    mount.classList.toggle('enlarged',enlarged)
    zoom.classList.toggle('active',enlarged)
    zoom.title=enlarged ? '还原照片' : '放大照片'
    zoom.setAttribute('aria-label',zoom.title)
  }
  function toggle(point) {
    apply(view.scale>1 ? whole : zoomAt(view,2,point,point))
  }
  zoom.onclick=()=>toggle(center)
  function location(e) {
    const rect=mount.getBoundingClientRect()
    return {x:(e.clientX-rect.left)/rect.width-.5,y:(e.clientY-rect.top)/rect.height-.5}
  }
  mount.onwheel=e=>{
    if(e.ctrlKey) return
    e.preventDefault()
    const p=location(e)
    apply(zoomAt(view,view.scale*Math.exp(-e.deltaY*.002),p,p))
  }
  mount.onpointerdown=e=>{
    if(e.button!==0 || pointers.size===2) return
    mount.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e)
    tap=pointers.size===1 ? e : null
    mount.classList.add('holding')
    if(!tap) apply(view)
  }
  mount.onpointermove=e=>{
    const before=pointers.get(e.pointerId)
    if(!before) return
    pointers.set(e.pointerId,e)
    if(pointers.size===2) {
      const other=Array.from(pointers.values()).find(p=>p.pointerId!==e.pointerId)
      const distance=p=>Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY)
      const middle=p=>location({clientX:(p.clientX+other.clientX)/2,clientY:(p.clientY+other.clientY)/2})
      if(distance(before)>1) apply(zoomAt(view,view.scale*distance(e)/distance(before),middle(before),middle(e)))
    } else if(view.scale>1) {
      apply(zoomAt(view,view.scale,location(before),location(e)))
    } else if(tap) {
      photo.style.transform=`translateX(${(e.clientX-tap.clientX)*.3}px)`
    }
  }
  mount.onpointerup=e=>{
    if(!pointers.delete(e.pointerId) || pointers.size) return
    mount.classList.remove('holding')
    if(!tap) return
    const dx=e.clientX-tap.clientX,dy=e.clientY-tap.clientY
    if(Math.hypot(dx,dy)<6) toggle(location(e))
    else if(view.scale===1 && Math.abs(dx)>Math.max(32,Math.abs(dy)*1.25)) turn(-Math.sign(dx))
    else apply(view)
  }
  mount.onlostpointercapture=e=>{
    if(!pointers.delete(e.pointerId)) return
    tap=null
    if(!pointers.size) {
      mount.classList.remove('holding')
      apply(view)
    }
  }
  return ()=>{
    pointers.clear()
    mount.classList.remove('holding')
    apply(whole)
  }
}

export function createAlbum(photos,reduced,redraw) {
  const ui=id=>document.getElementById(id)
  const viewer=ui('viewer'), photo=ui('photo')
  const frame=viewer.querySelector('.gilt')
  let selected=0, closing=false, flight
  const turn=step=>show((selected+step+labels.length)%labels.length)
  const reset=bindZoom(photo,ui('zoom'),turn)

  function thumbnail() {
    const ball=photos.balls.find(b=>b.tile===selected)
    return photoTransform(ball,frame.getBoundingClientRect(),innerWidth,innerHeight)
  }
  function show(tile) {
    if(closing) return
    const opening=!viewer.open
    const direction=tile===(selected+1)%labels.length ? 1 : -1
    if(!opening && !reduced.matches) {
      const old=photo.cloneNode()
      old.removeAttribute('id')
      old.setAttribute('aria-hidden','true')
      photo.parentElement.append(old)
      const exit=old.animate([{opacity:1},{opacity:0,transform:`translateX(${-direction*18}%)`}],
        {duration:190,easing:'ease-out',fill:'forwards'})
      exit.onfinish=()=>old.remove()
    }
    reset()
    photos.focus.hidden=selected=tile
    redraw()
    const picture=photos.pictures[tile]
    frame.classList.toggle('personal',Boolean(picture))
    if(picture) frame.style.setProperty('--proportion',Math.min(3,Math.max(.38,picture.width/picture.height)))
    else frame.style.removeProperty('--proportion')
    photo.style.backgroundImage=picture ? 'url("'+picture.src+'")' : ''
    photo.style.backgroundSize=picture ? 'contain' : ''
    photo.style.backgroundPosition=picture ? 'center' : position(tile)
    photo.setAttribute('aria-label',picture ? '我的照片 '+(tile+1) : labels[tile])
    ui('count').textContent=String(tile+1).padStart(2,'0')+' / '+labels.length
    if(opening) {
      viewer.showModal()
      if(reduced.matches) return
      flight=frame.animate([{transform:thumbnail(),opacity:.85},{transform:'none',opacity:1}],
        {duration:355,easing:'cubic-bezier(.18,.75,.23,1)'})
    } else if(!reduced.matches) {
      photo.animate([{opacity:.3,transform:'translateX('+direction*25+'px)'},{opacity:1,transform:'none'}],
        {duration:180,easing:'ease-out'})
    }
  }

  function close() {
    if(closing) return
    closing=true
    reset()
    viewer.classList.add('closing')
    function finish() {
      photos.focus.hidden=-1
      viewer.close()
      viewer.classList.remove('closing')
      closing=false
      redraw()
    }
    if(reduced.matches) return finish()
    const start=getComputedStyle(frame).transform
    flight?.cancel()
    flight=frame.animate([{transform:start,opacity:1},{transform:thumbnail(),opacity:.86}],
      {duration:305,easing:'cubic-bezier(.44,.04,.25,1)',fill:'forwards'})
    flight.onfinish=()=>{
      finish()
      flight.cancel()
    }
  }
  ui('album').onclick=()=>show(selected)
  ui('left').onclick=()=>turn(-1)
  ui('right').onclick=()=>turn(1)
  ui('close').onclick=close
  viewer.onclick=e=>{if(e.target===viewer) close()}
  viewer.oncancel=e=>{e.preventDefault();close()}
  viewer.onkeydown=e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    if(e.code==='ArrowLeft') ui('left').click()
    if(e.code==='ArrowRight') ui('right').click()
    if(e.key==='+' || e.key==='=' || e.key==='-' || e.key==='0') {
      if(e.key==='-' || e.key==='0') reset()
      else if(!ui('zoom').classList.contains('active')) ui('zoom').click()
    }
  }
  return show
}
