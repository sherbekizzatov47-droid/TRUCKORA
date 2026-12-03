import {useEffect,useState} from 'react'
import {api} from '../app/api'
import {Action} from '../app/forms'
import {Select} from './ui/common'
import {cityOptions,money} from '../data/places'
import {routeDistance,shortestOrder} from '../features/analytics/routes'

export function RoutePlanner({onRoute}){
  const [origin,setOrigin]=useState('Samarqand'),[dest,setDest]=useState('Toshkent'),[vias,setVias]=useState([''])
  const [consumption,setConsumption]=useState(30),[fuelPrice,setPrice]=useState(12000),[name,setName]=useState('')
  const [saved,setSaved]=useState([]),[result,setResult]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const stops=[origin,...vias.filter(Boolean),dest]
  const valid=new Set(stops).size===stops.length&&consumption>=1&&consumption<=100&&Number.isInteger(fuelPrice)&&fuelPrice>=1&&fuelPrice<=1000000
  const optimized=valid?shortestOrder(stops):stops
  const originalKm=routeDistance(stops),optimizedKm=routeDistance(optimized)
  const refresh=async()=>setSaved(await api('/saved-routes'))
  useEffect(()=>{refresh().catch(e=>setError(e.message))},[])
  async function show(stops,consumption,fuelPrice){
    const estimate=await api('/route-estimate','POST',{stops})
    setResult({...estimate,cost:Math.round(estimate.km*consumption*fuelPrice/100),stops})
    onRoute(stops,estimate)
  }
  return <section className="sheet inner"><h2>SmartRoute</h2>
    <form className="fields" onSubmit={async e=>{
      e.preventDefault();if(!valid||busy)return
      setError('');setBusy(true)
      try{await show(stops,consumption,fuelPrice)}catch(e){setError(e.message)}finally{setBusy(false)}
    }}>
      <label>Jo‘nash shahri<Select options={cityOptions} value={origin} onChange={e=>setOrigin(e.target.value)}/></label>
      <label>Manzil shahri<Select options={cityOptions} value={dest} onChange={e=>setDest(e.target.value)}/></label>
      {vias.map((via,i)=><label key={i}>{i?'Oraliq shahar '+(i+1):'Oraliq shahar'}<Select placeholder="To‘xtashsiz" options={cityOptions}
        value={via} onChange={e=>setVias(vias.map((old,j)=>i===j?e.target.value:old))}/></label>)}
      <div className="controls"><button className="button" type="button" disabled={vias.length===6} onClick={()=>setVias([...vias,''])}>Bekat qo‘shish</button>
        {vias.length>1&&<button className="button" type="button" onClick={()=>setVias(vias.slice(0,-1))}>Oxirgi bekatni olish</button>}</div>
      <label>Yoqilg‘i (l/100 km)<input type="number" step=".1" min="1" max="100" value={consumption} onChange={e=>setConsumption(Number(e.target.value))}/></label>
      <label>Narxi (so‘m/l)<input type="number" step="1" min="1" max="1000000" value={fuelPrice} onChange={e=>setPrice(Number(e.target.value))}/></label>
      <div className="controls wide"><button className="button primary" disabled={!valid||busy}>Yo‘nalish tuzish</button>
        {optimizedKm<originalKm&&<button className="button" type="button" onClick={()=>setVias(optimized.slice(1,-1))}>Qisqa tartibni qo‘llash · {originalKm-optimizedKm} km</button>}</div>
    </form>
    {!valid&&<p role="status">Shaharlar takrorlanmasligi va yoqilg‘i parametrlari chegaralarda bo‘lishi kerak.</p>}
    {result?.source==='osrm'&&<p role="status">{result.stops.join(' → ')} · {result.source==='osrm'?'OSRM avtomobil yo‘nalishi':'Taxminiy yo‘nalish'} · {result.km.toFixed(1)} km · {result.hours.toFixed(1)} soat · {money(result.cost)}.
      {result.providerUnavailable?' Onlayn servis javob bermadi.':''} Og‘ir transport yo‘l ruxsatlarini alohida tekshiring.</p>}
    {error&&<p className="error" role="alert">{error}</p>}
    <details><summary>Saqlangan yo‘nalishlar ({saved.length})</summary>
      <label>Yo‘nalish nomi<input maxLength="100" value={name} onChange={e=>setName(e.target.value)}/></label>
      <Action disabled={!name.trim()||!valid} onClick={async()=>{await api('/saved-routes','POST',{title:name,stops,consumption,fuelPrice});setName('');await refresh()}}>Yo‘nalishni saqlash</Action>
      {saved.map(r=><div className="row-list" key={r.id}><p><strong>{r.title}</strong> · {r.stops.join(' → ')} · {r.createdAt} UTC</p>
        <Action onClick={async()=>{setOrigin(r.stops[0]);setDest(r.stops.at(-1));setVias(r.stops.length>2?r.stops.slice(1,-1):['']);setConsumption(r.consumption);setPrice(r.fuelPrice);await show(r.stops,r.consumption,r.fuelPrice)}}>Xaritada ochish</Action>
        <Action onClick={async()=>{await api('/saved-routes/'+r.id,'DELETE');await refresh()}}>Yo‘nalishni o‘chirish</Action></div>)}
    </details>
  </section>
}
