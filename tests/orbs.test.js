import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group,Texture,PerspectiveCamera,Vector4,MathUtils } from 'three'
import { framing, tau } from '../web/flight.js'
import { photoOrbs } from '../web/orbs.js'
import { yearFrame, monthPose } from '../web/year.js'

function view(w,h,space=1) {
  const world=new Group()
  const u={time:{value:11},warmth:{value:1},turn:{value:0},angle:{value:0},
    shape:{value:new Vector4(0,1,0,0)}}
  const orbs=photoOrbs(world,new Texture(),u)
  const f=framing(w/h,1,space)
  world.scale.set(f.widthScale,f.heightScale,f.widthScale)
  const cam=new PerspectiveCamera(MathUtils.radToDeg(2*Math.atan(f.height/48.22)),w/h,.1,100)
  cam.position.set(0,f.focus+2.31,24)
  cam.lookAt(0,f.focus,0)
  cam.updateMatrixWorld()
  const draw=(time,year)=>orbs.arrange(cam,f,time,year)
  return {...orbs,u,draw}
}

test('each shape can fly into the clock and recover every original photo on exit',()=>{
  for(const [w,h] of [[390,844],[938,781],[1920,1080]]) {
    const {u,balls,draw}=view(w,h)
    const layout=()=>balls.map(b=>[b.tile,b.x,b.top,b.radius,b.roll,b.mesh.material.uniforms.light.value])
    for(let shape=0;shape<4;shape++) {
      u.shape.value.set(0,0,0,0).setComponent(shape,1)
      draw(12)
      const original=layout()
      for(const t of [2.2,8,14,18.2,20,26]) {
        const frame=yearFrame(t,w/h)
        draw(12,frame)
        for(const b of balls) {
          const target=monthPose(frame,b.tile)
          assert.ok(Math.hypot(b.x-target.x,b.top-target.y)<1e-6)
          assert.ok(b.radius>0)
        }
      }
      draw(12)
      assert.deepEqual(layout(),original)
    }
  }
})

test('personal prints show the full photo and release the extra texture on return',async t=>{
  const draws=[]
  const context={drawImage(...args){draws.push(args.slice(1))}}
  globalThis.document={createElement:()=>({getContext:()=>context})}
  globalThis.Image=class { async decode(){} }
  t.after(()=>{delete globalThis.document;delete globalThis.Image})
  const {prepare,release,draw,balls}=view(390,844)
  const album=Array(12).fill(null)
  album[0]={width:900,height:1600,src:'portrait'}
  album[1]={width:1600,height:900,src:'landscape'}
  const print=tile=>balls.find(b=>b.tile===tile).mesh.material.uniforms
  const original=print(0).atlas.value
  await prepare(album)
  assert.deepEqual(draws.slice(1).map(c=>c.slice(0,4)),[[0,0,900,1600],[0,0,1600,900]])
  for(const tile of [0,1]) {
    draw(12,yearFrame(2.22+1.45*tile,390/844))
    const ink=print(tile),scale=ink.paperScale.value
    assert.equal(ink.whole.value,1)
    assert.ok(Math.abs(scale.x/scale.y*1.81/1.61-album[tile].width/album[tile].height)<1e-6)
    assert.equal(print(1-tile).whole.value,0)
  }
  let disposed=false
  print(0).sheet.value.addEventListener('dispose',()=>{disposed=true})
  release()
  draw(12)
  assert.equal(disposed,true)
  for(const b of balls) {
    const ink=print(b.tile)
    assert.equal(ink.whole.value,0)
    assert.equal(ink.sheet.value,original)
    assert.deepEqual(ink.paperScale.value.toArray(),[1,1])
  }
})

test('turning the cloud moves every photo in depth and a full turn restores its position', () => {
  const {u,balls,draw}=view(1440,900)
  draw()
  const initial=balls.map(b=>b.mesh.position.clone())
  u.turn.value=tau/2
  draw()
  balls.forEach((b,i)=>{
    assert.ok(initial[i].distanceTo(b.mesh.position)>2)
    assert.ok(Math.abs(initial[i].z-b.mesh.position.z)>.1)
  })
  u.turn.value=tau
  draw()
  balls.forEach((b,i)=>assert.ok(initial[i].distanceTo(b.mesh.position)<.00001))
})

test('a fingertip snaps to the nearest visible photo without changing mouse hit areas',()=>{
  const {balls,hit,draw,focus}=view(1600,900)
  draw()
  const nearest=()=>balls.filter(b=>b.mesh.visible)
    .sort((a,b)=>Math.hypot(a.x*1600,a.top*900)-Math.hypot(b.x*1600,b.top*900))[0].tile
  assert.equal(hit(0,0,1600,900),-1)
  assert.equal(hit(0,0,1600,900,true),nearest())
  focus.hidden=nearest()
  draw()
  assert.equal(hit(0,0,1600,900,true),nearest())
  assert.notEqual(nearest(),focus.hidden)
})

test('all 12 memories stay inside the frame without overlap as the album rotates', () => {
  for(const [w,h] of [[320,740],[412,915],[768,1024],[938,781],[1440,900],[2560,1080],[844,390]]) {
    const {u,balls,hit,draw}=view(w,h)
    assert.equal(new Set(balls.map(b=>b.tile)).size,12)
    for(let k=0;k<360;k++){
      u.time.value=11+k*.34
      u.turn.value=k*tau/72
      draw()
      for (const b of balls) {
        const {x,top,radius,tile,roll}=b
        const edge=radius*(Math.abs(Math.cos(roll))+Math.abs(Math.sin(roll)))
        assert.ok(x>edge*h/w && x<1-edge*h/w)
        assert.ok(top>edge && top+radius<.84)
        assert.equal(hit(x*w,top*h,w,h),tile)
        for (const o of balls) {
          if(o.tile<=tile) continue
          const gap=Math.max(Math.abs(x-o.x)*w/h,Math.abs(top-o.top))
          const other=o.radius*(Math.abs(Math.cos(o.roll))+Math.abs(Math.sin(o.roll)))
          assert.ok(gap>edge+other,`${w}x${h} overlaps tiles ${tile} and ${o.tile}`)
        }
      }
    }
  }
})

test('all twelve cloud prints fit beside the editor throughout its slide',()=>{
  for(const [w,h] of [[780,1024],[844,390],[938,781],[1280,720],[2560,1440]]) {
    for(let step=1;step<=8;step++) {
      const space=1-(398+Math.max(16,w*.02))*step/8/w
      const {balls,u,draw}=view(w,h,space)
      for(let i=0;i<48;i++) {
        u.turn.value=i*tau/48
        draw(11+i*.5)
        for(const b of balls) {
          const edge=b.radius*h/w*(Math.abs(Math.cos(b.roll))+Math.abs(Math.sin(b.roll)))
          assert.ok(Math.abs(b.x-.5)+edge < space/2,`tile ${b.tile} leaves the ${w}x${h} preview`)
        }
      }
    }
  }
})

test('scatter follows a curved path and retraces it exactly when gathering', () => {
  const {u,balls,draw}=view(1280,720)
  function at(amount) {
    u.shape.value.set(1-amount,amount,0,0)
    draw()
    return balls.map(b=>b.mesh.position.clone())
  }
  const start=at(0), end=at(1), mid=at(.5)
  at(.84)
  at(.5).forEach((p,i)=>{
    assert.ok(p.distanceTo(mid[i])<.00001)
    assert.ok(p.distanceTo(start[i].lerp(end[i],.5))>.18)
  })
})

test('a held print stays put while snow continues and its empty slot remains measurable', () => {
  const {u,balls,hit,focus,draw}=view(1280,720)
  draw(11)
  const b=balls[1]
  const first=b.mesh.position.clone(), r=b.radius
  u.time.value=44
  focus.highlight=b.tile
  focus.emphasis=1
  draw(11)
  assert.ok(first.distanceTo(b.mesh.position)<.00001)
  assert.ok(b.radius>r)
  const x=b.x*1280,y=b.top*720
  assert.equal(hit(x,y,1280,720),b.tile)
  focus.hidden=b.tile
  draw(11)
  assert.equal(hit(x,y,1280,720),-1)
  assert.equal(b.x*1280,x)
  assert.equal(b.top*720,y)
  focus.hidden=-1
  draw(11)
  assert.equal(hit(x,y,1280,720),b.tile)
})

test('the edges of a rotated print can be picked without hitting the glow', () => {
  const {balls,hit,draw}=view(1280,720)
  draw()
  for(const b of balls) {
    const c=Math.cos(b.roll),s=Math.sin(b.roll),r=b.radius*720
    const pick=(x,y)=>hit(b.x*1280+(x*c+y*s)*r,b.top*720+(y*c-x*s)*r,1280,720)
    assert.equal(pick(.94,-.94),b.tile)
    assert.notEqual(pick(.67,1.05),b.tile)
  }
})

test('the full moving print stays on screen even halfway out of a rotated wreath or heart', () => {
  for(const [w,h] of [[320,740],[412,915],[768,1024],[938,781],[1440,900],[2560,1080]]) {
    const {u,balls,draw}=view(w,h)
    for(const origin of [0,2,3]) {
      for(let k=0;k<90;k++) {
        u.turn.value=k*.17345
        u.time.value=11+k*.71
        u.angle.value=u.turn.value+.113*(u.time.value-6.46)
        for(let frame=1;frame<20;frame++) {
          const t=frame/20
          u.shape.value.set(0,t,0,0).setComponent(origin,1-t)
          draw()
          for(const b of balls) {
            const edge=b.radius*(Math.abs(Math.sin(b.roll))+Math.abs(Math.cos(b.roll)))
            assert.ok(b.x>=edge*h/w && b.x<=1-edge*h/w && b.top>=edge && b.top+edge<=1,
              `${w}x${h} lost photo ${b.tile} at ${t} from form ${origin}`)
          }
        }
      }
    }
  }
})
