import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { ribbons } from '../web/ribbon.js'

test('red and gold strips have matching surfaces in both compositions', () => {
  const scene = new Group()
  const animate = ribbons(scene)
  for (const t of [0,.5,1]) {
    animate(t, 2, 16, 1.2)
    for (const strip of scene.children.slice(0,2)) {
      assert.equal(strip.morphTargetInfluences[0], t)
      const g = strip.geometry
      for (const key of ['position','normal']) {
        const target = g.morphAttributes[key][0]
        assert.equal(g.attributes[key].count, target.count)
        assert.ok(target.array.every(Number.isFinite))
      }
    }
  }
})
