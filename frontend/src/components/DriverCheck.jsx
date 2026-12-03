import {useState} from 'react'
import {useStore} from '../app/store'
import {useAuth} from '../app/auth'
import {Action,Section} from '../app/forms'
import {PrivateImage} from './PrivateImage'
export function DriverCheck(){
  const {user}=useAuth(),{data,refresh,save}=useStore(),[selected,setSelected]=useState('')
  const v=selected||data.vehicles[0]?.id,c=data.checks[0],edit=!c||c.status==='rejected'
  const identity=data.documents.find(d=>d.kind==='identity'),vehicle=data.documents.find(d=>d.kind==='vehicle'&&d.vehicleId===Number(v))
  return <Section title="Haydovchini tasdiqlash"><div className="sheet inner">{c&&<p role="status">{({pending:'Tekshiruv kutilmoqda',approved:'Haydovchi tasdiqlandi',rejected:'So‘rov rad etildi'})[c.status]} {c.reason}</p>}{edit&&<><p>Shaxs va transport hujjatlarini faqat siz va tekshiruvchi administrator ko‘ra oladi.</p><PrivateImage kind="identity" resource={user.id} label="Shaxs hujjati" id={identity?.id} refresh={refresh}/>{v&&<><label>Hujjat uchun transport<select value={v} onChange={e=>setSelected(e.target.value)}>{data.vehicles.map(v=><option key={v.id} value={v.id}>{v.plate}</option>)}</select></label><PrivateImage kind="vehicle" resource={v} label="Transport hujjati" id={vehicle?.id} refresh={refresh}/></>}{identity&&vehicle&&<Action onClick={()=>save('/driver-checks','POST',{vehicleDoc:vehicle.id,identityDoc:identity.id})}>Tekshiruvga yuborish</Action>}</>}</div></Section>
}
