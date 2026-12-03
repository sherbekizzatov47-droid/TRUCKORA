import {cashSummary} from './receivables.js'
import {all} from './db.js'
import {localDay} from '../frontend/src/data/places.js'
import {choice} from './common.js'
export function businessReport(user,period){
 const span=choice(period||'month',['day','week','month']),start=localDay(span==='day'?0:span==='week'?-6:-29)
 // Each row comes from one source of truth. Financial expenses already include linked fuel and service purchases.
 const entries=all(`SELECT date(j.createdAt,'+5 hours') day,j.amount amount,j.kind category,t.vehicleId,c.origin||' → '||c.destination route FROM finance_journal j LEFT JOIN bookings b ON b.id=j.bookingId LEFT JOIN trips t ON t.id=b.tripId LEFT JOIN cargo c ON c.id=b.cargoId WHERE j.account=? AND j.kind IN ('earnings','freight','refund') AND date(j.createdAt,'+5 hours')>=?
 UNION ALL SELECT completedOn,json_extract(fields,'$.revenue'),'external',vehicleId,json_extract(fields,'$.origin')||' → '||json_extract(fields,'$.destination') FROM business_quotes WHERE userId=? AND completedOn>=?
 UNION ALL SELECT e.occurredOn,-e.amount,e.category,coalesce(f.vehicleId,s.vehicleId),NULL FROM finance_expenses e LEFT JOIN fuel_purchases f ON f.expenseId=e.id LEFT JOIN vehicle_service s ON s.expenseId=e.id WHERE e.userId=? AND e.occurredOn>=?
 UNION ALL SELECT DATE(a.changedAt,'+5 hours'),j.price,'company_trip',f.vehicleId,j.origin||' → '||j.destination FROM company_assignments a JOIN companies co ON co.id=a.companyId JOIN company_jobs j ON j.id=a.jobId JOIN company_fleet f ON f.id=a.fleetId WHERE co.ownerId=? AND a.status='done' AND DATE(a.changedAt,'+5 hours')>=?
 UNION ALL SELECT l.day,-l.expense,'company_fuel',f.vehicleId,NULL FROM company_fuel l JOIN companies co ON co.id=l.companyId JOIN company_fleet f ON f.id=l.fleetId WHERE co.ownerId=? AND l.day>=?
 UNION ALL SELECT DATE(s.changedAt,'+5 hours'),-s.expense,'company_maintenance',f.vehicleId,NULL FROM company_maintenance s JOIN companies co ON co.id=s.companyId JOIN company_fleet f ON f.id=s.fleetId WHERE co.ownerId=? AND s.status='done' AND DATE(s.changedAt,'+5 hours')>=?
 ORDER BY day DESC`,'user:'+user,start,user,start,user,start,user,start,user,start,user,start)
 return {start,entries,...cashSummary(user,start)}
}
