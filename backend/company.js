import {routeDistance} from '../frontend/src/features/analytics/routes.js'
import { createHash, randomBytes } from 'node:crypto'
import { all, one, run, transaction } from './db.js'
import { choice, city, fail, log, must, number, str, vehicle } from './common.js'
import { equipmentIssue, cargoIssue } from '../frontend/src/features/matching/equipment.js'
import { localDay } from '../frontend/src/data/places.js'

const actions = {
  owner: ['team','manage','dispatch','finance','analyze','clients','inventory'],
  manager: ['manage','dispatch','finance','analyze','clients','inventory'],
  dispatcher: ['dispatch','clients','inventory'],
  driver: ['drive'],
  accountant: ['finance','analyze'],
  analyst: ['analyze'],
}
const staffRoles = Object.keys(actions).filter(r => r !== 'owner')
const hash = value => createHash('sha256').update(value).digest('hex')
const newId = result => Number(result.lastInsertRowid)
const id = value => number(value,1,Number.MAX_SAFE_INTEGER,true)
const whole = (value,max=1e12) => number(value,0,max,true)
const optional = (v,max=400) => str(v??'',0,max)
const money = value => whole(value)
const slug = '/api/companies/:companyId'

function access(req, action){
  const row = must(one('SELECT c.id,c.name,c.ownerId,c.region,m.role FROM companies c JOIN company_members m ON m.companyId=c.id AND m.active=1 WHERE c.id=? AND m.userId=?',req.params.companyId,req.user.id))
  if(action && !actions[row.role].includes(action)) fail(403,'Kompaniyadagi rolingizga bu amal ruxsat etilmagan.')
  return row
}
function localDate(value){
  const text = str(value,10,10)
  if(!/^\d{4}-\d\d-\d\d$/.test(text)) fail(400,'Sanani tekshiring.')
  const ms=Date.parse(text+'T00:00:00Z')
  if(!Number.isFinite(ms)||new Date(ms).toISOString().slice(0,10)!==text) fail(400,'Sanani tekshiring.')
  return text
}
function period(body){
  const times=[body.startsAt,body.endsAt].map(value=>{
    const time=str(value,16,16)
    localDate(time.slice(0,10))
    if(!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d$/.test(time))fail(400,'Vaqtni tekshiring.')
    return time
  })
  if(times[0]>=times[1]||times[0].slice(0,10)<localDay()||Date.parse(times[1]+':00+05:00')<=Date.now())fail(400,'Boshlanish va tugash vaqtini tekshiring.')
  return times
}
function activeFleet(companyId,fleetId){
  return must(one('SELECT f.*,v.plate,v.capacityKg,v.volume,v.vehicle,v.lengthM,v.widthM,v.heightM FROM company_fleet f JOIN vehicles v ON v.id=f.vehicleId WHERE f.id=? AND f.companyId=? AND f.active=1',id(fleetId),companyId))
}
const conflictsSql = "SELECT a.id FROM company_assignments a JOIN company_fleet f ON f.id=a.fleetId WHERE a.status='scheduled' AND (f.vehicleId=? OR a.driverId=?) AND a.startsAt<? AND a.endsAt>? LIMIT 1"
const serviceSql = "SELECT s.id FROM company_maintenance s JOIN company_fleet f ON f.id=s.fleetId WHERE f.vehicleId=? AND s.status='scheduled' AND s.startsAt<? AND s.endsAt>? LIMIT 1"
function blocked(vehicleId,driverId,start,end){
  return !!one(conflictsSql,vehicleId,driverId,end,start)||!!one(serviceSql,vehicleId,end,start)
}
export function conflictsWithCompanyWork(trip){
  return blocked(trip.vehicleId,trip.driverId,trip.departureDate+'T'+trip.start,trip.departureDate+'T'+trip.end)
}
export function vehicleCompanyWork(vehicleId){
  return !!one("SELECT a.id FROM company_assignments a JOIN company_fleet f ON f.id=a.fleetId WHERE f.vehicleId=? AND a.status='scheduled' LIMIT 1",vehicleId)
}
function marketOverlap(vehicleId,driverId,start,end){
  return !!one("SELECT b.id FROM bookings b JOIN trips t ON t.id=b.tripId WHERE b.status NOT IN ('cancelled','completed') AND (t.vehicleId=? OR b.driverId=?) AND (t.departureDate||'T'||t.start)<? AND (t.departureDate||'T'||t.end)>? LIMIT 1",vehicleId,driverId,end,start)
}
function summary(companyId){
  return {
    members: one('SELECT count(*) n FROM company_members WHERE companyId=? AND active=1',companyId).n,
    vehicles: one('SELECT count(*) n FROM company_fleet WHERE companyId=? AND active=1',companyId).n,
    scheduled: one("SELECT count(*) n FROM company_assignments WHERE companyId=? AND status='scheduled'",companyId).n,
    finished: one("SELECT count(*) n FROM company_assignments WHERE companyId=? AND status='done'",companyId).n,
    earned: one("SELECT coalesce(sum(j.price),0) n FROM company_jobs j JOIN company_assignments a ON a.jobId=j.id WHERE j.companyId=? AND a.status='done'",companyId).n,
    spent: one("SELECT (SELECT coalesce(sum(expense),0) FROM company_fuel WHERE companyId=?)+(SELECT coalesce(sum(expense),0) FROM company_maintenance WHERE companyId=? AND status='done') n",companyId,companyId).n,
  }
}
function detail(c,userId){
  const can = actions[c.role],dispatch=can.includes('dispatch'),finance=can.includes('finance'),drive=c.role==='driver'
  const operations=dispatch || finance
  const result={company:c,permissions:can}
  if(can.includes('manage') || can.includes('team'))result.departments=all('SELECT id,name FROM company_departments WHERE companyId=? ORDER BY name',c.id)
  if(can.includes('clients') || finance){
    result.clientRecords=all(`SELECT r.*,c.name clientName FROM company_client_records r JOIN company_clients c ON c.id=r.clientId WHERE r.companyId=? AND ${finance&&can.includes('clients')?'1':finance?"r.kind='invoice'":"r.kind!='invoice'"} ORDER BY r.id DESC`,c.id)
  }
  if(can.includes('analyze')) result.summary=summary(c.id)
  if(dispatch || can.includes('team'))result.members=all('SELECT m.userId,m.role,m.department,u.name FROM company_members m JOIN users u ON u.id=m.userId WHERE m.companyId=? AND m.active=1 ORDER BY u.name',c.id)
  if(can.includes('team'))result.invitations=all("SELECT id,email,role,expires FROM company_invitations WHERE companyId=? AND status='pending' AND expires>? ORDER BY id DESC",c.id,Date.now())
  if(operations || drive){
    const fleetWhere=drive?' AND f.driverId=?':''
    result.fleet=all('SELECT f.id,f.vehicleId,f.driverId,f.mileage,f.insuranceUntil,f.registrationUntil,v.plate,v.vehicle,v.capacityKg,v.volume,u.name driverName FROM company_fleet f JOIN vehicles v ON v.id=f.vehicleId JOIN users u ON u.id=f.driverId WHERE f.companyId=? AND f.active=1'+fleetWhere+' ORDER BY v.plate',c.id,...(drive?[userId]:[]))
    const jobSelect=finance?',j.price':''
    const filter=drive?' AND a.driverId=?':''
    result.assignments=all('SELECT a.id,a.jobId,a.fleetId,a.driverId,a.startsAt,a.endsAt,a.status,j.title,j.origin,j.destination,j.weightKg,j.volume,j.stops,u.name driverName,v.plate'+jobSelect+' FROM company_assignments a JOIN company_jobs j ON j.id=a.jobId JOIN company_fleet f ON f.id=a.fleetId JOIN vehicles v ON v.id=f.vehicleId JOIN users u ON u.id=a.driverId WHERE a.companyId=?'+filter+' ORDER BY a.startsAt DESC,a.id DESC',c.id,...(drive?[userId]:[]))
    if(operations)result.jobs=all("SELECT j.id,j.title,j.origin,j.destination,j.weightKg,j.volume,j.vehicle,j.clientId,j.stops,COALESCE((SELECT a.status FROM company_assignments a WHERE a.jobId=j.id AND a.status!='cancelled'),'open') status"+jobSelect+' FROM company_jobs j WHERE j.companyId=? ORDER BY j.id DESC',c.id)
    result.maintenance=all('SELECT s.id,s.fleetId,s.title,s.startsAt,s.endsAt,s.dueKm,s.status,f.mileage,v.plate'+(finance?',s.expense':'')+' FROM company_maintenance s JOIN company_fleet f ON f.id=s.fleetId JOIN vehicles v ON v.id=f.vehicleId WHERE s.companyId=?'+fleetWhere+' ORDER BY s.startsAt DESC,s.id DESC',c.id,...(drive?[userId]:[]))
  }
  for (const row of [...result.jobs||[],...result.assignments||[]]) row.stops=JSON.parse(row.stops)
  if(drive)result.availableVehicles=all("SELECT v.id,v.plate,v.vehicle FROM vehicles v WHERE v.driverId=? AND NOT EXISTS(SELECT 1 FROM company_fleet f WHERE f.vehicleId=v.id AND f.active=1)",userId)
  if(finance)result.fuel=all('SELECT l.*,v.plate FROM company_fuel l JOIN company_fleet f ON f.id=l.fleetId JOIN vehicles v ON v.id=f.vehicleId WHERE l.companyId=? ORDER BY l.day DESC,l.id DESC',c.id)
  if(can.includes('clients') || finance) result.clients=all('SELECT c.*, (SELECT count(*) FROM company_jobs j WHERE j.clientId=c.id) jobs FROM company_clients c WHERE c.companyId=? ORDER BY c.name',c.id)
  if(can.includes('inventory')){
    result.warehouses=all('SELECT w.*,coalesce((SELECT round(sum(s.delta),3) FROM company_stock s WHERE s.warehouseId=w.id),0) used FROM company_warehouses w WHERE w.companyId=? ORDER BY w.name',c.id)
    result.stock=all('SELECT warehouseId,item,round(sum(delta),3) amount FROM company_stock WHERE companyId=? GROUP BY warehouseId,item HAVING round(sum(delta),3)>0 ORDER BY item',c.id)
    result.movements=all('SELECT id,warehouseId,item,delta,createdAt FROM company_stock WHERE companyId=? ORDER BY id DESC LIMIT 100',c.id)
  }
  return result
}
export function company(app){
  app.get('/api/companies',(req,res)=>res.json(all('SELECT c.id,c.name,c.region,m.role FROM company_members m JOIN companies c ON c.id=m.companyId WHERE m.userId=? AND m.active=1 ORDER BY c.name,c.id',req.user.id)))
  app.post('/api/companies',(req,res)=>{
    if(req.user.role!=='business')fail(403,'Kompaniya hisobi kerak.')
    const name=str(req.body.name,2,120),region=city(req.body.region)
    const companyId=transaction(()=>{
      const companyId=newId(run('INSERT INTO companies(ownerId,name,region) VALUES(?,?,?)',req.user.id,name,region))
      run("INSERT INTO company_members(companyId,userId,role) VALUES(?,?,'owner')",companyId,req.user.id)
      log(req.user.id,'company_create',companyId)
      return companyId
    })
    res.status(201).json({id:companyId})
  })
  app.post('/api/companies/join',(req,res)=>{
    const code=str(req.body.code,32,32)
    const companyId=transaction(()=>{
      const inv=must(one("SELECT * FROM company_invitations WHERE codeHash=? AND email=? AND status='pending' AND expires>?",hash(code),req.user.email,Date.now()))
      if(inv.role==='driver'&&req.user.role!=='driver')fail(409,'Haydovchi hisobi kerak.')
      if(one('SELECT 1 FROM company_members WHERE companyId=? AND userId=? AND active=1',inv.companyId,req.user.id))fail(409,'Siz allaqachon a’zosiz.')
      run("INSERT INTO company_members(companyId,userId,role) VALUES(?,?,?) ON CONFLICT(companyId,userId) DO UPDATE SET role=excluded.role,active=1,department='',joinedAt=CURRENT_TIMESTAMP",inv.companyId,req.user.id,inv.role)
      run("UPDATE company_invitations SET status='accepted' WHERE id=?",inv.id);log(req.user.id,'company_join',inv.companyId)
      return inv.companyId
    })
    res.json({id:companyId})
  })
  app.get(slug,(req,res)=>res.json(detail(access(req),req.user.id)))
  app.put(slug,(req,res)=>{
    const c=access(req,'manage')
    run('UPDATE companies SET name=?,region=? WHERE id=?',str(req.body.name,2,120),city(req.body.region),c.id)
    res.sendStatus(204)
  })
  app.post(slug+'/departments',(req,res)=>{
    const c=access(req,'manage'), name=str(req.body.name,2,80)
    if(one('SELECT id FROM company_departments WHERE companyId=? AND name=?',c.id,name)) fail(409,'Bu bo‘lim mavjud.')
    res.status(201).json({id:newId(run('INSERT INTO company_departments(companyId,name) VALUES(?,?)',c.id,name))})
  })
  app.delete(slug+'/departments/:id',(req,res)=>{
    const c=access(req,'manage'), dep=must(one('SELECT id,name FROM company_departments WHERE id=? AND companyId=?',req.params.id,c.id))
    if(one('SELECT 1 FROM company_members WHERE companyId=? AND active=1 AND department=?',c.id,dep.name))fail(409,'Avval xodimlarni boshqa bo‘limga o‘tkazing.')
    run('DELETE FROM company_departments WHERE id=?',dep.id)
    res.sendStatus(204)
  })
  app.post(slug+'/invitations',(req,res)=>{
    const c=access(req,'team'),email=str(req.body.email,4,100).toLowerCase(),assignedRole=choice(req.body.role,staffRoles)
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))fail(400,'Email noto‘g‘ri.')
    const code=randomBytes(16).toString('hex'),expires=Date.now()+7*86400000
    transaction(()=>{
      if(one('SELECT 1 FROM company_members m JOIN users u ON u.id=m.userId WHERE m.companyId=? AND m.active=1 AND u.email=?',c.id,email))fail(409,'Xodim allaqachon a’zo.')
      run("UPDATE company_invitations SET status='revoked' WHERE companyId=? AND email=? AND status='pending'",c.id,email)
      run('INSERT INTO company_invitations(companyId,email,role,codeHash,expires,invitedBy) VALUES(?,?,?,?,?,?)',c.id,email,assignedRole,hash(code),expires,req.user.id)
      log(req.user.id,'company_invite',c.id)
    });res.status(201).json({code,expires})
  })
  app.delete(slug+'/invitations/:id',(req,res)=>{
    const c=access(req,'team')
    if(!run("UPDATE company_invitations SET status='revoked' WHERE id=? AND companyId=? AND status='pending'",req.params.id,c.id).changes)fail(404,'Taklif topilmadi.')
    res.sendStatus(204)
  })
  function membership(req,remove){
    const c=access(req,'team')
    const m=must(one('SELECT m.*,u.role accountRole FROM company_members m JOIN users u ON u.id=m.userId WHERE m.companyId=? AND m.userId=? AND m.active=1',c.id,req.params.userId))
    if(m.userId===c.ownerId)fail(409,'Egani bu yerda o‘zgartirib bo‘lmaydi.')
    const newRole=remove?m.role:choice(req.body.role,staffRoles)
    if(newRole==='driver'&&m.accountRole!=='driver')fail(409,'Haydovchi hisobi kerak.')
    if(m.role==='driver'&&(remove||newRole!=='driver')){
      if(one("SELECT 1 FROM company_assignments a JOIN company_fleet f ON f.id=a.fleetId WHERE a.companyId=? AND a.status='scheduled' AND (a.driverId=? OR f.driverId=?)",c.id,m.userId,m.userId)
        ||one("SELECT 1 FROM company_maintenance s JOIN company_fleet f ON f.id=s.fleetId WHERE s.companyId=? AND s.status='scheduled' AND f.driverId=?",c.id,m.userId))fail(409,'Avval band qilingan ishlarni yoping.')
      run('UPDATE company_fleet SET active=0 WHERE companyId=? AND driverId=?',c.id,m.userId)
    }
    const department=remove?m.department:optional(req.body.department,80)
    if(!remove && department)must(one('SELECT id FROM company_departments WHERE companyId=? AND name=?',c.id,department))
    run('UPDATE company_members SET active=?,role=?,department=? WHERE companyId=? AND userId=?',remove?0:1,newRole,department,c.id,m.userId)
    log(req.user.id,remove?'company_remove_member':'company_member_role',m.userId)
  }
  app.put(slug+'/members/:userId',(req,res)=>{transaction(()=>membership(req,false));res.sendStatus(204)})
  app.delete(slug+'/members/:userId',(req,res)=>{transaction(()=>membership(req,true));res.sendStatus(204)})

  app.post(slug+'/fleet',(req,res)=>{
    const c=access(req,'drive'),v=must(one('SELECT * FROM vehicles WHERE id=? AND driverId=?',id(req.body.vehicleId),req.user.id))
    if(v.archived)fail(409,'Transport arxivda.')
    const issue=equipmentIssue(v)
    if(issue)fail(409,issue)
    if(one('SELECT id FROM company_fleet WHERE vehicleId=? AND active=1',v.id))fail(409,'Transport boshqa avtoparkka biriktirilgan.')
    const f=newId(run('INSERT INTO company_fleet(companyId,vehicleId,driverId,mileage) VALUES(?,?,?,?)',c.id,v.id,req.user.id,whole(req.body.mileage??0)))
    res.status(201).json({id:f})
  })
  app.delete(slug+'/fleet/:id',(req,res)=>{
    const c=access(req),f=activeFleet(c.id,Number(req.params.id))
    if(f.driverId!==req.user.id&&!actions[c.role].includes('manage'))fail(403,'Ruxsat yo‘q.')
    if(vehicleCompanyWork(f.vehicleId)||one("SELECT id FROM company_maintenance WHERE fleetId=? AND status='scheduled'",f.id))fail(409,'Avval ish va servis rejalarini yoping.')
    run('UPDATE company_fleet SET active=0 WHERE id=?',f.id);res.sendStatus(204)
  })
  app.put(slug+'/fleet/:id',(req,res)=>{
    const c=access(req,'manage'),f=activeFleet(c.id,Number(req.params.id)),mileage=whole(req.body.mileage)
    if(mileage<f.mileage)fail(409,'Odometr kamayishi mumkin emas.')
    run('UPDATE company_fleet SET mileage=?,insuranceUntil=?,registrationUntil=? WHERE id=?',mileage,req.body.insuranceUntil?localDate(req.body.insuranceUntil):null,req.body.registrationUntil?localDate(req.body.registrationUntil):null,f.id)
    res.sendStatus(204)
  })
  app.post(slug+'/fuel',(req,res)=>{
    const c=access(req,'finance'),f=activeFleet(c.id,req.body.fleetId),b=req.body
    const mileage=whole(b.mileage),date=localDate(b.day)
    if(mileage<f.mileage||date>localDay())fail(409,'Odometr yoki sana noto‘g‘ri.')
    transaction(()=>{
      run('INSERT INTO company_fuel(companyId,fleetId,day,liters,expense,mileage) VALUES(?,?,?,?,?,?)',c.id,f.id,date,number(b.liters,.01,10000),money(b.expense),mileage)
      run('UPDATE company_fleet SET mileage=? WHERE id=?',mileage,f.id)
    });res.sendStatus(201)
  })
  app.post(slug+'/clients',(req,res)=>{
    const c=access(req,'clients'),b=req.body
    res.status(201).json({id:newId(run('INSERT INTO company_clients(companyId,name,contact,note,followUp) VALUES(?,?,?,?,?)',c.id,str(b.name,2,120),optional(b.contact,150),optional(b.note,1000),b.followUp?localDate(b.followUp):null))})
  })
  app.put(slug+'/clients/:id',(req,res)=>{
    const c=access(req,'clients'),b=req.body
    must(one('SELECT id FROM company_clients WHERE companyId=? AND id=?',c.id,req.params.id))
    run('UPDATE company_clients SET name=?,contact=?,note=?,followUp=? WHERE companyId=? AND id=?',str(b.name,2,120),optional(b.contact,150),optional(b.note,1000),b.followUp?localDate(b.followUp):null,c.id,req.params.id);res.sendStatus(204)
  })
  app.post(slug+'/client-records',(req,res)=>{
    const b=req.body,kind=choice(b.kind,['note','contract','invoice'])
    const c=access(req,kind==='invoice'?'finance':'clients')
    const client=must(one('SELECT id FROM company_clients WHERE companyId=? AND id=?',c.id,id(b.clientId)))
    const amount=kind==='invoice'?number(b.amount,1,1e12,true):0
    const due=b.due?localDate(b.due):null
    res.status(201).json({id:newId(run('INSERT INTO company_client_records(companyId,clientId,kind,text,due,amount) VALUES(?,?,?,?,?,?)',c.id,client.id,kind,str(b.text,2,1000),due,amount))})
  })
  app.put(slug+'/client-records/:id/settle',(req,res)=>{
    const c=access(req,'finance')
    const row=must(one("SELECT id,settledAt FROM company_client_records WHERE companyId=? AND id=? AND kind='invoice'",c.id,req.params.id))
    if(row.settledAt)fail(409,'Hisob avval yopilgan.')
    run('UPDATE company_client_records SET settledAt=CURRENT_TIMESTAMP WHERE id=?',row.id)
    res.sendStatus(204)
  })
  app.post(slug+'/jobs',(req,res)=>{
    const c=access(req,'dispatch'),b=req.body,origin=city(b.origin),dest=city(b.destination)
    if(origin===dest)fail(400,'Ikki xil shahar tanlang.')
    const client=b.clientId?must(one('SELECT id FROM company_clients WHERE companyId=? AND id=?',c.id,id(b.clientId))).id:null
    const issue=cargoIssue({requiredVehicle:vehicle(b.vehicle),weightKg:b.weightKg,volume:b.volume})
    if(issue)fail(400,issue)
    const stops=b.stops??[]
    if(!Array.isArray(stops)||stops.length>8)fail(400,'Ko‘pi bilan sakkizta oraliq manzil kiriting.')
    const route=[origin,...stops.map(city),dest]
    if(route.some((v,i)=>i>0&&v===route[i-1]))fail(400,'Ketma-ket manzillar turlicha bo‘lishi kerak.')
    const jobId=newId(run('INSERT INTO company_jobs(companyId,clientId,title,origin,destination,weightKg,volume,vehicle,price,stops) VALUES(?,?,?,?,?,?,?,?,?,?)',c.id,client,str(b.title,2,120),origin,dest,b.weightKg,b.volume,b.vehicle,money(b.price),JSON.stringify(stops)))
    res.status(201).json({id:jobId})
  })
  app.post(slug+'/recommendations',(req,res)=>{
    const c=access(req,'dispatch'),[start,end]=period(req.body)
    const job=must(one('SELECT * FROM company_jobs WHERE companyId=? AND id=?',c.id,id(req.body.jobId)))
    if(one("SELECT 1 FROM company_assignments WHERE jobId=? AND status!='cancelled'",job.id))return res.json([])
    const candidates=all("SELECT f.id fleetId,f.driverId,u.name driverName,v.* FROM company_fleet f JOIN vehicles v ON v.id=f.vehicleId JOIN company_members m ON m.companyId=f.companyId AND m.userId=f.driverId AND m.active=1 AND m.role='driver' JOIN users u ON u.id=f.driverId WHERE f.companyId=? AND f.active=1 AND v.vehicle=? AND v.capacityKg>=? AND v.volume>=? ORDER BY v.capacityKg,v.volume,f.id",c.id,job.vehicle,job.weightKg,job.volume)
    const km=routeDistance([job.origin,...JSON.parse(job.stops),job.destination])
    const matches=candidates.filter(v=>!v.archived&&!equipmentIssue(v)&&!blocked(v.id,v.driverId,start,end)&&!marketOverlap(v.id,v.driverId,start,end)).map(v=>{
      const last=one('SELECT expense/liters price FROM company_fuel WHERE companyId=? AND fleetId=? AND expense>0 ORDER BY day DESC,id DESC LIMIT 1',c.id,v.fleetId)
      const fuelMargin=last?job.price-Math.round(km*v.expectedFuel*last.price/100):null
      return {fleetId:v.fleetId,driverId:v.driverId,driverName:v.driverName,plate:v.plate,spareKg:v.capacityKg-job.weightKg,km,fuelMargin}
    })
    res.json(matches.sort((a,b)=>(b.fuelMargin??-Infinity)-(a.fuelMargin??-Infinity)||a.spareKg-b.spareKg))

  })
  app.post(slug+'/assignments',(req,res)=>{
    const c=access(req,'dispatch'),b=req.body,[start,end]=period(b)
    const a=transaction(()=>{
      const f=activeFleet(c.id,b.fleetId),j=must(one('SELECT * FROM company_jobs WHERE companyId=? AND id=?',c.id,id(b.jobId)))
      const driver=must(one("SELECT userId FROM company_members WHERE companyId=? AND userId=? AND role='driver' AND active=1",c.id,id(b.driverId)))
      if(equipmentIssue(f)||j.weightKg>f.capacityKg||j.volume>f.volume||j.vehicle!==f.vehicle)fail(409,'Transport turi yoki sig‘imi yukga mos emas.')
      if(one("SELECT id FROM company_assignments WHERE jobId=? AND status!='cancelled'",j.id))fail(409,'Buyurtma allaqachon rejalashtirilgan.')
      if(blocked(f.vehicleId,driver.userId,start,end)||marketOverlap(f.vehicleId,driver.userId,start,end))fail(409,'Haydovchi yoki transport ushbu vaqtda band.')
      const a=newId(run('INSERT INTO company_assignments(companyId,jobId,fleetId,driverId,startsAt,endsAt,createdBy) VALUES(?,?,?,?,?,?,?)',c.id,j.id,f.id,driver.userId,start,end,req.user.id))
      log(req.user.id,'company_dispatch',a);return a
    })
    res.status(201).json({id:a})
  })
  app.put(slug+'/assignments/:id',(req,res)=>{
    const c=access(req),a=must(one('SELECT * FROM company_assignments WHERE id=? AND companyId=?',req.params.id,c.id))
    const status=choice(req.body.status,['done','cancelled'])
    if(!actions[c.role].includes('dispatch')&&!(c.role==='driver'&&a.driverId===req.user.id&&status==='done'))fail(403,'Ruxsat yo‘q.')
    if(!run("UPDATE company_assignments SET status=?,changedAt=CURRENT_TIMESTAMP WHERE id=? AND status='scheduled'",status,a.id).changes)fail(409,'Topshiriq yopilgan.')
    log(req.user.id,'company_assignment_'+status,a.id);res.sendStatus(204)
  })
  app.post(slug+'/maintenance',(req,res)=>{
    const c=access(req,'manage'),b=req.body,[start,end]=period(b),f=activeFleet(c.id,b.fleetId)
    const item=transaction(()=>{
      if(blocked(f.vehicleId,null,start,end)||marketOverlap(f.vehicleId,null,start,end))fail(409,'Transport ushbu vaqtda band.')
      return newId(run('INSERT INTO company_maintenance(companyId,fleetId,title,startsAt,endsAt,dueKm) VALUES(?,?,?,?,?,?)',c.id,f.id,str(b.title,2,120),start,end,whole(b.dueKm??0)))
    });res.status(201).json({id:item})
  })
  app.put(slug+'/maintenance/:id',(req,res)=>{
    const c=access(req,'manage'),s=must(one('SELECT id,status FROM company_maintenance WHERE companyId=? AND id=?',c.id,req.params.id))
    if(s.status!=='scheduled')fail(409,'Servis yozuvi yopilgan.')
    const state=choice(req.body.status,['done','cancelled'])
    run("UPDATE company_maintenance SET status=?,expense=?,changedAt=CURRENT_TIMESTAMP WHERE id=?",state,state==='done'?money(req.body.expense):0,s.id)
    res.sendStatus(204)
  })
  app.post(slug+'/warehouses',(req,res)=>{
    const c=access(req,'manage'),b=req.body
    res.status(201).json({id:newId(run('INSERT INTO company_warehouses(companyId,name,city,capacity) VALUES(?,?,?,?)',c.id,str(b.name,2,120),city(b.city),number(b.capacity,.001,1e8)))})
  })
  app.post(slug+'/warehouses/:id/stock',(req,res)=>{
    const c=access(req,'inventory'),b=req.body,item=str(b.item,1,120),delta=number(b.delta,-1e8,1e8)
    if(delta===0||Math.abs(Math.round(delta*1000)-delta*1000)>.000001)fail(400,'Miqdorni 0,001 m³ aniqlikda kiriting.')
    transaction(()=>{
      const w=must(one('SELECT * FROM company_warehouses WHERE companyId=? AND id=?',c.id,req.params.id))
      const stock=one('SELECT round(coalesce(sum(delta),0),3) total,round(coalesce(sum(CASE WHEN item=? THEN delta ELSE 0 END),0),3) item FROM company_stock WHERE warehouseId=?',item,w.id)
      if(stock.total+delta>w.capacity+.0000001||stock.item+delta<-.0000001)fail(409,'Ombor sig‘imi yoki qoldig‘i yetarli emas.')
      run('INSERT INTO company_stock(companyId,warehouseId,item,delta,recordedBy) VALUES(?,?,?,?,?)',c.id,w.id,item,delta,req.user.id)
    });res.sendStatus(201)
  })
}
