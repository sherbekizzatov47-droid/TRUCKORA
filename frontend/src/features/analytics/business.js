import {calculate} from './intelligence.js'
import {cities} from '../../data/places.js'
export const metrics=[
 ['hours','Tashuv vaqti (soat, noma’lum bo‘lsa 0)',10000],['revenue','Tashuv narxi (UZS)',1e11],['loaded','Yuk bilan (km)',50000],['empty','Bo‘sh yo‘l (km)',50000],['consumption','Sarf (l/100 km)',200],['fuelPrice','Yoqilg‘i (UZS/l)',100000],['driver','Haydovchi xarajati',1e10],['road','Yo‘l yig‘imlari',1e10],['service','Texnik xizmat (UZS/km)',100000],['wear','Amortizatsiya (UZS/km)',100000],['expenses','Boshqa xarajat',1e10],['commission','Komissiya (%)',100],['weight','Og‘irlik (kg)',100000]]
export const defaults={hours:0,loaded:0,empty:0,revenue:0,consumption:30,fuelPrice:12000,driver:0,road:0,service:0,wear:0,expenses:0,commission:0,weight:0,contact:'',origin:'',destination:'',title:''}
export function result(v){return calculate({distance:v.loaded+v.empty,revenue:v.revenue,consumption:v.consumption,fuelPrice:v.fuelPrice,driver:v.driver,expenses:v.expenses+v.road,commission:v.commission,maintenance:v.service+v.wear})}
export function parseAnnouncement(text){
 const aliases=['Ташкент','Нурафшан','Самарканд','Джизак','Бухара','Навои','Фергана','Андижан','Наманган','Карши','Термез','Ургенч','Нукус','Гулистан']
 const folded=text.toLowerCase().replace(/[‘’ʼ']/g,'')
 const found=cities.map((city,i)=>({city,pos:Math.min(...[city,aliases[i]].filter(Boolean).map(s=>folded.indexOf(s.toLowerCase().replace(/[‘’ʼ']/g,''))).filter(n=>n>=0))})).filter(c=>Number.isFinite(c.pos)).sort((a,b)=>a.pos-b.pos)
 const w=text.match(/(\d+(?:[.,]\d+)?)\s*(kg|кг|tonna|тонн[аы]?|[тt])(?=\s|$|[,;])/i)
 const price=text.match(/(\d[\d \u00a0]*(?:[.,]\d+)?)\s*(mln|млн|ming|тыс)?\s*(?:so[‘’ʼ']?m|uzs|сум)/i)
 return {origin:found[0]?.city||'',destination:found[1]?.city||'',title:text.match(/(?:yuk|груз)\s*[:–-]\s*([^\n;,]+)/i)?.[1]?.trim()||'',contact:text.match(/\+998(?:[ ()-]*\d){9}/)?.[0]||'',weight:w?Number(w[1].replace(',','.'))*(/kg|кг/i.test(w[2])?1:1000):0,revenue:price?Math.round(Number(price[1].replace(/\s/g,'').replace(',','.'))*(/mln|млн/i.test(price[2])?1e6:/ming|тыс/i.test(price[2])?1000:1)):0}
}

export function rankOffers(quotes,minMargin){
 return quotes.map(q=>{const p=result(q.fields);return {...q,p,eligible:p.margin>=minMargin,perHour:q.fields.hours>0?p.profit/q.fields.hours:null}})
 .sort((a,b)=>Number(b.eligible)-Number(a.eligible)||b.p.profit-a.p.profit||b.p.profitPerKm-a.p.profitPerKm||a.id-b.id)
}
