import * as T from 'three'
import { tau } from './flight.js'
import { midnight,months } from './year.js'
import { fireworks } from './fireworks.js'

const {smoothstep}=T.MathUtils
function paper(w,h,read=false) {
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  return canvas.getContext('2d',{willReadFrequently:read})
}

// Artwork is drawn once, so even the small engraved ticks stay still as the hand sweeps.
function engraving() {
  const ctx=paper(1536,1536)
  ctx.translate(768,768)
  ctx.scale(600,600)
  const wash=ctx.createRadialGradient(0,0,0,0,0,1.23)
  wash.addColorStop(0,'#09163254')
  wash.addColorStop(.77,'#05142ca8')
  wash.addColorStop(1,'#10223e00')
  ctx.fillStyle=wash
  ctx.fillRect(-1.28,-1.28,2.56,2.56)
  function circle(r,width,color) {
    ctx.strokeStyle=color
    ctx.lineWidth=width
    ctx.beginPath()
    ctx.arc(0,0,r,0,tau)
    ctx.stroke()
  }
  circle(.706,.002,'#fce3a36b')
  circle(.836,.003,'#ffdc8cb3')
  circle(.854,.0018,'#ffdb8c6b')
  circle(1,.0015,'#ffda8f80')
  circle(1.165,.0025,'#f5cd7873')
  ctx.setLineDash([.004,.018])
  circle(1.20,.004,'#ffe4a5c0')
  ctx.setLineDash([])
  for(let i=0;i<120;i++) {
    const major=i%10===0,half=i%5===0
    ctx.fillStyle=major ? '#fff1bc' : half ? '#edc678' : '#ffc88088'
    const w=major ? .009 : .004
    ctx.fillRect(-w/2,-.83,w,major ? .117 : half ? .081 : i%2 ? .018 : .04)
    if(half && !major) {
      ctx.beginPath()
      ctx.moveTo(0,-1.062)
      ctx.lineTo(.018,-1)
      ctx.lineTo(0,-.938)
      ctx.lineTo(-.018,-1)
      ctx.fill()
    }
    ctx.rotate(tau/120)
  }
  return new T.CanvasTexture(ctx.canvas)
}

function plate(uniforms,body) {
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,transparent:true,
    vertexShader:`
      uniform vec4 rect;
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=vec4(rect.xy+p*rect.zw,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D printMap;
      uniform float opacity;
      varying vec2 p;
      `+body
  }))
  mesh.frustumCulled=false
  return mesh
}

function clockFace() {
  const mesh=plate({printMap:{value:engraving()},opacity:{value:0},rect:{value:new T.Vector4()},angle:{value:0}},`
    uniform float angle;
    void main(){
      vec4 color=texture2D(printMap,p*.5+.5);
      vec2 q=p*1.28;
      float r=length(q);
      float a=mod(angle-atan(q.x,q.y)+6.283185,6.283185);
      float trail=exp(-abs(r-.794)*190.-2.2*a);
      float hand=exp(-abs(dot(q,vec2(cos(angle),-sin(angle))))*350.);
      hand*=smoothstep(.0,.035,dot(q,vec2(sin(angle),cos(angle))))*(1.-smoothstep(.768,.802,r));
      float shine=hand+trail;
      gl_FragColor=vec4(color.rgb+vec3(1.,.79,.41)*shine,opacity*min(1.,color.a+shine));
    }`)
  mesh.renderOrder=1
  return mesh
}

function captions() {
  const ctx=paper(1536,384)
  const texture=new T.CanvasTexture(ctx.canvas)
  const label=plate({printMap:{value:texture},opacity:{value:0},rect:{value:new T.Vector4()}},`
    void main(){
      vec4 ink=texture2D(printMap,p*.5+.5);
      gl_FragColor=vec4(ink.rgb,ink.a*opacity);
    }`)
  const ink=label.material.uniforms
  ctx.fillStyle='#ffedbd'
  ctx.textAlign='center'
  ctx.shadowColor='#efb969a1'
  ctx.shadowBlur=14
  const han='"STKaiti","KaiTi","Songti SC","SimSun",serif'
  const english='JANUARY FEBRUARY MARCH APRIL MAY JUNE JULY AUGUST SEPTEMBER OCTOBER NOVEMBER DECEMBER'.split(' ')
  let last
  function words(month) {
    if(last===month) return
    last=month
    ctx.clearRect(0,0,1536,384)
    if(month>=0) {
      ctx.font='119px '+han
      ctx.fillText([...months[month]].join(' '),768,171)
      ctx.font='49px Georgia,serif'
      ctx.fillText(english[month].split('').join(' ')+'   ·   2 0 2 6',768,276)
      for(const side of [-1,1]) {
        ctx.fillRect(768+side*276,131,side*260,3)
        ctx.save()
        ctx.translate(768+side*276,132)
        ctx.rotate(Math.PI/4)
        ctx.fillRect(-10,-10,20,20)
        ctx.restore()
      }
    } else {
      ctx.font='174px "Pinyon Script",serif'
      ctx.fillText('Happy New Year',768,187,1420)
      ctx.font='62px '+han
      ctx.fillText('愿新的一年，也有这么多值得记住的瞬间。',768,333,1490)
    }
    texture.needsUpdate=true
  }
  label.renderOrder=18
  return {label,update({aspect,month,step,t,still,radius,y,mix}) {
    const end=t>=midnight
    label.visible=month>=0 || end
    if(!label.visible) return
    words(month)
    const amount=end ? smoothstep(t,24.4,25.2)*(1-smoothstep(t,29.58,30.25))
      : smoothstep(step-month,0,.19)*(1-smoothstep(step-month,.84,1))
    const width=end ? Math.min(.95*aspect,.638) : Math.min(.88*aspect,.444)
    const baseline=end && !still ? .666 : Math.min(.875,y+1.21*radius+.097)
    ink.rect.value.set(0,1-2*baseline-.015*(1-amount),width/aspect,width/4)
    ink.opacity.value=amount*mix
  }}
}

// Sample the actual typeface. Every point has a destination for each countdown beat.
function numerals(u) {
  const ctx=paper(768,240,true),count=7600
  const shapes={}
  ctx.font='bold 228px "Times New Roman",serif'
  ctx.textAlign='center'
  for(const text of ['2026','3','2','1','2027']) {
    ctx.clearRect(0,0,768,240)
    ctx.fillText(text,384,196)
    const data=ctx.getImageData(0,0,768,240).data
    const samples=[]
    for(let i=3;i<data.length;i+=4) if(data[i]>127) samples.push(i>>2)
    // Three.js computes a 3D bounding sphere even for a flat screen-space font.
    const points=new Float32Array(count*3)
    for(let i=0;i<count;i++) {
      const pixel=samples[Math.floor(((i+.5)*.61803398875%1)*samples.length)]
      const scale=text.length>1 ? 446 : 182
      points[i*3]=(pixel%768-384)/scale
      points[i*3+1]=(120-Math.floor(pixel/768))/scale
    }
    shapes[text]=points
  }
  const geometry=new T.BufferGeometry()
  const start=new T.Float32BufferAttribute(shapes['2026'],3)
  const finish=new T.Float32BufferAttribute(shapes['2026'],3)
  geometry.setAttribute('position',start)
  geometry.setAttribute('finish',finish)
  const ink={...u,beat:{value:0},reveal:{value:0},size:{value:0},center:{value:0}}
  const stars=new T.Points(geometry,new T.ShaderMaterial({
    uniforms:ink,depthWrite:false,depthTest:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float seconds,beat,reveal,size,aspect,pixels,center;
      attribute vec3 finish;
      varying vec4 light;
      void main(){
        float id=float(gl_VertexID);
        float a=fract(id*.73205);
        float b=fract(id*.41421356);
        float phase=6.283185*a+seconds*(.87+b);
        float glow=pow(.5+.5*sin(phase*4.),6.);
        vec2 q=mix(position.xy,finish.xy,beat);
        float scatter=(1.-reveal)*.72+beat*(1.-beat)*.65;
        float drift=.002+.038*step(.93,b);
        q+=vec2(sin(phase),cos(phase))*((.2+.8*b)*scatter+drift);
        gl_Position=vec4(2.*size*q.x/aspect,center+2.*size*q.y,0.,1.);
        gl_PointSize=max(1.2,pixels*size*.0056*(1.+glow+.55*b+3.8*step(.993,a)));
        vec3 gold=mix(vec3(1.,.45,.09),vec3(1.,.94,.77),a);
        light=vec4(gold,reveal*(.62+glow*.69)*(.9-.54*step(.93,b)));
      }`,
    fragmentShader:`
      varying vec4 light;
      void main(){
        vec2 v=gl_PointCoord*2.-1.;
        float r=dot(v,v);
        gl_FragColor=vec4(light.rgb,light.a*(exp(-5.*r)+.14*exp(-2.1*r)));
      }`
  }))
  stars.frustumCulled=false
  stars.renderOrder=8
  const previous={'3':'2026','2':'3','1':'2','2027':'1','2026':'2026'}
  let last
  return {stars,update({digit,reveal,t,bloom,y,radius,mix}) {
    stars.visible=reveal>0
    if(!stars.visible) return
    if(last!==digit) {
      start.copyArray(shapes[previous[digit]])
      finish.copyArray(shapes[digit])
      start.needsUpdate=finish.needsUpdate=true
      last=digit
    }
    const when=digit==='2027' ? midnight : midnight-Number(digit)
    ink.beat.value=smoothstep(t,when,when+.32)
    ink.reveal.value=reveal*mix
    ink.size.value=radius*(1.24+.93*bloom)
    ink.center.value=1-2*y+.062*bloom
  }}
}

export function yearArt(u) {
  const uniforms={seconds:{value:0},aspect:u.aspect,pixels:u.pixels,dial:u.dial}
  const clock=clockFace(),title=captions(),numbers=numerals(uniforms),sparks=fireworks(uniforms)
  const feature=new T.Group()
  feature.add(clock,sparks,numbers.stars)
  return {feature,label:title.label,update(frame) {
    feature.visible=Boolean(frame)
    if(!frame) {
      title.label.visible=false
      return
    }
    const {t,y,radius,angle,aspect,mix,bloom,still}=frame
    uniforms.seconds.value=t-midnight
    const face=clock.material.uniforms
    clock.visible=mix>0 && bloom<1
    face.angle.value=angle
    face.opacity.value=mix*(1-bloom)
    face.rect.value.set(0,1-2*y,2.56*radius/aspect,2.56*radius)
    sparks.visible=!still && t>midnight-.86 && t<30.6
    title.update(frame)
    numbers.update(frame)
  }}
}
