import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gestures,pose } from '../web/gestures.js'

function hand(kind,x=.5,aspect=1,scale=.2) {
  const points=Array.from({length:21},()=>[0,0])
  points[4]=kind==='fist' ? [-.34,-.89] : [-.95,-.77]
  for(const [n,tip] of [8,12,16,20].entries()) {
    const side=(n-1.5)*.31
    const open=kind==='palm' || kind==='pinch' || (kind==='point' && n===0) || (kind==='victory' && n<2)
    points[tip-3]=[side,-1]
    points[tip-2]=[side,-1.32]
    points[tip-1]=[side,open ? -1.58 : -1.21]
    points[tip]=[side,open ? -1.85 : -.82]
  }
  if(kind==='pinch') {
    points[4]=[-.68,-1.42]
    points[8]=[-.76,-1.48]
  }
  if(kind==='victory') {
    points[8]=[-.58,-1.85]
    points[12]=[-.04,-1.93]
  }
  const world=points.map(([x,y])=>({x,y,z:0}))
  const image=world.map(p=>({x:x+p.x*scale/aspect,y:.66+p.y*scale}))
  return {landmarks:[image],worldLandmarks:[world]}
}
const empty={landmarks:[],worldLandmarks:[]}

function checkHold(data,kind) {
  for(const fps of [15,20,25,30]) {
    const read=gestures()
    const actions=[]
    for(let i=0;i<fps;i++) {
      const time=i*1000/fps
      const {action}=read({...data,time},1)
      if(action) actions.push({action,time})
    }
    assert.equal(actions.length,1,kind+' at '+fps+' fps')
    assert.equal(actions[0].action,kind)
    assert.ok(actions[0].time>=95 && actions[0].time<=Math.max(120,2000/fps))
  }
}

test('stable commands fire once across frame rates and transient poses do not fire',()=>{
  for(const kind of ['fist','palm','pinch','victory']) {
    const data=hand(kind)
    checkHold(data,kind)
    const read=gestures()
    for(const time of [0,30,60,90]) assert.equal(read({...data,time},1).action,undefined)
    read({...empty,time:95},1)
    for(const time of [100,205]) assert.equal(read({...data,time},1).action,undefined)
    assert.equal(read({...data,time:245},1).action,kind)
  }
})

test('finger extension and pinch use hand scale, not camera pixels or handedness',()=>{
  for(const kind of ['palm','pinch','fist','point','victory']) {
    for(const aspect of [16/9,1,9/16]) for(const size of [.08,.19]) {
      const h=hand(kind,.5,aspect,size)
      assert.equal(pose(h,aspect).kind,kind)
      for(const p of h.landmarks[0]) p.x=1-p.x
      assert.equal(pose(h,aspect).kind,kind)
    }
  }
  assert.equal(pose(hand('palm',.5,1,.03),1).kind,'small')
  assert.equal(pose(empty,1).kind,'lost')
})

test('the wreath requires a spread V and releases back to a fist without a photo action',()=>{
  const together=hand('victory')
  together.landmarks[0][12].x=together.landmarks[0][8].x+.016
  assert.equal(pose(together,1).kind,'rest')
  const read=gestures()
  const actions=[]
  for(const [i,kind] of ['victory','victory','victory','victory','fist','fist','fist'].entries()) {
    const frame=read({...hand(kind),time:50*i},1)
    assert.equal(frame.tip,undefined)
    if(frame.action) actions.push(frame.action)
  }
  assert.deepEqual(actions,['victory','fist'])
})

test('a heart needs both index tips above both thumbs and separate wrists',()=>{
  const left=hand('palm',.27).landmarks[0],right=hand('palm',.73).landmarks[0]
  const pair={landmarks:[left,right]}
  assert.equal(pose(pair,1).kind,'pair')
  left[8]={x:.49,y:.35}
  right[8]={x:.51,y:.37}
  assert.equal(pose(pair,1).kind,'pair')
  left[4]={x:.49,y:.55}
  right[4]={x:.52,y:.55}
  assert.equal(pose(pair,1).kind,'heart')
  pair.landmarks.reverse()
  assert.equal(pose(pair,1).kind,'heart')
  checkHold(pair,'heart')
  const read=gestures()
  const actions=[0,80,150,220,280].map(time=>read({...pair,time},1).action)
  assert.deepEqual(actions.filter(Boolean),['heart'])
  right[0]=left[0]
  assert.equal(pose(pair,1).kind,'pair')
})

test('a single bad frame and brief tracking loss cannot fire or repeat a pinch',()=>{
  const read=gestures()
  const act=(time,kind)=>read({...(kind ? hand(kind) : empty),time},1).action
  assert.equal(act(0,'pinch'),undefined)
  for(const t of [35,80,120]) assert.equal(act(t,'fist'),undefined)
  assert.equal(act(190,'fist'),'fist')
  assert.equal(act(235,'pinch'),undefined)
  assert.equal(act(280,'pinch'),undefined)
  assert.equal(act(335,'pinch'),'pinch')
  act(380)
  for(const t of [421,470,532,600,700]) assert.equal(act(t,'pinch'),undefined)
  act(950)
  act(1050,'pinch')
  act(1100,'pinch')
  assert.equal(act(1160,'pinch'),'pinch')
})

test('pinch keeps the lit photo when the index bends, then releases it',()=>{
  const read=gestures()
  const aim=read({...hand('point',.75),time:0},1).tip
  assert.ok(aim.x<.5)
  const pinch=read({...hand('pinch',.6),time:60},1)
  assert.deepEqual(pinch.tip,aim)
  assert.equal(read({...empty,time:380},1).tip,undefined)
})

test('mirrored lateral movement turns smoothly, swipes once and ignores reacquisition',()=>{
  const read=gestures()
  const palm=(time,x)=>read({...hand('palm',x),time},1)
  const held=[0,50,100,150,200,250].map(t=>palm(t,.65))
  assert.deepEqual(held.filter(p=>p.action).map(p=>p.action),['palm'])
  assert.ok(held.every(p=>p.dx===0))
  assert.equal(palm(300,.646).dx,0)
  const motion=Array.from({length:10},(_,i)=>palm(340+i*40,.61-.034*i))
  assert.ok(motion.every(p=>p.dx>=0))
  assert.deepEqual(motion.map(p=>p.swipe).filter(Boolean),[-1])
  assert.equal(palm(1100,.8).dx,0)
  assert.equal(palm(1150,.78).swipe,0)
})

test('a swipe can start after holding an open palm still for any duration',()=>{
  for(const delay of [450,800,960,1500,3210]) {
    const read=gestures()
    const frame=(time,x)=>read({...hand('palm',x),time},1).swipe
    for(let t=0;t<delay;t+=40) assert.equal(frame(t,.4),0)
    const swipe=Array.from({length:16},(_,i)=>frame(delay+i*40,.4+Math.min(.20,i*.029)))
    assert.deepEqual(swipe.filter(Boolean),[1],'delay '+delay)
  }
})
