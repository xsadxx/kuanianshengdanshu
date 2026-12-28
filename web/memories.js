import * as T from 'three'

// Atlas tile, horizontal screen fraction, height, width, roll and distance.
// Place prints in staggered rows, leaving the crown, cabins and star visible.
const layout = [
  [4, -.718, 4.24, 1.05, .08, 2.5],
  [0, -.434, 4.66, 1.52, -.045, 3.4],
  [9, -.592, 2.98, 1.29, .055, 3.6],
  [8, -.698, 1.56, 1.25, -.12, 2.8],
  [6, -.302, 2.11, 1.05, .11, 3.8],
  [5, .127, 2.37, 1.58, -.125, 4.8],
  [2, .421, 5.08, 1.42, -.09, 3.5],
  [3, .706, 4.26, 1.06, .056, 1.7],
  [11,.644, 3.06, 1.28, -.064, 3.6],
  [7, .76, 1.79, 1.15, .072, 3.2],
  [1, .417, 1.37, 1.24, .103, 4.0],
  [10,.364, 3.57, 1.02, .11, 3.9]
]

function printGeometry(tile, photo) {
  const g = new T.PlaneGeometry(photo ? .895 : 1, photo ? .637 : .824, 22, 4)
  const { position, uv } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i)
    position.setXYZ(i, x, y + (photo ? .039 : 0), .18*x*x + .085*x*y + (photo ? .004 : 0))
    if (photo) {
      const u = .023 + .954 * uv.getX(i)
      const v = .11 + .78 * uv.getY(i)
      uv.setXY(i, (tile % 4 + u)/4, (2 - Math.floor(tile/4) + v)/3)
    }
  }
  g.computeVertexNormals()
  return g
}

export function memories(scene, atlas) {
  atlas.colorSpace = T.SRGBColorSpace
  atlas.anisotropy = 4
  const paper = new T.MeshStandardMaterial({ color:0xfffaf4, roughness:.82, side:T.DoubleSide })
  const ink = new T.MeshBasicMaterial({ map:atlas })
  const border = printGeometry(0,false)
  const prints = layout.map(([tile,x,y,size,angle,z]) => {
    const card = new T.Group()
    card.add(new T.Mesh(border,paper),new T.Mesh(printGeometry(tile,true),ink))
    scene.add(card)
    return { card,x,y,size,angle,z }
  })
  return (progress,time,span) => {
    const scale = Math.min(1.12,span/15)
    prints.forEach(({card,x,y,size,angle,z},i) => {
      card.visible = progress > 0
      if (!card.visible) return
      const wave = Math.sin(time*.47+i*1.75)
      const depth = 1-z/23.5
      card.position.set(
        (x*span*.5 + .09*wave)*depth*progress,
        2.97 + (y-2.97 + Math.cos(time*.66+i)*.092)*depth*progress,
        z*progress
      )
      card.rotation.set(.10*wave, -.24*x + .20*wave + (1-progress)*1.32, angle+.05*wave)
      card.scale.setScalar(scale*size*depth*progress)
    })
  }
}
