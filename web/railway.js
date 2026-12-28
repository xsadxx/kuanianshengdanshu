import * as T from 'three'
import { Miniature, brass, enamel, ink, frost, lamp } from './miniature.js'
import { sill } from './globe.js'
import { glints } from './glow.js'

const gaugeCenter = 2.343
const tau = 2*Math.PI
const wheelRadius = .122
const railTop = sill+.072
const speed = .19

function railway() {
  const line = new Miniature()
  for (const r of [gaugeCenter-.157,gaugeCenter+.157]) {
    line.add(new T.TorusGeometry(r,.024,8,192).rotateX(-Math.PI/2),brass,0,railTop-.024,0)
  }
  for (let i=0; i<86; i++) {
    const a = tau*i/86
    line.add(new T.BoxGeometry(.072,.035,.477).rotateY(a),0x552a24,
      gaugeCenter*Math.sin(a),sill+.023,gaugeCenter*Math.cos(a))
  }
  return line.build()
}

function locomotive(m) {
  // Brass hoops over a horizontal boiler, smokebox and a flared chimney.
  m.box(enamel,0,.319,0,1.24,.12,.49)
  m.box(brass,0,.378,0,1.24,.022,.51)
  m.add(new T.CylinderGeometry(.191,.191,.756,28).rotateZ(Math.PI/2),enamel,-.216,.553,0)
  m.add(new T.CylinderGeometry(.20,.20,.13,28).rotateZ(Math.PI/2),ink,-.539,.553,0)
  for (const x of [-.595,-.473,-.31,-.083,.091]) {
    m.add(new T.TorusGeometry(.197,.015,8,28).rotateY(Math.PI/2),brass,x,.553,0)
  }
  m.cylinder(ink,-.449,.819,0,.072,.241,.112)
  m.cylinder(brass,-.449,.931,0,.124,.049)
  m.cylinder(ink,-.449,.966,0,.111,.046)
  m.cylinder(brass,-.125,.756,0,.089,.105)
  m.add(new T.SphereGeometry(.09,16,10),brass,-.125,.797,0)
  m.box(enamel,.347,.61,0,.448,.565,.48)
  for (const s of [-1,1]) {
    m.box(brass,.347,.684,.245*s,.344,.26,.022)
    m.box(lamp,.347,.684,.258*s,.296,.218,.02)
    m.box(ink,.347,.684,.273*s,.022,.227,.012)
    m.box(brass,.347,.475,.249*s,.44,.022,.019)
    for (const z of [.108,.214]) m.box(ink,-.596,.188,z*s,.1,.11,.052)
  }
  m.box(ink,.347,.904,0,.568,.067,.608)
  m.box(frost,.347,.948,0,.54,.033,.59)
  m.box(brass,.347,.87,0,.57,.028,.61)
  m.add(new T.SphereGeometry(.107,16,12),brass,-.615,.577,0)
  m.add(new T.SphereGeometry(.082,16,12),lamp,-.663,.577,0)
  m.box(enamel,-.65,.17,0,.052,.235,.47,-.47)
  for (let z=-.18; z<.20; z+=.09) m.box(brass,-.682,.17,z,.021,.22,.02,-.47)
}

function coach(m,color) {
  m.box(color,0,.50,0,.94,.511,.435)
  m.box(brass,0,.416,0,.96,.029,.453)
  m.box(brass,0,.289,0,.951,.026,.449)
  m.box(ink,0,.785,0,1.01,.084,.493)
  m.box(frost,0,.838,0,.998,.031,.49)
  for (const s of [-1,1]) {
    if (color===enamel) {
      // Mail coach with a gold envelope on each side.
      m.box(brass,0,.568,s*.223,.27,.163,.019)
      for (const sign of [-1,1]) m.box(enamel,sign*.065,.606,s*.235,.166,.014,.009,sign*.59)
    }
    for (const x of [-.345,-.115,.115,.345]) {
      if (color===enamel && Math.abs(x)<.15) continue
      m.box(brass,x,.58,s*.218,.17,.24,.023)
      m.box(lamp,x,.58,s*.235,.141,.211,.016)
      m.box(ink,x,.631,s*.249,.144,.017,.01)
    }
  }
}

function freight(m) {
  m.box(0x164c48,0,.33,0,.93,.167,.46)
  m.box(brass,0,.42,0,.96,.03,.47)
  for (const [x,w,h,c] of [[-.31,.28,.3,enamel],[.01,.31,.396,0xffdca1],[.323,.25,.264,0x0c3557]]) {
    m.box(c,x,.43+h*.5,0,w,h,w)
    m.box(c===enamel ? brass : enamel,x,.43+h*.5,0,.046,h+.018,w+.016)
    for (const sign of [-1,1]) {
      m.add(new T.TorusGeometry(.044,.012,6,12).scale(1,.7,1),
        brass,x+sign*.047,.47+h,0)
    }
  }
}

function wheel() {
  const w = new Miniature()
  for (const side of [-1,1]) {
    w.add(new T.CylinderGeometry(wheelRadius,wheelRadius,.062,24).rotateX(Math.PI/2),ink,0,0,side*.164)
    w.add(new T.TorusGeometry(.096,.015,6,24),brass,0,0,side*.197)
    for (let j=0; j<4; j++) w.box(enamel,0,0,side*.2,.024,.185,.027,Math.PI*j/4)
    w.add(new T.SphereGeometry(.038,12,8),brass,0,0,side*.216)
  }
  return w.build()
}

function steam(time) {
  const positions = Array.from({length:38}, (_,i)=>new T.Vector3(i/38,i*.69,i*1.2))
  const height = {value:1}
  const cloud = new T.Points(new T.BufferGeometry().setFromPoints(positions),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{time,height},
    vertexShader:`
      uniform float time,height;
      varying float alpha;
      void main() {
        float t = fract(time*.57+position.x);
        vec3 p = vec3(-.449 + t*(.67 + .17*sin(position.y)),1.+t*1.06,
                      t*.12*cos(position.z));
        p.x += .074*sin(time*4.2-t*7.);
        vec4 mv = modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=height*projectionMatrix[1][1]*.5*(.21+.5*t)/-mv.z;
        alpha = (1.-t)*.32;
      }`,
    fragmentShader:`
      varying float alpha;
      void main() {
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.92,.96,1.,(1.-smoothstep(.0,.5,r))*alpha);
      }`
  }))
  cloud.frustumCulled=false
  cloud.renderOrder=5
  const view = new T.Vector4()
  cloud.onBeforeRender=renderer=>{height.value=renderer.getCurrentViewport(view).w}
  return cloud
}

export function mailTrain(world,time) {
  const train = new T.Group()
  const axles = []
  const model = wheel()
  // The tangent at each car centre sets its heading. Arc spacing keeps
  // the couplers together even when a train rounds the back of the globe.
  for (const [offset,kind] of [[0,'engine'],[1.236,'post'],[2.337,'coach'],[3.426,'gifts'],[4.52,'coach']]) {
    const m = new Miniature()
    m.box(ink,0,.228,0,kind==='engine'?1.29:1.16,.09,.33)
    if (kind==='engine') locomotive(m)
    else if (kind==='gifts') freight(m)
    else coach(m, kind==='post'?enamel:0x104c4b)
    const car=m.build()
    car.rotation.y=offset/gaugeCenter
    car.position.set(Math.sin(car.rotation.y)*gaugeCenter,railTop,Math.cos(car.rotation.y)*gaugeCenter)
    for (const x of kind==='engine'?[-.41,-.128,.16,.437]:[-.313,.313]) {
      const wheels=model.clone()
      wheels.position.set(x,wheelRadius,0)
      car.add(wheels)
      axles.push(wheels)
    }
    if (kind==='engine') car.add(steam(time),glints([new T.Vector3(-.762,.58,.01)],time,1.44,1.25))
    train.add(car)
  }
  world.add(railway(),train)
  return () => {
    train.rotation.y=.25-time.value*speed
    for (const axle of axles) axle.rotation.z=time.value*speed*gaugeCenter/wheelRadius
  }
}
