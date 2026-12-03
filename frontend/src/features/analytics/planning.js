// Dimensions are metres, weights are kilograms. Place identical cartons on a rectangular grid.
export function pack({length,width,height,capacity,x,y,z,kg,count,rotate=false}){
  if([length,width,height,capacity,x,y,z,kg,count].some(v=>!Number.isFinite(v)||v<=0)||!Number.isInteger(count)||count>500) return null
  const [a,b]=rotate?[y,x]:[x,y]
  const nx=Math.floor((length+1e-9)/a), ny=Math.floor((width+1e-9)/b),nz=Math.floor((height+1e-9)/z)
  const slots=nx*ny*nz,loaded=Math.min(count,slots,Math.floor(capacity/kg)),boxes=[]
  for(let i=0;i<loaded;i++)boxes.push({x:(i%nx)*a,y:(Math.floor(i/nx)%ny)*b,z:Math.floor(i/(nx*ny))*z,a,b,h:z})
  return {boxes,loaded,unplaced:count-loaded,kg:loaded*kg,volume:loaded*x*y*z,remaining:length*width*height-loaded*x*y*z}
}
export function greatCircle([a,b],[c,d]){
  const rad=x=>x*Math.PI/180
  return 12742*Math.asin(Math.sqrt(Math.sin(rad(c-a)/2)**2+Math.cos(rad(a))*Math.cos(rad(c))*Math.sin(rad(d-b)/2)**2))
}
export function forecast({daily,average,commission,drivers,driverPrice,business,businessPrice,expense,marketing}){
  const dailyFee=daily*average*commission/100,subscriptions=drivers*driverPrice+business*businessPrice,monthly=30*dailyFee+subscriptions
  const cost=expense+marketing,perTrip=average*commission/100
  return {daily:dailyFee+subscriptions/30,monthly,annual:monthly*12,subscriptions,profit:monthly-cost,breakEven:perTrip>0?Math.max(0,Math.ceil((cost-subscriptions)/perTrip)):subscriptions>=cost?0:null}
}
