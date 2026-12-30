const phone=/one\s*plus|一加|connected camera|phone link|连接的相机|移动设备/i
const webcam=/android webcam|droidcam|iriun|camo camera/i
const usb=/\b(usb|uvc)\b/i

// A retry keeps the original deviceId constraint even if labels disappear.
export function reconnectStatus(devices,id) {
  if(!id) return {enabled:false,state:'无法确认原相机，请重新选择'}
  const inputs=devices.filter(d=>d.kind==='videoinput')
  if(inputs.some(d=>d.deviceId===id)) return {enabled:true,found:true,state:'已检测到原相机'}
  if(inputs.some(d=>!d.deviceId)) return {enabled:true,state:'需重新授权原相机'}
  return {enabled:false,state:'等待原相机接入'}
}

// Names and IDs may be withheld before the browser grants camera access.
// A device name helps choose an input. Only a processed frame confirms video.
export function cameraChoices(devices,choice,wired) {
  const inputs=devices.filter(d=>d.kind==='videoinput')
  const sources=inputs.filter(d=>d.deviceId)
  if(!sources.length) return {sources,state:inputs.length ? '授权后可选择相机' : '暂未检测到摄像头'}
  const find=pattern=>sources.find(d=>pattern.test(d.label))
  const preferred=wired ? find(webcam) || find(usb) : find(phone)
  const selected=sources.find(d=>d.deviceId===choice) || preferred || find(phone) || find(webcam) ||
    sources.find(d=>!/OBS Virtual Camera/i.test(d.label)) || sources[0]
  let state='发现 '+sources.length+' 个摄像头'
  if(!selected.label) state='授权后可查看名称'
  else if(phone.test(selected.label)) state='发现手机相机'
  else if(/OBS Virtual Camera/i.test(selected.label)) state='已选择 OBS 虚拟相机'
  return {sources,selected,state}
}
