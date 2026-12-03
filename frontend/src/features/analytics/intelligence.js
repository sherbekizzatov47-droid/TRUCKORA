// Each charge is rounded once to a whole UZS; rates are assumptions, never posted to a ledger.
export function calculate({distance,consumption,fuelPrice,revenue,expenses,commission,maintenance=0,driver=0,road=0}){
  const liters=distance*consumption/100
  const fuel=Math.round(liters*fuelPrice)
  const service=Math.round(maintenance*distance)
  const tolls=Math.round(road*distance)
  const operating=fuel+service+tolls+Math.round(driver)+Math.round(expenses)
  const rate=Math.round(commission*100)
  const fee=Math.round(Math.round(revenue)*rate/10000)
  const cost=operating+fee,profit=Math.round(revenue)-cost
  return {liters,fuel,fee,service,tolls,operating,cost,profit,margin:revenue?profit*100/revenue:null,
    profitPerKm:distance?profit/distance:null,costPerKm:distance?cost/distance:null,
    breakEven:rate>=10000?null:operating*10000/(10000-rate)}
}

export const vehicleAssumptions={
  'Tentli fura':{consumption:27,capacity:22000,volumeCapacity:88},
  'Refrijerator':{consumption:32,capacity:20000,volumeCapacity:81},
  'Bortli yuk mashinasi':{consumption:25,capacity:18000,volumeCapacity:63},
  'Furgon':{consumption:12,capacity:1500,volumeCapacity:12}
}
export const defaultScenario={distance:300,...vehicleAssumptions['Tentli fura'],fuelPrice:12000,revenue:1800000,
  expenses:25000,commission:5,maintenance:300,driver:80000,road:90,detour:8,
  weight:6800,volume:22,additionalWeight:1400,additionalVolume:5,additionalRevenue:520000,
  additionalDistance:18,loadPremium:6,marginLow:10,marginHigh:20,urgency:0,displaced:0,co2Factor:2.68}

export function compareReturns(v){
  function scenario(distance,weight,volume,revenue){
    const capacityFit=weight<=v.capacity&&volume<=v.volumeCapacity
    const consumption=v.consumption+v.loadPremium*weight/v.capacity
    const r=calculate({...v,distance,consumption,revenue})
    const quote=margin=>{
      const retained=1-(v.commission+margin)/100
      return retained>0?Math.ceil(r.operating/retained*(1+v.urgency/100)):null
    }
    return {...r,distance,revenue,consumption,capacityFit,utilization:100*Math.max(weight/v.capacity,volume/v.volumeCapacity),
      low:quote(v.marginLow),high:quote(v.marginHigh)}
  }
  const empty=scenario(v.distance,0,0,0)
  const loaded=scenario(v.distance+v.detour,v.weight,v.volume,v.revenue)
  const multi=scenario(loaded.distance+v.additionalDistance,v.weight+v.additionalWeight,v.volume+v.additionalVolume,v.revenue+v.additionalRevenue)
  // Counterfactual: empty return plus a separately operated loaded delivery.
  const savedLiters=empty.liters+v.displaced*loaded.consumption/100-loaded.liters
  return {empty,loaded,multi,savedLiters,savedCo2:savedLiters*v.co2Factor}
}
