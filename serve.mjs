import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pairing } from './phone.mjs'

const root = fileURLToPath(new URL('.', import.meta.url))
const origin = 'http://127.0.0.1:12250'
const vision = new Map([
  ['/vision/vision_bundle.mjs', 'vision_bundle.mjs'],
  ['/vision/vision_wasm_module_internal.js', 'wasm/vision_wasm_module_internal.js'],
  ['/vision/vision_wasm_module_internal.wasm', 'wasm/vision_wasm_module_internal.wasm']
])
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml'
}

export function winterServer() {
  const server=createServer(async (req, res) => {
    if(req.url.startsWith('/pair/')) return direct(req,res)
    const path = req.url.split('?')[0]
    const name = path === '/' ? '/index.html' : path
    const type = mime[extname(name)]
    if (!type || !/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)+$/.test(name)) {
      return res.writeHead(404).end()
    }
    const portable = name === '/Aurora-Christmas.html'
    let file
    if (portable) file = join(root, 'outputs', 'Aurora-Christmas.html')
    else if (vision.has(name)) file = join(root, 'node_modules/@mediapipe/tasks-vision', vision.get(name))
    else file = join(root, name.startsWith('/three/') ? 'node_modules' : 'web', name)
    try {
      const bytes = await readFile(file)
      res.writeHead(200, {
        'Content-Type': type,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'no-cache',
        'Content-Security-Policy': portable
          ? "connect-src data: blob:; worker-src blob:; frame-ancestors 'none'"
          : "connect-src 'self'; worker-src 'self'; frame-ancestors 'none'",
        'Permissions-Policy': 'camera=(self), microphone=()'
      }).end(bytes)
    } catch (error) {
      if (error.code === 'ENOENT') return res.writeHead(404).end()
      console.error(error)
      res.writeHead(500).end()
    }
  })
  const direct=pairing(server)
  return server
}

if (import.meta.main || process.argv[1] === fileURLToPath(import.meta.url)) {
  const open = () => {
    console.log('冬夜拾光  ' + origin)
    if (process.argv.includes('--open')) spawn('explorer.exe', [origin], { windowsHide: true })
  }
  const server = winterServer()
  server.on('error', async error => {
    if (error.code !== 'EADDRINUSE') throw error
    const page = await fetch(origin)
    if (!(await page.text()).includes('冬夜拾光')) throw error
    open()
  })
  server.listen(12250, '127.0.0.1', open)
}
