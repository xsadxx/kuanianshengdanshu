import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { createPine, crownRadius } from '../web/pine.js'

test('fir tree tapers upwards, stays above ground and fits beneath the star', () => {
  const { tree, lamps } = createPine()
  const bounds = new Box3().setFromObject(tree)
  const size = bounds.getSize(new Vector3())
  assert.ok(size.x > 4 && size.x < 5.8)
  assert.ok(size.z > 4 && size.z < 5.8)
  assert.ok(bounds.min.y >= -.001 && bounds.max.y > 6.1 && bounds.max.y < 6.6)
  assert.ok(lamps.length > 100)
  assert.ok(crownRadius(.5) > crownRadius(3) && crownRadius(3) > crownRadius(6))
})

test('reloading the scene keeps each light in the same position', () => {
  const a = createPine()
  const b = createPine()
  assert.deepEqual(a.lamps, b.lamps)
})
