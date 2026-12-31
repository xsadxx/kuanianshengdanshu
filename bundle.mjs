import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const read = p=>readFileSync(p,'utf8')
const uri = (type,p)=>'data:'+type+';base64,'+readFileSync(p).toString('base64')
const packed = path=>gzipSync(readFileSync(path),{level:9}).toString('base64')
const vision='node_modules/@mediapipe/tasks-vision/'

// Keep the large binaries outside the import map. Inflate them only after
// camera access starts and do the work inside the worker, off the render loop.
const engine=`async function bytes(encoded) {
  const input=await fetch('data:application/gzip;base64,'+encoded)
  const stream=input.body.pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
`+read('web/hand-worker.js')
  .replace("FilesetResolver, HandLandmarker","HandLandmarker")
  .replace('./vision/vision_bundle.mjs',uri('text/javascript',vision+'vision_bundle.mjs'))
  .replace(/const files=await FilesetResolver[^\n]+/,`const files={
    wasmLoaderPath:'${uri('text/javascript',vision+'wasm/vision_wasm_module_internal.js')}',
    wasmBinaryPath:URL.createObjectURL(new Blob([await bytes('${packed(vision+'wasm/vision_wasm_module_internal.wasm')}')],{type:'application/wasm'}))
  }`)
  .replace("modelAssetPath:'hand_landmarker.task'",`modelAssetBuffer:await bytes('${packed('web/hand_landmarker.task')}')`)
if (/FilesetResolver|modelAssetPath|\.\/vision\//.test(engine)) throw Error('Unbundled tracker resource')

export const files={
  'aurora/three.core.min.js':'node_modules/three/build/three.core.min.js',
  'three':'node_modules/three/build/three.module.min.js',
  'three/addons/environments/RoomEnvironment.js':'node_modules/three/examples/jsm/environments/RoomEnvironment.js',
  'three/addons/utils/BufferGeometryUtils.js':'node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'
}
for(const file of readdirSync('web')) {
  if(file.endsWith('.js') && file!=='hand-worker.js') files['aurora/'+file]='web/'+file
}
const imports={}
for(const [key,path] of Object.entries(files)) {
  let source=read(path)
    .replace(/(from\s*["'])\.\//g,'$1aurora/')
    .replace("'winter.png'", "document.getElementById('atlas').src")
    .replace("'url(PinyonScript-Regular.ttf)'", "'url('+document.querySelector('link[as=font]').href+')'")
  if(path==='web/capture.js') {
    source='let engineUrl\n'+source.replace("'hand-worker.js'",
      "engineUrl??=URL.createObjectURL(new Blob([document.getElementById('engine').textContent],{type:'text/javascript'}))")
    if(!source.includes('new Blob(')) throw Error('Missing worker entry')
  }
  for(const m of source.matchAll(/from\s*['"]([^'"]+)['"]/g)) if(!files[m[1]]) throw Error(m[1])
  imports[key]='data:application/javascript;base64,'+Buffer.from(source).toString('base64')
}
const css=read('web/theme.css').replace('url(winter.png)','none')
const html=read('web/index.html')
  .replace('src="winter-lights.mp3"','src="'+uri('audio/mpeg','web/winter-lights.mp3')+'"')
  .replace('<head>','<head>\n  <meta http-equiv="Content-Security-Policy" content="connect-src data: blob:; worker-src blob:;">')
  .replace('PinyonScript-Regular.ttf',uri('font/ttf','web/PinyonScript-Regular.ttf'))
  .replaceAll('ribbon.svg',uri('image/svg+xml','web/ribbon.svg'))
  .replace('<link rel="stylesheet" href="theme.css">','<style>\n'+css+'\n  </style>')
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,'<script type="importmap">'+JSON.stringify({imports})+'</script>')
  .replace('<script type="module" src="main.js"></script>',`<script type="module">
    import 'aurora/main.js'
    // Large data URLs can exceed the browser's CSS custom property limit.
    const sheet=document.styleSheets[0]
    sheet.insertRule('.print, #tiles button:not(.changed)::before { background-image: url('+document.getElementById('atlas').src+') }',sheet.cssRules.length)
  </script>`)
  .replace('<body class="intro">','<body class="intro">\n  <img id="atlas" hidden alt="" src="'+uri('image/png','web/winter.png')+'">')
  .replace('</body>',()=>'<script type="text/plain" id="engine">'+engine+'</script>\n</body>')
if (/\b(?:src|href)="(?!data:|ms-settings:)/.test(html)) throw Error('Unbundled dependency')
export const credits=['THIRD-PARTY.md','web/Pinyon-OFL.txt','node_modules/three/LICENSE',vision+'LICENSE',vision+'NOTICE']
  .map(read).join('\n\n').replace(/<\/script/gi,'<\\/script')
const output=html.replace('</body>',()=>'<script type="text/plain" id="licenses">'+credits+'</script>\n</body>')
mkdirSync('outputs',{recursive:true})
writeFileSync('outputs/Aurora-Christmas.html',output.replaceAll('\r\n','\n').replace(/[ \t]+$/gm,'').trimEnd()+'\n')
console.log('Embedded',Object.keys(imports).length,'modules and the hand tracker.',Buffer.byteLength(output),'bytes.')
