import {useEffect,useState} from 'react'
import {api} from '../app/api'
import {Form,Section} from '../app/forms'
import {localDay,money} from '../data/places'
export function Maintenance({data,save}){
 const options=data.vehicles.filter(v=>!v.archived).map(v=>[v.id,v.plate])
 return <Section title="Texnik xizmat"><div className="sheet inner">{options.length>0&&<Form fields={[{name:'vehicleId',label:'Transport',options},{name:'kind',label:'Xizmat',options:['Moy','Shina','Ko‘rik','Ta’mir']},{name:'dueOn',label:'Xizmat sanasi',type:'date',min:localDay()},{name:'dueKm',label:'Odometr muddati (0 — faqat sana)',type:'number',min:0,value:0}]} submit="Rejalashtirish" onSave={v=>save('/service','POST',{...v,vehicleId:Number(v.vehicleId)})}/>}
 {data.services.map(s=><details key={s.id}><summary>{s.plate} · {s.kind} · {s.completedOn?'Bajarildi':s.dueOn<=localDay()||(s.dueKm>0&&s.odometer>=s.dueKm)?'Muddati keldi':'Rejada'} · {s.dueOn} {s.dueKm>0&&' · '+s.dueKm+' km'}</summary>
 {!s.completedOn&&<Form fields={[{name:'amount',label:'Haqiqiy xarajat (UZS)',type:'number',min:0,max:1e10}]} submit="Xizmatni yakunlash" onSave={v=>save('/service/'+s.id+'/finish','POST',v)}/>}</details>)}
 {!data.services.length&&'Rejalashtirilgan xizmat yo‘q.'}</div></Section>
}
export function Report({data}){
 const [period,setPeriod]=useState('month'),[doc,setDoc]=useState(null),[error,setError]=useState('')
 useEffect(()=>{let live=true;setDoc(null);setError('');api('/business/report?period='+period).then(v=>{if(live)setDoc(v)}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[period])
 const rows=doc?.entries||[],group=k=>Object.entries(rows.reduce((a,r)=>{if(r[k]!=null)a[r[k]]=(a[r[k]]||0)+r.amount;return a},Object.create(null))).sort((a,b)=>b[1]-a[1])
 const income=rows.reduce((s,r)=>s+Math.max(0,r.amount),0),expense=rows.reduce((s,r)=>s-Math.min(0,r.amount),0)
 const vehicle=id=>data.vehicles.find(v=>String(v.id)===id)?.plate||id
 function csv(){
  const esc=x=>'"'+String(x??'').replace(/^[=+@\t\r-]/,"'$&").replaceAll('"','""')+'"'
  const file=new Blob(['\ufeff'+[['Sana','Toifa','Transport','Yo‘nalish','UZS'],...rows.map(r=>[r.day,r.category,vehicle(String(r.vehicleId||'')),r.route,r.amount])].map(row=>row.map(x=>typeof x==='number'?x:esc(x)).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download='Truckora-biznes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <Section title="Biznes moliyasi"><label>Hisobot davri<select value={period} onChange={e=>setPeriod(e.target.value)}><option value="day">Bugun</option><option value="week">Oxirgi 7 kun</option><option value="month">Oxirgi 30 kun</option></select></label>
 {error&&<p role="alert">{error}</p>}{doc&&<><div className="stats">{[['Tushum',income],['Xarajat',expense],['Sof natija',income-expense]].map(([l,n])=><article key={l}><span>{l}</span><strong>{money(n)}</strong></article>)}</div>
 <p>Davrda hisob yozildi · {money(doc.billed)}. Haqiqiy to‘lov qayd etildi · {money(doc.received)}. To‘lov tushumga ikkinchi marta qo‘shilmaydi.</p><div className="sheet inner">{[['Tushum',income],['Xarajat',expense]].map(([l,n])=><p key={l}>{l} <meter aria-label={l} value={n} max={Math.max(1,income,expense)}/></p>)}<button className="button" onClick={csv}>CSV yuklab olish</button></div>
 <p>Yo‘nalish summasiga transport bo‘yicha kiritilgan taqsimlanmagan xarajatlar kirmaydi.</p><div className="two-panel">{[['Transport bo‘yicha natija','vehicleId'],['Yo‘nalish bo‘yicha yozilgan summa','route']].map(([title,k])=><div key={k} className="sheet inner"><h3>{title}</h3>{group(k).map(([key,n])=><p key={key}>{k==='vehicleId'?vehicle(key):key} · {money(n)}</p>)}</div>)}</div>
 <div className="sheet inner">{rows.map((r,i)=><p key={i}>{r.day} · {r.category} · {r.route||'—'} · {money(r.amount)}</p>)}{!rows.length&&'Bu davrda yozuvlar yo‘q.'}</div></>}</Section>
}
