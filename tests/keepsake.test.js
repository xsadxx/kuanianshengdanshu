import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defaults, embed } from '../web/keepsake.js'
import { fitPhoto, tileCrop, position } from '../web/photos.js'

test('each new edition starts with its own twelve sample slots',()=>{
  const first=defaults(),second=defaults()
  first.photos[5]={src:'data:image/webp;base64,YQ==',width:4,height:3}
  assert.equal(second.photos.length,12)
  assert.ok(second.photos.every(photo=>photo===null))
  assert.equal(second.greeting,'Merry Christmas')
  assert.equal(second.music,null)
})

test('large landscape and portrait images fit the same budget without upscaling',()=>{
  assert.deepEqual(fitPhoto(6000,4000),{width:1920,height:1280})
  assert.deepEqual(fitPhoto(3072,4096),{width:1440,height:1920})
  assert.deepEqual(fitPhoto(842,312),{width:842,height:312})
  assert.equal(fitPhoto(1,16000).width,1)
})

test('centre crops fill only the chosen tile of the 4 by 3 atlas',()=>{
  assert.deepEqual(tileCrop(1800,800,9/8),[450,0,900,800])
  assert.deepEqual(tileCrop(900,1600,9/8),[0,400,900,800])
  assert.deepEqual(tileCrop(900,800,9/8),[0,0,900,800])
  assert.equal(position(0),'0% 0%')
  assert.equal(position(11),'100% 100%')
  assert.equal(new Set(Array.from({length:12},(_,i)=>position(i))).size,12)
})

test('export keeps markup, substitutions and Chinese text inert and round-trips media',async()=>{
  const template='<!doctype html><script type="application/json" id="keepsake">null</script><main></main>'
  const settings=defaults()
  settings.title='雪夜 </script><b>礼物</b>'
  settings.subtitle='$& $$ $1 “WINTER”'
  settings.photos[2]={src:'data:image/webp;base64,YQ==',width:9,height:8}
  settings.music={name:'<script>.mp3',src:'data:audio/mpeg;base64,Yg=='}
  const exported=await embed(template,settings,'winter').text()
  assert.equal(exported.match(/<\/?script/g).length,2)
  assert.ok(!exported.includes('<b>'))
  assert.deepEqual(JSON.parse(exported.split('id="keepsake">')[1].split('</script>')[0]),{id:'winter',settings})
  assert.throws(()=>embed(exported,defaults(),'new'),/Missing keepsake slot/)
})
