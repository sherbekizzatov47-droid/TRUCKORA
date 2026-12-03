import {lazy,Suspense,useEffect,useMemo,useState} from 'react'
import {Form,Action,Section} from '../app/forms'
import {api} from '../app/api'
import {autoLoad,inspectLoad} from '../features/analytics/packing'
const LoadView=lazy(()=>import('./LoadView'))
const palette=['#d3aa76','#71a4bd','#87b285','#b18eae','#d4c885','#8dbab1']
const initialTrailer={length:13.6,width:2.45,height:2.7,capacity:20000}
const initialType={name:'Qutilar',kind:'box',x:1.2,y:.8,z:1.2,kg:400,count:12,rotate:false}
const numeric=(name,label,min,max,step='.01')=>({name,label,type:'number',min,max,step})
const trailerFields=[numeric('length','Kuzov uzunligi (m)',.1,30),numeric('width','Kuzov eni (m)',.1,5),
  numeric('height','Kuzov balandligi (m)',.1,5),numeric('capacity','Maksimal yuk (kg)',1,60000)]
const typeFields=[{name:'name',label:'Yuk nomi',maxLength:80},{name:'kind',label:'O‘ram turi',options:[['box','Quti'],['pallet','Pallet']]},
  numeric('x','Quti uzunligi (m)',.01,30),numeric('y','Quti eni (m)',.01,30),numeric('z','Quti balandligi (m)',.01,30),
  numeric('kg','Bir dona vazni (kg)',.01,60000),numeric('count','Qutilar soni',1,500,1)]
const automatic=(trailer,types)=>({trailer,types,positions:autoLoad(trailer,types)})
const numberText=value=>value.toLocaleString('uz-UZ',{maximumFractionDigits:2})

function PlanLibrary({manifest,onOpen,current,setCurrent}){
  const [plans,setPlans]=useState([]),[name,setName]=useState(current?.title||''),[error,setError]=useState('')
  const refresh=async()=>setPlans(await api('/loading-plans'))
  useEffect(()=>{let active=true;api('/loading-plans').then(list=>{if(active)setPlans(list)}).catch(e=>{if(active)setError(e.message)})
    return()=>{active=false}},[])
  useEffect(()=>{setName(current?.title||'')},[current?.id,current?.title])
  async function persist(copy){
    if(!name.trim())throw Error('Rejaga nom bering.')
    const update=current&&!copy
    const r=await api(update?'/loading-plans/'+current.id:'/loading-plans',update?'PUT':'POST',
      {title:name,revision:current?.revision,manifest})
    setCurrent(r);await refresh()
  }
  return <Section title="Saqlangan yuklash rejalari"><div className="sheet inner">
    <label>Reja nomi<input maxLength="100" value={name} onChange={e=>setName(e.target.value)}/></label>
    <div className="controls"><Action onClick={()=>persist(false)}>{current?'Rejani yangilash':'Rejani saqlash'}</Action>
      {current&&<Action onClick={()=>persist(true)}>Yangi nusxa saqlash</Action>}
      {current&&<a className="button" download href={'/api/loading-plans/'+current.id+'/report.pdf'}>Saqlangan reja PDF</a>}</div>
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="row-list">{plans.map(p=><div key={p.id}><div><strong>{p.title}</strong><small>v{p.revision} · {p.updatedAt} UTC</small></div>
      <Action kind="button small" onClick={async()=>{const d=await api('/loading-plans/'+p.id);onOpen(d.manifest);setCurrent({id:d.id,title:d.title,revision:d.revision})}}>Ochish</Action>
      <Action kind="button small" onClick={async()=>{if(window.confirm('Ushbu saqlangan rejani o‘chirasizmi?')){await api('/loading-plans/'+p.id,'DELETE');if(current?.id===p.id)setCurrent(null);await refresh()}}}>O‘chirish</Action></div>)}</div>
  </div></Section>
}

function ManualPlacement({manifest,commit}){
  const {trailer,types,positions}=manifest
  const [chosen,setChosen]=useState('0:0')
  const keys=types.flatMap((t,i)=>Array.from({length:t.count},(_,j)=>[i+':'+j,t.name+' #'+(j+1)]))
  const selected=keys.some(([k])=>k===chosen)?chosen:keys[0][0]
  const [type,unit]=selected.split(':').map(Number)
  const index=positions.findIndex(p=>p[0]===type&&p[1]===unit),pos=positions[index]
  function place(values){
    const next=[type,unit,values.x,values.y,values.z,Number(values.turn)]
    const candidate=positions.slice()
    if(index<0)candidate.push(next);else candidate[index]=next
    inspectLoad(trailer,types,candidate)
    commit({...manifest,positions:candidate})
  }
  return <div className="sheet inner"><h3>Qo‘lda joylashtirish</h3><p>Koordinatalar kuzovning old chap pastki burchagidan, metrda.</p>
    <label>Yuk birligi<select value={selected} onChange={e=>setChosen(e.target.value)}>{keys.map(([k,l])=><option key={k} value={k}>{l}</option>)}</select></label>
    <Form key={selected+':'+(pos||[]).join('/')} values={{x:pos?.[2]??0,y:pos?.[3]??0,z:pos?.[4]??0,turn:String(pos?.[5]??0)}}
      fields={[numeric('x','Uzunasiga X (m)',0,trailer.length,'.00001'),numeric('y','Eniga Y (m)',0,trailer.width,'.00001'),numeric('z','Balandlik Z (m)',0,trailer.height,'.00001'),{name:'turn',label:'Burilish',options:[['0','0°'],['1','90°']]}]}
      submit={pos?'Joylashuvni yangilash':'Kuzovga qo‘shish'} onSave={place}/>
    {pos&&<Action onClick={()=>{const candidate=positions.filter((_,i)=>i!==index);inspectLoad(trailer,types,candidate);commit({...manifest,positions:candidate})}}>Kuzovdan olish</Action>}</div>
}
export function LoadPlanner(){
  const [manifest,setManifest]=useState(()=>automatic(initialTrailer,[initialType]))
  const [undo,setUndo]=useState([]),[redo,setRedo]=useState([]),[current,setCurrent]=useState(null)
  const [view,setView]=useState(false),[manual,setManual]=useState(false),[adding,setAdding]=useState(false)
  const [active,setActive]=useState(0),[key,setKey]=useState(0),[floor,setFloor]=useState(0)
  const {trailer,types,positions}=manifest
  const typeIndex=Math.min(active,types.length-1),t=types[typeIndex]
  const plan=useMemo(()=>inspectLoad(trailer,types,positions),[manifest])
  const levels=useMemo(()=>[...new Set([0,...plan.boxes.map(b=>b.z)])].sort((a,b)=>a-b),[plan])
  const level=levels.includes(floor)?floor:0
  function apply(next){setManifest(next);setKey(k=>k+1)}
  function commit(next){setUndo(h=>[...h.slice(-29),manifest]);setRedo([]);apply(next)}
  function history(forward){
    const stack=forward?redo:undo
    if(!stack.length)return
    if(forward){setRedo(stack.slice(0,-1));setUndo(h=>[...h,manifest])}
    else{setUndo(stack.slice(0,-1));setRedo(h=>[...h,manifest])}
    apply(stack.at(-1))
  }
  function replaceType(b){
    const dims={length:b.length,width:b.width,height:b.height,capacity:b.capacity}
    const list=types.map((row,i)=>i===typeIndex?{name:b.name,kind:b.kind,x:b.x,y:b.y,z:b.z,kg:b.kg,count:b.count,rotate:t.rotate}:row)
    commit(automatic(dims,list))
  }
  return <><div className="two-panel"><div className="sheet inner"><h2>SmartLoad</h2>
    {types.length>1&&<label>Yuk turi<select value={typeIndex} onChange={e=>setActive(Number(e.target.value))}>{types.map((r,i)=><option key={i} value={i}>{r.name}</option>)}</select></label>}
    <Form key={key+':'+typeIndex} fields={[...trailerFields,...typeFields]} values={{...trailer,...t}} onSave={replaceType} submit="Joylashtirish"/>
    <div className="controls"><button type="button" className="button" aria-expanded={adding} onClick={()=>setAdding(!adding)}>Yana yuk turi</button>
    {types.length>1&&<button className="button" onClick={()=>{commit(automatic(trailer,types.filter((_,i)=>i!==typeIndex)));setActive(0)}}>Turini olib tashlash</button>}</div>
    {adding&&<Form fields={typeFields} values={{...initialType,name:'Pallet',kind:'pallet',count:1}} submit="Turini qo‘shish" onSave={b=>{commit(automatic(trailer,[...types,{...b,rotate:false}]));setActive(types.length);setAdding(false)}}/>}
  </div><div className="sheet inner"><div className="controls"><button className="button" onClick={()=>setView(!view)}>{view?'2D ko‘rinish':'3D ko‘rinish'}</button>
    <button className="button" onClick={()=>commit(automatic(trailer,types.map((r,i)=>i===typeIndex?{...r,rotate:!r.rotate}:r)))}>Qutilarni 90° burish</button></div>
    {view?<Suspense fallback={<p>3D yuklanmoqda…</p>}><LoadView dims={trailer} plan={plan}/></Suspense>:<>
    <svg className="packing" role="img" aria-label="Yuk joylashuvi, yuqoridan kesim" viewBox={[-.1,-.1,trailer.length+.2,trailer.width+.2].join(' ')}>
      <rect width={trailer.length} height={trailer.width} fill="#1b392d" stroke="#62ac80" strokeWidth=".05"/>
      {plan.boxes.filter(b=>b.z<=level+1e-7&&b.z+b.h>level+1e-7).map(b=><rect key={b.type+':'+b.unit} x={b.x} y={b.y} width={b.a} height={b.b} fill={palette[b.type%palette.length]} stroke="#453829" strokeWidth=".018"><title>{types[b.type].name} #{b.unit+1}</title></rect>)}</svg>
    {levels.length>1&&<label>Ko‘rish balandligi<select value={level} onChange={e=>setFloor(Number(e.target.value))}>{levels.map(l=><option key={l} value={l}>{l} m</option>)}</select></label>}</>}
    <p data-testid="packing-result"><strong>{plan.loaded} / {plan.requested} quti</strong> · {numberText(plan.kg)} kg · {numberText(plan.volume)} m³</p>
    <p>Qolgan sig‘im · {numberText(plan.remainingKg)} kg / {numberText(plan.remaining)} m³</p>
    {plan.center&&<p>Yuk og‘irlik markazi (bir xil zichlik farazi) · X {numberText(plan.center.x)} m · Y {numberText(plan.center.y)} m · Z {numberText(plan.center.z)} m</p>}
    {plan.unplaced>0&&<p role="status" className="error">{plan.unplaced} yuk birligi joylashtirilmagan.</p>}
    <div className="controls"><button className="button" disabled={!undo.length} onClick={()=>history(false)}>Ortga qaytarish</button>
    <button className="button" disabled={!redo.length} onClick={()=>history(true)}>Qayta bajarish</button>
    <button className="button" aria-expanded={manual} onClick={()=>setManual(!manual)}>Qo‘lda tahrirlash</button></div>
    <p className="hint">Natija geometrik taxmin. Mahkamlash, ustma-ust yuklashga ruxsat va o‘q yuklamasini alohida tekshiring.</p>
    <details><summary>Yuklash ketma-ketligi</summary><ol>{plan.boxes.map((b,i)=><li key={i}>{i+1}. {types[b.type].name} #{b.unit+1} · ({b.x}, {b.y}, {b.z}) m</li>)}</ol></details>
  </div></div>{manual&&<ManualPlacement manifest={manifest} commit={commit}/>}
  <PlanLibrary current={current} setCurrent={setCurrent} manifest={manifest} onOpen={m=>{apply(m);setUndo([]);setRedo([]);setActive(0)}}/></>
}
