import { all, one, run, transaction } from './db.js'
import { amount, choice, city, clock, day, fail, log, must, notify, number, role, str, vehicle } from './common.js'
import { localDay } from '../frontend/src/data/places.js'
import { evaluate, matchReason } from '../frontend/src/features/matching/engine.js'
import { equipmentIssue, cargoIssue, tripEquipmentIssue, auctionClosed, expiredOffer } from '../frontend/src/features/matching/equipment.js'
import { conflictsWithCompanyWork, vehicleCompanyWork } from './company.js'

export const tripQuery = `SELECT t.*,v.driverId,v.archived,v.plate,v.vehicle,v.capacityKg,v.volume,v.lengthM,v.widthM,v.heightM,u.name,
 (SELECT updatedAt FROM vehicle_listing_photos WHERE vehicleId=v.id) listingPhoto,
 (SELECT count(*) FROM reviews r JOIN bookings b ON b.id=r.bookingId WHERE r.subjectId=v.driverId AND b.status='completed') reviewCount,
 (SELECT avg(stars) FROM reviews WHERE subjectId=v.driverId) rating,
 (SELECT count(*) FROM bookings WHERE driverId=v.driverId AND status='completed') finished,
 (SELECT count(*) FROM bookings WHERE driverId=v.driverId AND status='cancelled') cancelled
 FROM trips t JOIN vehicles v ON v.id=t.vehicleId JOIN users u ON u.id=v.driverId`
const newId = result => Number(result.lastInsertRowid)
const openAt = c => c.status==='open' && c.pickupDate>=localDay() && !auctionClosed(c)
const tripEnd = t => Date.parse(t.departureDate+'T'+t.end+':00+05:00')
const report = reason => { if(reason) fail(400,reason) }
const optionalDim = value => value==null||value==='' ? null : number(value,.001,30)
const ping = (userId,message) => notify(userId,message,'market')
const record = (o,actor,action) => run('INSERT INTO offer_history(offerId,actorId,action,amount,revision) VALUES(?,?,?,?,?)',o.id,actor,action,o.amount,o.revision)
const offerQuery = 'SELECT o.*,c.ownerId,c.pickupDate,c.closesAt,c.negotiable,c.offeredPriceUZS FROM offers o JOIN cargo c ON c.id=o.cargoId'
const ownedOffer = (id,userId) => must(one(offerQuery+' WHERE o.id=? AND (o.driverId=? OR c.ownerId=?)',id,userId,userId))
export function available(t){
  if(t.archived||tripEquipmentIssue(t)||tripEnd(t)<=Date.now())return false
  return !conflictsWithCompanyWork(t) && !one("SELECT id FROM bookings WHERE driverId=? AND status NOT IN ('cancelled','completed') AND tripId IN (SELECT id FROM trips WHERE departureDate=?)",t.driverId,t.departureDate)
}
export function match(t,c){
  if(!openAt(c)||tripEnd(t)<=Date.now())return null
  return evaluate(t,[c])
}
function deadline(value,latest){
  if(value==null||value==='')return null
  if(typeof value!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d{3})?)?(?:Z|[+-]\d\d:\d\d)$/.test(value))fail(400,'Muddat vaqt mintaqasini o‘z ichiga olishi kerak.')
  const ms=Date.parse(value)
  if(!Number.isFinite(ms)||ms<=Date.now()||ms>latest)fail(400,'Yopilish vaqti kelajakda va yuk olish muddatidan oldin bo‘lishi kerak.')
  return new Date(ms).toISOString()
}
function cargoFields(b){
  const c={cargoType:str(b.cargoType,2,100),category:str(b.category,1,60),description:str(b.description??'',0,1000),weightKg:b.weightKg,volume:b.volume,
    origin:city(b.origin),destination:city(b.destination),pickupDate:day(b.pickupDate),deliveryDeadline:day(b.deliveryDeadline),
    requiredVehicle:vehicle(b.requiredVehicle),offeredPriceUZS:amount(b.offeredPriceUZS),status:choice(b.status||'open',['open','draft']),
    pieceLength:optionalDim(b.pieceLength),pieceWidth:optionalDim(b.pieceWidth),pieceHeight:optionalDim(b.pieceHeight),
    palletCount:number(b.palletCount??0,0,2000,true),packaging:str(b.packaging??'',0,100),unloadNotes:str(b.unloadNotes??'',0,500),
    negotiable:b.negotiable===false||b.negotiable===0?0:1}
  if(c.origin===c.destination||c.deliveryDeadline<c.pickupDate) fail(400,'Yo‘nalish va muddatni tekshiring.')
  report(cargoIssue(c))
  c.closesAt=deadline(b.closesAt,Date.parse(c.pickupDate+'T23:59:59.999+05:00'))
  return c
}
function sendAlerts(c,id,owner){
  if(!openAt(c))return
  const haystack=[c.cargoType,c.category,c.origin,c.destination].join(' ').toLowerCase()
  for(const search of all('SELECT * FROM market_searches WHERE alerts=1 AND userId<>? AND (origin=? OR origin=?)',owner,c.origin,'')){
    if(!haystack.includes(search.query.toLowerCase()))continue
    if(run('INSERT OR IGNORE INTO market_alerts(searchId,cargoId) VALUES(?,?)',search.id,id).changes)ping(search.userId,search.title+' · '+c.cargoType+' #'+id)
  }
}
// Called within the caller's transaction, including confirmed Copilot drafts.
export function createCargoRecord(ownerId,b){
  const fields=cargoFields(b),keys=Object.keys(fields)
  const id=newId(run('INSERT INTO cargo(ownerId,'+keys.join(',')+') VALUES(?,'+keys.map(()=>'?').join(',')+')',ownerId,...Object.values(fields)))
  sendAlerts(fields,id,ownerId)
  return id
}
function vehicleFields(b){
  const plate=str(b.plate,3,18).toUpperCase().replace(/\s+/g,'')
  if(!/^[A-Z0-9-]{3,18}$/.test(plate)||!/[A-Z]/.test(plate)||!/[0-9]/.test(plate))fail(400,'Davlat raqamini tekshiring.')
  const v={plate,vehicle:vehicle(b.vehicle),capacityKg:b.capacityKg,volume:b.volume,lengthM:optionalDim(b.lengthM),widthM:optionalDim(b.widthM),heightM:optionalDim(b.heightM)}
  report(equipmentIssue(v))
  return v
}
function tripFields(b,v){
  if(v.archived)fail(409,"Transport arxivda.")
  const t={vehicleId:v.id,currentCity:city(b.currentCity),returnCity:city(b.returnCity),departureDate:day(b.departureDate),start:clock(b.start),end:clock(b.end),
    availableKg:b.availableKg,availableVolume:b.availableVolume}
  if(t.currentCity===t.returnCity||t.start>=t.end||tripEnd(t)<=Date.now())fail(400,'Safar yo‘nalishi yoki vaqti noto‘g‘ri.')
  report(tripEquipmentIssue({...v,...t}))
  return t
}
function closeOffer(o,status,actor,action){
  run('UPDATE offers SET status=?,revision=revision+1 WHERE id=?',status,o.id)
  record({...o,revision:o.revision+1},actor,action)
}
export function expireOffers(){
  const now=new Date().toISOString()
  const stale=all(offerQuery+` JOIN trips t ON t.id=o.tripId WHERE o.status='pending'
    AND ((o.expiresAt IS NOT NULL AND o.expiresAt<=?) OR (c.closesAt IS NOT NULL AND c.closesAt<=?)
    OR c.pickupDate<? OR unixepoch(t.departureDate||'T'||t.end||':00+05:00')<=unixepoch())`,now,now,localDay())
  if(stale.length)transaction(()=>{
    for(const o of stale){
      if(!run("UPDATE offers SET status='withdrawn',expiredAt=?,revision=revision+1 WHERE id=? AND status='pending'",now,o.id).changes)continue
      record({...o,revision:o.revision+1},null,'expired')
      ping(o.driverId,'Taklif muddati tugadi #'+o.id);ping(o.ownerId,'Taklif muddati tugadi #'+o.id)
    }
  })
}
function checkRevision(o,b){
  if(b.expectedRevision!=null && b.expectedRevision!==o.revision)fail(409,'Taklif yangilangan. Yangi shartlarni ko‘rib chiqing.')
}
function book(req,id){
  const o=ownedOffer(id,req.user.id),c=must(one('SELECT * FROM cargo WHERE id=?',o.cargoId)),t=must(one(tripQuery+' WHERE t.id=?',o.tripId))
  checkRevision(o,req.body)
  if(req.user.id===o.lastProposerId)fail(409,'Taklifni boshqa tomon tasdiqlashi kerak.')
  if(amount(req.body.expectedAmount)!==o.amount)fail(409,'Taklif narxi yangilandi. Yangi narxni tekshiring.')
  if(o.status!=='pending'||expiredOffer(o,c)||!match(t,c)||!available(t))fail(409,'Taklif eskirgan yoki transport band.')
  closeOffer(o,'accepted',req.user.id,'accepted')
  const conflicts=all(offerQuery+" JOIN trips t ON t.id=o.tripId WHERE o.status='pending' AND (o.cargoId=? OR (o.driverId=? AND t.departureDate=?))",c.id,o.driverId,t.departureDate)
  for(const x of conflicts){closeOffer(x,'rejected',null,'closed');ping(x.driverId,'Taklif yopildi #'+x.id);ping(x.ownerId,'Taklif yopildi #'+x.id)}
  run("UPDATE cargo SET status='reserved' WHERE id=?",c.id)
  const ownerName=one('SELECT name FROM users WHERE id=?',c.ownerId).name
  const bid=newId(run("INSERT INTO bookings(offerId,cargoId,driverId,ownerId,tripId,status,amount,ownerName,driverName) VALUES(?,?,?,?,?,'booked',?,?,?)",o.id,c.id,o.driverId,c.ownerId,t.id,o.amount,ownerName,t.name))
  for(const [actor,status,date] of [[c.ownerId,'published',c.createdAt],[o.driverId,'offered',o.createdAt],[req.user.id,'accepted',null],[req.user.id,'booked',null]]){
    run('INSERT INTO events(bookingId,actorId,status,createdAt) VALUES(?,?,?,coalesce(?,CURRENT_TIMESTAMP))',bid,actor,status,date)
  }
  ping(req.user.id===o.driverId?c.ownerId:o.driverId,'Taklif qabul qilindi. Buyurtma #'+bid)
  log(req.user.id,'booking',bid)
  return {id:bid}
}
export function market(app){
  app.post('/api/cargo',(req,res)=>{
    role(req,'owner','business')
    res.status(201).json({id:transaction(()=>createCargoRecord(req.user.id,req.body))})
  })
  app.put('/api/cargo/:id',(req,res)=>{
    expireOffers()
    const c=must(one('SELECT * FROM cargo WHERE id=? AND ownerId=?',req.params.id,req.user.id))
    if(!['open','draft'].includes(c.status)||one("SELECT id FROM offers WHERE cargoId=? AND status='pending'",c.id))fail(409,'Faol taklif yoki buyurtma mavjud.')
    const fields=cargoFields(req.body)
    transaction(()=>{
      run('UPDATE cargo SET '+Object.keys(fields).map(k=>k+'=?').join(',')+' WHERE id=?',...Object.values(fields),c.id)
      sendAlerts(fields,c.id,c.ownerId)
    })
    res.json({id:c.id})
  })
  app.delete('/api/cargo/:id',(req,res)=>{
    const c=must(one('SELECT id FROM cargo WHERE id=? AND ownerId=?',req.params.id,req.user.id))
    if(one('SELECT id FROM offers WHERE cargoId=?',c.id))fail(409,'Takliflar tarixi mavjud. E’lonni qoralamaga o‘tkazing.')
    run('DELETE FROM cargo WHERE id=?',c.id);res.sendStatus(204)
  })
  app.put('/api/cargo/:id/favorite',(req,res)=>{
    const c=must(one("SELECT id FROM cargo WHERE id=? AND (status='open' OR ownerId=?)",req.params.id,req.user.id))
    if(req.body.saved===true)run('INSERT OR IGNORE INTO favorites VALUES(?,?)',req.user.id,c.id)
    else run('DELETE FROM favorites WHERE userId=? AND cargoId=?',req.user.id,c.id)
    res.sendStatus(204)
  })
  for(const editing of [false,true]){
    const method=editing?'put':'post',suffix=editing?'/:id':''
    app[method]('/api/vehicles'+suffix,(req,res)=>{
      role(req,'driver','business')
      const fields=vehicleFields(req.body)
      const id=editing?must(one('SELECT id FROM vehicles WHERE id=? AND driverId=?',req.params.id,req.user.id)).id:0
      if(one('SELECT id FROM vehicles WHERE plate=? AND id<>?',fields.plate,id))fail(409,'Bu davlat raqami band.')
      if(editing&&(vehicleCompanyWork(id)||one("SELECT b.id FROM bookings b JOIN trips t ON t.id=b.tripId WHERE t.vehicleId=? AND b.status NOT IN ('completed','cancelled')",id)))fail(409,'Faol ish uchun transport band.')
      if(editing)run('UPDATE vehicles SET plate=?,vehicle=?,capacityKg=?,volume=?,lengthM=?,widthM=?,heightM=? WHERE id=?',...Object.values(fields),id)
      const resultId=editing?id:newId(run('INSERT INTO vehicles(driverId,plate,vehicle,capacityKg,volume,lengthM,widthM,heightM) VALUES(?,?,?,?,?,?,?,?)',req.user.id,...Object.values(fields)))
      res.status(editing?200:201).json({id:resultId})
    })
    app[method]('/api/trips'+suffix,(req,res)=>{
      role(req,'driver')
      const b=req.body,v=must(one('SELECT * FROM vehicles WHERE id=? AND driverId=?',number(b.vehicleId,1,1e12,true),req.user.id))
      const t=tripFields(b,v)
      const id=editing?must(one(tripQuery+' WHERE t.id=? AND v.driverId=?',req.params.id,req.user.id)).id:0
      if(one('SELECT id FROM trips WHERE vehicleId=? AND departureDate=? AND id<>?',v.id,t.departureDate,id))fail(409,'Shu kunga safar mavjud.')
      if(editing&&one('SELECT id FROM bookings WHERE tripId=?',id))fail(409,'Bron qilingan safar tarixini o‘zgartirib bo‘lmaydi.')
      if(editing&&one("SELECT id FROM offers WHERE tripId=? AND status='pending'",id))fail(409,'Tahrirlashdan oldin faol taklifni qaytarib oling.')
      if(editing)run('UPDATE trips SET '+Object.keys(t).map(k=>k+'=?').join(',')+' WHERE id=?',...Object.values(t),id)
      const resultId=editing?id:newId(run('INSERT INTO trips('+Object.keys(t).join(',')+') VALUES(?,?,?,?,?,?,?,?)',...Object.values(t)))
      res.status(editing?200:201).json({id:resultId})
    })
  }
  app.get('/api/cargo/:id/match-reasons',(req,res)=>{
    role(req,'driver')
    const c=must(one("SELECT * FROM cargo WHERE id=? AND status='open'",req.params.id))
    const rows=all(tripQuery+' WHERE v.driverId=? AND t.departureDate>=? ORDER BY t.departureDate,t.id',req.user.id,localDay())
    res.json(rows.map(t=>({tripId:t.id,reason:!openAt(c)?'E’lon muddati tugagan.':matchReason({...t,busy:!available(t)},c)||(match(t,c)?'':'Aylanma yo‘l yoki yetkazish vaqti safar chegarasidan oshadi.')})))
  })
  app.post('/api/cargo/:id/offers',(req,res)=>{
    role(req,'driver');expireOffers()
    const b=req.body,c=must(one("SELECT * FROM cargo WHERE id=? AND status='open'",req.params.id))
    const t=must(one(tripQuery+' WHERE t.id=? AND v.driverId=?',number(b.tripId,1,1e12,true),req.user.id))
    if(!match(t,c)||!available(t))fail(409,'Safar va yuk mos emas.')
    const price=amount(b.amount)
    if(!c.negotiable&&price!==c.offeredPriceUZS)fail(400,'E’lon narxi qat’iy.')
    if(one("SELECT id FROM offers WHERE cargoId=? AND driverId=? AND status='pending'",c.id,req.user.id))fail(409,'Faol taklif mavjud.')
    const expiresAt=deadline(b.expiresAt,Math.min(tripEnd(t),c.closesAt?Date.parse(c.closesAt):Infinity))
    const id=transaction(()=>{
      const id=newId(run("INSERT INTO offers(cargoId,driverId,tripId,amount,status,lastProposerId,expiresAt) VALUES(?,?,?,?,'pending',?,?)",c.id,req.user.id,t.id,price,req.user.id,expiresAt))
      record({id,revision:1,amount:price},req.user.id,'offered');ping(c.ownerId,'Yangi narx taklifi · '+c.cargoType);log(req.user.id,'offer',id)
      return id
    })
    res.status(201).json({id})
  })
  app.get('/api/offers/:id/history',(req,res)=>{
    const o=ownedOffer(req.params.id,req.user.id)
    res.json(all('SELECT h.*,u.name FROM offer_history h LEFT JOIN users u ON u.id=h.actorId WHERE offerId=? ORDER BY h.id',o.id))
  })
  app.put('/api/offers/:id',(req,res)=>{
    expireOffers()
    transaction(()=>{
      const o=ownedOffer(req.params.id,req.user.id),b=req.body,owner=req.user.id===o.ownerId
      if(o.status!=='pending')fail(409,'Taklif yopilgan.')
      checkRevision(o,b)
      const recipient=owner?o.driverId:o.ownerId
      if(b.action==='reject'&&owner)closeOffer(o,'rejected',req.user.id,'rejected')
      else if(b.action==='withdraw'&&!owner)closeOffer(o,'withdrawn',req.user.id,'withdrawn')
      else{
        choice(b.action,['edit','counter'])
        if(b.action==='edit'&&o.lastProposerId!==req.user.id)fail(409,'Qarshi taklif yuboring.')
        if(!o.negotiable)fail(409,'E’lon narxi qat’iy.')
        const price=amount(b.amount)
        if(price===o.amount)fail(400,'Yangi narxni kiriting.')
        run('UPDATE offers SET amount=?,lastProposerId=?,revision=revision+1 WHERE id=?',price,req.user.id,o.id)
        record({...o,amount:price,revision:o.revision+1},req.user.id,b.action)
      }
      ping(recipient,'Narx taklifi yangilandi #'+o.id)
    })
    res.sendStatus(204)
  })
  app.post('/api/offers/:id/accept',(req,res)=>{
    expireOffers();res.status(201).json(transaction(()=>book(req,req.params.id)))
  })
  app.get('/api/market/preferences',(req,res)=>res.json({
    templates:all('SELECT * FROM cargo_templates WHERE ownerId=? ORDER BY title',req.user.id).map(t=>({...t,fields:JSON.parse(t.fields)})),
    searches:all('SELECT * FROM market_searches WHERE userId=? ORDER BY title',req.user.id)
  }))
  app.post('/api/market/templates',(req,res)=>{
    role(req,'owner','business')
    const c=must(one('SELECT * FROM cargo WHERE id=? AND ownerId=?',number(req.body.cargoId,1,1e12,true),req.user.id))
    const keys=['cargoType','category','description','weightKg','volume','origin','destination','requiredVehicle','offeredPriceUZS','pieceLength','pieceWidth','pieceHeight','palletCount','packaging','unloadNotes','negotiable']
    const fields=Object.fromEntries(keys.map(k=>[k,c[k]])),title=str(req.body.title,1,100)
    run('INSERT INTO cargo_templates(ownerId,title,fields) VALUES(?,?,?) ON CONFLICT(ownerId,title) DO UPDATE SET fields=excluded.fields',req.user.id,title,JSON.stringify(fields))
    res.sendStatus(204)
  })
  app.post('/api/market/searches',(req,res)=>{
    const b=req.body,query=str(b.query??'',0,100),origin=b.origin?city(b.origin):'',title=str(b.title,1,100)
    run('INSERT INTO market_searches(userId,title,query,origin,alerts) VALUES(?,?,?,?,?) ON CONFLICT(userId,title) DO UPDATE SET query=excluded.query,origin=excluded.origin,alerts=excluded.alerts',req.user.id,title,query,origin,b.alerts===true?1:0)
    res.sendStatus(204)
  })
  for(const [kind,table,column] of [['templates','cargo_templates','ownerId'],['searches','market_searches','userId']]){
    app.delete('/api/market/'+kind+'/:id',(req,res)=>{
      if(!run('DELETE FROM '+table+' WHERE id=? AND '+column+'=?',req.params.id,req.user.id).changes)fail(404,'Yozuv topilmadi.')
      res.sendStatus(204)
    })
  }
}
