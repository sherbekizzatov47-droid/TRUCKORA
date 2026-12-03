import express from 'express'
import {all,one,run,transaction} from './db.js'
import {participant,other,must,str,notify,fail} from './common.js'
import {pixels} from './documents.js'

function replyId(bookingId,raw){
  if(raw==null||raw==='')return null
  const id=Number(raw)
  if(!Number.isSafeInteger(id)||!one('SELECT id FROM messages WHERE id=? AND bookingId=?',id,bookingId))fail(400,'Javob uchun shu chatdagi xabarni tanlang.')
  return id
}
function saveMessage(req,b,body,reply,attachment){
  return transaction(()=>{
    const id=Number(run('INSERT INTO messages(bookingId,senderId,body,replyTo) VALUES(?,?,?,?)',b.id,req.user.id,body,replyId(b.id,reply)).lastInsertRowid)
    if(attachment)run('INSERT INTO chat_files VALUES(?,?,?,?)',id,attachment.kind,attachment.name,attachment.content)
    notify(other(b,req.user.id),'Yangi xabar · Buyurtma #'+b.id,'chat')
    return id
  })
}
export const messagesFor=id=>all('SELECT m.*,u.name,f.name fileName,f.kind fileKind FROM messages m JOIN users u ON u.id=m.senderId LEFT JOIN chat_files f ON f.messageId=m.id WHERE m.bookingId=? ORDER BY m.id',id)
export function bookingChat(app){
  const base='/api/bookings/:id'
  app.post(base+'/messages',(req,res)=>{
    const b=participant(req)
    res.status(201).json({id:saveMessage(req,b,str(req.body.body,1,2000),req.body.replyTo)})
  })
  app.post(base+'/receipts',(req,res)=>{
    const b=participant(req),visible=req.body.visible===true,last=req.body.last
    if(!Number.isSafeInteger(last)||last<1)fail(400,'Xabar raqamini tekshiring.')
    run('UPDATE messages SET deliveredAt=COALESCE(deliveredAt,CURRENT_TIMESTAMP),readAt=CASE WHEN ? THEN COALESCE(readAt,CURRENT_TIMESTAMP) ELSE readAt END WHERE bookingId=? AND senderId<>? AND id<=? AND (deliveredAt IS NULL OR (? AND readAt IS NULL))',Number(visible),b.id,req.user.id,last,Number(visible))
    res.sendStatus(204)
  })
  app.post(base+'/files',(req,res,next)=>{req.booking=participant(req);next()},express.raw({type:['image/png','application/pdf'],limit:'3mb'}),(req,res)=>{
    const b=req.booking,kind=req.is('image/png')?'png':'pdf'
    let content=req.body
    if(kind==='png')content=pixels(content)
    else if(!Buffer.isBuffer(content)||content.length<12||content.toString('ascii',0,5)!=='%PDF-'||!content.subarray(-1024).includes('%%EOF'))fail(400,'PDF hujjatini tanlang.')
    const name=str(req.query.name,1,120).replace(/[\x00-\x1f\x7f\\/]/g,'_')
    const id=saveMessage(req,b,'',req.query.replyTo,{kind,name,content})
    res.status(201).json({id})
  })
  app.get(base+'/files/:message',(req,res)=>{
    const b=participant(req),file=must(one('SELECT f.* FROM chat_files f JOIN messages m ON m.id=f.messageId WHERE m.bookingId=? AND m.id=?',b.id,req.params.message))
    res.set('Content-Security-Policy',"sandbox; default-src 'none'").attachment('Truckora-'+file.messageId+'.'+file.kind).send(Buffer.from(file.content))
  })
  app.post(base+'/pickup-photo',(req,res,next)=>{req.booking=participant(req);next()},express.raw({type:'image/png',limit:'3mb'}),(req,res)=>{
    const b=req.booking
    if(req.user.id!==b.driverId)fail(403,'Faqat haydovchi dalil yuklaydi.')
    if(!['booked','pickup'].includes(b.status))fail(409,'Yukni olish bosqichi yopilgan.')
    run('INSERT INTO pickup_images(bookingId,driverId,content) VALUES(?,?,?) ON CONFLICT(bookingId) DO UPDATE SET content=excluded.content,createdAt=CURRENT_TIMESTAMP',b.id,req.user.id,pixels(req.body))
    res.sendStatus(201)
  })
  app.get(base+'/pickup-photo',(req,res)=>{
    const b=participant(req),photo=must(one('SELECT content FROM pickup_images WHERE bookingId=?',b.id))
    res.type('png').send(Buffer.from(photo.content))
  })
}
