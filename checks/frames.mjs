import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { winterServer } from '../serve.mjs'

const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const app=winterServer()
const imports=read('../web/index.html').match(/<script type="importmap">[\s\S]*?<\/script>/)[0]
const page=()=>read('./frames.html').replace('<!-- modules -->',imports)
  .replace('<!-- timing -->',read('./timing.js'))

// Exercise the production renderer on a separate origin, without opening a camera
// or reading any personal albums. The ordinary launcher never serves this page.
createServer((request,response)=>{
  if(request.url!=='/') return app.emit('request',request,response)
  response.writeHead(200,{
    'Content-Type':'text/html; charset=utf-8',
    'Cache-Control':'no-store',
    'Permissions-Policy':'camera=(), microphone=()',
    'Content-Security-Policy':"connect-src 'self'; frame-ancestors 'none'"
  }).end(page())
}).listen(12251,'127.0.0.1',()=>console.log('http://127.0.0.1:12251/'))
