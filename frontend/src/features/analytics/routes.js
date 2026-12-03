import {distance} from '../matching/engine.js'

export function routeDistance(stops){
  return stops.slice(1).reduce((total,city,i)=>total+distance(stops[i],city),0)
}

// Endpoints stay fixed. With at most six intermediate cities, exhaustive comparison is bounded to 720 orders.
export function shortestOrder(stops){
  if(stops.length<2||stops.length>8||new Set(stops).size!==stops.length||!Number.isFinite(routeDistance(stops)))throw Error('2–8 ta turli shaharni tanlang.')
  let best=stops,bestKm=routeDistance(stops)
  function visit(order,pending,km){
    const last=order.at(-1)
    if(!pending.length){
      const finalKm=km+distance(last,stops.at(-1))
      if(finalKm<bestKm){best=[...order,stops.at(-1)];bestKm=finalKm}
      return
    }
    for(const next of pending){
      const subtotal=km+distance(last,next)
      if(subtotal<bestKm)visit([...order,next],pending.filter(city=>city!==next),subtotal)
    }
  }
  visit([stops[0]],stops.slice(1,-1),0)
  return best
}
