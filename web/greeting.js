import * as T from 'three'

const breaks=new Intl.Segmenter('zh',{granularity:'word'})

export function greetingLines(message,measure) {
  const width=measure(message)
  if(width<=3000) return [message]
  let best=[message],score=width
  for(const {index} of breaks.segment(message)) {
    const left=message.slice(0,index).trimEnd(),right=message.slice(index).trimStart()
    if(!left || !right || /[（「《“‘(]$/.test(left) || /^[，。！？、：；…）」》”’.,!?:;)]/.test(right)) continue
    const pause=/[，。！？、：；…,.!?]$/.test(left)
    const cost=Math.max(measure(left),measure(right))-(pause ? width*.08 : 0)
    if(cost<score) {best=[left,right];score=cost}
  }
  return best
}

export async function greeting(uniforms) {
  const script=await new FontFace('Pinyon Script','url(PinyonScript-Regular.ttf)').load()
  document.fonts.add(script)
  const canvas=document.createElement('canvas')
  canvas.width=2048
  canvas.height=448
  const ctx=canvas.getContext('2d')
  ctx.textAlign='center'
  ctx.fillStyle='#fff2cf'
  ctx.shadowBlur=22
  ctx.shadowColor='#e9a64c87'
  const ink=new T.CanvasTexture(canvas)
  function write(message) {
    ctx.clearRect(0,0,canvas.width,canvas.height)
    const latin=/^[\x20-\x7eÀ-ÿ]+$/.test(message)
    const family=latin ? '"Pinyon Script",serif' : '"STKaiti","KaiTi","Songti SC","SimSun",serif'
    const size=latin ? 245 : 202
    ctx.font=size+'px '+family
    const measure=line=>ctx.measureText(line).width
    const lines=greetingLines(message,measure)
    const width=Math.max(...lines.map(measure))
    const px=Math.min(lines.length===1 ? size : 142,1850*size/Math.max(width,1))
    ctx.font=px+'px '+family
    const y=224+px*(latin ? .286 : .34)
    lines.forEach((line,i)=>ctx.fillText(line,1024,y+(i-(lines.length-1)/2)*px*1.29,1850))
    ink.needsUpdate=true
  }
  const mat=new T.ShaderMaterial({
    uniforms:{...uniforms,ink:{value:ink}},
    transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`
      varying vec2 v;
      uniform float aspect,space;
      uniform vec4 shape;
      void main(){
        v=uv;
        float width=min(aspect*space*.84,.596);
        vec2 size=vec2(width/aspect,width*.21875);
        gl_Position=vec4(size*position.xy+vec2(0.,-.696-.1*shape.y),0.,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D ink;
      uniform float lettering,space;
      uniform vec4 shape;
      void main(){
        vec4 color=texture2D(ink,v);
        float d=lettering*1.25-.06-v.x-.038*(1.-v.y);
        color.a*=smoothstep(-.10,.02,d)*(1.-smoothstep(0.,.52,shape.y)*smoothstep(.86,1.,space));
        color.rgb+=.42*exp(-abs(d)*15.);
        gl_FragColor=color;
      }`
  })
  const words=new T.Mesh(new T.PlaneGeometry(2,2),mat)
  words.frustumCulled=false
  words.renderOrder=20
  return {words,write}
}
