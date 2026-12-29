import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, Vector4 } from 'three'
import { flight, landing, finale } from '../web/flight.js'
import { comet, ripples } from '../web/comet.js'
import { dress } from '../web/ornaments.js'

function lights() {
  return {time:{value:0},angle:{value:0},turn:{value:0},shape:{value:new Vector4(1,0,0,0)},warmth:{value:0}}
}

test('rotating the tree cannot separate the moving star from the trail', () => {
  const world=new Group(), u=lights()
  const fly=comet(world,u)
  const [wire,star]=world.children
  for(const angle of [-.77,0,1.95]) {
    u.angle.value=angle
    u.time.value=3.8
    const f=flight(3.8)
    fly(f)
    world.updateMatrixWorld()
    assert.ok(wire.visible)
    const tip=f.star.clone().applyMatrix4(wire.matrixWorld)
    assert.ok(star.position.distanceTo(tip)<.00001)
  }
  u.shape.value.set(0,1,0,0)
  fly(flight(finale))
  assert.ok(!wire.visible && !star.visible)
})

test('ornaments stay hidden during the blue passage and the cloud', () => {
  const world=new Group(),u=lights()
  const dressTree=dress(world,u)
  u.time.value=landing
  dressTree()
  assert.ok(world.children.every(x=>!x.visible))
  u.time.value=finale
  u.warmth.value=flight(finale).warmth
  dressTree()
  const m=new Matrix4()
  for(const batch of world.children) {
    assert.ok(batch.visible)
    for(let i=0;i<batch.count;i++) {
      batch.getMatrixAt(i,m)
      assert.ok(m.determinant()>0)
      assert.ok(m.elements[13]>.4 && m.elements[13]<6)
    }
  }
  u.shape.value.set(0,1,0,0)
  dressTree()
  assert.ok(world.children.every(x=>!x.visible))
})

test('replays keep the same lake rings', () => {
  const a=ripples(lights()),b=ripples(lights())
  assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array)
})
