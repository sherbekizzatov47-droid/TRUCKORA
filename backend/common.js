import { cities, vehicles, localDay } from '../frontend/src/data/places.js'
import { one, run } from './db.js'
export function fail(status,message){throw Object.assign(new Error(message),{status})}
export function str(value,min=1,max=150){
  if(typeof value!=='string'||value.trim().length<min||value.trim().length>max) fail(400,'Matn maydonlarini tekshiring.')
  return value.trim()
}
export function number(value,min,max,integer=false){
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max||(integer&&!Number.isSafeInteger(value))) fail(400,'Son qiymatini tekshiring.')
  return value
}
export const amount=v=>number(v,1,100000000000,true)
export function choice(v,list){if(!list.includes(v)) fail(400,'Tanlov noto‘g‘ri.');return v}
export const city=v=>choice(v,cities)
export const vehicle=v=>choice(v,vehicles)
export function day(v){
  const d=new Date(String(v)+'T12:00:00Z')
  if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v||v<localDay()) fail(400,'Kelajakdagi to‘g‘ri sanani kiriting.')
  return v
}
export function clock(v){if(typeof v!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) fail(400,'Vaqt noto‘g‘ri.');return v}
export function phone(v){if(typeof v!=='string'||!/^\+?[\d ()-]{9,22}$/.test(v)||v.replace(/\D/g,'').length<9) fail(400,'Telefon raqamini tekshiring.');return v.trim()}
export function role(req,...allowed){if(!allowed.includes(req.user.role)) fail(403,'Bu amal uchun ruxsat yo‘q.')}
export function must(row){if(!row) fail(404,'Yozuv topilmadi.');return row}
export const log=(u,action,id)=>run('INSERT INTO audit(userId,action,resource) VALUES(?,?,?)',u,action,id)
export function notify(u,msg,category='operations'){
  const pref=one('SELECT chat,market,operations FROM preferences WHERE userId=?',u)
  if(!pref||pref[category]!==0)run('INSERT INTO notifications(userId,body) VALUES(?,?)',u,msg)
}
export function participant(req){
  return must(one('SELECT * FROM bookings WHERE id=? AND (ownerId=? OR driverId=?)',req.params.id,req.user.id,req.user.id))
}
export const other=(b,u)=>b.driverId===u?b.ownerId:b.driverId
export const publicUser='id,email,name,phone,role,region,organization,onboarded'
