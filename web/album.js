const labels=['雪中松树','红丝带','雪地小狗','圣诞小镇','林间木屋','雪夜漫步',
  '热可可','日照金山','林中列车','圣诞挂球','湖畔晚霞','小雪人']

export function photoTransform(ball,frame,width,height) {
  const x=ball.x*width-frame.left-frame.width/2
  const y=ball.top*height-frame.top-frame.height/2
  const scale=2*ball.radius*height/frame.width
  return `translate(${x}px,${y}px) rotate(${-ball.roll}rad) scale(${scale})`
}

export function createAlbum(photos,reduced,redraw) {
  const ui=id=>document.getElementById(id)
  const viewer=ui('viewer'), photo=ui('photo')
  const frame=viewer.querySelector('.gilt')
  let selected=0, closing=false, flight

  function thumbnail() {
    const ball=photos.balls.find(b=>b.tile===selected)
    return photoTransform(ball,frame.getBoundingClientRect(),innerWidth,innerHeight)
  }
  function show(tile) {
    if(closing) return
    const opening=!viewer.open
    const direction=tile===(selected+1)%labels.length ? 1 : -1
    photos.focus.hidden=selected=tile
    redraw()
    photo.style.backgroundPosition=(tile%4)*100/3+'% '+Math.floor(tile/4)*50+'%'
    photo.setAttribute('aria-label',labels[tile])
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
  ui('left').onclick=()=>show((selected+labels.length-1)%labels.length)
  ui('right').onclick=()=>show((selected+1)%labels.length)
  ui('close').onclick=close
  viewer.onclick=e=>{if(e.target===viewer) close()}
  viewer.oncancel=e=>{e.preventDefault();close()}
  viewer.onkeydown=e=>{
    if(e.repeat || e.altKey || e.ctrlKey || e.metaKey) return
    if(e.code==='ArrowLeft') ui('left').click()
    if(e.code==='ArrowRight') ui('right').click()
  }
  return show
}
