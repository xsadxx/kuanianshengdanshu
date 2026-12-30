import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cameraChoices, reconnectStatus } from '../web/pairing.js'

const phone={kind:'videoinput',deviceId:'oneplus',label:'OnePlus 15'}
const usb={kind:'videoinput',deviceId:'usb',label:'USB Video Device'}
const virtual={kind:'videoinput',deviceId:'obs',label:'OBS Virtual Camera'}
const webcam={kind:'videoinput',deviceId:'android',label:'Android Webcam'}

test('only the original camera can be reconnected, even when another input has its name',()=>{
  const renamed={...phone,label:'New phone name'}
  const replacement={...phone,deviceId:'new'}
  const audio={...phone,kind:'audioinput'}
  for(const devices of [[],[usb,virtual],[audio],[replacement],[usb,webcam,replacement]]) {
    assert.equal(reconnectStatus(devices,phone.deviceId).enabled,false)
  }
  assert.deepEqual(reconnectStatus([usb,renamed],phone.deviceId),{enabled:true,found:true,state:'已检测到原相机'})
  assert.equal(reconnectStatus([phone],undefined).enabled,false)
})

test('an anonymous camera list permits an exact-ID retry but never confirms a match',()=>{
  const hidden=[{kind:'videoinput',deviceId:'',label:''}]
  assert.deepEqual(reconnectStatus(hidden,phone.deviceId),{enabled:true,state:'需重新授权原相机'})
  assert.equal(reconnectStatus(hidden,'').enabled,false)
})

test('device detection never reports a phone connection from a microphone or an anonymous input',()=>{
  const audio={kind:'audioinput',label:'OnePlus',deviceId:'mic'}
  assert.deepEqual(cameraChoices([audio],'',false),{sources:[],state:'暂未检测到摄像头'})
  const anonymous={kind:'videoinput',label:'',deviceId:''}
  assert.deepEqual(cameraChoices([anonymous],'',false),{sources:[],state:'授权后可选择相机'})
  assert.equal(cameraChoices([anonymous,phone],'',false).selected,phone)
  assert.equal(cameraChoices([usb],'',true).state,'发现 1 个摄像头')
})

test('prefer the selected route on discovery, but keep explicit choices across device changes',()=>{
  const all=[virtual,usb,phone,webcam]
  assert.equal(cameraChoices(all,'',false).selected,phone)
  assert.equal(cameraChoices(all,'',true).selected,webcam)
  assert.equal(cameraChoices(all,virtual.deviceId,false).selected,virtual)
  assert.equal(cameraChoices(all,phone.deviceId,true).selected,phone)
  assert.equal(cameraChoices([virtual,usb],phone.deviceId,false).selected,usb)
  assert.equal(cameraChoices([virtual,phone,usb],'',true).selected,usb)
  for(const label of ['一加 15','Connected Camera','移动设备']) {
    assert.equal(cameraChoices([virtual,usb,{...phone,label}],'',false).selected.deviceId,'oneplus')
  }
})
