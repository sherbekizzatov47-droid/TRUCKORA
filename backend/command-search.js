import { all, db, run, transaction } from './db.js'
import { str } from './common.js'
import { localDay } from '../frontend/src/data/places.js'

export const fold = text => String(text ?? '').normalize('NFKC').toLocaleLowerCase().replace(/[‘’ʻʼ`]/g,"'")
db.function('truckora_search_text',{deterministic:true},fold)
const pages=[
  ['Ish stoli','/'],['Yuklar bozori','/yuklar'],['Transport va safarlar','/haydovchilar'],
  ['Buyurtmalar va tashuvlar','/buyurtmalar'],['Xarita','/xarita'],['SmartLoad va Radar','/reja'],
  ['SmartPrice va ProfitMax','/intelligence'],['Hisob daftari','/hamyon'],['Sozlamalar','/profil'],
  ['Bildirishnomalar','/xabarlar'],['Mahalliy Copilot','/yordamchi'],
  ['Kompaniya','/kompaniya'],['Moliya va hisobotlar','/moliya']
]
const record=(kind,title,detail,url)=>({kind,title,detail,url})
const contains=field=>'instr(truckora_search_text('+field+'),?)>0'
const join=(...fields)=>fields.join("||' '||")
const forCargo="(c.ownerId=? OR (c.status='open' AND c.pickupDate>=?) OR EXISTS(SELECT 1 FROM offers o WHERE o.cargoId=c.id AND o.driverId=?))"

export function searchRecords(user,text){
  const needle=fold(str(text,0,100)),id=user.id,today=localDay()
  const nav=(user.role==='admin'?[...pages,['Administrator','/admin']]:pages)
    .filter(([title])=>fold(title).includes(needle))
    .map(([title,path])=>record('Sahifa',title,'',path))
  if(!needle) return nav
  const cargo=all('SELECT c.id,c.cargoType,c.origin,c.destination,c.status FROM cargo c WHERE '+forCargo+' AND '+contains(join('c.id','c.cargoType','c.category','c.origin','c.destination'))+' ORDER BY c.id DESC LIMIT 5',id,today,id,needle)
    .map(c=>record('Yuk',c.cargoType,c.origin+' → '+c.destination,'/yuklar?cargo='+c.id))
  const trips=all('SELECT t.id,t.currentCity,t.returnCity,t.departureDate,u.name,v.vehicle FROM trips t JOIN vehicles v ON v.id=t.vehicleId JOIN users u ON u.id=v.driverId WHERE (t.departureDate>=? OR v.driverId=?) AND '+contains(join('t.currentCity','t.returnCity','u.name','v.vehicle'))+' ORDER BY t.departureDate,t.id DESC LIMIT 5',today,id,needle)
    .map(t=>record('Haydovchi va safar',t.name+' · '+t.vehicle,t.currentCity+' → '+t.returnCity+' · '+t.departureDate,'/xarita?driver='+t.id))
  const vehicles=all('SELECT id,plate,vehicle,capacityKg FROM vehicles WHERE driverId=? AND '+contains(join('plate','vehicle'))+' ORDER BY id DESC LIMIT 4',id,needle)
    .map(v=>record('Transport',v.plate,v.vehicle+' · '+v.capacityKg+' kg','/haydovchilar'))
  const bookings=all('SELECT b.id,c.cargoType,b.status,c.origin,c.destination FROM bookings b JOIN cargo c ON c.id=b.cargoId WHERE (b.ownerId=? OR b.driverId=?) AND '+contains(join("'TR-'||b.id","'Shartnoma PDF'",'c.cargoType','b.status','b.ownerName','b.driverName','c.origin','c.destination'))+' ORDER BY b.id DESC LIMIT 5',id,id,needle)
    .map(b=>record('Buyurtma va shartnoma','TR-'+b.id+' · '+b.cargoType,b.origin+' → '+b.destination,'/buyurtmalar/'+b.id))
  const messages=all('SELECT m.body,m.bookingId,m.createdAt FROM messages m JOIN bookings b ON b.id=m.bookingId WHERE (b.ownerId=? OR b.driverId=?) AND '+contains('m.body')+' ORDER BY m.id DESC LIMIT 5',id,id,needle)
    .map(m=>record('Shaxsiy xabar',m.body.slice(0,110),'TR-'+m.bookingId+' · '+m.createdAt+' UTC','/buyurtmalar/'+m.bookingId))
  const companies=all('SELECT c.id,c.name,c.region FROM company_members m JOIN companies c ON c.id=m.companyId WHERE m.userId=? AND m.active=1 AND '+contains(join('c.name','c.region'))+' ORDER BY c.id DESC LIMIT 4',id,needle)
    .map(c=>record('Kompaniya',c.name,c.region,'/kompaniya?company='+c.id))
  const clients=all("SELECT cl.name,c.id,c.name companyName FROM company_clients cl JOIN companies c ON c.id=cl.companyId JOIN company_members m ON m.companyId=c.id AND m.userId=? AND m.active=1 AND m.role IN ('owner','manager','dispatcher','accountant') WHERE "+contains('cl.name')+" ORDER BY cl.name LIMIT 4",id,needle)
    .map(c=>record('Kompaniya mijozi',c.name,c.companyName,'/kompaniya?company='+c.id))
  return [...nav,...cargo,...trips,...vehicles,...bookings,...messages,...companies,...clients]
}
export function commandSearch(app){
  app.get('/api/search',(req,res)=>{
    const q=str(req.query.q??'',0,100)
    res.json({results:searchRecords(req.user,q),recent:all('SELECT phrase FROM search_history WHERE userId=? ORDER BY id DESC LIMIT 8',req.user.id).map(x=>x.phrase)})
  })
  app.post('/api/search/history',(req,res)=>{
    const text=str(req.body?.query,1,100)
    transaction(()=>{
      run('DELETE FROM search_history WHERE userId=? AND phrase=?',req.user.id,text)
      run('INSERT INTO search_history(userId,phrase) VALUES(?,?)',req.user.id,text)
      run('DELETE FROM search_history WHERE userId=? AND id NOT IN(SELECT id FROM search_history WHERE userId=? ORDER BY id DESC LIMIT 8)',req.user.id,req.user.id)
    })
    res.sendStatus(204)
  })
  app.delete('/api/search/history',(req,res)=>{run('DELETE FROM search_history WHERE userId=?',req.user.id);res.sendStatus(204)})
}
