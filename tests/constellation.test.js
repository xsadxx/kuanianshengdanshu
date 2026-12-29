import { test } from 'node:test'
import assert from 'node:assert/strict'
import { constellation } from '../web/constellation.js'
import { spiral } from '../web/flight.js'
import { Vector3 } from 'three'

test('all four forms use the same finite stars and the pine leaves room for its crown', () => {
  const g=constellation()
  const {position,seed}=g.attributes
  assert.ok(position.count>48000)
  for (const a of Object.values(g.attributes)) {
    assert.equal(a.count,position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  g.computeBoundingBox()
  assert.ok(g.boundingBox.min.y>0)
  assert.ok(g.boundingBox.max.y<6.55)
  const point = new Vector3()
  let beads=0
  for(let i=0;i<position.count;i++) {
    if(seed.getZ(i)<3) continue
    beads++
    point.fromBufferAttribute(position,i)
    assert.ok(point.distanceTo(spiral(seed.getW(i)))<.12)
  }
  assert.equal(beads,2300)
  assert.deepEqual(seed.array,constellation().attributes.seed.array)
})

test('the heart has an even field of stars between its centre and the upper notch', () => {
  const {love}=constellation().attributes
  for (const y of [3.36,4.1]) {
    let centre=0, sides=0
    for(let i=0;i<love.count;i++) {
      if(Math.abs(love.getY(i)-y)>.22) continue
      const x=Math.abs(love.getX(i))
      if(x<.22) centre++
      else if(x<.66) sides++
    }
    const density=centre/(sides/2)
    assert.ok(density>.6 && density<1.6, `density ratio at ${y} is ${density}`)
  }
})
