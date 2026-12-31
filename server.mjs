import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes } from 'node:crypto'
import qrcode from 'qrcode-generator'

// Online edition: serves the built dist/ folder and relays phone frames through this server,
// so the phone and the computer only need internet access (no shared Wi-Fi or LAN pairing).
const root = fileURLToPath(new URL('.', import.meta.url))
const dist = join(root, 'dist')
const secret = () => randomBytes(24).toString('base64url')
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8'
}

// ---------- phone pairing sessions (in-memory) ----------
const sessions = new Map()
const MAX_SESSIONS = 16
const INVITE_TTL = 300000
const FRAME_TTL = 16000
const DESKTOP_TTL = 20000

function reap() {
  for (const s of sessions.values()) if (s.expired) sessions.delete(s.owner)
  while (sessions.size >= MAX_SESSIONS) {
    const oldest = sessions.values().next().value
    closeSession(oldest)
    sessions.delete(oldest.owner)
  }
}

function closeSession(s) {
  if (!s || s.expired) return
  s.expired = true
  s.latest = s.sender = s.invite = undefined
  clearTimeout(s.deadline)
  clearTimeout(s.desktop)
  s.waiting?.()
}

function extend(s, ms) {
  clearTimeout(s.deadline)
  s.deadline = setTimeout(() => closeSession(s), ms)
}

function waitDesktop(s) {
  clearTimeout(s.desktop)
  s.desktop = setTimeout(() => closeSession(s), DESKTOP_TTL)
}

function findBy(field, value) {
  for (const s of sessions.values()) if (!s.expired && s[field] === value) return s
  return undefined
}

function createSession(origin, share) {
  reap()
  const owner = secret()
  const invite = secret()
  const s = { owner, invite, seen: false, sender: undefined, latest: undefined, waiting: undefined, expired: false }
  sessions.set(owner, s)
  extend(s, INVITE_TTL)
  waitDesktop(s)
  const base = `${origin}/pair/phone`
  const query = share ? `?sharecode=${encodeURIComponent(share)}` : ''
  const address = origin
  const code = qrcode(0, 'M')
  code.addData(`${base}${query}#${invite}`)
  code.make()
  const qr = 'data:image/svg+xml;base64,' + Buffer.from(code.createSvgTag(6, 24)).toString('base64')
  return { owner, invite, address, qr }
}

function firstHeader(value) {
  return value ? String(value).split(',')[0].trim() : ''
}

// Behind a hosting reverse proxy the Host header may be the loopback sandbox address,
// so recover the public origin the browser actually used.
function publicOrigin(req) {
  const env = process.env.PUBLIC_ORIGIN
  if (env) return env.replace(/\/+$/, '')
  const forwardedHost = firstHeader(req.headers['x-forwarded-host'])
  const forwardedProto = firstHeader(req.headers['x-forwarded-proto'])
  const originHeader = firstHeader(req.headers.origin)
  let refererOrigin = ''
  try { refererOrigin = new URL(firstHeader(req.headers.referer)).origin } catch {}
  const forwardedOrigin = forwardedHost ? (forwardedProto || 'https') + '://' + forwardedHost : ''
  for (const candidate of [originHeader, refererOrigin, forwardedOrigin]) {
    if (!candidate) continue
    try {
      const parsed = new URL(candidate)
      if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
          !/^(127\.0\.0\.1|localhost|\[::1\])$/.test(parsed.hostname)) return parsed.origin
    } catch {}
  }
  const host = String(req.headers.host || '')
  const proto = forwardedProto || (/^(127\.0\.0\.1|localhost)(:|$)/.test(host) ? 'http' : 'https')
  return proto + '://' + host
}

function nextFrame(s, res) {
  if (s.expired) return res.writeHead(410).end()
  waitDesktop(s)
  if (s.waiting) return res.writeHead(409).end()
  let timer
  const answer = () => {
    clearTimeout(timer)
    if (s.waiting === answer) s.waiting = undefined
    if (s.expired) return res.writeHead(410).end()
    if (!s.latest) return res.writeHead(204, { 'X-Status': s.sender ? 'paired' : s.seen ? 'seen' : 'waiting' }).end()
    const frame = s.latest
    s.latest = undefined
    res.writeHead(200, { 'Content-Type': 'image/jpeg' }).end(frame)
  }
  timer = setTimeout(answer, 1000)
  s.waiting = answer
  res.on('close', () => {
    clearTimeout(timer)
    if (s.waiting === answer) s.waiting = undefined
  })
  if (s.latest) answer()
}

async function handlePair(req, res, url) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  const path = url.pathname

  if (req.method === 'GET' && path === '/pair/phone') {
    try {
      const page = await readFile(join(root, 'phone.html'))
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Permissions-Policy': 'camera=(self), microphone=()',
        'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'"
      }).end(page)
    } catch {
      res.writeHead(404).end()
    }
    return
  }

  const key = req.headers['x-pair']
  if (req.method !== 'POST') return res.writeHead(405).end()

  if (path === '/pair/open') {
    const share = url.searchParams.get('sharecode') || (() => {
      try { return new URL(req.headers.referer).searchParams.get('sharecode') || '' } catch { return '' }
    })()
    const host = String(req.headers.host || '')
    if (!host) return res.writeHead(400).end()
    const data = createSession(publicOrigin(req), share)
    return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
  }

  if (typeof key !== 'string' || !key || key === 'open') return res.writeHead(403).end()

  if (path === '/pair/next') {
    const s = sessions.get(key)
    if (!s || s.expired) return res.writeHead(410).end()
    return nextFrame(s, res)
  }

  if (path === '/pair/close') {
    const s = sessions.get(key)
    if (s) closeSession(s)
    return res.writeHead(204).end()
  }

  if (path === '/pair/seen') {
    const s = findBy('invite', key)
    if (!s) return res.writeHead(403).end()
    s.seen = true
    waitDesktop(s)
    return res.writeHead(204).end()
  }

  if (path === '/pair/join') {
    const s = findBy('invite', key)
    if (!s) return res.writeHead(403).end()
    s.invite = undefined
    s.sender = secret()
    extend(s, DESKTOP_TTL)
    waitDesktop(s)
    return res.end(s.sender)
  }

  if (path === '/pair/stop') {
    const s = findBy('sender', key)
    if (!s) return res.writeHead(403).end()
    res.writeHead(204).end()
    return closeSession(s)
  }

  if (path === '/pair/frame') {
    const s = findBy('sender', key)
    if (!s) return res.writeHead(403).end()
    if (req.headers['content-type'] !== 'image/jpeg') return res.writeHead(400).end()
    const size = Number(req.headers['content-length'])
    if (!Number.isInteger(size) || size < 4 || size > 512 * 1024) return res.writeHead(413).end()
    const chunks = []
    let total = 0
    let aborted = false
    req.on('data', chunk => {
      total += chunk.length
      if (total > 512 * 1024) { aborted = true; res.writeHead(413).end(); req.destroy(); return }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (aborted || s.expired) return
      const image = Buffer.concat(chunks)
      if (image.length < 4 || image.readUInt16BE(0) !== 0xffd8 || image.readUInt16BE(image.length - 2) !== 0xffd9) {
        return res.writeHead(400).end()
      }
      s.latest = image
      extend(s, FRAME_TTL)
      waitDesktop(s)
      res.writeHead(204).end()
      s.waiting?.()
    })
    return
  }

  res.writeHead(404).end()
}

// ---------- static files (built into dist/ by `npm run build`) ----------
function resolveStatic(pathname) {
  let decoded
  try { decoded = decodeURIComponent(pathname) } catch { return null }
  if (decoded === '/' || decoded === '/index.html') return 'index.html'
  const rel = decoded.replace(/^\/+/, '')
  if (!rel) return null
  const blocked = ['phone.html', 'server.mjs', 'package.json', '_headers', '404.html']
  if (blocked.includes(rel) || rel.startsWith('vendor/') || rel.startsWith('pair/')) return null
  if (!/^[a-zA-Z0-9_\-./]+$/.test(rel)) return null
  const parts = rel.split('/')
  if (parts.some(p => !p || p === '.' || p === '..' || p.startsWith('.'))) return null
  return rel
}

const server = createServer(async (req, res) => {
  let url
  try { url = new URL(req.url, 'http://localhost') } catch { return res.writeHead(400).end() }
  if (url.pathname.startsWith('/pair/')) return handlePair(req, res, url)
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
  const rel = resolveStatic(url.pathname)
  if (!rel) return res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found')
  const type = mime[extname(rel)]
  if (!type) return res.writeHead(404).end()
  try {
    const bytes = await readFile(join(dist, rel))
    res.writeHead(200, {
      'Content-Type': type,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache'
    })
    res.end(req.method === 'HEAD' ? undefined : bytes)
  } catch (error) {
    if (error.code === 'ENOENT') return res.writeHead(404).end()
    console.error(error)
    res.writeHead(500).end()
  }
})

const port = Number(process.env.PORT) || 3000
server.listen(port, '0.0.0.0', () => console.log('winter memories online on ' + port))
server.requestTimeout = 30000
server.headersTimeout = 15000

setInterval(() => {
  for (const s of sessions.values()) if (s.expired) sessions.delete(s.owner)
}, 60000).unref()
