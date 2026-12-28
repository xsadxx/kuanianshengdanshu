import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { crownRadius } from './pine.js'

const gold = 0xffc460, red = 0xc91625, evergreen = 0x0b4864
const tau = Math.PI * 2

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

export function dress(tree) {
  const rand = T.MathUtils.seededRandom
  rand(1225)
  const pose = new T.Object3D()
  const sets = [
    [ball(red),24,.62,.288], [ball(gold),32,.76,.196], [ball(evergreen),13,.69,.235],
    [ball(0xffedd0),20,.48,.15], [bell(),10,.72,.343], [candy(),9,.15,.345],
    [smallStar(),10,.56,.253]
  ]
  for (const [geometry,count,metalness,size] of sets) {
    const material = new T.MeshStandardMaterial({
      vertexColors:true,metalness,roughness:metalness > .6 ? .2 : .36
    })
    const mesh = new T.InstancedMesh(geometry,material,count)
    for (let i=0; i<count; i++) {
      const a = i*2.4 + size*132
      const y = .72 + (i + rand()*.48)/count * 5.06
      const r = crownRadius(y) + .012 + rand()*.082
      pose.position.set(r*Math.sin(a),y,r*Math.cos(a))
      pose.scale.setScalar(size*(.77+.43*rand())*(1.16-y*.07))
      pose.rotation.set(0,a,(rand()-.5)*.85)
      pose.updateMatrix()
      mesh.setMatrixAt(i,pose.matrix)
    }
    tree.add(mesh)
  }
}
