import { test } from 'node:test'
import assert from 'node:assert/strict'
import { request } from 'node:https'
import { phoneSession,lanAddress } from '../phone.mjs'
import { winterServer } from '../serve.mjs'
import { once } from 'node:events'

test('prefer the physical hotspot over virtual adapters and never bind to a public IP',()=>{
  const nic=address=>[{address,family:'IPv4',internal:false}]
  const wifi={VMware:nic('192.168.2.1'),WLAN:nic('10.15.140.201')}
  assert.equal(lanAddress(wifi),'10.15.140.201')
  assert.equal(lanAddress({WLAN:nic('203.0.113.4'),VMware:wifi.VMware}),undefined)
})

test('a website cannot start a LAN listener on behalf of a visitor',async t=>{
  const server=winterServer().listen(0,'127.0.0.1')
  t.after(()=>server.close())
  await once(server,'listening')
  const url='http://127.0.0.1:'+server.address().port
  for(const origin of ['null','https://example.org','http://127.0.0.1:333']) {
    const res=await fetch(url+'/pair/open',{method:'POST',headers:{Origin:origin,'X-Pair':'open'}})
    assert.equal(res.status,403)
  }
  assert.equal((await fetch(url+'/pair/open')).status,403)
  assert.equal((await fetch(url+'/phone.html')).status,404)
})

test('TLS phone session admits one sender, releases frames and invalidates the QR on stop',
  {skip:process.platform!=='win32'},async t=>{
    const s=await phoneSession('127.0.0.1')
    t.after(s.close)
    const post=(path,key,body='',origin=s.address)=>new Promise((resolve,reject)=>{
      const req=request(s.address+path,{method:'POST',ca:s.cert,headers:{
        'X-Pair':key,'Origin':origin,'Content-Type':'image/jpeg','Content-Length':body.length
      }},async res=>{
        let text=''
        for await(const chunk of res) text+=chunk
        resolve({code:res.statusCode,text})
      })
      req.on('error',reject)
      req.end(body)
    })
    assert.match(s.qr,/^data:image\/svg\+xml;base64,/)
    assert.equal((await post('/seen','wrong')).code,403)
    assert.equal((await post('/seen',s.invite,'','https://example.org')).code,403)
    assert.equal((await post('/seen',s.invite)).code,204)
    const {text:key,code}=await post('/join',s.invite)
    assert.equal(code,200)
    assert.equal((await post('/join',s.invite)).code,403)
    assert.equal((await post('/frame',s.invite)).code,403)
    assert.equal((await post('/frame',key,'invalid')).code,400)
    const frame=Buffer.from([255,216,1,255,217])
    assert.equal((await post('/frame',key,frame)).code,204)
    const reply=Promise.withResolvers()
    s.next({on(){},writeHead(code){assert.equal(code,200);return this},end:reply.resolve})
    assert.deepEqual(await reply.promise,frame)
    assert.equal((await post('/stop',key)).code,204)
    assert.equal(s.expired,true)
  })
