import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { crownRadius } from './pine.js'
import { satin } from './ribbon.js'

const gold = 0xffc460, red = 0xc01021, evergreen = 0x0b614b
const tau = Math.PI * 2

function painted(geo, hex) {
  const color = new T.Color(hex)
  const rgb = new Float32Array(geo.attributes.position.count * 3)
  for (let i = 0; i < rgb.length; i += 3) color.toArray(rgb, i)
  geo.setAttribute('color', new T.BufferAttribute(rgb, 3))
  return geo.index ? geo.toNonIndexed() : geo
}

function parcel(paper, trim) {
  const parts = []
  const box = (w,h,d,y,c) => parts.push(painted(
    new RoundedBoxGeometry(w,h,d,2,.024).translate(0,y,0), c))
  box(.98,.72,.98,.36,paper)
  box(.99,.025,.99,.697,0x552917)
  box(1.03,.18,1.03,.80,paper)
  box(.15,.91,1.05,.458,trim)
  box(1.05,.92,.15,.465,trim)
  for (const side of [-1, 1]) {
    const loop = [[.02,.99,0],[.19,1.14,.01],[.38,1.16,.04],[.41,1.02,.05],
      [.25,.954,.05],[.02,.98,.035]]
    const tail = [[.035,.99,0],[.17,.96,.14],[.27,.923,.37],[.34,.90,.50],[.36,.72,.57]]
    for (const path of [loop,tail]) {
      const pts = path.map(([x,y,z]) => new T.Vector3(side*x,y,z))
      const ribbon = satin(pts,.125,new T.Color(trim),t => side * (.28+Math.sin(t*5)*.42),
        28,new T.Vector3(0,0,1))
      parts.push(ribbon.toNonIndexed())
    }
  }
  box(.18,.17,.19,.99,trim)
  const wrap = mergeGeometries(parts)
  const { position, color } = wrap.attributes
  for (let i=0; i<position.count; i++) {
    const y = position.getY(i)
    const shade = .42 + Math.min(.49, y*.62) - .23*Math.exp(-Math.abs(y-.68)*38)
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade)
  }
  return wrap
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

function candy() {
  const path = new T.CatmullRomCurve3([
    new T.Vector3(-.17,-.62,0),new T.Vector3(-.17,.12,0),new T.Vector3(-.16,.36,0),
    new T.Vector3(0,.52,0),new T.Vector3(.18,.46,0),new T.Vector3(.235,.31,0)
  ])
  const cane = painted(new T.TubeGeometry(path,120,.068,12,false),0xfff3dc)
  const { color, uv } = cane.attributes
  const scarlet = new T.Color(red)
  for (let i = 0; i < uv.count; i++) {
    if ((uv.getX(i)*10 + uv.getY(i))%1 < .45) color.setXYZ(i,scarlet.r,scarlet.g,scarlet.b)
  }
  return cane
}

function smallStar() {
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const angle = Math.PI/2 + i*Math.PI/5
    const r = i%2 ? .235 : .5
    const x = Math.cos(angle)*r, y = Math.sin(angle)*r
    if (i) shape.lineTo(x,y)
    else shape.moveTo(x,y)
  }
  shape.closePath()
  return painted(new T.ExtrudeGeometry(shape, {
    depth:.07, bevelSegments:2, bevelSize:.024, bevelThickness:.025
  }).center(),gold)
}

function batch(scene, geometry, count, metalness) {
  const material = new T.MeshStandardMaterial({
    vertexColors:true, metalness, roughness:metalness > .6 ? .2 : .36, side:T.DoubleSide
  })
  const mesh = new T.InstancedMesh(geometry, material, count)
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  scene.add(mesh)
  return mesh
}

export function decorations(scene) {
  const rand = T.MathUtils.seededRandom
  rand(1225)
  const objects = []
  const sets = [
    [ball(red),25,.67,.232], [ball(gold),42,.77,.164], [ball(evergreen),16,.68,.20],
    [ball(0xffedd0),18,.48,.127], [bell(),12,.72,.315], [candy(),12,.15,.31],
    [smallStar(),11,.56,.245], [painted(new T.OctahedronGeometry(.51).scale(.76,1.44,1),0xd2f7fa),12,.5,.25]
  ]
  for (const [geometry,count,metal,size] of sets) {
    const mesh = batch(scene,geometry,count,metal)
    for (let i=0; i<count; i++) {
      const index = objects.length
      const phi = i*2.4 + size*72
      const y = .57 + (i + rand()*.48)/count * 5.31
      const r = crownRadius(y) + .012 + rand()*.072
      const a = index * 2.4
      const ring = .68 + rand()*.31
      const x = Math.cos(a) * ring
      objects.push({
        mesh, i, angle:phi, r, y, z:rand()*5-3,
        size:size*(.72+.56*rand())*(1.13-y*.07),
        turn:(rand()-.5)*.91,
        x, height:3.63 + Math.sin(a)*ring*3.52,
      })
    }
  }
  const layout = [
    // paper, ribbon, size, floor x/z, floating x fraction, height, depth
    [red,gold,.84, -2.63,.15, -.87,4.83,-.5],
    [evergreen,gold,.69, -1.86,1.05, -.26,6.63,-1.1],
    [0xffda92,red,.62, -3.09,1.04, -.9,1.69,1],
    [red,gold,.51, -2.48,1.56, -.63,.48,1.55],
    [red,gold,.76, 2.15,.57, .265,6.75,-.5],
    [evergreen,gold,.81, 2.97,.26, .91,1.76,.3],
    [0xecbd77,red,.73, 2.74,1.37, .64,.47,1.8],
    [0xffde99,red,.53, 1.60,1.69, .90,4.88,-1]
  ]
  const gifts = layout.map(([paper,trim,size,x,z,fx,fy,fz]) => ({
    mesh:new T.Mesh(parcel(paper, trim),new T.MeshStandardMaterial({
      metalness:.29, roughness:.44, side:T.DoubleSide, vertexColors:true, envMapIntensity:.42
    })), size,x,z,fx,fy,fz
  }))
  scene.add(...gifts.map(g=>g.mesh))
  const shadow = new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      transparent:true, depthWrite:false, uniforms: { opacity:{ value:1 } },
      vertexShader:`
        varying vec2 v;
        void main() {
          v = uv-.5;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 v;
        uniform float opacity;
        void main() {
          float d = length(max(abs(v)-.14,0.));
          gl_FragColor = vec4(.015,.08,.067,opacity*.85*exp(-55.*d*d));
        }`
    }),gifts.length)
  shadow.frustumCulled = false
  shadow.layers.set(1)
  shadow.renderOrder = 6
  scene.add(shadow)
  const pose = new T.Object3D()
  const mix = T.MathUtils.lerp
  return (spread,time,span,angle) => {
    const edge = span*.5
    const scale = Math.min(1,span/14)
    for (const item of objects) {
      const {mesh,i,r,y,x,z,height,size,turn} = item
      const a = angle + item.angle
      const wave = Math.sin(time*.68 + item.angle)
      pose.position.set(
        mix(r*Math.sin(a), x*edge*.95 + wave*.115,spread),
        mix(y, height + wave*.11,spread),
        mix(r*Math.cos(a),z,spread))
      pose.scale.setScalar(size*mix(1,scale,spread))
      pose.rotation.set(.13*wave,(a*.8)*(1-spread) + .39*wave,turn + .08*wave)
      pose.updateMatrix()
      mesh.setMatrixAt(i,pose.matrix)
    }
    for (const o of objects) if (o.i === 0) o.mesh.instanceMatrix.needsUpdate = true
    shadow.material.uniforms.opacity.value = 1-spread
    gifts.forEach(({mesh,size,x,z,fx,fy,fz},i)=>{
      const wave = Math.sin(time*.83 + i*1.79)
      const base = Math.min(1,span/8)
      mesh.position.set(mix(x*base,fx*edge*(1-fz/23.5),spread),spread*(fy+.12*wave),mix(z,fz,spread))
      mesh.scale.setScalar(size*mix(Math.min(1,span/8),scale,spread))
      mesh.rotation.set(-.24*spread,Math.sin(i*13.75+4)*.55+.26*wave*spread,.15*wave*spread)
      pose.position.set(x*base,.002,z)
      pose.rotation.set(0,mesh.rotation.y,0)
      pose.scale.setScalar(2.5*size*base)
      pose.updateMatrix()
      shadow.setMatrixAt(i,pose.matrix)
    })
    shadow.instanceMatrix.needsUpdate = true
  }
}
