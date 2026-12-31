import { defaults, memories } from './keepsake.js'
import { importPhoto, makeAtlas, position } from './photos.js'
import { importMusic, soundtrack } from './music.js'

const ui=id=>document.getElementById(id)
const guidance='保存到当前浏览器，导出网页包含照片和音乐'

export async function personalize(stage,page,reduced,beforeOpen,redraw) {
  const panel=ui('editor'), result=ui('result'), song=ui('song')
  const original=stage.atlas.image
  const fields=['title','subtitle','greeting']
  const player=soundtrack(song,ui('music'),ui('listen'),report)
  let saved=page.initial, draft, savedAtlas, playing, pending=false
  let notice, storageWarning
  function report(message) {
    if(panel.open) {
      result.textContent=message
      return
    }
    const toast=ui('toast')
    clearTimeout(notice)
    toast.textContent=message
    toast.classList.add('shown')
    notice=setTimeout(()=>toast.classList.remove('shown'),2800)
  }

  function text(values) {
    ui('heading').textContent=values.title
    ui('byline').textContent=values.subtitle
    document.title=[values.title,values.greeting].filter(Boolean).join(' · ') || '圣诞树'
    stage.write(values.greeting)
    redraw()
  }
  function showPhotos(values,atlas) {
    stage.photos.pictures=values.photos
    if(stage.atlas.image===atlas) return
    stage.atlas.image=atlas
    stage.atlas.needsUpdate=true
    redraw()
  }
  function music(values) {
    const track=values.music
    ui('trackName').textContent=track ? track.name : '冬夜微光'
    ui('trackName').title=ui('trackName').textContent
    ui('builtin').hidden=!track
    ui('volume').value=values.volume
    player.use(track,values.volume)
  }

  const tiles=saved.photos.map((_,i)=>{
    const tile=document.createElement('button')
    tile.title='替换第 '+(i+1)+' 张照片'
    tile.setAttribute('aria-label',tile.title)
    tile.onclick=()=>choose(i)
    tile.textContent=String(i+1).padStart(2,'0')
    ui('tiles').append(tile)
    return tile
  })
  function thumbnails() {
    const count=draft.photos.filter(Boolean).length
    ui('total').textContent=count+' / '+tiles.length
    ui('originals').hidden=count===0
    tiles.forEach((tile,i)=>{
      const photo=draft.photos[i]
      tile.classList.toggle('changed',Boolean(photo))
      tile.style.backgroundImage=photo ? 'url("'+photo.src+'")' : ''
      tile.style.backgroundPosition=photo ? 'center' : position(i)
    })
  }
  function edit(values,atlas) {
    draft={...values,photos:values.photos.slice()}
    for(const key of fields) ui(key).value=values[key]
    text(draft)
    music(draft)
    showPhotos(draft,atlas)
    thumbnails()
    result.textContent=storageWarning || guidance
  }
  for(const key of fields) ui(key).oninput=()=>{
    draft[key]=ui(key).value.trim()
    text(draft)
  }
  ui('volume').oninput=e=>{
    draft.volume=e.target.valueAsNumber
    player.use(draft.music,draft.volume)
  }

  function busy(active) {
    pending=active
    for(const area of panel.querySelectorAll('.edit-top,.edit-body,.actions')) area.inert=active
  }
  async function run(label,task,errorMessage) {
    if(pending) return
    busy(true)
    result.textContent=label
    try {
      await task()
    } catch(error) {
      console.warn(error.name)
      report(errorMessage)
    } finally {
      busy(false)
    }
  }

  const images=ui('images')
  let start
  function choose(index) {
    start=index
    images.multiple=index===null
    images.click()
  }
  ui('batch').onclick=()=>choose(null)
  images.onchange=()=>{
    const files=Array.from(images.files)
    images.value=''
    if(!files.length) return
    if(files.length>tiles.length) return report('一次最多选择 12 张，原照片已保留')
    run('正在处理照片',async()=>{
      const photos=draft.photos.slice()
      for(const [i,file] of files.entries()) {
        result.textContent='正在处理第 '+(i+1)+' 张，共 '+files.length+' 张'
        photos[start===null ? i : start]=await importPhoto(file)
      }
      const atlas=await makeAtlas(original,photos)
      draft.photos=photos
      showPhotos(draft,atlas)
      thumbnails()
      report('已替换 '+files.length+' 张照片，保存后生效')
    },'照片无法读取，已保留原图。请使用 JPG、PNG 或 WebP')
  }
  ui('originals').onclick=()=>{
    draft.photos.fill(null)
    showPhotos(draft,original)
    thumbnails()
    report('已还原示例照片，关闭可取消')
  }
  ui('chooseSong').onclick=()=>ui('audioFile').click()
  ui('audioFile').onchange=e=>{
    const [file]=e.target.files
    e.target.value=''
    if(!file) return
    run('正在读取音乐',async()=>{
      draft.music=await importMusic(file)
      music(draft)
      report('音乐已更换，点播放键试听')
    },'无法读取这首音乐，已保留原曲。请试试 MP3 或 WAV')
  }
  ui('builtin').onclick=()=>{
    draft.music=null
    music(draft)
    report('已恢复内置音乐')
  }
  ui('restore').onclick=()=>{
    edit(defaults(),original)
    report('已还原全部示例，关闭可取消')
  }

  function close(commit) {
    if(!commit) {
      text(saved)
      showPhotos(saved,savedAtlas)
      music(saved)
      player.play(playing)
    }
    document.body.classList.remove('editing')
    function finish() {
      panel.close()
      panel.inert=false
      panel.classList.remove('closing')
      draft=null
      if(commit) report('已保存到当前浏览器')
    }
    if(reduced.matches) return finish()
    panel.inert=true
    panel.classList.add('closing')
    panel.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX(16px)'}],
      {duration:185,easing:'ease-in'}).onfinish=finish
  }
  function cancel() {
    if(!pending && !panel.classList.contains('closing')) close(false)
  }
  panel.oncancel=e=>{e.preventDefault();cancel()}
  ui('discard').onclick=cancel
  ui('export').onclick=()=>run('正在生成离线网页',async()=>{
    await page.download(draft)
    report('已请求下载，打开下载的 HTML 即可离线查看')
  },'导出失败，请检查本地启动程序和单文件版是否完整')
  ui('save').onclick=()=>run('正在保存',async()=>{
    await memories(page.key,draft)
    saved=draft
    savedAtlas=stage.atlas.image
    storageWarning=null
    close(true)
  },'浏览器无法保存，请导出网页保留本次修改')

  try {
    const stored=await memories(page.key)
    if(stored) saved=stored
  } catch(error) {
    console.warn(error.name)
    storageWarning='浏览器无法读取本地存储，可导出网页保留修改'
    report(storageWarning)
  }
  savedAtlas=await makeAtlas(original,saved.photos)
  text(saved)
  showPhotos(saved,savedAtlas)
  music(saved)
  ui('customize').onclick=()=>{
    beforeOpen()
    playing=!song.paused
    edit(saved,savedAtlas)
    document.body.classList.add('editing')
    panel.showModal()
    panel.querySelector('.edit-body').scrollTop=0
  }
  return report
}
