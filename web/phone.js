// The sender can push frames but cannot read any pictures back from the PC.
export function phoneCamera(show,connect,failed) {
  const abort=new AbortController()
  let owner,stream
  function close() {
    abort.abort()
    if(stream) stream.getTracks().forEach(t=>t.stop())
    if(owner) {
      fetch('/pair/close',{method:'POST',headers:{'X-Pair':owner},keepalive:true}).catch(()=>{})
      owner=undefined
    }
  }
  async function receive() {
    const share=new URLSearchParams(location.search).get('sharecode')
    const opening=await fetch('/pair/open'+(share?'?sharecode='+encodeURIComponent(share):''),{method:'POST',headers:{'X-Pair':'open'}})
    if(!opening.ok) throw Error(opening.status===503 ? '无法生成配对码，请稍后刷新重试' : '配对服务暂时不可用，请稍后刷新重试')
    const data=await opening.json()
    owner=data.owner
    if(abort.signal.aborted) return close()
    show('waiting',data)
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false})
    let state='waiting'
    while(!abort.signal.aborted) {
      const res=await fetch('/pair/next',{method:'POST',headers:{'X-Pair':owner},signal:abort.signal})
      if(res.status===204) {
        const next=res.headers.get('X-Status')
        if(next!==state && !stream) show(next,data)
        state=next
        continue
      }
      if(!res.ok) throw Error(stream ? '手机已断开，请重新扫码' : '配对码已失效，请刷新后重新扫码')
      const frame=await createImageBitmap(await res.blob())
      if(abort.signal.aborted) {frame.close();return}
      if(canvas.width!==frame.width || canvas.height!==frame.height) {
        canvas.width=frame.width
        canvas.height=frame.height
      }
      ctx.drawImage(frame,0,0)
      frame.close()
      if(!stream) {
        stream=canvas.captureStream(0)
        connect(stream)
      }
      stream.getVideoTracks()[0].requestFrame()
    }
  }
  receive().catch(error=>{
    if(abort.signal.aborted) return
    close()
    failed(error.name==='Error' ? error.message : '未能接收手机画面，请检查网络并重新扫码')
  })
  return close
}
