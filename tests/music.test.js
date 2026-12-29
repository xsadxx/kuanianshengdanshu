import {test} from 'node:test'
import assert from 'node:assert/strict'
import {soundtrack} from '../web/music.js'

function controls(){
  const button=()=>({
    setAttribute(key,value){this[key]=value},
    classList:{toggle(key,value){this[key]=value}}
  })
  const music=button(),listen=button(),messages=[]
  const audio={
    paused:true,src:'winter-lights.mp3',
    getAttribute(key){return this[key]},
    play(){this.paused=false;this.onplay();return Promise.resolve()},
    pause(){this.paused=true;this.onpause()}
  }
  const player=soundtrack(audio,music,listen,m=>messages.push(m))
  return {audio,music,listen,player,messages}
}

test('saved music stays silent until requested and both buttons control one stream',()=>{
  const {audio,music,listen,player}=controls()
  const file={name:'clip.mp3',src:'data:audio/mpeg;base64,Yg=='}
  player.use(file,45)
  assert.ok(audio.paused)
  assert.equal(audio.src,file.src)
  assert.equal(audio.volume,.45)
  listen.onclick()
  assert.ok(!audio.paused)
  assert.equal(music['aria-label'],'暂停音乐')
  assert.equal(listen['aria-label'],'暂停试听')
  player.use(file,0)
  assert.equal(audio.volume,0)
  assert.ok(!audio.paused)
  music.onclick()
  assert.ok(audio.paused)
  assert.equal(listen['aria-label'],'试听音乐')
  music.onclick()
  player.use(null,55)
  assert.ok(audio.paused)
  assert.equal(audio.src,'winter-lights.mp3')
  assert.equal(audio.volume,.55)
})

test('an interrupted play is quiet but a blocked playback is explained',async()=>{
  const {audio,listen,messages}=controls()
  audio.play=()=>Promise.reject(new DOMException('changed track','AbortError'))
  listen.onclick()
  await Promise.resolve()
  assert.deepEqual(messages,[])
  audio.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'))
  listen.onclick()
  await Promise.resolve()
  assert.match(messages[0],/播放/)
})
