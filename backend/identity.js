import {createHash,createHmac,timingSafeEqual,randomBytes,createCipheriv,createDecipheriv} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {dbPath,one,all,run,transaction} from './db.js'
import {fail,log,must} from './common.js'
import QRCode from 'qrcode'

const base32='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
let key
function factorKey(){
  if(key)return key
  if(process.env.TRUCKORA_FACTOR_KEY){
    if(!/^[a-f0-9]{64}$/i.test(process.env.TRUCKORA_FACTOR_KEY))throw Error('Invalid TRUCKORA_FACTOR_KEY')
    key=Buffer.from(process.env.TRUCKORA_FACTOR_KEY,'hex');return key
  }
  const path=dbPath+'.key'
  try{key=readFileSync(path)}catch(e){
    if(e.code!=='ENOENT')throw e
    try{writeFileSync(path,randomBytes(32),{flag:'wx',mode:0o600})}catch(err){if(err.code!=='EEXIST')throw err}
    key=readFileSync(path)
  }
  if(key.length!==32)throw Error('Invalid factor encryption key')
  return key
}
function seal(bytes){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',factorKey(),iv)
  const encrypted=Buffer.concat([cipher.update(bytes),cipher.final()])
  return Buffer.concat([iv,cipher.getAuthTag(),encrypted]).toString('base64')
}
function open(value){
  const buf=Buffer.from(value,'base64'),dec=createDecipheriv('aes-256-gcm',factorKey(),buf.subarray(0,12))
  dec.setAuthTag(buf.subarray(12,28));return Buffer.concat([dec.update(buf.subarray(28)),dec.final()])
}
function encode32(bytes){
  let bits='',output=''
  for(const b of bytes)bits+=b.toString(2).padStart(8,'0')
  for(let i=0;i<bits.length;i+=5)output+=base32[parseInt(bits.slice(i,i+5).padEnd(5,'0'),2)]
  return output
}
export function totp(secret,counter){
  const buf=Buffer.alloc(8);buf.writeBigUInt64BE(BigInt(counter))
  const digest=createHmac('sha1',secret).update(buf).digest(),pos=digest.at(-1)&15
  return String((digest.readUInt32BE(pos)&0x7fffffff)%1000000).padStart(6,'0')
}
const digest=v=>createHash('sha256').update(v).digest('hex')
export function consumeFactor(user,value,setup=false){
  const row=one('SELECT * FROM identity_factors WHERE userId=?',user)
  if(!row||(!row.active&&!setup))return
  const input=typeof value==='string'?value.trim():''
  if(!setup&&/^[a-f0-9]{24}$/i.test(input)&&run('DELETE FROM factor_recovery WHERE userId=? AND digest=?',user,digest(input.toLowerCase())).changes)return
  if(!/^\d{6}$/.test(input))fail(403,'Tasdiqlovchi ilova yoki tiklash kodini kiriting.')
  if(setup&&row.requestedAt<Date.now()-600000)fail(409,'Sozlash vaqti tugadi. Yangidan boshlang.')
  const secret=open(row.secret),current=Math.floor(Date.now()/30000)
  for(const counter of [current,current-1,current+1]){
    if(counter<=row.validAfterCounter)continue
    if(timingSafeEqual(Buffer.from(totp(secret,counter)),Buffer.from(input))&&run('UPDATE identity_factors SET validAfterCounter=? WHERE userId=? AND validAfterCounter<?',counter,user,counter).changes)return
  }
  fail(403,'Tasdiqlash kodi noto‘g‘ri yoki ishlatilgan.')
}
export function identityRoutes(app,checkPassword,limit){
  app.get('/api/identity',(req,res)=>{
    const u=req.user.id
    const sessions=all('SELECT sessionId,device,createdAt,expires,digest=? current FROM sessions WHERE userId=? AND expires>? ORDER BY expires DESC',req.digest,u,Date.now())
    res.json({truckoraId:'TR-'+String(u).padStart(8,'0'),factor:!!one('SELECT active FROM identity_factors WHERE userId=?',u)?.active,sessions,activity:all('SELECT action,createdAt FROM audit WHERE userId=? ORDER BY id DESC LIMIT 35',u)})
  })
  app.delete('/api/identity/sessions/:key',(req,res)=>{
    const s=must(one('SELECT digest FROM sessions WHERE sessionId=? AND userId=?',req.params.key,req.user.id))
    if(s.digest===req.digest)fail(409,'Joriy seans uchun Chiqish tugmasidan foydalaning.')
    run('DELETE FROM sessions WHERE digest=?',s.digest);log(req.user.id,'session_revoked',req.user.id);res.sendStatus(204)
  })
  app.post('/api/identity/factor/setup',limit,async(req,res)=>{
    await checkPassword(req.user.id,req.body.password)
    const secret=randomBytes(20),encoded=encode32(secret)
    const uri='otpauth://totp/'+encodeURIComponent('TRUCKORA:'+req.user.email)+'?issuer=TRUCKORA&secret='+encoded
    const qr=await QRCode.toDataURL(uri,{width:160,margin:1})
    transaction(()=>{
      if(one('SELECT active FROM identity_factors WHERE userId=?',req.user.id)?.active)fail(409,'Ikki bosqichli kirish yoqilgan.')
      run('INSERT OR REPLACE INTO identity_factors(userId,secret,requestedAt) VALUES(?,?,?)',req.user.id,seal(secret),Date.now())
    });res.json({secret:encoded,qr})
  })
  app.post('/api/identity/factor/confirm',limit,(req,res)=>{
    const u=req.user.id,codes=Array.from({length:6},()=>randomBytes(12).toString('hex'))
    transaction(()=>{
      const pending=must(one('SELECT active FROM identity_factors WHERE userId=?',u));if(pending.active)fail(409,'Tasdiqlangan.')
      consumeFactor(u,req.body.code,true);run('UPDATE identity_factors SET active=1 WHERE userId=?',u)
      run('DELETE FROM sessions WHERE userId=? AND digest<>?',u,req.digest)
      for(const code of codes)run('INSERT INTO factor_recovery VALUES(?,?)',u,digest(code))
      log(u,'factor_enabled',u)
    });res.json({codes})
  })
  app.delete('/api/identity/factor',limit,async(req,res)=>{
    await checkPassword(req.user.id,req.body.password)
    transaction(()=>{consumeFactor(req.user.id,req.body.code);run('DELETE FROM identity_factors WHERE userId=?',req.user.id);run('DELETE FROM factor_recovery WHERE userId=?',req.user.id);log(req.user.id,'factor_disabled',req.user.id)})
    res.sendStatus(204)
  })
}
