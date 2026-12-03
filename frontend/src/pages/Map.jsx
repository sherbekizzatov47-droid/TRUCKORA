import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Page, Select } from '../components/ui/common'
import { cityOptions, places, money } from '../data/places'
import {RoadMap} from '../components/maps/RoadMap'
import {api} from '../app/api'
import {useAuth} from '../app/auth'
import {RoutePlanner} from '../components/RoutePlanner'
import { useStore } from '../app/store'

const baseRoute = ['Samarqand','Jizzax','Toshkent']
export function MapPage() {
  const {data} = useStore()
  const [params,setParams] = useSearchParams()
  const [layer,setLayer] = useState('all')
  const [city,setCity] = useState('')
  const [reset,setReset]=useState(0)
  const driver = data.drivers.find(d => String(d.id) === params.get('driver'))
  const [selectedRoute,setSelectedRoute] = useState(null)
  const [estimate,setEstimate]=useState(null)
  const shownRoute = selectedRoute || (driver ? [driver.currentCity,driver.returnCity] : baseRoute)
  const cargo = data.cargo.filter(c => c.status === 'open' && (!city || [c.origin,c.destination].includes(city)))
  const drivers = data.drivers.filter(d => !city || d.currentCity === city)
  const routeKey = shownRoute.join('|'),frame=useRef(null),{user}=useAuth()
  const [tracking,setTracking]=useState(null),[issue,setIssue]=useState(''),[full,setFull]=useState(false)
  const active=data.bookings.find(b=>b.driverId===user.id&&b.status==='transit')
  useEffect(()=>{
    if(!tracking||active?.id!==tracking)return
    let live=true,last=0
    const watch=navigator.geolocation.watchPosition(async position=>{
      if(!live||Date.now()-last<10000)return
      last=Date.now()
      try{await api('/bookings/'+tracking+'/location','POST',{lat:position.coords.latitude,lon:position.coords.longitude})}
      catch(e){if(live){setIssue(e.message);setTracking(null)}}
    },()=>{if(live){setIssue('GPS ruxsati yoki signal mavjud emas.');setTracking(null)}},{enableHighAccuracy:true,timeout:20000})
    return ()=>{live=false;navigator.geolocation.clearWatch(watch)}
  },[tracking,active?.id])
  useEffect(()=>{
    if(!driver&&!selectedRoute){setEstimate(null);return}
    if(estimate?.key===routeKey)return
    let live=true
    api('/route-estimate','POST',{stops:shownRoute}).then(quote=>{if(live)setEstimate({key:routeKey,quote})}).catch(()=>{if(live)setEstimate({key:routeKey,quote:{source:'offline'}})})
    return ()=>{live=false}
  },[routeKey,!!driver,selectedRoute])
  useEffect(()=>{const change=()=>setFull(!!document.fullscreenElement);document.addEventListener('fullscreenchange',change);return ()=>document.removeEventListener('fullscreenchange',change)},[])
  const quote=(driver||selectedRoute)&&estimate?.key===routeKey?estimate.quote:null
  return <Page title="O‘zbekiston xaritasi"><div className="live-layout"><aside className="route-side"><RoutePlanner onRoute={(stops,quote)=>{setSelectedRoute(stops);setEstimate({key:stops.join('|'),quote});setParams({})}}/></aside>
    <section className="live-panel" ref={frame}>
    <div className="surface filters map-filters">
      <label>Qatlam<Select value={layer} onChange={e => setLayer(e.target.value)} options={ [['all','Barcha belgilar'],['cargo','Yuklar'],['drivers','Haydovchilar'],['cities','Shaharlar']] }/></label>
      <label>Shahar<Select value={city} onChange={e => {setCity(e.target.value);setSelectedRoute(null);setParams({})}} placeholder="Barcha shaharlar" options={cityOptions}/></label>
      <button className="button" onClick={() => {setCity('');setSelectedRoute(null);setParams({});setLayer('all');setReset(v=>v+1)}}>Umumiy ko‘rinish</button>
      <button className="button" onClick={async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await frame.current.requestFullscreen()}catch{setIssue('To‘liq ekran mavjud emas.')}}}>{full?'Ekranni kichraytirish':'To‘liq ekran'}</button>
      {active&&<button className="button" onClick={()=>{setIssue('');if(!navigator.geolocation)setIssue('GPS mavjud emas.');else setTracking(tracking===active.id?null:active.id)}}>{tracking===active.id?'GPS ulashishni to‘xtatish':'GPS joylashuvini ulashish'}</button>}
    </div>
    <div className="surface map-frame"><RoadMap city={city} layer={layer} cargo={cargo} gps={data.gps} quote={quote} onRoute={setSelectedRoute} reset={reset}/></div>
    <div className="map-legend" role="status">{issue&&<span>{issue}</span>}{!data.gps.length&&<span>Ulashilgan GPS joylashuvi yo‘q.</span>}{quote&&<span>{quote.source==='osrm'?shownRoute.join(' → ')+' · '+quote.km.toFixed(1)+' km · '+Math.round(quote.hours*60)+' daqiqa':'Avtomobil marshruti mavjud emas.'}</span>}</div></section></div>
    <details className="surface map-directory">
      <summary>Xaritadagi joylar va e’lonlar</summary>
      {layer==='cities'&&<p>{city||Object.keys(places).join(' · ')}</p>}
      {(layer === 'all' || layer === 'cargo') && <ul>{cargo.map(c => <li key={c.id}><div><strong>{c.cargoType}</strong><p>{c.origin} → {c.destination} · {money(c.offeredPriceUZS)}</p></div><button className="button small" onClick={() => setSelectedRoute([c.origin,c.destination])}>Yo‘lni ko‘rsatish</button></li>)}</ul>}
      {(layer === 'all' || layer === 'drivers') && <ul>{drivers.map(d => <li key={d.id}><div><strong>{d.name}</strong><p>{d.currentCity} → {d.returnCity}</p></div><button className="button small" onClick={() => {setSelectedRoute(null);setParams({driver:d.id})}}>Yo‘lni ko‘rsatish</button></li>)}</ul>}
      {!cargo.length && layer === 'cargo' && <p>Bu shahar uchun ochiq yuklar yo‘q.</p>}
      {!drivers.length && layer === 'drivers' && <p>Bu shahar uchun haydovchilar yo‘q.</p>}
    </details>
  </Page>
}
