import {balances,debtRoutes} from './receivables.js'
import {businessReport} from './business-report.js'
import {all,one,run,transaction} from './db.js'
import {role,must,str,number,fail,choice,day,notify} from './common.js'
import {metrics} from '../frontend/src/features/analytics/business.js'
import {localDay} from '../frontend/src/data/places.js'
import {vehicleCompanyWork} from './company.js'
export function business(app){
 const base='/api/business'
 app.use(base,(req,res,next)=>{role(req,'driver','business');next()})
 debtRoutes(app)
 app.put(base+'/margin',(req,res)=>{const n=number(req.body.minMargin,0,100);run('INSERT INTO business_settings VALUES(?,?) ON CONFLICT(userId) DO UPDATE SET minMargin=excluded.minMargin',req.user.id,n);res.sendStatus(204)})
 const owned=(req,id)=>must(one('SELECT * FROM vehicles WHERE id=? AND driverId=?',Number(id),req.user.id))
 app.get(base,(req,res)=>res.json({
   minMargin:one('SELECT minMargin FROM business_settings WHERE userId=?',req.user.id)?.minMargin??10,
   debts:balances(req.user.id),payments:all('SELECT p.id,p.debtId,p.amount,p.paidOn FROM debt_payments p JOIN receivables d ON p.debtId=d.id WHERE d.userId=? ORDER BY p.id DESC',req.user.id),
   vehicles:all("SELECT v.*, (SELECT count(*) FROM bookings b JOIN trips t ON t.id=b.tripId WHERE t.vehicleId=v.id AND b.status='completed') completed FROM vehicles v WHERE driverId=?",req.user.id),
   quotes:all('SELECT * FROM business_quotes WHERE userId=? ORDER BY id DESC',req.user.id).map(q=>({...q,fields:JSON.parse(q.fields)})),
   services:all('SELECT s.*,v.plate,v.odometer FROM vehicle_service s JOIN vehicles v ON v.id=s.vehicleId WHERE v.driverId=? ORDER BY s.id DESC',req.user.id),
   fuel:all('SELECT p.*,e.occurredOn,e.amount FROM fuel_purchases p JOIN finance_expenses e ON e.id=p.expenseId WHERE e.userId=? ORDER BY p.vehicleId,p.mileage',req.user.id)
 }))
 app.post(base+'/quotes',(req,res)=>{
   const fields={}
   for(const [k,,max] of metrics)fields[k]=number(k==='hours'?(req.body[k]??0):req.body[k],0,max)
   if(!fields.loaded||!fields.revenue)fail(400,'Masofa va narxni kiriting.')
   for(const k of ['origin','destination','title','contact'])fields[k]=str(req.body[k]||'',k==='contact'?0:2,100)
   fields.source=['telegram','market'].includes(req.body.source)?req.body.source:'manual'
   res.status(201).json({id:Number(run('INSERT INTO business_quotes(userId,fields) VALUES(?,?)',req.user.id,JSON.stringify(fields)).lastInsertRowid)})
 })
 app.post(base+'/quotes/:id/complete',(req,res)=>{
   const q=must(one('SELECT * FROM business_quotes WHERE id=? AND userId=?',req.params.id,req.user.id)),v=owned(req,req.body.vehicleId)
   if(JSON.parse(q.fields).weight>v.capacityKg)fail(409,'Yuk transport sig‘imidan oshadi.')
   if(JSON.parse(q.fields).source==='market'||v.archived||q.completedOn)fail(409,'Bu tashuvni qayta yozib bo‘lmaydi.')
   run('UPDATE business_quotes SET vehicleId=?,completedOn=? WHERE id=?',v.id,localDay(),q.id);res.sendStatus(204)
 })
 app.put(base+'/vehicles/:id',(req,res)=>{
   const v=owned(req,req.params.id),b=req.body,km=number(b.odometer,v.odometer,1e8,true)
   if(typeof b.archived!=='boolean')fail(400,'Holatni tekshiring.')
   if(b.archived&&(one('SELECT 1 FROM company_fleet WHERE vehicleId=? AND active=1',v.id)||vehicleCompanyWork(v.id)||one("SELECT 1 FROM bookings b JOIN trips t ON b.tripId=t.id WHERE t.vehicleId=? AND b.status NOT IN('completed','cancelled')",v.id)))fail(409,'Transport faol tashuvda.')
   run('UPDATE vehicles SET model=?,odometer=?,expectedFuel=?,archived=? WHERE id=?',str(b.model||'',0,80),km,number(b.expectedFuel,1,200),Number(b.archived),v.id);res.sendStatus(204)
 })
 app.get(base+'/report',(req,res)=>res.json(businessReport(req.user.id,req.query.period)))
 app.post(base+'/service',(req,res)=>{
   const b=req.body,v=owned(req,b.vehicleId),kind=choice(b.kind,['Moy','Shina','Ko‘rik','Ta’mir'])
   if(v.archived)fail(409,'Transport arxivda.')
   const dueOn=day(b.dueOn),dueKm=number(b.dueKm,0,1e8,true)
   transaction(()=>{run('INSERT INTO vehicle_service(vehicleId,kind,dueOn,dueKm) VALUES(?,?,?,?)',v.id,kind,dueOn,dueKm)
    if(dueOn===localDay()||(dueKm&&dueKm<=v.odometer))notify(req.user.id,v.plate+' · '+kind+' muddati keldi.')
   });res.sendStatus(201)
 })
 app.post(base+'/service/:id/finish',(req,res)=>{
   const s=must(one('SELECT s.* FROM vehicle_service s JOIN vehicles v ON v.id=s.vehicleId WHERE s.id=? AND v.driverId=?',req.params.id,req.user.id)),amount=number(req.body.amount,0,1e10,true)
   if(s.completedOn)fail(409,'Xizmat bajarilgan.')
   transaction(()=>{const e=amount?Number(run("INSERT INTO finance_expenses(userId,category,amount,occurredOn,note,requestKey) VALUES(?,'maintenance',?,?,?,?)",req.user.id,amount,localDay(),s.kind,'service-'+s.id).lastInsertRowid):null
    run('UPDATE vehicle_service SET completedOn=?,expenseId=? WHERE id=?',localDay(),e,s.id)
   });res.sendStatus(204)
 })
 app.post(base+'/fuel',(req,res)=>{
   const b=req.body,v=owned(req,b.vehicleId),km=number(b.mileage,v.odometer,1e8,true),liters=number(b.liters,.01,3000),price=number(b.price,1,100000,true),amount=Math.round(liters*price)
   if(!amount||typeof b.fullTank!=='boolean'||v.archived)fail(400,'Yoqilg‘i ma’lumotlarini tekshiring.')
   if(one('SELECT id FROM fuel_purchases WHERE vehicleId=? AND mileage=?',v.id,km))fail(409,'Bu kilometr uchun yozuv mavjud.')
   transaction(()=>{
    const e=run("INSERT INTO finance_expenses(userId,category,amount,occurredOn,note,requestKey) VALUES(?,'fuel',?,?,?,?)",req.user.id,amount,localDay(),v.plate,'fuel-'+v.id+'-'+km)
    run('INSERT INTO fuel_purchases(vehicleId,expenseId,liters,price,mileage,fullTank) VALUES(?,?,?,?,?,?)',v.id,Number(e.lastInsertRowid),liters,price,km,Number(b.fullTank))
    run('UPDATE vehicles SET odometer=? WHERE id=?',km,v.id)
   });res.sendStatus(201)
 })
}
