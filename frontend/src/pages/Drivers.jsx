import {useState} from 'react'
import {ArrowRight,Truck} from 'lucide-react'
import {useAuth} from '../app/auth'
import {useStore} from '../app/store'
import {Blank,Form,Section} from '../app/forms'
import {Page,Dialog} from '../components/ui/common'
import {cities,vehicles,localDay,money} from '../data/places'
import {DriverCheck} from '../components/DriverCheck'
import {equipmentIssue,tripEquipmentIssue} from '../features/matching/equipment'
import {Bidding} from './Cargo'
export function Drivers(){
  const {user}=useAuth(),{data,save}=useStore(),[modal,setModal]=useState(''),[editing,setEditing]=useState(null),[selected,setSelected]=useState(null),[city,setCity]=useState('')
  const driver=user.role==='driver',trips=data.drivers.filter(t=>(!driver||t.driverId===user.id)&&(!city||t.currentCity===city))
  const c=data.cargo.find(c=>c.id===selected)
  const vehicleFields=[{name:'plate',label:'Davlat raqami',maxLength:18},{name:'vehicle',label:'Transport turi',options:vehicles,value:vehicles[0]},{name:'capacityKg',label:'Maksimal yuk (kg)',type:'number',min:1,max:26000},{name:'volume',label:'Kuzov hajmi (m³)',type:'number',min:.01,max:110,step:'.01'}]
  const tripFields=[{name:'vehicleId',label:'Transport',options:data.vehicles.map(v=>[v.id,v.plate+' · '+v.vehicle]),value:data.vehicles[0]?.id},{name:'departureDate',label:'Safar sanasi',type:'date',min:localDay()},{name:'currentCity',label:'Qayerdan',options:cities},{name:'returnCity',label:'Qayerga',options:cities},{name:'start',label:'Jo‘nash vaqti',type:'time',value:'06:00'},{name:'end',label:'Tugash vaqti',type:'time',value:'22:00'},{name:'availableKg',label:'Bo‘sh sig‘im (kg)',type:'number',min:1,max:26000},{name:'availableVolume',label:'Bo‘sh hajm (m³)',type:'number',min:.01,max:110,step:'.01'}]
  return <Page title={driver?'Transport va safarlar':'Haydovchilar'} description="Qaytish yo‘nalishlari, transport turi va bo‘sh sig‘im." action={driver&&<div className="controls"><button className="button" onClick={()=>{setEditing(null);setModal('vehicle')}}>Transport qo‘shish</button>{!!data.vehicles.length&&<button className="button primary" onClick={()=>{setEditing(null);setModal('trip')}}>Safar yaratish</button>}</div>}>
    {driver&&<Section title="Mening transportlarim">{data.vehicles.length?<div className="row-list">{data.vehicles.map(v=><div key={v.id}><Truck size={21}/><strong>{v.plate}</strong><span>{v.vehicle} · {v.capacityKg} kg · {v.volume} m³</span>{equipmentIssue(v)&&<small role="status">{equipmentIssue(v)}</small>}<button className="button small" onClick={()=>{setEditing(v);setModal('vehicle')}}>Transportni tahrirlash</button></div>)}</div>:<Blank>Birinchi safardan oldin transport ma’lumotlarini kiriting.</Blank>}</Section>}
    {driver&&<DriverCheck/>}
    <Section title={driver?'Qaytish safarlarim':'E’lon qilingan safarlar'}><select className="compact" aria-label="Safar shahrini tanlash" value={city} onChange={e=>setCity(e.target.value)}><option value="">Barcha shaharlar</option>{cities.map(x=><option key={x}>{x}</option>)}</select><div className="cargo-grid">{trips.map(t=><article className="sheet load-card" key={t.id}><p className="eyeline">SAFAR #{t.id} · {t.busy?'Band':'E’lon qilingan'}</p><h3 className="journey">{t.currentCity}<ArrowRight size={16}/>{t.returnCity}</h3><p>{t.name}{t.verified?' · Tasdiqlangan':''} · {t.vehicle}</p><p>{t.departureDate} · {t.start}–{t.end}</p><strong>{t.availableKg} kg · {t.availableVolume} m³</strong>{driver&&<><small>{tripEquipmentIssue(t)}</small><button className="button small" onClick={()=>{setEditing(t);setModal('trip')}}>Safarni tahrirlash</button></>}</article>)}</div>{!trips.length&&<Blank>Safarlar topilmadi.</Blank>}</Section>
    {driver&&<Section title="SmartMatch">{data.matches.length?<div className="row-list">{data.matches.map(m=><div key={m.tripId+'-'+m.cargoId}><strong>{m.score}/100</strong><div><b>{data.cargo.find(c=>c.id===m.cargoId)?.cargoType}</b><small>{m.route.join(' → ')} · Safar #{m.tripId} · +{m.extra} km</small></div><button className="button small" onClick={()=>setSelected(m.cargoId)}>Taklif berish</button></div>)}</div>:<Blank>Sig‘im, yo‘nalish va sana bo‘yicha mos yuk hozircha yo‘q.</Blank>}</Section>}
    {modal&&<Dialog title={modal==='trip'?'Qaytish safarini yaratish':'Transport qo‘shish'} onClose={()=>setModal('')}><Form fields={modal==='trip'?tripFields:vehicleFields} values={editing||{}} onSave={async b=>{const trip=modal==='trip',fields=trip?{...b,vehicleId:Number(b.vehicleId)}:{...editing,...b},issue=trip?tripEquipmentIssue({...data.vehicles.find(v=>v.id===fields.vehicleId),...fields}):equipmentIssue(fields);if(issue)throw Error(issue);await save((trip?'/trips':'/vehicles')+(editing?'/'+editing.id:''),editing?'PUT':'POST',fields);setModal('')}}/></Dialog>}
    {c&&<Dialog title={c.cargoType} onClose={()=>setSelected(null)}><p>{c.weightKg} kg · {money(c.offeredPriceUZS)}</p><Bidding cargo={c}/></Dialog>}
  </Page>
}
