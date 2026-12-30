import * as T from 'three'
import { flight, framing, landing, finale } from './flight.js'
import { comet, ripples } from './comet.js'
import { stardust } from './constellation.js'
import { lake, snowfall } from './lake.js'
import { greeting } from './greeting.js'
import { photoOrbs } from './orbs.js'
import { dress } from './ornaments.js'
import { yearArt } from './year-art.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export async function createStage(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.autoClear=false
  const camera=new T.PerspectiveCamera(24,1,.1,100)
  const art=new T.Scene()
  const world=new T.Group()
  const sky=new T.Scene()
  const layer=new T.Scene()
  const u={}
  for(const name of ['aspect','space','time','turn','angle','pixels','head','flare','warmth','waterline','opacity','span','lettering']) {
    u[name]={value:0}
  }
  u.shape={value:new T.Vector4(1,0,0,0)}
  u.dial={value:new T.Vector4(0,0,0,0)}
  const reflection=new T.WebGLRenderTarget(2,2)
  sky.add(lake(u,reflection.texture))
  const [{words:text,write},atlas]=await Promise.all([greeting(u),new T.TextureLoader().loadAsync('winter.png')])
  const photos=photoOrbs(world,atlas,u)
  layer.add(snowfall(u),text)
  art.add(world)
  world.add(stardust(u),ripples(u))
  const fly=comet(world,u)
  const ornaments=dress(world,u)
  // This environment lives only on the GPU, unlike the photos and lettering.
  function lightRoom() {
    const pmrem=new T.PMREMGenerator(renderer)
    const room=new RoomEnvironment()
    art.environment=pmrem.fromScene(room,.035).texture
    room.dispose()
    pmrem.dispose()
  }
  lightRoom()
  canvas.addEventListener('webglcontextrestored',lightRoom)
  art.environmentIntensity=.46
  const key=new T.DirectionalLight(0xffe2b9,1.81)
  key.position.set(-5,6,4)
  const rim=new T.DirectionalLight(0xffe1a9,2.11)
  rim.position.set(4,1,-3)
  art.add(key,rim,new T.HemisphereLight(0xffedd8,0x9c623c,.49))
  const origin=new T.Vector3()
  let recap

  function fit(width,height,ratio) {
    camera.aspect=u.aspect.value=width/height
    renderer.setPixelRatio(Math.min(ratio,2,Math.sqrt(4000000/(width*height))))
    renderer.setSize(width,height,false)
    const h=Math.min(480,Math.floor(canvas.height/2))
    reflection.setSize(Math.round(h*camera.aspect),h)
  }

  function draw(seconds,turn=0,snow=1,weights=[1,0,0,0],orbitTime=seconds,space=1,year) {
    const f=flight(seconds)
    const frame=framing(camera.aspect,f.rise,space)
    u.space.value=space
    const {height,widthScale,heightScale,focus}=frame
    camera.position.set(0,focus+2.31,24)
    camera.lookAt(0,focus,0)
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(height/48.22))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    world.scale.set(widthScale,heightScale,widthScale)
    u.shape.value.fromArray(weights)
    u.time.value=seconds
    u.angle.value=turn+Math.max(0,orbitTime-landing)*.113
    u.turn.value=turn
    u.head.value=(seconds>=landing ? 1.06 : f.u)
    u.flare.value=f.flare
    u.warmth.value=f.warmth
    u.lettering.value=f.lettering
    u.span.value=camera.aspect*height/widthScale
    u.opacity.value=snow
    u.waterline.value=.5+.5*origin.set(0,0,0).project(camera).y
    const star=fly(f)
    const mix=year ? year.mix : 0
    if(year && !recap) {
      recap=yearArt(u)
      art.add(recap.feature)
      layer.add(recap.label)
    }
    recap?.update(year)
    ornaments(1-mix)
    photos.arrange(camera,frame,orbitTime,year)
    if(year) {
      const {y,radius,aspect,bloom,angle}=year
      u.dial.value.set(mix,y,radius,bloom)
      u.lettering.value*=1-mix
      u.opacity.value*=1-.81*mix
      u.waterline.value=T.MathUtils.lerp(u.waterline.value,.176+.169*bloom,mix)
      // Move the tree's own star along the clock, at the tip of its hand.
      const r=radius*.794
      const x=r*Math.sin(angle)/aspect, top=y-r*Math.cos(angle)-bloom*.19
      origin.set(2*x,1-2*top,0).unproject(camera).sub(camera.position)
      origin.multiplyScalar(21/-origin.z).add(camera.position)
      star.position.lerp(world.worldToLocal(origin),mix)
      const size=radius*height*.205*(1-bloom)
      star.scale.lerp(origin.set(size/widthScale,size/heightScale,size/widthScale),mix)
      star.visible=star.scale.x>.001
    } else u.dial.value.set(0,0,0,0)
    text.visible=u.lettering.value>0 && (u.shape.value.y<1 || space<1)
    u.pixels.value=reflection.height
    renderer.setRenderTarget(reflection)
    renderer.clear()
    renderer.render(art,camera)
    renderer.setRenderTarget(null)
    renderer.clear()
    u.pixels.value=canvas.height
    renderer.render(sky,camera)
    renderer.render(art,camera)
    renderer.render(layer,camera)
  }
  function start(seconds) {
    // Upload the later materials before the clock starts. Both draws run in
    // one task so only the intended first frame reaches the screen.
    if(seconds===0) draw(finale)
    draw(seconds)
  }
  return {renderer,fit,start,draw,photos,atlas,write}
}
