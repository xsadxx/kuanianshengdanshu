import * as T from 'three'
import { Miniature, frost, ink, lamp, brass, enamel } from './miniature.js'
import { glints } from './glow.js'
import { sill } from './globe.js'

function cottage(wall) {
  const m = new Miniature()
  const shape = new T.Shape()
  shape.moveTo(-.396,0)
  shape.lineTo(.396,0)
  shape.lineTo(.396,.65)
  shape.lineTo(0,1.08)
  shape.lineTo(-.396,.65)
  shape.closePath()
  const gable = new T.ExtrudeGeometry(shape,{depth:.456,bevelEnabled:false})
  m.add(gable,wall,0,0,-.228)
  for (const dir of [-1,1]) {
    m.box(0x422536,dir*.225,.848,0,.694,.091,.59,-dir*.83)
    m.box(frost,dir*.224,.904,0,.718,.089,.64,-dir*.83)
    m.box(0x603931,dir*.248,.405,.237,.188,.217,.039)
    m.box(lamp,dir*.248,.405,.261,.145,.177,.016)
    m.box(ink,dir*.248,.405,.272,.018,.18,.01)
    m.box(ink,dir*.248,.405,.272,.15,.015,.01)
    m.box(frost,dir*.248,.29,.265,.20,.032,.068)
    m.box(lamp,.4*dir,.405,0,.014,.18,.164)
    m.box(ink,.41*dir,.405,0,.012,.18,.018)
    m.box(ink,.41*dir,.405,0,.012,.015,.166)
  }
  m.box(0x794137,.207,.929,-.095,.12,.435,.135)
  m.box(frost,.207,1.15,-.095,.158,.055,.156)
  m.box(0x432535,0,.31,.243,.187,.44,.05)
  m.box(lamp,0,.417,.272,.111,.147,.016)
  m.box(frost,0,.526,.286,.238,.043,.13)
  m.add(new T.CylinderGeometry(.069,.069,.045,18).rotateX(Math.PI/2),lamp,0,.797,.24)
  return m.build()
}

function postbox() {
  const m = new Miniature()
  m.cylinder(ink,0,.106,0,.178,.212)
  m.cylinder(enamel,0,.497,0,.16,.65)
  m.cylinder(brass,0,.231,0,.166,.03)
  m.cylinder(enamel,0,.823,0,.193,.094)
  m.cylinder(brass,0,.795,0,.191,.027)
  m.add(new T.SphereGeometry(.185,20,12).scale(1,.46,1),frost,0,.875,0)
  m.box(ink,0,.652,.153,.21,.065,.039)
  m.box(brass,0,.468,.155,.148,.141,.016)
  m.box(frost,0,.468,.168,.123,.108,.015)
  return m.build()
}

function lantern() {
  const m = new Miniature()
  m.cylinder(ink,0,.53,0,.034,.985,.024)
  m.cylinder(brass,0,1,0,.084,.044)
  m.cylinder(lamp,0,1.128,0,.075,.216,.109)
  m.cylinder(ink,0,1.268,0,.145,.117,.013)
  m.cylinder(frost,0,1.314,0,.111,.089,.01)
  for (const d of [-1,1]) m.box(ink,d*.082,1.123,.055,.016,.22,.016,-d*.125)
  return m.build()
}

export function village(world,time) {
  const lights = []
  function place(item,a,r,scale,turn) {
    item.rotation.y = a+turn
    item.position.set(Math.sin(a)*r,sill+.033,Math.cos(a)*r)
    item.scale.setScalar(scale)
    world.add(item)
    return p=>lights.push(item.localToWorld(new T.Vector3(...p)))
  }
  for (const [a,color,scale,turn] of [
    [-1.19,0x992c25,1.02,.61],[.97,0xe0a857,.86,-.53],[1.59,0x80363a,.64,-.38],
    [-2.19,0x315579,.88,.09],[2.46,0xb33634,1,.21],[2.97,0xcd934a,.68,-.24]
  ]) {
    const glow = place(cottage(color),a,1.79,scale,turn)
    glow([-.248,.4,.31])
    glow([.248,.4,.31])
    glow([0,.798,.28])
  }
  place(postbox(),-.43,1.86,.91,.22)
  for (const a of [-1.59,-.69,.55,1.94,3.42]) {
    const glow = place(lantern(),a,1.91,.84,0)
    glow([0,1.13,.115])
  }
  const rand = T.MathUtils.seededRandom
  rand(2512)
  const snow = new Miniature()
  for (let i=0;i<83;i++) {
    const a = i*2.4, r=1.75+rand()*.24
    snow.add(new T.SphereGeometry(.11+.09*rand(),10,6).scale(1,.62,1),
      frost,r*Math.sin(a),sill+.061,r*Math.cos(a))
  }
  world.add(snow.build(),glints(lights,time,.85,1.33))
}
