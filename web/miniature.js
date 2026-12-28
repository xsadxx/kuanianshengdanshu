import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const brass = 0xffba55
export const enamel = 0x96102a
export const ink = 0x0b1728
export const frost = 0xc1d4ef
export const lamp = 0xffcd6a

const surfaces = {
  lacquer: new T.MeshStandardMaterial({vertexColors:true,roughness:.42,metalness:.23}),
  metal: new T.MeshStandardMaterial({vertexColors:true,roughness:.24,metalness:.78}),
  light: new T.MeshBasicMaterial({vertexColors:true})
}

// Merge the tiny static parts by finish before uploading to the GPU.
export class Miniature {
  parts = {lacquer:[], metal:[], light:[]}

  add(geometry,color,x,y,z) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.translate(x,y,z)
    const tint = new T.Color(color)
    const rgb = new Float32Array(g.attributes.position.count*3)
    for (let i=0; i<rgb.length; i+=3) tint.toArray(rgb,i)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    const kind = color === brass ? 'metal' : color === lamp ? 'light' : 'lacquer'
    this.parts[kind].push(g)
  }

  box(color,x,y,z,w,h,d,tilt=0) {
    this.add(new T.BoxGeometry(w,h,d).rotateZ(tilt),color,x,y,z)
  }

  cylinder(color,x,y,z,r,h,top=r) {
    this.add(new T.CylinderGeometry(top,r,h,20),color,x,y,z)
  }

  build() {
    const group = new T.Group()
    for (const [kind,parts] of Object.entries(this.parts)) {
      if (parts.length) group.add(new T.Mesh(mergeGeometries(parts),surfaces[kind]))
    }
    return group
  }
}
