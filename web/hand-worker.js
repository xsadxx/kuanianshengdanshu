// Detection is synchronous. Only one transferred bitmap is in flight at a time.
async function start() {
  const { FilesetResolver, HandLandmarker }=await import('./vision/vision_bundle.mjs')
  const files=await FilesetResolver.forVisionTasks(new URL('./vision',self.location.href).href,true)
  const tracker=await HandLandmarker.createFromOptions(files,{
    baseOptions:{modelAssetPath:'hand_landmarker.task',delegate:'CPU'},
    runningMode:'VIDEO',numHands:2,
    minHandDetectionConfidence:.55,minHandPresenceConfidence:.55,minTrackingConfidence:.5
  })
  self.onmessage=({data:{image,time}})=>{
    const start=performance.now()
    try {
      const {landmarks,worldLandmarks}=tracker.detectForVideo(image,time)
      self.postMessage({landmarks,worldLandmarks,time,inference:performance.now()-start})
    } finally {
      image.close()
    }
  }
  self.postMessage({ready:true})
}

start().catch(error=>self.postMessage({error:error.message}))
