import * as T from 'three'
import { heart, heartOutline, spiral, tau } from './flight.js'

const rand = T.MathUtils.seededRandom

// Grow a spray of short, angled shoots on each curved bough. The gaps
// between successive rings are important when the far side shines through.
export function constellation() {
  rand(2412)
  const pine=[], cloud=[], wreath=[], love=[], seed=[]
  function add(p, kind, progress) {
    pine.push(p.x,p.y,p.z)
    const a = tau*rand(), b = tau*rand(), r = Math.sqrt(rand())
    const ring = 2.27 + (.39+.3*rand())*r*Math.cos(b)
    wreath.push(Math.sin(a)*ring, 3.37+Math.cos(a)*ring, .65*r*Math.sin(b))
    // Sample vertical chords inside the heart so the two lobes don't
    // collapse into a bright seam. Keep a separate luminous outline.
    const fill=rand(), interior=.58
    let h
    if(fill<interior) {
      const t=Math.asin(Math.cbrt(2*fill/interior-1))
      h=heart(t)
      h.y=T.MathUtils.lerp(heart(Math.PI-t).y,h.y,a/tau)
    } else {
      h=heartOutline.getPointAt(a/tau)
    }
    const spread=fill<interior ? .11 : .12+.15*((fill-interior)/(1-interior))**2
    love.push(h.x+spread*r*Math.cos(b),h.y+spread*r*Math.sin(b),.6*(rand()+rand()-1))
    const distance = (rand()**.57)*.84
    cloud.push(distance*Math.sin(a),3.25+distance*6*Math.cos(a),8*rand()-4)
    seed.push(rand(),rand(),kind,progress)
  }
  for (let k=0;k<15;k++) {
    const u = k/15, branches = 22-k
    for (let j=0;j<branches;j++) {
      const a = tau*j/branches + k*2.4 + .14*rand()
      const radius = 2.55 * (1-u)**.84 * (.87+.18*rand())
      const y = .37 + k*.399 + .15*rand()
      const bend = (rand()-.5)*.28
      const tips = 12+Math.ceil(radius*5)
      for (let q=0; q<tips; q++) {
        const f = .15 + .84*(q+rand())/tips, side = q%2 ? 1 : -1
        const spread = (.036+.12*radius)*(1-.59*f)
        const base = y + (.16+.21*radius)*(1-f)**1.58 + .06*Math.sin(7*f+a)
        for (let i=0; i<14; i++) {
          const s = rand()
          const radial = f*radius + spread*(s*.62+rand()*.43)
          const angle = a + bend*f + side*s*spread/(radial+.23)
          const height = base + spread*(.53*s+.85*(rand()-.48)) + .09*(rand()-.5)
          const p = new T.Vector3(radial*Math.sin(angle),height,radial*Math.cos(angle))
          const dice = rand()
          add(p,dice<.005 ? 2 : dice<.064 ? 1 : 0,(height-.18)/6.34)
        }
      }
    }
  }
  for (let i=0;i<2300;i++) {
    const u=1-Math.sqrt(rand())
    const p=spiral(u)
    const size=.008+.06*rand()**2
    p.x += (rand()-.5)*size*2
    p.y += (rand()-.5)*size*1.6
    p.z += (rand()-.5)*size*2
    add(p,i%29===0 ? 4 : 3,u)
  }
  const geo = new T.BufferGeometry()
  for (const [key,values] of Object.entries({position:pine,cloud,wreath,love,seed})) {
    geo.setAttribute(key,new T.Float32BufferAttribute(values,key==='seed' ? 4 : 3))
  }
  return geo
}

export function stardust(uniforms) {
  const material = new T.ShaderMaterial({
    uniforms,
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec3 cloud,wreath,love;
      attribute vec4 seed;
      uniform float time,head,warmth,angle,pixels,span,turn,aspect;
      uniform vec4 shape,dial;
      varying vec3 tint;
      varying vec2 lamp;
      void main(){
        float wire = step(2.5,seed.z);
        float age = head - seed.w;
        float formed = smoothstep(-.002,mix(.047,.008,wire),age);
        if (formed <= 0.) {
          gl_Position=vec4(2.,2.,0.,1.);
          gl_PointSize=1.;
          return;
        }
        float phi = time*(.79+2.25*seed.x)+seed.y*61.;
        float wave = .5+.5*sin(phi);
        float twinkle = pow(wave,7.);
        float s=sin(angle), c=cos(angle);
        vec3 tree=position;
        tree.xz=mat2(c,-s,s,c)*tree.xz;
        tree.xz *= 1.+(1.-formed)*.19;
        tree.y -= (1.-formed)*(.12+.22*seed.x);
        vec3 sky=cloud;
        vec2 disk=vec2(sky.x,(sky.y-3.25)/6.);
        float radius=length(disk);
        float azimuth=turn+time*(.045+.04*sky.z*.25)+1.15*(1.-radius);
        if(seed.x<.22){
          float arm=radius*5.7+.22*sky.z+3.14159*step(.5,seed.y);
          disk=radius*vec2(cos(arm),sin(arm));
        }
        disk=mat2(cos(azimuth),sin(azimuth),-sin(azimuth),cos(azimuth))*disk;
        sky.xy=vec2(disk.x*span,3.25+disk.y*6.);
        sky.xy+=vec2(sin(phi*.25),cos(phi*.21))*.118;
        vec3 ring=wreath;
        float spin=angle*.37+turn*.63;
        ring.xy-=vec2(0.,3.37);
        ring.xy=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*ring.xy;
        ring.y+=3.37;
        vec3 heart=love;
        heart.xy+=vec2(heart.x,heart.y-3.6)*(.016*sin(time*2.2));
        heart.z+=.18*sin(turn+heart.x+heart.y);
        vec3 p=shape.x*tree+shape.y*sky+shape.z*ring+shape.w*heart;
        float flight=4.*shape.y*(1.-shape.y);
        p.xy+=flight*vec2(-disk.y,disk.x)*vec2(span*.31,2.4);
        p.z+=flight*(2.*seed.y+.32);
        p.y += (1.-wire)*.019*sin(1.8*p.x+time*.97+seed.x);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float unit=pixels*projectionMatrix[1][1]*.005/-mv.z;
        float halo=step(1.5,seed.z)*(1.-step(2.5,seed.z))+step(3.5,seed.z);
        float pearl=max(step(.5,seed.z)-step(1.5,seed.z),wire);
        float size=mix(1.2+seed.x*1.6,3.6+4.*seed.x,pearl);
        size=mix(size,16.+seed.x*31.+twinkle*12.,halo);
        gl_PointSize=max(1.55,size*unit*(1.+shape.y*mix(.10,.40,smoothstep(.48,1.7,aspect))));
        float nearSide=smoothstep(-1.1,1.6,p.z);
        float face=mix(.18+.82*nearSide,.71,1.-shape.x);
        float gold=smoothstep(1.-seed.w-.11,1.-seed.w+.10,warmth*1.3-.15);
        vec3 ice = mix(vec3(.23,.49,.88),vec3(.83,.92,1.),seed.y);
        vec3 green=mix(vec3(.035,.43,.21),vec3(.22,.98,.67),seed.x);
        vec3 amber=mix(vec3(1.,.46,.09),vec3(1.,.94,.75),seed.y);
        vec3 festive=mix(green,amber,smoothstep(.55,.62,seed.y));
        if(seed.y<.056) festive=vec3(.99,.055,.085);
        if(pearl+halo>.5) festive=seed.y<.15 && wire<.5 ? vec3(.38,1.,.82) : amber;
        festive=mix(festive,vec3(1.,.16+.45*seed.y,.37+.33*seed.y),shape.w*(1.-.58*halo));
        tint=mix(ice,festive,gold);
        float power=mix(.19+.28*wave+.31*twinkle,.43+.59*wave+.42*twinkle,pearl);
        power=mix(power,.32+.78*wave+1.3*twinkle,halo);
        power*=1.+1.12*sin(gold*3.14159)+.72*(1.-smoothstep(.0,.09,age));
        power*=1.+gold*shape.x*(.41-.15*halo);
        float density=mix(.30,.83,smoothstep(.28,1.7,aspect));
        power*=mix(1.,(.31+.49*seed.y)*mix(density,.96,halo),shape.y);
        lamp=vec2(formed*face*power,halo);
        if(dial.x>0.){
          // Bend the same stars into two filaments around the clock face.
          float mixIn=dial.x;
          float scatter=4.*mixIn*(1.-mixIn);
          float a=6.283185*seed.y+.074*time*(seed.x-.23)+scatter*(seed.x-.5)*2.6;
          float filigree=step(.87,seed.x);
          float ring=mix(.78+.046*step(.94,seed.x),1.19,wire);
          float radius=mix(.5+1.74*seed.x,ring+.016*sin(a*5.+time*.62)+.011*sin(phi),max(filigree,wire));
          radius+=scatter*.44*(seed.y-.18)+dial.w*(.38+seed.x*1.5);
          vec2 xy=vec2(0.,1.-2.*dial.y)+2.*dial.z*vec2(sin(a)/aspect,cos(a))*radius;
          gl_Position.xy=mix(gl_Position.xy,xy*gl_Position.w,mixIn);
          float glow=mix(.014,.195,max(filigree,wire))+.064*halo;
          glow*=(.31+twinkle*1.35+.51*wave)*(1.-.88*dial.w);
          lamp.x=mix(lamp.x,glow,mixIn);
          gl_PointSize=mix(gl_PointSize,max(1.23,(1.65+seed.y+halo*22.)*pixels*.001),mixIn);
          tint=mix(tint,mix(vec3(.54,.76,1.),amber,step(.68,seed.x)),mixIn);
        }
      }`,
    fragmentShader:`
      varying vec3 tint;
      varying vec2 lamp;
      void main() {
        vec2 q=abs(gl_PointCoord*2.-1.);
        float d=dot(q,q);
        if(d>1.) discard;
        float v=exp(-d*4.6);
        vec3 color=tint;
        if(lamp.y>.5){
          float radius=sqrt(d);
          float ray=exp(-min(q.x,q.y)*56.)*exp(-radius*4.);
          float slant=exp(-abs(q.x-q.y)*69.)*exp(-radius*8.);
          v=exp(-d*193.)+.45*exp(-radius*5.)+.69*ray+.36*slant;
          color=mix(color,vec3(1.,.98,.91),exp(-d*170.));
        }
        gl_FragColor=vec4(color,lamp.x*v);
      }`
  })
  const dust = new T.Points(constellation(),material)
  dust.frustumCulled=false
  dust.renderOrder=2
  return dust
}
