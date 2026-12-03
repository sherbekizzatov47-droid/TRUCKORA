import {useState} from 'react'
import {defaults,parseAnnouncement,result} from '../features/analytics/business'
import {money} from '../data/places'
export function BusinessDemo(){
 const [step,setStep]=useState(0),[liters,setLiters]=useState(60),[other,setOther]=useState(120000)
 const ad='Ташкент → Самарканд\nГруз: Paxta\n5 тонн, 2 млн сум',one={...defaults,...parseAnnouncement(ad),loaded:300,empty:20},two={...one,revenue:1800000,empty:150},p=result(one)
 return <details className="sheet inner"><summary>Demo · Namuna ma’lumotlari</summary><p>Bu mashq hisobingizga yozilmaydi.</p><pre style={{whiteSpace:'pre-wrap'}}>{ad}</pre>
 {step>=1&&<p>{one.origin} → {one.destination} · {one.weight} kg · {money(one.revenue)}</p>}
 {step>=2&&<p>ProfitMax: {money(p.profit)} taxminiy foyda · {p.margin.toFixed(1)}%</p>}
 {step>=3&&<p>Ikkinchi taklif · {money(two.revenue)} · {two.empty} bo‘sh km · {money(result(two).profit)} taxminiy foyda</p>}
 {step>=4&&<><label>Demo yoqilg‘i (litr)<input type="number" min="0" max="3000" value={liters} onChange={e=>setLiters(Math.max(0,Number(e.target.value)))}/></label><label>Boshqa demo xarajat (UZS)<input type="number" min="0" value={other} onChange={e=>setOther(Math.max(0,Number(e.target.value)))}/></label></>}
 {step>=5&&<p>Namuna transport · 320 km · xarajat {money(liters*one.fuelPrice+other)} · sof natija {money(one.revenue-liters*one.fuelPrice-other)}</p>}
 <button className="button" onClick={()=>setStep((step+1)%6)}>{['E’lonni ajratish','Foydani hisoblash','Takliflarni taqqoslash','Xarajatni kiritish','Natijani ko‘rish','Qaytadan boshlash'][step]}</button></details>
}
