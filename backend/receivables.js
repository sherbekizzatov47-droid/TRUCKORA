import {all,one,run,transaction} from './db.js'
import {str,number,must,fail} from './common.js'
import {localDay} from '../frontend/src/data/places.js'
export function balances(user){
 return all('SELECT d.*,coalesce(sum(p.amount),0) paid,d.amount-coalesce(sum(p.amount),0) outstanding FROM receivables d LEFT JOIN debt_payments p ON p.debtId=d.id WHERE d.userId=? GROUP BY d.id ORDER BY d.dueOn,d.id',user)
}
export function cashSummary(user,start){
 const billed=one('SELECT coalesce(sum(amount),0) n FROM receivables WHERE userId=? AND issuedOn>=?',user,start).n
 const received=one('SELECT coalesce(sum(p.amount),0) n FROM debt_payments p JOIN receivables d ON d.id=p.debtId WHERE d.userId=? AND p.paidOn>=?',user,start).n
 return {billed,received}
}
export function debtRoutes(app){
 const base='/api/business/debts'
 app.post(base,(req,res)=>{
  const b=req.body,user=req.user.id,match=/^(quote|booking):([1-9]\d*)$/.exec(str(b.source,3,50))
  if(!match)fail(400,'Tashuvni tanlang.')
  const id=Number(match[2]),quote=match[1]==='quote',customer=str(b.customer,2,100),due=str(b.dueOn,10,10),date=new Date(due+'T12:00:00Z')
  if(!/^\d{4}-\d{2}-\d{2}$/.test(due)||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==due)fail(400,'Sana noto‘g‘ri.')
  const row=quote?must(one("SELECT round(json_extract(fields,'$.revenue')) amount FROM business_quotes WHERE id=? AND userId=? AND completedOn IS NOT NULL",id,user)):must(one("SELECT amount FROM bookings WHERE id=? AND driverId=? AND status='completed'",id,user))
  const inserted=run('INSERT INTO receivables(userId,customer,dueOn,amount,quoteId,bookingId,issuedOn) VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING',user,customer,due,row.amount,quote?id:null,quote?null:id,localDay())
  if(!inserted.changes)fail(409,'Tashuv uchun hisob mavjud.')
  res.status(201).json({id:Number(inserted.lastInsertRowid)})
 })
 app.post(base+'/:id/payments',(req,res)=>{
  const amount=number(req.body.amount,1,1e11,true),key=str(req.body.requestKey,12,80)
  const id=transaction(()=>{
   const debt=must(one('SELECT * FROM receivables WHERE userId=? AND id=?',req.user.id,req.params.id))
   const prior=one('SELECT id,amount FROM debt_payments WHERE debtId=? AND requestKey=?',debt.id,key)
   if(prior){if(prior.amount!==amount)fail(409,'To‘lov o‘zgargan.');return prior.id}
   const paid=one('SELECT coalesce(sum(amount),0) n FROM debt_payments WHERE debtId=?',debt.id).n
   if(amount>debt.amount-paid)fail(409,'To‘lov qoldiqdan katta.')
   return Number(run('INSERT INTO debt_payments(debtId,amount,paidOn,requestKey) VALUES(?,?,?,?)',debt.id,amount,localDay(),key).lastInsertRowid)
  });res.status(201).json({id})
 })
 app.get(base+'/export.csv',(req,res)=>{
  const csv=v=>'"'+String(v??'').replace(/^(\s*[=+@-]|[\t\r])/,"'$1").replaceAll('"','""')+'"'
  const rows=balances(req.user.id).map(d=>[d.id,d.customer,d.dueOn,d.amount,d.paid,d.outstanding])
  res.attachment('SmartDebt.csv').type('text/csv').send('\ufeff'+[['ID','Mijoz','Muddat','Hisob','To‘langan','Qoldiq'],...rows].map(r=>r.map(csv).join(',')).join('\r\n'))
 })
}
