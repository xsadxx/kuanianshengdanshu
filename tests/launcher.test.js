import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { tmpdir } from 'node:os'

test('Windows launches the local tree or opens the standalone file if the runtime is unavailable',
  {skip:process.platform!=='win32'}, t=>{
    const base=resolve(tmpdir())
    const folder=mkdtempSync(join(base,'圣诞树 test '))
    t.after(()=>{
      assert.equal(dirname(resolve(folder)),base)
      rmSync(folder,{recursive:true,force:true})
    })
    // Exercise the actual batch branches without opening desktop windows.
    const launcher=readFileSync(new URL('../启动圣诞树.cmd',import.meta.url),'utf8')
    const portable='start "" "%~dp0outputs\\Aurora-Christmas.html"'
    assert.ok(launcher.includes(portable))
    writeFileSync(join(folder,'launch.cmd'),launcher.replace(portable,'echo PORTABLE'))
    mkdirSync(join(folder,'outputs'))
    writeFileSync(join(folder,'outputs/Aurora-Christmas.html'),'')
    const run=env=>{
      const result=spawnSync(process.env.ComSpec,['/d','/c',join(folder,'launch.cmd')],
        {windowsHide:true,timeout:5000,encoding:'utf8',env})
      assert.equal(result.status,0,result.stderr)
      return result.stdout.trim()
    }
    assert.equal(run(process.env),'PORTABLE')
    const files=[
      'qrcode-generator/dist/qrcode.mjs',
      'three/build/three.module.min.js',
      '@mediapipe/tasks-vision/vision_bundle.mjs',
      'three/build/three.core.min.js',
      'three/examples/jsm/environments/RoomEnvironment.js',
      'three/examples/jsm/utils/BufferGeometryUtils.js',
      '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js',
      '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm'
    ]
    for(const file of files){
      const path=join(folder,'node_modules',file)
      mkdirSync(dirname(path),{recursive:true})
      writeFileSync(path,'')
    }
    const script=join(folder,'serve.mjs')
    writeFileSync(script,"console.log(process.argv[2])")
    assert.equal(run(process.env),'--open')
    for(const file of files){
      const path=join(folder,'node_modules',file)
      rmSync(path)
      assert.equal(run(process.env),'PORTABLE',file)
      writeFileSync(path,'')
    }
    const noNode={...process.env}
    noNode[Object.keys(noNode).find(k=>k.toLowerCase()==='path')]=join(process.env.SystemRoot,'System32')
    assert.equal(run(noNode),'PORTABLE')
    writeFileSync(script,'process.exit(1)')
    assert.equal(run(process.env),'PORTABLE')
  })
