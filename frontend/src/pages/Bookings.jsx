import {useCallback,useEffect,useState} from 'react'
import {Link,useParams} from 'react-router-dom'
import {Download,ArrowRight,MapPin} from 'lucide-react'
import {useAuth} from '../app/auth'
import {useStore} from '../app/store'
import {api} from '../app/api'
import {Action,Blank,Form,Section,State,labels} from '../app/forms'
import {Page,Dialog} from '../components/ui/common'
import {BookingChat} from '../components/BookingChat'
import {PrivateImage} from '../components/PrivateImage'
import {money} from '../data/places'
const single=(name,label,maxLength)=>[{name,label,maxLength,wide:true}]
export function Bookings(){
  const {user}=useAuth(),{data,save}=useStore(),[edit,setEdit]=useState(null)
  return <Page title="Buyurtmalar" description="Narx takliflarini ko‘rib chiqing va tashuvlarni kuzating."><Section title="Tashuvlar"><div className="row-list">{data.bookings.map(b=><div key={b.id}><span className="mono">TR-{b.id}</span><div><strong>{b.cargoType}</strong><small>{b.origin} → {b.destination}</small></div><State value={b.status}/><Link className="button small" to={'/buyurtmalar/'+b.id}>Buyurtmani ochish</Link></div>)}</div>{!data.bookings.length&&<Blank>Taklif qabul qilinganda buyurtma shu yerda paydo bo‘ladi.</Blank>}</Section>
  <Section title="Narx takliflari"><div className="cargo-grid">{data.offers.map(o=>{const c=data.cargo.find(c=>c.id===o.cargoId);return <article className="sheet load-card" key={o.id}><div className="spread"><p className="eyeline">TAKLIF #{o.id}</p><State value={o.status}/></div><h3>{c?.cargoType}</h3><p>{o.driverName} · {c?.origin} → {c?.destination}</p><strong>{money(o.amount)}</strong>{o.status==='pending'&&<div className="controls card-end">{o.lastProposerId===user.id?<><button className="button small" onClick={()=>setEdit(o)}>Narxni o‘zgartirish</button><Action kind="button small" onClick={()=>save('/offers/'+o.id,'PUT',{action:o.driverId===user.id?'withdraw':'reject',expectedRevision:o.revision})}>Qaytarib olish</Action></>:<><Action kind="button primary small" onClick={()=>save('/offers/'+o.id+'/accept','POST',{expectedAmount:o.amount,expectedRevision:o.revision})}>Qabul qilish va bronlash</Action><Action kind="button small" onClick={()=>save('/offers/'+o.id,'PUT',{action:o.driverId===user.id?'withdraw':'reject',expectedRevision:o.revision})}>Rad etish</Action>{c?.negotiable!==0&&<button className="button small" onClick={()=>setEdit(o)}>Qarshi taklif</button>}</>}</div>}</article>})}</div>{!data.offers.length&&<Blank>Hozircha narx takliflari yo‘q.</Blank>}</Section>
  {edit&&<Dialog title="Taklifni tahrirlash" onClose={()=>setEdit(null)}><Form fields={[{name:'amount',label:'Taklif narxi (so‘m)',type:'number',min:1,value:edit.amount}]} onSave={async b=>{await save('/offers/'+edit.id,'PUT',{...b,action:edit.lastProposerId===user.id?'edit':'counter',expectedRevision:edit.revision});setEdit(null)}}/></Dialog>}</Page>
}
export function Shipment(){
  const {id}=useParams(),{user}=useAuth(),{data,save}=useStore(),base='/bookings/'+id
  const [record,setRecord]=useState(null),[secret,setSecret]=useState(null),[error,setError]=useState(''),[dispute,setDispute]=useState(false)
  const b=data.bookings.find(x=>String(x.id)===id)
  const load=useCallback(async()=>{const r=await api(base);setRecord(r);setError('')},[base])
  useEffect(()=>{let alive=true;let serial=0;async function poll(){const s=++serial;try{const r=await api(base);if(alive&&s===serial){setRecord(r);setError('')}}catch(e){if(alive)setError(e.message)}}poll();const t=setInterval(poll,2000);return()=>{alive=false;clearInterval(t)}},[base])
  async function act(path,body){await save(base+path,'POST',body);await load()}
  if(!b||!record)return <Page title="Buyurtma" description={error||(!b?'Buyurtma topilmadi.':'Yuklanmoqda…')}><Link className="button" to="/buyurtmalar">Buyurtmalarga qaytish</Link></Page>
  const owner=b.ownerId===user.id,status=record.status,stage=status==='booked'?'pickup':status==='transit'?'delivered':null
  return <Page title={'TR-'+String(b.id).padStart(5,'0')} description={b.cargoType+' · '+b.origin+' → '+b.destination} action={<a className="button" href={'/api'+base+'/contract.pdf'} download><Download size={16}/> Shartnoma PDF</a>}>
  {error&&<p role="alert" className="error">{error}</p>}<div className="shipment-summary"><State value={status}/><strong>{money(b.amount)}</strong><span>{b.ownerName} · {b.driverName}</span></div>
  <div className="two-panel"><div><div className="controls"><a className="button" href={'/api'+base+'/contract.pdf?kind=order'} download>Transport buyurtmasi PDF</a>{record.events.some(e=>e.status==='delivered')&&<a className="button" href={'/api'+base+'/contract.pdf?kind=delivery'} download>Yetkazish tasdig‘i PDF</a>}</div><Section title="Tashuv jarayoni"><ol className="timeline">{record.events.map(e=><li key={e.id}><span>{labels[e.status]}</span><small>{e.createdAt} UTC</small></li>)}</ol></Section>
  <Section title="Tashuv amallari"><div className="sheet inner">{stage&&owner&&<><p>Haydovchiga {stage==='pickup'?'yukni olish':'yukni topshirish'} vaqtida bir martalik kodni bering.</p><Action onClick={async()=>setSecret({...await api(base+'/code','POST',{stage}),stage})}>Tasdiqlash kodi yaratish</Action>{secret?.stage===stage&&<div className="code"><img src={secret.qr} width="96" height="96" alt="Tasdiqlash kodi QR"/><div><output data-testid="verification-code">{secret.code}</output><small>Amal qiladi · {new Date(secret.expires).toLocaleTimeString('uz-UZ')}</small></div></div>}</>}
  {stage&&!owner&&<Form fields={[{name:'code',label:'Bir martalik kod',pattern:'[0-9]{6}',maxLength:6,inputMode:'numeric',wide:true}]} submit={stage==='pickup'?'Yukni olishni tasdiqlash':'Yetkazishni tasdiqlash'} onSave={v=>act('/status',{...v,status:stage})}/>}
  {status==='pickup'&&!owner&&<Action kind="button primary" onClick={()=>act('/status',{status:'transit'})}>Safarni boshlash</Action>}
  {status==='delivered'&&owner&&<Action kind="button primary" onClick={()=>act('/status',{status:'completed'})}>Tashuvni yakunlash</Action>}
  {status==='booked'&&<Action kind="text-action" onClick={()=>window.confirm('Bronni bekor qilasizmi?')&&act('/status',{status:'cancelled'})}>Bronni bekor qilish</Action>}
  {['pickup','transit','delivered'].includes(status)&&<button className="text-action" onClick={()=>setDispute(true)}>Nizo ochish</button>}
  {status==='completed'&&<p>Hisob-kitob simulyatsiyasi bajarildi. <Link to="/hamyon">Hisob yozuvlari <ArrowRight size={14}/></Link></p>}
  {['disputed','cancelled'].includes(status)&&<p>{labels[status]}</p>}</div></Section>
  {['transit','delivered','completed'].includes(status)&&<Section title="Joylashuv"><div className="sheet inner">{status==='transit'&&!owner&&<Action onClick={async()=>{if(!navigator.geolocation)throw Error('Geolokatsiya mavjud emas.');const p=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,()=>no(Error('Joylashuvni olish uchun ruxsat kerak.')),{timeout:12000}));await act('/location',{lat:p.coords.latitude,lon:p.coords.longitude})}}><MapPin size={16}/> Joylashuvimni yuborish</Action>}{record.locations.length?<ul>{record.locations.slice(0,5).map(p=><li key={p.id}>{p.lat.toFixed(5)}, {p.lon.toFixed(5)} · {p.createdAt} UTC</li>)}</ul>:<p>Haydovchidan joylashuv hali kelmadi.</p>}</div></Section>}
  {(record.pickupPhoto||(!owner&&['booked','pickup'].includes(status)))&&<Section title="Olib ketish dalili"><div className="sheet inner"><PrivateImage label="Yukni olish rasmi" id={record.pickupPhoto} src={'/api'+base+'/pickup-photo?t='+encodeURIComponent(record.pickupPhoto||'')} uploadPath={'/api'+base+'/pickup-photo'} editable={!owner&&['booked','pickup'].includes(status)} refresh={load}/></div></Section>}
  {(['transit','delivered'].includes(status)||record.proof)&&<Section title="Topshirish dalili"><div className="sheet inner"><PrivateImage kind="delivery" resource={b.id} label="Yetkazish rasmi" id={record.proof} editable={!owner&&['transit','delivered'].includes(status)} refresh={load}/></div></Section>}
  </div><div><Section title="Buyurtma chati"><BookingChat base={base} messages={record.messages} userId={user.id} act={act} load={load}/></Section>
  {status==='completed'&&<Section title="Baholash"><div className="sheet inner">{record.reviews.map(r=><p key={r.id}><strong>{r.stars} / 5</strong> · {r.body}</p>)}{!record.reviews.some(r=>r.authorId===user.id)&&<Form fields={[{name:'stars',label:'Baho',options:[5,4,3,2,1],value:5},{name:'body',label:'Izoh',optional:true,maxLength:500}]} submit="Baho berish" onSave={v=>act('/reviews',{...v,stars:Number(v.stars)})}/>}</div></Section>}</div></div>
  {dispute&&<Dialog title="Nizo ochish" onClose={()=>setDispute(false)}><Form fields={single('reason','Nizo sababi',1000)} onSave={async v=>{await act('/status',{status:'disputed',...v});setDispute(false)}}/></Dialog>}</Page>
}
