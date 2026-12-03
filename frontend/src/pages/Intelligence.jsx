import {useState} from 'react'
import {motion} from 'motion/react'
import {Page} from '../components/ui/common'
import {compareReturns,defaultScenario,vehicleAssumptions} from '../features/analytics/intelligence'

const fmt=(value,digits=0)=>value==null?'—':value.toLocaleString('uz-UZ',{maximumFractionDigits:digits})
const mainFields=[
  ['distance','Masofa (km)',1,20000],['detour','Yuk uchun qo‘shimcha masofa (km)',0,20000],
  ['revenue','Yuk narxi (so‘m)',0,1e11],['fuelPrice','Yoqilg‘i narxi (so‘m/l)',0,1e6],
  ['weight','Yuk massasi (kg)',0,60000],['volume','Yuk hajmi (m³)',0,300,.01]
]
const expenseFields=[
  ['capacity','Transport yuk sig‘imi (kg)',1,60000],['volumeCapacity','Kuzov sig‘imi (m³)',1,300,.01],
  ['consumption','Bo‘sh sarf (l/100 km)',.1,150,.1],['loadPremium','To‘la yukda qo‘shimcha sarf (l/100 km)',0,100,.1],
  ['driver','Haydovchi safar xarajati (so‘m)',0,1e9],['maintenance','Texnik xizmat (so‘m/km)',0,1e6],
  ['road','Yo‘l to‘lovi (so‘m/km)',0,1e6],['expenses','Boshqa xarajatlar (so‘m)',0,1e9],
  ['commission','Komissiya (%)',0,100,.01],['marginLow','Quyi maqsadli marja (%)',0,99,.1],
  ['marginHigh','Yuqori maqsadli marja (%)',0,99,.1],['urgency','Shoshilinchlik ustamasi (%)',0,100,.1]
]
const multiFields=[
  ['additionalDistance','Ikkinchi yuk uchun qo‘shimcha masofa (km)',0,20000],
  ['additionalWeight','Ikkinchi yuk massasi (kg)',0,60000],['additionalVolume','Ikkinchi yuk hajmi (m³)',0,300,.01],
  ['additionalRevenue','Ikkinchi yuk narxi (so‘m)',0,1e11]
]
export function Intelligence(){
  const [values,setValues]=useState(defaultScenario),[vehicle,setVehicle]=useState('Tentli fura'),[selected,select]=useState('loaded')
  const v=Object.fromEntries(Object.entries(values).map(([k,n])=>[k,Number(n)]))
  const invalid=[...mainFields,...expenseFields,...multiFields,['co2Factor','',0,10],['displaced','',0,20000]].some(([k,,min,max])=>
    values[k]===''||!Number.isFinite(v[k])||v[k]<min||v[k]>max)||v.marginLow>v.marginHigh
  const results=!invalid&&compareReturns(v),names={empty:'Bo‘sh qaytish',loaded:'Bitta yuk',multi:'MultiCargo'},r=results?.[selected]
  function inputs(fields){return <div className="fields">{fields.map(([k,label,min,max,step=1])=>
    <label key={k}>{label}<input type="number" min={min} max={max} step={step} required value={values[k]} onChange={e=>setValues({...values,[k]:e.target.value})}/></label>)}</div>}
  return <Page title="Truckora Intelligence" description="SmartPrice, SmartFuel va ProfitMax bilan qaytish safarlarini solishtiring.">
    <div className="two-panel"><section className="sheet inner"><h2>Safar parametrlari</h2>
      <label>Transport toifasi<select value={vehicle} onChange={e=>{const type=e.target.value;setVehicle(type);setValues({...values,...vehicleAssumptions[type]})}}>
        {Object.keys(vehicleAssumptions).map(k=><option key={k}>{k}</option>)}</select></label>
      {inputs(mainFields)}
      <details><summary>Xarajatlar va narx taxminlari</summary>{inputs(expenseFields)}</details>
      <details><summary>Ikkinchi yuk</summary>{inputs(multiFields)}</details>
      <p className="hint">Sarf yuk massasiga mutanosib oshadi. Komissiya tushumdan olinadi. Har bir xarajat butun so‘mgacha yaxlitlanadi.</p>
    </section><section className="sheet inner"><h2>ProfitMax</h2>
      {invalid?<p role="status" className="error">Raqamlarni belgilangan chegaralarda kiriting. Yuqori marja quyi marjadan kam bo‘lmasin.</p>:<>
        <div className="tabline">{Object.entries(names).map(([k,n])=><button key={k} aria-pressed={selected===k} onClick={()=>select(k)}>{n}</button>)}</div>
        {r.capacityFit?<><div className="profit-highlight"><span>Taxminiy sof foyda</span><strong>{fmt(r.profit)} so‘m</strong></div>
        <dl>{[['Yo‘l (km)',r.distance,1],['Yoqilg‘i (l)',r.liters,2],['Yoqilg‘i xarajati',r.fuel],['Yo‘l to‘lovi',r.tolls],['Texnik xizmat',r.service],
          ['Operatsion xarajatlar',r.operating],['Yalpi tushum',r.revenue],['Platforma komissiyasi',r.fee],['Jami xarajat',r.cost],
          ['Sof marja (%)',r.margin,2],['Zararsizlik narxi',r.breakEven==null?null:Math.ceil(r.breakEven)],['Sof foyda / km',r.profitPerKm,2],['Xarajat / km',r.costPerKm,2],['Sig‘im bandligi (%)',r.utilization,1]].map(([l,n,d])=>
          <div className="spread titan-metric" key={l}><dt>{l}</dt><dd>{fmt(n,d)}</dd></div>)}</dl>
        {selected!=='empty'&&<p>SmartPrice · mijoz uchun taxminiy narx oralig‘i {r.high===null?'marja va komissiya sabab hisoblanmaydi':fmt(r.low)+' – '+fmt(r.high)+' so‘m'}.</p>}</>:
        <p role="status" className="error">Tanlangan yuklar transport sig‘imidan oshadi.</p>}
        <h3>Sof foyda taqqoslash</h3>
        {Object.entries(names).map(([k,n])=>{const item=results[k],max=Math.max(1,...Object.keys(names).filter(k=>results[k].capacityFit).map(k=>Math.abs(results[k].profit)))
          return <div key={k} style={{marginBottom:8}}><div className="spread"><span>{n}</span><strong>{item.capacityFit?fmt(item.profit)+' so‘m':'Sig‘maydi'}</strong></div>
            {item.capacityFit&&<motion.div aria-hidden="true" initial={false} animate={{width:Math.abs(item.profit)*100/max+'%'}} style={{height:5,background:item.profit<0?'#bb745c':'#619e82',borderRadius:3}}/>}</div>})}
        <p className="hint">Narx oralig‘i tahrirlanadigan xarajat va marja farazlaridan hisoblanadi.</p>
      </>}
    </section></div>
    <section className="sheet inner"><h2>Yoqilg‘i va CO₂ ta’siri</h2>
      <p>Bo‘sh qaytish va alohida yuk tashish ssenariysini qaytishda yuk olib ketish bilan solishtiring. Musbat farq tejashni bildiradi.</p>
      {inputs([['displaced','Almashtirilgan alohida tashuv (km)',0,20000],['co2Factor','Emissiya koeffitsiyenti (kg CO₂/l)',0,10,.01]])}
      {results?.loaded.capacityFit&&<p>Taxminiy farq · {fmt(results.savedLiters,2)} l · {fmt(results.savedCo2,2)} kg CO₂. To‘ldirilgan qaytish yo‘li · {fmt(v.distance)} km.</p>}
    </section>
  </Page>
}
