import {useCallback,useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {Wallet,Clock3,ReceiptText,Gift} from 'lucide-react'
import {api} from '../app/api'
import {useAuth} from '../app/auth'
import {Action,Blank,Form,Section} from '../app/forms'
import {Page} from '../components/ui/common'
import {localDay,money} from '../data/places'

const kinds={withdraw:'Yechish',refund:'Qaytarish',earnings:'Haydovchi daromadi',freight:'Tashuv xarajati',commission:'Komissiya',subscription:'Obuna'}
const states={pending:'Ko‘rib chiqilmoqda',approved:'Tasdiqlangan',rejected:'Rad etilgan'}
const categories={fuel:'Yoqilg‘i',maintenance:'Texnik xizmat',road:'Yo‘l',office:'Ofis',other:'Boshqa'}
const reasonField={name:'reason',label:'So‘rov sababi',minLength:3,maxLength:350,wide:true}
const dateLabel=value=>new Date(value).toLocaleDateString('uz-UZ',{timeZone:'Asia/Tashkent'})
const tabs=[['wallet','Hamyon'],['reports','Hisobotlar'],['subscriptions','Obuna'],['referrals','Tavsiyalar']]

function QueryForm({doc,role,premium}){
  const [kind,setKind]=useState('statement'),[lang,setLang]=useState('uz'),[format,setFormat]=useState('pdf')
  const [from,setFrom]=useState(localDay(-29)),[to,setTo]=useState(localDay()),[booking,setBooking]=useState('')
  const [scope,setScope]=useState('personal'),[insights,setInsights]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
  const isShipment=['summary','invoice','receipt'].includes(kind)
  const eligible=doc.bookings.filter(b=>kind!=='receipt'||['delivered','completed'].includes(b.status))
  const bookingId=eligible.some(b=>String(b.id)===booking)?booking:String(eligible[0]?.id||'')
  async function submit(event){
    event.preventDefault();setError('');setBusy(true);setInsights(null)
    try{
      const query=new URLSearchParams({kind,from,to,lang,booking:bookingId,scope})
      const response=await fetch('/api/finance/exports/'+format+'?'+query,{credentials:'same-origin',cache:'no-store'})
      if(!response.ok)throw Error((await response.json()).error||'Hujjatni yuklab bo‘lmadi.')
      const blob=await response.blob(),href=URL.createObjectURL(blob),a=document.createElement('a')
      a.href=href;a.download=response.headers.get('content-disposition')?.match(/filename="([^"]+)"/)?.[1]||'TRUCKORA.'+format
      document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(href),15000)
    }catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <div className="sheet inner"><form className="fields" onSubmit={submit}>
    <label>Hujjat<select value={kind} onChange={e=>{setKind(e.target.value);setInsights(null)}}><option value="statement">Moliyaviy ko‘chirma</option>{role==='driver'&&<option value="earnings">Haydovchi daromadi</option>}<option value="summary">Tashuv xulosasi</option><option value="invoice">Tashuv hisobnomasi</option><option value="receipt">Yetkazish dalolatnomasi</option>{premium&&<option value="report">Moliyaviy tahlil</option>}{role==='admin'&&<option value="commission">Platforma komissiyasi</option>}</select></label>
    <label>Hujjat tili<select value={lang} onChange={e=>setLang(e.target.value)}><option value="uz">O‘zbekcha</option><option value="ru">Русский</option><option value="en">English</option></select></label>
    {isShipment?<label className="wide">Tashuv<select value={bookingId} required onChange={e=>setBooking(e.target.value)}>{!eligible.length&&<option value="">Mos tashuv yo‘q</option>}{eligible.map(b=><option key={b.id} value={b.id}>TR-{b.id} · {b.cargoType}</option>)}</select></label>:<><label>Boshlanish sanasi<input type="date" value={from} required max={to} onChange={e=>{setFrom(e.target.value);setInsights(null)}}/></label><label>Tugash sanasi<input type="date" value={to} required min={from} onChange={e=>{setTo(e.target.value);setInsights(null)}}/></label></>}
    {role==='admin'&&kind==='report'&&<label>Qamrov<select value={scope} onChange={e=>{setScope(e.target.value);setInsights(null)}}><option value="personal">Shaxsiy</option><option value="platform">Platforma</option></select></label>}
    <label>Format<select value={format} onChange={e=>setFormat(e.target.value)}><option>pdf</option><option>csv</option><option>xlsx</option></select></label>
    <div className="form-end wide"><button type="submit" className="button primary" disabled={busy||(isShipment&&!eligible.length)}>Hujjatni yuklab olish</button></div>
  </form>{error&&<p className="error" role="alert">{error}</p>}
  {premium&&kind==='report'&&<Action onClick={async()=>setInsights(await api('/finance/analytics?'+new URLSearchParams({from,to,scope})))}>Tahlilni ko‘rish</Action>}
  {insights&&<dl><dt>Yakunlangan tashuv</dt><dd>{insights.completed}</dd><dt>Yalpi tashuv hajmi</dt><dd>{money(insights.gross)}</dd><dt>Operatsion xarajat</dt><dd>{money(insights.operatingCost)}</dd><dt>Sof natija</dt><dd>{money(insights.net)}</dd></dl>}
  </div>
}

export function Finance(){
  const {user}=useAuth(),[doc,setDoc]=useState(null),[admin,setAdmin]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('')
  const keys=useRef(new Map()),incoming=new URLSearchParams(location.search).get('ref')||''
  const [tab,setTab]=useState(incoming?'referrals':'wallet')
  const load=useCallback(async()=>{
    const [current,review]=await Promise.all([api('/finance'),user.role==='admin'?api('/finance/admin'):Promise.resolve(null)])
    setDoc(current);setAdmin(review);setError('')
  },[user.id,user.role])
  useEffect(()=>{load().catch(e=>setError(e.message))},[load])
  // Keep a key across retries after an ambiguous network failure.
  async function save(path,fields,message,method='POST'){
    const signature=JSON.stringify([path,fields])
    if(!keys.current.has(signature)){
      const bytes=crypto.getRandomValues(new Uint8Array(16))
      keys.current.set(signature,Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join(''))
    }
    await api('/finance/'+path,method,{...fields,requestKey:keys.current.get(signature)})
    await load();keys.current.delete(signature);setNotice(message)
  }
  const active=doc?.plans.find(p=>p.id===doc.membership.plan),paid=doc?.plans.filter(p=>p.id!=='free')||[]
  const link=doc?location.origin+location.pathname+'?ref='+doc.referrals.code+'#/moliya':''
  return <Page title="Moliya" action={['driver','business'].includes(user.role)&&<Link className="button" to="/business/report">Biznes hisoboti</Link>} description="Simulyatsiya · Barcha summalar so‘mda.">
    {error&&<div role="alert">{error} <Action onClick={load}>Qayta urinish</Action></div>}
    {!doc&&!error&&<p role="status">Hisob yuklanmoqda…</p>}{doc&&<>
    <div className="stats">{[[Wallet,'Yechish mumkin',money(doc.wallet.available)],[Clock3,'So‘rovlar uchun band',money(doc.wallet.pending)],[ReceiptText,'Hisob qoldig‘i',money(doc.wallet.balance)],[Gift,'Tavsiya ballari',doc.referrals.points]].map(([Icon,label,value])=><article key={label}><Icon size={18}/><span>{label}</span><strong>{value}</strong></article>)}</div>
    <nav aria-label="Moliya bo‘limlari" className="controls">{[...tabs,...(admin?[['admin','Moliya nazorati']]:[])].map(([key,label])=><button type="button" key={key} aria-pressed={tab===key} className={'button '+(tab===key?'primary':'')} onClick={()=>{setTab(key);setNotice('')}}>{label}</button>)}</nav>
    {notice&&<p role="status" className="notice">{notice}</p>}
    {tab==='wallet'&&<>
      <Section title="Tranzaksiyalar">{doc.transactions.length?<div className="row-list">{doc.transactions.map(x=><div key={x.entryId}><div><strong>{kinds[x.kind]}</strong><small>{x.createdAt} UTC {x.bookingId&&<Link to={'/buyurtmalar/'+x.bookingId}> · TR-{x.bookingId}</Link>}</small></div><b>{money(x.amount)}</b></div>)}</div>:<Blank>Hozircha tranzaksiyalar yo‘q.</Blank>}</Section>
      {user.role==='driver'&&<Section title="Mablag‘ yechish">{doc.wallet.available>0?<div className="sheet inner"><Form fields={[{name:'amount',label:'Yechiladigan summa',type:'number',min:1,max:doc.wallet.available},reasonField]} submit="Yechishga so‘rov yuborish" onSave={async(b,f)=>{await save('requests',{...b,kind:'withdraw'},'Yechish so‘rovi yuborildi.');f.reset()}}/></div>:<Blank>Yechishga mablag‘ yo‘q.</Blank>}</Section>}
      {doc.refunds.length>0&&<Section title="Tashuv uchun pulni qaytarish"><div className="sheet inner"><Form fields={[{name:'bookingId',label:'Yakunlangan tashuv',options:doc.refunds.map(b=>[b.id,'TR-'+b.id+' · '+money(b.amount)])},reasonField]} submit="Qaytarishga so‘rov yuborish" onSave={async(b,f)=>{await save('requests',{...b,kind:'refund',bookingId:Number(b.bookingId)},'Qaytarish so‘rovi yuborildi.');f.reset()}}/></div></Section>}
      <Section title="Mening so‘rovlarim">{doc.requests.length?<div className="row-list">{doc.requests.map(r=><div key={r.id}><div><strong>#{r.id} · {kinds[r.kind]} · {states[r.status]}</strong><small>{r.reason}{r.reviewNote&&' · '+r.reviewNote}</small></div><b>{money(r.amount)}</b></div>)}</div>:<Blank>So‘rovlar yo‘q.</Blank>}</Section>
    </>}
    {tab==='reports'&&<><Section title="Hisobotni olish"><QueryForm doc={doc} role={user.role} premium={user.role==='admin'||active?.features.includes('finance.analytics')}/></Section>
      <Section title="Operatsion xarajatlar"><div className="sheet inner"><Form fields={[{name:'category',label:'Xarajat turi',options:Object.entries(categories)},{name:'amount',label:'Miqdori (so‘m)',type:'number',min:1,max:1e11},{name:'occurredOn',label:'Xarajat sanasi',type:'date',value:localDay(),max:localDay()},{name:'note',label:'Xarajat izohi',minLength:2,maxLength:220}]} submit="Xarajatni kiritish" onSave={async(b,f)=>{await save('expenses',b,'Xarajat saqlandi.');f.reset()}}/></div><div className="row-list">{doc.expenses.map(x=><div key={x.id}><div><strong>{categories[x.category]}</strong><small>{x.occurredOn} · {x.note}</small></div><b>{money(x.amount)}</b></div>)}</div></Section></>}
    {tab==='subscriptions'&&<><Section title="Hisob rejasi"><div className="sheet inner"><h3>{active?.title||doc.membership.plan}</h3>{doc.membership.endsAt&&<p>Amal qilish muddati · {dateLabel(doc.membership.endsAt)}</p>}
      {paid.length>0&&doc.membership.plan==='free'&&<Form fields={[{name:'plan',label:'30 kunlik reja',options:paid.map(p=>[p.id,p.title+' · '+money(p.price)])},{name:'confirm',type:'checkbox',label:'30 kunlik simulyatsiya obunasini tasdiqlayman.',wide:true}]} submit="Sinov obunasini faollashtirish" onSave={b=>save('subscriptions',b,'Obuna faollashdi.')}/>}</div></Section>
      <Section title="Obuna tarixi">{doc.history.length?<div className="row-list">{doc.history.map(h=><div key={h.id}><div><strong>{doc.plans.find(p=>p.id===h.plan)?.title||h.plan}</strong><small>{dateLabel(h.startsAt)} — {dateLabel(h.endsAt)}</small></div><b>{money(h.amount)}</b></div>)}</div>:<Blank>Faollashtirilgan obunalar yo‘q.</Blank>}</Section></>}
    {tab==='referrals'&&<><Section title="Taklif va sodiqlik"><div className="sheet inner"><h3>{doc.referrals.level} · {doc.referrals.completed} ta yakunlangan tashuv</h3><p>Taklifingiz orqali kirgan foydalanuvchi birinchi tashuvini yakunlaganda 100 ball olasiz. Silver darajasi 5 ta, Gold darajasi 20 ta yakunlangan tashuvdan boshlanadi.</p><label>Taklif havolasi<input readOnly value={link} onFocus={e=>e.target.select()}/></label><p>Taklif kodi · <b>{doc.referrals.code}</b></p><p>Biriktirilgan hisoblar · {doc.referrals.accepted}. Birinchi tashuvi yakunlanganlar · {doc.referrals.qualified}.</p></div></Section>
      {!doc.referrals.attributed&&!doc.bookings.length&&<Section title="Taklif kodini kiritish"><div className="sheet inner"><Form fields={[{name:'code',label:'Taklif kodi',value:incoming,minLength:16,maxLength:16}]} submit="Kodni biriktirish" onSave={b=>save('referrals',b,'Taklif kodi biriktirildi.')}/></div></Section>}
      <Section title="Ballar tarixi">{doc.referrals.history.length?<div className="row-list">{doc.referrals.history.map((r,i)=><div key={i}><strong>{r.createdAt} UTC</strong><b>+{r.points} ball</b></div>)}</div>:<Blank>Hozircha ballar yo‘q.</Blank>}</Section></>}
    {tab==='admin'&&admin&&<><Section title="Hisoblarni solishtirish"><div className="sheet inner"><p>Jurnalning sof qiymati · {money(admin.reconcile.net)}</p><p>Nomuvofiq tashuvlar · {admin.reconcile.unbalancedBookings}</p><p>Komissiya · {money(admin.reconcile.commissions)} · Obuna · {money(admin.reconcile.subscriptions)}</p></div></Section>
      <Section title="Ko‘rib chiqiladigan so‘rovlar">{!admin.review.length&&<Blank>Ochiq so‘rovlar yo‘q.</Blank>}{admin.review.map(r=><article className="sheet inner" key={r.id}><h3>#{r.id} · {kinds[r.kind]} · {money(r.amount)}</h3><p>{r.name} · {r.reason}</p><Form fields={[{name:'status',label:'Moliya qarori',options:[['approved','Tasdiqlash'],['rejected','Rad etish']]},{name:'reviewNote',label:'Qaror izohi',minLength:3,maxLength:350}]} submit="Qarorni saqlash" onSave={b=>save('admin/requests/'+r.id,b,'Moliya qarori saqlandi.','PUT')}/></article>)}</Section></>}
    </>}
  </Page>
}
