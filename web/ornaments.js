import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { tau } from './flight.js'

const gold = 0xffce78, red = 0xbf0826, evergreen = 0x006349

function painted(geo, hex) {
  const color = new T.Color(hex)
  const rgb = new Float32Array(geo.attributes.position.count * 3)
  for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i)
  geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
  return geo.index ? geo.toNonIndexed() : geo
}

function ball(color) {
  return mergeGeometries([
    painted(new T.SphereGeometry(.49, 24, 16), color),
    painted(new T.CylinderGeometry(.104,.14,.12,12).translate(0,.514,0),gold),
    painted(new T.TorusGeometry(.08,.016,6,12).translate(0,.63,0),gold)
  ])
}

function bell() {
  const profile = [[.012,.46],[.16,.415],[.235,.34],[.285,.2],[.318,-.15],[.415,-.295],
    [.45,-.32],[.45,-.365],[.424,-.374],[.36,-.29],[.18,.15],[.01,.22]]
  return mergeGeometries([
    painted(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),28),gold),
    painted(new T.TorusGeometry(.096,.032,7,18).translate(0,.5,0),gold),
    painted(new T.SphereGeometry(.11,12,8).translate(0,-.386,0),0xe79037),
    painted(new T.TorusGeometry(.327,.022,6,24).rotateX(Math.PI/2).translate(0,-.15,0),0xffe79a)
  ])
}

function bow(color) {
  const loops=[]
  for (const side of [-1,1]) {
    const path=new T.CatmullRomCurve3([
      new T.Vector3(0,.39,0),new T.Vector3(.16*side,.56,0),
      new T.Vector3(.29*side,.54,0),new T.Vector3(.22*side,.43,0),
      new T.Vector3(0,.39,0)
    ])
    loops.push(painted(new T.TubeGeometry(path,22,.033,6),color))
  }
  loops.push(painted(new T.SphereGeometry(.079,12,8).translate(0,.414,0),color))
  return mergeGeometries(loops)
}

function gift(color) {
  return mergeGeometries([
    painted(new T.BoxGeometry(.72,.63,.72),color),
    painted(new T.BoxGeometry(.79,.136,.79).translate(0,.295,0),color),
    painted(new T.BoxGeometry(.123,.68,.8).translate(0,.029,0),gold),
    painted(new T.BoxGeometry(.8,.685,.123).translate(0,.029,0),gold),
    bow(gold)
  ])
}

export function dress(world,uniforms) {
  const pose=new T.Object3D(), color=new T.Color()
  const sets=[
    [ball(red),17,.245,.61],[ball(evergreen),11,.208,.61],[ball(gold),26,.142,.79],
    [bell(),7,.308,.68],[gift(red),4,.415,.46],[gift(evergreen),3,.385,.53]
  ]
  const groups=sets.map(([geometry,count,size,metalness])=>{
    const material=new T.MeshStandardMaterial({vertexColors:true,metalness,roughness:.225})
    const mesh=new T.InstancedMesh(geometry,material,count)
    mesh.frustumCulled=false
    world.add(mesh)
    return {mesh,size}
  })
  return (presence=1)=>{
    const {shape,time,angle,warmth,turn}=uniforms
    const w=shape.value
    for (const {mesh,size} of groups) {
      mesh.visible=presence>0 && warmth.value>0 && w.x+w.z>.001
      if(!mesh.visible) continue
      for(let i=0;i<mesh.count;i++) {
        const f=(i+.6)/mesh.count
        const y=.48+f*(size>.35?4.22:5.16)
        const a=i*2.4+size*98+angle.value
        const r=(2.47+.12*Math.sin(i*6.8))*(1-(y-.44)/6.18)**.87
        const g=tau*f+size*91+angle.value*.37+turn.value*.63
        const radius=2.29+.39*Math.cos(7*i+size*99)
        const flight=w.y*(w.x+w.z)
        const reach=w.x*r+flight*(6+2*Math.cos(i))
        pose.position.set(reach*Math.sin(a)+w.z*radius*Math.sin(g),
          w.x*y+w.z*(3.37+radius*Math.cos(g))+flight*(y+2.8),
          reach*Math.cos(a)+.36*w.z)
        const near=1-w.x*(1-T.MathUtils.smoothstep(Math.cos(a),-.32,.56))
        const reveal=T.MathUtils.smoothstep(warmth.value,.73-.14*y,.95-.14*y)
        const scale=size*reveal*(w.x+.77*w.z)*(.41+.52*near)*(1.07-f*.31)
        pose.scale.setScalar(scale*presence)
        pose.rotation.set(.16, a+.55, .24*Math.sin(i*4.4+time.value*.71))
        pose.updateMatrix()
        mesh.setMatrixAt(i,pose.matrix)
        mesh.setColorAt(i,color.setScalar(.09+near*.86))
      }
      mesh.instanceMatrix.needsUpdate=true
      mesh.instanceColor.needsUpdate=true
    }
  }
}
