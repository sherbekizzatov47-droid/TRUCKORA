import { useState } from 'react'
import { Calculator, ChartNoAxesColumn } from 'lucide-react'
import { Page } from '../components/ui/common'
import { useStore } from '../app/store'
import { calculateRevenue } from '../features/analytics/revenue'
import { findMatches } from '../features/matching/engine'
import { money } from '../data/places'

const fields = [
  ['daily','Kunlik yakunlangan tashuvlar',1000000,1],
  ['average','O‘rtacha tashuv narxi (so‘m)',10000000000,1],
  ['commission','Komissiya (%)',100,.1],
  ['expenses','Oylik operatsion xarajat (so‘m)',1000000000000,1],
]
export function Analytics() {
  const { data } = useStore()
  const [input,setInput] = useState({daily:10,average:1500000,commission:5,expenses:0})
  const numbers = Object.fromEntries(fields.map(([id,,max]) => [id,Math.max(0,Math.min(max,Number(input[id]) || 0))]))
  const model = calculateRevenue(numbers)
  const completed = data.bookings.filter(b => b.status === 'delivered')
  const available = data.drivers.filter(d => d.availableKg > 0 && !data.bookings.some(b => b.driverId === d.id && ['accepted','transit'].includes(b.status)))
  const scores = available.flatMap(d => findMatches(d,data.cargo).map(m => m.score))
  const gross = completed.reduce((sum,b) => sum+b.revenue,0)
  const metrics = [
    ['Jami yuk e’lonlari',data.cargo.length],['Bo‘sh sig‘imli haydovchilar',available.length],['Yakunlangan buyurtmalar',completed.length],
    ['Yakunlangan tashuvlar qiymati',money(gross)],['Komissiya (' + numbers.commission + '%)',money(gross*numbers.commission/100)],
    ['O‘rtacha moslik',scores.length ? Math.round(scores.reduce((a,b) => a+b,0)/scores.length)+'%' : '—'],
  ]
  return <Page title="Biznes tahlili" description="Brauzerdagi ma’lumotlar va komissiya modeli.">
    <div className="grid-three">{metrics.map(([label,value]) => <article className="surface metric" key={label}><span>{label}</span><strong>{value}</strong></article>)}</div>
    <div className="grid-two space-top">
      <section className="surface feature"><span className="feature-icon"><Calculator size={21}/></span><h2>Komissiya hisoblagichi</h2><p>Faraziy ssenariy · oyiga 30 kun.</p>
        <div className="form-grid space-top">{fields.map(([id,label,max,step]) => <label key={id}>{label}
          <input type="number" min="0" max={max} step={step} value={input[id]} onChange={e => setInput({...input,[id]:e.target.value})} onBlur={() => setInput({...input,[id]:numbers[id]})}/></label>)}</div>
        <dl className="details totals" aria-live="polite"><div><dt>Oylik tashuvlar qiymati</dt><dd>{money(model.gross)}</dd></div><div><dt>Oylik yalpi komissiya</dt><dd>{money(model.fee)}</dd></div><div><dt>Taxminiy sof foyda</dt><dd className={model.net < 0 ? 'negative' : ''}>{money(model.net)}</dd></div></dl>
      </section>
      <section className="surface feature"><span className="feature-icon"><ChartNoAxesColumn size={21}/></span><h2>Yuk e’lonlari holati</h2><p>Brauzerda saqlangan e’lonlar.</p>
        <div className="chart">{[['open','Ochiq'],['reserved','Band'],['delivered','Yetkazildi']].map(([status,label]) => {
          const count = data.cargo.filter(c => c.status === status).length
          return <div key={status}><div className="spread"><span>{label}</span><strong>{count}</strong></div><div className="bar"><span style={{width:count/Math.max(1,data.cargo.length)*100+'%'}}/></div></div>
        })}</div>
      </section>
    </div>
  </Page>
}
