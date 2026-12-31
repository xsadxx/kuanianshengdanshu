import { copyFileSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { credits, files } from './bundle.mjs'

// Publish only the browser resources and the freshly rebuilt, empty export template.
const output='dist'
rmSync(output,{recursive:true,force:true})
function copy(source,path) {
  if(statSync(source).size>25*1024*1024) throw Error('Cloudflare asset exceeds 25 MiB: '+source)
  const dest=join(output,path)
  mkdirSync(dirname(dest),{recursive:true})
  copyFileSync(source,dest)
}

for(const source of Object.values(files)) copy(source,source.replace(/^(web|node_modules)\//,''))
for(const file of ['index.html','theme.css','ribbon.svg','PinyonScript-Regular.ttf','winter.png',
  'winter-lights.mp3','hand-worker.js','hand_landmarker.task']) copy('web/'+file,file)
for(const file of ['vision_bundle.mjs','wasm/vision_wasm_module_internal.js','wasm/vision_wasm_module_internal.wasm'])
  copy('node_modules/@mediapipe/tasks-vision/'+file,'vision/'+basename(file))
copy('outputs/Aurora-Christmas.html','Aurora-Christmas.html')
writeFileSync('dist/licenses.txt',credits)
writeFileSync('dist/404.html','<!doctype html><meta charset="utf-8"><title>404</title><a href="/">返回冬夜拾光</a>')
writeFileSync('dist/_headers',`/*
  Content-Security-Policy: connect-src 'self' blob: data:; worker-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'
  Permissions-Policy: camera=(self), microphone=()
  Referrer-Policy: no-referrer
  X-Content-Type-Options: nosniff
`)
