import {useState} from 'react'
// Shrink camera photos and strip EXIF before sending a bounded PNG. The server decodes it again.
export async function normalize(file){
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)throw Error('12 MB gacha PNG, JPEG yoki WebP rasm tanlang.')
  const image=await createImageBitmap(file)
  try{
    const scale=Math.min(1,1280/Math.max(image.width,image.height))
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale))
    canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
    return await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('Rasmni tayyorlab bo‘lmadi.')),'image/png'))
  }finally{image.close()}
}
export function PrivateImage({id,label,kind,resource,refresh,editable=true,src,uploadPath}){
  const [error,setError]=useState(''),[busy,setBusy]=useState(false)
  async function upload(event){
    const input=event.target,file=input.files[0];if(!file)return
    setBusy(true);setError('')
    try{
      const body=await normalize(file)
      const res=await fetch(uploadPath||'/api/images/'+kind+'/'+resource,{method:'POST',headers:{'Content-Type':'image/png'},body})
      if(!res.ok)throw Error((await res.json()).error)
      await refresh()
    }catch(e){setError(e.message)}finally{input.value='';setBusy(false)}
  }
  return <div className="private-image">{id&&<a href={src||'/api/images/'+id} target="_blank" rel="noreferrer"><img alt={label} src={src||'/api/images/'+id}/></a>}{editable&&<label>{label}<input aria-label={label} disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={upload}/></label>}{busy&&<small role="status">Rasm yuklanmoqda…</small>}{error&&<p className="error" role="alert">{error}</p>}</div>
}
