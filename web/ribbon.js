import * as T from 'three'
import { crownRadius } from './pine.js'

const tau = Math.PI * 2
const fabric = new T.MeshStandardMaterial({
  metalness: .52, roughness: .32, vertexColors: true, side: T.DoubleSide
})
const edge = new T.Color(0xffd379)
const wine = new T.Color(0xc20a23)
const champagne = new T.Color(0xffe6b7)

// The width vector follows a twist about the path tangent. A shallow
// convex cross section catches the light like folded satin.
export function satin(points, width, color, twist, steps = 160, guide = new T.Vector3(0,1,0)) {
  const path = new T.CatmullRomCurve3(points)
  const vertices = [], colors = [], faces = [], uv = []
  const across = [-1, -.93, -.91, -.58, 0, .58, .91, .93, 1]
  const n = across.length
  const tangent = new T.Vector3(), side = new T.Vector3(), normal = new T.Vector3()
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const center = path.getPoint(u)
    path.getTangent(u, tangent)
    side.copy(guide).projectOnPlane(tangent).normalize().applyAxisAngle(tangent, twist(u))
    normal.crossVectors(tangent, side)
    across.forEach((v, j) => {
      const p = center.clone().addScaledVector(side, width * .5 * v)
        .addScaledVector(normal, width * (.067 - .08 * v*v))
      vertices.push(p.x,p.y,p.z)
      const c = Math.abs(v) >= .93 ? edge : color
      colors.push(c.r,c.g,c.b)
      uv.push(u, (v+1)*.5)
      if (i && j) {
        const k = i*n + j
        faces.push(k-n-1,k-1,k, k-n-1,k,k-n)
      }
    })
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(faces)
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  return geometry
}

function sash(red) {
  const tight = [], loose = []
  const width = red ? .164 : .094
  const color = red ? wine : champagne
  for (let i = 0; i <= 210; i++) {
    const t = i / 210
    const a = tau * (t * 3.55 + (red ? .82 : .75))
    const y = 5.97 - 5.35*t + .12*Math.sin(2*a + .6)
    const r = crownRadius(y) + .14 + .05*Math.sin(3*a)
    tight.push(new T.Vector3(r*Math.sin(a), y, r*Math.cos(a)))

    const b = tau * (t * (red ? 1.65 : 2.3) + (red ? .04 : .26))
    const x = Math.sin(b) * (red ? 4.65 : 5.65)
    const wave = red ? .55*Math.sin(3*b) : .3*Math.sin(b + 1.9)
    loose.push(new T.Vector3(x, 5.03 - t*3.93 + .22*x + wave, 3.1*Math.cos(b)))
  }
  const geo = satin(tight, width, color, t => .32+.55*Math.sin(t*51)+.5*Math.sin(t*16), 480)
  const expanded = satin(loose, width, color, t => .2 + Math.sin(t*35) * 1.32 + t*6, 480)
  for (const k of ['position','normal']) geo.morphAttributes[k] = [expanded.attributes[k]]
  const strip = new T.Mesh(geo, fabric)
  strip.frustumCulled = false
  return strip
}

export function ribbons(scene) {
  const bands = [sash(true), sash(false)]
  const corners = []
  const layouts = [
    [[-8.8,4.89],[-6.28,5.33],[-5.19,5.77],[-4.51,6.43],[-3.46,8.75]],
    [[2.32,8.48],[4.07,6.83],[5.28,5.78],[6.4,5.47],[8.85,4.47]],
    [[-8.55,2.62],[-7.08,1.36],[-6.73,.2],[-4.3,-1.17],[-3.26,-2.98]],
    [[2.95,-2.76],[4.18,-1.09],[5.88,-.2],[7.01,.21],[9.5,.32]]
  ]
  layouts.forEach((path, i) => {
    const pts = path.map(([x,y],j) => new T.Vector3(x,y,-1.5 + Math.sin(j*1.6+i)*.65))
    const geo = satin(pts, i === 2 ? .21 : .3, i === 0 || i === 3 ? wine : champagne,
      t => 10*t + i*.75, 130, new T.Vector3(0,0,1))
    corners.push(new T.Mesh(geo, fabric))
  })
  scene.add(...bands, ...corners)
  return (progress, time, span, angle) => {
    bands.forEach((strip,i) => {
      strip.morphTargetInfluences[0] = progress
      strip.rotation.y = angle * (1 - progress) + Math.sin(time*.21 + i)*.1
      strip.scale.x = T.MathUtils.lerp(1, span/16, progress)
    })
    corners.forEach((strip,i) => {
      strip.visible = progress > 0 && span >= 11
      strip.scale.x = span / 16
      strip.position.x = (i % 2 ? 1 : -1) * span * .45 * (1-progress)
      strip.position.y = Math.sin(time*.55 + i)*.10
      strip.rotation.z = Math.sin(time*.3 + i)*.025
    })
  }
}
