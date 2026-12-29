import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bindZoom,photoTransform,zoomAt } from '../web/album.js'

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

test('two pointers can pinch then pan without triggering a tap or a page turn', () => {
  const classList={toggle(){},add(){},remove(){}}
  const mount={classList,setPointerCapture(){},
    getBoundingClientRect:()=>({width:400,height:360,left:0,top:0})}
  const photo={parentElement:mount,style:{}}, zoom={classList,setAttribute(){}}
  const turns=[]
  const reset=bindZoom(photo,zoom,step=>turns.push(step))
  const at=(pointerId,clientX)=>({pointerId,clientX,clientY:180,button:0})
  mount.onpointerdown(at(1,150))
  mount.onpointerdown(at(2,250))
  mount.onpointermove(at(2,350))
  mount.onpointerup(at(2,350))
  assert.equal(photo.style.transform,'translate(12.5%,0%) scale(2)')
  mount.onpointermove(at(1,200))
  mount.onpointerup(at(1,200))
  assert.equal(photo.style.transform,'translate(25%,0%) scale(2)')
  assert.deepEqual(turns,[])
  reset()
  mount.onpointerdown(at(3,280))
  mount.onpointermove(at(3,220))
  mount.onpointerdown(at(4,300))
  mount.onpointerup(at(3,220))
  mount.onpointerup(at(4,300))
  assert.equal(photo.style.transform,'translate(0%,0%) scale(1)')
  assert.deepEqual(turns,[])
  mount.onpointerdown(at(5,230))
  mount.onpointerup(at(5,110))
  assert.deepEqual(turns,[1])
})
