import * as T from 'three'

const up = new T.Vector3(0, 1, 0)
const forward = new T.Vector3(0, 0, 1)
const tau = Math.PI * 2

export function crownRadius(y) {
  return 2.43 * Math.pow(Math.max(0, (6.18 - y) / 5.86), .92)
}

// Local +Z is the growth direction. The needles point outwards, then curve
// towards the end of the shoot. Bake variations once for all instances.
function shootGeometry() {
  const vertices = [], colors = []
  const rand = T.MathUtils.seededRandom
  const tint = new T.Color()
  function vertex(x, y, z, color, light) {
    vertices.push(x, y, z)
    colors.push(color.r * light, color.g * light, color.b * light)
  }
  for (let i = 0; i < 92; i++) {
    const t = i / 92
    const angle = i * 2.40 + .7 * rand()
    const x = Math.cos(angle), y = Math.sin(angle)
    const length = (.18 + rand() * .19) * (1 - .6 * t ** 4)
    const width = .011 + .011 * rand()
    const z = t * .93
    const tip = Math.min(1.19, z + length * (.48 + .35 * t + .25 * rand()))
    const dy = length * (.66 * y + .23)
    const dx = x * length * (1 - .48 * t)
    const hx = .15 * t * t
    const bright = .42 + .6 * rand() + .3 * y + .2 * t
    const ice = y > -.17 && rand() < .32
    tint.setHex(ice ? 0xddeeff : (rand() > .55 ? 0x31746a : 0x16645e))
    const leaf = (along, side, lit) => vertex(
      dx * along - width * y * side, hx + dy * along + width * x * side + .045 * along * along,
      z + (tip - z) * along, tint, bright * lit
    )
    leaf(0, 0, .05)
    leaf(.58, 1, .61)
    leaf(.58, -1, .47)
    leaf(.58, -1, .47)
    leaf(.58, 1, .61)
    leaf(1, 0, 1.95)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geometry
}

export function createPine() {
  const tree = new T.Group()
  const rand = T.MathUtils.seededRandom
  rand(251225)
  const shoots = [], wood = [], lamps = []
  const pose = new T.Object3D()
  const tint = new T.Color()

  function addShoot(origin, direction, size, light) {
    pose.position.copy(origin)
    pose.quaternion.setFromUnitVectors(forward, direction.normalize())
    pose.rotateZ((rand() - .5) * 1.8)
    pose.scale.setScalar(size)
    pose.updateMatrix()
    shoots.push({ matrix: pose.matrix.clone(), light, mint: rand() })
  }

  function stem(from, to, radius) {
    pose.position.lerpVectors(from, to, .5)
    pose.quaternion.setFromUnitVectors(up, to.clone().sub(from).normalize())
    pose.scale.set(radius, from.distanceTo(to), radius)
    pose.updateMatrix()
    wood.push(pose.matrix.clone())
  }

  // Each whorl has a different azimuth. The inner branches droop under
  // their weight while the tips of the new shoots turn back up.
  stem(new T.Vector3(), new T.Vector3(0, 6.1, 0), .155)
  for (let layer = 0; layer < 24; layer++) {
    const h = layer / 24
    const count = Math.round(16 - 10 * h)
    for (let b = 0; b < count; b++) {
      const a = (b + rand() * .45) / count * tau + layer * 2.4
      const radial = new T.Vector3(Math.cos(a), 0, Math.sin(a))
      const side = new T.Vector3(-radial.z, 0, radial.x)
      const y = .39 + 5.62 * h + .17 * rand()
      const radius = crownRadius(y) * (.8 + .16 * rand())
      const drop = radius * (.24 + .15 * rand())
      const bend = .26 * (rand() - .5)
      const point = t => radial.clone().multiplyScalar(t * radius)
        .addScaledVector(side, bend * t * t)
        .setY(y + drop * (1 - t) - .10 * Math.sin(t * Math.PI) + .09 * t ** 5)
      const n = 4 + Math.floor(8 * radius)
      let previous = point(0)
      for (let i = 0; i < n; i++) {
        const t = (i + rand() * .4) / n
        const p = point(t)
        if (i % 4 === 3 || i === n - 1) {
          stem(previous, p, .009 + .011 * (1 - t))
          previous = p
        }
        const size = (.16 + .16 * Math.sqrt(radius)) * (.78 + .45 * rand())
        const light = (.06 + .87 * t ** 2) * (.65 + .7 * rand())
        const dir = radial.clone().multiplyScalar(.4 + t ** 2)
          .addScaledVector(side, (i % 2 ? 1 : -1) * (.68 + .34 * rand()))
          .setY(rand() * .86 - .21 + .35 * h)
        addShoot(p, dir, size, light)
        if (i % 2 === 0) {
          const tip = p.clone().addScaledVector(dir, size * .52)
          addShoot(tip, radial.clone().setY(.3 + .55 * rand()), size * .67, light * 1.17)
          if (t > .53 && rand() < .47) {
            lamps.push(tip.clone().addScaledVector(radial, .2 + .11 * rand()))
          }
        }
      }
      addShoot(point(.97), radial.clone().setY(.32 + .5 * rand()), .17 + .06 * rand(), 1.15)
    }
  }
  for (let i = 0; i < 18; i++) {
    addShoot(new T.Vector3(0, 5.67 + i * .026, 0),
      new T.Vector3(Math.sin(i * 2.4), 1.7, Math.cos(i * 2.4)), .25, 1)
  }
  const leaves = new T.InstancedMesh(shootGeometry(), new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide
  }), shoots.length)
  shoots.forEach(({ matrix, light, mint }, i) => {
    leaves.setMatrixAt(i, matrix)
    leaves.setColorAt(i, tint.setRGB(.76 + mint * .7, .78 + mint * .25, .58 + mint * .56).multiplyScalar(light))
  })
  const stems = new T.InstancedMesh(new T.CylinderGeometry(.48, 1, 1, 7),
    new T.MeshStandardMaterial({ color: 0x44271a }), wood.length)
  wood.forEach((m, i) => stems.setMatrixAt(i, m))
  tree.add(stems, leaves)
  return { tree, lamps }
}
