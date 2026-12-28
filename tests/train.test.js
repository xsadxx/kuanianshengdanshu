import test from 'node:test'
import assert from 'node:assert/strict'
import { Group,Vector3 } from 'three'
import { mailTrain } from '../web/railway.js'
import { radius,centerY,sill } from '../web/globe.js'

test('mail train carriages stay on the track inside the sphere throughout a circuit',()=>{
  const group = new Group()
  const clock = {value:0}
  const run = mailTrain(group,clock)
  const train = group.children[1]
  assert.equal(train.children.length,5)
  const p = new Vector3()
  for (let t=0;t<=34;t+=.5) {
    clock.value=t
    run()
    for (const car of train.children) {
      car.getWorldPosition(p)
      assert.ok(Math.abs(Math.hypot(p.x,p.z)-2.343)<1e-5)
      assert.ok(p.y>sill)
      assert.ok(Math.hypot(p.x,p.y-centerY,p.z)<radius)
    }
  }
})

test('all model vertices of the moving train clear the cut glass',()=>{
  const group = new Group()
  const run = mailTrain(group,{value:0})
  run()
  group.updateMatrixWorld(true)
  const v = new Vector3()
  const origin = new Vector3(0,centerY,0)
  let farthest=0
  group.children[1].traverse(item=>{
    if (!item.isMesh) return
    const vertices = item.geometry.attributes.position
    for(let i=0;i<vertices.count;i++){
      v.fromBufferAttribute(vertices,i).applyMatrix4(item.matrixWorld)
      farthest = Math.max(farthest,v.distanceTo(origin))
    }
  })
  // Rotation about the dome's vertical axis preserves the clearance.
  assert.ok(farthest<radius, 'train radius: '+farthest)
})
