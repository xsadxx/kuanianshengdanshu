const limit=x=>Math.min(1,Math.max(0,x))
const span=(a,b,aspect)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y)
const palm=(p,aspect)=>Math.max(span(p[0],p[9],aspect),span(p[5],p[17],aspect))

// A heart needs two distinct wrists and both pairs of fingertips meeting.
// Hands may swap order between frames. Use image space for the shared outline.
function heart(a,b,aspect) {
  const size=(palm(a,aspect)+palm(b,aspect))/2
  const [left,right]=a[0].x<b[0].x ? [a,b] : [b,a]
  return size>.045 && (right[0].x-left[0].x)*aspect>1.45*size &&
    span(a[4],b[4],aspect)<.62*size && span(a[8],b[8],aspect)<.62*size &&
    [left,right].every(p=>p[4].y-p[8].y>.24*size &&
      p[8].x>left[0].x && p[8].x<right[0].x)
}

export function pose({landmarks,worldLandmarks},aspect,pinched=false) {
  if(!landmarks.length) return {kind:'lost'}
  if(landmarks.length===2) return {kind:heart(...landmarks,aspect) ? 'heart' : 'pair'}
  const p=landmarks[0], world=worldLandmarks[0]
  const size=palm(p,aspect)
  if(size<.06) return {kind:'small'}
  const gap=(i,j)=>span(p[i],p[j],aspect)/size
  const reach=i=>Math.hypot(world[i].x-world[0].x,world[i].y-world[0].y,world[i].z-world[0].z)
  // Joint depth distinguishes a bent finger from one pointing at the camera.
  const fingers=[8,12,16,20].map(i=>reach(i)/reach(i-2))
  const x=1-(p[0].x+p[5].x+p[9].x+p[17].x)/4
  if(fingers.every(n=>n<1.04) && gap(4,9)<.85 && gap(4,17)<1.26) return {kind:'fist',x}
  const tip={x:limit(.5+(.5-p[8].x)*1.45),y:limit(.5+(p[8].y-.44)*1.5)}
  if(gap(4,8)<(pinched ? .43 : .3) && gap(8,5)>.38) return {kind:'pinch',tip}
  if(fingers.every(n=>n>1.12) && gap(4,17)>.78 && gap(4,8)>.59 && gap(5,17)>.38)
    return {kind:'palm',x}
  if(fingers[0]>1.14 && fingers[1]>1.14 && fingers[2]<1.08 && fingers[3]<1.08 &&
    gap(8,0)>1.18 && gap(12,0)>1.18 && gap(8,12)>.34 && gap(8,12)>gap(6,10)+.04)
    return {kind:'victory'}
  if(fingers[0]>1.14 && fingers.slice(1).every(n=>n<1.08) && gap(8,0)>1.18)
    return {kind:'point',tip}
  return {kind:'rest'}
}

const commands=new Set(['fist','palm','pinch','victory','heart'])

// Require a steady pose, not a particular frame rate. Ignore a brief tracking
// dropout, but never interpret a newly acquired hand as a large swipe.
export function gestures() {
  let candidate,since,frames,active,lastSeen=-Infinity,lastTime=-Infinity
  let anchor,filtered,tip,pointTime=-Infinity,nextSwipe=0
  const motion=[]
  return (data,aspect)=>{
    const {time}=data
    const gap=time-lastTime
    if(gap>250) {
      active=candidate=undefined
      pointTime=-Infinity
    }
    lastTime=time
    const hand=pose(data,aspect,candidate==='pinch')
    const {kind}=hand
    const result={kind,dx:0,swipe:0}
    if(kind!==candidate) {
      candidate=kind
      since=time
      frames=0
      anchor=filtered=hand.x
      motion.length=0
      if(kind==='palm') motion.push({time,x:hand.x})
      if(kind==='pinch' && time-pointTime>360) tip=hand.tip
    }
    frames++
    if(kind===active) lastSeen=time
    else if(time-lastSeen>210) active=undefined
    if(kind==='point') {
      const blend=1-Math.exp(-gap/52)
      tip=time-pointTime>140 ? hand.tip : {
        x:tip.x+(hand.tip.x-tip.x)*blend,
        y:tip.y+(hand.tip.y-tip.y)*blend
      }
      pointTime=time
    }
    if(kind==='pinch' || time-pointTime<230) result.tip=tip
    // Three observations over at least 95 ms leave room for inference and jitter.
    if(!commands.has(kind) || time-since<95 || frames<3) return result
    if(active!==kind) {
      active=result.action=kind
      lastSeen=time
    }
    if(kind!=='palm' && kind!=='fist') return result
    filtered+=(hand.x-filtered)*(1-Math.exp(-gap/60))
    if(Math.abs(filtered-anchor)>.18) {
      anchor=filtered
      motion.length=0
    }
    if(Math.abs(filtered-anchor)>.007) {
      result.dx=filtered-anchor
      anchor=filtered
    }
    // Slide the window with the hand so an idle palm cannot split a swipe.
    if(kind==='palm' && time>=nextSwipe) {
      while(motion.length && time-motion[0].time>500) motion.shift()
      motion.push({time,x:filtered})
      const start=motion.find(p=>Math.abs(p.x-filtered)>.15)
      if(start) {
        result.swipe=Math.sign(start.x-filtered)
        nextSwipe=time+550
        motion.length=0
      }
    }
    return result
  }
}
