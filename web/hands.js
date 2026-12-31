import { capture } from './capture.js'
import { gestures } from './gestures.js'
import { cameraChoices, reconnectStatus } from './pairing.js'
import { phoneCamera } from './phone.js'

const ui=id=>document.getElementById(id)
const errors={
  NotAllowedError:'相机权限未开启。请在浏览器地址栏允许此页使用相机，再重试。',
  NotFoundError:'相机不可用或已断开。请确认相机已连接，再重新检测。',
  NotReadableError:'相机正被占用或已暂停。请关闭其他相机应用，再重新开启。',
  TimeoutError:'未收到可识别的画面。请确认已允许使用相机，画面没有暂停后重试。',
  OverconstrainedError:'所选摄像头不可用，请重新选择。'
}
const names={lost:'请抬手',small:'靠近镜头',rest:'等待手势',pair:'双手入镜',point:'指向照片',
  fist:'握拳',palm:'张掌',pinch:'捏合',victory:'单手比 V',heart:'双手比心'}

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
  const local=location.hostname==='127.0.0.1' || Boolean(ui('engine'))
  const online=!local && location.protocol==='https:'
  const pairing=online || (windows && local)
  const media=navigator.mediaDevices
  let stop,track,retry,cancelPhone,refresh=0,choice='',wired=false
  const supported=media?.getUserMedia && video.requestVideoFrameCallback
  let direct=pairing && !ui('engine') && !online
  ui('scan').hidden=!(direct || online)
  ui('local').hidden=!online
  if(direct) ui('wireless').lastChild.textContent='Windows'
  if(online) { ui('wireless').hidden=true; ui('usb').hidden=true }
  const title=pairing && !online ? '手机配对' : '隔空手势'
  ui('pairing').hidden=!pairing
  panel.classList.toggle('windows',pairing && !online)
  function entry(live) {
    const phone=pairing && !online
    toggle.classList.toggle('phone',phone && !live)
    toggle.querySelector('span').textContent=live ? '手势中' : phone ? title : '手势'
    toggle.setAttribute('aria-label',live ? '关闭手势' : phone ? '手机配对与手势控制' : '手势控制')
    toggle.title=toggle.getAttribute('aria-label')+' (G)'
  }
  entry(false)
  function resetCode() {
    ui('phoneCode').hidden=true
    ui('phoneCode').removeAttribute('src')
    ui('phoneAddress').textContent=''
    ui('phoneStatus').textContent=online ? '无需登录，手机扫码即可传输画面' : '无需账号，手机直接连接电脑'
    start.querySelector('span').textContent='生成二维码'
    start.disabled=false
  }
  function details(show) {
    panel.classList.toggle('details',show)
    ui('instructions').setAttribute('aria-expanded',String(show))
    if(!stop) label.textContent=show ? '手势说明' : title
    panel.scrollTop=0
  }
  function disconnect(previous) {
    ++refresh
    cancelPhone?.()
    cancelPhone=undefined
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
    if(direct) resetCode()
    if(retry) label.textContent='相机已断开'
    notice.textContent=''
    access.hidden=true
    ui('speed').textContent=''
    joints.getContext('2d').clearRect(0,0,joints.width,joints.height)
    onGesture({kind:'lost'})
  }
  function refreshDevices() {
    if(direct || panel.inert || document.hidden || !supported || (stop && !track)) return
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
  function route(method) {
    direct=method==='scan'
    wired=method==='usb'
    choice=''
    panel.classList.toggle('direct',direct)
    for(const id of ['scan','local','wireless','usb']) ui(id).setAttribute('aria-pressed',String(method===id))
    ui('scanSteps').hidden=!direct
    ui('wifiSteps').hidden=method!=='wireless'
    ui('usbSteps').hidden=!wired
    disconnect()
    if(!direct && !supported) notice.textContent='当前浏览器无法调用摄像头，请用新版 Edge、Chrome 或 Safari 打开网页。'
    refreshDevices()
  }
  function displayCode() {
    disconnect()
    start.disabled=true
    ui('phoneStatus').textContent='正在生成一次性配对码'
    cancelPhone=phoneCamera((state,data)=>{
      start.disabled=false
      start.querySelector('span').textContent='刷新二维码'
      ui('phoneCode').hidden=state==='paired'
      if(state==='waiting') ui('phoneCode').src=data.qr
      ui('phoneAddress').textContent=data.address
      ui('phoneStatus').textContent=state==='seen' ? '手机已扫码，请开启相机' :
        state==='paired' ? '正在接收手机画面' : '用手机扫码 · 5 分钟内有效'
    },connect,message=>{
      disconnect()
      ui('phoneStatus').textContent=message
    })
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
    ui('cameraSource').hidden=!supported
    route(direct ? 'scan' : wired ? 'usb' : online ? 'local' : 'wireless')
    media?.addEventListener('devicechange',refreshDevices)
    window.addEventListener('focus',refreshDevices)
  }
  function connect(source) {
    const previous=retry
    const target=retry ? {id:retry.id,name:retry.name} : {id:camera.value,name:camera.selectedOptions[0]?.textContent}
    if(!source) disconnect()
    retry=previous
    let read=gestures(),measured=-Infinity
    panel.classList.add('connecting')
    start.classList.add('active')
    label.textContent='等待相机授权'
    start.querySelector('span').textContent='取消连接'
    notice.textContent=pairing ? '请在浏览器中允许使用摄像头。连接手机时，请留意手机上的确认提示。' : '请在浏览器中允许使用摄像头。'
    stop=capture(video,target.id,{
      connected(input) {
        track=input
        const {deviceId}=input.getSettings()
        if(deviceId) target.id=deviceId
        if(input.label) target.name=input.label
        refreshDevices()
        label.textContent='等待相机画面'
        notice.textContent='正在载入手势模型，请保持相机开启。'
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
        if(source) {
          disconnect()
          ui('phoneStatus').textContent='手机画面已中断，请重新扫码'
          return
        }
        const ended=track && error.name==='NotFoundError'
        const missing=target.id && ['NotFoundError','OverconstrainedError'].includes(error.name)
        disconnect(previous || track || missing ? target : undefined)
        refreshDevices()
        if(ended) return
        if(missing) {
          target.missing=true
          notice.textContent='无法打开原相机。请确认相机已开启，或点“更换相机”重新选择。'
          return
        }
        access.hidden=!windows || error.name!=='NotAllowedError'
        if(!Object.hasOwn(errors,error.name)) console.error(error)
        notice.textContent=Object.hasOwn(errors,error.name) ? errors[error.name] : '手势识别未能启动，请刷新网页或换用新版浏览器重试。'
      }
    },source)
  }
  toggle.onclick=()=>panel.inert ? open() : close()
  ui('endHands').onclick=close
  ui('instructions').onclick=()=>details(!panel.classList.contains('details'))
  for(const id of ['scan','local','wireless','usb']) {
    ui(id).onclick=()=>{if(ui(id).getAttribute('aria-pressed')!=='true') route(id)}
  }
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
    if(!stop) return direct ? displayCode() : connect()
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
