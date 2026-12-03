import {resolve} from 'node:path'
import PDFDocument from 'pdfkit'
import {spreadsheet} from './spreadsheet.js'
import {all,one,run,root,transaction} from './db.js'
import {amount,choice,fail,log,must,notify,number,role,str} from './common.js'
import {localDay} from '../frontend/src/data/places.js'

const DAY=86400000
const plans={
  free:{title:'Free',price:0,roles:['driver','owner','business','admin'],features:[]},
  driver_pro:{title:'Driver Pro',price:100000,roles:['driver'],features:['finance.analytics','reports.extended']},
  business_pro:{title:'Business Pro',price:300000,roles:['business'],features:['finance.analytics','reports.extended']},
  enterprise:{title:'Enterprise',price:900000,roles:['business'],features:['finance.analytics','reports.extended','reports.revenue_export']},
}
const account=id=>'user:'+id
const rowsum=(sql,...args)=>one(sql,...args).total??0
function requestKey(v){if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{12,80}$/.test(v))fail(400,'So‘rov kaliti noto‘g‘ri.');return v}
const validId=v=>number(v,1,Number.MAX_SAFE_INTEGER,true)
function validDate(value){
  if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))fail(400,'Sana noto‘g‘ri.')
  const date=new Date(value+'T12:00:00Z')
  if(!Number.isFinite(+date)||date.toISOString().slice(0,10)!==value)fail(400,'Sana noto‘g‘ri.')
  return value
}
function period(query){
  const end=validDate(query.to||localDay()),start=validDate(query.from||localDay(-29))
  if(start>end||Date.parse(end)-Date.parse(start)>731*DAY)fail(400,'Ikki yilgacha bo‘lgan sana oralig‘ini tanlang.')
  return {start,end}
}
function membership(user){
  return one('SELECT id,plan,amount,startsAt,endsAt FROM finance_subscriptions WHERE userId=? AND startsAt<=? AND endsAt>? ORDER BY id DESC LIMIT 1',user.id,Date.now(),Date.now())||{plan:'free',amount:0,startsAt:null,endsAt:null}
}
export function requireEntitlement(req,feature){
  if(!['finance.analytics','reports.extended','reports.revenue_export'].includes(feature))throw Error('Unknown finance entitlement')
  if(req.user.role!=='admin'&&!plans[membership(req.user).plan].features.includes(feature))fail(403,'Hisobot uchun mos faol sinov obunasi kerak.')
}
function wallet(id){
  const balance=rowsum('SELECT SUM(amount) AS total FROM finance_journal WHERE account=?',account(id))
  const pending=rowsum("SELECT SUM(amount) AS total FROM finance_requests WHERE userId=? AND kind='withdraw' AND status='pending'",id)
  return {balance,pending,available:Math.max(0,balance-pending)}
}
function referral(id){
  const counters=one(`SELECT COUNT(*) AS accepted,COUNT(w.referredId) AS qualified,COALESCE(SUM(w.points),0) AS points
    FROM referrals r LEFT JOIN referral_rewards w ON w.referredId=r.userId WHERE r.referrerId=?`,id)
  const completed=one("SELECT COUNT(*) AS n FROM bookings WHERE status='completed' AND (ownerId=? OR driverId=?)",id,id).n
  return {...one('SELECT code FROM referral_codes WHERE userId=?',id),...counters,completed,level:completed>=20?'Gold':completed>=5?'Silver':'Bronze',
    attributed:!!one('SELECT userId FROM referrals WHERE userId=?',id),
    history:all('SELECT w.bookingId,w.points,w.createdAt FROM referral_rewards w JOIN referrals r ON r.userId=w.referredId WHERE r.referrerId=? ORDER BY w.createdAt DESC,w.referredId DESC LIMIT 100',id).map(({bookingId,...reward})=>reward)}
}
function ensureSame(previous,fields){
  if(Object.entries(fields).some(([k,v])=>v!==previous[k]))fail(409,'So‘rov kaliti boshqa amal uchun ishlatilgan.')
}
function createRequest(user,b){
  const kind=choice(b.kind,['withdraw','refund']), key=requestKey(b.requestKey),reason=str(b.reason,3,350)
  const bookingId=kind==='refund'?validId(b.bookingId):null
  const requested=kind==='withdraw'?amount(b.amount):null
  const existing=one('SELECT * FROM finance_requests WHERE userId=? AND requestKey=?',user.id,key)
  if(existing){ensureSame(existing,{kind,reason,bookingId,...(requested?{amount:requested}:{})});return existing}
  let value=requested
  if(kind==='withdraw'){
    if(user.role!=='driver')fail(403,'Mablag‘ni haydovchi so‘raydi.')
    if(wallet(user.id).available<value)fail(409,'Yechish uchun mablag‘ yetarli emas.')
  }else{
    const booking=must(one('SELECT id,status,amount FROM bookings WHERE id=? AND ownerId=?',bookingId,user.id))
    if(booking.status!=='completed')fail(409,'Avval tashuvni yakunlang.')
    if(one("SELECT id FROM finance_requests WHERE bookingId=? AND kind='refund' AND status!='rejected'",bookingId))fail(409,'Ushbu tashuv uchun qaytarish so‘rovi mavjud.')
    value=booking.amount
  }
  const id=Number(run('INSERT INTO finance_requests(userId,kind,amount,bookingId,requestKey,reason) VALUES(?,?,?,?,?,?)',user.id,kind,value,bookingId,key,reason).lastInsertRowid)
  log(user.id,'finance_request_'+kind,id)
  return one('SELECT * FROM finance_requests WHERE id=?',id)
}
function postTransfer(key,kind,from,to,value,bookingId=null,requestId=null,subscriberId=null){
  if(value===0)return
  run('INSERT INTO finance_transfers(operation,kind,fromAccount,toAccount,amount,bookingId,requestId,subscriberId) VALUES(?,?,?,?,?,?,?,?)',key,kind,from,to,value,bookingId,requestId,subscriberId)
}
function decide(req){
  const r=must(one('SELECT * FROM finance_requests WHERE id=?',req.params.id))
  const status=choice(req.body.status,['approved','rejected']),reviewNote=str(req.body.reviewNote,3,350)
  if(r.status!=='pending'){ensureSame(r,{status,reviewerId:req.user.id,reviewNote});return {id:r.id,status}}
  if(status==='approved'&&r.kind==='withdraw'){
    const w=wallet(r.userId)
    if(w.balance<w.pending)fail(409,'Zaxiraga olingan mablag‘ yetarli emas.')
    postTransfer('withdraw:'+r.id,r.kind,account(r.userId),'clearing:withdrawal',r.amount,null,r.id)
  }
  if(status==='approved'&&r.kind==='refund'){
    const b=must(one('SELECT * FROM bookings WHERE id=? AND ownerId=?',r.bookingId,r.userId))
    const entries=all('SELECT kind,userId,amount FROM ledger WHERE bookingId=?',b.id)
    const earnings=entries.find(x=>x.kind==='earnings'&&x.userId===b.driverId)?.amount
    const fee=entries.find(x=>x.kind==='commission'&&x.userId===null)?.amount
    const freight=entries.find(x=>x.kind==='freight'&&x.userId===b.ownerId)?.amount
    if(b.status!=='completed'||earnings<0||fee<0||earnings+fee!==r.amount||freight!==-r.amount)fail(409,'Tashuv daftari mos kelmadi.')
    if(wallet(b.driverId).available<earnings)fail(409,'Haydovchining erkin qoldig‘i qaytarish uchun yetarli emas.')
    postTransfer('refund-driver:'+r.id,r.kind,account(b.driverId),account(r.userId),earnings,b.id,r.id)
    postTransfer('refund-fee:'+r.id,r.kind,'platform:commission',account(r.userId),fee,b.id,r.id)
    notify(b.driverId,'Simulyatsiya · tashuv summasi qaytarildi #'+b.id)
  }
  run('UPDATE finance_requests SET status=?,reviewNote=?,reviewerId=?,reviewedAt=CURRENT_TIMESTAMP WHERE id=?',status,reviewNote,req.user.id,r.id)
  notify(r.userId,'Moliya so‘rovi #'+r.id+(status==='approved'?' tasdiqlandi.':' rad etildi.'))
  log(req.user.id,'finance_'+status,r.id);return {id:r.id,status}
}
function activate(user,b){
  const plan=choice(b.plan,Object.keys(plans).filter(k=>k!=='free')),key=requestKey(b.requestKey)
  if(b.confirm!==true)fail(400,'Simulyatsiya shartlarini tasdiqlang.')
  if(!plans[plan].roles.includes(user.role))fail(403,'Reja hisob turiga mos emas.')
  const old=one('SELECT * FROM finance_subscriptions WHERE userId=? AND requestKey=?',user.id,key)
  if(old){ensureSame(old,{plan});return old}
  if(membership(user).plan!=='free')fail(409,'Faol obuna mavjud. Muddat tugagach yangi reja tanlang.')
  const start=Date.now(),price=plans[plan].price
  const id=Number(run('INSERT INTO finance_subscriptions(userId,plan,amount,startsAt,endsAt,requestKey) VALUES(?,?,?,?,?,?)',user.id,plan,price,start,start+30*DAY,key).lastInsertRowid)
  postTransfer('subscription:'+id,'subscription','clearing:subscription','platform:subscription',price,null,null,user.id)
  log(user.id,'subscription_simulated',id);notify(user.id,plans[plan].title+' · 30 kunlik simulyatsiya boshlandi.')
  return one('SELECT * FROM finance_subscriptions WHERE id=?',id)
}
function attachReferral(user,code){
  const referrer=one('SELECT userId FROM referral_codes WHERE code=?',str(code,16,16).toUpperCase())
  if(!referrer||referrer.userId>=user.id)fail(400,'Avvalroq ro‘yxatdan o‘tgan boshqa hisobning kodini kiriting.')
  const old=one('SELECT referrerId FROM referrals WHERE userId=?',user.id)
  if(old){if(old.referrerId!==referrer.userId)fail(409,'Taklif kodi avval biriktirilgan.');return}
  if(one('SELECT id FROM bookings WHERE ownerId=? OR driverId=?',user.id,user.id))fail(409,'Kodni birinchi bronlashdan oldin kiriting.')
  run('INSERT INTO referrals(userId,referrerId) VALUES(?,?)',user.id,referrer.userId)
  log(user.id,'referral_joined',user.id)
}
function expense(user,b){
  const category=choice(b.category,['fuel','maintenance','road','office','other']),value=amount(b.amount),occurredOn=validDate(b.occurredOn)
  if(occurredOn>localDay())fail(400,'Xarajat sanasi kelajakda bo‘lishi mumkin emas.')
  const note=str(b.note,2,220),key=requestKey(b.requestKey)
  const prior=one('SELECT * FROM finance_expenses WHERE userId=? AND requestKey=?',user.id,key)
  if(prior){ensureSame(prior,{category,amount:value,occurredOn,note});return prior.id}
  return Number(run('INSERT INTO finance_expenses(userId,category,amount,occurredOn,note,requestKey) VALUES(?,?,?,?,?,?)',user.id,category,value,occurredOn,note,key).lastInsertRowid)
}

function entries(user,start,end,platform=false){
  const match=platform?"account IN ('platform:commission','platform:subscription')":"account=?"
  return all(`SELECT entryId,account,amount,kind,bookingId,requestId,createdAt FROM finance_journal WHERE ${match}
    AND date(createdAt,'+5 hours') BETWEEN ? AND ? ORDER BY createdAt,entryId`,...(platform?[]:[account(user.id)]),start,end)
}
function analytics(user,start,end,platform){
  if(platform&&user.role!=='admin')fail(403,'Faqat administrator.')
  const scope=platform?'1=1':'(b.ownerId=? OR b.driverId=?)',params=platform?[]:[user.id,user.id]
  const movement=entries(user,start,end,platform)
  const grouped=new Map()
  for(const r of movement){
    const day=new Date(Date.parse(r.createdAt.replace(' ','T')+'Z')+5*3600000).toISOString().slice(0,10)
    const pair=grouped.get(day)||{day,income:0,expenses:0,refunds:0}
    if(r.kind==='refund')pair.refunds+=r.amount
    if(r.kind!=='withdraw'){if(r.amount>0)pair.income+=r.amount;else pair.expenses-=r.amount}
    grouped.set(day,pair)
  }
  const cost=platform?[]:all('SELECT occurredOn, SUM(amount) total FROM finance_expenses WHERE userId=? AND occurredOn BETWEEN ? AND ? GROUP BY occurredOn',user.id,start,end)
  for(const c of cost){const p=grouped.get(c.occurredOn)||{day:c.occurredOn,income:0,expenses:0,refunds:0};p.expenses+=c.total;grouped.set(c.occurredOn,p)}
  if(!platform)for(const row of all("SELECT completedOn AS day,SUM(json_extract(fields,'$.revenue')) income FROM business_quotes WHERE userId=? AND completedOn BETWEEN ? AND ? GROUP BY completedOn",user.id,start,end)){
    const day=grouped.get(row.day)||{day:row.day,income:0,expenses:0,refunds:0};day.income+=row.income;grouped.set(row.day,day)
  }
  const days=[...grouped.values()].sort((a,b)=>a.day.localeCompare(b.day))
  const volume=one(`SELECT COUNT(*) completed, COALESCE(SUM(b.amount),0) gross FROM bookings b JOIN ledger l ON l.bookingId=b.id AND l.kind='freight'
    WHERE ${scope} AND date(l.createdAt,'+5 hours') BETWEEN ? AND ?`,...params,start,end)
  const cancelled=one(`SELECT COUNT(DISTINCT b.id) n FROM bookings b JOIN events e ON b.id=e.bookingId AND e.status='cancelled'
    WHERE ${scope} AND date(e.createdAt,'+5 hours') BETWEEN ? AND ?`,...params,start,end).n
  const fees=rowsum(`SELECT SUM(l.amount) total FROM ledger l JOIN bookings b ON b.id=l.bookingId WHERE l.kind='commission'
    AND ${scope} AND date(l.createdAt,'+5 hours') BETWEEN ? AND ?`,...params,start,end)
  return {start,end,scope:platform?'platform':'personal',...volume,cancelled,fees,operatingCost:cost.reduce((a,x)=>a+x.total,0),
    net:days.reduce((a,d)=>a+d.income-d.expenses,0),days}
}

const reportWords={
 uz:{statement:'Moliyaviy ko‘chirma',invoice:'Tashuv hisobnomasi',receipt:'Yetkazish dalolatnomasi',summary:'Tashuv xulosasi',report:'Moliyaviy tahlil',simulated:'Simulyatsiya · UZS',date:'Sana',kind:'Amal',amount:'Summa',reference:'Tashuv',freight:'Tashuv xarajati',earnings:'Haydovchi daromadi',commission:'Komissiya',refund:'Qaytarish',withdraw:'Yechish',subscription:'Obuna',owner:'Yuk egasi',driver:'Haydovchi',cargo:'Yuk',route:'Yo‘nalish',status:'Holat',total:'Jami',completed:'Yakunlandi',delivered:'Yetkazildi',booked:'Bronlandi',cancelled:'Bekor qilindi',transit:'Yo‘lda',disputed:'Nizoli',pickup:'Yuk olindi'},
 ru:{statement:'Финансовая выписка',invoice:'Счёт за перевозку',receipt:'Акт доставки',summary:'Сводка перевозки',report:'Финансовый анализ',simulated:'Симуляция · UZS',date:'Дата',kind:'Операция',amount:'Сумма',reference:'Перевозка',freight:'Расход на перевозку',earnings:'Доход водителя',commission:'Комиссия',refund:'Возврат',withdraw:'Вывод',subscription:'Подписка',owner:'Владелец груза',driver:'Водитель',cargo:'Груз',route:'Маршрут',status:'Статус',total:'Итого',completed:'Завершено',delivered:'Доставлено',booked:'Забронировано',cancelled:'Отменено',transit:'В пути',disputed:'Спор',pickup:'Груз принят'},
 en:{statement:'Financial statement',invoice:'Freight invoice',receipt:'Delivery receipt',summary:'Shipment summary',report:'Financial analysis',simulated:'Simulation · UZS',date:'Date',kind:'Entry',amount:'Amount',reference:'Shipment',freight:'Freight cost',earnings:'Driver earnings',commission:'Commission',refund:'Refund',withdraw:'Withdrawal',subscription:'Subscription',owner:'Cargo owner',driver:'Driver',cargo:'Cargo',route:'Route',status:'Status',total:'Total',completed:'Completed',delivered:'Delivered',booked:'Booked',cancelled:'Cancelled',transit:'In transit',disputed:'In dispute',pickup:'Picked up'}
}
function csvValue(v){
  if(typeof v==='number')return String(v)
  let s=String(v??'')
  if(/^[\s]*[=+@-]/.test(s))s="'"+s
  return '"'+s.replaceAll('"','""')+'"'
}
function sendReport(res,type,stem,title,subtitle,headers,rows){
  res.setHeader('Content-Disposition','attachment; filename="'+stem+'.'+type+'"')
  if(type==='xlsx'){
    res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').send(spreadsheet([[title],[subtitle],headers,...rows]));return
  }
  if(type==='csv'){res.type('text/csv; charset=utf-8').send('\uFEFF'+[headers,...rows].map(r=>r.map(csvValue).join(',')).join('\r\n')+'\r\n');return}
  const pdf=new PDFDocument({margin:45,size:'A4',font:resolve(root,'backend/assets/DejaVuSans.ttf'),info:{Title:title}})
  res.type('application/pdf');pdf.pipe(res)
  pdf.fontSize(12).fillColor('#1c6741').text('TRUCKORA').moveDown(.5)
  pdf.fontSize(21).fillColor('#13291c').text(title).moveDown(.4)
  pdf.fontSize(10).text(subtitle).moveDown().text(headers.join('    /    ')).moveDown(.5)
  for(const r of rows)pdf.text(r.map(v=>v??'—').join('    ·    ')).moveDown(.32)
  pdf.end()
}
export function finance(app){
  app.get('/api/finance',(req,res)=>{
    const u=req.user
    res.json({wallet:wallet(u.id),membership:membership(u),plans:Object.entries(plans).filter(([,p])=>p.roles.includes(u.role)).map(([id,p])=>({id,...p})),
      transactions:all('SELECT entryId,amount,kind,bookingId,createdAt FROM finance_journal WHERE account=? ORDER BY createdAt DESC,entryId DESC LIMIT 100',account(u.id)),
      history:all('SELECT id,plan,startsAt,endsAt,amount FROM finance_subscriptions WHERE userId=? ORDER BY id DESC LIMIT 100',u.id),
      requests:all('SELECT id,kind,amount,bookingId,reason,status,reviewNote,createdAt FROM finance_requests WHERE userId=? ORDER BY id DESC LIMIT 100',u.id),
      refunds:all("SELECT id,cargoId,amount FROM bookings WHERE ownerId=? AND status='completed' AND NOT EXISTS(SELECT 1 FROM finance_requests r WHERE r.bookingId=bookings.id AND r.kind='refund' AND r.status!='rejected') ORDER BY id DESC",u.id),
      referrals:referral(u.id),expenses:all('SELECT id,category,note,amount,occurredOn FROM finance_expenses WHERE userId=? ORDER BY occurredOn DESC,id DESC LIMIT 50',u.id),
      bookings:all('SELECT b.id,b.status,c.cargoType FROM bookings b JOIN cargo c ON c.id=b.cargoId WHERE b.ownerId=? OR b.driverId=? ORDER BY b.id DESC',u.id,u.id)})
  })
  app.post('/api/finance/requests',(req,res)=>res.status(201).json(transaction(()=>createRequest(req.user,req.body))))
  app.put('/api/finance/admin/requests/:id',(req,res)=>{role(req,'admin');res.json(transaction(()=>decide(req)))})
  app.post('/api/finance/subscriptions',(req,res)=>res.status(201).json(transaction(()=>activate(req.user,req.body))))
  app.post('/api/finance/referrals',(req,res)=>{transaction(()=>attachReferral(req.user,req.body.code));res.sendStatus(204)})
  app.post('/api/finance/expenses',(req,res)=>res.status(201).json({id:transaction(()=>expense(req.user,req.body))}))
  app.get('/api/finance/analytics',(req,res)=>{
    requireEntitlement(req,'finance.analytics')
    const {start,end}=period(req.query),platform=req.query.scope==='platform'
    res.json(analytics(req.user,start,end,platform))
  })
  app.get('/api/finance/admin',(req,res)=>{
    role(req,'admin')
    const review=all(`SELECT r.id,r.kind,r.amount,r.reason,r.bookingId,r.createdAt,u.name FROM finance_requests r JOIN users u ON u.id=r.userId
      WHERE r.status='pending' ORDER BY r.id`)
    const recon=one(`SELECT COUNT(*) AS unbalancedBookings FROM bookings b WHERE b.status='completed' AND
      ((SELECT count(*) FROM ledger l WHERE l.bookingId=b.id)<>3 OR (SELECT SUM(amount) FROM ledger l WHERE l.bookingId=b.id)<>0)`)
    res.json({review,reconcile:{...recon,net:rowsum('SELECT SUM(amount) total FROM finance_journal'),
      commissions:rowsum("SELECT SUM(amount) total FROM finance_journal WHERE account='platform:commission'"),
      subscriptions:rowsum("SELECT SUM(amount) total FROM finance_journal WHERE account='platform:subscription'")}})
  })
  app.get('/api/finance/exports/:format',(req,res)=>{
    const format=choice(req.params.format,['pdf','csv','xlsx']),lang=choice(req.query.lang||'uz',['uz','ru','en']),w=reportWords[lang],kind=choice(req.query.kind||'statement',['statement','invoice','summary','receipt','report','earnings','commission'])
    if(['invoice','summary','receipt'].includes(kind)){
      const b=must(one('SELECT b.*,c.cargoType,c.origin,c.destination FROM bookings b JOIN cargo c ON c.id=b.cargoId WHERE b.id=? AND (b.driverId=? OR b.ownerId=?)',String(req.query.booking||''),req.user.id,req.user.id))
      if(kind==='receipt'&&!['completed','delivered'].includes(b.status))fail(409,'Yetkazish hali tasdiqlanmagan.')
      const rows=[[w.reference,'TR-'+b.id],[w.owner,b.ownerName],[w.driver,b.driverName],[w.cargo,b.cargoType],[w.route,b.origin+' → '+b.destination],[w.status,w[b.status]||b.status],[w.amount,b.amount]]
      if(kind==='receipt'){const e=must(one("SELECT createdAt FROM events WHERE bookingId=? AND status='delivered' ORDER BY id LIMIT 1",b.id));rows.push([w.date,e.createdAt+' UTC'])}
      sendReport(res,format,'TR-'+b.id+'-'+kind,w[kind],w.simulated,[w.kind,w.reference],rows);return
    }
    const {start,end}=period(req.query)
    if(kind==='report'){
      requireEntitlement(req,'reports.extended')
      const a=analytics(req.user,start,end,req.query.scope==='platform')
      const cols={uz:['Sana','Kirim','Xarajat','Qaytarish (sof)'],en:['Date','Income','Expenses','Net refunds'],ru:['Дата','Поступления','Расходы','Возврат (нетто)']}
      sendReport(res,format,'TR-analysis',w.report,w.simulated+' · '+start+' / '+end,cols[lang],a.days.map(d=>[d.day,d.income,d.expenses,d.refunds]));return
    }
    if(kind==='commission')role(req,'admin')
    if(kind==='earnings')role(req,'driver')
    const list=entries(req.user,start,end,kind==='commission').filter(r=>kind==='statement'||kind==='commission'&&r.account==='platform:commission'||kind==='earnings'&&['earnings','refund'].includes(r.kind))
    const output=list.map(l=>[l.createdAt+' UTC',w[l.kind],l.bookingId?'TR-'+l.bookingId:'—',l.amount])
    output.push(['',w.total,'',list.reduce((s,l)=>s+l.amount,0)])
    sendReport(res,format,'TR-'+kind,w[kind],req.user.name+' · '+w.simulated+' · '+start+' / '+end,[w.date,w.kind,w.reference,w.amount],output)
  })
}
