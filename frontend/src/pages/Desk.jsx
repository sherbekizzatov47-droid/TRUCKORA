import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,ArrowRight,Package,Route,CheckCheck,Wallet} from 'lucide-react'
import {useAuth} from '../app/auth'
import {useStore} from '../app/store'
import {api} from '../app/api'
import {Action,Blank,Form,Section,State,roles,profileFields} from '../app/forms'
import {Page} from '../components/ui/common'
import {money} from '../data/places'
import {TicketThread,Preferences} from './Operations'
import {LocalePicker,useLocale} from '../app/locale'
import {Identity} from '../components/Identity'
import {PrivateImage} from '../components/PrivateImage'
import {TruckScene} from '../components/TruckScene'
export function Desk(){
  const {t}=useLocale()
  const {user}=useAuth(),{data}=useStore(),driver=user.role==='driver'
  const done=data.bookings.filter(b=>b.status==='completed'),active=data.bookings.filter(b=>!['completed','cancelled'].includes(b.status))
  const loads=driver?data.matches.length:data.cargo.filter(c=>c.ownerId===user.id&&c.status==='open').length
  const stats=[[Package,driver?'Mos yuklar':'Mening ochiq yuklarim',loads],[Route,'Faol tashuvlar',active.length],[CheckCheck,'Yakunlangan tashuvlar',done.length],[Wallet,driver?'Hisoblangan daromad':'Tashuv xarajati',money(Math.abs(data.ledger.reduce((a,r)=>a+r.amount,0)))]]
  return <Page title="Ish stoli" description={roles[user.role]+' · '+(user.organization||user.name)}><div className="dispatch-hero"><TruckScene/><div className="dispatch-copy"><p className="eyeline"><i/> QAYTISH LOGISTIKASI</p><h2>Har bir kilometr —<br/><em>yangi daromad.</em></h2><Link className="button primary" to={driver?'/haydovchilar':'/yuklar?new=1'}>{t(driver?'Safarlarni boshqarish':'Yuk joylashtirish')}<ArrowUpRight size={17}/></Link></div></div>
    <div className="stats">{stats.map(([Icon,l,v])=><article key={l}><Icon size={18}/><span>{t(l)}</span><strong>{v}</strong></article>)}</div>
    <div className="two-panel"><Section title="Oxirgi tashuvlar" to="/buyurtmalar">{data.bookings.length?<div className="row-list">{data.bookings.slice(0,5).map(b=><Link key={b.id} to={'/buyurtmalar/'+b.id}><div><strong>{b.cargoType}</strong><small>{b.origin} → {b.destination}</small></div><State value={b.status}/></Link>)}</div>:<Blank>Birinchi qabul qilingan taklif shu yerda ko‘rinadi.</Blank>}</Section>
    <Section title="So‘nggi xabarlar" to="/xabarlar">{data.notifications.length?<div className="row-list">{data.notifications.slice(0,4).map(n=><div key={n.id}><div><strong>{n.body}</strong><small>{n.createdAt} UTC</small></div></div>)}</div>:<Blank>Hozircha bildirishnomalar yo‘q.</Blank>}</Section></div></Page>
}
export function WalletPage(){
  const {data}=useStore(),{user}=useAuth()
  return <Page title="Hisob daftari" description="Mahalliy simulyatsiya · UZS. Yozuvlar yakunlangan tashuvlardan hisoblanadi."><div className="sheet inner"><p>{user.role==='driver'?'Haydovchi daromadi':'Tashuv xarajati'}</p><h2>{money(Math.abs(data.ledger.reduce((a,r)=>a+r.amount,0)))}</h2><p>Platforma komissiyasi · 5%</p></div><Section title="Operatsiyalar">{data.ledger.length?<div className="row-list">{data.ledger.map(l=><Link key={l.id} to={'/buyurtmalar/'+l.bookingId}><div><strong>TR-{l.bookingId}</strong><small>{l.createdAt} UTC</small></div><b>{money(l.amount)}</b></Link>)}</div>:<Blank>Hozircha hisob yozuvlari yo‘q.</Blank>}</Section></Page>
}
export function Notices(){
  const {data,save}=useStore()
  return <Page title="Bildirishnomalar" description="Takliflar, tashuvlar va shaxsiy chatdagi yangiliklar." action={data.notifications.some(n=>!n.seen)&&<Action onClick={()=>save('/notifications/read','POST')}>O‘qilgan deb belgilash</Action>}><div className="row-list">{data.notifications.map(n=><div key={n.id} className={n.seen?'':'unread'}><div><strong>{n.body}</strong><small>{n.createdAt} UTC</small></div></div>)}</div>{!data.notifications.length&&<Blank>Hozircha bildirishnomalar yo‘q.</Blank>}</Page>
}
export function Settings(){
  const {user,setUser}=useAuth(),{data,save}=useStore(),[success,setSuccess]=useState('')
  return <Page title="Sozlamalar" description={user.email+' · '+roles[user.role]}>{success&&<p className="notice" role="status">{success}</p>}<div className="two-panel"><Section title="Profil"><div className="sheet inner"><Form fields={profileFields(user.role)} values={user} onSave={async b=>{setUser(await api('/profile','PUT',b));setSuccess('Profil saqlandi.')}}/></div></Section>
  <Section title="Parolni o‘zgartirish"><div className="sheet inner"><Form fields={[{name:'current',label:'Joriy parol',type:'password',autoComplete:'current-password',wide:true},{name:'password',label:'Yangi parol',type:'password',autoComplete:'new-password',minLength:12,maxLength:128,wide:true}]} onSave={async(b,f)=>{await api('/password','PUT',b);f.reset();setSuccess('Parol yangilandi.')}}/></div></Section></div>
  <Section title="Interfeys tili"><div className="sheet inner"><LocalePicker/></div></Section><Preferences/><Identity/><Section title="Yordam markazi"><div className="sheet inner"><Form fields={[{name:'body',label:'Murojaat matni',minLength:3,maxLength:1000,type:'textarea',wide:true}]} submit="Murojaat yuborish" onSave={async(b,f)=>{await save('/support','POST',b);f.reset();setSuccess('Murojaat yuborildi.')}}/>{data.tickets.map(t=><TicketThread key={t.id} ticket={t}/>)}</div></Section></Page>
}
export function Admin(){
  const [items,setItems]=useState(null),[error,setError]=useState('')
  const load=async()=>{try{setItems(await api('/admin'));setError('')}catch(e){setError(e.message)}}
  useEffect(()=>{load()},[])
  return <Page title="Administrator" description="Platforma nazorati">{error&&<p role="alert">{error}</p>}{items&&<><p>Jami hisoblar · {items.users.length} · Hisoblangan komissiya · {money(items.commission)}</p><Section title="Hujjatlarni tekshirish">{items.checks.map(c=><article key={c.id} className="sheet inner"><h3>{c.name}</h3><div className="controls"><PrivateImage label="Shaxs hujjati" id={c.identityDoc} editable={false}/><PrivateImage label="Transport hujjati" id={c.vehicleDoc} editable={false}/></div>{c.status==='pending'?<Form fields={[{name:'status',label:'Qaror',options:[['approved','Tasdiqlash'],['rejected','Rad etish']]},{name:'reason',label:'Izoh',optional:true,maxLength:500}]} submit="Qarorni saqlash" onSave={async b=>{await api('/admin/driver-checks/'+c.id,'PUT',b);await load()}}/>:<p>{c.status==='approved'?'Tasdiqlandi':'Rad etildi'} · {c.reason}</p>}</article>)}</Section><Section title="Murojaatlar">{items.tickets.map(t=><div className="sheet inner" key={t.id}>#{t.id} · {t.body} {t.status==='open'?<Action onClick={async()=>{await api('/admin/tickets/'+t.id,'PUT');await load()}}>{t.bookingId?'Nizoni yopish va tashuvni tiklash':'Yopish'}</Action>:<State value="closed"/>}</div>)}</Section><Section title="Hisoblar"><div className="row-list">{items.users.map(u=><div key={u.id}>{u.name} · {roles[u.role]} · {u.region}</div>)}</div></Section><Section title="Audit jurnali"><div className="row-list">{items.audit.map(a=><div key={a.id}>{a.createdAt} UTC · {a.action} #{a.resource}</div>)}</div></Section></>}</Page>
}
