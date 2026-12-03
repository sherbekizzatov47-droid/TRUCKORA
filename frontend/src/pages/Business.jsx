import {useEffect,useState} from 'react'
import {Link,useLocation,useSearchParams} from 'react-router-dom'
import {api} from '../app/api'
import {Receivables,Alerts} from '../components/Receivables'
import {BusinessDemo} from '../components/BusinessDemo'
import {vehicles as vehicleTypes} from '../data/places'
import {Maintenance,Report} from '../components/BusinessAccounts'
import {Form,Section,Action} from '../app/forms'
import {useStore} from '../app/store'
import {useAuth} from '../app/auth'
import {Page} from '../components/ui/common'
import {defaults,metrics,result,parseAnnouncement,rankOffers} from '../features/analytics/business'
import {money} from '../data/places'
import {distance} from '../features/matching/engine'
const numeric=(name,label,min,max,step='any')=>({name,label,type:'number',min,max,step})
const fields=[...['title','origin','destination','contact'].map((name,i)=>({name,label:['Yuk nomi','Qayerdan','Qayerga','Aloqa'][i],maxLength:100,optional:i===3})),...metrics.map(([key,label,max])=>numeric(key,label,['loaded','revenue'].includes(key)?1:0,max))]
function summary(v,minMargin=10){
 const p=result(v)
 return (p.profit<0?'Zarar':p.margin<minMargin?'Past marja':'Foydali')+' · '+money(p.profit)+' · '+p.margin.toFixed(1)+'% · '+money(p.profitPerKm)+'/km · Zararsizlik narxi: '+(p.breakEven==null?'—':money(Math.ceil(p.breakEven)))
}
function Quotes({data,save,telegram}){
 const {data:market}=useStore(),[params]=useSearchParams(),cargo=market.cargo.find(c=>String(c.id)===params.get('cargo'))
 const [text,setText]=useState(''),[prefill,setPrefill]=useState(null),[revision,setRevision]=useState(0),[selected,setSelected]=useState([]),[notice,setNotice]=useState('')
 const source=telegram?'telegram':cargo?'market':'manual'
 const values={...defaults,...(cargo?{title:cargo.cargoType,origin:cargo.origin,destination:cargo.destination,weight:cargo.weightKg,revenue:cargo.offeredPriceUZS,loaded:distance(cargo.origin,cargo.destination),commission:5}:{}),...prefill}
 const vehicles=data.vehicles.filter(v=>!v.archived)
 return <><Section title={telegram?'Telegram e’lonini kiriting':'ProfitMax'}><div className="sheet inner">
 {telegram&&<><label>E’lon matni<textarea value={text} maxLength={5000} onChange={e=>setText(e.target.value)}/></label><button className="button" disabled={!text.trim()} onClick={()=>{setPrefill(parseAnnouncement(text));setRevision(revision+1)}}>Maydonlarga ajratish</button><p>Saqlashdan oldin yo‘nalish, kontakt va summani tekshiring.</p></>}
 <Form key={revision+'-'+(cargo?.id||0)} fields={fields} values={values} submit="Hisoblash va saqlash" onSave={async v=>{await save('/quotes','POST',{...v,source});setNotice(summary(v,data.minMargin))}}/>{notice&&<p role="status">{notice}</p>}</div></Section>
 {telegram&&<BusinessDemo/>}<Section title="Hisob tarixi va taqqoslash"><div className="sheet inner">{data.quotes.length===0&&'Hali saqlangan hisob yo‘q.'}{data.quotes.map(q=><details key={q.id}><summary>{q.fields.title} · {q.fields.origin} → {q.fields.destination} · {money(result(q.fields).profit)}</summary><p>{summary(q.fields,data.minMargin)}</p><p>{q.fields.contact}</p>
 <div className="controls"><button className="button" onClick={()=>setSelected(selected.includes(q.id)?selected.filter(id=>id!==q.id):[...selected,q.id])}>{selected.includes(q.id)?'Taqqoslashdan olish':'Taqqoslashga qo‘shish'}</button>
 <Action onClick={()=>navigator.clipboard.writeText(q.fields.title+' · '+q.fields.origin+' → '+q.fields.destination+' · '+money(q.fields.revenue))}>Taklifni nusxalash</Action></div>
 {q.completedOn?<p>Bajarilgan · {q.completedOn}</p>:q.fields.source!=='market'&&vehicles.length>0&&<Form fields={[{name:'vehicleId',label:'Transport',options:vehicles.map(v=>[v.id,v.plate])}]} submit="Haqiqiy tushumni tasdiqlash" onSave={v=>save('/quotes/'+q.id+'/complete','POST',{vehicleId:Number(v.vehicleId)})}/>}</details>)}</div></Section>
 <Section title="ProfitRadar"><div className="sheet inner"><Form fields={[numeric('minMargin','Minimal marja (%)',0,100)]} values={{minMargin:data.minMargin}} submit="Mezonni saqlash" onSave={v=>save('/margin','PUT',v)}/><p>Avval minimal marjaga yetgan takliflar, so‘ng sof foyda va kilometrga foyda bo‘yicha saralanadi. Vaqt kiritilsa, soatlik foyda ham ko‘rsatiladi.</p>{selected.length<2?<p>Tarixdan kamida ikkita taklif tanlang.</p>:<ol>{rankOffers(data.quotes.filter(q=>selected.includes(q.id)),data.minMargin).map(q=><li key={q.id}><strong>{q.fields.title}</strong> · {summary(q.fields,data.minMargin)} · {q.perHour==null?'Vaqt noma’lum':money(q.perHour)+'/soat'}</li>)}</ol>}</div></Section></>
}
function Fleet({data,save,fuel}){
 const {user}=useAuth(),[filter,setFilter]=useState(''),vehicles=data.vehicles.filter(v=>!v.archived),rows=data.fuel.filter(r=>!filter||r.vehicleId===Number(filter))
 return <><div className="controls"><Link to="/haydovchilar" className="button">Transport va safarlar</Link><Link className="button" to="/kompaniya">Kompaniya avtoparki va texnik xizmat</Link></div>
 {!fuel&&<details className="sheet inner"><summary>Transport qo‘shish</summary><Form fields={[{name:'plate',label:'Davlat raqami'},{name:'vehicle',label:'Turi',options:vehicleTypes},numeric('capacityKg','Sig‘im (kg)',1,26000,1),numeric('volume','Hajm (m³)',.01,110)]} onSave={async(b,f)=>{await save('/vehicles','POST',b);f.reset()}}/></details>}
 {!fuel&&data.vehicles.map(v=><Section key={v.id} title={v.plate+' · '+(v.archived?'Arxiv':'Faol')}><div className="sheet inner"><p>{v.vehicle} · {v.capacityKg} kg · {user.name} · {v.completed} yakunlangan bron</p><Form fields={[{name:'model',label:'Model',optional:true},numeric('odometer','Odometr (km)',v.odometer,1e8,1),numeric('expectedFuel','Kutilgan sarf (l/100 km)',1,200),{name:'archived',label:'Arxivga olish',type:'checkbox',optional:true}]} values={v} onSave={b=>save('/vehicles/'+v.id,'PUT',b)}/></div></Section>)}
 {!data.vehicles.length&&<p>Transportni avtoparkka qo‘shish uchun yuqoridagi bo‘limni oching.</p>}
 {fuel&&<><Section title="Yoqilg‘i xaridi"><div className="sheet inner">{vehicles.length>0&&<Form fields={[{name:'vehicleId',label:'Transport',options:vehicles.map(v=>[v.id,v.plate])},numeric('mileage','Odometr (km)',0,1e8,1),numeric('liters','Litr',.01,3000),numeric('price','Litr narxi (UZS)',1,100000,1),{name:'fullTank',label:'Bak to‘liq to‘ldirildi',type:'checkbox',optional:true}]} submit="Xaridni yozish" onSave={b=>save('/fuel','POST',{...b,vehicleId:Number(b.vehicleId)})}/>}</div></Section>
 <Section title="Yoqilg‘i tarixi"><label>Transport filtri<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Barchasi</option>{data.vehicles.map(v=><option value={v.id} key={v.id}>{v.plate}</option>)}</select></label><div className="sheet inner">
 {rows.map((r,i)=>{const vehicle=data.vehicles.find(v=>v.id===r.vehicleId),prior=rows.slice(0,i).findLast(x=>x.vehicleId===r.vehicleId&&x.fullTank),interval=prior&&r.fullTank?rows.filter(x=>x.vehicleId===r.vehicleId&&x.mileage>prior.mileage&&x.mileage<=r.mileage):[],km=prior?r.mileage-prior.mileage:0,sarf=interval.reduce((s,x)=>s+x.liters,0)*100/km
 return <p key={r.id}>{r.occurredOn} · {vehicle.plate} · {r.mileage} km · {r.liters} l × {money(r.price)} = {money(r.amount)}{interval.length>0&&' · '+sarf.toFixed(1)+' l/100 km · '+money(interval.reduce((s,x)=>s+x.amount,0)/km)+'/km'+(sarf>vehicle.expectedFuel?' · Me’yordan yuqori':'')}</p>})}
 {!rows.length&&'Xaridlar yo‘q.'}</div></Section></>}</>
}
export function Business(){
 const loc=useLocation(),[data,setData]=useState(null),[error,setError]=useState('')
 const load=async()=>setData(await api('/business'))
 useEffect(()=>{load().catch(e=>setError(e.message))},[])
 async function save(path,method,fields){await api(path==='/vehicles'?path:'/business'+path,method,fields);await load()}
 const tab=loc.pathname.split('/').pop(),titles={profit:'ProfitMax',telegram:'Telegram Import',fleet:'Avtopark',fuel:'Yoqilg‘i',service:'Texnik xizmat',report:'Biznes hisoboti',debt:'SmartDebt',alerts:'SmartAlert'}
 return <Page title={titles[tab]}>{error&&<p role="alert">{error}</p>}{data?(tab==='debt'?<Receivables data={data} save={save}/>:tab==='alerts'?<Alerts data={data}/>:tab==='report'?<Report data={data}/>:tab==='service'?<Maintenance data={data} save={save}/>:['profit','telegram'].includes(tab)?<Quotes key={loc.pathname+loc.search} telegram={tab==='telegram'} data={data} save={save}/>:<Fleet data={data} fuel={tab==='fuel'} save={save}/>):!error&&'Yuklanmoqda…'}</Page>
}
