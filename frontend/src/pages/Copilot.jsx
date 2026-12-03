import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {Page} from '../components/ui/common'
import {TranslationNotebook} from '../components/TranslationNotebook'
import {SmartVoice} from '../components/SmartVoice'
import {api} from '../app/api'
import {Form,cargoFields} from '../app/forms'
import {useAuth} from '../app/auth'
import {useStore} from '../app/store'
import '../styles/assistant.css'

const prompts=['Ochiq yuklarni toping','Qaytish safarlarini ko‘rsating','SmartMatch tavsiyalari','Takliflarni solishtiring','Buyurtmalarim holati','Hisob daftarim','Bozor hisoboti']
const costFields=[
  ['distance','Masofa (km)',.01,100000],['consumption','Sarf (l/100 km)',0,300],['fuelPrice','Yoqilg‘i (so‘m/l)',0,1000000],['revenue','Tashish narxi (so‘m)',0,100000000000],['expenses','Boshqa xarajatlar (so‘m)',0,100000000000],['commission','Komissiya (%)',0,100]
].map(([name,label,min,max])=>({name,label,min,max,type:'number',step:'.01'}))
const draftKeys=['cargoType','category','description','weightKg','volume','origin','destination','pickupDate','deliveryDeadline','requiredVehicle','offeredPriceUZS']
const names={estimate:'Safar xarajati va foydasi',draftCargo:'Yuk qoralamasi',draftOffer:'Taklif qoralamasi'}
function Paragraph({text}){
  return text.split('\n').map((line,i)=><p key={i}>{line.split(/(\*\*[^*]+\*\*)/).map((part,j)=>part.startsWith('**')&&part.endsWith('**')?<strong key={j}>{part.slice(2,-2)}</strong>:part)}</p>)
}
export function Copilot(){
  const {user}=useAuth(),{data,refresh}=useStore()
  const [q,setQ]=useState(''),[filter,setFilter]=useState(''),[threads,setThreads]=useState([]),[thread,setThread]=useState(null),[turns,setTurns]=useState([])
  const [mode,setMode]=useState('ask'),[busy,setBusy]=useState(false),[err,setErr]=useState(''),[revision,setRevision]=useState(0),[drafts,setDrafts]=useState([])
  const [language,setLanguage]=useState('uz-UZ'),[readAloud,setReadAloud]=useState(false)
  const selection=useRef(0),mounted=useRef(true),last=useRef(null),question=useRef(null)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;selection.current++;window.speechSynthesis?.cancel()}},[])
  useEffect(()=>{
    let active=true
    const timer=setTimeout(()=>api('/copilot/threads?q='+encodeURIComponent(filter)).then(r=>{if(active)setThreads(r)}).catch(e=>{if(active)setErr(e.message)}),120)
    return ()=>{active=false;clearTimeout(timer)}
  },[filter,revision])
  useEffect(()=>{
    let active=true
    if(user.role==='driver')api('/copilot/offer-drafts').then(r=>{if(active)setDrafts(r)}).catch(e=>{if(active)setErr(e.message)})
    return ()=>{active=false}
  },[revision,user.role])
  async function open(id){
    const key=++selection.current
    setErr('');setQ('');setMode('ask');setThread(id);setTurns([])
    if(id===null){question.current?.focus();return}
    try{const r=await api('/copilot/threads/'+id);if(selection.current===key)setTurns(r.turns)}
    catch(e){if(selection.current===key)setErr(e.message)}
  }
  async function ask(text,tool,args){
    if(busy||!text.trim())return
    const key=++selection.current
    setErr('');setBusy(true)
    try{
      const r=await api('/copilot/ask','POST',{...(thread===null?{}:{threadId:thread}),question:text.trim(),...(tool?{tool,args}:{})})
      if(key!==selection.current)return
      setThread(r.threadId);setTurns(prev=>[...prev,r.turn].slice(-40));setRevision(v=>v+1);setQ('');setMode('ask')
      if(readAloud&&window.speechSynthesis){const speech=new SpeechSynthesisUtterance(r.turn.answer);speech.lang=language;window.speechSynthesis.cancel();window.speechSynthesis.speak(speech)}
      requestAnimationFrame(()=>last.current?.scrollIntoView({block:'nearest'}))
    }catch(e){if(key===selection.current)setErr(e.message)}
    finally{if(mounted.current)setBusy(false)}
  }
  async function decide(actionId,decision){
    setBusy(true);setErr('')
    try{
      await api('/copilot/actions/'+actionId,'POST',{decision})
      const result=await api('/copilot/threads/'+thread)
      if(mounted.current){setTurns(result.turns);setRevision(v=>v+1);await refresh()}
    }catch(e){setErr(e.message)}finally{if(mounted.current)setBusy(false)}
  }
  const offerFields=[{name:'cargoId',label:'Ochiq yuk',options:data.cargo.filter(c=>c.status==='open').map(c=>[c.id,c.cargoType+' · '+c.origin+' → '+c.destination])},
    {name:'tripId',label:'Safaringiz',options:data.drivers.filter(t=>t.driverId===user.id&&!t.busy).map(t=>[t.id,t.currentCity+' → '+t.returnCity+' · '+t.departureDate])},{name:'amount',label:'Taklif narxi (so‘m)',type:'number',min:1,max:100000000000}]
  return <Page title="AI Copilot" description="Mahalliy yordamchi ochiq e’lonlar va hisobingizdagi yozuvlardan javob beradi.">
    <div className="pilot-layout"><aside aria-label="Suhbat tarixi" className="pilot-sidebar"><h2>Suhbatlar</h2>
      <button type="button" className="button" disabled={busy} onClick={()=>open(null)}>Yangi suhbat</button>
      <label>Tarixdan qidirish<input type="search" maxLength={100} value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      <div className="pilot-threads">{threads.map(t=><button type="button" disabled={busy} className="pilot-thread" key={t.id} aria-current={thread===t.id} onClick={()=>open(t.id)}><b>{t.title}</b><small>{t.updatedAt} UTC</small></button>)}{!threads.length&&<small className="voice-note">Suhbat topilmadi.</small>}</div></aside>
    <section className="pilot-pane"><h2>{thread?'Suhbat #'+thread:'Yordamchi bilan suhbat'}</h2>
      {!turns.length&&<div className="pilot-actions">{( ['driver','business'].includes(user.role)?[...prompts,'Biznes tahlili']:prompts).map(p=><button type="button" className="button small" disabled={busy} key={p} onClick={()=>ask(p)}>{p}</button>)}</div>}
      {turns.map(t=><article className="pilot-turn" key={t.id}><h3>{t.question}</h3><div><Paragraph text={t.answer}/></div>
        {t.cards.map((c,i)=><Link key={i} to={c.url} className="pilot-card"><small>{c.kind}</small><strong>{c.title}</strong>{c.detail&&<span>{c.detail}</span>}</Link>)}
        {t.state==='pending'?<div className="pilot-actions"><button type="button" disabled={busy} className="button primary" onClick={()=>decide(t.actionId,'confirm')}>Qoralamani tasdiqlash</button><button type="button" className="button" disabled={busy} onClick={()=>decide(t.actionId,'cancel')}>Bekor qilish</button></div>:t.state&&<small className="pilot-time">{t.state==='confirmed'?'Qoralama saqlandi':'Bekor qilindi'}</small>}</article>)}
      <div className="pilot-compose" ref={last}>
        <label>Amal<select value={mode} disabled={busy} onChange={e=>setMode(e.target.value)}><option value="ask">Savol berish</option><option value="estimate">{names.estimate}</option>{['business','owner'].includes(user.role)&&<option value="draftCargo">{names.draftCargo}</option>}{user.role==='driver'&&<option value="draftOffer">{names.draftOffer}</option>}</select></label>
        {mode==='ask'?<form className="pilot-compose" onSubmit={e=>{e.preventDefault();ask(q)}}><label>Savolingiz<textarea ref={question} value={q} maxLength={500} required rows={2} onChange={e=>setQ(e.target.value)}/></label>
          <SmartVoice language={language} onLanguage={setLanguage} onText={v=>setQ(v.slice(0,500))}/>
          {window.speechSynthesis&&<label className="check"><input type="checkbox" checked={readAloud} onChange={e=>{setReadAloud(e.target.checked);if(!e.target.checked)window.speechSynthesis.cancel()}}/>Javobni ovoz chiqarib o‘qish</label>}
          <button className="button primary" disabled={busy||!q.trim()}>Savolni yuborish</button></form>:
          <div className="pilot-formbox"><Form key={mode} fields={mode==='estimate'?costFields:mode==='draftOffer'?offerFields:cargoFields().filter(f=>draftKeys.includes(f.name))} submit={mode==='estimate'?'Hisoblash':'Ko‘rib chiqish'} onSave={values=>ask(names[mode],mode,mode==='draftOffer'?{...values,cargoId:Number(values.cargoId),tripId:Number(values.tripId)}:values)}/></div>}
        {err&&<p className="error" role="alert">{err}</p>}{busy&&<small role="status">So‘rov bajarilmoqda…</small>}
      </div>
      <TranslationNotebook/>
      {drafts.length>0&&<details className="pilot-drafts"><summary>Shaxsiy taklif qoralamalari ({drafts.length})</summary>{drafts.map(d=><article key={d.id}><p>{d.body}</p><Link to={'/yuklar?cargo='+d.cargoId}>Yukni ochish</Link></article>)}</details>}
    </section></div></Page>
}
