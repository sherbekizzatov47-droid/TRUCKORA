import {business} from './business.js'
import {company} from './company.js'
import {copilot} from './copilot.js'
import {planning} from './planning.js'
import {finance} from './finance.js'
import {marketing} from './marketing.js'
import express from 'express'
import {operations,measure,release} from './operations.js'
import { resolve } from 'node:path'
import { db, all, one, run, root,transaction } from './db.js'
import { documents } from './documents.js'
import { auth } from './auth.js'
import { market, tripQuery, available, match,expireOffers } from './market.js'
import { shipments } from './shipments.js'
import { role, str, must, fail, notify,log } from './common.js'
import { localDay } from '../frontend/src/data/places.js'

export const app=express()
app.disable('x-powered-by')
app.use(measure)
app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','X-Frame-Options':'DENY','Permissions-Policy':'geolocation=(self), camera=(self), microphone=(self)'})
  if(!req.path.startsWith('/api/'))return next()
  res.set('Cache-Control','no-store')
  if(!['GET','HEAD','OPTIONS'].includes(req.method)){
    if(req.headers.origin && !['http://'+req.get('host'),'https://'+req.get('host')].includes(req.headers.origin))fail(403,'So‘rov manbasi noto‘g‘ri.')
    const binary=(req.path.startsWith('/api/images/')||/^\/api\/bookings\/\d+\/(files|pickup-photo)$/.test(req.path))&&req.is('image/png')||/^\/api\/bookings\/\d+\/files$/.test(req.path)&&req.is('application/pdf')
    if(!req.is('application/json')&&!binary)fail(415,'JSON ma’lumotini yuboring.')
  }
  next()
})
app.use(express.json({limit:'48kb'}))
app.get(['/health','/api/health'],(req,res)=>res.json({app:'truckora',version:release,ok:one('SELECT 1 ok').ok===1,schema:one('PRAGMA user_version').user_version}))
marketing(app)
auth(app);market(app);shipments(app);documents(app);operations(app);company(app);copilot(app);planning(app);finance(app);business(app)
app.get('/api/workspace',(req,res)=>{
  expireOffers()
  const u=req.user.id,today=localDay()
  const cargo=all("SELECT c.*,(SELECT id FROM documents WHERE cargoId=c.id) imageId,u.name AS ownerName FROM cargo c JOIN users u ON u.id=c.ownerId WHERE (c.status='open' AND c.pickupDate>=?) OR c.ownerId=? OR EXISTS (SELECT 1 FROM offers o WHERE o.cargoId=c.id AND o.driverId=?) ORDER BY c.id DESC",today,u,u)
  const trips=all(tripQuery+' WHERE t.departureDate>=? OR v.driverId=? ORDER BY t.id DESC',today,u)
  const drivers=trips.map(({plate,...t})=>({...t,busy:!available(t),verified:!!one("SELECT id FROM driver_checks WHERE driverId=? AND status='approved'",t.driverId)}))
  const matches=[]
  for(const t of drivers.filter(t=>t.driverId===u&&!t.busy))for(const c of cargo){
    const m=match(t,c)
    if(m)matches.push({tripId:t.id,cargoId:c.id,score:m.score,extra:m.extra,route:m.route,peak:m.peak,parts:m.parts,economics:m.economics})
  }
  matches.sort((a,b)=>b.score-a.score||a.cargoId-b.cargoId)
  const gps=all(`SELECT b.id bookingId,b.driverName,l.lat,l.lon,l.createdAt FROM bookings b JOIN locations l ON l.id=(SELECT id FROM locations WHERE bookingId=b.id ORDER BY id DESC LIMIT 1) WHERE b.status='transit' AND (b.ownerId=? OR b.driverId=?)`,u,u)
  res.json({cargo,drivers,gps,matches,checks:all('SELECT id,status,reason,createdAt FROM driver_checks WHERE driverId=? ORDER BY id DESC',u),documents:all("SELECT id,kind,vehicleId FROM documents WHERE userId=? AND kind IN ('identity','vehicle') ORDER BY id DESC",u),vehicles:all('SELECT * FROM vehicles WHERE driverId=? ORDER BY id DESC',u),
    offers:all('SELECT o.*,u.name driverName FROM offers o JOIN cargo c ON c.id=o.cargoId JOIN users u ON u.id=o.driverId WHERE o.driverId=? OR c.ownerId=? ORDER BY o.id DESC',u,u).map(o=>({...o,status:o.expiredAt?'expired':o.status})),
    bookings:all('SELECT b.*,c.cargoType,c.origin,c.destination,c.pickupDate,c.deliveryDeadline FROM bookings b JOIN cargo c ON c.id=b.cargoId WHERE b.ownerId=? OR b.driverId=? ORDER BY b.id DESC',u,u),
    favorites:all('SELECT cargoId FROM favorites WHERE userId=?',u).map(x=>x.cargoId),
    ledger:all('SELECT * FROM ledger WHERE userId=? ORDER BY id DESC',u),
    notifications:all('SELECT * FROM notifications WHERE userId=? ORDER BY id DESC LIMIT 100',u),
    tickets:all('SELECT * FROM tickets WHERE userId=? ORDER BY id DESC',u)})
})
app.post('/api/notifications/read',(req,res)=>{run('UPDATE notifications SET seen=1 WHERE userId=?',req.user.id);res.sendStatus(204)})
app.post('/api/support',(req,res)=>{run('INSERT INTO tickets(userId,body) VALUES(?,?)',req.user.id,str(req.body.body,3,1000));res.sendStatus(201)})
app.get('/api/admin',(req,res)=>{
  role(req,'admin');res.json({users:all('SELECT id,name,role,region FROM users ORDER BY id'),checks:all('SELECT c.*,u.name FROM driver_checks c JOIN users u ON u.id=c.driverId ORDER BY c.id DESC'),tickets:all('SELECT t.*,d.bookingId FROM tickets t LEFT JOIN dispute_cases d ON d.ticketId=t.id ORDER BY t.id DESC'),audit:all('SELECT * FROM audit ORDER BY id DESC LIMIT 200'),commission:one("SELECT coalesce(sum(amount),0) n FROM ledger WHERE kind='commission'").n})
})
app.put('/api/admin/tickets/:id',(req,res)=>{role(req,'admin');must(one('SELECT id FROM tickets WHERE id=?',req.params.id));transaction(()=>{const d=one('SELECT * FROM dispute_cases WHERE ticketId=?',req.params.id);if(d){const b=one('SELECT * FROM bookings WHERE id=?',d.bookingId);if(b.status==='disputed'){run('UPDATE bookings SET status=? WHERE id=?',d.previousStatus,b.id);run('INSERT INTO events(bookingId,actorId,status) VALUES(?,?,?)',b.id,req.user.id,d.previousStatus);for(const u of [b.ownerId,b.driverId])notify(u,'Nizo yopildi · Buyurtma #'+b.id);log(req.user.id,'dispute_resolved',b.id)}}run("UPDATE tickets SET status='closed' WHERE id=?",req.params.id)});res.sendStatus(204)})
app.use('/api',(req,res)=>res.status(404).json({error:'Manzil topilmadi.'}))
app.use(express.static(resolve(root,'frontend/dist'),{setHeaders:res=>res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiles.openfreemap.org; media-src 'self'; font-src 'self'; connect-src 'self' https://tiles.openfreemap.org; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")}))
app.use((err,req,res,next)=>{
  if(res.headersSent)return next(err)
  const status=Number.isInteger(err.status)&&err.status>=400&&err.status<600?err.status:500
  if(status===500)console.error(err)
  res.status(status).json({error:status===500?'Server xatosi.':err.type==='entity.parse.failed'?'JSON formati noto‘g‘ri.':err.message})
})
const port=Number(process.env.PORT||4000),host=process.env.QY_BIND_HOST||'127.0.0.1'
const server=app.listen(port,host,()=>{console.log('TRUCKORA http://'+host+':'+server.address().port);process.send?.('ready')})
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{server.close(()=>{db.close();process.exit(0)});server.closeIdleConnections()})
