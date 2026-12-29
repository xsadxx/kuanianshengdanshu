// The caller can cancel even while the browser's permission prompt is open.
export function capture(video,device,callbacks) {
  let stopped=false,worker,track,request,timeout
  let busy=false,aspect
  function stop() {
    if(stopped) return
    stopped=true
    clearTimeout(timeout)
    if(request!==undefined) video.cancelVideoFrameCallback(request)
    worker?.terminate()
    track?.stop()
    video.srcObject=null
  }
  function fail(error) {
    if(stopped) return
    stop()
    callbacks.failed(error)
  }

  async function send(time) {
    const {videoWidth:w,videoHeight:h}=video
    aspect=w/h
    const scale=Math.min(1,720/Math.max(w,h))
    const image=await createImageBitmap(video,{resizeWidth:Math.round(w*scale),resizeHeight:Math.round(h*scale)})
    if(stopped) return image.close()
    worker.postMessage({image,time},[image])
  }
  function frame() {
    if(stopped) return
    request=video.requestVideoFrameCallback(frame)
    if(busy || track.muted || video.readyState<2) return
    busy=true
    send(performance.now()).catch(fail)
  }
  function receive({data}) {
    if(stopped) return
    if(data.error) return fail(new Error(data.error))
    if(data.ready) {
      clearTimeout(timeout)
      callbacks.ready()
      frame()
      return
    }
    busy=false
    if(!track.muted) callbacks.result(data,aspect)
  }
  async function start() {
    const videoOptions={width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}
    if(device) videoOptions.deviceId={exact:device}
    const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:videoOptions})
    const [input]=stream.getVideoTracks()
    if(stopped) return input.stop()
    track=input
    track.onended=()=>fail(new DOMException('Camera disconnected','NotFoundError'))
    track.onmute=()=>callbacks.muted(true)
    track.onunmute=()=>callbacks.muted(false)
    video.srcObject=stream
    callbacks.connected(track)
    await video.play()
    if(stopped) return
    worker=new Worker('hand-worker.js',{type:'module'})
    worker.onmessage=receive
    worker.onerror=event=>fail(new Error(event.message))
    timeout=setTimeout(()=>fail(new Error('Hand tracker startup timeout')),15000)
  }
  start().catch(fail)
  return stop
}
