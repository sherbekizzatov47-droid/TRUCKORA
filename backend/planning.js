import {resolve} from 'node:path'
import PDFDocument from 'pdfkit'
import {all, one, run, root} from './db.js'
import {str, number, city, must, fail} from './common.js'
import {routingEstimate} from './route-service.js'
import {inspectLoad} from '../frontend/src/features/analytics/packing.js'

function manifest(input) {
  const {trailer,types,positions}=input||{}
  try { inspectLoad(trailer,types,positions) } catch(error){ fail(400,error.message) }
  const dims={length:trailer.length,width:trailer.width,height:trailer.height,capacity:trailer.capacity}
  const items=types.map(({name,kind,x,y,z,kg,count,rotate})=>({name:name.trim(),kind,x,y,z,kg,count,rotate}))
  return {trailer:dims,types:items,positions}
}
const owned=(id,user)=>must(one('SELECT * FROM loading_plans WHERE id=? AND ownerId=?',id,user))
function validateStops(stops){
  if(!Array.isArray(stops)||stops.length<2||stops.length>8||new Set(stops).size!==stops.length)fail(400,'2–8 ta turli shaharni tanlang.')
  stops.forEach(city)
}
export function planning(app) {
  app.post('/api/route-estimate',async(req,res)=>{
    validateStops(req.body.stops)
    res.json(await routingEstimate(req.body.stops))
  })
  app.get('/api/loading-plans',(req,res)=>res.json(all('SELECT id,title,revision,updatedAt FROM loading_plans WHERE ownerId=? ORDER BY id DESC',req.user.id)))
  app.get('/api/loading-plans/:id',(req,res)=>{
    const {id,title,revision,manifest:raw}=owned(req.params.id,req.user.id)
    res.json({id,title,revision,manifest:JSON.parse(raw)})
  })
  app.post('/api/loading-plans',(req,res)=>{
    const title=str(req.body.title,1,100),raw=JSON.stringify(manifest(req.body.manifest))
    const id=Number(run('INSERT INTO loading_plans(ownerId,title,manifest) VALUES(?,?,?)',req.user.id,title,raw).lastInsertRowid)
    res.status(201).json({id,title,revision:1})
  })
  app.put('/api/loading-plans/:id',(req,res)=>{
    const p=owned(req.params.id,req.user.id),revision=number(req.body.revision,1,1e12,true)
    const title=str(req.body.title,1,100),raw=JSON.stringify(manifest(req.body.manifest))
    if(!run('UPDATE loading_plans SET manifest=?,title=?,revision=revision+1,updatedAt=CURRENT_TIMESTAMP WHERE id=? AND ownerId=? AND revision=?',raw,title,p.id,req.user.id,revision).changes)
      fail(409,'Reja boshqa oynada o‘zgargan. Yangilangan nusxani oching yoki yangi nusxa saqlang.')
    res.json({id:p.id,title,revision:revision+1})
  })
  app.delete('/api/loading-plans/:id',(req,res)=>{
    const p=owned(req.params.id,req.user.id)
    run('DELETE FROM loading_plans WHERE id=? AND ownerId=?',p.id,req.user.id)
    res.sendStatus(204)
  })
  app.get('/api/loading-plans/:id/report.pdf',(req,res)=>{
    const p=owned(req.params.id,req.user.id),{trailer,types,positions}=JSON.parse(p.manifest)
    const r=inspectLoad(trailer,types,positions)
    res.attachment('Truckora-Load-'+p.id+'.pdf')
    const doc=new PDFDocument({size:'A4',margin:45,font:resolve(root,'backend/assets/DejaVuSans.ttf')})
    doc.pipe(res)
    doc.fillColor('#173f35').fontSize(22).text('TRUCKORA · Yuklash rejasi').moveDown(.4)
    doc.fontSize(14).text(p.title).fontSize(10).fillColor('#234135').text('Reja #'+p.id+' · tahrir '+p.revision+' · '+p.updatedAt+' UTC')
    doc.moveDown().text('Kuzov: '+trailer.length+' × '+trailer.width+' × '+trailer.height+' m · '+trailer.capacity+' kg')
    doc.text('Joylashtirildi: '+r.loaded+' / '+r.requested+' · '+r.kg+' kg · '+r.volume.toFixed(2)+' m³')
    doc.text('Qoldiq: '+r.remainingKg+' kg · '+r.remaining.toFixed(2)+' m³')
    if(r.center)doc.text('Taxminiy og‘irlik markazi (X / Y / Z): '+[r.center.x,r.center.y,r.center.z].map(v=>v.toFixed(2)).join(' / ')+' m · har bir o‘ram bir xil zichlikda deb olinadi.')
    doc.moveDown().text('Koordinatalar kuzovning old chap pastki burchagidan, metrda. Mahkamlash va o‘q yuklamasi alohida tekshiriladi.')
    doc.moveDown().fontSize(12).text('Yuklash ketma-ketligi').fontSize(9)
    positions.forEach(([type,unit,x,y,z,turn],i)=>doc.text((i+1)+'. '+types[type].name+' #'+(unit+1)+'   x '+x+' · y '+y+' · z '+z+' m   '+(turn?'90°':'0°')+'   '+types[type].kg+' kg'))
    doc.end()
  })
  app.get('/api/saved-routes',(req,res)=>{
    res.json(all('SELECT id,title,stops,consumption,fuelPrice,createdAt FROM saved_routes WHERE ownerId=? ORDER BY id DESC',req.user.id)
      .map(r=>({...r,stops:JSON.parse(r.stops)})))
  })
  app.post('/api/saved-routes',(req,res)=>{
    const {stops,consumption,fuelPrice}=req.body,title=str(req.body.title,1,100)
    validateStops(stops)
    const id=Number(run('INSERT INTO saved_routes(ownerId,title,stops,consumption,fuelPrice) VALUES(?,?,?,?,?)',
      req.user.id,title,JSON.stringify(stops),number(consumption,1,100),number(fuelPrice,1,1000000,true)).lastInsertRowid)
    res.status(201).json({id})
  })
  app.delete('/api/saved-routes/:id',(req,res)=>{
    if(!run('DELETE FROM saved_routes WHERE id=? AND ownerId=?',req.params.id,req.user.id).changes)fail(404,'Yo‘nalish topilmadi.')
    res.sendStatus(204)
  })
}
