import {businessReport} from './business-report.js'
import {balances} from './receivables.js'
import {result as estimatedProfit} from '../frontend/src/features/analytics/business.js'
import {all,one,run,transaction} from './db.js'
import {amount,city,day,vehicle,number,choice,str,fail,must,log} from './common.js'
import {tripQuery,available,match,createCargoRecord} from './market.js'
import {languageService} from './language-service.js'
import {fold,commandSearch} from './command-search.js'
import {cities,localDay,money} from '../frontend/src/data/places.js'
import {cargoIssue,auctionClosed} from '../frontend/src/features/matching/equipment.js'
import {calculate} from '../frontend/src/features/analytics/intelligence.js'

const kinds=['cargo','drivers','matches','offers','shipments','finance','estimate','draftCargo','draftOffer','report','business','help']
const names={booked:'Bron qilindi',pickup:'Yuk olindi',transit:'Yo‘lda',delivered:'Yetkazildi',completed:'Yakunlandi',cancelled:'Bekor qilindi',disputed:'Nizoli',pending:'Kutilmoqda',accepted:'Qabul qilindi',rejected:'Rad etildi',withdrawn:'Qaytarildi'}
const card=(kind,title,detail,url)=>({kind,title,detail,url})
const reject=(message)=>fail(400,message)
function exactKeys(obj,keys){
  if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(key=>!keys.includes(key)))reject('Amal parametrlari noto‘g‘ri.')
}
const numId=value=>number(value,1,Number.MAX_SAFE_INTEGER,true)
function classify(q){
  const s=fold(q)
  if(/biznes tahlili|qarzdor|debitor|yoqilgi xarajat|vehicle performance|business analytics/.test(s))return 'business'
  if(/qoralama|draft|черновик/.test(s))return 'help'
  if(/bozor hisoboti|bozor talabi|forecast|market report|market demand|прогноз|рыночный отчет/.test(s))return 'report'
  if(/smartmatch|tavsiya|mos yuk|recommend|рекоменд/.test(s))return 'matches'
  if(/hamyon|hisob daftar|daromad|balance|ledger|доход|баланс/.test(s))return 'finance'
  if(/tashuv|buyurtma|shipment|booking|заказ|перевозк/.test(s))return 'shipments'
  if(/taklif|offer|предложен/.test(s))return 'offers'
  if(/haydovchi|safar|driver|trip|водител|рейс/.test(s))return 'drivers'
  if(/yuk|cargo|load|груз/.test(s))return 'cargo'
  return 'help'
}
function validateArgs(tool,raw,question){
  if(tool==='estimate'){
    const keys=['distance','consumption','fuelPrice','revenue','expenses','commission']
    exactKeys(raw,keys)
    const limits=[100000,300,1000000,100000000000,100000000000,100]
    return Object.fromEntries(keys.map((key,i)=>[key,number(raw[key],key==='distance'?.01:0,limits[i])]))
  }
  if(tool==='draftOffer'){
    exactKeys(raw,['cargoId','tripId','amount'])
    return {cargoId:numId(raw.cargoId),tripId:numId(raw.tripId),amount:amount(raw.amount)}
  }
  if(tool==='draftCargo'){
    const keys=['cargoType','category','description','weightKg','volume','origin','destination','pickupDate','deliveryDeadline','requiredVehicle','offeredPriceUZS']
    exactKeys(raw,keys)
    const payload={cargoType:str(raw.cargoType,2,100),category:str(raw.category,1,60),description:str(raw.description??'',0,1000),
      weightKg:number(raw.weightKg,1,100000,true),volume:number(raw.volume,.01,1000),origin:city(raw.origin),destination:city(raw.destination),
      pickupDate:day(raw.pickupDate),deliveryDeadline:day(raw.deliveryDeadline),requiredVehicle:vehicle(raw.requiredVehicle),offeredPriceUZS:amount(raw.offeredPriceUZS)}
    if(payload.origin===payload.destination||payload.pickupDate>payload.deliveryDeadline)reject('Yo‘nalish va sanalarni tekshiring.')
    const issue=cargoIssue(payload)
    if(issue)reject(issue)
    return payload
  }
  if(tool==='cargo'||tool==='drivers'){
    exactKeys(raw,['query'])
    const keyword=raw.query??cities.find(c=>fold(question).includes(fold(c)))??''
    return {query:str(keyword,0,100)}
  }
  if(tool==='shipments'||tool==='offers'){
    exactKeys(raw,['id'])
    const extracted=question.match(/(?:TR-|#)\s*(\d+)/i)?.[1]
    return {id:raw.id!==undefined?numId(raw.id):extracted?numId(Number(extracted)):null}
  }
  exactKeys(raw,[])
  return {}
}
function offerDraft(user,args){
  if(user.role!=='driver')fail(403,'Taklif qoralamasi haydovchi uchun.')
  const c=must(one("SELECT * FROM cargo WHERE id=? AND status='open'",args.cargoId))
  const t=must(one(tripQuery+' WHERE t.id=? AND v.driverId=?',args.tripId,user.id))
  if(!match(t,c)||!available(t))fail(409,'Safar va yuk hozir mos emas.')
  return 'Assalomu alaykum. '+c.cargoType+' yukini '+c.origin+' → '+c.destination+' yo‘nalishida '+money(args.amount)+' evaziga tashishni taklif qilaman.'
}
function answer(user,tool,args){
  const id=user.id,today=localDay()
  switch(tool){
    case 'business':{
      if(!['driver','business'].includes(user.role))fail(403,'Biznes hisobiga kirish kerak.')
      const report=businessReport(id,'month'),debts=balances(id)
      const fuel=report.entries.filter(r=>['fuel','company_fuel'].includes(r.category)).reduce((a,r)=>a-r.amount,0)
      const vehicles=new Map()
      for(const r of report.entries)if(r.vehicleId)vehicles.set(r.vehicleId,(vehicles.get(r.vehicleId)||0)+r.amount)
      const top=[...vehicles].sort((a,b)=>b[1]-a[1])[0]
      const due=one("SELECT count(*) n FROM vehicle_service s JOIN vehicles v ON v.id=s.vehicleId WHERE v.driverId=? AND s.completedOn IS NULL AND (s.dueOn<=? OR (s.dueKm>0 AND s.dueKm<=v.odometer))",id,today).n
      const best=all('SELECT fields FROM business_quotes WHERE userId=?',id).map(q=>JSON.parse(q.fields)).sort((a,b)=>estimatedProfit(b).profit-estimatedProfit(a).profit)[0]
      const answer=['Oxirgi 30 kun · qayd etilgan to‘lov '+money(report.received)+' · yoqilg‘i '+money(fuel),'Joriy qarzdorlik '+money(debts.reduce((n,d)=>n+d.outstanding,0))+' · muddati kelgan xizmatlar '+due]
      if(top)answer.push('Transport #'+top[0]+' · biriktirilgan yozuvlar bo‘yicha eng yuqori natija '+money(top[1]))
      if(best)answer.push('Saqlangan takliflar ichida eng yuqori taxminiy foyda: '+best.origin+' → '+best.destination+' · '+money(estimatedProfit(best).profit))
      return {answer:answer.join('\n'),cards:[card('Hisobot','Moliyaviy yozuvlar','','/business/report'),card('SmartDebt','Hisoblar va to‘lovlar','','/business/debt')]}
    }
    case 'report':{
      const lanes=all("SELECT origin,destination,count(*) n,avg(offeredPriceUZS) avg FROM cargo WHERE status='open' AND pickupDate>=? AND (closesAt IS NULL OR closesAt>strftime('%Y-%m-%dT%H:%M:%fZ','now')) GROUP BY origin,destination ORDER BY n DESC,origin,destination LIMIT 6",today)
      const months=[]
      for(let ago=3;ago>0;ago--){
        const first=new Date(today+'T00:00:00Z');first.setUTCDate(1);first.setUTCMonth(first.getUTCMonth()-ago)
        const month=first.toISOString().slice(0,7)
        months.push(one("SELECT count(*) n, coalesce(sum(amount),0) total FROM ledger WHERE userId=? AND kind='earnings' AND substr(createdAt,1,7)=?",id,month))
      }
      const forecast=months.every(m=>m.n>=1)?'Shaxsiy daromad taxmini '+money(months.reduce((sum,x)=>sum+x.total,0)/3)+' (oxirgi uch to‘liq oy daromadlarining arifmetik o‘rtachasi).':'Shaxsiy daromad prognozi uchun oxirgi uch to‘liq oyning har birida yakunlangan to‘lov yozuvi kerak.'
      return {answer:'**Ochiq bozor**\n'+(lanes.length?'Ochiq e’lonlar soni va so‘ralgan o‘rtacha narx bo‘yicha yo‘nalishlar.':'Yaqin sanalarda faol yuk e’loni topilmadi.')+'\n'+forecast,cards:lanes.map(l=>card('Talab',l.origin+' → '+l.destination,l.n+' ta e’lon · o‘rtacha '+money(l.avg),'/yuklar'))}
    }
    case 'cargo':{
      const rows=all("SELECT * FROM cargo WHERE status='open' AND pickupDate>=? AND instr(truckora_search_text(cargoType||' '||origin||' '||destination||' '||category),?)>0 ORDER BY pickupDate,id DESC LIMIT 60",today,fold(args.query)).filter(c=>!auctionClosed(c)&&!cargoIssue(c)).slice(0,6)
      return {answer:rows.length?'Olib ketish sanasi bo‘yicha ochiq yuklar.':'So‘rov bo‘yicha ochiq yuk topilmadi.',cards:rows.map(c=>card('Yuk',c.cargoType,c.origin+' → '+c.destination+' · '+c.weightKg+' kg · '+money(c.offeredPriceUZS),'/yuklar?cargo='+c.id))}
    }
    case 'drivers':{
      const rows=all(tripQuery+" WHERE t.departureDate>=? AND instr(truckora_search_text(u.name||' '||v.vehicle||' '||t.currentCity||' '||t.returnCity),?)>0 ORDER BY t.departureDate,t.id DESC LIMIT 30",today,fold(args.query)).filter(t=>available(t)).slice(0,6)
      return {answer:rows.length?'Bo‘sh qaytish safarlari.':'Berilgan yo‘nalishda bo‘sh safar topilmadi.',cards:rows.map(t=>card('Safar',t.name+' · '+t.vehicle,t.currentCity+' → '+t.returnCity+' · '+t.departureDate+' · '+t.availableKg+' kg','/xarita?driver='+t.id))}
    }
    case 'matches':{
      if(user.role!=='driver')return {answer:'SmartMatch haydovchining yo‘nalishi, sig‘imi, transport turi va vaqt oralig‘ini yuk bilan solishtiradi.',cards:[card('Safarlar','Qaytish safarlarini ko‘rish','','/haydovchilar')]}
      const trips=all(tripQuery+' WHERE v.driverId=? AND t.departureDate>=? ORDER BY t.departureDate LIMIT 15',id,today).filter(t=>available(t))
      const hits=[]
      for(const t of trips){
        const cargos=all("SELECT * FROM cargo WHERE status='open' AND pickupDate=? AND requiredVehicle=? AND weightKg<=? AND volume<=? ORDER BY id DESC LIMIT 200",t.departureDate,t.vehicle,t.availableKg,t.availableVolume)
        for(const c of cargos){const m=match(t,c);if(m)hits.push({c,t,m})}
      }
      hits.sort((a,b)=>b.m.score-a.m.score||b.m.net-a.m.net)
      return {answer:hits.length?'Moslik bali kamayish tartibida. Har safar uchun so‘nggi 200 ta mos turdagi yuk tekshirildi.':'Faol safarlaringizga mos yuk topilmadi.',cards:hits.slice(0,6).map(({t,c,m})=>card('SmartMatch',c.cargoType+' · '+m.score+'/100','Safar #'+t.id+' · '+m.route.join(' → ')+' · +'+m.extra+' km · '+c.weightKg+'/'+t.availableKg+' kg · taxminiy qo‘shimcha foyda '+money(m.net)+' · yo‘nalish '+m.parts.corridor+', yuk '+m.parts.load+', vaqt '+m.parts.timing+', ishonch '+m.parts.trust+', ishonchlilik '+m.parts.reliability+', iqtisod '+m.parts.economics,'/yuklar?cargo='+c.id))}
    }
    case 'offers':{
      const rows=all('SELECT o.id,o.amount,o.status,c.id cargoId,c.cargoType,u.name FROM offers o JOIN cargo c ON c.id=o.cargoId JOIN users u ON u.id=o.driverId WHERE (o.driverId=? OR c.ownerId=?) AND (? IS NULL OR c.id=?) ORDER BY o.amount,o.id LIMIT 10',id,id,args.id,args.id)
      return {answer:rows.length?'Sizga tegishli takliflar, arzonidan boshlab.':'Sizga tegishli mos taklif topilmadi.',cards:rows.map(o=>card('Taklif #'+o.id,o.cargoType+' · '+money(o.amount),o.name+' · '+(names[o.status]||o.status),'/buyurtmalar'))}
    }
    case 'shipments':{
      const rows=all('SELECT b.id,b.status,c.cargoType,c.origin,c.destination FROM bookings b JOIN cargo c ON c.id=b.cargoId WHERE (b.driverId=? OR b.ownerId=?) AND (? IS NULL OR b.id=?) ORDER BY b.id DESC LIMIT 8',id,id,args.id,args.id)
      return {answer:rows.length?'Buyurtmalaringizning joriy holati.':'Sizga tegishli mos buyurtma topilmadi.',cards:rows.map(b=>card('TR-'+b.id,b.cargoType+' · '+(names[b.status]||b.status),b.origin+' → '+b.destination,'/buyurtmalar/'+b.id))}
    }
    case 'finance':{
      const balance=one('SELECT coalesce(sum(amount),0) balance,count(*) count FROM ledger WHERE userId=?',id)
      return {answer:'Yakunlangan tashuvlarning simulyatsiya daftari bo‘yicha sof yozuvlar yig‘indisi '+money(balance.balance)+'. Operatsiyalar soni '+balance.count+'.',cards:[card('Moliya','Hisob daftari','Shaxsiy operatsiyalar','/hamyon')]}
    }
    case 'estimate':{
      const r=calculate(args),fmt=v=>money(Math.round(v))
      return {answer:'Kiritilgan farazlar bo‘yicha yoqilg‘i '+r.liters.toLocaleString('uz-UZ',{maximumFractionDigits:2})+' l ('+fmt(r.fuel)+'), boshqa xarajatlar '+fmt(args.expenses)+', komissiya '+fmt(r.fee)+'. Sof foyda '+fmt(r.profit)+'. Zararsizlik narxi '+(r.breakEven===null?'hisoblanmaydi':fmt(r.breakEven))+'.',cards:[card('Hisoblagich','ProfitMax','Xarajat farazlarini tahrirlash','/intelligence')]}
    }
    case 'draftCargo':{
      if(!['owner','business'].includes(user.role))fail(403,'Yuk qoralamasi yuk egasi yoki kompaniya uchun.')
      return {answer:args.cargoType+' · '+args.origin+' → '+args.destination+' · '+args.weightKg+' kg · '+args.volume+' m³ · '+money(args.offeredPriceUZS)+'. Tasdiqlasangiz, shaxsiy yuk qoralamasi yaratiladi.',cards:[]}
    }
    case 'draftOffer':
      return {answer:offerDraft(user,args)+' Tasdiqlasangiz, matn shaxsiy taklif qoralamangiz sifatida saqlanadi.',cards:[]}
    default:return {answer:'Yuk, qaytish safari, narx taklifi, SmartMatch, buyurtma yoki hisob daftari haqida so‘rang. Safar narxini hisoblash va qoralama tayyorlash uchun amal tanlang.',cards:[]}
  }
}
function threadFor(user,id){return must(one('SELECT * FROM assistant_threads WHERE id=? AND userId=?',id,user.id))}
function recentTurns(threadId,owner){
  const rows=all('SELECT t.id,t.question,t.tool,t.arguments,t.answer,t.createdAt,a.id actionId,a.state,a.resultId FROM assistant_turns t LEFT JOIN assistant_actions a ON a.turnId=t.id WHERE threadId=? ORDER BY t.id DESC LIMIT 40',threadId).reverse()
  return rows.map(row=>{
    // Regenerate record links under current access; the saved answer is the original private reply.
    const args=JSON.parse(row.arguments)
    let cards=[]
    if(!['draftCargo','draftOffer','help','matches'].includes(row.tool))cards=answer(owner,row.tool,args).cards
    if(row.tool==='matches')cards=[card('SmartMatch','Joriy mos yuklarni ko‘rish','','/haydovchilar')]
    if(row.state==='confirmed'&&row.tool==='draftCargo'&&one('SELECT id FROM cargo WHERE id=? AND ownerId=?',row.resultId,owner.id))cards=[card('Qoralama','Yuk qoralamasini ochish','','/yuklar?cargo='+row.resultId)]
    return {id:row.id,question:row.question,tool:row.tool,answer:row.answer,createdAt:row.createdAt,actionId:row.actionId,state:row.state,cards}
  })
}
export function copilot(app){
  commandSearch(app)
  languageService(app)
  app.get('/api/copilot/threads',(req,res)=>{
    const needle=fold(str(req.query.q??'',0,100))
    res.json(all('SELECT h.id,h.title,h.updatedAt FROM assistant_threads h WHERE h.userId=? AND (instr(truckora_search_text(h.title),?)>0 OR EXISTS(SELECT 1 FROM assistant_turns t WHERE t.threadId=h.id AND instr(truckora_search_text(t.question),?)>0)) ORDER BY h.updatedAt DESC,h.id DESC LIMIT 50',req.user.id,needle,needle))
  })
  app.get('/api/copilot/threads/:id',(req,res)=>{
    const h=threadFor(req.user,req.params.id);res.json({id:h.id,title:h.title,turns:recentTurns(h.id,req.user)})
  })
  app.post('/api/copilot/ask',(req,res)=>{
    const b=req.body
    exactKeys(b,['threadId','question','tool','args'])
    const question=str(b.question,1,500),tool=b.tool===undefined?classify(question):choice(b.tool,kinds)
    const args=validateArgs(tool,b.args??{},question)
    const result=transaction(()=>{
      const id=b.threadId===undefined?Number(run('INSERT INTO assistant_threads(userId,title) VALUES(?,?)',req.user.id,question.slice(0,80)).lastInsertRowid):threadFor(req.user,numId(b.threadId)).id
      const reply=answer(req.user,tool,args)
      const turnId=Number(run('INSERT INTO assistant_turns(threadId,question,tool,arguments,answer) VALUES(?,?,?,?,?)',id,question,tool,JSON.stringify(args),reply.answer).lastInsertRowid)
      let actionId=null
      if(tool==='draftCargo'||tool==='draftOffer')actionId=Number(run('INSERT INTO assistant_actions(turnId,kind,payload) VALUES(?,?,?)',turnId,tool,JSON.stringify(args)).lastInsertRowid)
      run('UPDATE assistant_threads SET updatedAt=CURRENT_TIMESTAMP WHERE id=?',id)
      log(req.user.id,'copilot.'+tool,turnId)
      return {threadId:id,turn:{id:turnId,question,tool,...reply,actionId,state:actionId?'pending':null}}
    })
    res.status(201).json(result)
  })
  app.post('/api/copilot/actions/:id',(req,res)=>{
    exactKeys(req.body,['decision'])
    const decision=choice(req.body.decision,['confirm','cancel'])
    const result=transaction(()=>{
      const user=req.user
      const action=must(one('SELECT a.* FROM assistant_actions a JOIN assistant_turns t ON t.id=a.turnId JOIN assistant_threads h ON h.id=t.threadId WHERE a.id=? AND h.userId=?',req.params.id,user.id))
      if(action.state!=='pending')return {state:action.state,resultId:action.resultId}
      let resultId=null,state='cancelled'
      if(decision==='confirm'){
        const args=validateArgs(action.kind,JSON.parse(action.payload),'')
        if(action.kind==='draftCargo'){
          if(!['owner','business'].includes(user.role))fail(403,'Yuk egasi hisobi kerak.')
          resultId=createCargoRecord(user.id,{...args,status:'draft'})
        }else{
          const body=offerDraft(user,args)
          resultId=Number(run('INSERT INTO assistant_offer_drafts(authorId,cargoId,tripId,amount,body) VALUES(?,?,?,?,?)',user.id,args.cargoId,args.tripId,args.amount,body).lastInsertRowid)
        }
        state='confirmed'
      }
      run('UPDATE assistant_actions SET state=?,resultId=?,decidedAt=CURRENT_TIMESTAMP WHERE id=?',state,resultId,action.id)
      log(user.id,'copilot.'+state,action.id)
      return {state,resultId}
    })
    res.json(result)
  })
  app.get('/api/copilot/offer-drafts',(req,res)=>res.json(all('SELECT id,cargoId,tripId,amount,body,createdAt FROM assistant_offer_drafts WHERE authorId=? ORDER BY id DESC LIMIT 30',req.user.id)))
}
