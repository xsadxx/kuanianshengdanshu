import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { embed, defaults } from '../web/keepsake.js'

const read=file=>readFileSync(new URL('../'+file,import.meta.url))
const template=read('outputs/Aurora-Christmas.html').toString()

test('the portable page carries the sample grid, music, fonts and tracker without external URLs',()=>{
  assert.ok(!/\b(?:src|href)="(?!data:|ms-settings:)/.test(template))
  assert.ok(!template.includes('url(winter.png)'))
  assert.ok(!template.includes('var(--winter)'))
  assert.ok(template.includes(".print, #tiles button:not(.changed)::before { background-image: url('+document.getElementById('atlas').src"))
  for(const file of ['winter.png','winter-lights.mp3','PinyonScript-Regular.ttf']) {
    assert.ok(template.includes(read('web/'+file).toString('base64')),file)
  }
  assert.ok(template.includes('id="engine"'))
  assert.ok(template.includes('id="licenses"'))
  assert.ok(template.includes('preload="none" loop'))
  assert.ok(!template.includes('autoplay'))
})

test('the portable hand tracker contains the same WASM and model as the local app',()=>{
  const worker=template.split('<script type="text/plain" id="engine">')[1].split('</script>')[0]
  const packed=[...worker.matchAll(/await bytes\('([A-Za-z0-9+/=]+)'\)/g)]
  const files=['node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm','web/hand_landmarker.task']
  assert.equal(packed.length,files.length)
  for(const [i,file] of files.entries()) {
    const actual=gunzipSync(Buffer.from(packed[i][1],'base64'))
    assert.ok(actual.equals(read(file)),file)
  }
})

test('the distributed template accepts one personal edition without duplicating the player',async()=>{
  const data={...defaults(),title:'冬日</script><b>',greeting:'愿你平安'}
  const exported=await embed(template,data,'local-test').text()
  const tag='<script type="application/json" id="keepsake">'
  assert.equal(exported.split(tag).length,2)
  assert.equal(exported.split('id="song"').length,2)
  assert.ok(!exported.includes(data.title))
  assert.deepEqual(JSON.parse(exported.split(tag)[1].split('</script>')[0]),{id:'local-test',settings:data})
})
