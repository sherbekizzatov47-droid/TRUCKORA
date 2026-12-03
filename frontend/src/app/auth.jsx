import {createContext,useContext,useEffect,useState} from 'react'
import {ArrowRight,Eye,EyeOff,MapPin} from 'lucide-react'
import {TruckScene} from '../components/TruckScene'
import {useLocale,LocalePicker} from './locale'
import {api} from './api'
import {Brand,Form,roles,profileFields} from './forms'
const Context=createContext(null)
export const useAuth=()=>useContext(Context)
export function Auth({children}){
  const {t}=useLocale()
  const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[network,setNetwork]=useState('')
  async function check(){try{setUser((await api('/session')).user);setNetwork('')}catch(e){setNetwork(e.message)}finally{setLoading(false)}}
  useEffect(()=>{check();const expired=()=>setUser(null);window.addEventListener('truckora:expired',expired);return()=>window.removeEventListener('truckora:expired',expired)},[])
  if(loading||network)return <main className="loading"><Brand/>{network?<><p role="alert">{network}</p><button className="button" onClick={check}>Qayta urinish</button></>:<p>Yuklanmoqda…</p>}</main>
  if(!user)return <Gate onUser={u=>{window.location.hash=new URLSearchParams(location.search).has('ref')?'/moliya':'/';setUser(u)}}/>
  if(!user.onboarded)return <main className="setup"><section><Brand/><p className="eyeline">{t(roles[user.role])}</p><h1>{t('Profilni to‘ldiring')}</h1><p>{t('Shahringiz va aloqa ma’lumotlaringizni kiriting.')}</p><Form fields={profileFields(user.role)} values={user} submit="Ish stolini ochish" onSave={async b=>setUser(await api('/profile','PUT',b))}/></section></main>
  return <Context.Provider value={{user,setUser,logout:async()=>{await api('/logout','POST');setUser(null);window.location.hash='/'}}}>{children}</Context.Provider>
}
function Gate({onUser}){
  const {t,lang}=useLocale()
  useEffect(()=>{document.documentElement.lang=lang},[lang])
  const [reg,setReg]=useState(false),[role,setRole]=useState('owner'),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[terms,setTerms]=useState(false),[strength,setStrength]=useState(0),[factor,setFactor]=useState(false)
  async function send(e){e.preventDefault();const b=Object.fromEntries(new FormData(e.currentTarget));setError('');if(reg&&b.password!==b.confirm){setError('Parollar mos emas.');return}
    setBusy(true);try{onUser((await api(reg?'/register':'/login','POST',{...b,email:b.login,role,terms:b.terms==='on',remember:b.remember==='on'})).user)}catch(e){setError(e.message);if(!reg&&e.message.startsWith('Tasdiql'))setFactor(true)}finally{setBusy(false)}}
  return <main className="access"><section className="access-visual"><TruckScene/><div className="film-brand"><Brand/></div><div className="film-story"><p className="eyeline"><i/> THE FUTURE OF LOGISTICS</p><h1>{t('Har bir kilometr —')}<br/><em>{t('yangi daromad.')}</em></h1><p>{t('Bo‘sh qaytmang. Aqlli logistika bilan oldinga harakatlaning.')}</p></div><span className="film-location"><MapPin size={15}/> O‘zbekiston · Qaytish logistikasi</span></section>
  <section className="access-side"><div className="access-content"><LocalePicker compact/><p className="eyeline">TRUCKORA DISPATCH</p><h2>{t(reg?'Hisob yarating':'Xush kelibsiz.')}</h2><p>{t(reg?'Ish turini tanlang va ma’lumotlaringizni kiriting.':'Yuklar va safarlaringizni bir joyda boshqaring.')}</p>
  <div className="switcher">{[[false,'Kirish'],[true,'Ro‘yxatdan o‘tish']].map(([v,l])=><button key={l} type="button" aria-pressed={reg===v} onClick={()=>{setReg(v);setError('')}}>{t(l)}</button>)}</div>
  <form key={String(reg)} onSubmit={send} className="access-form">{reg&&<><label>{t('Hisob turi')}<select value={role} onChange={e=>setRole(e.target.value)}>{Object.entries(roles).filter(([v])=>v!=='admin').map(([v,l])=><option key={v} value={v}>{t(l)}</option>)}</select></label><div className="paired"><label>{t('Ism va familiya')}<input name="name" autoComplete="name" minLength={2} maxLength={80} required/></label><label>{t('Telefon')}<input name="phone" autoComplete="tel" type="tel" required placeholder="+998"/></label></div></>}
  <label>{t('Elektron pochta')}<input type={reg?'email':'text'} name="login" autoComplete="username" placeholder="ism@kompaniya.uz" required maxLength={100}/></label><label htmlFor="access-password">{t('Parol')}</label><div className="password-wrap"><input onChange={e=>setStrength(Math.min(4,Math.floor(e.target.value.length/6)+Number(/[A-Z]/.test(e.target.value)&&/[^a-zA-Z]/.test(e.target.value))))} name="password" id="access-password" type={visible?'text':'password'} autoComplete={reg?'new-password':'current-password'} minLength={reg?12:1} maxLength={128} required placeholder={t(reg?'Kamida 12 belgi':'Parolingizni kiriting')}/><button type="button" aria-label={t('Parol ko‘rinishi')} aria-pressed={visible} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
  {reg&&<label>{t('Parol mustahkamligi')}<meter max="4" value={strength}/></label>}{!reg&&factor&&<label>{t('Tasdiqlash yoki tiklash kodi')}<input name="code" autoComplete="one-time-code" maxLength={24} required/></label>}{reg&&<><label>{t('Parolni takrorlang')}<input name="confirm" type={visible?'text':'password'} autoComplete="new-password" required/></label><label className="check"><input type="checkbox" name="terms" required/>Foydalanish shartlariga roziman.</label><button className="text-action" type="button" aria-expanded={terms} onClick={()=>setTerms(!terms)}>{t('Foydalanish shartlari')}</button>{terms&&<p className="hint">Hisobingizni himoya qiling va aniq yuk ma’lumotlarini kiriting. Taklifni qabul qilish tashish buyurtmasini yaratadi. Hisob-kitoblar simulyatsiya qilinadi.</p>}</>}
  {!reg&&<label className="check"><input type="checkbox" name="remember"/>{t('Seansni eslab qolish')}</label>}
  {error&&<p role="alert" className="error">{error}</p>}<button disabled={busy} className="button primary">{t(busy?'Kuting…':reg?'Hisob yaratish':'Hisobga kirish')}<ArrowRight size={16}/></button></form><a className="public-link" href={lang==='uz'?'/public/':'/public/'+lang+'/'}>{t('TRUCKORA haqida ↗')}</a></div></section></main>
}
