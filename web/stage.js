import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { createPine } from './pine.js'
import { lightTree } from './glow.js'
import { createSnow, landscape, globeSnow } from './atmosphere.js'
import { dress } from './ornaments.js'
import { glassDome, plinth, snowbank } from './globe.js'
import { mailTrain } from './railway.js'
import { village } from './hamlet.js'

export async function createStage(canvas) {
  const night = await new T.TextureLoader().loadAsync('alpine.png')
  const renderer = new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(24,1,.1,100)
  camera.position.set(0,5.65,23.5)
  camera.lookAt(0,2.98,0)
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  scene.environment = pmrem.fromScene(room,.04).texture
  scene.environmentIntensity = .48
  pmrem.dispose()
  room.dispose()
  const key = new T.DirectionalLight(0xffe0b2,1.92)
  key.position.set(-5,7,6)
  key.target.position.y=2.15
  key.castShadow = true
  Object.assign(key.shadow.camera,{left:-3.6,right:3.6,top:3.6,bottom:-3.6,far:18})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(1024,1024)
  key.shadow.normalBias=.009
  key.shadow.bias=-.00035
  scene.add(key.target)
  const rim = new T.DirectionalLight(0xadcfff,2.28)
  rim.position.set(3,4,-5)
  scene.add(key,rim,new T.HemisphereLight(0xd5e2ff,0x9c967b,.76))
  const time = {value:0}, aspect = {value:1}, opacity = {value:1}
  const world = new T.Group()
  scene.add(world,landscape(night,aspect),glassDome(night),plinth(),createSnow(time,opacity))
  const {tree,lamps} = createPine()
  const star = lightTree(tree,lamps,time)
  tree.position.set(0,1.41,0)
  tree.scale.set(.68,.743,.68)
  dress(tree)
  star.position.y = 6.36
  const run = mailTrain(world,time)
  village(world,time)
  world.traverse(part=>{
    if (part.isMesh) part.castShadow = part.receiveShadow = true
  })
  const ground = snowbank()
  ground.traverse(part=>{part.receiveShadow=true})
  // A single low-poly shadow caster avoids an extra million needle
  // triangles for a shadow that is only visible on the snow below.
  const shade = new T.Mesh(new T.ConeGeometry(1.37,4.06,16),
    new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
  shade.position.y=3.92
  shade.castShadow=true
  world.add(tree,ground,shade)
  scene.add(star,globeSnow(time,opacity))

  function fit(width,height,ratio) {
    aspect.value = camera.aspect = width/height
    const viewHeight = Math.max(10.12,8.2/camera.aspect)
    camera.fov = T.MathUtils.radToDeg(2*Math.atan(viewHeight/(2*23.65)))
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(ratio,2,Math.sqrt(4000000/(width*height))))
    renderer.setSize(width,height,false)
  }

  function draw(seconds,angle,snow) {
    time.value = seconds
    opacity.value = snow
    world.rotation.y = angle
    tree.rotation.y = seconds*.055
    star.rotation.y = Math.sin(seconds*.64)*.44
    run()
    renderer.render(scene,camera)
  }
  return { fit,draw,renderer,scene,get span(){return Math.max(8.2,10.12*camera.aspect)} }
}
