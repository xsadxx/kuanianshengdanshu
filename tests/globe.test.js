import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { glassDome, centerY, radius, sill, rimRadius, snowbank } from '../web/globe.js'

test('the glass and snow floor meet at the same brass rim', () => {
  const dome = new Box3().setFromObject(glassDome(null))
  assert.ok(Math.abs(dome.min.y-sill)<.001)
  assert.ok(Math.abs(dome.max.y-centerY-radius)<.001)
  assert.ok(Math.abs(new Box3().setFromObject(snowbank()).max.x-rimRadius)<.001)
})
