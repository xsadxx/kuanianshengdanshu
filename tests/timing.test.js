import { test } from 'node:test'
import assert from 'node:assert/strict'
import { report } from '../checks/timing.js'

test('frame rate counts complete intervals and keeps stalls in the denominator',()=>{
  const times=[...Array(19).fill(10),110]
  const data=report(times)
  assert.equal(data.frames,20)
  assert.equal(data.fps,20000/300)
  assert.equal(data.p95,10)
  assert.equal(data.worst,110)
  assert.equal(data.stalls,1)
  assert.equal(report([0,20,50]).stalls,0)
})

test('an incomplete or invalid frame sample cannot pass as a smooth scene',()=>{
  for (const times of [[],[0,0],[-1,10],[NaN],[Infinity]]) assert.throws(()=>report(times))
})
