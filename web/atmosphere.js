import * as T from 'three'
import { glints } from './glow.js'

// A camera reflected across y=0 sees the underside of the tree. Sample its
// smaller mip levels for a soft reflection on the ice, sharper near contact.
export function winterNight(scene, camera, time, landscape) {
  const reflection = new T.WebGLRenderTarget(768, 432, {
    generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter
  })
  const mirror = new T.PerspectiveCamera()
  const frame = new T.Vector4()
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    depthWrite: false, depthTest: false,
    uniforms: { image: { value: reflection.texture }, lake: { value: landscape }, frame: { value: frame }, time },
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = uv;
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      uniform sampler2D image, lake;
      uniform vec4 frame;
      uniform float time;
      varying vec2 screen;
      float hash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * .1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      void main() {
        vec2 p = (screen - .5) * frame.xy;
        float aspect = frame.x/frame.y;
        vec2 view = screen;
        view.x = .5 + (view.x-.5)*min(1.,aspect/1.32);
        view.y = .28 + (view.y-.28)*min(1.,1.77778/aspect);
        vec3 sky = texture2D(lake,view).rgb * vec3(.92,.81,.83);
        float aurora = smoothstep(.53,.94,view.y) * (.5+.5*sin(view.x*14.+time*.26));
        sky += vec3(.01,.12,.085)*aurora*sky.g;
        vec2 cabin = (view-vec2(.136,.326))*vec2(1.78,1.);
        sky += vec3(.28,.124,.025)*exp(-52.*length(cabin))*(.92+.08*sin(time*1.4));
        vec2 star = p - vec2(0., 6.61 - frame.z);
        sky += vec3(.49,.265,.045) * exp(-1.55 * length(star));
        sky += vec3(.18,.11,.045) * exp(-.48 * length(star));
        if (p.y < -.2) {
          float depth = frame.z / -p.y;
          vec2 floorPos = vec2(p.x * depth, (1. - depth) * frame.w);
          float r = length(floorPos);
          float haze = exp(-.016 * r*r);
          float grains = hash(floorPos*140.);
          float ripple = sin(floorPos.y * 40. + time * .47 + 2.*sin(floorPos.x*1.6));
          vec2 uv = vec2(screen.x,1.-screen.y);
          uv += vec2(.006,.003) * (ripple + 1.6 * (grains - .5));
          vec3 reflection = textureLod(image, uv, clamp(.5 + floorPos.y * .27, .5, 2.6)).rgb;
          vec3 ice = sky + vec3(.07,.055,.02)*haze;
          ice += (.014 * grains + .005 * ripple) * haze;
          ice += pow(reflection,vec3(.68)) * .39 * smoothstep(-.5,1.4,floorPos.y)
               * (1.-smoothstep(3.4,8.,r));
          float ring = abs(r - 4.5);
          ice += vec3(.62,.84,.72) * (.25*exp(-ring*3.)+.56*exp(-ring*25.)) * (.8+.2*grains);
          ice += vec3(.27,.39,.31) * exp(-abs(r-4.37)*55.);
          ice += vec3(.13,.085,.03) * exp(-abs(r-2.7)*1.2);
          ice *= 1. - .54 * exp(-.30*r*r);
          sky = mix(sky,ice,smoothstep(-9.,-2.,floorPos.y));
        }
        sky *= 1. - .32*smoothstep(.2,.78,length(screen-.5));
        sky += (hash(gl_FragCoord.xy) - .5) / 120.;
        gl_FragColor = vec4(sky,1.);
      }`
  }))
  sky.frustumCulled = false
  sky.renderOrder = -100
  sky.layers.set(1)
  camera.layers.enable(1)
  scene.add(sky)
  const dust = []
  const rand = T.MathUtils.seededRandom
  for (let i = 0; i < 2600; i++) {
    const a = rand() * 2 * Math.PI
    const r = Math.sqrt(rand()) * (i < 1750 ? 3.02 : 4.47)
    dust.push(new T.Vector3(Math.sin(a)*r, .014 + .52*rand()**5, Math.cos(a)*r))
  }
  scene.add(glints(dust, time, .165, .76))
  function renderMirror(renderer) {
    mirror.copy(camera)
    mirror.layers.set(0)
    mirror.position.y = -camera.position.y
    const height = 2 * camera.position.z / camera.projectionMatrix.elements[5]
    frame.set(height * camera.aspect, height, camera.position.y, camera.position.z)
    if (reflection.width !== Math.round(432 * camera.aspect)) {
      reflection.setSize(Math.round(432 * camera.aspect), 432)
    }
    renderer.setRenderTarget(reflection)
    renderer.render(scene, mirror)
    renderer.setRenderTarget(null)
  }
  return renderMirror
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

export function createSnow(time) {
  const rand = T.MathUtils.seededRandom
  const positions = [], flakes = []
  for (let i = 0; i < 1700; i++) {
    const z = rand()
    positions.push(2.4 * (rand() - .5), rand(), z)
    const crystal = i < 70
    const diameter = crystal ? 9 + 36 * z ** 3 : 1 + 4 * z ** 2 + 10 * z ** 18
    flakes.push(diameter, crystal ? 1 : 0, rand(), rand() * 6.28)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('flake', new T.Float32BufferAttribute(flakes, 4))
  const height = { value: 1 }
  const snow = new T.Points(geo, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { time, height, crystal: { value: crystalTexture() } },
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
      void main() {
        vec2 p = gl_PointCoord - .5;
        float a;
        if (v.x > .5) {
          float c = cos(v.z), s = sin(v.z);
          a = texture2D(crystal, mat2(c,-s,s,c)*p+.5).a;
        } else {
          a = (1.-smoothstep(.08,.5,length(p))) * (1.-.75*smoothstep(.9,1.,v.w));
        }
        gl_FragColor = vec4(.80,.94,1.,a*v.y);
      }`
  }))
  snow.frustumCulled = false
  snow.layers.set(1)
  snow.renderOrder = 10
  const view = new T.Vector4()
  snow.onBeforeRender = renderer => { height.value = renderer.getCurrentViewport(view).w }
  return snow
}
