import express from 'express'
import {PNG} from 'pngjs'
import {one,all,run,transaction} from './db.js'
import {must,role,fail,choice,log,notify,participant,str} from './common.js'
// Only accept normalized PNG images. Bound dimensions before decoding; retain pixel data only.
export function pixels(buffer){
  if(!Buffer.isBuffer(buffer)||buffer.length<33||!buffer.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||buffer.toString('ascii',12,16)!=='IHDR')fail(400,'PNG rasm kerak.')
  const w=buffer.readUInt32BE(16),h=buffer.readUInt32BE(20)
  if(!w||!h||w>1600||h>1600||w*h>2000000)fail(400,'Rasm o‘lchami chegaradan oshdi.')
  try{return PNG.sync.write(PNG.sync.read(buffer))}catch{fail(400,'Rasmni o‘qib bo‘lmadi.')}
}
export function documents(app){
  app.get('/api/cargo/:id/photos',(req,res)=>{
    must(one("SELECT id FROM cargo WHERE id=? AND (ownerId=? OR status='open' OR EXISTS(SELECT 1 FROM offers o WHERE o.cargoId=cargo.id AND o.driverId=?))",req.params.id,req.user.id,req.user.id))
    res.json(all("SELECT id FROM documents WHERE kind='cargo' AND cargoId=? ORDER BY id",req.params.id))
  })
  app.delete('/api/cargo/:id/photos/:image',(req,res)=>{
    const c=must(one('SELECT id,status FROM cargo WHERE id=? AND ownerId=?',req.params.id,req.user.id))
    if(!['open','draft'].includes(c.status))fail(409,'E’lon band.')
    if(!run("DELETE FROM documents WHERE kind='cargo' AND cargoId=? AND id=?",c.id,req.params.image).changes)fail(404,'Rasm topilmadi.')
    res.sendStatus(204)
  })
  app.post('/api/images/listing/:id',express.raw({type:'image/png',limit:'3mb'}),(req,res)=>{
    const v=must(one('SELECT id FROM vehicles WHERE id=? AND driverId=?',req.params.id,req.user.id))
    run('INSERT INTO vehicle_listing_photos(vehicleId,png,updatedAt) VALUES(?,?,?) ON CONFLICT(vehicleId) DO UPDATE SET png=excluded.png,updatedAt=excluded.updatedAt',v.id,pixels(req.body),new Date().toISOString())
    res.status(201).json({id:v.id})
  })
  app.get('/api/images/listing/:id',(req,res)=>{
    const p=must(one("SELECT p.png FROM vehicle_listing_photos p JOIN vehicles v ON v.id=p.vehicleId WHERE p.vehicleId=? AND (v.driverId=? OR EXISTS (SELECT 1 FROM trips t WHERE t.vehicleId=v.id AND t.departureDate>=date('now','+5 hours')))",req.params.id,req.user.id))
    res.type('png').send(Buffer.from(p.png))
  })
  app.delete('/api/images/listing/:id',(req,res)=>{
    if(!run('DELETE FROM vehicle_listing_photos WHERE vehicleId=? AND vehicleId IN (SELECT id FROM vehicles WHERE driverId=?)',req.params.id,req.user.id).changes)fail(404,'Rasm topilmadi.')
    res.sendStatus(204)
  })
  app.post('/api/images/:kind/:id' ,express.raw({type:'image/png',limit:'3mb'}),(req,res)=>{
    const u=req.user.id,kind=choice(req.params.kind,['identity','vehicle','cargo','delivery']),id=Number(req.params.id)
    let vehicleId=null,bookingId=null,cargoId=null
    if(kind==='identity'){role(req,'driver');if(id!==u)fail(404,'Yozuv topilmadi.')}
    if(kind==='vehicle'){role(req,'driver');vehicleId=must(one('SELECT id FROM vehicles WHERE id=? AND driverId=?',id,u)).id}
    if(kind==='cargo'){const c=must(one('SELECT * FROM cargo WHERE id=? AND ownerId=?',id,u));if(!['draft','open'].includes(c.status))fail(409,'E’lon band.');cargoId=c.id}
    if(kind==='delivery'){const b=participant(req);if(b.driverId!==u)fail(403,'Faqat haydovchi dalil yuklaydi.');if(!['transit','delivered'].includes(b.status))fail(409,'Tashuv bosqichi mos emas.');bookingId=b.id}
    const png=pixels(req.body)
    const doc=transaction(()=>{
      if(cargoId&&one("SELECT count(*) n FROM documents WHERE kind='cargo' AND cargoId=?",cargoId).n>=6)fail(409,'Oltitagacha rasm yuklash mumkin.')
      if(bookingId)run("DELETE FROM documents WHERE kind='delivery' AND bookingId=?",bookingId)
      if(kind==='identity'||kind==='vehicle'){
        if(one('SELECT id FROM driver_checks WHERE driverId=? AND status IN (\'approved\',\'pending\')',u))fail(409,'Tasdiqlash so‘rovi mavjud.')
        run('DELETE FROM documents WHERE kind=? AND userId=? AND id NOT IN (SELECT identityDoc FROM driver_checks UNION SELECT vehicleDoc FROM driver_checks)',kind,u)
      }
      return Number(run('INSERT INTO documents(userId,kind,vehicleId,bookingId,cargoId,png) VALUES(?,?,?,?,?,?)',u,kind,vehicleId,bookingId,cargoId,png).lastInsertRowid)
    });res.status(201).json({id:doc})
  })
  app.get('/api/images/:id',(req,res)=>{
    const u=req.user.id,row=must(one('SELECT id,userId,kind,bookingId,cargoId FROM documents WHERE id=?',req.params.id))
    let allowed=row.userId===u
    if(row.kind==='delivery')allowed=!!one('SELECT id FROM bookings WHERE id=? AND (driverId=? OR ownerId=?)',row.bookingId,u,u)
    if(row.kind==='cargo')allowed=allowed||!!one("SELECT id FROM cargo WHERE id=? AND (status='open' OR EXISTS(SELECT 1 FROM offers o WHERE o.cargoId=cargo.id AND o.driverId=?))",row.cargoId,u)
    if(row.kind==='identity'||row.kind==='vehicle')allowed=allowed||req.user.role==='admin'
    if(!allowed)fail(404,'Rasm topilmadi.')
    res.type('png').send(Buffer.from(one('SELECT png FROM documents WHERE id=?',row.id).png))
  })
  app.post('/api/driver-checks',(req,res)=>{
    role(req,'driver');const u=req.user.id
    if(one("SELECT id FROM driver_checks WHERE driverId=? AND status IN ('pending','approved')",u))fail(409,'So‘rov mavjud.')
    const ident=must(one("SELECT id FROM documents WHERE userId=? AND kind='identity' AND id=?",u,Number(req.body.identityDoc)||0)),v=must(one("SELECT id FROM documents WHERE userId=? AND kind='vehicle' AND id=?",u,Number(req.body.vehicleDoc)||0))
    const id=Number(run('INSERT INTO driver_checks(driverId,identityDoc,vehicleDoc) VALUES(?,?,?)',u,ident.id,v.id).lastInsertRowid)
    res.status(201).json({id})
  })
  app.put('/api/admin/driver-checks/:id',(req,res)=>{
    role(req,'admin');const c=must(one('SELECT * FROM driver_checks WHERE id=?',req.params.id))
    if(c.status!=='pending')fail(409,'So‘rov ko‘rib chiqilgan.')
    const status=choice(req.body.status,['approved','rejected']),reason=str(req.body.reason||'',status==='rejected'?3:0,500)
    transaction(()=>{run('UPDATE driver_checks SET status=?,reason=?,reviewer=?,reviewedAt=CURRENT_TIMESTAMP WHERE id=?',status,reason,req.user.id,c.id);notify(c.driverId,status==='approved'?'Hujjatlar tasdiqlandi.':'Hujjatlar rad etildi: '+reason);log(req.user.id,status,c.id)})
    res.sendStatus(204)
  })
}
