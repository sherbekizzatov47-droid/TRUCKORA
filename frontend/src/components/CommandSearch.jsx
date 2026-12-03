import {useEffect,useRef,useState} from 'react'
import {Search} from 'lucide-react'
import {useNavigate} from 'react-router-dom'
import {Dialog} from './ui/common'
import {api} from '../app/api'
import {SmartVoice} from './SmartVoice'
import '../styles/assistant.css'

function Highlight({text,query}){
  const start=text.toLocaleLowerCase().indexOf(query.trim().toLocaleLowerCase()),len=query.trim().length
  if(start<0||!len)return text
  return <>{text.slice(0,start)}<mark>{text.slice(start,start+len)}</mark>{text.slice(start+len)}</>
}
function Palette({close}){
  const navigate=useNavigate(),input=useRef(null)
  const [q,setQ]=useState(''),[items,setItems]=useState([]),[recent,setRecent]=useState([]),[active,setActive]=useState(0)
  const [error,setError]=useState(''),[busy,setBusy]=useState(true),[language,setLanguage]=useState('uz-UZ')
  useEffect(()=>{input.current?.focus()},[])
  useEffect(()=>{
    let valid=true
    setBusy(true);setItems([]);setError('')
    const timer=setTimeout(async()=>{
      try{const r=await api('/search?q='+encodeURIComponent(q.trim()));if(valid){setItems(r.results);setRecent(r.recent);setActive(0)}}
      catch(e){if(valid)setError(e.message)}
      finally{if(valid)setBusy(false)}
    },180)
    return ()=>{valid=false;clearTimeout(timer)}
  },[q])
  useEffect(()=>{document.getElementById('command-result-'+active)?.scrollIntoView({block:'nearest'})},[active])
  async function follow(item){
    if(!item)return
    if(q.trim()){
      try{await api('/search/history','POST',{query:q.trim()})}catch(e){setError(e.message);return}
    }
    close();navigate(item.url)
  }
  function keys(e){
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault();if(items.length)setActive(i=>(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length)
    }else if(e.key==='Enter'){e.preventDefault();follow(items[active])}
  }
  return <Dialog title="Global qidiruv" onClose={close}>
    <label>Yuk, haydovchi, buyurtma yoki sahifa<input type="search" ref={input} maxLength={100} role="combobox" aria-controls="command-results" aria-autocomplete="list" aria-expanded="true" aria-activedescendant={items.length?'command-result-'+active:undefined} value={q} onChange={e=>setQ(e.target.value)} onKeyDown={keys}/></label>
    {!q&&recent.length>0&&<div className="cmd-recent"><strong>Oxirgi qidiruvlar</strong>{recent.map(p=><button type="button" className="button small" key={p} onClick={()=>{setQ(p);input.current.focus()}}>{p}</button>)}<button type="button" className="button small" onClick={async()=>{try{await api('/search/history','DELETE');setRecent([])}catch(e){setError(e.message)}}}>Tarixni tozalash</button></div>}
    <div role="listbox" aria-label="Natijalar" id="command-results" className="cmd-results">
      {items.map((item,i)=><button role="option" type="button" tabIndex={-1} aria-selected={i===active} id={'command-result-'+i} key={i} onMouseMove={()=>setActive(i)} onClick={()=>follow(item)}><small>{item.kind}</small><b><Highlight text={item.title} query={q}/></b>{item.detail&&<span><Highlight text={item.detail} query={q}/></span>}</button>)}
    </div><p className="voice-note" role="status">{error|| (busy?'Qidirilmoqda…':items.length?items.length+' natija · ↑ ↓ tanlash · Enter ochish':'Natija topilmadi.')}</p>
    <SmartVoice language={language} onLanguage={setLanguage} onText={v=>{setQ(v.slice(0,100));input.current.focus()}}/>
  </Dialog>
}
export function CommandSearch(){
  const [open,setOpen]=useState(false)
  useEffect(()=>{
    function shortcut(e){if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(!e.repeat)setOpen(v=>!v)}}
    window.addEventListener('keydown',shortcut);return ()=>window.removeEventListener('keydown',shortcut)
  },[])
  return <><button className="icon-button" type="button" aria-haspopup="dialog" aria-expanded={open} aria-label="Global qidiruv" title="Global qidiruv (Ctrl+K)" onClick={()=>setOpen(true)}><Search size={17}/></button>{open&&<Palette close={()=>setOpen(false)}/>}</>
}
