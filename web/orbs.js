import * as T from 'three'
import { heartOutline, tau } from './flight.js'
import { monthPose } from './year.js'
import { makeAtlas } from './photos.js'

// Tree height, bearing, photo tile and orbital slot. The four inner
// prints move independently of the eight prints on the outer path.
const spots=[
  [.73,-1.36,0,7],[1.11,-.03,2,8],[1.53,2.11,4,1],
  [1.97,-1.82,3,6],[2.31,.71,5,0],[2.73,-3.13,11,11],
  [3.06,.73,6,2],[3.57,-1.04,8,10],[3.96,2.93,10,9],
  [4.32,.89,7,3],[4.79,-1.39,9,5],[5.15,2.47,1,4]
]

function orbit(cards,aspect,turn,t,space) {
  const available=aspect*space
  for(const c of cards) {
    const inner=c.slot>=8
    const a=turn+(inner ? (c.slot-8)*tau/4+.93-.055*t : c.slot*tau/8-.31+.035*t)
    const side=Math.sin(a), near=Math.cos(a)
    const rx=(inner ? .177 : .379)*space, ry=inner ? .133 : .291
    c.x=.5+rx*side
    c.y=.461+ry*near+.013*side+.004*Math.sin(1.31*t+c.slot)
    const via=a+(inner ? .42 : -.42)
    c.viaX=.5+rx*1.035*Math.sin(via)
    c.viaY=.461+ry*1.035*Math.cos(via)
    c.depth=24-(inner ? 2.5 : 0)-near*(inner ? 1.8 : 3.7)
    c.size=(inner ? Math.min(.167,available*.193) : Math.min(.137,available*.162))*
      (1+.09*near+.045*Math.sin(c.slot*2.4))
    c.roll=.103*Math.cos(5.4*c.slot)+.052*Math.sin(t*.6+c.slot)
    c.extent=.5*c.size*(Math.abs(Math.cos(c.roll))+Math.abs(Math.sin(c.roll)))
    c.limit=1
  }
  // Measure both rotated squares in screen space, leaving room for hover.
  for(let i=0;i<cards.length;i++) {
    const a=cards[i]
    for(let j=0;j<i;j++) {
      const b=cards[j]
      const gap=Math.max(Math.abs(a.x-b.x)*aspect,Math.abs(a.y-b.y))
      const scale=gap/(a.extent+b.extent)/1.10
      a.limit=Math.min(a.limit,scale)
      b.limit=Math.min(b.limit,scale)
    }
  }
}

function lens(atlas,tile,time) {
  return new T.ShaderMaterial({
    uniforms:{atlas:{value:atlas},offset:{value:new T.Vector2(tile%4,2-Math.floor(tile/4))},
      paperScale:{value:new T.Vector2(1,1)},whole:{value:0},sheet:{value:atlas},
      time,diameter:{value:0},light:{value:0},print:{value:0},roll:{value:0},shine:{value:0}},
    transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      uniform float diameter,roll;
      uniform vec2 paperScale;
      varying vec2 p;
      void main(){
        p=uv*4.0-2.;
        vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);
        float c=cos(roll),s=sin(roll);
        mv.xy+=diameter*mat2(c,s,-s,c)*(position.xy*paperScale)*2.;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      uniform sampler2D atlas,sheet;
      uniform float whole;
      uniform vec2 offset;
      uniform float time,light,print,shine;
      varying vec2 p;
      void main(){
        float r=length(p);
        vec2 q=abs(p);
        float d=mix(r,max(q.x,q.y),print);
        if(d>1.94) discard;
        float aa=max(fwidth(d),.005);
        float a=atan(p.y,p.x);
        float ring=sin(a*2.+time*.36+.55)*.5+.5;
        float edge=1.0-smoothstep(1.0-aa,1.0+aa,d);
        float spec=pow(max(0.,cos(a-2.39-.19*sin(time*1.4))),32.);
        vec3 brass=mix(vec3(.79,.36,.048),vec3(1.,.958,.71),ring);
        vec3 gold=brass+.34*exp(-abs(d-.962)*82.)+spec*.6;
        vec2 uv=p*vec2(.456,.507)*(.87+.125*r*r)+.5;
        vec2 paper=(p-vec2(0.,.094))/vec2(1.81,1.61);
        uv=mix(uv,paper+.5,print);
        vec3 image=texture2D(atlas,(offset+clamp(uv,.006,.994))/vec2(4.,3.)).rgb;
        if(whole>0.){
          vec2 full=(offset+clamp(paper+.5,.001,.999))/vec2(4.,3.);
          image=mix(image,texture2D(sheet,full).rgb,whole);
        }
        vec3 glass=image*(1.0-.36*smoothstep(.68,.95,r));
        glass+=vec3(1.,.95,.83)*(.31*exp(-abs(r-.846)*48.)+spec*exp(-abs(r-.73)*9.));
        glass+=vec3(.4,.61,.83)*.35*smoothstep(.09,.98,p.y);
        vec3 orb=mix(glass,gold,smoothstep(.89-aa,.89+aa,r));
        vec3 color=orb;
        if(print>0.){
          float border=max(abs(paper.x),abs(paper.y))*2.;
          vec3 card=mix(vec3(.85,.72,.53),vec3(1.,.985,.918),.67+.29*p.y-.13*p.x);
          card=mix(card,gold,smoothstep(.96-aa,.96+aa,d));
          card*=1.-.52*exp(-abs(border-1.)*94.);
          float foot=abs(p.y+.846);
          float star=1.-smoothstep(.22,.3,sqrt(q.x)+sqrt(foot));
          float foil=exp(-foot*87.)*(1.-smoothstep(.11,.61,q.x))*step(.12,q.x);
          card=mix(card,vec3(.68,.39,.10),max(star,foil));
          float gleam=exp(-22.*pow(abs(p.x-.38*p.y-1.79*cos(time*.47+offset.x)),2.));
          vec3 ink=image*(1.-.16*pow(min(1.,border),8.))+.075*gleam;
          card=mix(ink,card,smoothstep(1.-aa,1.+aa,border));
          color=mix(orb,card,print);
        }
        float glow=(.54+.57*spec+shine*.51)*exp(-4.1*abs(1.-d));
        float point=exp(-length(p-vec2(-.71,.69)*(1.+print))*8.);
        color+=vec3(.68,.56,.34)*point;
        color+=shine*.11*vec3(1.,.84,.55);
        color=mix(gold,color,edge);
        float alpha=mix(glow*(1.-.58*print),1.,edge);
        gl_FragColor=vec4(color,light*alpha);
      }`
  })
}

export function photoOrbs(world,atlas,uniforms) {
  const flat=new T.PlaneGeometry()
  const project=new T.Vector3(), viewToLocal=new T.Matrix4()
  const cards=spots.map(([,,,slot])=>({slot}))
  const balls=spots.map(([y,a,tile])=>{
    const mesh=new T.Mesh(flat,lens(atlas,tile,uniforms.time))
    mesh.renderOrder=9
    mesh.frustumCulled=false
    world.add(mesh)
    const r=2.65*(1-(y-.45)/6.1)**.86
    return {mesh,y,a,r,x:0,top:0,radius:0,roll:0,tile}
  })
  const cloud=new T.Vector3(), via=new T.Vector3(), garland=new T.Vector3(), love=new T.Vector3()
  const focus={highlight:-1,emphasis:0,hidden:-1}
  let sheet
  async function prepare(pictures) {
    if(!pictures.some(Boolean)) return
    sheet=new T.CanvasTexture(await makeAtlas(atlas.image,pictures,true))
    for(const ball of balls) {
      const photo=pictures[ball.tile]
      if(!photo) continue
      // The image opening on a square print measures 1.81 by 1.61 units.
      ball.ratio=(photo.width/photo.height)*(1.61/1.81)
      ball.mesh.material.uniforms.sheet.value=sheet
    }
  }
  function release() {
    if(!sheet) return
    for(const ball of balls) {
      ball.ratio=undefined
      ball.mesh.material.uniforms.sheet.value=atlas
    }
    sheet.dispose()
    sheet=undefined
  }
  function arrange(camera,frame,orbitTime=uniforms.time.value,year) {
    const {highlight,emphasis,hidden}=focus
    const {turn,angle,shape,warmth}=uniforms
    const w=shape.value,t=orbitTime,scale=frame.widthScale
    const projection=camera.projectionMatrix.elements
    world.updateMatrixWorld()
    if(w.y>0 || year) {
      if(w.y>0) orbit(cards,camera.aspect,turn.value,t,frame.space)
      viewToLocal.copy(world.matrixWorld).invert().multiply(camera.matrixWorld)
    }
    balls.forEach((ball,i)=>{
      const {mesh,y,a,r,tile}=ball
      const reveal=T.MathUtils.smoothstep(warmth.value,.72-.122*y,.96-.122*y)
      mesh.visible=reveal>0 && tile!==hidden
      if(reveal<=0) return
      const bearing=angle.value+a
      const near=T.MathUtils.smoothstep(Math.cos(bearing),-.47,.44)
      const ringAngle=i*tau/12+angle.value*.37+turn.value*.63
      garland.set(2.28*Math.sin(ringAngle),3.37+2.28*Math.cos(ringAngle),.55)
      if(w.w>0) {
        const progress=T.MathUtils.euclideanModulo((i+.5)/12-turn.value/tau,1)
        heartOutline.getPointAt(progress,love)
        love.z=.46
      }
      mesh.position.set(Math.sin(bearing)*r,y+.044*Math.sin(i*5.2+t*.62),Math.cos(bearing)*r)
        .multiplyScalar(w.x).addScaledVector(garland,w.z).addScaledVector(love,w.w)
      const treeSize=(.402-.017*y)*(.69+.31*near)
      let diameter=scale*(treeSize*w.x+.55*w.z+.49*w.w)
      let amount=0
      ball.roll=0
      if(w.y>0) {
        const c=cards[i]
        cloud.set((2*c.x-1)*c.depth/projection[0],(1-2*c.y)*c.depth/projection[5],-c.depth)
          .applyMatrix4(viewToLocal)
        // Steer each print along its orbit before it settles. A single
        // quadratic path works in both directions and stays on screen.
        const lag=.11*Math.sin(i*2.4)
        amount=w.y*(1-lag*(1-w.y))
        const start=(1-w.y)*(1+lag*w.y)**2
        const arc=2*amount*(1-amount)
        const end=amount*amount
        const depth=18
        via.set((2*c.viaX-1)*depth/projection[0],(1-2*c.viaY)*depth/projection[5],-depth)
          .applyMatrix4(viewToLocal)
        mesh.position.multiplyScalar(start).addScaledVector(via,arc).addScaledVector(cloud,end)
        diameter=diameter*start+c.size*c.limit*2*(end*c.depth+.25*depth*arc)/projection[5]
        ball.roll=c.roll*amount+.5*arc*Math.sin(4.73*i)
      }
      const ink=mesh.material.uniforms
      ink.shine.value=tile===highlight ? emphasis : 0
      ink.whole.value=0
      ink.paperScale.value.set(1,1)
      ink.light.value=reveal*(1.0-w.x*.93*(1.0-near))
      if(year) {
        const card=monthPose(year,tile)
        const depth=21-5*card.lift
        const arc=year.mix*(1-year.mix)
        const x=card.x+arc*(card.y-year.y)/camera.aspect
        const top=card.y-arc*(card.x-.5)*camera.aspect
        cloud.set((2*x-1)*depth/projection[0],(1-2*top)*depth/projection[5],-depth)
          .applyMatrix4(viewToLocal)
        mesh.position.lerp(cloud,year.mix)
        diameter=T.MathUtils.lerp(diameter,2*card.size*depth/projection[5],year.mix)
        amount=T.MathUtils.lerp(amount,card.lift,year.mix)
        ball.roll=T.MathUtils.lerp(ball.roll,card.roll,year.mix)
        ink.light.value=T.MathUtils.lerp(ink.light.value,card.light,year.mix)
        ink.shine.value=card.shine
        if(ball.ratio && card.lift>0) {
          const zoom=year.mix*T.MathUtils.smoothstep(card.lift,.26,.96)
          const ratio=ball.ratio
          const size=1+.25*(1-Math.min(ratio,1/ratio))
          ink.whole.value=zoom
          ink.paperScale.value.set(T.MathUtils.lerp(1,size*Math.min(ratio,1),zoom),
            T.MathUtils.lerp(1,size*Math.min(1/ratio,1),zoom))
        }
      }
      ink.roll.value=ball.roll
      ink.print.value=T.MathUtils.smoothstep(amount,.16,.93)
      ink.diameter.value=reveal*diameter*(1+.075*ink.shine.value)
      project.copy(mesh.position).applyMatrix4(world.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
      ball.radius=.25*ink.diameter.value*projection[5]/-project.z
      project.applyMatrix4(camera.projectionMatrix)
      ball.x=.5+.5*project.x
      ball.top=.5-.5*project.y
    })
  }

  function hit(x,y,width,height,snap=false) {
    let closest=Infinity, id=-1
    for(const item of balls) {
      const ink=item.mesh.material.uniforms
      if(!item.mesh.visible || ink.light.value<.21) continue
      const dx=x-item.x*width,dy=y-item.top*height
      const c=Math.cos(item.roll),s=Math.sin(item.roll)
      const square=Math.max(Math.abs(dx*c-dy*s),Math.abs(dx*s+dy*c))
      const d=T.MathUtils.lerp(Math.hypot(dx,dy),square,ink.print.value)
      const score=snap ? Math.hypot(dx,dy) : d/Math.max(item.radius*height,22)
      if((snap || score<1) && score<closest) {
        id=item.tile
        closest=score
      }
    }
    return id
  }
  return {arrange,hit,balls,focus,prepare,release}
}
