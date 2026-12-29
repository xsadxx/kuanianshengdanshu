import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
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
  for (const path of ['/package.json', '/.git/config', '/tests/server.test.js', '/missing.js']) {
    assert.equal((await fetch(url + path)).status, 404)
  }
})
