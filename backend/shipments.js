import { randomInt, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { resolve } from 'node:path'
import {messagesFor,bookingChat} from './booking-chat.js'
import QRCode from 'qrcode'
import PDFDocument from 'pdfkit'
import { all, one, run, transaction, root } from './db.js'
import { participant, other, number, fail, str, choice, notify, log } from './common.js'

const before={pickup:'booked',delivered:'transit'}
const rules={booked:['pickup','cancelled'],pickup:['transit','disputed'],transit:['delivered','disputed'],delivered:['completed','disputed']}
const statuses={pickup:'Yuk olindi',transit:'Yo‘lda',delivered:'Yetkazildi',completed:'Yakunlandi',cancelled:'Bekor qilindi',disputed:'Nizoli'}
function change(req){
  const b=participant(req), actor=req.user.id, target=str(req.body.status,2,15)
  if(!rules[b.status]?.includes(target))fail(409,'Bu holatga o‘tish mumkin emas.')
  const driverOnly=['pickup','transit','delivered'].includes(target)
  if((driverOnly&&actor!==b.driverId)||(target==='completed'&&actor!==b.ownerId))fail(403,'Bu amal uchun ruxsat yo‘q.')
  if(before[target]){
    const v=one('SELECT * FROM verification WHERE bookingId=? AND stage=?',b.id,target)
    if(!v||v.used||Date.now()>=v.expires||v.attempts>=5)fail(409,'Egadan yangi tasdiqlash kodini oling.')
    const code=String(req.body.code??'')
    if(!/^\d{6}$/.test(code)||!timingSafeEqual(scryptSync(code,v.salt,32),Buffer.from(v.digest,'hex'))){
      run('UPDATE verification SET attempts=attempts+1 WHERE bookingId=? AND stage=?',b.id,target)
      return {invalid:true}
    }
    run('UPDATE verification SET used=1 WHERE bookingId=? AND stage=?',b.id,target)
  }
  run('UPDATE bookings SET status=? WHERE id=?',target,b.id)
  run('INSERT INTO events(bookingId,actorId,status) VALUES(?,?,?)',b.id,actor,target)
  if(target==='completed'){
    run("UPDATE cargo SET status='delivered' WHERE id=?",b.cargoId)
    const fee=Math.floor((b.amount*5+50)/100)
    for(const [id,kind,amount] of [[b.ownerId,'freight',-b.amount],[b.driverId,'earnings',b.amount-fee],[null,'commission',fee]])
      run('INSERT INTO ledger(bookingId,userId,kind,amount) VALUES(?,?,?,?)',b.id,id,kind,amount)
  }
  if(target==='cancelled')run("UPDATE cargo SET status='cancelled' WHERE id=?",b.cargoId)
  if(target==='disputed'){
    const ticket=run('INSERT INTO tickets(userId,body) VALUES(?,?)',actor,'Nizoli buyurtma #'+b.id+' · '+str(req.body.reason,3,1000))
    run('INSERT INTO dispute_cases VALUES(?,?,?) ON CONFLICT(bookingId) DO UPDATE SET ticketId=excluded.ticketId,previousStatus=excluded.previousStatus',b.id,Number(ticket.lastInsertRowid),b.status)
  }
  notify(other(b,actor),'#'+b.id+' · '+statuses[target]);log(actor,target,b.id)
  return {status:target}
}
export function shipments(app){
  bookingChat(app)
  app.get('/api/bookings/:id',(req,res)=>{
    const b=participant(req)
    res.json({...b,pickupPhoto:one('SELECT createdAt FROM pickup_images WHERE bookingId=?',b.id)?.createdAt||null,proof:one("SELECT id FROM documents WHERE kind='delivery' AND bookingId=?",b.id)?.id??null,events:all('SELECT * FROM events WHERE bookingId=? ORDER BY id',b.id),
      messages:messagesFor(b.id),
      locations:all('SELECT * FROM locations WHERE bookingId=? ORDER BY id DESC LIMIT 100',b.id),
      reviews:all('SELECT * FROM reviews WHERE bookingId=? ORDER BY id',b.id)})
  })
  app.post('/api/bookings/:id/code',async(req,res)=>{
    const b=participant(req)
    if(req.user.id!==b.ownerId)fail(403,'Kodni faqat yuk egasi oladi.')
    const stage=choice(req.body.stage,['pickup','delivered'])
    if(before[stage]!==b.status)fail(409,'Tasdiqlash bosqichi yopilgan.')
    const code=String(randomInt(1000000)).padStart(6,'0'),salt=randomBytes(16).toString('hex'),expires=Date.now()+15*60000
    const qr=await QRCode.toDataURL(code,{margin:1,width:128})
    transaction(()=>{
      if(participant(req).status!==b.status)fail(409,'Holat yangilangan.')
      run('INSERT INTO verification(bookingId,stage,salt,digest,expires) VALUES(?,?,?,?,?) ON CONFLICT(bookingId,stage) DO UPDATE SET salt=excluded.salt,digest=excluded.digest,expires=excluded.expires,attempts=0,used=0',b.id,stage,salt,scryptSync(code,salt,32).toString('hex'),expires)
      log(req.user.id,'code_'+stage,b.id)
    })
    res.json({code,qr,expires})
  })
  app.post('/api/bookings/:id/status',(req,res)=>{
    const result=transaction(()=>change(req))
    if(result.invalid)fail(400,'Tasdiqlash kodi noto‘g‘ri.')
    res.json(result)
  })
  app.post('/api/bookings/:id/location',(req,res)=>{
    const b=participant(req)
    if(b.driverId!==req.user.id)fail(403,'Faqat haydovchi joylashuvini yuboradi.')
    if(b.status!=='transit')fail(409,'Safar faol emas.')
    run('INSERT INTO locations(bookingId,lat,lon) VALUES(?,?,?)',b.id,number(req.body.lat,-90,90),number(req.body.lon,-180,180))
    res.sendStatus(201)
  })
  app.post('/api/bookings/:id/reviews',(req,res)=>{
    const b=participant(req)
    if(b.status!=='completed')fail(409,'Avval tashuvni yakunlang.')
    if(one('SELECT id FROM reviews WHERE bookingId=? AND authorId=?',b.id,req.user.id))fail(409,'Baho berilgan.')
    run('INSERT INTO reviews(bookingId,authorId,subjectId,stars,body) VALUES(?,?,?,?,?)',b.id,req.user.id,other(b,req.user.id),number(req.body.stars,1,5,true),str(req.body.body??'',0,500))
    res.sendStatus(201)
  })
  app.get('/api/bookings/:id/contract.pdf',(req,res)=>{
    const b=participant(req), c=one('SELECT * FROM cargo WHERE id=?',b.cargoId)
    const kind=choice(req.query.kind||'agreement',['agreement','order','delivery'])
    const delivered=kind==='delivery'?one("SELECT createdAt FROM events WHERE bookingId=? AND status='delivered' ORDER BY id DESC LIMIT 1",b.id):null
    if(kind==='delivery'&&!delivered)fail(409,'Yetkazish hali tasdiqlanmagan.')
    const title={agreement:'Tashish kelishuvi',order:'Transport buyurtmasi',delivery:'Yetkazish tasdig‘i'}[kind]
    const doc=new PDFDocument({size:'A4',margin:52,font:resolve(root,'backend/assets/DejaVuSans.ttf'),info:{Title:'Truckora • '+title+' #'+b.id}})
    res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition','attachment; filename="Truckora-'+b.id+'.pdf"')
    doc.pipe(res)
    doc.rect(0,0,595,116).fill('#102c23').fillColor('#67df99').fontSize(17).text('TRUCKORA',52,32).fillColor('#ffffff').fontSize(25).text(title,52,61)
    doc.y=150;doc.fillColor('#18362a').fontSize(12)
    const rows=[['Kelishuv','TR-'+String(b.id).padStart(6,'0')],['Sana (UTC)',b.createdAt],['Yuk egasi',b.ownerName],['Haydovchi',b.driverName],['Yuk',c.cargoType],['Yo‘nalish',c.origin+' → '+c.destination],['Og‘irlik va hajm',c.weightKg+' kg / '+c.volume+' m³'],['Olib ketish',c.pickupDate],['Yetkazish muddati',c.deliveryDeadline],['Kelishilgan narx',b.amount.toLocaleString('uz-UZ')+' so‘m']]
    if(delivered)rows.push(['Tasdiqlangan vaqt (UTC)',delivered.createdAt])
    for(const [key,value] of rows)doc.text(key+'  ·  '+value,{width:480}).moveDown(.55)
    doc.moveDown().fontSize(10).text('Platforma komissiyasi 5%. Yukni olish va topshirish bir martalik kodlar bilan tasdiqlanadi. Bu elektron imzosiz buyurtma nusxasi.')
    doc.end()
  })
}
