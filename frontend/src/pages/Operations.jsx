import {useEffect,useState} from 'react'
import {api} from '../app/api'
import {Form,Section} from '../app/forms'
import {Page} from '../components/ui/common'
import {cities,money} from '../data/places'

export function TicketThread({ticket}){
  const [open,setOpen]=useState(false),[notes,setNotes]=useState(null),[error,setError]=useState('')
  async function load(){try{setNotes(await api('/support/'+ticket.id+'/notes'));setError('')}catch(e){setError(e.message)}}
  useEffect(()=>{if(open)load()},[open,ticket.id])
  return <details onToggle={e=>setOpen(e.currentTarget.open)}><summary>#{ticket.id} · {ticket.body} · {ticket.status==='closed'?'Yopildi':'Ochiq'}</summary>
    {open&&<div className="inner">{error&&<p role="alert">{error}</p>}{notes?.map(n=><p key={n.id}>{n.name} · {n.body} <small>{n.createdAt} UTC</small></p>)}<Form fields={[{name:'body',label:'Murojaatga javob',minLength:2,maxLength:2000,type:'textarea',wide:true}]} submit="Javobni saqlash" onSave={async(b,f)=>{await api('/support/'+ticket.id+'/notes','POST',b);f.reset();await load()}}/></div>}</details>
}
export function Preferences(){
  const [prefs,setPrefs]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  useEffect(()=>{api('/preferences').then(setPrefs).catch(e=>setError(e.message))},[])
  async function toggle(k){
    const next=Object.fromEntries(Object.entries(prefs).map(([key,v])=>[key,key===k?!v:!!v]));setBusy(true)
    try{await api('/preferences','PUT',next);setPrefs(next);setError('')}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <Section title="Bildirishnoma sozlamalari"><div className="sheet inner choices">{prefs&&Object.entries({chat:'Shaxsiy chat',market:'Yuklar va takliflar',operations:'Buyurtma va hisob holati'}).map(([k,label])=><label key={k}><input type="checkbox" checked={!!prefs[k]} disabled={busy} onChange={()=>toggle(k)}/>{label}</label>)}{error&&<p role="alert">{error}</p>}</div></Section>
}
export function Operations(){
  const [data,setData]=useState(null),[error,setError]=useState('')
  async function load(){try{setData(await api('/operator'));setError('')}catch(e){setError(e.message)}}
  useEffect(()=>{load()},[])
  return <Page title="Operator" description={data?.region||'Murojaatlar va hududiy faoliyat'}>{error&&<p role="alert">{error}</p>}{data&&<>
  {data.health&&<Section title="Server holati"><div className="sheet inner">V{data.health.version} · SQLite {data.health.schema} · {data.health.requests} so‘rov · {data.health.errors} server xatosi · o‘rtacha {data.health.meanMs} ms</div></Section>}
  <Section title="Murojaatlar"><div className="sheet inner">{data.tickets.map(t=><TicketThread key={t.id} ticket={t}/>)}{!data.tickets.length&&'Murojaatlar yo‘q.'}</div></Section>
  {data.permission!=='support'&&<Section title="Hududiy talab"><div className="sheet inner">{data.demand.map(d=><p key={d.origin}>{d.origin} · {d.listings} yuk · o‘rtacha {money(d.averagePrice)}</p>)}{!data.demand.length&&'E’lonlar yo‘q.'}</div></Section>}
  {data.permission==='admin'&&<><Section title="Vakolatlar"><div className="sheet inner">{data.staff.map(s=><p key={s.userId}>{s.name} · {s.permission} {s.region}</p>)}<Form fields={[{name:'email',label:'Xodim elektron pochtasi',type:'email'},{name:'permission',label:'Huquq',options:[['support','Yordam markazi'],['regional','Hududiy operator'],['remove','Huquqni bekor qilish']]},{name:'region',label:'Hududiy operator shahri',options:cities,optional:true}]} onSave={async b=>{await api('/operator/staff','PUT',b);await load()}}/></div></Section>
  <Section title="Tekshirish uchun bekor qilingan tashuvlar"><div className="sheet inner">{data.flags.length?data.flags.map(x=><p key={x.id}>{x.name} · {x.count}</p>):'Uch yoki undan ko‘p bekor qilingan tashuvga ega haydovchilar yo‘q.'}</div></Section></>}</>}</Page>
}
