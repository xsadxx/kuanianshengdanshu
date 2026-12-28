import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Texture } from 'three'
import { memories } from '../web/memories.js'
import { decorations } from '../web/ornaments.js'

test('each print shows one distinct tile with no sampling across tile edges', () => {
  const scene = new Scene()
  const update = memories(scene,new Texture())
  update(0,0,16)
  assert.equal(scene.children.length,12)
  assert.ok(scene.children.every(c=>!c.visible))
  update(1,0,16)
  const tiles = new Set()
  for (const c of scene.children) {
    const uv = c.children[1].geometry.attributes.uv
    const id = i => Math.floor(uv.getX(i)*4) + Math.floor(uv.getY(i)*3)*4
    for (let i=1; i<uv.count; i++) assert.equal(id(i),id(0))
    tiles.add(id(0))
  }
  assert.equal(tiles.size,12)
})

test('prints stay in frame and clear the tree star on desktop and mobile', () => {
  const scene = new Scene()
  const update = memories(scene,new Texture())
  for (const span of [6.4,12,16,17.78]) {
    for (let t=0; t<20; t++) {
      update(1,t,span)
      for (const item of scene.children) {
        const b = new Box3().setFromObject(item)
        assert.ok(Math.max(-b.min.x,b.max.x)/(1-b.max.z/23.5) < span/2)
        assert.ok((b.max.y-2.97)/(1-b.max.z/23.5) < 3.1)
      }
    }
  }
})

test('ornament matrices are finite and gift boxes rest on the ice', () => {
  const scene = new Scene()
  const update = decorations(scene)
  update(0,0,16,0)
  for (const item of scene.children.filter(o=>!o.isInstancedMesh)) {
    assert.ok(Math.abs(new Box3().setFromObject(item).min.y)<.001)
  }
  for (const progress of [0,.5,1]) {
    update(progress,2,16,1)
    for (const o of scene.children.filter(o=>o.isInstancedMesh)) {
      assert.ok(o.instanceMatrix.array.every(Number.isFinite))
    }
  }
})
