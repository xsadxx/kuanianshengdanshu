export function readData(blob) {
  return new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onerror=()=>reject(reader.error)
    reader.onload=()=>resolve(reader.result)
    reader.readAsDataURL(blob)
  })
}

export function fitPhoto(width,height) {
  const scale=Math.min(1,1920/Math.max(width,height))
  return {width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale))}
}

export async function importPhoto(file) {
  const image=await createImageBitmap(file,{imageOrientation:'from-image'})
  const canvas=document.createElement('canvas')
  const {width,height}=fitPhoto(image.width,image.height)
  canvas.width=width
  canvas.height=height
  try {
    const ctx=canvas.getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.fillStyle='#091126'
    ctx.fillRect(0,0,width,height)
    ctx.drawImage(image,0,0,width,height)
  } finally {
    image.close()
  }
  const blob=await new Promise((resolve,reject)=>{
    canvas.toBlob(result=>result ? resolve(result) : reject(Error('Image encoding failed')),'image/webp',.92)
  })
  return {width,height,src:await readData(blob)}
}

// Only the tree and the editor use a centre crop. The viewer keeps the full image.
export function tileCrop(width,height,ratio) {
  const w=Math.min(width,height*ratio),h=Math.min(height,width/ratio)
  return [(width-w)/2,(height-h)/2,w,h]
}

export function position(tile) {
  return (tile%4)*100/3+'% '+Math.floor(tile/4)*50+'%'
}

export async function makeAtlas(original,photos,whole=false) {
  if(!photos.some(Boolean)) return original
  const canvas=document.createElement('canvas')
  canvas.width=whole ? 2048 : original.width
  canvas.height=whole ? 1536 : original.height
  const ctx=canvas.getContext('2d')
  ctx.drawImage(original,0,0,canvas.width,canvas.height)
  ctx.imageSmoothingQuality='high'
  const w=canvas.width/4,h=canvas.height/3
  for(const [index,photo] of photos.entries()) {
    if(!photo) continue
    const image=new Image()
    image.src=photo.src
    await image.decode()
    const row=Math.floor(index/4),y=Math.round(row*h)
    const source=whole ? [0,0,photo.width,photo.height] : tileCrop(photo.width,photo.height,w/h)
    ctx.drawImage(image,...source,index%4*w,y,w,Math.round((row+1)*h)-y)
  }
  return canvas
}
