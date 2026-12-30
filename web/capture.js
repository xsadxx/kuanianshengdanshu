// The caller can cancel even while the browser's permission prompt is open.
export function capture(video,device,callbacks,source) {
  let stopped=false,worker,track,request,timeout
  let busy=false,started=false,paused=false,discard=false,aspect
  function stop() {
    if(stopped) return
    stopped=true
    clearTimeout(timeout)
    if(request!==undefined) video.cancelVideoFrameCallback(request)
    worker?.terminate()
    if(track) {
      track.onmute=track.onended=null
      track.stop()
    }
    video.srcObject=null
  }
  function fail(error) {
    if(stopped) return
    stop()
    callbacks.failed(error)
  }
  const expired=()=>fail(new DOMException('Camera frame timed out','TimeoutError'))
  function pause() {
    if(paused || stopped) return
    paused=true
    discard=busy
    callbacks.muted(true)
    if(started) {
      clearTimeout(timeout)
      timeout=setTimeout(expired,12000)
    }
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
    discard=false
    send(performance.now()).catch(fail)
  }
  function receive({data}) {
    if(stopped) return
    if(data.error) return fail(new Error(data.error))
    if(data.ready) {
      request=video.requestVideoFrameCallback(frame)
      return
    }
    busy=false
    if(track.muted || discard) return
    // Some virtual cameras stop delivering frames without firing mute or ended.
    clearTimeout(timeout)
    timeout=setTimeout(pause,3000)
    if(paused) {
      paused=false
      callbacks.muted(false)
    }
    // A loaded worker alone tells us nothing about a paused phone camera.
    if(!started) {
      started=true
      callbacks.ready()
    }
    callbacks.result(data,aspect)
  }
  async function start() {
    const videoOptions={width:{ideal:640},height:{ideal:480},frameRate:{ideal:30,max:30}}
    if(device) videoOptions.deviceId={exact:device}
    const stream=source || await navigator.mediaDevices.getUserMedia({audio:false,video:videoOptions})
    const [input]=stream.getVideoTracks()
    if(stopped) return input.stop()
    track=input
    const {deviceId}=track.getSettings()
    if(device && deviceId && deviceId!==device) throw new DOMException('Unexpected camera','OverconstrainedError')
    track.onended=()=>fail(new DOMException('Camera disconnected','NotFoundError'))
    track.onmute=pause
    video.srcObject=stream
    callbacks.connected(track)
    timeout=setTimeout(expired,20000)
    await video.play()
    if(stopped) return
    worker=new Worker('hand-worker.js',{type:'module'})
    worker.onmessage=receive
    worker.onerror=event=>fail(new Error(event.message))
  }
  start().catch(fail)
  return stop
}
