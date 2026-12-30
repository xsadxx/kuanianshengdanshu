import { capture } from './capture.js'
import { gestures } from './gestures.js'

const ui=id=>document.getElementById(id)
const help='在“移动设备”中选择一加 15，开启“用作连接的相机”'
const errors={
  NotAllowedError:'相机权限未开启。请在浏览器地址栏允许相机，或用 Edge 打开本地网页。',
  NotFoundError:'没有可用的摄像头，或连接已断开。'+help,
  NotReadableError:'相机正被占用或手机暂停了画面。请关闭其他相机应用，再重新开启。',
  TimeoutError:'未收到可识别的画面。请在手机上允许使用相机，确认画面没有暂停后重试。',
  OverconstrainedError:'所选摄像头不可用，请重新选择。'
}
const names={lost:'请抬手',small:'靠近镜头',rest:'等待手势',pair:'双手入镜',point:'指向照片',
  fist:'握拳',palm:'张掌',pinch:'捏合',heart:'双手比心'}

function trace(canvas,hands,aspect) {
  if(canvas.width!==360 || canvas.height!==Math.round(360/aspect)) {
    canvas.width=360
    canvas.height=Math.round(360/aspect)
  }
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height
  c.clearRect(0,0,w,h)
  c.strokeStyle='#fff0baad'
  c.fillStyle='#ffdf89'
  c.lineWidth=1.7
  for(const p of hands) {
    c.beginPath()
    for(const chain of [[0,1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16],[17,18,19,20],[0,5,9,13,17,0]]) {
      c.moveTo(p[chain[0]].x*w,p[chain[0]].y*h)
      for(const i of chain.slice(1)) c.lineTo(p[i].x*w,p[i].y*h)
    }
    c.stroke()
    for(const i of [4,8,12,16,20]) {
      c.beginPath()
      c.arc(p[i].x*w,p[i].y*h,i===4 || i===8 ? 4 : 2.4,0,Math.PI*2)
      c.fill()
    }
  }
}

export function handPanel(onGesture) {
  const panel=ui('hands'),toggle=ui('gesture'),start=ui('startHands'),camera=ui('devices')
  const video=ui('preview'),joints=ui('joints'),label=ui('handState'),notice=ui('notice')
  const media=navigator.mediaDevices
  ui('pair').hidden=!/Windows/i.test(navigator.userAgent)
  let stop,track,refresh=0
  const supported=media?.getUserMedia && video.requestVideoFrameCallback
  function details(show) {
    panel.classList.toggle('details',show)
    ui('instructions').setAttribute('aria-expanded',String(show))
  }
  function disconnect() {
    stop?.()
    stop=track=undefined
    panel.classList.remove('live')
    details(false)
    start.disabled=!supported
    start.querySelector('span').textContent='开启摄像头'
    label.textContent='隔空手势'
    ui('speed').textContent=''
    joints.getContext('2d').clearRect(0,0,joints.width,joints.height)
    onGesture({kind:'lost'})
  }
  async function devices() {
    const id=++refresh
    const sources=(await media.enumerateDevices()).filter(d=>d.kind==='videoinput')
    if(id!==refresh || panel.inert) return
    const selection=track ? track.getSettings().deviceId : camera.value
    if(!sources.length || !sources[0].label) {
      camera.replaceChildren(new Option('默认摄像头',''))
      return
    }
    camera.replaceChildren(...sources.map(d=>new Option(d.label,d.deviceId)))
    const phone=sources.find(d=>/oneplus|一加|connected camera|移动设备/i.test(d.label))
    if(sources.some(d=>d.deviceId===selection)) camera.value=selection
    else if(phone) camera.value=phone.deviceId
  }
  function refreshDevices() {
    devices().catch(error=>{
      console.warn(error.name)
      notice.textContent='无法列出相机，请在浏览器中允许摄像头权限。'
    })
  }
  function close() {
    disconnect()
    panel.inert=true
    toggle.setAttribute('aria-expanded','false')
    media?.removeEventListener('devicechange',refreshDevices)
  }
  function open() {
    panel.inert=false
    toggle.setAttribute('aria-expanded','true')
    start.disabled=!supported
    if(!supported) {
      notice.textContent='当前浏览器无法调用摄像头，请用新版 Edge 或 Chrome 打开本地网页。'
      return
    }
    notice.textContent=help
    refreshDevices()
    media.addEventListener('devicechange',refreshDevices)
  }
  function connect() {
    disconnect()
    const read=gestures()
    let measured=-Infinity
    start.disabled=true
    label.textContent='等待相机'
    start.querySelector('span').textContent='正在连接'
    notice.textContent='请允许浏览器和手机使用摄像头。可随时点右上角关闭。'
    stop=capture(video,camera.value,{
      connected(input) {
        track=input
        refreshDevices()
        label.textContent='正在连接'
        notice.textContent='正在载入本地手势模型，请保持手机画面开启。'
      },
      ready() {
        panel.classList.add('live')
        panel.scrollTop=0
        label.textContent='请抬手'
        const virtual=/OBS Virtual Camera/i.test(track.label)
        notice.textContent=virtual ? '当前为 OBS 虚拟相机。'+help : ''
        details(virtual)
      },
      muted(muted) {
        if(muted) {
          label.textContent='画面暂停'
          onGesture({kind:'lost'})
        }
      },
      result(data,aspect) {
        const motion=read(data,aspect)
        trace(joints,data.landmarks,aspect)
        if(data.time-measured>=450) {
          ui('speed').textContent='推理 '+Math.round(data.inference)+' ms'
          measured=data.time
        }
        if(label.textContent!==names[motion.kind]) label.textContent=names[motion.kind]
        onGesture(motion)
      },
      failed(error) {
        disconnect()
        refreshDevices()
        if(!Object.hasOwn(errors,error.name)) console.error(error)
        notice.textContent=Object.hasOwn(errors,error.name) ? errors[error.name] : '手势识别未能启动，请使用本地启动程序和新版 Edge 重试。'
      }
    })
  }
  toggle.onclick=()=>panel.inert ? open() : close()
  ui('endHands').onclick=close
  ui('instructions').onclick=()=>details(!panel.classList.contains('details'))
  start.onclick=connect
  camera.onchange=()=>{if(stop) connect()}
  document.addEventListener('visibilitychange',()=>{if(document.hidden && stop) close()})
  window.addEventListener('pagehide',close)
  return close
}
