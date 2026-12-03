import {useState,useEffect,useCallback,useRef} from 'react'
import {useSearchParams} from 'react-router-dom'
import {Building2,Users,Truck,ClipboardList,Wrench,Warehouse,Contact} from 'lucide-react'
import {api} from '../app/api'
import {useAuth} from '../app/auth'
import {Page} from '../components/ui/common'
import {cities,money} from '../data/places'
import {Editor,Remove,Table,Panel,roles,staffRoles,t,opt} from '../features/company/ui'
import {Fleet,Dispatch,Maintenance,Clients,Stores} from '../features/company/Operations'
import '../features/company/company.css'

const companyFields=[t('name','Kompaniya nomi',{minLength:2,maxLength:120}),opt('region','Asosiy shahar',cities)]
const tabs=[
  ['team','Jamoa',Users],['dispatch','Reyslar',ClipboardList],['fleet','Avtopark',Truck],
  ['maintenance','Texnik xizmat',Wrench],['clients','Mijozlar',Contact],['stores','Omborlar',Warehouse],
]
export function Company(){
  const {user}=useAuth()
  const [companies,setCompanies]=useState(null),[error,setError]=useState(''),[params,setParams]=useSearchParams()
  const reload=useCallback(async()=>{const rows=await api('/companies');setCompanies(rows);setError('');return rows},[])
  useEffect(()=>{reload().catch(e=>setError(e.message))},[reload])
  const requested=Number(params.get('company'))
  const active=companies?.find(c=>c.id===requested)||companies?.[0]
  const choose=id=>setParams({company:String(id)})
  const enter=async(path,b)=>{const res=await api(path,'POST',b);await reload();choose(res.id)}
  return <Page title="Kompaniya boshqaruvi" description="Jamoa, avtopark va tashish rejalarini bir joyda boshqaring." action={<div className="controls">
    <Editor label="Taklifni qabul qilish" fields={[t('code','Taklif kodi',{minLength:32,maxLength:32})]} save={b=>enter('/companies/join',b)}/>
    {user.role==='business'&&<Editor label="Kompaniya yaratish" fields={companyFields} values={{name:user.organization,region:user.region}} save={b=>enter('/companies',b)}/>}
  </div>}>
    {error&&<p role="alert">{error} <button className="button" onClick={()=>reload().catch(e=>setError(e.message))}>Qayta urinish</button></p>}
    {!companies&&!error&&<p role="status">Kompaniyalar yuklanmoqda…</p>}
    {companies?.length===0&&<div className="sheet company-panel"><Building2/><h2>Hali kompaniyaga a’zo emassiz</h2><p>Jamoaga kirish uchun sizning elektron pochtangizga berilgan taklif kodini kiriting.</p></div>}
    {active&&<><label className="company-picker">Faol kompaniya<select value={active.id} onChange={e=>choose(e.target.value)}>{companies.map(c=><option key={c.id} value={c.id}>{c.name} · {roles[c.role]}</option>)}</select></label>
      <Tenant key={active.id} id={active.id} updateList={reload}/></>}
  </Page>
}
function Tenant({id,updateList}){
  const [data,setData]=useState(null),[error,setError]=useState(''),[tab,setTab]=useState(''),[notice,setNotice]=useState('')
  const revision=useRef(0),prefix='/companies/'+id
  const load=useCallback(async()=>{const n=++revision.current;const v=await api(prefix);if(n===revision.current){setData(v);setError('')}},[prefix])
  useEffect(()=>{load().catch(e=>setError(e.message));return()=>{revision.current++}},[load])
  async function change(path,method,body){
    const result=await api(prefix+path,method,body)
    await load()
    if(!path)await updateList()
    setNotice('O‘zgarish saqlandi.')
    return result
  }
  if(error)return <p role="alert">{error} <button className="button" onClick={()=>load().catch(e=>setError(e.message))}>Qayta urinish</button></p>
  if(!data)return <p role="status">Ma’lumotlar yuklanmoqda…</p>
  const can=action=>data.permissions.includes(action),c=data.company
  const enabled={team:!!data.members||can('manage'),dispatch:!!data.assignments,fleet:!!data.fleet,maintenance:!!data.maintenance,clients:!!data.clients,stores:!!data.warehouses}
  const visible=tabs.filter(([k])=>enabled[k]),selected=enabled[tab]?tab:visible[0]?.[0]
  const props={data,change,can,prefix}
  return <div className="company-workspace">
    <div className="company-title"><div><span className="eyeline"><Building2 size={15}/>{roles[c.role]}</span><h2>{c.name}</h2><p>{c.region}</p></div>{can('manage')&&<Editor label="Kompaniya sozlamalari" values={c} fields={companyFields} save={b=>change('','PUT',b)}/>}</div>
    {data.summary&&<div className="company-stats">{[['Xodimlar',data.summary.members],['Transportlar',data.summary.vehicles],['Rejadagi reyslar',data.summary.scheduled],['Bajarilgan reyslar',data.summary.finished],['Bajarilgan reys qiymati',money(data.summary.earned)],['Servis va yoqilg‘i',money(data.summary.spent)]].map(([l,v])=><div key={l}><span>{l}</span><strong>{v}</strong></div>)}</div>}
    {visible.length>0&&<nav className="tabline company-tabs" aria-label="Kompaniya bo‘limlari">{visible.map(([key,label,Icon])=><button aria-pressed={selected===key} key={key} onClick={()=>{setTab(key);setNotice('')}}><Icon size={15}/>{label}</button>)}</nav>}
    <div role="status" className="hint">{notice}</div>
    {selected==='team'&&<Team {...props}/>}
    {selected==='dispatch'&&<Dispatch {...props}/>}
    {selected==='fleet'&&<Fleet {...props}/>}
    {selected==='maintenance'&&<Maintenance {...props}/>}
    {selected==='clients'&&<Clients {...props}/>}
    {selected==='stores'&&<Stores {...props}/>}
  </div>
}
function Team({data,change,can}){
  const [code,setCode]=useState(''),[query,setQuery]=useState('')
  const editable=can('team'),departments=data.departments||[]
  return <>
    <Panel title="Xodimlar" actions={editable&&<Editor label="Xodim taklif qilish" fields={[t('email','Xodim pochtasi',{type:'email'}),opt('role','Jamoa roli',staffRoles)]} save={b=>change('/invitations','POST',b)} after={r=>setCode(r.code)}/>}>
      {code&&<div className="company-invite" role="status"><label>Yangi taklif kodi<input value={code} readOnly onFocus={e=>e.target.select()}/></label><p>Kodni xodimga yuboring. U yetti kun davomida faqat shu pochta hisobida ishlaydi.</p><button type="button" className="button small" onClick={()=>setCode('')}>Kodni yopish</button></div>}
      <label className="company-filter">Xodim qidirish<input type="search" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <Table headers={['Ism','Rol','Bo‘lim','Amallar']} rows={(data.members||[]).filter(m=>[m.name,roles[m.role],m.department].join(' ').toLowerCase().includes(query.toLowerCase())).map(m=>[m.userId,m.name,roles[m.role],m.department||'—',editable&&m.role!=='owner'?<div className="controls"><Editor label="Rol va bo‘lim" fields={[opt('role','Rol',staffRoles),opt('department','Bo‘lim',departments.map(d=>d.name),true)]} values={m} save={b=>change('/members/'+m.userId,'PUT',b)}/><Remove label="Chiqarish" question={m.name+' jamoa tarkibidan chiqarilsinmi?'} save={()=>change('/members/'+m.userId,'DELETE')}/></div>:'—'])}/>
    </Panel>
    {editable&&<Panel title="Kutilayotgan takliflar"><Table headers={['Pochta','Rol','Amal qilish muddati','Amal']} rows={data.invitations.map(i=>[i.id,i.email,roles[i.role],new Date(i.expires).toLocaleDateString('uz-UZ'),<Remove label="Taklifni bekor qilish" question="Taklif bekor qilinsinmi?" save={()=>change('/invitations/'+i.id,'DELETE')}/>])}/></Panel>}
    {can('manage')&&<Panel title="Bo‘limlar" actions={<Editor label="Bo‘lim ochish" fields={[t('name','Bo‘lim nomi',{maxLength:80,minLength:2})]} save={b=>change('/departments','POST',b)}/>}><Table headers={['Bo‘lim','Amal']} rows={departments.map(d=>[d.id,d.name,<Remove label="Bo‘limni yopish" question="Bo‘lim yopilsinmi?" save={()=>change('/departments/'+d.id,'DELETE')}/>])}/></Panel>}
  </>
}
