import {useEffect,useState} from 'react'
import {Form} from '../app/forms'
import {api} from '../app/api'
import {normalize} from './PrivateImage'

export function BookingChat({base,messages,userId,act,load}){
  const [reply,setReply]=useState(null),[query,setQuery]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const last=messages.at(-1)?.id
  useEffect(()=>{
    if(!last)return
    let live=true
    const acknowledge=()=>api(base+'/receipts','POST',{last,visible:!document.hidden}).catch(e=>{if(live)setError(e.message)})
    acknowledge()
    document.addEventListener('visibilitychange',acknowledge)
    return()=>{live=false;document.removeEventListener('visibilitychange',acknowledge)}
  },[base,last])
  async function sendFile(event){
    const input=event.target,file=input.files[0]
    if(!file)return
    setError('');setBusy(true)
    try{
      const pdf=file.type==='application/pdf',body=pdf?file:await normalize(file)
      if(body.size>3*1024*1024)throw Error('Fayl 3 MB dan katta.')
      const query=new URLSearchParams({name:file.name,...(reply?{replyTo:reply.id}:{})})
      const r=await fetch('/api'+base+'/files?'+query,{method:'POST',headers:{'Content-Type':pdf?'application/pdf':'image/png'},body})
      if(!r.ok)throw Error((await r.json()).error)
      setReply(null);await load()
    }catch(e){setError(e.message)}finally{input.value='';setBusy(false)}
  }
  const found=messages.filter(m=>(m.body+' '+(m.fileName||'')).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))
  return <div className="sheet inner"><label>Chatdan qidirish<input type="search" value={query} onChange={e=>setQuery(e.target.value)} maxLength="120"/></label>
    <div className="messages" aria-live="polite">{found.map(m=>{
      const quoted=m.replyTo&&messages.find(v=>v.id===m.replyTo)
      return <div key={m.id} className={m.senderId===userId?'mine':''}><small>{m.name} · {m.createdAt} UTC</small>
        {quoted&&<blockquote>{quoted.name} · {quoted.body||quoted.fileName}</blockquote>}
        {m.body&&<p>{m.body}</p>}{m.fileName&&<a download href={'/api'+base+'/files/'+m.id}>{m.fileName} ↓</a>}
        <div className="chat-actions"><button type="button" onClick={()=>setReply(m)}>Javob berish</button>{m.senderId===userId&&<small>{m.readAt?'O‘qildi':m.deliveredAt?'Yetib bordi':'Yuborildi'}</small>}</div></div>})}
      {!found.length&&<p>{messages.length?'Mos xabar topilmadi.':'Buyurtma tafsilotlarini shu yerda kelishing.'}</p>}</div>
    {reply&&<p>Javob · {reply.body||reply.fileName} <button className="text-action" onClick={()=>setReply(null)}>Bekor qilish</button></p>}
    <Form fields={[{name:'body',label:'Xabar',maxLength:2000,wide:true}]} submit="Yuborish" onSave={async(v,f)=>{await act('/messages',{...v,replyTo:reply?.id});setReply(null);f.reset()}}/>
    <label>Chatga fayl biriktirish<input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={sendFile} disabled={busy}/></label>
    {error&&<p role="alert">{error}</p>}</div>
}
