import {useEffect,useState} from 'react'
import {api} from '../app/api'
import {Action,Form,Section} from '../app/forms'
const password={name:'password',label:'Joriy parol',type:'password',autoComplete:'current-password',maxLength:128}
const code={name:'code',label:'Tasdiqlash kodi',maxLength:24,autoComplete:'one-time-code'}
export function Identity(){
  const [data,setData]=useState(null),[error,setError]=useState(''),[setup,setSetup]=useState(null),[codes,setCodes]=useState([])
  async function load(){try{setData(await api('/identity'));setError('')}catch(e){setError(e.message)}}
  useEffect(()=>{load()},[])
  return <Section title="Hisob xavfsizligi">{error&&<p role="alert">{error}</p>}{data&&<div className="sheet inner"><p><strong>Truckora ID · {data.truckoraId}</strong></p><details><summary>Ikki bosqichli kirish · {data.factor?'Yoqilgan':'O‘chiq'}</summary>
    {data.factor?<><p>Tasdiqlovchi ilovadagi kod yoki bir martalik tiklash kodini ishlating.</p><Form fields={[password,code]} submit="Ikki bosqichli kirishni o‘chirish" onSave={async v=>{await api('/identity/factor','DELETE',v);setCodes([]);await load()}}/></>:setup?<><p>Tasdiqlovchi ilovangizga QR yoki kalitni kiriting.</p><img src={setup.qr} alt="Tasdiqlovchi ilova uchun QR" width="160"/><code>{setup.secret}</code><Form fields={[{...code,maxLength:6}]} submit="Kodni tasdiqlash" onSave={async v=>{setCodes((await api('/identity/factor/confirm','POST',v)).codes);setSetup(null);await load()}}/></>:<Form fields={[password]} submit="Tasdiqlovchi ilovani ulash" onSave={async v=>setSetup(await api('/identity/factor/setup','POST',v))}/>}
    {!!codes.length&&<section role="status"><strong>Tiklash kodlarini xavfsiz joyga saqlang.</strong><ul>{codes.map(c=><li key={c}><code>{c}</code></li>)}</ul><button className="button" onClick={()=>setCodes([])}>Kodlarni saqladim</button></section>}</details>
    <details><summary>Faol seanslar · {data.sessions.length}</summary>{data.sessions.map(s=><div className="identity-session" key={s.sessionId}><strong>{s.current?'Joriy qurilma':'Qurilma'}</strong><small>{s.device||'Avvalgi seans'}</small><small>Amal qiladi · {new Date(s.expires).toLocaleString()}</small>{!s.current&&<Action onClick={async()=>{await api('/identity/sessions/'+s.sessionId,'DELETE');await load()}}>Seansni yopish</Action>}</div>)}</details>
    <details><summary>Hisob tarixi</summary>{data.activity.map((a,i)=><p key={i}>{a.createdAt} UTC · {a.action}</p>)}</details></div>}</Section>
}
