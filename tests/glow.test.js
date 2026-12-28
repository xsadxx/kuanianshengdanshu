import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3, Group } from 'three'
import { lightTree } from '../web/glow.js'

test('the star clears the highest branches and the wire stays above the ground', () => {
  const group = new Group()
  const star = lightTree(group, [new Vector3(0,1,0)], { value: 0 })
  const bounds = new Box3().setFromObject(star)
  assert.ok(bounds.min.y > 6.2 && bounds.max.y < 7.1)
  assert.ok(new Box3().setFromObject(group).min.y > 0)
})
