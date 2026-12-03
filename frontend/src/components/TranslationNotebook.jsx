import {useEffect,useState} from 'react'
import {api} from '../app/api'
import {Form} from '../app/forms'
const languages=[['uz','O‘zbekcha'],['ru','Русский'],['en','English']]
const names={manual:'Qo‘lda',openai:'OpenAI',anthropic:'Anthropic',gemini:'Gemini',local:'Mahalliy model'}
export function TranslationNotebook(){
  const [providers,setProviders]=useState([]),[items,setItems]=useState([]),[origin,setOrigin]=useState('manual'),[error,setError]=useState('')
  useEffect(()=>{let live=true;api('/copilot/translations').then(r=>{if(live){setProviders(r.providers);setItems(r.records)}}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[])
  const fields=[{name:'source',label:'Asl matn',type:'textarea',wide:true,maxLength:1500},{name:'language',label:'Tarjima tili',options:languages},...(origin==='manual'?[{name:'translated',label:'Tarjima matni',wide:true,type:'textarea',maxLength:6000}]:[{name:'consent',label:'Asl matnni '+names[origin]+' xizmatiga yuborishga roziman',wide:true,type:'checkbox'}])]
  return <details className="pilot-drafts"><summary>Shaxsiy tarjima daftari</summary><div className="pilot-formbox">
    <label>Tarjima usuli<select value={origin} onChange={e=>setOrigin(e.target.value)}>{['manual',...providers].map(p=><option value={p} key={p}>{names[p]}</option>)}</select></label>
    <Form fields={fields} submit={origin==='manual'?'Tarjimani saqlash':'Tarjimani so‘rash'} onSave={async(b,f)=>{const item=await api('/copilot/translations','POST',{...b,origin});setItems(prev=>[item,...prev].slice(0,30));f.reset()}}/></div>
    {error&&<p role="alert">{error}</p>}{items.map(i=><article key={i.id}><small>{i.origin==='manual'?'Qo‘lda yozilgan':'Mashina tarjimasi · '+names[i.origin]} · {i.language.toUpperCase()}</small><p>{i.source}</p><strong>{i.translated}</strong></article>)}</details>
}
