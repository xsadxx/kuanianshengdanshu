import * as T from 'three'

export async function greeting(uniforms) {
  const script=await new FontFace('Pinyon Script','url(PinyonScript-Regular.ttf)').load()
  document.fonts.add(script)
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=448
  const ctx=canvas.getContext('2d')
  ctx.font='245px "Pinyon Script"'
  ctx.textAlign='center'
  ctx.fillStyle='#fff2cf'
  ctx.shadowBlur=22
  ctx.shadowColor='#e9a64c87'
  ctx.fillText('Merry Christmas',1024,294,1850)
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,ink:{value:new T.CanvasTexture(canvas)}},
    transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 v;
      uniform float aspect;
      void main(){
        v=uv;
        float width=min(aspect*.84,.596);
        vec2 size=vec2(width/aspect,width*.21875);
        gl_Position=vec4(size*position.xy+vec2(0.,-.696),0.,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D ink;
      uniform float lettering;
      uniform vec4 shape;
      void main(){
        vec4 color=texture2D(ink,v);
        float d=lettering*1.25-.06-v.x-.038*(1.-v.y);
        color.a*=smoothstep(-.10,.02,d)*(1.-smoothstep(0.,.52,shape.y));
        color.rgb+=.42*exp(-abs(d)*15.);
        gl_FragColor=color;
      }`
  })
  const words=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  words.frustumCulled=false
  words.renderOrder=20
  return words
}
