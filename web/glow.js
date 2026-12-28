import * as T from 'three'
import { crownRadius } from './pine.js'

const tau = 2 * Math.PI

// Size is in world units. The inner pinprick, optical halo and little
// diffraction spikes share one quad, with no full-screen bloom filter.
export function glints(points, time, size, intensity = 1) {
  const rand = T.MathUtils.seededRandom
  const geometry = new T.BufferGeometry().setFromPoints(points)
  const data = []
  for (let i = 0; i < points.length; i++) {
    data.push(size * (.45 + .72 * rand()), rand() * tau, .65 + .8 * rand(), rand())
  }
  geometry.setAttribute('bulb', new T.Float32BufferAttribute(data, 4))
  const height = { value: 1 }
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time, height, intensity: { value: intensity } },
    vertexShader: `
      uniform float time, height;
      attribute vec4 bulb;
      varying vec3 v;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * p;
        float wave = .5 + .5*sin(time * bulb.z * 1.55 + bulb.y);
        gl_PointSize = max(2., height * projectionMatrix[1][1] * bulb.x * .5 / -p.z);
        v = vec3(wave, bulb.w, bulb.z);
      }`,
    fragmentShader: `
      uniform float intensity;
      varying vec3 v;
      void main() {
        vec2 uv = (gl_PointCoord - .5) * 2.;
        float d = length(uv);
        if (d > 1.) discard;
        float flare = pow(v.x, 6.) * smoothstep(.8,1.,v.y);
        float shine = (1.-smoothstep(.02,.09,d)) + exp(-d*10.)*.68 + exp(-d*4.)*.38;
        shine += flare * exp(-52.*min(abs(uv.x), abs(uv.y))) * exp(-3.*d);
        vec3 tint = mix(vec3(1.,.57,.19), vec3(1.,.94,.69), v.y);
        vec3 rgb = mix(tint, vec3(1.,.98,.88), 1.-smoothstep(.035,.14,d));
        gl_FragColor = vec4(rgb, intensity * shine * (.62 + .65*v.x + flare) * (1.-d*d));
      }`
  })
  const lights = new T.Points(geometry, material)
  const view = new T.Vector4()
  lights.onBeforeRender = renderer => { height.value = renderer.getCurrentViewport(view).w }
  lights.renderOrder = 5
  return lights
}

export function crownStar() {
  const star = new T.Group()
  const outline = new T.Shape()
  const points = []
  for (let i = 0; i < 16; i++) {
    const a = Math.PI / 2 + i * Math.PI / 8
    const r = i % 2 ? .113 : i % 4 ? .247 : i % 8 ? .358 : .419
    const v = new T.Vector2(Math.cos(a) * r, Math.sin(a) * r)
    points.push(v)
    if (i === 0) outline.moveTo(v.x, v.y)
    else outline.lineTo(v.x, v.y)
  }
  outline.closePath()
  const edge = new T.ExtrudeGeometry(outline, {
    depth: .05, bevelThickness: .015, bevelSize: .01, bevelSegments: 3
  })
  edge.center()
  star.add(new T.Mesh(edge, new T.MeshBasicMaterial({ color: 0xffedac })))
  const vertices = [], colors = []
  for (let i = 0; i < 16; i++) {
    const a = points[i], b = points[(i+1)%16]
    vertices.push(a.x,a.y,.04, b.x,b.y,.04, 0,0,.18)
    const c = new T.Color(i % 2 ? 0xffba45 : 0xffe894)
    colors.push(c.r,c.g,c.b, c.r,c.g,c.b, 1,.93,.56)
  }
  const facets = new T.BufferGeometry()
  facets.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  facets.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  star.add(new T.Mesh(facets, new T.MeshBasicMaterial({ vertexColors: true })))
  star.add(new T.Mesh(new T.TorusGeometry(.259,.009,6,96), new T.MeshBasicMaterial({color:0xffcf65})))
  star.position.y = 6.66
  return star
}

export function lightTree(tree, lamps, time) {
  tree.add(glints(lamps, time, .386, .94))
  const path = [], pearls = []
  // Thin gold wire, uneven scallops and individually flickering bulbs.
  for (let i = 0; i <= 640; i++) {
    const u = i / 640
    const a = tau * (u * 4.3 + .21)
    const y = 5.87 - 5.05 * u + (.085 + .178*u) * Math.cos(5 * a)
    const radius = crownRadius(y) + .129 + .052 * Math.sin(a * 4.1)
    const p = new T.Vector3(Math.sin(a) * radius, y, Math.cos(a) * radius)
    path.push(p)
    if (i % 4 === 0) pearls.push(p)
  }
  const curve = new T.CatmullRomCurve3(path)
  const wire = new T.Mesh(new T.TubeGeometry(curve, 720, .009, 5, false),
    new T.MeshBasicMaterial({ color: 0xffdc8a }))
  tree.add(wire, glints(curve.getSpacedPoints(330), time, .17, .37), glints(pearls, time, .52, .79))
  const star = crownStar()
  const halo = glints([new T.Vector3(0, 0, -.05)], time, 3.3, .92)
  const pin = glints([new T.Vector3(0, 0, .2)], time, .86, .85)
  star.add(halo,pin)
  return star
}
