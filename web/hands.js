import { capture } from './capture.js'
import { gestures } from './gestures.js'
import { cameraChoices, reconnectStatus } from './pairing.js'

const ui=id=>document.getElementById(id)
const errors={
  NotAllowedError:'相机权限未开启。请在浏览器地址栏允许此页使用相机，再重试。',
  NotFoundError:'相机不可用或已断开。请确认手机相机已开启，再重新检测。',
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
  const rescan=ui('rescan'),state=ui('deviceState'),access=ui('cameraAccess')
  const windows=/Windows/i.test(navigator.userAgent)
  const media=navigator.mediaDevices
  let stop,track,retry,refresh=0,choice='',wired=false
  const supported=media?.getUserMedia && video.requestVideoFrameCallback
  const title=windows ? '手机配对' : '隔空手势'
  ui('pairing').hidden=!windows
  panel.classList.toggle('windows',windows)
  function entry(live) {
    toggle.classList.toggle('phone',windows && !live)
    toggle.querySelector('span').textContent=live ? '手势中' : windows ? title : '手势'
    toggle.setAttribute('aria-label',live ? '关闭手势' : windows ? '手机配对与手势控制' : '手势控制')
    toggle.title=toggle.getAttribute('aria-label')+' (G)'
  }
  entry(false)
  function details(show) {
    panel.classList.toggle('details',show)
    ui('instructions').setAttribute('aria-expanded',String(show))
    if(!stop) label.textContent=show ? '手势说明' : title
    panel.scrollTop=0
  }
  function disconnect(previous) {
    ++refresh
    stop?.()
    stop=track=undefined
    panel.classList.remove('live','connecting','paused')
    entry(false)
    details(false)
    retry=previous
    panel.classList.toggle('retry',Boolean(retry))
    ui('reconnect').hidden=!retry
    ui('lastCamera').textContent=retry?.name
    camera.hidden=true
    camera.replaceChildren()
    start.disabled=!supported
    start.classList.remove('active')
    start.querySelector('span').textContent=retry ? '重新连接' : '开启摄像头'
    if(retry) label.textContent='相机已断开'
    notice.textContent=''
    access.hidden=true
    ui('speed').textContent=''
    joints.getContext('2d').clearRect(0,0,joints.width,joints.height)
    onGesture({kind:'lost'})
  }
  function refreshDevices() {
    if(panel.inert || document.hidden || !supported || (stop && !track)) return
    const id=++refresh
    state.textContent='正在检测相机'
    if(!stop) start.disabled=true
    media.enumerateDevices().then(devices=>{
      if(id!==refresh) return
      if(retry && !stop) {
        const {enabled,found,state:status}=reconnectStatus(devices,retry.id)
        if(found && retry.missing) {
          notice.textContent=''
          retry.missing=false
        }
        state.textContent=status
        start.disabled=!enabled
        return
      }
      const current=track ? track.getSettings().deviceId : choice
      const {sources,selected,state:status}=cameraChoices(devices,current,wired)
      camera.replaceChildren(...sources.map((d,i)=>new Option(d.label || '摄像头 '+(i+1),d.deviceId)))
      if(track && current && current!==selected?.deviceId) {
        camera.prepend(new Option(track.label,current))
        camera.value=current
        camera.hidden=false
        state.textContent='当前相机未列出'
        return
      }
      camera.hidden=!selected
      if(selected) camera.value=selected.deviceId
      state.textContent=status
      start.disabled=false
      if(!stop) start.querySelector('span').textContent=selected ? '开启摄像头' : '开启默认摄像头'
    },error=>{
      if(id!==refresh) return
      console.warn(error.name)
      state.textContent='无法读取相机列表'
      camera.replaceChildren()
      camera.hidden=true
      if(retry && !stop) return
      start.disabled=false
      if(!stop) start.querySelector('span').textContent='开启默认摄像头'
    })
  }
  function route(usb) {
    if(wired===usb) return
    wired=usb
    choice=''
    ui('wireless').setAttribute('aria-pressed',String(!usb))
    ui('usb').setAttribute('aria-pressed',String(usb))
    ui('wifiSteps').hidden=usb
    ui('usbSteps').hidden=!usb
    if(supported) notice.textContent=''
    access.hidden=true
    refreshDevices()
  }
  function close() {
    disconnect()
    panel.inert=true
    toggle.setAttribute('aria-expanded','false')
    media?.removeEventListener('devicechange',refreshDevices)
    window.removeEventListener('focus',refreshDevices)
  }
  function open() {
    panel.inert=false
    toggle.setAttribute('aria-expanded','true')
    label.textContent=title
    start.disabled=!supported
    ui('cameraSource').hidden=!supported
    if(!supported) {
      notice.textContent='当前浏览器无法调用摄像头，请用新版 Edge 或 Chrome 打开本地网页。'
      return
    }
    notice.textContent=''
    refreshDevices()
    media.addEventListener('devicechange',refreshDevices)
    window.addEventListener('focus',refreshDevices)
  }
  function connect() {
    const previous=retry
    const target=retry ? {id:retry.id,name:retry.name} : {id:camera.value,name:camera.selectedOptions[0]?.textContent}
    disconnect()
    retry=previous
    let read=gestures(),measured=-Infinity
    panel.classList.add('connecting')
    start.classList.add('active')
    label.textContent='等待相机授权'
    start.querySelector('span').textContent='取消连接'
    notice.textContent='请在浏览器中允许使用摄像头。连接手机时，请留意手机上的确认提示。'
    stop=capture(video,target.id,{
      connected(input) {
        track=input
        const {deviceId}=input.getSettings()
        if(deviceId) target.id=deviceId
        if(input.label) target.name=input.label
        refreshDevices()
        label.textContent='等待相机画面'
        notice.textContent='正在载入本地手势模型。请保持手机相机开启。'
      },
      ready() {
        retry=undefined
        panel.classList.replace('connecting','live')
        entry(true)
        start.querySelector('span').textContent='断开相机'
        label.textContent='请抬手'
        const virtual=/OBS Virtual Camera/i.test(track.label)
        notice.textContent=virtual ? '当前是 OBS 虚拟相机。如需手机画面，请切换相机。' : ''
        details(virtual)
      },
      muted(muted) {
        panel.classList.toggle('paused',muted)
        if(muted) {
          read=gestures()
          measured=-Infinity
          ui('speed').textContent=''
          label.textContent='画面暂停'
          joints.getContext('2d').clearRect(0,0,joints.width,joints.height)
          onGesture({kind:'lost'})
        } else label.textContent='等待相机画面'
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
        const ended=track && error.name==='NotFoundError'
        const missing=target.id && ['NotFoundError','OverconstrainedError'].includes(error.name)
        disconnect(previous || track || missing ? target : undefined)
        refreshDevices()
        if(ended) return
        if(missing) {
          target.missing=true
          notice.textContent='无法打开原相机。请确认手机相机已开启，或点“更换相机”重新选择。'
          return
        }
        access.hidden=!windows || error.name!=='NotAllowedError'
        if(!Object.hasOwn(errors,error.name)) console.error(error)
        notice.textContent=Object.hasOwn(errors,error.name) ? errors[error.name] : '手势识别未能启动，请使用本地启动程序和新版 Edge 重试。'
      }
    })
  }
  toggle.onclick=()=>panel.inert ? open() : close()
  ui('endHands').onclick=close
  ui('instructions').onclick=()=>details(!panel.classList.contains('details'))
  ui('wireless').onclick=()=>route(false)
  ui('usb').onclick=()=>route(true)
  ui('changeCamera').onclick=()=>{
    choice=''
    disconnect()
    refreshDevices()
  }
  rescan.onclick=()=>{
    if(!stop) {
      notice.textContent=''
      access.hidden=true
    }
    refreshDevices()
  }
  start.onclick=()=>{
    if(!stop) return connect()
    disconnect(retry)
    refreshDevices()
  }
  camera.onchange=()=>{
    choice=camera.value
    if(stop) disconnect()
    refreshDevices()
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && stop) close()
    else refreshDevices()
  })
  window.addEventListener('pagehide',close)
  return close
}
