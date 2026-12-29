import { test } from 'node:test'
import assert from 'node:assert/strict'
import { photoTransform } from '../web/album.js'

test('each photo flies to its own projection instead of the cursor or centre of the dialog', () => {
  const frame={left:250,top:150,width:500,height:440}
  const first={x:.25,top:.75,radius:.0625,roll:.15}
  const second={x:.8,top:.125,radius:.03125,roll:-.12}
  assert.equal(photoTransform(first,frame,1000,800),'translate(-250px,230px) rotate(-0.15rad) scale(0.2)')
  assert.equal(photoTransform(second,frame,1000,800),'translate(300px,-270px) rotate(0.12rad) scale(0.1)')
})
