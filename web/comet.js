import * as T from 'three'
import { tau, spiral, launch } from './flight.js'

function ribbon(uniforms) {
  const positions=[], tangent=[], track=[], index=[]
  const n=1080
  let length=0, last=spiral(0)
  for (let i=0;i<=n;i++) {
    const u=i/n, p=spiral(u)
    length+=last.distanceTo(p)
    const next=spiral(Math.min(1,u+.0001)).sub(spiral(Math.max(0,u-.0001))).normalize()
    for (const side of [-1,1]) {
      positions.push(...p.toArray())
      tangent.push(...next.toArray())
      track.push(u,side,length)
    }
    const j=i*2
    if (i) index.push(j-2,j-1,j,j,j-1,j+1)
    last=p
  }
  const g=new T.BufferGeometry()
  g.setIndex(index)
  for (const [key,data] of Object.entries({position:positions,tangent,track})) {
    g.setAttribute(key,new T.Float32BufferAttribute(data,3))
  }
  const mat=new T.ShaderMaterial({
    uniforms, transparent:true, blending:T.AdditiveBlending, depthWrite:false, side:T.DoubleSide,
    vertexShader:`
      attribute vec3 track,tangent;
      varying vec4 path;
      void main(){
        vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vec4 t=projectionMatrix*modelViewMatrix*vec4(tangent,0.);
        vec2 v=(t.xy*p.w-p.xy*t.w);
        float aspect=projectionMatrix[1][1]/projectionMatrix[0][0];
        vec2 normal=normalize(vec2(-v.y,v.x*aspect));
        p.xy+=vec2(normal.x/aspect,normal.y)*track.y*p.w*.0165;
        path=vec4(track, (modelMatrix*vec4(position,1.)).z);
        gl_Position=p;
      }`,
    fragmentShader:`
      varying vec4 path;
      uniform float time,head,warmth;
      uniform vec4 dial;
      uniform vec4 shape;
      void main(){
        if(path.x>head || path.x>.989) discard;
        float d=abs(path.y);
        float tip=1.-smoothstep(0.,.076,head-path.x);
        float front=smoothstep(-.67,.68,path.w);
        float hot=smoothstep(1.-path.x-.12,1.-path.x+.10,warmth*1.3-.15);
        vec3 color=mix(vec3(.56,.82,1.),vec3(1.,.63,.21),hot);
        float chase=pow(.5+.5*cos(path.z*2.25-time*3.),17.);
        float spark=1.+.75*chase+tip;
        float core=1.-smoothstep(.021,.085+tip*.046,d);
        float glow=(.58*exp(-9.*d)+.2*exp(-3.4*d))*(1.-d);
        float twin=.23*exp(-55.*abs(path.y-.172*sin(path.z*1.42-time*.9)));
        vec3 tint=mix(color,vec3(1.,.98,.86),core*.72);
        float power=(glow+twin+.82*core)*spark*(.16+.91*front);
        power*=smoothstep(0.,.012,path.x)*(1.-smoothstep(.945,.989,path.x));
        gl_FragColor=vec4(tint,power*shape.x*(1.-.39*hot)*(1.-dial.x));
      }`
  })
  mat.forceSinglePass=true
  const line=new T.Mesh(g,mat)
  line.renderOrder=3
  return line
}

function crystal(uniforms) {
  const vertices=[],cut=[]
  const tip=i=>{
    const a=Math.PI*.5+i*Math.PI/5, r=i%2 ? .146 : .345
    return [r*Math.cos(a),r*Math.sin(a),0]
  }
  for(let i=0;i<10;i++) {
    vertices.push(...tip(i),...tip(i+1),0,0,.165)
    const value=i%2===0 ? .98 : .42
    cut.push(value,0,i,value*.83,0,i,1,1,i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('cut',new T.Float32BufferAttribute(cut,3))
  const facets=new T.Mesh(g,new T.ShaderMaterial({
    uniforms, transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec3 cut;
      varying vec3 facet;
      void main(){
        facet=cut;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec3 facet;
      uniform float time,warmth,flare;
      void main(){
        vec3 color=mix(vec3(.29,.62,1.),vec3(1.,.55,.08),smoothstep(0.,.38,warmth));
        float ray=.22*sin(time*2.61+facet.z*1.73);
        float edge=1.-smoothstep(.004,.085,facet.y);
        float silver=smoothstep(.24,1.12,facet.x+ray);
        vec3 lit=mix(color*(.72+silver*.38),vec3(1.),silver);
        gl_FragColor=vec4(lit+edge*.52+flare*.75,1.);
      }`
  }))
  facets.renderOrder=6
  const rays=new T.Mesh(new T.PlaneGeometry(4.6,4.6),new T.ShaderMaterial({
    uniforms, transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv*2.-1.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform float time,warmth,flare;
      void main(){
        vec3 color=mix(vec3(.43,.71,1.),vec3(1.,.59,.16),smoothstep(.0,.38,warmth));
        float r=length(v);
        vec2 p=abs(v);
        float beam=exp(-min(p.x,p.y)*370.)*exp(-r*5.)+.47*exp(-abs(p.x-p.y)*415.)*exp(-r*6.);
        float halo=exp(-r*9.)*.75+exp(-r*4.)*.19;
        float pulse=.84+.13*sin(time*3.5)+1.7*flare;
        float brightness=halo*.71+beam*pulse*.76+exp(-p.y*205.)*exp(-p.x*3.1)*.41;
        gl_FragColor=vec4(color,brightness*pulse*max(0.,1.-r*r));
      }`
  }))
  rays.renderOrder=7
  const star=new T.Group()
  star.add(facets,rays)
  return star
}

export function comet(world, uniforms) {
  const line=ribbon(uniforms), star=crystal(uniforms)
  world.add(line,star)
  return f=>{
    const shape=uniforms.shape.value
    line.visible=uniforms.time.value>launch && shape.x>0
    line.rotation.y=uniforms.angle.value
    star.position.copy(f.star).applyAxisAngle(world.up,line.rotation.y)
    star.children[0].rotation.z=f.roll
    star.children[0].rotation.y=.28*Math.sin(uniforms.time.value*1.45)
    star.children[1].rotation.z=.097*Math.sin(uniforms.time.value*.71)
    star.scale.setScalar(f.size*(shape.x+.84*shape.z))
    star.visible=star.scale.x>.001
    return star
  }
}

export function ripples(uniforms) {
  const points=[]
  const rand=T.MathUtils.seededRandom
  rand(1224)
  for (let i=0;i<14600;i++) {
    const k=i%5
    const r=k<3 ? 2.91+.71*k+.045*(rand()+rand()-1) : .51+rand()*3.72
    points.push(tau*rand(),r,rand())
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  const dust=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,warmth,pixels,head;
      uniform vec4 dial;
      uniform vec4 shape;
      varying float alpha;
      void main() {
        float s=position.z;
        float radius=position.y*(.42+.58*smoothstep(0.,1.,head));
        float a=position.x+time*.10*(.24+1./radius);
        float peak=.5+.5*sin(3.*a-time*.78+position.y*5.);
        float pulse=exp(-abs(position.y-mod(time*2.+.55,5.))*4.);
        float rise=pow(s,8.)*(.5+.5*sin(s*245.+time))*.32;
        vec3 p=vec3(sin(a)*radius*1.2,.016+rise,cos(a)*radius*.53);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=max(1.35,(1.25+pow(s,5.)*3.2+pulse*3.)*pixels*.0011);
        alpha=(.075+.51*peak*peak+pulse*.47)*(.41+.59*s)*(1.-rise*2.7);
        alpha*=.31+.69*smoothstep(.3,1.55,time);
        alpha*=.64-.48*shape.y;
        alpha*=1.-dial.x;
      }`,
    fragmentShader:`
      uniform float warmth;
      varying float alpha;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        vec3 tint=mix(vec3(.51,.78,1.),vec3(1.,.77,.31),warmth);
        gl_FragColor=vec4(tint,alpha*exp(-dot(q,q)*4.));
      }`
  }))
  dust.frustumCulled=false
  return dust
}
