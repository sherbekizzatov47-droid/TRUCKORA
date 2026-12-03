import {createHmac} from 'node:crypto'
import {autoLoad} from '../frontend/src/features/analytics/packing.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {mkdtempSync,rmSync,readFileSync,existsSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {localDay,vehicles} from '../frontend/src/data/places.js'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
async function port(){const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const p=s.address().port;await new Promise(ok=>s.close(ok));return p}
test('Release API over a real local network and on-disk SQLite',async t=>{
  const dir=mkdtempSync(resolve(tmpdir(),'truckora-api-')),dbPath=resolve(dir,'testing.sqlite'),p=await port(),web=await port(),url='http://127.0.0.1:'+web
  const env={...process.env,PORT:String(p),FRONTEND_PORT:String(web),TRUCKORA_RUNTIME:dir,TRUCKORA_DB:dbPath,QY_LOCAL_ADMIN_EMAIL:'ops@test.invalid',QY_LOCAL_ADMIN_PASSWORD:'local-only-admin-testing',NODE_ENV:'test',COOKIE_SECURE:'false'}
  let child,logs=''
  async function start(){
    logs='';child=spawn(process.execPath,['scripts/start.mjs'],{cwd:root,env});child.stdout.on('data',x=>logs+=x);child.stderr.on('data',x=>logs+=x)
    for(let n=0;n<200;n++){if(child.exitCode!==null)throw Error(logs);if(logs.includes('TRUCKORA ready'))return;await new Promise(ok=>setTimeout(ok,45))}throw Error(logs||'Startup timeout')
  }
  async function stop(){if(!child||child.exitCode!==null||child.signalCode)return;const exited=once(child,'exit');child.kill('SIGTERM');await exited}
  t.after(async()=>{await stop();rmSync(dir,{recursive:true,force:true})})
  await start()
  function client(){
    return {cookie:'',async call(method,path,body,expected=200){
      const headers={Cookie:this.cookie};if(method!=='GET')headers['Content-Type']='application/json'
      const r=await fetch(url+'/api'+path,{method,headers,body:method==='GET'?undefined:JSON.stringify(body??{})})
      const type=r.headers.get('content-type')||'',v=type.includes('json')?await r.json():type.includes('pdf')?Buffer.from(await r.arrayBuffer()):await r.text()
      assert.equal(r.status,expected,method+' '+path+' '+(Buffer.isBuffer(v)?'PDF':JSON.stringify(v)))
      if(r.headers.has('set-cookie'))this.cookie=r.headers.get('set-cookie').split(';')[0]
      return v
    }}
  }
  const owner=client(),driver=client(),rival=client(),stranger=client(),admin=client(),anon=client()
  const pass='truckora-test-password12', date=localDay(2)
  const account=(role,tag)=>({name:tag+' Test',phone:'+998901234567',email:tag+'@test.invalid',role,password:pass,confirm:pass,terms:true})
  async function register(c,role,tag){
    const r=await c.call('POST','/register',account(role,tag),201)
    await c.call('PUT','/profile',{...r.user,region:'Samarqand',organization:role==='business'?'Test company':''})
  }
  const cargo={cargoType:'Paxta tolasi',category:'Sanoat',description:'Quruq saqlash',weightKg:3400,volume:9,origin:'Samarqand',destination:'Toshkent',pickupDate:date,deliveryDeadline:localDay(3),requiredVehicle:vehicles[0],offeredPriceUZS:1750000,status:'open'}
  const trip={currentCity:cargo.origin,returnCity:cargo.destination,departureDate:date,start:'05:00',end:'22:15',availableKg:8000,availableVolume:20}
  let cid,bid,oid,tid,rt,adminId
  await t.test('schema, auth, validation, login/logout and session cookie',async()=>{
    assert.equal((await anon.call('GET','/health')).schema,11)
    const d=new DatabaseSync(dbPath,{readOnly:true});assert.equal(d.prepare('PRAGMA integrity_check').get().integrity_check,'ok');d.close()
    await anon.call('GET','/workspace',null,401)
    await anon.call('POST','/register',account('admin','bad'),400)
    await anon.call('POST','/register',{...account('owner','bad'),terms:false},400)
    await anon.call('POST','/register',{...account('owner','bad'),confirm:'mismatch'},400)
    await register(owner,'owner','Owner')
    await anon.call('POST','/register',account('owner','owner'),409)
    await owner.call('POST','/logout',{},204)
    await owner.call('GET','/me',null,401)
    await anon.call('POST','/login',{login:'owner@test.invalid',password:'wrong'},401)
    await owner.call('POST','/login',{login:'OWNER@test.invalid',password:pass,remember:true})
    assert.equal((await owner.call('GET','/session')).user.role,'owner')
    await register(driver,'driver','Driver');await register(rival,'driver','Rival');await register(stranger,'business','Company')
    await admin.call('POST','/login',{login:'admin',password:env.QY_LOCAL_ADMIN_PASSWORD});adminId=(await admin.call('GET','/me')).id
    await stranger.call('GET','/admin',null,403)
    const csrf=await fetch(url+'/api/logout',{method:'POST',headers:{origin:'https://foreign.invalid',cookie:owner.cookie,'content-type':'application/json'},body:'{}'});assert.equal(csrf.status,403)
  })
  await t.test('cargo CRUD, visibility, ownership, favorites and input constraints',async()=>{
    cid=(await owner.call('POST','/cargo',cargo,201)).id
    const other=(await owner.call('POST','/cargo',{...cargo,status:'draft'},201)).id
    assert.ok(!(await stranger.call('GET','/workspace')).cargo.some(c=>c.id===other))
    await owner.call('PUT','/cargo/'+other,{...cargo,cargoType:'Revised'})
    assert.ok((await stranger.call('GET','/workspace')).cargo.some(c=>c.id===other))
    await driver.call('PUT','/cargo/'+other+'/favorite',{saved:true},204)
    assert.ok((await driver.call('GET','/workspace')).favorites.includes(other))
    await stranger.call('PUT','/cargo/'+other,cargo,404);await stranger.call('DELETE','/cargo/'+other,{},404)
    await owner.call('DELETE','/cargo/'+other,{},204)
    assert.ok(!(await driver.call('GET','/workspace')).favorites.includes(other))
    await driver.call('POST','/cargo',cargo,403);await owner.call('POST','/cargo',{...cargo,weightKg:-1},400)
    await owner.call('POST','/cargo',{...cargo,deliveryDeadline:'2020-02-31'},400)
  })
  async function makeTrip(c,plate){
    const vehicle={plate,vehicle:vehicles[0],capacityKg:9000,volume:30}
    const id=(await c.call('POST','/vehicles',vehicle,201)).id
    await c.call('POST','/vehicles',vehicle,409)
    await c.call('POST','/trips',{...trip,vehicleId:id,availableVolume:31},400)
    return (await c.call('POST','/trips',{...trip,vehicleId:id},201)).id
  }
  await t.test('vehicles, return trips and compatibility checks',async()=>{
    tid=await makeTrip(driver,'01TEST11');rt=await makeTrip(rival,'01TEST22')
    assert.ok((await driver.call('GET','/workspace')).matches.some(m=>m.cargoId===cid&&m.tripId===tid&&m.score>0))
    const tooBig=(await owner.call('POST','/cargo',{...cargo,volume:25},201)).id
    assert.ok(!(await driver.call('GET','/workspace')).matches.some(m=>m.cargoId===tooBig))
    await driver.call('POST','/cargo/'+tooBig+'/offers',{tripId:tid,amount:100},409)
  })
  await t.test('bidding, edits, withdrawal, rejection, competing and simultaneous acceptance',async()=>{
    const path='/cargo/'+cid+'/offers'
    await owner.call('POST',path,{tripId:tid,amount:100},403)
    await driver.call('POST',path,{tripId:rt,amount:100},404)
    const old=(await driver.call('POST',path,{tripId:tid,amount:1000000},201)).id
    await driver.call('PUT','/offers/'+old,{action:'withdraw'},204)
    const lost=(await rival.call('POST',path,{tripId:rt,amount:1450000},201)).id
    await owner.call('PUT','/offers/'+lost,{action:'reject'},204)
    oid=(await driver.call('POST',path,{tripId:tid,amount:1300000},201)).id
    await driver.call('PUT','/offers/'+oid,{action:'edit',amount:1500001},204)
    await driver.call('POST',path,{tripId:tid,amount:100},409)
    const competing=(await rival.call('POST',path,{tripId:rt,amount:1600000},201)).id
    await stranger.call('POST','/offers/'+oid+'/accept',{},404)
    await owner.call('POST','/offers/'+oid+'/accept',{expectedAmount:1300000},409)
    const race=await Promise.all([1,2].map(()=>fetch(url+'/api/offers/'+oid+'/accept',{method:'POST',headers:{'content-type':'application/json',cookie:owner.cookie},body:JSON.stringify({expectedAmount:1500001})})))
    assert.deepEqual(race.map(r=>r.status).sort(),[201,409]);bid=(await race.find(r=>r.status===201).json()).id
    assert.equal((await rival.call('GET','/workspace')).offers.find(o=>o.id===competing).status,'rejected')
    assert.equal((await owner.call('GET','/workspace')).bookings.length,1)
  })
  const path=()=>'/bookings/'+bid
  await t.test('private PDF, chat, role isolation and status guards',async()=>{
    const pdf=await driver.call('GET',path()+'/contract.pdf');assert.equal(pdf.subarray(0,4).toString(),'%PDF')
    for(const route of [path(),path()+'/contract.pdf'])await stranger.call('GET',route,null,404)
    await stranger.call('POST',path()+'/messages',{body:'hi'},404)
    await driver.call('POST',path()+'/messages',{body:'Omborga keldim'},201)
    await owner.call('POST',path()+'/messages',{body:'Qabul qilindi'},201)
    assert.equal((await driver.call('GET',path())).messages.length,2)
    await driver.call('POST',path()+'/code',{stage:'pickup'},403)
    await driver.call('POST',path()+'/status',{status:'completed'},409)
    await owner.call('POST',path()+'/status',{status:'pickup'},403)
    await driver.call('POST',path()+'/reviews',{stars:5},409)
  })
  await t.test('code limits, pickup, GPS, delivery, completion, reviews and balanced ledger',async()=>{
    const code=()=>owner.call('POST',path()+'/code',{stage:'pickup'})
    const first=await code(),bad=first.code==='123456'?'123457':'123456'
    assert.match(first.qr,/^data:image\/png/)
    for(let n=0;n<5;n++)await driver.call('POST',path()+'/status',{status:'pickup',code:bad},400)
    await driver.call('POST',path()+'/status',{status:'pickup',code:first.code},409)
    const second=await code()
    await driver.call('POST',path()+'/status',{status:'pickup',code:second.code})
    await driver.call('POST',path()+'/status',{status:'pickup',code:second.code},409)
    await driver.call('POST',path()+'/status',{status:'transit'})
    await driver.call('POST',path()+'/location',{lat:39.65,lon:66.96},201)
    const delivery=await owner.call('POST',path()+'/code',{stage:'delivered'})
    await driver.call('POST',path()+'/status',{status:'delivered',code:delivery.code})
    await driver.call('POST',path()+'/status',{status:'completed'},403)
    await owner.call('POST',path()+'/status',{status:'completed'})
    await owner.call('POST',path()+'/status',{status:'completed'},409)
    await owner.call('POST',path()+'/reviews',{stars:5,body:'Vaqtida'},201)
    await driver.call('POST',path()+'/reviews',{stars:4,body:'Yaxshi'},201)
    await driver.call('POST',path()+'/reviews',{stars:4},409)
    const d=new DatabaseSync(dbPath,{readOnly:true});const ledger=d.prepare('SELECT count(*) n,sum(amount) total FROM ledger').get();assert.equal(ledger.n,3);assert.equal(ledger.total,0);d.close()
    assert.equal((await driver.call('GET','/workspace')).ledger[0].amount,1425001)
    assert.equal((await admin.call('GET','/admin')).commission,75000)
  })
  await t.test('support, notifications, admin, profile and credential change',async()=>{
    await driver.call('POST','/support',{body:'Test ticket'},201)
    const items=await admin.call('GET','/admin'),ticket=items.tickets[0]
    await stranger.call('PUT','/admin/tickets/'+ticket.id,{},403)
    await admin.call('PUT','/admin/tickets/'+ticket.id,{},204)
    assert.equal((await driver.call('GET','/workspace')).tickets[0].status,'closed')
    await driver.call('POST','/notifications/read',{},204)
    assert.ok((await driver.call('GET','/workspace')).notifications.every(n=>n.seen))
    const c2=client();await c2.call('POST','/login',{login:'company@test.invalid',password:pass})
    await stranger.call('PUT','/password',{current:pass,password:'a-new-long-password'})
    await c2.call('GET','/me',null,401)
    await stranger.call('PUT','/profile',{name:'Company Updated',phone:'+998901234565',region:'Buxoro',organization:'Atlas'})
  })
  await t.test('private images, verification decisions, cancellations and dispute resolution',async()=>{
    // A valid two-by-two PNG produced from the browser test fixture.
    const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGN42JUCRAwQCgA0pgc9qBtnGAAAAABJRU5ErkJggg==','base64')
    async function image(c,path,body,expected){
      const r=await fetch(url+'/api'+path,{method:body?'POST':'GET',headers:{Cookie:c.cookie,...(body?{'Content-Type':'image/png'}:{})},body})
      assert.equal(r.status,expected,path);return r
    }
    const car=(await driver.call('GET','/workspace')).vehicles[0],user=(await driver.call('GET','/me')).id
    await image(driver,'/images/identity/'+user,Buffer.from('invalid'),400)
    const ident=(await (await image(driver,'/images/identity/'+user,png,201)).json()).id
    const doc=(await (await image(driver,'/images/vehicle/'+car.id,png,201)).json()).id
    await image(stranger,'/images/'+ident,null,404);await image(admin,'/images/'+ident,null,200)
    const verify=async()=>driver.call('POST','/driver-checks',{identityDoc:ident,vehicleDoc:doc},201)
    let req=await verify();await admin.call('PUT','/admin/driver-checks/'+req.id,{status:'rejected',reason:'Yangilang'},204)
    req=await verify();await admin.call('PUT','/admin/driver-checks/'+req.id,{status:'approved'},204)
    assert.ok((await owner.call('GET','/workspace')).drivers.find(t=>t.id===tid).verified)
    async function another(){
      const c=(await owner.call('POST','/cargo',{...cargo,cargoType:'Qo‘shimcha yuk'},201)).id
      const o=(await driver.call('POST','/cargo/'+c+'/offers',{tripId:tid,amount:400000},201)).id
      return (await owner.call('POST','/offers/'+o+'/accept',{expectedAmount:400000},201)).id
    }
    const cancelled='/bookings/'+await another()
    await driver.call('POST',cancelled+'/status',{status:'cancelled'})
    await owner.call('POST',cancelled+'/status',{status:'completed'},409)
    const secondId=await another(),second='/bookings/'+secondId
    const expired=await owner.call('POST',second+'/code',{stage:'pickup'})
    const d=new DatabaseSync(dbPath);d.prepare('UPDATE verification SET expires=0 WHERE bookingId=?').run(secondId);d.close()
    await driver.call('POST',second+'/status',{status:'pickup',code:expired.code},409)
    const code=await owner.call('POST',second+'/code',{stage:'pickup'})
    await driver.call('POST',second+'/status',{status:'pickup',code:code.code})
    await owner.call('POST',second+'/status',{status:'disputed',reason:'Tasdiqlash kerak'})
    await driver.call('POST',second+'/status',{status:'transit'},409)
    const ticket=(await admin.call('GET','/admin')).tickets.find(t=>t.bookingId===secondId)
    await admin.call('PUT','/admin/tickets/'+ticket.id,{},204)
    assert.equal((await owner.call('GET',second)).status,'pickup')
    await driver.call('POST',second+'/status',{status:'transit'})
    const proof=(await (await image(driver,'/images/delivery/'+secondId,png,201)).json()).id
    await image(owner,'/images/'+proof,null,200);await image(stranger,'/images/'+proof,null,404)
    assert.equal((await owner.call('GET',second)).proof,proof)
  })
  await t.test('company membership and tenant isolation, Copilot confirmation and private command search',async()=>{
    const tenant=(await stranger.call('POST','/companies',{name:'Atlas Team',region:'Buxoro'},201)).id
    const tenantPath='/companies/'+tenant
    await owner.call('GET',tenantPath,null,404)
    const invite=await stranger.call('POST',tenantPath+'/invitations',{email:'rival@test.invalid',role:'driver'},201)
    await rival.call('POST','/companies/join',{code:invite.code})
    assert.ok((await rival.call('GET','/companies')).some(c=>c.id===tenant))
    await rival.call('POST',tenantPath+'/departments',{name:'Dispatch'},403)
    const vehicle=(await rival.call('GET','/workspace')).vehicles[0]
    const fleetId=(await rival.call('POST',tenantPath+'/fleet',{vehicleId:vehicle.id,mileage:100},201)).id
    await stranger.call('POST',tenantPath+'/fuel',{fleetId,day:localDay(),mileage:120,liters:10,expense:120000},201)
    const job={title:'Cotton dispatch',origin:'Samarqand',destination:'Toshkent',vehicle:vehicles[0],weightKg:2000,volume:5,price:2500000}
    const jobId=(await stranger.call('POST',tenantPath+'/jobs',job,201)).id
    const period={startsAt:localDay(8)+'T06:00',endsAt:localDay(8)+'T22:00'}
    const suggestions=await stranger.call('POST',tenantPath+'/recommendations',{jobId,...period})
    assert.ok(suggestions[0].km>0);assert.equal(suggestions[0].fuelMargin,job.price-Math.round(suggestions[0].km*30*12000/100))
    const assign={jobId,...period,fleetId,driverId:vehicle.driverId}
    await stranger.call('POST',tenantPath+'/assignments',assign,201)
    const secondJob=(await stranger.call('POST',tenantPath+'/jobs',job,201)).id
    await stranger.call('POST',tenantPath+'/assignments',{...assign,jobId:secondJob},409)
    const {status,...args}=cargo
    args.cargoType='Private cotton draft'
    const request={question:'Yuk qoralamasi',tool:'draftCargo',args}
    await driver.call('POST','/copilot/ask',request,403)
    const {threadId,turn}=await owner.call('POST','/copilot/ask',request,201)
    assert.equal(turn.state,'pending')
    await rival.call('GET','/copilot/threads/'+threadId,null,404)
    const decision='/copilot/actions/'+turn.actionId
    await rival.call('POST',decision,{decision:'confirm'},404)
    const committed=await owner.call('POST',decision,{decision:'confirm'})
    assert.equal(committed.state,'confirmed')
    assert.deepEqual(await owner.call('POST',decision,{decision:'confirm'}),committed)
    assert.ok((await owner.call('GET','/search?q=Private%20cotton')).results.some(r=>r.title===args.cargoType))
    assert.equal((await stranger.call('GET','/search?q=Private%20cotton')).results.length,0)
  })
  await t.test('transport limits, mixed load storage, optimistic revision, private PDF, route estimates',async()=>{
    await driver.call('POST','/vehicles',{plate:'99XXX999',vehicle:vehicles[0],capacityKg:99996,volume:1000},400)
    const trailer={length:8,width:2.4,height:2.6,capacity:5000}
    const types=[{name:'Small',kind:'box',x:1,y:.8,z:1,kg:200,count:2,rotate:false},{name:'Pallet',kind:'pallet',x:1.2,y:.8,z:1,kg:350,count:3,rotate:true}]
    const manifest={trailer,types,positions:autoLoad(trailer,types)}
    assert.equal(manifest.positions.length,5)
    const plan={title:'Mixed freight',manifest}
    const saved=await owner.call('POST','/loading-plans',plan,201),base='/loading-plans/'+saved.id
    await stranger.call('GET',base,null,404)
    assert.deepEqual((await owner.call('GET',base)).manifest,manifest)
    assert.equal((await owner.call('PUT',base,{...plan,revision:1})).revision,2)
    await owner.call('PUT',base,{...plan,revision:1},409)
    assert.equal((await owner.call('GET',base+'/report.pdf')).subarray(0,4).toString(),'%PDF')
    assert.ok((await owner.call('POST','/route-estimate',{stops:['Samarqand','Jizzax','Toshkent']})).km>0)
  })
  await t.test('simulated wallet and entitlement, staff access, chat files, read receipts and preferences',async()=>{
    const before=await driver.call('GET','/finance')
    const request={kind:'withdraw',amount:10000,reason:'Local test',requestKey:'release-withdraw-1'}
    const r=await driver.call('POST','/finance/requests',request,201)
    assert.equal((await driver.call('POST','/finance/requests',request,201)).id,r.id)
    await stranger.call('PUT','/finance/admin/requests/'+r.id,{status:'approved',reviewNote:'OK for test'},403)
    await admin.call('PUT','/finance/admin/requests/'+r.id,{status:'approved',reviewNote:'OK for test'})
    assert.equal((await driver.call('GET','/finance')).wallet.balance,before.wallet.balance-10000)
    await driver.call('POST','/finance/subscriptions',{plan:'driver_pro',confirm:true,requestKey:'release-driver-pro'},201)
    assert.equal((await driver.call('GET','/finance')).membership.plan,'driver_pro')
    await stranger.call('GET','/operator',null,403)
    await admin.call('PUT','/operator/staff',{email:'company@test.invalid',permission:'regional',region:'Buxoro'},204)
    assert.equal((await stranger.call('GET','/operator')).permission,'regional')
    await owner.call('PUT','/preferences',{chat:false,market:true,operations:true},204)
    const count=(await owner.call('GET','/workspace')).notifications.length
    const msg=await driver.call('POST',path()+'/messages',{body:'Attached receipt'},201)
    const pdf=await owner.call('GET',path()+'/contract.pdf')
    const file=await fetch(url+'/api'+path()+'/files?name=contract.pdf&replyTo='+msg.id,{method:'POST',headers:{cookie:driver.cookie,'content-type':'application/pdf'},body:pdf})
    assert.equal(file.status,201)
    const link=path()+'/files/'+(await file.json()).id
    assert.deepEqual(await owner.call('GET',link),pdf)
    await stranger.call('GET',link,null,404)
    await owner.call('POST',path()+'/receipts',{visible:true,last:msg.id},204)
    assert.ok((await driver.call('GET',path())).messages.find(m=>m.id===msg.id).readAt)
    assert.equal((await owner.call('GET','/workspace')).notifications.length,count)
  })
  await t.test('TOTP enrollment, one-use backup code and session revocation',async()=>{
    const setup=await rival.call('POST','/identity/factor/setup',{password:pass})
    const bits=[...setup.secret].map(c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')).join('')
    const secret=Buffer.from(bits.match(/.{8}/g).map(v=>parseInt(v,2))),counter=Buffer.alloc(8)
    counter.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
    const h=createHmac('sha1',secret).update(counter).digest(),code=String((h.readUInt32BE(h.at(-1)&15)&0x7fffffff)%1000000).padStart(6,'0')
    const {codes}=await rival.call('POST','/identity/factor/confirm',{code})
    const second=client(),login={login:'rival@test.invalid',password:pass}
    await second.call('POST','/login',login,403)
    await second.call('POST','/login',{...login,code:codes[0]})
    await anon.call('POST','/login',{...login,code:codes[0]},403)
    const identity=await rival.call('GET','/identity')
    assert.ok(identity.factor)
    await rival.call('DELETE','/identity/sessions/'+identity.sessions.find(s=>!s.current).sessionId,{},204)
    await second.call('GET','/me',null,401)
  })
  await t.test('private business accounts, saved offers, settlement and one fuel expense',async()=>{
    const car=(await driver.call('GET','/business')).vehicles[0]
    await owner.call('GET','/business',null,403)
    const fields={origin:'Toshkent',destination:'Samarqand',title:'Paxta',source:'telegram',contact:'',revenue:2000000,loaded:300,empty:20,weight:3000,consumption:30,fuelPrice:12000,commission:0,driver:0,service:0,wear:0,road:0,expenses:0}
    const q=await driver.call('POST','/business/quotes',fields,201)
    const base='/business/quotes/'+q.id+'/complete'
    await rival.call('POST',base,{vehicleId:car.id},404)
    await driver.call('POST',base,{vehicleId:car.id},204)
    await driver.call('POST',base,{vehicleId:car.id},409)
    const fuel={vehicleId:car.id,mileage:1000,liters:20,price:12000,fullTank:true}
    await rival.call('POST','/business/fuel',fuel,404)
    await driver.call('POST','/business/fuel',fuel,201)
    await driver.call('POST','/business/fuel',fuel,409)
    await stop();await start()
    const doc=await driver.call('GET','/business')
    assert.equal(doc.fuel[0].amount,240000);assert.ok(doc.quotes.find(x=>x.id===q.id).completedOn)
    await driver.call('POST','/business/service',{vehicleId:car.id,kind:'Moy',dueOn:localDay(),dueKm:1000},201)
    const service=(await driver.call('GET','/business')).services[0]
    await rival.call('POST','/business/service/'+service.id+'/finish',{amount:30000},404)
    await driver.call('POST','/business/service/'+service.id+'/finish',{amount:30000},204)
    await driver.call('POST','/business/service/'+service.id+'/finish',{amount:30000},409)
    const rows=(await driver.call('GET','/business/report?period=week')).entries
    assert.ok(rows.some(r=>r.category==='external'&&r.amount===2000000))
    assert.equal(rows.filter(r=>r.category==='fuel'&&r.amount===-240000).length,1)
    assert.ok(rows.some(r=>r.category==='maintenance'&&r.amount===-30000))
    const invoice={source:'quote:'+q.id,customer:'Cotton buyer',dueOn:'2026-01-01'}
    await rival.call('POST','/business/debts',invoice,404)
    const debt=(await driver.call('POST','/business/debts',invoice,201)).id
    await driver.call('POST','/business/debts',invoice,409)
    const pay='/business/debts/'+debt+'/payments',payment={amount:750000,requestKey:'partial-first-test'}
    await rival.call('POST',pay,payment,404)
    const first=await driver.call('POST',pay,payment,201)
    assert.equal((await driver.call('POST',pay,payment,201)).id,first.id)
    await driver.call('POST',pay,{...payment,amount:1},409)
    await driver.call('POST',pay,{amount:1500000,requestKey:'too-large-test'},409)
    await stop();await start()
    const book=await driver.call('GET','/business')
    assert.equal(book.debts[0].outstanding,1250000);assert.equal(book.payments.length,1)
    const report=await driver.call('GET','/business/report')
    const assistant=await driver.call('POST','/copilot/ask',{question:'Biznes tahlili'},201)
    assert.equal(assistant.turn.tool,'business');assert.match(assistant.turn.answer,/qarzdorlik/)
    await owner.call('POST','/copilot/ask',{question:'Biznes tahlili'},403)
    for(const kind of ['order','delivery'])assert.equal((await driver.call('GET',path()+'/contract.pdf?kind='+kind)).subarray(0,4).toString(),'%PDF')
    assert.ok((await driver.call('GET','/workspace')).drivers.some(v=>v.reviewCount>0&&v.finished>0))
    assert.equal(report.received,750000);assert.equal(report.billed,2000000);assert.deepEqual(report.entries,rows)
    await driver.call('POST',pay,{amount:1250000,requestKey:'remaining-test'},201)
    assert.equal((await driver.call('GET','/business')).debts[0].outstanding,0)
    assert.equal((await rival.call('GET','/business')).quotes.length,0)
  })
  await t.test('process restart preserves independent sessions, rows, timeline and private scope',async()=>{
    const snap=await owner.call('GET','/workspace'),detail=await driver.call('GET',path())
    await stop();assert.equal(readFileSync(dbPath).subarray(0,15).toString(),'SQLite format 3');await start()
    assert.deepEqual(await owner.call('GET','/workspace'),snap)
    assert.deepEqual(await driver.call('GET',path()),detail)
    assert.deepEqual(detail.events.map(x=>x.status),['published','offered','accepted','booked','pickup','transit','delivered','completed'])
    assert.equal(detail.reviews.length,2);assert.equal(detail.locations.length,1)
    await stranger.call('GET',path(),null,404)
    assert.equal((await stranger.call('GET','/workspace')).ledger.length,0)
    const d=new DatabaseSync(dbPath);assert.equal(d.prepare('PRAGMA foreign_key_check').all().length,0)
    d.prepare('UPDATE sessions SET expires=0 WHERE userId=?').run(adminId);d.close()
    await admin.call('GET','/me',null,401)
  })
})
