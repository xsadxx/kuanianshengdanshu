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
