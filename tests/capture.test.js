import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as tick } from 'node:timers/promises'
import { capture } from '../web/capture.js'

function camera(t) {
  const state={sent:[],received:[],errors:[],closed:0,ready:0}
  const track={stop(){state.closed++},getSettings(){return {deviceId:'phone'}}}
  const video={videoWidth:1280,videoHeight:720,readyState:4,async play(){},
    requestVideoFrameCallback(fn){state.next=fn;return 5},
    cancelVideoFrameCallback(id){assert.equal(id,5);state.next=null}}
  const stream={getVideoTracks:()=>[track]}
  const access=Promise.withResolvers()
  const saved=Object.getOwnPropertyDescriptor(navigator,'mediaDevices')
  Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
    getUserMedia(options){state.options=options;return access.promise}
  }})
  globalThis.createImageBitmap=async (_,size)=>size
  globalThis.Worker=class {
    constructor(){state.worker=this}
    postMessage(message){state.sent.push(message)}
    terminate(){state.terminated=true}
  }
  t.after(()=>{
    delete globalThis.Worker
    delete globalThis.createImageBitmap
    if(saved) Object.defineProperty(navigator,'mediaDevices',saved)
    else delete navigator.mediaDevices
  })
  const stop=capture(video,'phone',{
    connected(input){assert.equal(input,track)},
    ready(){state.ready++},
    muted(flag){state.muted=flag},
    result(data,aspect){state.received.push([data,aspect])},
    failed(error){state.errors.push(error.name)}
  })
  return {state,stop,video,track,access,stream}
}

test('cancelled permission request releases late video without starting inference',async t=>{
  const {state,access,stop,stream}=camera(t)
  assert.equal(state.options.audio,false)
  assert.deepEqual(state.options.video.deviceId,{exact:'phone'})
  stop()
  access.resolve(stream)
  await tick()
  assert.equal(state.closed,1)
  assert.equal(state.worker,undefined)
})

test('a substituted camera is stopped before preview or inference starts',async t=>{
  const {state,track,video,access,stream}=camera(t)
  track.getSettings=()=>({deviceId:'desk'})
  access.resolve(stream)
  await tick()
  assert.deepEqual(state.errors,['OverconstrainedError'])
  assert.equal(state.ready,0)
  assert.equal(state.closed,1)
  assert.equal(state.worker,undefined)
  assert.equal(video.srcObject,null)
})

test('one frame at a time, no muted input and full cleanup when the phone disconnects',async t=>{
  const {state,access,stream,track,video,stop}=camera(t)
  access.resolve(stream)
  await tick()
  state.worker.onmessage({data:{ready:true}})
  assert.equal(state.ready,0)
  assert.equal(state.sent.length,0)
  state.next()
  await tick()
  assert.equal(state.sent.length,1)
  assert.deepEqual(state.sent[0].image,{resizeWidth:720,resizeHeight:405})
  state.worker.onmessage({data:{landmarks:[]}})
  assert.equal(state.ready,1)
  assert.deepEqual(state.received,[[{landmarks:[]},16/9]])
  track.muted=true
  track.onmute()
  state.next()
  await tick()
  assert.equal(state.sent.length,1)
  assert.equal(state.muted,true)
  track.muted=false
  track.onunmute?.()
  state.next()
  await tick()
  state.worker.onmessage({data:{landmarks:[]}})
  assert.equal(state.ready,1)
  assert.equal(state.received.length,2)
  track.onended()
  stop()
  assert.equal(state.closed,1)
  assert.equal(state.next,null)
  assert.equal(video.srcObject,null)
  assert.equal(state.terminated,true)
  assert.deepEqual(state.errors,['NotFoundError'])
})

test('a phone that opens but never supplies a frame times out and can be retried',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {state,access,stream,video}=camera(t)
  access.resolve(stream)
  await tick()
  state.worker.onmessage({data:{ready:true}})
  t.mock.timers.tick(20001)
  assert.equal(state.ready,0)
  assert.deepEqual(state.errors,['TimeoutError'])
  assert.equal(state.terminated,true)
  assert.equal(state.closed,1)
  assert.equal(video.srcObject,null)
})

async function liveCamera(t) {
  t.mock.timers.enable({apis:['setTimeout']})
  const session=camera(t)
  const {state,access,stream}=session
  access.resolve(stream)
  await tick()
  const reply=data=>state.worker.onmessage({data})
  reply({ready:true})
  state.next()
  await tick()
  reply({time:1})
  return {...session,reply}
}

test('paused camera discards pending gestures and waits for a fresh processed frame',async t=>{
  const {state,track,stop,reply}=await liveCamera(t)
  state.next()
  await tick()
  track.muted=true
  track.onmute()
  track.muted=false
  track.onunmute?.()
  reply({time:2})
  assert.equal(state.muted,true)
  assert.equal(state.received.length,1)
  state.next()
  await tick()
  reply({time:3})
  assert.equal(state.muted,false)
  assert.deepEqual(state.received.map(([data])=>data.time),[1,3])
  assert.equal(state.ready,1)
  stop()
  t.mock.timers.tick(30000)
  assert.deepEqual(state.errors,[])
})

test('silent video recovers without a new camera request, then releases an extended stall',async t=>{
  const {state,video,reply}=await liveCamera(t)
  t.mock.timers.tick(3001)
  assert.equal(state.muted,true)
  assert.equal(state.closed,0)
  state.next()
  await tick()
  reply({time:4000})
  assert.equal(state.muted,false)
  t.mock.timers.tick(3000)
  assert.equal(state.muted,true)
  t.mock.timers.tick(10000)
  assert.equal(state.closed,0)
  t.mock.timers.tick(2001)
  assert.equal(state.closed,1)
  assert.deepEqual(state.errors,['TimeoutError'])
  assert.equal(state.terminated,true)
  assert.equal(video.srcObject,null)
  reply({time:22000})
  assert.equal(state.received.length,2)
})

test('a delayed play promise cannot start a worker after the phone timed out',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {state,access,stream,video}=camera(t)
  const pending=Promise.withResolvers()
  video.play=()=>pending.promise
  access.resolve(stream)
  await tick()
  t.mock.timers.tick(20001)
  pending.resolve()
  await tick()
  assert.deepEqual(state.errors,['TimeoutError'])
  assert.equal(state.worker,undefined)
  assert.equal(state.closed,1)
})

test('permission denied and model errors never leave the camera running',async t=>{
  const {state,access}=camera(t)
  access.reject(new DOMException('Denied','NotAllowedError'))
  await tick()
  assert.deepEqual(state.errors,['NotAllowedError'])
  assert.equal(state.worker,undefined)
})

test('a model failure stops the active video track',async t=>{
  const {state,access,stream}=camera(t)
  access.resolve(stream)
  await tick()
  state.worker.onmessage({data:{error:'missing model'}})
  assert.equal(state.closed,1)
  assert.equal(state.terminated,true)
  assert.deepEqual(state.errors,['Error'])
})
