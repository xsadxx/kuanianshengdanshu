import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flight, framing, spiral, launch, landing, crown, finale } from '../web/flight.js'

test('the falling star joins the ribbon without a jump and finishes at its tip', () => {
  assert.ok(flight(0).star.y > 1.5)
  assert.ok(flight(launch-.0001).star.distanceTo(spiral(0)) < .00001)
  const end = flight(landing)
  assert.equal(end.star.y,crown)
  assert.ok(Math.hypot(end.star.x,end.star.z)<1e-8)
  assert.equal(end.warmth,0)
  assert.equal(flight(finale).warmth,1)
  assert.equal(flight(finale).lettering,1)
  for (let t=launch; t<landing; t+=.01) {
    const f=flight(t)
    assert.ok(f.star.equals(spiral(f.u)))
    assert.ok(f.star.y < flight(t+.01).star.y)
    assert.ok(f.lettering===0 && f.warmth===0)
  }
})

test('the whole rising star clears both sides and the crown clears the top', () => {
  for (const ratio of [.39,.462,.75,1.2,16/9,21/9]) {
    for (let i=0; i<=800; i++) {
      const {star,size,rise} = flight(i/100)
      const {height,widthScale,heightScale,focus} = framing(ratio,rise)
      const safe = 1 - star.z*widthScale/24
      assert.ok((Math.abs(star.x)+.33*size)*widthScale < ratio*height*safe/2)
      assert.ok(((star.y+.33*size)*heightScale-focus) < height*safe*.47)
    }
  }
})
