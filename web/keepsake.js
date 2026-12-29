export function defaults() {
  return {
    title:'冬夜拾光', subtitle:'WINTER MEMORIES', greeting:'Merry Christmas',
    photos:Array(12).fill(null), music:null, volume:55
  }
}

// A single transaction keeps text, pictures and sound on the same revision.
export async function memories(key,value) {
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open('winter-memories',1)
    request.onupgradeneeded=()=>request.result.createObjectStore('editions')
    request.onsuccess=()=>resolve(request.result)
    request.onerror=()=>reject(request.error)
  })
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('editions',value ? 'readwrite':'readonly')
      const store=tx.objectStore('editions')
      const request=value ? store.put(value,key) : store.get(key)
      tx.oncomplete=()=>resolve(request.result)
      tx.onabort=()=>reject(tx.error)
    })
  } finally {
    db.close()
  }
}

const slot='<script type="application/json" id="keepsake">null</script>'

export function embed(template,settings,id) {
  const start=template.indexOf(slot)
  if(start===-1) throw Error('Missing keepsake slot')
  const json=JSON.stringify({id,settings}).replaceAll('<','\\u003c')
  return new Blob([template.slice(0,start),slot.replace('null',()=>json),
    template.slice(start+slot.length)],{type:'text/html;charset=utf-8'})
}

export function edition() {
  const data=document.getElementById('keepsake')
  const embedded=JSON.parse(data.textContent)
  const standalone=Boolean(document.getElementById('engine'))
  const key=embedded ? embedded.id : standalone ? 'standalone':'local'
  // Capture the pristine portable page before the scene or editor touches the DOM.
  // Discard the previous payload so re-exporting cannot retain replaced photos.
  data.textContent='null'
  const original=standalone ? '<!doctype html>\n'+document.documentElement.outerHTML : null
  async function download(settings) {
    let template=original
    if(!standalone) {
      const response=await fetch('/Aurora-Christmas.html')
      if(!response.ok) throw Error('Template unavailable')
      template=await response.text()
    }
    const link=document.createElement('a')
    link.href=URL.createObjectURL(embed(template,settings,crypto.randomUUID()))
    link.download='Aurora-Christmas.html'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),60000)
  }
  return {key,initial:embedded ? embedded.settings : defaults(),download}
}
