import { randomBytes, createHash, timingSafeEqual, scrypt } from 'node:crypto'
import {consumeFactor,identityRoutes} from './identity.js'
import { promisify } from 'node:util'
import { one, run, transaction } from './db.js'
import { str, choice, fail, phone, city, publicUser, log } from './common.js'
const derive=promisify(scrypt)
const sha=value=>createHash('sha256').update(value).digest('hex')
const reserved=(process.env.QY_LOCAL_ADMIN_EMAIL||'admin@qaytishyuk.test').toLowerCase()
const secure=process.env.COOKIE_SECURE==='true'||process.env.NODE_ENV==='production'
const cookie={httpOnly:true,sameSite:'lax',secure,path:'/'}
const userById=id=>one('SELECT '+publicUser+' FROM users WHERE id=?',id)
function getToken(req){return (req.headers.cookie||'').split(';').map(v=>v.trim()).find(v=>v.startsWith('truckora_session='))?.slice('truckora_session='.length)||''}
async function makeHash(p,salt=randomBytes(16).toString('hex')){return {salt,hash:(await derive(p,salt,64)).toString('hex')}}
function password(value){if(typeof value!=='string'||value.length<12||value.length>128) fail(400,'Parol 12–128 belgidan iborat bo‘lishi kerak.');return value}
function issue(req,res,id,remember){
  const token=randomBytes(32).toString('hex'), life=(remember?30*24:12)*3600000
  run('DELETE FROM sessions WHERE expires<=?',Date.now())
  run('INSERT INTO sessions(digest,userId,expires,sessionId,device,createdAt) VALUES(?,?,?,?,?,?)',sha(token),id,Date.now()+life,randomBytes(16).toString('hex'),(req.get('user-agent')||'').slice(0,160),Date.now())
  res.cookie('truckora_session',token,{...cookie,...(remember?{maxAge:life}:{})})
  res.json({user:userById(id)})
}
const limits=new Map()
function limit(req,res,next){
  const now=Date.now()
  for(const [key,a] of limits) if(a.until<=now) limits.delete(key)
  const key=req.ip,entry=limits.get(key)||{count:0,until:now+60000}
  entry.count++;limits.set(key,entry)
  if(entry.count>40) return res.status(429).json({error:'Juda ko‘p urinish. Bir daqiqadan so‘ng qaytaring.'})
  next()
}
export function auth(app){
  app.post('/api/register',limit,async(req,res)=>{
    const b=req.body, name=str(b.name,2,80), email=str(b.email,4,100).toLowerCase(), tel=phone(b.phone)
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||b.terms!==true) fail(400,'Email va foydalanish shartlarini tekshiring.')
    const role=choice(b.role,['owner','driver','business'])
    if(b.password!==b.confirm) fail(400,'Parollar mos emas.')
    const {salt,hash}=await makeHash(password(b.password))
    const id=transaction(()=>{
      if(email===reserved||one('SELECT id FROM users WHERE email=?',email)) fail(409,'Bu email band.')
      const id=Number(run("INSERT INTO users(email,name,phone,role,salt,hash,termsAt) VALUES(?,?,?,?,?,?,CURRENT_TIMESTAMP)",email,name,tel,role,salt,hash).lastInsertRowid)
      log(id,'register',id);return id
    })
    res.status(201);issue(req,res,id,b.remember===true)
  })
  app.post('/api/login',limit,async(req,res)=>{
    const b=req.body, login=str(b.login,1,100).toLowerCase(), p=b.password
    if(typeof p!=='string'||p.length>128) fail(400,'Parolni tekshiring.')
    const u=one('SELECT id,salt,hash FROM users WHERE email=?',login==='admin'?reserved:login)
    const h=await makeHash(p,u?.salt||'00'.repeat(16))
    if(!u||!timingSafeEqual(Buffer.from(h.hash,'hex'),Buffer.from(u.hash,'hex'))) fail(401,'Login yoki parol noto‘g‘ri.')
    consumeFactor(u.id,b.code);log(u.id,'login',u.id)
    issue(req,res,u.id,b.remember===true)
  })
  app.get('/api/session',(req,res)=>{
    const row=one('SELECT userId FROM sessions WHERE digest=? AND expires>?',sha(getToken(req)),Date.now())
    res.json({user:row?userById(row.userId):null})
  })
  app.use('/api',(req,res,next)=>{
    req.digest=sha(getToken(req))
    const row=one('SELECT userId FROM sessions WHERE digest=? AND expires>?',req.digest,Date.now())
    if(!row) fail(401,'Seans tugagan. Qayta kiring.')
    req.user=userById(row.userId);next()
  })
  app.get('/api/me',(req,res)=>res.json(req.user))
  identityRoutes(app,async(id,password)=>{
    if(typeof password!=='string'||password.length>128)fail(400,'Parolni tekshiring.')
    const u=one('SELECT salt,hash FROM users WHERE id=?',id),expected=await makeHash(password,u.salt)
    if(!timingSafeEqual(Buffer.from(expected.hash,'hex'),Buffer.from(u.hash,'hex')))fail(403,'Parol noto‘g‘ri.')
  },limit)
  app.post('/api/logout',(req,res)=>{run('DELETE FROM sessions WHERE digest=?',req.digest);res.clearCookie('truckora_session',cookie).sendStatus(204)})
  app.put('/api/profile',(req,res)=>{
    const b=req.body
    const org=str(b.organization||'',req.user.role==='business'?2:0,120)
    run('UPDATE users SET name=?,phone=?,region=?,organization=?,onboarded=1 WHERE id=?',str(b.name,2,80),phone(b.phone),city(b.region),org,req.user.id)
    res.json(userById(req.user.id))
  })
  app.put('/api/password',limit,async(req,res)=>{
    const u=one('SELECT * FROM users WHERE id=?',req.user.id), b=req.body
    if(typeof b.current!=='string'||b.current.length>128) fail(400,'Joriy parolni tekshiring.')
    const prev=await makeHash(b.current,u.salt)
    if(!timingSafeEqual(Buffer.from(prev.hash,'hex'),Buffer.from(u.hash,'hex'))) fail(403,'Joriy parol noto‘g‘ri.')
    const h=await makeHash(password(b.password))
    transaction(()=>{
      if(!run('UPDATE users SET salt=?,hash=? WHERE id=? AND hash=?',h.salt,h.hash,u.id,u.hash).changes) fail(409,'Parol allaqachon o‘zgargan.')
      run('DELETE FROM sessions WHERE userId=?',u.id)
    })
    issue(req,res,u.id,false)
  })
  app.use('/api',(req,res,next)=>{if(!req.user.onboarded)fail(403,'Profilni to‘ldiring.');next()})
}
