import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { winterServer } from '../serve.mjs'

// Only this optional check fetches public MediaPipe test fixtures. The app
// and frame benchmark never import it. Images stay in process memory.
// github.com/google-ai-edge/mediapipe/blob/master/third_party/external_files.bzl
const fixtures=[
  ['pointing_up','1782185079090086','ecf8ca2611d08fa25948a4fc10710af9120e88243a54da6356bacea17ff3e36e'],
  ['fist','1782184710240231','43fa1cabf3f90d574accc9a56986e2ee48638ce59fc65af1846487f73bb2ef24'],
  ['right_hands','1782185275057115','4b5134daa4cb60465535239535f9f74c2842aba3aa5fd30bf04ef5678f93d87f'],
  ['cats_and_dogs','1782184491144775','a2eaa7ad3a1aae4e623dd362a5f737e8a88d122597ecd1a02b3e1444db56df9c'],
  ['thumb_up','1782185354353621','5d673c081ab13b8a1812269ff57047066f9c33c07db5f4178089e8cb3fdc0291'],
  ['victory','1782185383577587','84cb8853e3df614e0cb5c93a25e3e2f38ea5e4f92fd428ee7d867ed3479d5764']
]
const images=new Map(await Promise.all(fixtures.map(async ([name,version,hash])=>{
  const url='https://storage.googleapis.com/mediapipe-assets/tasks/testdata/vision/'+name+'.jpg?generation='+version
  const response=await fetch(url,{signal:AbortSignal.timeout(30000)})
  if(!response.ok) throw Error(name+' '+response.status)
  const bytes=Buffer.from(await response.arrayBuffer())
  if(createHash('sha256').update(bytes).digest('hex')!==hash) throw Error('Unexpected image for '+name)
  return ['/'+name+'.jpg',bytes]
})))

const app=winterServer()
createServer((request,response)=>{
  const path=request.url
  if(images.has(path)) return response.writeHead(200,{'Content-Type':'image/jpeg'}).end(images.get(path))
  const portable=path==='/portable'
  if(path!=='/' && !portable) return app.emit('request',request,response)
  let page=readFileSync(new URL('hands.html',import.meta.url),'utf8')
  if(portable) {
    const bundle=readFileSync(new URL('../outputs/Aurora-Christmas.html',import.meta.url),'utf8')
    const worker=bundle.match(/<script type="text\/plain" id="engine">[\s\S]*?<\/script>/)[0]
    const modules=JSON.parse(bundle.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1])
    page=page.replace('<main>',()=>worker+'<main>').replace('./gestures.js',modules.imports['aurora/gestures.js'])
      .replace('检查手势样本','检查单文件手势样本')
  }
  response.writeHead(200,{
    'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
    'Permissions-Policy':'camera=(), microphone=()',
    'Content-Security-Policy':"img-src 'self' data:; frame-ancestors 'none'; "+
      (portable ? 'connect-src data: blob:; worker-src blob:' : "connect-src 'self'; worker-src 'self'")
  }).end(page.replace('/* samples */',JSON.stringify([...images.keys()])))
}).listen(12252,'127.0.0.1',()=>console.log('http://127.0.0.1:12252/  http://127.0.0.1:12252/portable'))
