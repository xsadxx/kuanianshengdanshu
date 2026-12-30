import * as T from 'three'

function coast() {
  const map=document.createElement('canvas')
  map.width=3072
  map.height=400
  const ctx=map.getContext('2d')
  const rand=T.MathUtils.seededRandom
  rand(712)
  function ridge(peaks,base,light,shadow) {
    const path=[peaks[0]]
    function edge(a,b,height) {
      const [x,y]=a, [u,v]=b
      if(u-x<3) { path.push(b); return }
      const f=.3+.4*rand()
      const mid=[x+(u-x)*f,y+(v-y)*f+(rand()-.5)*height]
      edge(a,mid,height*.65)
      edge(mid,b,height*.65)
    }
    for(let i=1;i<peaks.length;i++) edge(peaks[i-1],peaks[i],Math.min(90,(peaks[i][0]-peaks[i-1][0])*.41))
    const slope=ctx.createLinearGradient(0,60,0,395)
    slope.addColorStop(0,base)
    slope.addColorStop(1,shadow)
    ctx.fillStyle=slope
    ctx.beginPath()
    for(const [x,y] of path) ctx.lineTo(x,y)
    ctx.lineTo(map.width,400)
    ctx.lineTo(0,400)
    ctx.fill()
    ctx.save()
    ctx.clip()
    ctx.fillStyle=light
    for(let i=0;i<path.length-5;i++) {
      const [x,y]=path[i], [nx,ny]=path[i+5]
      if ((ny-y)*(1536-x)<0) continue
      const extent=(385-y)*(.18+.69*rand())*Math.min(1,Math.abs(ny-y)*.067)
      ctx.globalAlpha=.09+.42*rand()
      ctx.beginPath()
      ctx.moveTo(x-1,y-2)
      ctx.lineTo(nx,ny)
      for (let j=7;j>=1;j--) {
        const d=extent*j/7
        ctx.lineTo(x+d*((x-1536)*.00042+(rand()-.5)*.28),y+d)
      }
      ctx.fill()
    }
    ctx.restore()
  }
  ridge([[0,171],[245,134],[405,202],[672,125],[733,171],[894,218],[956,194],[1280,256],[1575,290],[1839,258],[1962,186],[2163,201],[2382,105],[2513,184],[2762,152],[3072,169]],'#315687','#729bd0','#20385a')
  ridge([[0,152],[120,132],[226,59],[350,156],[424,119],[541,201],[608,178],[761,250],[879,231],[1089,288],[1276,277],[1588,341],[1945,294],[2076,230],[2196,259],[2494,180],[2665,78],[2738,99],[2801,47],[3072,185]],'#223c65','#6086ae','#112941')
  const mist=ctx.createLinearGradient(0,250,0,390)
  mist.addColorStop(0,'#6488b400')
  mist.addColorStop(1,'#88b6ec79')
  ctx.fillStyle=mist
  ctx.fillRect(0,250,3072,150)
  for (let x=0;x<3072;x++) {
    const f=Math.abs(x/1536-1)
    const altitude=f**3*(156+29*Math.sin(.014*x))+19*(1+Math.sin(x*.011))
    const h=altitude+rand()*13
    ctx.fillStyle='#091528'
    ctx.fillRect(x,400-h,1,h)
    if(rand()>.8 && f>.3) {
      ctx.beginPath()
      ctx.moveTo(x-4,405-h)
      ctx.lineTo(x,394-h-rand()*32*f)
      ctx.lineTo(x+4,405-h)
      ctx.fill()
    }
  }
  // Small constellations of lit windows on the far shore.
  for (const x of [220,476,566,913,2198,2458,2490,2831]) {
    for (let i=0;i<10;i++) {
      const px=x+rand()*108, py=391-rand()**2*16
      ctx.fillStyle=i%3 ? '#ffc785' : '#f08d53'
      ctx.fillRect(px,py,1+rand()*3.2,1+1.6*rand())
      const halo=ctx.createRadialGradient(px,py,0,px,py,7)
      halo.addColorStop(0,'#ffb26850')
      halo.addColorStop(1,'#ef774000')
      ctx.fillStyle=halo
      ctx.fillRect(px-10,py-10,20,20)
    }
  }
  return new T.CanvasTexture(map)
}

function noiseMap() {
  const data=new Uint8Array(256*256)
  for(let i=0;i<data.length;i++) data[i]=Math.floor(256*T.MathUtils.seededRandom())
  const tex=new T.DataTexture(data,256,256,T.RedFormat)
  tex.minFilter=tex.magFilter=T.LinearFilter
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

export function lake(uniforms,reflection) {
  const material = new T.ShaderMaterial({
    uniforms:{...uniforms,shore:{value:coast()},noiseTex:{value:noiseMap()},reflection:{value:reflection}},
    depthWrite:false, depthTest:false,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=vec4(position.xy,1.,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      uniform sampler2D shore,noiseTex,reflection;
      uniform float aspect,time,warmth,flare,waterline;
      uniform vec4 shape,dial;
      float n(vec2 p){return texture2D(noiseTex,p/256.).r;}
      vec3 aurora(vec2 p,float layer){
        float side=step(0.,p.x);
        float x=abs(p.x)*2.;
        float t=time*.125+side*2.6;
        float a=x+.043*sin(7.3*x+t)+.022*sin(13.*x-t*.64)+.048*layer;
        float seam=.876+.053*sin(6.9*a+t*.67)+.032*cos(12.1*a-t*.76)
          +.032*sin(4.*a+t+.33*layer)+.012*sin(23.*a-t*.64)+.078*layer;
        float y=p.y-seam;
        float h=a+(side-.5)*y*.27;
        float ribbons=.46+.54*n(vec2(36.*h,t))+.29*n(vec2(160.*h,t+.1))+.21*n(vec2(470.*h,t))+.14*n(vec2(1300.*h,t));
        float fold=exp(-abs(y)*22.);
        float light=exp(-abs(y)*9.5)*smoothstep(-.042,.025,y);
        float fine=exp(-abs(y)*64.)*(.12+.88*n(vec2(h*24.,t+.4)));
        vec3 mint=vec3(.022,.84,.66);
        vec3 purple=mix(vec3(.44,.19,.85),vec3(.89,.22,.67),side);
        float purpleMix=clamp(.45+.34*sin(a*8.+t*.4)+y*2.9+.51*layer-.32,0.,1.);
        vec3 tint=mix(mint,purple,purpleMix);
        tint=mix(tint,vec3(.11,.36,.97),.45*smoothstep(.008,.09,abs(y)));
        float beam=.13*fold+.21*light*ribbons+.118*fine;
        float place=smoothstep(.07,.47,x)*(.8+.24*sin(a*9.+t));
        return tint*beam*place;
      }
      vec3 sky(vec2 p) {
        float h=max(0.,p.y-.345);
        float middle=exp(-abs(p.x)*4.);
        vec3 blue=mix(vec3(.012,.021,.065),vec3(.075,.157,.26),exp(-h*5.2));
        blue+=vec3(.066,.16,.22)*exp(-h*13.)*(.63+.37*middle);
        float nebula=n(p*vec2(4.,9.))*.67+n(p*vec2(18.,31.))*.23+n(p*vec2(50.,80.))*.1;
        blue+=vec3(.024,.046,.084)*nebula*nebula;
        vec3 silk=aurora(p,0.)+aurora(p,1.)*.84;
        blue+=silk*(1.22-warmth*.27);
        float extent=.143*clamp(aspect*.86,.54,1.);
        if (h<extent) {
          vec4 ridge=texture2D(shore,vec2(.5+p.x*min(1.,.62+aspect*.37),h/extent));
          vec3 haze=vec3(.056,.100,.145)*(1.-smoothstep(.0,.97,abs(p.x)*1.99));
          vec3 range=ridge.rgb*vec3(.52,.56,.56)+haze*.56;
          range*=1.-.32*smoothstep(.30,.82,h/extent);
          blue=mix(blue,range,ridge.a);
        }
        return blue;
      }
      void main(){
        float dx=v.x-.5;
        float y=v.y-.345;
        vec3 color;
        if(y>=0.){
          color=sky(vec2(dx,v.y));
        } else {
          float d=-y;
          vec2 uv=vec2(dx*aspect*14.,478.*d/(.25+d));
          float ripple=(n(uv+time*vec2(.07,.16))-.5)+.5*(n(uv*2.34-vec2(0.,time*.3))-.5);
          float swell=n(uv*vec2(.6,.18)+vec2(.08*time,.16*time))-.5;
          vec2 q=vec2(dx+ripple*d*.066,.345+d*(1.36+.89*smoothstep(.055,.235,d))+(swell*.09+ripple*.12)*d);
          color=sky(q)*vec3(.47,.56,.71)*(1.-.83*d);
          color+=vec3(.017,.037,.063)*(.57+ripple);
          color+=vec3(.02,.046,.081)*exp(-d*42.);
          float below=waterline-v.y;
          if(below>-.02){
            vec2 coord=vec2(v.x+(ripple*.09+swell*.04)*below,
              waterline+below*1.53+(swell*.21+ripple*.47)*(below+.035));
            vec3 mirror=texture2D(reflection,coord).rgb;
            float light=dial.x*dial.w;
            color+=mirror*(.31+.25*ripple+.3*light)*exp(-below*(7.-4.*light))*smoothstep(-.02,.016,below);
            vec3 glow=mix(vec3(.16,.44,.82),vec3(1.,.54,.11),warmth);
            color+=glow*exp(-abs(dx*aspect)*8.-abs(below)*9.)*(.15+.2*ripple+.33*flare);
          }
        }
        vec2 p=vec2(dx*aspect,v.y-.52);
        color+=mix(vec3(.068,.118,.23),vec3(.22,.125,.036),warmth)*exp(-dot(p,p)*12.)*.34;
        color*=.99-.49*smoothstep(.34,.74,length(v-.52));
        color*=1.-.73*shape.y*(1.-dial.x);
        color*=1.-.41*(1.-smoothstep(.0,.14,v.y));
        float grain=texture2D(noiseTex,gl_FragCoord.xy/256.).r-.5;
        gl_FragColor=vec4(color+grain*.006,1.);
      }`
  })
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),material)
  plane.frustumCulled=false
  plane.renderOrder=-100
  return plane
}

// Sky specks remain above the ridgeline, snow falls through the foreground.
export function snowfall(uniforms) {
  const data=[]
  const rand=T.MathUtils.seededRandom
  rand(614)
  for (let i=0;i<2160;i++) data.push(rand(),rand(),i<1650 ? -rand() : rand())
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(data,3))
  const snow=new T.Points(g,new T.ShaderMaterial({
    uniforms,transparent:true,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time,pixels,opacity,aspect;
      varying vec2 v;
      void main(){
        vec2 pos=position.xy;
        float z=abs(position.z);
        float size;
        float alpha;
        float flicker=.56+.44*sin(213.*z+time*(.65+z));
        if(position.z<0.){
          pos.y=.40+.60*pos.y;
          size=.86+2.24*z*z+step(.98,z)*11.;
          alpha=smoothstep(.45,.63,pos.y)*(.075+z*z*.53)*(.45+.55*flicker);
        }else{
          pos.y=fract(pos.y-time*(.019+.063*z))*1.16-.08;
          pos.x=fract(pos.x+time*.006*z+(.004+z*.017)*sin(z*52.+time*.4));
          size=2.4+7.*z*z+pow(z,24.)*20.;
          alpha=opacity*(.26+.39*flicker)*(1.-.8*smoothstep(.76,1.,z));
        }
        alpha*=min(1.,.58+aspect*.4);
        gl_Position=vec4(2.*pos-1.,0.,1.);
        gl_PointSize=max(1.35,pixels*.001*size);
        v=vec2(alpha,position.z);
      }`,
    fragmentShader:`
      varying vec2 v;
      void main(){
        vec2 p=abs(2.*gl_PointCoord-1.);
        float d=dot(p,p);
        float a=exp(-4.7*d);
        if(v.y<-.98) a=exp(-28.*d)+.69*exp(-25.*min(p.x,p.y)-2.4*sqrt(d));
        gl_FragColor=vec4(.87,.92,1.,a*v.x);
      }`
  }))
  snow.renderOrder=10
  snow.frustumCulled=false
  return snow
}
