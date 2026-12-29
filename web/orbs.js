import * as T from 'three'
import { heartOutline, tau } from './flight.js'

// Height, bearing on the tree, and staggered positions in the open sky.
const spots=[
  [.73,-1.36,.11,.53],[1.11,-.03,.31,.28],[1.53,2.11,.55,.18],
  [1.97,-1.82,.79,.28],[2.31,.71,.14,.20],[2.73,-3.13,.41,.50],
  [3.06,.73,.65,.43],[3.57,-1.04,.89,.57],[3.96,2.93,.22,.71],
  [4.32,.89,.48,.72],[4.79,-1.39,.70,.69],[5.15,2.47,.82,.46]
]
const tileOrder=[0,2,4,3,5,11,6,8,10,7,9,1]

export function cloudPosition(i,aspect) {
  if(aspect>=.87) return spots[i].slice(2)
  return [.181+(i%3)*.32+.039*Math.cos(i*3.4),.177+Math.floor(i/3)*.185+.037*Math.sin(i*2.1)]
}

function lens(atlas,tile,time) {
  return new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas},offset:{value:new T.Vector2(tile%4,2-Math.floor(tile/4))},
      time,diameter:{value:0},light:{value:0}},
    transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform float diameter;
      varying vec2 p;
      void main(){
        p=uv*4.0-2.;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        mv.xy+=diameter*position.xy*2.;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec2 offset;
      uniform float time, light;
      varying vec2 p;
      void main(){
        float r=length(p);
        if(r>1.99) discard;
        float aa=max(fwidth(r),.009);
        float a=atan(p.y,p.x);
        float ring=sin(a*2.0+time*.36+.55)*.5+.5;
        float edge=1.0-smoothstep(1.0-aa,1.0+aa,r);
        float spec=pow(max(0.,cos(a-2.39-.19*sin(time*1.4))),32.);
        vec3 brass=mix(vec3(.79,.36,.048),vec3(1.,.958,.71),ring);
        vec3 gold=brass+.34*exp(-abs(r-.962)*82.)+spec*.6;
        vec2 uv=p*vec2(.456,.507)*(.87+.125*r*r)+.5;
        vec3 image=texture2D(atlas,(offset+clamp(uv,.03,.97))/vec2(4.,3.)).rgb;
        image*=1.0-.36*smoothstep(.68,.95,r);
        image+=vec3(1.,.95,.83)*(.31*exp(-abs(r-.846)*48.)+spec*exp(-abs(r-.73)*9.));
        image+=vec3(.4,.61,.83)*.35*smoothstep(.09,.98,p.y);
        vec3 color=mix(image,gold,smoothstep(.89-aa,.89+aa,r));
        float glow=(.54+.57*spec)*exp(-4.1*abs(1.0-r));
        float point=exp(-length(p-vec2(-.71,.69))*8.);
        color+=vec3(.68,.56,.34)*point;
        float alpha=mix(glow,1.,edge);
        gl_FragColor=vec4(color,light*alpha);
      }`
  })
}

export function photoOrbs(world,atlas,uniforms) {
  const flat=new T.PlaneGeometry()
  const axis=new T.Vector3(0,1,0)
  const project=new T.Vector3()
  const balls=spots.map(([y,a],i)=>{
    const mesh=new T.Mesh(flat,lens(atlas,tileOrder[i],uniforms.time))
    mesh.renderOrder=9
    world.add(mesh)
    const r=2.65*(1-(y-.45)/6.1)**.86
    const heart=heartOutline.getPointAt((i+.5)/12)
    heart.z=.46
    return {mesh,y,a,r,heart,x:0,top:0,radius:0,tile:tileOrder[i]}
  })
  const cloud=new T.Vector3(), garland=new T.Vector3(), love=new T.Vector3()
  function arrange(camera,frame) {
    const {time,turn,angle,shape,warmth,span}=uniforms
    const {height,focus,widthScale,heightScale}=frame
    const w=shape.value,t=time.value
    world.updateMatrixWorld()
    balls.forEach((ball,i)=>{
      const {mesh,y,a,r,heart}=ball
      const reveal=T.MathUtils.smoothstep(warmth.value, .72-.122*y, .96-.122*y)
      mesh.visible=reveal>0
      if (!mesh.visible) return
      const bob=Math.sin(i*5.2+t*.62)
      const bearing=angle.value+a
      const near=T.MathUtils.smoothstep(Math.cos(bearing),-.47,.44)
      const [x,sy]=cloudPosition(i,camera.aspect)
      cloud.set((x-.5)*span.value+.117*Math.sin(i*4.0+t*.36+turn.value),
        (focus+(.5-sy)*height)/heightScale+.105*bob,.16*Math.cos(i))
      const ringAngle=i*tau/12+angle.value*.37+turn.value*.63
      garland.set(2.28*Math.sin(ringAngle),3.37+2.28*Math.cos(ringAngle),.55)
      love.copy(heart).applyAxisAngle(axis,turn.value)
      mesh.position.set(Math.sin(bearing)*r,y+.044*bob,Math.cos(bearing)*r)
        .multiplyScalar(w.x).addScaledVector(cloud,w.y).addScaledVector(garland,w.z).addScaledVector(love,w.w)
      const treeSize=(.402-.017*y)*(.69+.31*near)
      const cloudSize=Math.min(1.3,span.value*widthScale*.174)*(.88+.13*Math.cos(i*5.42))
      const diameter=reveal*(widthScale*(treeSize*w.x+.55*w.z+.49*w.w)+cloudSize*w.y)
      mesh.material.uniforms.diameter.value=diameter
      mesh.material.uniforms.light.value=reveal*(1.0-w.x*.93*(1.0-near))
      project.copy(mesh.position).applyMatrix4(world.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      ball.radius=.25*diameter*camera.projectionMatrix.elements[5]/-project.z
      project.applyMatrix4(camera.projectionMatrix)
      ball.x=.5+.5*project.x
      ball.top=.5-.5*project.y
    })
  }
  function hit(x,y,width,height) {
    let closest=Infinity, id=-1
    for(const item of balls) {
      if(!item.mesh.visible || item.mesh.material.uniforms.light.value<.21) continue
      const d=Math.hypot(x-item.x*width,y-item.top*height)
      const score=d/Math.max(item.radius*height,22)
      if(score<1 && score<closest) {
        id=item.tile
        closest=score
      }
    }
    return id
  }
  return {arrange,hit,balls}
}
