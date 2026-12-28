import * as T from 'three'
import { centerY,radius,sill } from './globe.js'

export function landscape(map,aspect) {
  const sky = new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{ lake:{value:map}, aspect },
    depthWrite:false, depthTest:false,
    vertexShader:`
      varying vec2 v;
      void main() {
        v=uv;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D lake;
      uniform float aspect;
      varying vec2 v;
      void main() {
        vec2 uv=v;
        uv.x=.5+(v.x-.5)*min(1.,aspect/1.76);
        uv.y=.23+(v.y-.23)*min(1.,1.776/aspect);
        vec3 color=texture2D(lake,uv).rgb;
        float vignette=1.-.41*smoothstep(.28,.75,length(v-.5));
        float mist=exp(-length((v-vec2(.5,.5))*vec2(aspect,1.))*4.);
        color*=vignette*vec3(.87,.91,.99);
        color+=vec3(.16,.215,.28)*mist;
        gl_FragColor=vec4(color,1.);
      }`
  }))
  sky.renderOrder=-100
  sky.frustumCulled=false
  return sky
}

// Confine the little glass flecks to the sphere, including the curve
// below its equator. Fade each flake just before it reaches the snow.
export function globeSnow(time,opacity) {
  const pts = []
  const rand = T.MathUtils.seededRandom
  for (let i=0;i<1240;i++) {
    const r=(radius-.04)*Math.sqrt(rand()), a=rand()*Math.PI*2
    pts.push(new T.Vector3(Math.cos(a)*r,rand(),Math.sin(a)*r))
  }
  const height = {value:1}
  const flakes = new T.Points(new T.BufferGeometry().setFromPoints(pts),new T.ShaderMaterial({
    uniforms:{time,opacity,height, r:{value:radius-.03}, center:{value:centerY}, floorY:{value:sill+.05}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,height,r,center,floorY;
      varying float amount;
      void main() {
        float chord = sqrt(max(.001,r*r-dot(position.xz,position.xz)));
        float low = max(floorY,center-chord);
        float high = center+chord;
        float seed=position.y;
        float t = fract(seed-time*(.047+.049*fract(seed*150.)));
        float spin = time*.073 + .074*sin(6.28*seed+time);
        vec2 xz = mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*position.xz;
        vec3 p=vec3(xz.x,mix(low,high,t),xz.y);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=max(1.,height*(.0016+.0048*pow(fract(seed*412.),3.)));
        amount = smoothstep(.0,.115,t)*(1.-smoothstep(.91,1.,t))*(.25+.7*fract(seed*350.));
      }`,
    fragmentShader:`
      uniform float opacity;
      varying float amount;
      void main() {
        float d=length(gl_PointCoord-.5);
        gl_FragColor=vec4(.87,.93,1.,(1.-smoothstep(.06,.5,d))*amount*opacity);
      }`
  }))
  flakes.frustumCulled=false
  flakes.renderOrder=6
  const view=new T.Vector4()
  flakes.onBeforeRender=renderer=>{ height.value=renderer.getCurrentViewport(view).w }
  return flakes
}

function crystalTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.translate(64, 64)
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'white'
  ctx.lineWidth = 4.5
  ctx.beginPath()
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 57)
    for (const side of [-1, 1]) {
      for (const [y, w] of [[8,13],[26,14],[38,10]]) {
        ctx.moveTo(0, y)
        ctx.lineTo(side*w, y+w)
      }
      ctx.moveTo(0, 26)
      ctx.lineTo(11*side, 19)
    }
  }
  ctx.stroke()
  return new T.CanvasTexture(canvas)
}

export function createSnow(time, opacity) {
  const rand = T.MathUtils.seededRandom
  const positions = [], flakes = []
  for (let i = 0; i < 550; i++) {
    const z = rand()
    positions.push(2.4 * (rand() - .5), rand(), z)
    const crystal = i < 11
    const diameter = crystal ? 8 + 21 * z ** 3 : 1 + 4 * z ** 2 + 10 * z ** 18
    flakes.push(diameter, crystal ? 1 : 0, rand(), rand() * 6.28)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('flake', new T.Float32BufferAttribute(flakes, 4))
  const height = { value: 1 }
  const snow = new T.Points(geo, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time, height, opacity, crystal: { value: crystalTexture() } },
    vertexShader: `
      uniform float time, height;
      attribute vec4 flake;
      varying vec4 v;
      void main() {
        float d = position.z;
        float speed = (.55 + flake.z) * (.027 + d * .046);
        float y = fract(position.y - time * speed) * 2.2 - 1.1;
        float x = position.x + .032 * sin(flake.w + time * (.34 + .65*d));
        float distance = 43. - d * 32.;
        gl_Position = projectionMatrix*vec4(0.,0.,-distance,1.);
        gl_Position.xy = vec2(x,y) * gl_Position.w;
        gl_PointSize = max(1., flake.x * height / 940.);
        float fade = smoothstep(-.94,-.49,y) * (1.-.70*smoothstep(.84,1.,y));
        v = vec4(flake.y, fade*(.1+.50*flake.z), flake.w+time*(flake.z-.5), d);
      }`,
    fragmentShader: `
      varying vec4 v;
      uniform sampler2D crystal;
      uniform float opacity;
      void main() {
        vec2 p = gl_PointCoord - .5;
        float a;
        if (v.x > .5) {
          float c = cos(v.z), s = sin(v.z);
          a = texture2D(crystal, mat2(c,-s,s,c)*p+.5).a;
        } else {
          a = (1.-smoothstep(.08,.5,length(p))) * (1.-.75*smoothstep(.9,1.,v.w));
        }
        gl_FragColor = vec4(.80,.94,1.,a*v.y*opacity*.67);
      }`
  }))
  snow.frustumCulled = false
  snow.renderOrder = 10
  const view = new T.Vector4()
  snow.onBeforeRender = renderer => { height.value = renderer.getCurrentViewport(view).w }
  return snow
}
