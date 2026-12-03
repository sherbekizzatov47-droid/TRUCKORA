import {places} from '../frontend/src/data/places.js'
import {routeDistance} from '../frontend/src/features/analytics/routes.js'

export async function routingEstimate(stops,base=process.env.TRUCKORA_ROUTING_URL??'https://router.project-osrm.org/'){
  const km=routeDistance(stops)
  const fallback={source:'offline',km,hours:km/65,coordinates:stops.map(city=>places[city].slice(0,2))}
  if(!base)return fallback
  try{
    const endpoint=new URL(base.endsWith('/')?base:base+'/')
    const coordinates=stops.map(city=>[places[city][1],places[city][0]].join(',')).join(';')
    if(!['http:','https:'].includes(endpoint.protocol))throw Error()
    const url=new URL('route/v1/driving/'+coordinates,endpoint)
    url.searchParams.set('overview','simplified');url.searchParams.set('geometries','geojson')
    const response=await fetch(url,{signal:AbortSignal.timeout(8500),redirect:'error'})
    if(!response.ok)throw Error()
    const data=await response.json(),r=data.routes?.[0],line=r?.geometry?.coordinates
    if(data.code!=='Ok'||!Number.isFinite(r.distance)||r.distance<=0||!Number.isFinite(r.duration)||r.duration<=0||
      !Array.isArray(line)||line.length<2||line.length>10000||
      line.some(p=>!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90))throw Error()
    return {source:'osrm',km:r.distance/1000,hours:r.duration/3600,coordinates:line.map(([lon,lat])=>[lat,lon])}
  }catch{return {...fallback,providerUnavailable:true}}
}
