import {useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {Form,Section} from '../app/forms'
import {useStore} from '../app/store'
import {localDay,money} from '../data/places'
import {equipmentIssue} from '../features/matching/equipment'
import {result} from '../features/analytics/business'

function Payment({debt,save}){
 const key=useRef(null)
 return <Form fields={[{name:'amount',label:'Qabul qilingan to‘lov (UZS)',type:'number',min:1,max:debt.outstanding}]} submit="To‘lovni qayd etish" onSave={async(v,f)=>{
  if(key.current?.amount!==v.amount)key.current={amount:v.amount,requestKey:crypto.randomUUID()}
  await save('/debts/'+debt.id+'/payments','POST',key.current);key.current=null;f.reset()
 }}/>
}
export function Receivables({data,save}){
 const {data:market}=useStore(),[filter,setFilter]=useState('all')
 const options=[...data.quotes.filter(q=>q.completedOn&&!data.debts.some(d=>d.quoteId===q.id)).map(q=>['quote:'+q.id,q.fields.title+' · '+money(q.fields.revenue)]),...market.bookings.filter(b=>b.status==='completed'&&data.vehicles.some(v=>v.driverId===b.driverId)&&!data.debts.some(d=>d.bookingId===b.id)).map(b=>['booking:'+b.id,'TR-'+b.id+' · '+money(b.amount)])]
 return <><Section title="Mijozga hisob yozish"><div className="sheet inner">{options.length?<Form fields={[{name:'source',label:'Bajarilgan tashuv',options},{name:'customer',label:'Mijoz nomi',minLength:2,maxLength:100},{name:'dueOn',label:'To‘lov muddati',type:'date',value:localDay()}]} onSave={v=>save('/debts','POST',v)}/>:<p>Hisob yozish uchun hali hisoblanmagan, bajarilgan tashuv kerak.</p>}</div></Section>
 <Section title="Debitor qarzdorlik"><div className="controls"><select aria-label="Hisoblar filtri" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">Barcha hisoblar</option><option value="late">Muddati o‘tgan</option><option value="paid">To‘langan</option></select><a className="button" href="/api/business/debts/export.csv" download>CSV yuklab olish</a></div>
 {data.debts.filter(d=>filter==='all'||(filter==='paid'?d.outstanding===0:d.outstanding>0&&d.dueOn<localDay())).map(d=><article key={d.id} className="sheet inner"><h3>{d.customer} · #{d.id}</h3><p>{d.outstanding?(d.dueOn<localDay()?'Muddati o‘tgan':'Ochiq'):'To‘langan'} · {d.dueOn}</p><p>Hisob {money(d.amount)} · To‘langan {money(d.paid)} · Qoldiq {money(d.outstanding)}</p>
 {!!d.outstanding&&<Payment debt={d} save={save}/>}<details><summary>To‘lovlar tarixi va hujjat</summary>{data.payments.filter(p=>p.debtId===d.id).map(p=><p key={p.id}>{p.paidOn} · {money(p.amount)}</p>)}<button className="button" onClick={()=>{const page=window.open('','_blank');if(!page)return;page.opener=null;page.document.title='Truckora #'+d.id;const block=page.document.createElement('pre');block.style.whiteSpace='pre-wrap';block.textContent=['TRUCKORA · To‘lov ko‘chirmasi #'+d.id,d.customer,'Tashuv: '+(d.quoteId?'Taklif #'+d.quoteId:'TR-'+d.bookingId),'Berilgan: '+d.issuedOn+' · Muddat: '+d.dueOn,'Hisob: '+money(d.amount),...data.payments.filter(p=>p.debtId===d.id).map(p=>p.paidOn+' · '+money(p.amount)),'Qoldiq: '+money(d.outstanding)].join('\n');page.document.body.append(block);page.print()}}>Ko‘chirmani chop etish</button></details></article>)}{!data.debts.length&&<p>Hisoblar hali yo‘q.</p>}</Section></>
}
export function Alerts({data}){
 const alerts=[],today=localDay()
 for(const v of data.vehicles){const issue=equipmentIssue(v);if(!v.archived&&issue)alerts.push([v.plate+' · '+issue,'fleet'])}
 for(const q of data.quotes){if(result(q.fields).profit<0)alerts.push([q.fields.title+' · taxminiy zarar','profit'])
  if(q.vehicleId&&q.fields.weight>data.vehicles.find(v=>v.id===q.vehicleId)?.capacityKg)alerts.push([q.fields.title+' · og‘irlik transport sig‘imidan katta','fleet'])}
 for(const d of data.debts)if(d.outstanding&&d.dueOn<today)alerts.push([d.customer+' · qarz '+money(d.outstanding),'debt'])
 for(const s of data.services)if(!s.completedOn&&(s.dueOn<=localDay(7)||(s.dueKm>0&&s.dueKm<=s.odometer+500)))alerts.push([s.plate+' · '+s.kind+' · '+s.dueOn,'service'])
 for(const v of data.vehicles){const rows=data.fuel.filter(f=>f.vehicleId===v.id),full=rows.filter(f=>f.fullTank),last=full.at(-1),first=full.at(-2)
  if(first&&last){const rate=100*rows.filter(f=>f.mileage>first.mileage&&f.mileage<=last.mileage).reduce((s,f)=>s+f.liters,0)/(last.mileage-first.mileage)
   if(rate>v.expectedFuel)alerts.push([v.plate+' · '+rate.toFixed(1)+' l/100 km, me’yor '+v.expectedFuel,'fuel'])}}
 return <Section title="SmartAlert">{alerts.length?alerts.map(([msg,to],i)=><p className="sheet inner" key={i}>{msg} · <Link to={'/business/'+to}>Tekshirish</Link></p>):<p>Qayd etilgan ma’lumotlarda ogohlantirish yo‘q.</p>}</Section>
}
