import {Component,Suspense,lazy,useEffect,useState} from 'react'
import {HashRouter,NavLink,Link,Route,Routes,useLocation} from 'react-router-dom'
import {MotionConfig} from 'motion/react'
import {Activity,Bell,Box,ChartColumn,ChevronRight,Compass,House,Layers,LayoutDashboard,LogOut,Map,Menu,Moon,Package,Settings as Gear,Shield,Sun,Truck,Wallet,X} from 'lucide-react'
import {CommandSearch} from '../components/CommandSearch'
import {useLocale} from './locale'
import {api} from './api'
import {Auth,useAuth} from './auth'
import {Store,useStore} from './store'
import {Action,Brand,roles} from './forms'
import {Page} from '../components/ui/common'
import {Desk,WalletPage,Notices,Settings,Admin} from '../pages/Desk'
import {Cargo} from '../pages/Cargo'
import {Drivers} from '../pages/Drivers'
import {Bookings,Shipment} from '../pages/Bookings'
const Company=lazy(()=>import('../pages/Company').then(m=>({default:m.Company})))
const Copilot=lazy(()=>import('../pages/Copilot').then(m=>({default:m.Copilot})))
const Finance=lazy(()=>import('../pages/Finance').then(m=>({default:m.Finance})))
const Operations=lazy(()=>import('../pages/Operations').then(m=>({default:m.Operations})))
const MapPage=lazy(()=>import('../pages/Map').then(m=>({default:m.MapPage})))
const Intelligence=lazy(()=>import('../pages/Intelligence').then(m=>({default:m.Intelligence})))
const Home=lazy(()=>import('../pages/Home').then(m=>({default:m.Home})))
const Business=lazy(()=>import('../pages/Business').then(m=>({default:m.Business})))
const Tools=lazy(()=>import('../pages/Tools').then(m=>({default:m.Tools})))
const nav=[['/','Ish stoli',LayoutDashboard],['/yuklar','Yuklar bozori',Box],['/haydovchilar','Transport va safarlar',Truck],['/buyurtmalar','Buyurtmalar',Layers],['/xarita','Xarita',Map],['/intelligence','Hisoblagichlar',Activity],['/reja','Yuk rejalash',Compass],['/hamyon','Hisob daftari',Wallet],['/kompaniya','Kompaniya',Truck],['/yordamchi','AI yordamchi',Compass],['/moliya','Moliya',ChartColumn]]
class Boundary extends Component{
  state={err:false}
  static getDerivedStateFromError(){return {err:true}}
  render(){return this.state.err?<Page title="Sahifani ochib bo‘lmadi" description="Qayta yuklab ko‘ring."><button onClick={()=>location.reload()}>Qayta yuklash</button></Page>:this.props.children}
}
function Shell(){
  const {user,logout}=useAuth(),{data}=useStore(),loc=useLocation(),[open,setOpen]=useState(false)
  const [collapsed,setCollapsed]=useState(()=>localStorage.getItem('truckora.sidebar')==='closed')
  const [light,setLight]=useState(()=>localStorage.getItem('truckora.theme')==='light'||(!localStorage.getItem('truckora.theme')&&matchMedia('(prefers-color-scheme: light)').matches))
  useEffect(()=>{document.documentElement.dataset.theme=light?'light':'dark';localStorage.setItem('truckora.theme',light?'light':'dark')},[light])
  useEffect(()=>{setOpen(false);window.scrollTo(0,0)},[loc.pathname,loc.search])
  const [operator,setOperator]=useState(false),{t,lang}=useLocale()
  useEffect(()=>{document.documentElement.lang=lang},[lang])
  useEffect(()=>{let alive=true;api('/operator/access').then(v=>{if(alive)setOperator(!!v.permission)}).catch(()=>{});return()=>{alive=false}},[user.id])
  const unread=data.notifications.filter(n=>!n.seen).length
  const businessAccess=['driver','business'].includes(user.role)
  const items=[...nav,...(businessAccess?[['/business/profit','ProfitMax',Activity],['/business/telegram','Telegram Import',Box],['/business/fleet','Avtopark',Truck],['/business/fuel','Yoqilg‘i',Wallet],['/business/service','Texnik xizmat',Gear],['/business/report','Biznes hisoboti',ChartColumn],['/business/debt','SmartDebt',Wallet],['/business/alerts','SmartAlert',Bell]]:[]),...(user.role==='admin'?[['/admin','Administrator',Shield]]:[]),...(operator?[['/operator','Operator',Activity]]:[])]
  const current=items.find(([url])=>url==='/'?loc.pathname==='/':loc.pathname.startsWith(url))?.[1]||({'/profil':'Sozlamalar','/xabarlar':'Bildirishnomalar','/platforma':'Platforma'}[loc.pathname]||'Truckora')
  return <div className={'workspace'+(collapsed?' rail-collapsed':'')}><a className="skip" href="#workspace-main" onClick={e=>{e.preventDefault();document.querySelector('.main-column main')?.focus()}}>Asosiy mazmunga o‘tish</a>
  {open&&<button className="nav-scrim" aria-label="Menyuni yopish" onClick={()=>setOpen(false)}/>}
  <aside className={'rail '+(open?'is-open':'')}><Link className="rail-brand" to="/"><Brand/></Link><p className="rail-label">MARKETPLACE</p><nav aria-label="Asosiy menyu" onClick={()=>setOpen(false)}>{items.map(([url,l,I])=><div key={url}>{url==='/business/profit'&&<p className="rail-label">BIZNES</p>}<NavLink end={url==='/'} to={url} key={url}><I size={18}/>{t(l)}</NavLink></div>)}</nav><div className="rail-bottom"><Link to="/platforma"><Compass size={17}/>{t('Platforma haqida')}</Link><NavLink to="/profil"><Gear size={17}/>{t('Sozlamalar')}</NavLink><Action kind="rail-exit" onClick={logout}><LogOut size={17}/>{t('Chiqish')}</Action></div></aside>
  <div className="main-column"><header className="topbar"><button className="icon-button desktop-rail" aria-label="Yon menyu" aria-expanded={!collapsed} onClick={()=>{setCollapsed(!collapsed);localStorage.setItem('truckora.sidebar',collapsed?'open':'closed')}}><Menu size={18}/></button><button className="icon-button mobile-only" aria-label="Menyuni ochish" aria-expanded={open} onClick={()=>setOpen(!open)}><Menu size={19}/></button><div className="crumb"><span>Dispatch</span><ChevronRight size={14}/><b>{t(current)}</b></div><div className="top-actions"><CommandSearch/><button className="icon-button" aria-label="Mavzuni almashtirish" onClick={()=>setLight(!light)}>{light?<Moon size={16}/>:<Sun size={16}/>}</button><Link className="icon-button bell" to="/xabarlar" aria-label={'Bildirishnomalar, '+unread+' yangi'}><Bell size={17}/>{unread>0&&<i/>}</Link><Link className="user-link" to="/profil"><span>{user.name.slice(0,1).toUpperCase()}</span><small>{user.name}<b>{roles[user.role]}</b></small></Link></div></header>
  <Boundary key={loc.pathname}><Suspense fallback={<p className="blank" role="status">Yuklanmoqda…</p>}><Routes><Route path="/" element={<Desk/>}/><Route path="/yuklar" element={<Cargo/>}/><Route path="/haydovchilar" element={<Drivers/>}/><Route path="/buyurtmalar" element={<Bookings/>}/><Route path="/buyurtmalar/:id" element={<Shipment key={loc.pathname}/>}/><Route path="/xarita" element={<MapPage/>}/><Route path="/intelligence" element={<Intelligence/>}/><Route path="/reja" element={<Tools/>}/><Route path="/hamyon" element={<WalletPage/>}/><Route path="/kompaniya" element={<Company/>}/><Route path="/yordamchi" element={<Copilot/>}/>{businessAccess&&['profit','telegram','fleet','fuel','service','report','debt','alerts'].map(tab=><Route key={tab} path={'/business/'+tab} element={<Business/>}/>)}<Route path="/moliya" element={<Finance/>}/><Route path="/operator" element={<Operations/>}/><Route path="/profil" element={<Settings/>}/><Route path="/xabarlar" element={<Notices/>}/><Route path="/platforma" element={<Home/>}/>{user.role==='admin'&&<Route path="/admin" element={<Admin/>}/>}<Route path="*" element={<Page title="Sahifa topilmadi" description=""><Link to="/">Ish stoliga qaytish</Link></Page>}/></Routes></Suspense></Boundary></div></div>
}
export function App(){return <MotionConfig reducedMotion="user"><HashRouter><Auth><Store><Shell/></Store></Auth></HashRouter></MotionConfig>}
