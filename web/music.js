import { readData } from './photos.js'

export async function importMusic(file) {
  if(file.type && !file.type.startsWith('audio/')) throw Error('Not an audio track')
  const src=await readData(file)
  await new Promise((resolve,reject)=>{
    const probe=new Audio()
    probe.oncanplay=()=>resolve()
    probe.onerror=()=>reject(probe.error)
    probe.src=src
  })
  return {name:file.name,src}
}

export function soundtrack(player,toggle,listen,report) {
  const builtIn=player.getAttribute('src')
  let current=null
  function use(track,volume) {
    if(track!==current) {
      player.pause()
      player.src=track ? track.src : builtIn
      current=track
    }
    player.volume=volume/100
  }
  function reflect() {
    const playing=!player.paused
    for(const button of [toggle,listen]) button.classList.toggle('active',playing)
    toggle.title=playing ? '暂停音乐' : '播放音乐'
    toggle.setAttribute('aria-label',toggle.title)
    listen.setAttribute('aria-label',playing ? '暂停音乐' : '试听音乐')
  }
  function play(playing) {
    if(!playing) return player.pause()
    player.play().catch(error=>{
      if(error.name!=='AbortError') report('无法播放，请检查音频格式或浏览器的声音权限')
    })
  }
  player.onplay=player.onpause=player.onerror=reflect
  toggle.onclick=listen.onclick=()=>play(player.paused)
  return {use,play}
}
