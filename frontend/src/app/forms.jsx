import {useLocale} from './locale'
import { useState } from 'react'
import { ArrowRight, LoaderCircle, MoveUpRight, ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { localDay, cities, vehicles } from '../data/places'
export const roles={owner:'Yuk egasi',driver:'Haydovchi',business:'Kompaniya',admin:'Administrator'}
export const labels={expired:'Muddati tugagan',draft:'Qoralama',open:'Ochiq',reserved:'Band',published:'E’lon qilindi',offered:'Taklif yuborildi',pending:'Kutilmoqda',accepted:'Qabul qilindi',rejected:'Rad etildi',withdrawn:'Qaytarildi',booked:'Bron qilindi',pickup:'Yuk olindi',transit:'Yo‘lda',delivered:'Yetkazildi',completed:'Yakunlandi',cancelled:'Bekor qilindi',disputed:'Nizoli',closed:'Yopildi'}
export function Brand(){return <span className="brand-mark"><span className="brand-symbol" aria-hidden="true"><ArrowUpRight size={25} strokeWidth={3}/></span>TRUCKORA<span className="brand-dot">.</span></span>}
export function State({value}){const {t}=useLocale();return <span className={'state state-'+value}><i/>{t(labels[value]||value)}</span>}
export function Action({children,onClick,kind='button',...p}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  return <><button className={kind} type="button" disabled={busy} {...p} onClick={async()=>{setError('');setBusy(true);try{await onClick()}catch(e){setError(e.message)}finally{setBusy(false)}}}>{busy?<LoaderCircle size={15} className="spin"/>:null}{children}</button>{error&&<p className="error" role="alert">{error}</p>}</>
}
export function Form({fields,values={},submit='Saqlash',onSave,children}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('')
  const {t}=useLocale()
  async function send(event){
    event.preventDefault();const form=event.currentTarget, raw=new FormData(form), b={}
    for(const field of fields){const v=raw.get(field.name);b[field.name]=field.type==='number'?Number(v):field.type==='checkbox'?v==='on':String(v??'').trim()}
    setError('');setBusy(true)
    try{await onSave(b,form)}catch(e){setError(e.message)}finally{setBusy(false)}
  }
  return <form className="fields" onSubmit={send}>{fields.map(({name,label,options,type='text',value,wide=false,optional=false,...attrs})=>{
    const props={name,required:!optional,defaultValue:values[name]??value??'',...attrs}
    return <label className={(wide?'wide ':'')+(type==='checkbox'?'check':'')} key={name}>{type==='checkbox'?<><input type="checkbox" name={name} required={!optional} defaultChecked={!!values[name]}/>{t(label)}</>:<>{t(label)}{options?<select {...props}>{!props.defaultValue&&<option value="">{t('Tanlang')}</option>}{options.map(o=>{const [v,k]=Array.isArray(o)?o:[o,o];return <option key={v} value={v}>{t(k)}</option>})}</select>:type==='textarea'?<textarea {...props} rows="3"/>:<input type={type} {...props}/>}</>}</label>
  })}{children}{error&&<p className="error wide" role="alert">{error}</p>}<div className="wide form-end"><button className="button primary" disabled={busy}>{t(busy?'Kuting…':submit)}<ArrowRight size={16}/></button></div></form>
}
export const profileFields=role=>[{name:'name',label:'Ism va familiya',minLength:2,maxLength:80},{name:'phone',label:'Telefon',type:'tel'}, {name:'region',label:'Asosiy shahar',options:cities},...(role==='business'?[{name:'organization',label:'Kompaniya nomi',minLength:2,maxLength:120}]:[])]
export const cargoFields=()=>[
  {name:'cargoType',label:'Yuk nomi',wide:true,minLength:2,maxLength:100},{name:'category',label:'Toifa',options:['Sanoat','Oziq-ovqat','Qurilish','To‘qimachilik','Boshqa'],value:'Sanoat'},{name:'requiredVehicle',label:'Transport turi',options:vehicles,value:vehicles[0]},
  {name:'origin',label:'Qayerdan',options:cities},{name:'destination',label:'Qayerga',options:cities},
  {name:'weightKg',label:'Og‘irligi (kg)',type:'number',min:1,max:100000},{name:'volume',label:'Hajmi (m³)',type:'number',min:.01,max:1000,step:'.01'},
  {name:'pickupDate',label:'Olib ketish sanasi',type:'date',min:localDay()},{name:'deliveryDeadline',label:'Yetkazish muddati',type:'date',min:localDay()},
  {name:'offeredPriceUZS',label:'Narx (so‘m)',type:'number',min:1,max:100000000000},{name:'status',label:'E’lon holati',options:[['open','E’lon qilish'],['draft','Qoralama']],value:'open'},
  {name:'description',label:'Tashish shartlari',wide:true,type:'textarea',maxLength:1000,optional:true}]
export function Section({title,to,children}){const {t}=useLocale();return <section className="desk-section"><div className="section-title"><h2>{t(title)}</h2>{to&&<Link to={to}>{t('Barchasi')} <MoveUpRight size={15}/></Link>}</div>{children}</section>}
export function Blank({children}){return <p className="blank">{children}</p>}
