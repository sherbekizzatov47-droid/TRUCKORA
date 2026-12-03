import {useEffect,useState} from 'react'
import {useSearchParams,Link} from 'react-router-dom'
import {ArrowRight,Bookmark,Package,Plus,Search} from 'lucide-react'
import {useAuth} from '../app/auth'
import {useStore} from '../app/store'
import {Action,Blank,Form,State,cargoFields} from '../app/forms'
import {Page,Dialog} from '../components/ui/common'
import {PrivateImage} from '../components/PrivateImage'
import {cities,localDay,money} from '../data/places'
export function Cargo(){
  const {user}=useAuth(),{data,save}=useStore(),[params,setParams]=useSearchParams()
  const {refresh}=useStore()
  const canCreate=['owner','business'].includes(user.role)
  const [edit,setEdit]=useState(null),[details,setDetails]=useState(null),[query,setQuery]=useState(''),[city,setCity]=useState(''),[view,setView]=useState('all'),[sort,setSort]=useState('new'),[page,setPage]=useState(1)
  useEffect(()=>{if(params.has('cargo')){setDetails(Number(params.get('cargo')));setParams({}, {replace:true})}},[params,setParams])
  const current=data.cargo.find(c=>c.id===details),newOpen=canCreate&&params.get('new')==='1'
  useEffect(()=>setPage(1),[query,city,view,sort])
  const rows=data.cargo.filter(c=>(view==='mine'?c.ownerId===user.id:view==='saved'?data.favorites.includes(c.id):c.status==='open'&&c.pickupDate>=localDay())&&(!city||c.origin===city)&&[c.cargoType,c.origin,c.destination,c.category].join(' ').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='price'?b.offeredPriceUZS-a.offeredPriceUZS:sort==='pickup'?a.pickupDate.localeCompare(b.pickupDate):b.id-a.id)
  const last=Math.max(1,Math.ceil(rows.length/12)),p=Math.min(page,last)
  function closeEdit(){setEdit(null);setParams({})}
  return <Page title="Yuklar bozori" description="Yo‘nalish, sana va transportga mos yuklarni toping." action={canCreate&&<button className="button primary" onClick={()=>setParams({new:'1'})}><Plus size={17}/> Yuk joylashtirish</button>}>
    <div className="tool-row"><div className="search"><Search size={17}/><input aria-label="Yuk qidirish" placeholder="Yuk yoki shaharni qidiring" value={query} onChange={e=>setQuery(e.target.value)}/></div><select aria-label="Jo‘nash shahri" value={city} onChange={e=>setCity(e.target.value)}><option value="">Barcha shaharlar</option>{cities.map(x=><option key={x}>{x}</option>)}</select><select aria-label="Saralash" value={sort} onChange={e=>setSort(e.target.value)}><option value="new">Yangi e’lonlar</option><option value="price">Yuqori narx</option><option value="pickup">Olib ketish sanasi</option></select></div>
    <div className="tabline">{[['all','Ochiq yuklar'],...(canCreate?[['mine','Mening yuklarim']]:[]),['saved','Saqlangan']].map(([v,l])=><button aria-pressed={v===view} onClick={()=>setView(v)} key={v}>{l}</button>)}</div>
    <div className="cargo-grid">{rows.slice((p-1)*12,p*12).map(c=><article key={c.id} className="sheet load-card"><div className="spread"><span className="eyeline"><Package size={16}/> YUK #{c.id}</span><Action aria-label="Saqlanganlarga qo‘shish yoki olib tashlash" aria-pressed={data.favorites.includes(c.id)} kind="icon-button" onClick={()=>save('/cargo/'+c.id+'/favorite','PUT',{saved:!data.favorites.includes(c.id)})}><Bookmark size={16} fill={data.favorites.includes(c.id)?'currentColor':'none'}/></Action></div><h2>{c.cargoType}</h2><div className="journey">{c.origin}<ArrowRight size={16}/>{c.destination}</div><p>{c.weightKg.toLocaleString()} kg · {c.volume} m³ · {c.requiredVehicle}</p><p>{c.pickupDate} · {c.ownerName}</p><div className="card-end"><strong>{money(c.offeredPriceUZS)}</strong><button className="button small" onClick={()=>setDetails(c.id)}>Tafsilotlar</button></div></article>)}</div>
    {!rows.length&&<Blank>Bu tanlov bo‘yicha yuklar yo‘q.</Blank>}{last>1&&<div className="controls"><button className="button" disabled={p===1} onClick={()=>setPage(p-1)}>Oldingi</button>{p} / {last}<button className="button" disabled={p===last} onClick={()=>setPage(p+1)}>Keyingi</button></div>}
    {(newOpen||edit)&&<Dialog title={edit?'Yukni tahrirlash':'Yangi yuk'} onClose={closeEdit}><Form fields={cargoFields()} values={edit||{}} onSave={async b=>{await save(edit?'/cargo/'+edit.id:'/cargo',edit?'PUT':'POST',{...edit,...b});closeEdit();setView('mine')}}/></Dialog>}
    {current&&<Dialog title={current.cargoType} onClose={()=>setDetails(null)}><State value={current.status}/>{['driver','business'].includes(user.role)&&<Link className="button" to={'/business/profit?cargo='+current.id}>ProfitMax</Link>}<PrivateImage kind="cargo" resource={current.id} label="Yuk rasmi" id={current.imageId} refresh={refresh} editable={current.ownerId===user.id&&['open','draft'].includes(current.status)}/><dl className="facts">{[['Yo‘nalish',current.origin+' → '+current.destination],['Yuk egasi',current.ownerName],['Toifa',current.category],['Yuk',current.weightKg+' kg · '+current.volume+' m³'],['Transport',current.requiredVehicle],['Muddat',current.pickupDate+' → '+current.deliveryDeadline],['Narx',money(current.offeredPriceUZS)],['Shartlar',current.description||'—']].map(([l,v])=><div key={l}><dt>{l}</dt><dd>{v}</dd></div>)}</dl>
    {current.ownerId===user.id&&['open','draft'].includes(current.status)&&<div className="controls"><button className="button" onClick={()=>{setDetails(null);setEdit(current)}}>Tahrirlash</button><Action onClick={async()=>{if(window.confirm('Yuk e’lonini o‘chirasizmi?')){await save('/cargo/'+current.id,'DELETE');setDetails(null)}}}>O‘chirish</Action></div>}
    {user.role==='driver'&&<Bidding cargo={current}/>}</Dialog>}
  </Page>
}
export function Bidding({cargo}){
  const {user}=useAuth(),{data,save}=useStore()
  const options=data.matches.filter(m=>m.cargoId===cargo.id), existing=data.offers.find(o=>o.cargoId===cargo.id&&o.driverId===user.id&&o.status==='pending')
  if(existing)return <p>Taklifingiz · {money(existing.amount)} <Link to="/buyurtmalar">Taklifni boshqarish</Link></p>
  if(!options.length)return <p>Ushbu yuk uchun mos safar mavjud emas. <Link to="/haydovchilar">Safarlarim</Link></p>
  return <section><h3>Narx taklifi</h3><p className="hint">SmartMatch {options[0].score}/100 · {options[0].route.join(' → ')} · +{options[0].extra} km. Sig‘im va muddat mos.</p><details><summary>Moslik ballari va taxminiy daromad</summary>{Object.entries(options[0].parts).map(([k,v])=><p key={k}>{{corridor:'Yo‘nalish',load:'Sig‘im',timing:'Vaqt',trust:'Baholar',reliability:'Bajarilgan tashuvlar',economics:'Iqtisodiy natija'}[k]} · {v} ball</p>)}<p>Bo‘sh qaytishga nisbatan taxminiy farq · {money(options[0].economics.gain)}</p></details><Form fields={[{name:'tripId',label:'Mos safar',options:options.map(m=>[m.tripId,'#'+m.tripId+' · '+m.route.join(' → ')]),value:options[0].tripId},{name:'amount',label:'Taklif narxi (so‘m)',type:'number',min:1,max:100000000000,value:cargo.offeredPriceUZS}]} submit="Taklif yuborish" onSave={b=>save('/cargo/'+cargo.id+'/offers','POST',{...b,tripId:Number(b.tripId)})}/></section>
}
