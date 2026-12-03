import {useState} from 'react'
import {Blank} from '../app/forms'
import {useStore} from '../app/store'
import {Page} from '../components/ui/common'
import {cities,places,money,localDay} from '../data/places'
import {greatCircle} from '../features/analytics/planning'
import {LoadPlanner} from '../components/LoadPlanner'
import {evaluate,distance} from '../features/matching/engine'
function Radar(){
  const {data}=useStore(),[city,setCity]=useState(cities[0]),[radius,setRadius]=useState(250)
  const entries=[...data.cargo.filter(c=>c.status==='open').map(c=>[c.cargoType,c.origin,'Yuk']),...data.drivers.filter(t=>!t.busy&&t.departureDate>=localDay()).map(t=>[t.name,t.currentCity,'Safar'])].map(([name,loc,type])=>({name,loc,type,km:greatCircle(places[city],places[loc])})).filter(x=>x.km<=radius).sort((a,b)=>a.km-b.km)
  return <div className="sheet inner"><h2>Radar</h2><div className="fields"><label>Markaz<select value={city} onChange={e=>setCity(e.target.value)}>{cities.map(c=><option key={c}>{c}</option>)}</select></label><label>Radius (km)<input type="number" min="0" max="3000" value={radius} onChange={e=>setRadius(Math.min(3000,Math.max(0,Number(e.target.value))))}/></label></div><p>Masofa shahar markazlari o‘rtasida to‘g‘ri chiziq bo‘yicha hisoblanadi.</p><div className="row-list">{entries.map((r,i)=><div key={i}>{r.type} · {r.name} · {r.loc} · {Math.round(r.km)} km</div>)}</div>{!entries.length&&<Blank>Radius ichida e’lonlar yo‘q.</Blank>}</div>
}
function Multi(){
  const {data}=useStore(),[trip,setTrip]=useState(''),[ids,setIds]=useState([]),t=data.drivers.find(x=>String(x.id)===trip),cargo=data.cargo.filter(x=>ids.includes(x.id))
  const m=t&&!t.busy&&cargo.length===2&&evaluate(t,cargo)
  let v=0,peak=0;if(m)for(const s of m.stops){v+=s.c.volume*(s.pickup?1:-1);peak=Math.max(peak,v)}
  const valid=m&&peak<=t.availableVolume
  return <div className="sheet inner"><h2>MultiCargo</h2><p>Ikki yukni bitta safarga joylashtirish hisobini solishtiring.</p><label>Safarni tanlang<select value={trip} onChange={e=>setTrip(e.target.value)}><option value="">Tanlang</option>{data.drivers.filter(t=>!t.busy&&t.departureDate>=localDay()).map(t=><option key={t.id} value={t.id}>#{t.id} {t.currentCity} → {t.returnCity}</option>)}</select></label>{data.cargo.filter(c=>c.status==='open').map(c=><label key={c.id} className="check"><input type="checkbox" checked={ids.includes(c.id)} disabled={ids.length===2&&!ids.includes(c.id)} onChange={()=>setIds(ids.includes(c.id)?ids.filter(i=>i!==c.id):[...ids,c.id])}/>{c.cargoType} · {c.weightKg} kg</label>)}{t&&ids.length===2&&<p role="status">{valid?m.route.join(' → ')+' · '+m.peak+' kg · '+peak.toFixed(2)+' m³ · '+money(m.revenue):'Yo‘nalish, sig‘im yoki muddat mos emas.'}</p>}</div>
}
export function Tools(){
  const [tab,setTab]=useState('SmartLoad')
  return <Page title="Yuk rejalash" description="Kuzov sig‘imi, qo‘shma yuklar va yaqin e’lonlarni hisoblang."><div className="tabline">{['SmartLoad','MultiCargo','Radar'].map(k=><button aria-pressed={k===tab} onClick={()=>setTab(k)} key={k}>{k}</button>)}</div>{tab==='SmartLoad'?<LoadPlanner/>:tab==='Radar'?<Radar/>:<Multi/>}</Page>
}
