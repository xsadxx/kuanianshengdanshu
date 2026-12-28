import * as T from 'three'

export const centerY = 3.63
export const radius = 3.59
export const sill = 1.19
export const rimRadius = Math.sqrt(radius ** 2 - (centerY - sill) ** 2)
const tau = Math.PI * 2

function gilding() {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const enamel = ctx.createLinearGradient(0,0,0,256)
  enamel.addColorStop(0,'#031024')
  enamel.addColorStop(.48,'#103453')
  enamel.addColorStop(1,'#06162c')
  ctx.fillStyle = enamel
  ctx.fillRect(0,0,512,256)
  ctx.fillStyle = ctx.strokeStyle = '#ffd289'
  for (const y of [24,232]) {
    for (let i=0; i<512; i+=16) ctx.fillRect(i,y,5,4)
  }
  ctx.translate(256,128)
  ctx.lineWidth = 3
  for (const sign of [-1,1]) {
    ctx.save()
    ctx.scale(sign,1)
    ctx.beginPath()
    ctx.moveTo(42,0)
    ctx.bezierCurveTo(126,-48,136,35,226,0)
    ctx.stroke()
    for (const x of [86,186,242]) {
      ctx.beginPath()
      ctx.arc(x,0,5,0,tau)
      ctx.fill()
    }
    ctx.restore()
  }
  for (let i=0; i<8; i++) {
    ctx.rotate(Math.PI/4)
    ctx.beginPath()
    ctx.moveTo(-15,0)
    ctx.lineTo(0,i%2 ? -75 : -47)
    ctx.lineTo(15,0)
    ctx.fill()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = T.RepeatWrapping
  map.repeat.x = 17
  map.anisotropy = 8
  return map
}

export function plinth() {
  const stand = new T.Group()
  function lathe(points, color, metalness, roughness) {
    const profile = points.map(p=>new T.Vector2(...p))
    const geo = new T.LatheGeometry(profile,160)
    stand.add(new T.Mesh(geo,new T.MeshStandardMaterial({color,metalness,roughness})))
  }
  lathe([[2.77,.01],[2.94,.06],[2.99,.12],[2.99,.19],[2.95,.23],[2.78,.34],
    [2.75,.4],[2.75,.89],[2.78,.92],[2.93,1.02],[2.94,1.07],[2.85,1.16],
    [2.68,1.19],[0,1.19]],0x0b2238,.42,.235)
  lathe([[2.94,.07],[3,.095],[3.017,.131],[3,.17],[2.99,.18]],0xd5994c,.86,.235)
  lathe([[2.90,.24],[2.924,.26],[2.90,.286],[2.79,.345],[2.77,.36]],0xc38945,.83,.245)
  lathe([[2.77,.91],[2.94,1.006],[2.968,1.06],[2.95,1.098],[2.91,1.117],
    [2.88,1.112]],0xe9b768,.89,.22)
  const wall = new T.Mesh(new T.CylinderGeometry(2.763,2.763,.48,160,1,true),new T.MeshStandardMaterial({
    map:gilding(),metalness:.46,roughness:.31
  }))
  wall.position.y = .645
  wall.rotation.y = Math.PI/17
  stand.add(wall)
  const trim = new T.MeshStandardMaterial({color:0xf4c882,metalness:.8,roughness:.21})
  for (const [r,y,t] of [[2.785,.396,.027],[2.788,.893,.03],[2.714,1.181,.039],[2.651,1.204,.02]]) {
    const band = new T.Mesh(new T.TorusGeometry(r,t,10,160),trim)
    band.rotation.x = -Math.PI/2
    band.position.y = y
    stand.add(band)
  }
  const contact = new T.Mesh(new T.PlaneGeometry(9.8,9.8).rotateX(-Math.PI/2),
    new T.ShaderMaterial({
      transparent:true, depthWrite:false,
      vertexShader:`
        varying vec2 v;
        void main() {
          v = position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 v;
        void main() {
          float r=length(v);
          float a=1.-smoothstep(2.54,4.79,r);
          gl_FragColor=vec4(.004,.008,.026,.96*a);
        }`
    }))
  stand.add(contact)
  return stand
}

export function glassDome(environment) {
  const dome = new T.SphereGeometry(radius,144,88,0,tau,0,Math.acos((sill-centerY)/radius))
  const material = new T.ShaderMaterial({
    uniforms:{ environment:{value:environment} },
    transparent:true, depthWrite:false,
    vertexShader:`
      varying vec3 n, eye;
      void main() {
        vec4 p = modelViewMatrix*vec4(position,1.);
        eye = -p.xyz;
        n = normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform sampler2D environment;
      varying vec3 n,eye;
      float lobe(vec3 a,vec3 b,float sharp) {
        return pow(max(0.,dot(a,normalize(b))),sharp);
      }
      void main() {
        vec3 N=normalize(n);
        vec3 V=normalize(eye);
        vec3 R=reflect(-V,N);
        float fresnel=1.-clamp(dot(N,V),0.,1.);
        float edge=pow(fresnel,3.6);
        float rim=pow(fresnel,15.);
        vec2 envUV=vec2(.5-atan(R.x,R.z)*.159155,.5+asin(clamp(R.y,-1.,1.))*.31831);
        vec3 env=textureLod(environment,envUV,3.4).rgb;
        float arc = exp(-pow(abs(R.z+.13)*7.,2.))*smoothstep(.50,.94,dot(R.xy,vec2(-.74,.67)));
        float key = .49*lobe(R,vec3(-.62,.78,-.2),18.) + .43*arc;
        float streak = exp(-pow(abs(R.z+.49)*19.,2.))*smoothstep(.85,.974,dot(normalize(R.xy),vec2(-.62,.786)));
        float glint = .81*lobe(R,vec3(-.78,.62,-.098),520.);
        float side = .6*lobe(R,vec3(.61,.06,-.76),53.);
        float warm = .39*lobe(R,vec3(-.78,-.42,-.58),47.);
        vec3 reflections=mix(vec3(.52,.73,.97),env, .30);
        float strength=.018+edge*.61+rim*.66;
        vec3 c=reflections*strength+vec3(.88,.94,1.)*(key+.5*streak+glint+side)+vec3(1.,.71,.38)*warm;
        float a=clamp(strength+key+streak*.4+glint+side+warm,0.,.99);
        gl_FragColor=vec4(c/max(.01,a),a);
      }`
  })
  const glass = new T.Mesh(dome,material)
  glass.position.y = centerY
  glass.renderOrder = 8
  return glass
}

export function snowbank() {
  const g = new T.CircleGeometry(rimRadius,160,0,tau).rotateX(-Math.PI/2)
  const snow = new T.Mesh(g,new T.MeshStandardMaterial({color:0xe1edff,roughness:.97}))
  snow.position.y = sill + .014
  const cap = new T.Mesh(new T.SphereGeometry(2.2,96,32,0,tau,0,Math.PI/2),snow.material)
  cap.scale.y = .129
  snow.add(cap)
  return snow
}
