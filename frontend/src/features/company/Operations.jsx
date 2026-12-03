import {useState} from 'react'
import {Action,Form} from '../../app/forms'
import {api} from '../../app/api'
import {useAuth} from '../../app/auth'
import {Dialog} from '../../components/ui/common'
import {cities,vehicles,money,localDay} from '../../data/places'
import {Editor,Remove,Table,Panel,t,n,opt,day,list,fmt,times,state} from './ui'

const fleetOptions=fleet=>list(fleet,f=>f.plate+' · '+f.vehicle)
const fuelFields=fleet=>[opt('fleetId','Transport',fleetOptions(fleet)),day('day','Sana'),n('liters','Yoqilg‘i (litr)',.01,.01),n('expense','Xarajat (so‘m)'),n('mileage','Odometr (km)')]
const ids=(body,...keys)=>Object.fromEntries(Object.entries(body).map(([k,v])=>[k,keys.includes(k)&&v!==''?Number(v):v]))
const vehicleDocs=[n('mileage','Odometr (km)'),day('insuranceUntil','Sug‘urta muddati',true),day('registrationUntil','Hujjat muddati',true)]
function deadline(value){return value?value+(value<localDay()?' · muddati o‘tgan':''):'—'}
export function Fleet({data,can,change}){
  const [query,setQuery]=useState('')
  const {user}=useAuth(),fleet=data.fleet
  const ownerCanEnroll=can('drive')&&data.availableVehicles.length>0
  const rows=fleet.filter(f=>[f.plate,f.vehicle,f.driverName].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  return <><Panel title="Transport vositalari" actions={ownerCanEnroll&&<Editor label="Transportni biriktirish" fields={[opt('vehicleId','O‘zimning transportim',fleetOptions(data.availableVehicles)),n('mileage','Odometr (km)')]} save={b=>change('/fleet','POST',ids(b,'vehicleId'))}/>}>
    {can('drive')&&!fleet.length&&!ownerCanEnroll&&<p>Avval «Haydovchilar» bo‘limida o‘z transportingizni ro‘yxatga oling.</p>}
    <label className="company-filter">Transport qidirish<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <Table headers={['Davlat raqami','Transport','Haydovchi','Sig‘im','Odometr','Sug‘urta / hujjat','Amal']} rows={rows.map(f=>[f.id,f.plate,f.vehicle,f.driverName,f.capacityKg+' kg / '+f.volume+' m³',f.mileage+' km',deadline(f.insuranceUntil)+' / '+deadline(f.registrationUntil),<div className="controls">{can('manage')&&<Editor label="Transport ma’lumotlari" fields={vehicleDocs} values={f} save={b=>change('/fleet/'+f.id,'PUT',b)}/>}
      {(can('manage')||f.driverId===user.id)&&<Remove label="Ajratish" question={f.plate+' avtoparkdan chiqarilsinmi?'} save={()=>change('/fleet/'+f.id,'DELETE')}/>}</div>])}/>
  </Panel>
  {can('finance')&&<Panel title="Yoqilg‘i xarajatlari" actions={fleet.length>0&&<Editor label="Yoqilg‘i qaydi" fields={fuelFields(fleet)} values={{day:localDay()}} save={b=>change('/fuel','POST',ids(b,'fleetId'))}/>}>
    <Table headers={['Transport','Sana','Yoqilg‘i','Xarajat','Odometr']} rows={data.fuel.map(f=>[f.id,f.plate,f.day,f.liters+' l',money(f.expense),f.mileage+' km'])}/>
  </Panel>}</>
}
function Assign({job,data,change,prefix}){
  const [open,setOpen]=useState(false),[pairs,setPairs]=useState(null),[interval,setInterval]=useState(null)
  async function search(b){
    const proposed=await api(prefix+'/recommendations','POST',{jobId:job.id,...b})
    setInterval(b);setPairs(proposed)
  }
  function close(){setOpen(false);setPairs(null);setInterval(null)}
  const jobId=job.id
  return <><button className="button small" onClick={()=>setOpen(true)}>Reys tayinlash</button>
    {open&&<Dialog title={'Reys tayinlash · '+job.title} onClose={close}>
      <p>{[job.origin,...job.stops,job.destination].join(' → ')} · {job.weightKg} kg / {job.volume} m³</p>
      {pairs===null?<Form fields={times()} submit="Bo‘sh transportni tekshirish" onSave={search}/>:<>
        <p>{fmt(interval.startsAt)} → {fmt(interval.endsAt)}</p>
        <button type="button" className="button small" onClick={()=>setPairs(null)}>Vaqtni o‘zgartirish</button>
        {pairs.length>0?<div className="company-roster"><h3>Tavsiya etilgan transport</h3>{pairs.map(p=><Action key={p.fleetId} onClick={async()=>{
          await change('/assignments','POST',{jobId,fleetId:p.fleetId,driverId:p.driverId,...interval});close()
        }}>{p.plate} · {p.driverName} · {p.spareKg} kg zaxira · ≈ {p.km} km · {p.fuelMargin==null?'Yoqilg‘i narxi noma’lum':'Yoqilg‘idan keyin ≈ '+money(p.fuelMargin)} · Tayinlash</Action>)}</div>:<p>Shu vaqt va sig‘imga mos, biriktirilgan transport topilmadi.</p>}
        {data.fleet.length>0&&data.members.some(m=>m.role==='driver')&&<details><summary>Haydovchi va transportni alohida tanlash</summary>
          <Form fields={[opt('driverId','Haydovchi',data.members.filter(m=>m.role==='driver').map(m=>[m.userId,m.name])),opt('fleetId','Transport',fleetOptions(data.fleet))]} submit="Tanlangan reysni tayinlash" onSave={async b=>{
            await change('/assignments','POST',{...ids(b,'fleetId','driverId'),jobId,...interval});close()
          }}/></details>}
      </>}
    </Dialog>}
  </>
}
export function Dispatch({data,can,change,prefix}){
  const [filter,setFilter]=useState('')
  const jobFields=[t('title','Yuk nomi'),opt('origin','Jo‘nash shahri',cities),t('stops','Oraliq shaharlar (vergul bilan)',{optional:true}),opt('destination','Manzil shahri',cities),opt('vehicle','Transport turi',vehicles),n('weightKg','Og‘irlik (kg)',1),n('volume','Hajm (m³)',.01,.01),n('price','Reys narxi (so‘m)'),opt('clientId','Mijoz',list(data.clients||[],c=>c.name),true)]
  const {user}=useAuth()
  const assignments=data.assignments.filter(a=>!filter||a.startsAt.slice(0,10)<=filter&&a.endsAt.slice(0,10)>=filter)
  return <>{data.jobs&&<Panel title="Kompaniya yuklari" actions={can('dispatch')&&<Editor label="Ichki yuk yaratish" fields={jobFields} save={b=>change('/jobs','POST',{...ids(b,'clientId'),stops:b.stops?b.stops.split(',').map(v=>v.trim()):[]})}/>}>
    <Table headers={['Yuk','Yo‘nalish','Sig‘im','Holat','Amal']} rows={data.jobs.map(j=>[j.id,j.title,[j.origin,...j.stops,j.destination].join(' → '),j.weightKg+' kg / '+j.volume+' m³',state(j.status),can('dispatch')&&j.status==='open'?<Assign job={j} data={data} change={change} prefix={prefix}/>:null])}/>
  </Panel>}
  <Panel title="Reyslar taqvimi"><label className="company-filter">Kalendar sanasi<input type="date" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
    <Table headers={['Vaqt (Toshkent)','Yuk va yo‘nalish','Transport','Haydovchi','Holat','Amal']} rows={assignments.map(a=>[a.id,fmt(a.startsAt)+' → '+fmt(a.endsAt),a.title+' · '+[a.origin,...a.stops,a.destination].join(' → '),a.plate,a.driverName,state(a.status),a.status==='scheduled'&&<div className="controls">
      {(can('dispatch')||a.driverId===user.id)&&<Action kind="button small" onClick={()=>change('/assignments/'+a.id,'PUT',{status:'done'})}>Bajarildi</Action>}
      {can('dispatch')&&<Remove label="Reysni bekor qilish" question="Reys bekor qilinsinmi?" save={()=>change('/assignments/'+a.id,'PUT',{status:'cancelled'})}/>}</div>])}/>
  </Panel></>
}
export function Maintenance({data,can,change}){
  const fields=[opt('fleetId','Transport',fleetOptions(data.fleet)),t('title','Servis turi'),...times(),n('dueKm','Servis odometri (km)')]
  return <Panel title="Texnik xizmat jadvali" actions={can('manage')&&data.fleet.length>0&&<Editor label="Servis rejalash" fields={fields} save={b=>change('/maintenance','POST',ids(b,'fleetId'))}/>}>
    <Table headers={['Transport','Servis','Boshlanish / tugash','Odometr','Holat','Amal']} rows={data.maintenance.map(s=>[s.id,s.plate,s.title,fmt(s.startsAt)+' → '+fmt(s.endsAt),s.dueKm+' km',state(s.status)+(s.status==='scheduled'&&s.dueKm>0&&s.mileage>=s.dueKm?' · Odometr chegarasiga yetildi':'')+(s.status==='done'&&s.expense!=null?' · '+money(s.expense):''),s.status==='scheduled'&&can('manage')&&<div className="controls"><Editor label="Servisni yakunlash" fields={[n('expense','Servis xarajati (so‘m)')]} save={b=>change('/maintenance/'+s.id,'PUT',{...b,status:'done'})}/><Remove label="Servisni bekor qilish" question="Servis bekor qilinsinmi?" save={()=>change('/maintenance/'+s.id,'PUT',{status:'cancelled'})}/></div>])}/>
  </Panel>
}
const clientFields=[t('name','Mijoz nomi'),t('contact','Aloqa',{optional:true}),t('note','Munosabatlar haqida',{type:'textarea',optional:true}),day('followUp','Keyingi aloqa sanasi',true)]
const kinds={note:'Eslatma',contract:'Shartnoma',invoice:'Hisob'}
export function Clients({data,can,change}){
  const [selected,setSelected]=useState(''),[query,setQuery]=useState('')
  const clients=data.clients.filter(c=>[c.name,c.contact,c.note].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const current=data.clients.find(c=>c.id===Number(selected))
  const records=data.clientRecords.filter(r=>!current||r.clientId===current.id)
  const saveRecord=kind=>b=>change('/client-records','POST',{...b,clientId:current.id,kind})
  const recordFields=[t('text','Tavsif',{type:'textarea'}),day('due','Muddat',true)]
  return <><Panel title="Mijozlar ro‘yxati" actions={can('clients')&&<Editor label="Mijoz qo‘shish" fields={clientFields} save={b=>change('/clients','POST',b)}/>}>
    <label className="company-filter">Mijoz qidirish<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <Table headers={['Mijoz','Aloqa','Keyingi aloqa','Yuklar','Amal']} rows={clients.map(c=>[c.id,c.name,c.contact||'—',deadline(c.followUp),c.jobs,<button className="button small" onClick={()=>setSelected(String(c.id))}>Kartani ochish</button>])}/>
  </Panel>
  <Panel title={current?current.name:'Mijoz yozuvlari'} actions={current&&<button className="button small" onClick={()=>setSelected('')}>Barcha mijozlar</button>}>
    {current&&<><p>{current.contact} · {current.note||'—'}</p><div className="controls">
      {can('clients')&&<><Editor label="Mijozni tahrirlash" fields={clientFields} values={current} save={b=>change('/clients/'+current.id,'PUT',b)}/>{['note','contract'].map(k=><Editor key={k} label={kinds[k]+' qo‘shish'} fields={recordFields} save={saveRecord(k)}/>)}</>}
      {can('finance')&&<Editor label="Hisob yozish" fields={[...recordFields,n('amount','Hisob summasi (so‘m)',1)]} save={saveRecord('invoice')}/>}
    </div>
    <Table headers={['Mijoz yuki','Yo‘nalish','Holat']} rows={(data.jobs||[]).filter(j=>j.clientId===current.id).map(j=>[j.id,j.title,[j.origin,...j.stops,j.destination].join(' → '),state(j.status)])}/>
    </>}
    <Table headers={['Mijoz','Turi','Tavsif','Muddat','Hisob holati']} rows={records.map(r=>[r.id,r.clientName,kinds[r.kind],r.text,r.due,r.kind==='invoice'?<div className="controls">{money(r.amount)} · {r.settledAt?'Yopildi':'Ochiq'}{!r.settledAt&&can('finance')&&<Remove label="To‘lovni qayd qilish" question="Mijoz to‘lovi olingani tasdiqlansinmi?" save={()=>change('/client-records/'+r.id+'/settle','PUT')}/>}</div>:null])}/>
  </Panel></>
}
export function Stores({data,can,change}){
  const {warehouses,stock,movements}=data
  const warehouseName=id=>warehouses.find(w=>w.id===id)?.name
  return <><Panel title="Kompaniya omborlari" actions={can('manage')&&<Editor label="Ombor qo‘shish" fields={[t('name','Ombor nomi'),opt('city','Shahar',cities),n('capacity','Sig‘im (m³)',.001,.001)]} save={b=>change('/warehouses','POST',b)}/>}>
    <Table headers={['Ombor','Shahar','Jami','Bo‘sh hajm','Amal']} rows={warehouses.map(w=>[w.id,w.name,w.city,w.capacity+' m³',Number((w.capacity-w.used).toFixed(3))+' m³',<div className="controls">{[1,-1].map(sign=><Editor key={sign} label={sign===1?'Kirim':'Chiqim'} fields={[t('item','Mahsulot'),n('amount','Hajm (m³)',.001,.001)]} save={b=>change('/warehouses/'+w.id+'/stock','POST',{item:b.item,delta:sign*b.amount})}/>)}</div>])}/>
  </Panel><Panel title="Ombor qoldig‘i"><Table headers={['Ombor','Mahsulot','Hajm']} rows={stock.map(s=>[s.warehouseId+'-'+s.item,warehouseName(s.warehouseId),s.item,s.amount+' m³'])}/></Panel>
  <Panel title="Kirim va chiqim tarixi"><Table headers={['Ombor','Mahsulot','Hajm','Vaqt (UTC)']} rows={movements.map(s=>[s.id,warehouseName(s.warehouseId),s.item,(s.delta>0?'+':'')+s.delta+' m³',s.createdAt])}/></Panel></>
}
