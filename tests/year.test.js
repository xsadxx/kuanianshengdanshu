import { test } from 'node:test'
import assert from 'node:assert/strict'
import { duration, midnight, yearFrame, monthPose } from '../web/year.js'

test('a complete year lights each photo exactly once, then counts down to 2027',()=>{
  const order=[]
  for(let i=0;i<=duration*60;i++) {
    const frame=yearFrame(i/60,16/9)
    if(frame.month>=0 && frame.month!==order.at(-1)) order.push(frame.month)
    const cards=Array.from({length:12},(_,tile)=>monthPose(frame,tile))
    assert.ok(cards.filter(card=>card.lift>0).length<=1)
    if(frame.month>=0 && frame.step%1>.3 && frame.step%1<.7) {
      const hero=cards[frame.month]
      assert.equal(hero.lift,1)
      assert.ok(Math.abs(hero.x-.5)+Math.abs(hero.y-frame.y)<1e-6)
    }
  }
  assert.deepEqual(order,Array.from({length:12},(_,i)=>i))
  const marks=[-3.01,-3,-2,-1,-.01,0,.5].map(d=>yearFrame(midnight+d,1).digit)
  assert.deepEqual(marks,['2026','3','2','1','1','2027','2027'])
  assert.equal(yearFrame(midnight,1).angle,2*Math.PI)
})

test('all twelve clock positions are separate, visible, and in album order',()=>{
  for(const aspect of [320/740,390/844,938/781,16/9,844/390]) {
    const frame=yearFrame(20,aspect)
    const cards=Array.from({length:12},(_,i)=>monthPose(frame,i))
    assert.ok(Math.abs(cards[11].x-.5)<1e-6 && cards[11].y<frame.y)
    assert.ok(cards[0].x>.5 && cards[0].y<frame.y)
    for(const [i,card] of cards.entries()) {
      const {x,y,size}=card
      assert.ok(Math.min(x*aspect,(1-x)*aspect,y,1-y)>size/2)
      for(const other of cards.slice(0,i)) assert.ok(Math.hypot(aspect*(x-other.x),y-other.y)>size)
    }
  }
})

test('the finale leaves the original stage untouched at its bounds and has a still greeting',()=>{
  for(const t of [0,duration]) assert.equal(yearFrame(t,1).mix,0)
  const still=yearFrame(0,1,true)
  assert.deepEqual(still,yearFrame(duration,1,true))
  assert.equal(still.digit,'2027')
  assert.equal(still.bloom,0)
  assert.equal(still.reveal,1)
  assert.equal(still.mix,1)
})
