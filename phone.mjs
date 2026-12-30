import { createServer } from 'node:https'
import { randomBytes } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { readFile } from 'node:fs/promises'
import { networkInterfaces } from 'node:os'
import { once } from 'node:events'
import qrcode from 'qrcode-generator'

const secret=()=>randomBytes(24).toString('base64url')
const run=promisify(execFile)

// Keep both the private key and the self-signed certificate out of the Windows store.
async function certificate(ip) {
  const passphrase=secret()
  const script=`$ErrorActionPreference='Stop'
$address=[Net.IPAddress]::Parse($env:PHONE_LAN_IP)
$key=[Security.Cryptography.RSACng]::new(2048)
$hash=[Security.Cryptography.HashAlgorithmName]::SHA256
$padding=[Security.Cryptography.RSASignaturePadding]::Pkcs1
$req=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=Winter Memories',$key,$hash,$padding)
$names=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
$names.AddIpAddress($address)
$req.CertificateExtensions.Add($names.Build())
$now=[DateTimeOffset]::UtcNow
$cert=$req.CreateSelfSigned($now.AddMinutes(-5),$now.AddHours(6))
[Convert]::ToBase64String($cert.RawData)
[Convert]::ToBase64String($cert.Export([Security.Cryptography.X509Certificates.X509ContentType]::Pfx,$env:PHONE_KEY_PASSWORD))
`
  const {stdout}=await run('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{
    env:{...process.env,PHONE_LAN_IP:ip,PHONE_KEY_PASSWORD:passphrase},windowsHide:true,timeout:12000
  })
  const [publicKey,pfx]=stdout.trim().split(/\s+/)
  return {cert:'-----BEGIN CERTIFICATE-----\n'+publicKey+'\n-----END CERTIFICATE-----',pfx:Buffer.from(pfx,'base64'),passphrase}
}

export function lanAddress(interfaces=networkInterfaces()) {
  const local=Object.entries(interfaces).flatMap(([name,items])=>
    items.filter(n=>n.family==='IPv4' && !n.internal &&
      /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(n.address))
      .map(n=>({name,address:n.address})))
  const adapter=local.find(n=>/^(WLAN|Wi-Fi|无线)/i.test(n.name)) ||
    local.find(n=>!/vmware|virtual|vethernet|loopback|vpn|tun|蓝牙/i.test(n.name))
  return adapter?.address
}

export async function phoneSession(ip) {
  const page=await readFile(new URL('./phone.html',import.meta.url))
  const owner=secret()
  let invite=secret(),sender,latest,waiting,deadline,desktop,expired=false,seen=false
  const {cert,...tls}=await certificate(ip)
  const server=createServer(tls,(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Referrer-Policy','no-referrer')
    if(expired || req.headers.host!==host) return res.writeHead(403).end()
    if(req.method==='GET' && req.url==='/') {
      return res.writeHead(200,{
        'Content-Type':'text/html; charset=utf-8',
        'Permissions-Policy':'camera=(self), microphone=()',
        'Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'; img-src data:; frame-ancestors 'none'; base-uri 'none'"
      }).end(page)
    }
    if(req.method!=='POST' || req.headers.origin!=='https://'+host) return res.writeHead(403).end()
    const key=req.headers['x-pair']
    if(invite && key===invite && req.url==='/seen') {
      seen=true
      return res.writeHead(204).end()
    }
    if(invite && key===invite && req.url==='/join') {
      invite=undefined
      sender=secret()
      extend(20000)
      return res.end(sender)
    }
    if(!sender || key!==sender) return res.writeHead(403).end()
    if(req.url==='/stop') {
      res.writeHead(204).end()
      return close()
    }
    if(req.url!=='/frame' || req.headers['content-type']!=='image/jpeg') return res.writeHead(400).end()
    const size=Number(req.headers['content-length'])
    if(!Number.isInteger(size) || size<4 || size>512*1024) return res.writeHead(413).end()
    const chunks=[]
    req.on('data',b=>chunks.push(b))
    req.on('end',()=>{
      if(expired) return res.writeHead(410).end()
      const image=Buffer.concat(chunks)
      if(image.readUInt16BE(0)!==0xffd8 || image.readUInt16BE(image.length-2)!==0xffd9) return res.writeHead(400).end()
      // Keep just the newest preview while the desktop is processing a frame.
      latest=image
      extend(16000)
      res.writeHead(204).end()
      waiting?.()
    })
  })
  function extend(ms) {
    clearTimeout(deadline)
    deadline=setTimeout(close,ms)
  }
  function close() {
    if(expired) return
    expired=true
    latest=sender=invite=undefined
    clearTimeout(deadline)
    clearTimeout(desktop)
    waiting?.()
    server.close()
    server.closeAllConnections()
  }
  function next(res) {
    if(expired) return res.writeHead(410).end()
    clearTimeout(desktop)
    desktop=setTimeout(close,20000)
    if(waiting) return res.writeHead(409).end()
    function answer() {
      clearTimeout(timer)
      waiting=undefined
      if(expired) return res.writeHead(410).end()
      if(!latest) return res.writeHead(204,{'X-Status':sender?'paired':seen?'seen':'waiting'}).end()
      res.writeHead(200,{'Content-Type':'image/jpeg'}).end(latest)
      latest=undefined
    }
    const timer=setTimeout(answer,1000)
    waiting=answer
    res.on('close',()=>{
      clearTimeout(timer)
      if(waiting===answer) waiting=undefined
    })
    if(latest) answer()
  }
  server.requestTimeout=12000
  server.headersTimeout=8000
  server.listen(0,ip)
  await once(server,'listening')
  const host=ip+':'+server.address().port
  extend(300000)
  desktop=setTimeout(close,20000)
  const address='https://'+host
  const code=qrcode(0,'M')
  code.addData(address+'/#'+invite)
  code.make()
  const qr='data:image/svg+xml;base64,'+Buffer.from(code.createSvgTag(6,24)).toString('base64')
  return {owner,qr,address,cert,invite,next,close,get expired(){return expired}}
}

// Camera control endpoints are only mounted on the computer's loopback server.
export function pairing(server) {
  let session,busy=false
  server.on('close',()=>session?.close())
  return async (req,res)=>{
    res.setHeader('Cache-Control','no-store')
    const host='127.0.0.1:'+req.socket.localPort
    if(req.method!=='POST' || req.headers.host!==host || req.headers.origin!=='http://'+host ||
       req.headers['x-pair']===undefined) return res.writeHead(403).end()
    if(req.url==='/pair/open') {
      if(busy) return res.writeHead(409).end()
      const ip=lanAddress()
      if(!ip) return res.writeHead(503).end()
      busy=true
      try {
        session?.close()
        session=await phoneSession(ip)
        const {owner,address,qr}=session
        res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({owner,address,qr}))
      } catch(error) {
        console.error('Phone pairing startup:',error.code)
        res.writeHead(500).end()
      } finally {
        busy=false
      }
      return
    }
    if(!session || session.expired || session.owner!==req.headers['x-pair']) return res.writeHead(410).end()
    if(req.url==='/pair/next') return session.next(res)
    if(req.url==='/pair/close') {
      session.close()
      return res.writeHead(204).end()
    }
    res.writeHead(404).end()
  }
}
