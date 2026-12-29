import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createHash } from 'node:crypto'
import { winterServer } from '../serve.mjs'

test('three and the local photo atlas load without a CDN', async t => {
  const server = winterServer().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  const result = await fetch(url + '/three/build/three.module.min.js')
  assert.equal(result.status, 200)
  assert.match(result.headers.get('content-type'), /javascript/)
  const script = await fetch(url + '/PinyonScript-Regular.ttf')
  assert.equal(script.headers.get('content-type'), 'font/ttf')
  assert.equal(Buffer.from(await script.arrayBuffer()).readUInt32BE(0), 0x10000)
  const photo = await fetch(url + '/winter.png')
  assert.equal(photo.status, 200)
  const png = Buffer.from(await photo.arrayBuffer())
  assert.equal(png.readUInt32BE(16), 1536)
  assert.equal(png.readUInt32BE(20), 1024)
  for (const path of ['/package.json', '/.git/config', '/tests/server.test.js', '/missing.js',
    '/checks/frames.html', '/checks/hands.html', '/checks/hands.mjs', '/fist.jpg']) {
    assert.equal((await fetch(url + path)).status, 404)
  }
})

test('the built-in music and portable template load locally without exposing other outputs', async t => {
  const server = winterServer().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  const track = await fetch(url + '/winter-lights.mp3')
  assert.equal(track.headers.get('content-type'), 'audio/mpeg')
  assert.equal(Buffer.from(await track.arrayBuffer()).subarray(0, 3).toString(), 'ID3')
  const template = await fetch(url + '/Aurora-Christmas.html')
  assert.equal(template.status, 200)
  assert.match(template.headers.get('content-type'), /text\/html/)
  assert.match(template.headers.get('content-security-policy'), /connect-src data: blob:; worker-src blob:/)
  assert.ok((await template.text()).includes('id="engine"'))
  for (const path of ['/outputs/Aurora-Christmas.html', '/Christmas-Preview.jpg', '/outputs/Memory-Flight.jpg']) {
    assert.equal((await fetch(url + path)).status, 404, path)
  }
})

test('only the local camera and the required on-device hand tracker assets are enabled', async t => {
  const server = winterServer().listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port
  const page = await fetch(url)
  assert.equal(page.headers.get('permissions-policy'), 'camera=(self), microphone=()')
  for (const [path, type] of [
    ['/hand-worker.js', 'text/javascript'],
    ['/vision/vision_bundle.mjs', 'text/javascript'],
    ['/vision/vision_wasm_module_internal.js', 'text/javascript'],
    ['/vision/vision_wasm_module_internal.wasm', 'application/wasm'],
    ['/hand_landmarker.task', 'application/octet-stream']
  ]) {
    const response = await fetch(url + path)
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('content-type').split(';')[0], type)
    assert.match(response.headers.get('content-security-policy'), /connect-src 'self';/)
    const data = Buffer.from(await response.arrayBuffer())
    if (path.endsWith('.wasm')) assert.equal(data.readUInt32BE(0), 0x0061736d)
    if (path.endsWith('.task')) {
      assert.equal(createHash('sha256').update(data).digest('hex'),
        'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1')
    }
  }
  for (const path of ['/vision/vision_bundle.js', '/serve.mjs', '/vision/%2e%2e/serve.mjs']) {
    assert.equal((await fetch(url + path)).status, 404)
  }
})
