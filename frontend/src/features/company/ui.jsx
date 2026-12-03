import {useState} from 'react'
import {Form,Action} from '../../app/forms'
import {Dialog} from '../../components/ui/common'
import {localDay} from '../../data/places'

export const roles={owner:'Kompaniya egasi',manager:'Menejer',dispatcher:'Dispetcher',driver:'Haydovchi',accountant:'Hisobchi',analyst:'Tahlilchi'}
export const staffRoles=Object.entries(roles).filter(([v])=>v!=='owner')
export const status={open:'Ochiq',scheduled:'Rejada',done:'Bajarildi',cancelled:'Bekor qilindi'}
export const state=v=>status[v]||v
export const t=(name,label,opts={})=>({name,label,...opts})
export const n=(name,label,min=0,step=1)=>t(name,label,{type:'number',min,step})
export const opt=(name,label,options,optional=false)=>t(name,label,{options,optional})
export const day=(name,label,optional=false)=>t(name,label,{type:'date',optional})
export const times=()=>['startsAt','endsAt'].map((name,i)=>t(name,i?'Tugash vaqti (Toshkent)':'Boshlanish vaqti (Toshkent)',{type:'datetime-local',min:localDay()+'T00:00'}))
export const list=(rows,fn)=>rows.map(r=>[r.id,fn(r)])
export const fmt=v=>v?.replace('T',' ')||'—'

export function Editor({label,title=label,fields,submit,values,save,after,children}){
  const [open,setOpen]=useState(false)
  return <><button type="button" className="button small" onClick={()=>setOpen(true)}>{label}</button>
    {open&&<Dialog title={title} onClose={()=>setOpen(false)}><Form fields={fields} values={values} submit={submit||'Saqlash'} onSave={async b=>{
      const res=await save(b)
      setOpen(false)
      after?.(res)
    }}>{children}</Form></Dialog>}</>
}
export function Remove({label,question,save}){
  return <Action kind="button small" onClick={()=>{if(window.confirm(question))return save()}}>{label}</Action>
}
export function Panel({title,actions,children}){
  return <section className="sheet company-panel"><header className="spread"><h2>{title}</h2>{actions&&<div className="controls">{actions}</div>}</header>{children}</section>
}
export function Table({headers,rows,empty='Yozuvlar yo‘q.'}){
  if(!rows.length)return <p className="hint">{empty}</p>
  return <div className="company-table" tabIndex={0} aria-label={headers[0]+' jadvali'}><table><thead><tr>{headers.map((h,i)=><th key={i} scope="col">{h}</th>)}</tr></thead><tbody>
    {rows.map(([id,...cells])=><tr key={id}>{cells.map((cell,i)=><td key={i}>{cell??'—'}</td>)}</tr>)}
  </tbody></table></div>
}
