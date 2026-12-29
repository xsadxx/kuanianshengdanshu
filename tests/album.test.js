import { test } from 'node:test'
import assert from 'node:assert/strict'
import { photoTransform,zoomAt } from '../web/album.js'

test('each photo flies to its own projection instead of the cursor or centre of the dialog', () => {
  const frame={left:250,top:150,width:500,height:440}
  const first={x:.25,top:.75,radius:.0625,roll:.15}
  const second={x:.8,top:.125,radius:.03125,roll:-.12}
  assert.equal(photoTransform(first,frame,1000,800),'translate(-250px,230px) rotate(-0.15rad) scale(0.2)')
  assert.equal(photoTransform(second,frame,1000,800),'translate(300px,-270px) rotate(0.12rad) scale(0.1)')
})

test('zoom preserves the image point under the fingers when pinching or dragging', () => {
  const spot={x:.18,y:-.1}
  const zoomed=zoomAt({scale:1,x:0,y:0},2,spot,spot)
  assert.deepEqual(zoomed,{scale:2,x:-.18,y:.1})
  const moved=zoomAt(zoomed,2,spot,{x:.24,y:.15})
  assert.ok(Math.abs(moved.x+spot.x*moved.scale-.24)<.00001)
  assert.ok(Math.abs(moved.y+spot.y*moved.scale-.15)<.00001)
})

test('zoom and pan cannot reveal empty space or exceed the photo inspection limit', () => {
  const view=zoomAt({scale:1,x:0,y:0},9,{x:0,y:0},{x:2,y:-2})
  assert.deepEqual(view,{scale:2.5,x:.75,y:-.75})
  const reset=zoomAt(view,.25,{x:.1,y:-.12},{x:.1,y:-.12})
  assert.equal(reset.scale,1)
  assert.ok(reset.x===0 && reset.y===0)
})
