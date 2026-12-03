import {useEffect,useRef,useState} from 'react'
import {places,money} from '../../data/places'

const bounds=[[55.9,37.1],[73.5,45.6]]
const point=name=>[places[name][1],places[name][0]]

export function RoadMap({city,layer,cargo,gps,quote,onRoute,reset}){
  const host=useRef(null),[map,setMap]=useState(null),[error,setError]=useState('')
  useEffect(()=>{
    let instance,observer
    try{
      const gl=window.maplibregl
      gl.setWorkerUrl('/maplibre/maplibre-gl-csp-worker.js')
      instance=new gl.Map({container:host.current,style:'https://tiles.openfreemap.org/styles/liberty',bounds,fitBoundsOptions:{padding:24},attributionControl:true})
      instance.addControl(new gl.NavigationControl(),'top-left')
      instance.on('error',()=>setError('Xarita ma’lumotlarini yuklab bo‘lmadi.'))
      instance.on('load',()=>setMap(instance))
      observer=new ResizeObserver(()=>instance.resize());observer.observe(host.current)
    }catch{setError('Xaritani ochish uchun WebGL va internet kerak.')}
    return ()=>{observer?.disconnect();instance?.remove()}
  },[])
  useEffect(()=>{
    if(!map)return
    const markers=[],gl=window.maplibregl
    function add(coords,label,color,route){
      const body=document.createElement('div');body.textContent=label
      if(route){const button=document.createElement('button');button.className='map-popup-btn';button.textContent='Yo‘lni ko‘rsatish';button.onclick=()=>onRoute(route);body.append(document.createElement('br'),button)}
      const el=document.createElement('button');el.className='freight-pin';el.style.background=color;el.title=label;el.setAttribute('aria-label',label)
      markers.push(new gl.Marker({element:el}).setLngLat(coords).setPopup(new gl.Popup().setDOMContent(body)).addTo(map))
    }
    if(layer==='cities'||layer==='all')for(const name of Object.keys(places))if(!city||city===name)add(point(name),name,'var(--city-mark)')
    if(layer==='cargo'||layer==='all')for(const c of cargo)for(const [i,name] of [c.origin,c.destination].entries())add(point(name),c.cargoType+' · '+name+' · '+money(c.offeredPriceUZS),i?'var(--route-line)':'var(--pickup-mark)',[c.origin,c.destination])
    if(layer==='drivers'||layer==='all')for(const d of gps)add([d.lon,d.lat],d.driverName+' · TR-'+d.bookingId+' · '+d.createdAt+' UTC','var(--gps-line)')
    return ()=>markers.forEach(marker=>marker.remove())
  },[map,city,layer,cargo,gps,onRoute])
  useEffect(()=>{
    if(!map)return
    const coordinates=quote?.source==='osrm'?quote.coordinates.map(([lat,lon])=>[lon,lat]):[]
    const data={type:'FeatureCollection',features:coordinates.length?[{type:'Feature',properties:{},geometry:{type:'LineString',coordinates}}]:[]}
    if(map.getSource('freight-route'))map.getSource('freight-route').setData(data)
    else {map.addSource('freight-route',{type:'geojson',data});map.addLayer({id:'freight-route',type:'line',source:'freight-route',paint:{'line-color':'#096aab','line-width':5}})}
    if(coordinates.length){const box=new window.maplibregl.LngLatBounds();coordinates.forEach(p=>box.extend(p));map.fitBounds(box,{padding:40,duration:0})}
    else if(city)map.jumpTo({center:point(city),zoom:10})
    else map.fitBounds(bounds,{padding:24,duration:0})
  },[map,quote,city,reset])
  return <><div ref={host} className="road-map" aria-label="O‘zbekiston xaritasi"/>{error&&<p role="status">{error}</p>}</>
}
