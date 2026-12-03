import {all,one,run,db,transaction} from './db.js'
import {role,must,fail,choice,str,city,notify,log} from './common.js'
import {performance} from 'node:perf_hooks'
export const release='10.1.0'
const metrics={start:Date.now(),requests:0,errors:0,durationMs:0}
export function measure(req,res,next){
  const start=performance.now()
  res.on('finish',()=>{
    metrics.requests++;metrics.durationMs+=performance.now()-start
    if(res.statusCode>=500)metrics.errors++
    if(process.env.TRUCKORA_REQUEST_LOG==='true')console.info(JSON.stringify({event:'http_request',method:req.method,status:res.statusCode,ms:Math.round(performance.now()-start)}))
  });next()
}
function permission(req){
  if(req.user.role==='admin')return {permission:'admin'}
  const p=one('SELECT permission,region FROM platform_roles WHERE userId=?',req.user.id)
  if(!p)fail(403,'Ushbu bo‘limga ruxsat yo‘q.')
  return p
}
function ticketFor(req){
  const ticket=must(one('SELECT t.*,u.region FROM tickets t JOIN users u ON u.id=t.userId WHERE t.id=?',req.params.id))
  if(ticket.userId===req.user.id)return ticket
  const p=permission(req)
  if(p.permission==='regional'&&p.region!==ticket.region)fail(404,'Murojaat topilmadi.')
  return ticket
}
export function operations(app){
  app.get('/api/preferences',(req,res)=>res.json(one('SELECT chat,market,operations FROM preferences WHERE userId=?',req.user.id)||{chat:1,market:1,operations:1}))
  app.put('/api/preferences',(req,res)=>{
    const b=req.body,values=['chat','market','operations'].map(key=>{if(typeof b[key]!=='boolean')fail(400,'Sozlamani tekshiring.');return Number(b[key])})
    run('INSERT INTO preferences VALUES(?,?,?,?) ON CONFLICT(userId) DO UPDATE SET chat=excluded.chat,market=excluded.market,operations=excluded.operations',req.user.id,...values);res.sendStatus(204)
  })
  app.get('/api/operator/access',(req,res)=>res.json({permission:req.user.role==='admin'?'admin':one('SELECT permission FROM platform_roles WHERE userId=?',req.user.id)?.permission||null}))
  app.get('/api/operator',(req,res)=>{
    const p=permission(req),regional=p.permission==='regional',admin=p.permission==='admin'
    const tickets=all('SELECT t.*,u.name,u.region FROM tickets t JOIN users u ON u.id=t.userId '+(regional?'WHERE u.region=? ':'')+'ORDER BY t.id DESC LIMIT 300',...(regional?[p.region]:[]))
    const demand=p.permission==='support'?[]:all("SELECT origin,COUNT(*) listings,ROUND(AVG(offeredPriceUZS)) averagePrice FROM cargo "+(regional?'WHERE origin=? ':'')+'GROUP BY origin ORDER BY listings DESC',...(regional?[p.region]:[]))
    const staff=admin?all('SELECT p.*,u.name FROM platform_roles p JOIN users u ON u.id=p.userId ORDER BY u.name'):[]
    const health=admin?{version:release,schema:one('PRAGMA user_version').user_version,upSeconds:Math.floor((Date.now()-metrics.start)/1000),requests:metrics.requests,errors:metrics.errors,meanMs:Math.round(metrics.durationMs/Math.max(1,metrics.requests))}:null
    const flags=admin?all("SELECT u.id,u.name,COUNT(*) AS count FROM bookings b JOIN users u ON u.id=b.driverId WHERE b.status='cancelled' GROUP BY u.id HAVING COUNT(*)>=3 ORDER BY count DESC LIMIT 30"):[]
    res.json({permission:p.permission,region:p.region,tickets,demand,staff,health,flags})
  })
  app.put('/api/operator/staff',(req,res)=>{
    role(req,'admin');const b=req.body,staff=must(one('SELECT id,role FROM users WHERE email=?',str(b.email,4,100).toLowerCase()))
    if(staff.role==='admin')fail(409,'Platforma egasi huquqi alohida boshqariladi.')
    const scope=choice(b.permission,['support','regional','remove'])
    transaction(()=>{if(scope==='remove')run('DELETE FROM platform_roles WHERE userId=?',staff.id)
      else run('INSERT INTO platform_roles VALUES(?,?,?) ON CONFLICT(userId) DO UPDATE SET permission=excluded.permission,region=excluded.region',staff.id,scope,scope==='regional'?city(b.region):null)
      log(req.user.id,'staff_'+scope,staff.id)
    });res.sendStatus(204)
  })
  app.get('/api/support/:id/notes',(req,res)=>{const t=ticketFor(req);res.json(all('SELECT n.id,n.body,n.createdAt,u.name FROM ticket_notes n JOIN users u ON u.id=n.authorId WHERE ticketId=? ORDER BY n.id',t.id))})
  app.post('/api/support/:id/notes',(req,res)=>{const t=ticketFor(req);transaction(()=>{
    run('INSERT INTO ticket_notes(ticketId,authorId,body) VALUES(?,?,?)',t.id,req.user.id,str(req.body.body,2,2000))
    if(t.userId!==req.user.id)notify(t.userId,'Murojaatingiz bo‘yicha javob #'+t.id)
    log(req.user.id,'ticket_note',t.id)
  });res.sendStatus(201)})
}
