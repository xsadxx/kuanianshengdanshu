import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group,Texture,PerspectiveCamera,Vector4,MathUtils } from 'three'
import { framing } from '../web/flight.js'
import { photoOrbs } from '../web/orbs.js'

test('all 12 memories can be selected separately and stay in bounds in the open sky', () => {
  const world=new Group()
  const u={time:{value:11},warmth:{value:1},turn:{value:0},angle:{value:0},
    shape:{value:new Vector4(0,1,0,0)},span:{value:1}}
  const orbs=photoOrbs(world,new Texture(),u)
  assert.equal(new Set(orbs.balls.map(b=>b.tile)).size,12)
  for(const [w,h] of [[320,740],[412,915],[768,1024],[938,781],[1440,900],[2560,1080]]) {
    const f=framing(w/h,1)
    world.scale.set(f.widthScale,f.heightScale,f.widthScale)
    const cam=new PerspectiveCamera(MathUtils.radToDeg(2*Math.atan(f.height/48.22)),w/h,.1,100)
    cam.position.set(0,f.focus+2.31,24)
    cam.lookAt(0,f.focus,0)
    cam.updateMatrixWorld()
    u.span.value=w/h*f.height/f.widthScale
    for (let t=11;t<25;t++) {
      u.time.value=t
      orbs.arrange(cam,f)
      for (const ball of orbs.balls) {
        const {x,top,radius,tile}=ball
        assert.ok(x>radius*h/w && x<1-radius*h/w)
        assert.ok(top>radius && top+radius<.84)
        assert.equal(orbs.hit(x*w,top*h,w,h),tile)
        for (const other of orbs.balls) {
          if(other===ball) continue
          assert.ok(Math.hypot((x-other.x)*w,(top-other.top)*h)>(radius+other.radius)*h,
            `${w}x${h} overlaps tiles ${tile} and ${other.tile}`)
        }
      }
    }
  }
})
