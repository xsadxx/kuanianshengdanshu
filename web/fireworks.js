import * as T from 'three'
import { tau } from './flight.js'

// Time after midnight, position above the lake, burst radius, colour.
const gold=[1,.65,.25],pearl=[1,.92,.72],rose=[1,.28,.43],ice=[.32,.76,1]
const shells=[
  [.03,0,.155,.178,gold],
  [.36,-.312,.262,.208,rose],[.62,.31,.21,.226,ice],
  [1.31,-.19,.174,.155,pearl],[1.67,.23,.318,.145,gold],
  [2.12,-.38,.403,.13,ice],[2.48,.377,.354,.15,rose],
  [2.98,.06,.16,.187,pearl],[3.31,-.313,.238,.258,gold],
  [3.56,.327,.22,.252,gold],[4.19,-.119,.248,.105,rose],[4.3,.155,.17,.132,ice]
]

export function fireworks(u) {
  const position=[],launch=[],trail=[],tint=[]
  for(const [time,x,y,r,color] of shells) {
    function spark(vx,vy,vz,tail,seed) {
      position.push(vx,vy,vz)
      launch.push(time,x,y,r)
      trail.push(tail,seed)
      tint.push(...color)
    }
    // A spherical shell, with older samples of each ember forming a single trail.
    for(let k=0;k<198;k++) {
      const a=k*tau*.618034+time
      const z=(k+.5)/99-1
      const s=(k*.414214+time)%1
      const v=Math.sqrt(1-z*z)*(.85+.21*s)*(k%5===0 ? .56 : 1)
      for(let i=0;i<28;i++) spark(v*Math.cos(a),v*Math.sin(a),z,i/27,s)
    }
    for(let i=0;i<64;i++) spark(0,0,2,i/63,i*.73%1)
    spark(0,0,3,0,0)
  }
  const geo=new T.BufferGeometry()
  for(const [name,values,n] of [['position',position,3],['launch',launch,4],['trail',trail,2],['tint',tint,3]])
    geo.setAttribute(name,new T.Float32BufferAttribute(values,n))
  const sparks=new T.Points(geo,new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,transparent:true,blending:T.AdditiveBlending,
    vertexShader:`
      attribute vec4 launch;
      attribute vec2 trail;
      attribute vec3 tint;
      uniform float seconds,aspect,pixels;
      uniform vec4 dial;
      varying vec4 light;
      void main(){
        float age=seconds-launch.x;
        float tail=trail.x, seed=trail.y;
        float t=age-tail*(.21+.12*seed);
        bool rocket=position.z==2.;
        if(rocket ? age<-.86 || age>.08 : t<0. || t>1.95){
          gl_Position=vec4(2.,2.,0.,1.);
          gl_PointSize=1.;
          return;
        }
        vec2 center=vec2(launch.y*min(1.78,aspect),launch.z);
        // On tall screens the year spans the full width. Keep bright bursts above it.
        float portrait=1.-smoothstep(.72,1.42,aspect);
        center.y=mix(center.y,.145+.32*(center.y-.155),portrait);
        vec2 p;
        float size,alpha;
        vec3 color=mix(tint,vec3(1.,.97,.88),.16+.27*seed);
        if(position.z==3.){
          p=center;
          size=pixels*min(.33,aspect*.39);
          alpha=.64*exp(-4.6*t);
          color=tint;
        }else if(rocket){
          float climb=clamp(1.+(age-.31*tail)/.86,0.,1.);
          p=mix(vec2(.83*center.x,.66),center,1.-pow(1.-climb,1.52));
          p.x+=.0024*sin(20.*climb+seed)*tail;
          size=tail==0. ? 16. : 3.;
          alpha=(1.-tail)*smoothstep(0.,.19,climb)*(1.-smoothstep(-.04,.08,age));
          color=vec3(1.,.81,.48);
        }else{
          float radius=launch.w*min(1.,aspect*1.25);
          float distanceTravelled=1.-exp(-2.53*t);
          float depth=1.+position.z*distanceTravelled*.14;
          p=center+position.xy*radius*distanceTravelled*depth;
          p.y+=.078*t*t;
          float fade=1.-smoothstep(.45+seed*.25,1.04+seed*.91,t);
          float twinkle=pow(.5+.5*sin(23.*age+seed*427.+8.*tail),5.);
          size=(tail==0. ? 5.1+twinkle*6. : 2.7+seed)*depth;
          alpha=fade*(1.-tail)*(.45+.71*seed+twinkle);
          alpha*=mix(1.,.28+.72*twinkle,smoothstep(.06,.61,t));
          if(tail==0.) alpha+=1.25*fade;
          color=mix(color,vec3(1.,.9,.75),1.-smoothstep(0.,.18,t));
        }
        vec2 distanceToYear=abs(p-vec2(0.,.399))/dial.z;
        alpha*=mix(.15,1.,smoothstep(.76,1.,max(distanceToYear.x/1.16,distanceToYear.y/.49)));
        gl_Position=vec4(2.*p.x/aspect,1.-2.*p.y,0.,1.);
        gl_PointSize=max(1.4,size*pixels*.001);
        light=vec4(color,alpha*dial.x);
      }`,
    fragmentShader:`
      varying vec4 light;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float d=dot(p,p);
        gl_FragColor=vec4(light.rgb,light.a*(.85*exp(-6.*d)+.23*exp(-2.7*d)));
      }`
  }))
  sparks.renderOrder=3
  sparks.frustumCulled=false
  return sparks
}
