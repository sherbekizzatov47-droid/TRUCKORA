import { cargoIssue, fitsPiece, tripEquipmentIssue } from './equipment.js'
import { places } from '../../data/places.js'

const road = [
  ['Samarqand','Jizzax',100], ['Jizzax','Toshkent',200], ['Jizzax','Guliston',103],
  ['Guliston','Toshkent',121], ['Guliston','Nurafshon',104], ['Toshkent','Nurafshon',42],
  ['Samarqand','Navoiy',165], ['Navoiy','Buxoro',108], ['Samarqand','Qarshi',152],
  ['Qarshi','Termiz',291], ['Buxoro','Qarshi',167], ['Buxoro','Urganch',454],
  ['Urganch','Nukus',173], ['Nurafshon','Namangan',278], ['Namangan','Andijon',71],
  ['Andijon','Farg‘ona',76], ['Farg‘ona','Namangan',86], ['Nurafshon','Farg‘ona',284],
]
const nodes = Object.keys(places)
const distances = Object.fromEntries(nodes.map(a => [a, Object.fromEntries(nodes.map(b => [b, a === b ? 0 : Infinity]))]))
for (const [a,b,km] of road) distances[a][b] = distances[b][a] = km
for (const via of nodes) for (const a of nodes) for (const b of nodes) {
  distances[a][b] = Math.min(distances[a][b], distances[a][via] + distances[via][b])
}
export const distance = (a,b) => distances[a]?.[b] ?? Infinity
const time = (date, clock = '00:00') => Date.parse(date + 'T' + clock + ':00+05:00')
const hour = 3600000
const remaining = (city, driver) => distance(city, driver.returnCity)
const progresses = (origin, destination, driver) => remaining(origin, driver) > remaining(destination, driver)
// Whole-sum estimates. Compare running the scheduled trip empty with carrying the load.
export function returnEconomics(baseKm, totalKm, loadedKm, revenue) {
  const liters = (loadedKm * 31 + (totalKm - loadedKm) * 26) / 100
  const fuel = Math.round(liters * 12000)
  const operating = fuel + totalKm * (650 + 500 + 150)
  const emptyCost = Math.round(baseKm * 26 / 100 * 12000) + baseKm * 1300
  const commission = Math.round(revenue * .05)
  return {baseKm,totalKm,loadedKm,emptyKmAvoided:Math.max(0,baseKm-(totalKm-loadedKm)),
    liters,fuel,operating,emptyCost,commission,revenue,net:revenue-operating-commission,
    gain:revenue-commission-(operating-emptyCost)}
}
export function matchReason(driver,c) {
  if (driver.archived) return 'Transport arxivda.'
  if (driver.busy) return 'Safar boshqa buyurtma yoki kompaniya ishi bilan band.'
  if (driver.volume != null && tripEquipmentIssue(driver)) return tripEquipmentIssue(driver)
  if (c.volume != null && cargoIssue(c)) return cargoIssue(c)
  if (c.status !== 'open') return 'Yuk e’loni yopilgan.'
  if (driver.vehicle !== c.requiredVehicle) return 'Transport turi mos emas.'
  if (c.weightKg > driver.availableKg) return 'Bo‘sh yuk sig‘imi yetarli emas.'
  if (c.volume > driver.availableVolume) return 'Bo‘sh hajm yetarli emas.'
  if (!fitsPiece(driver,c)) return 'Kuzov o‘lchamlari kiritilmagan yoki o‘ram sig‘maydi.'
  if (driver.departureDate !== c.pickupDate) return 'Safar sanasi yuk olish sanasiga mos emas.'
  if (!progresses(c.origin,c.destination,driver)) return 'Yuk yo‘nalishi qaytish manziliga olib bormaydi.'
  return ''
}
export function evaluate(driver, shipments) {
  if (!shipments.length || shipments.length > 2 || new Set(shipments.map(c => c.id)).size !== shipments.length) return null
  const base = distance(driver.currentCity, driver.returnCity)
  if (!Number.isFinite(base) || base === 0 || !Number.isFinite(driver.availableKg) || driver.availableKg <= 0) return null
  if (shipments.some(c => matchReason(driver,c))) return null
  if (shipments.some(c => c.status !== 'open' || c.requiredVehicle !== driver.vehicle ||
      !Number.isFinite(c.weightKg) || c.weightKg <= 0 || !Number.isFinite(c.offeredPriceUZS) || c.offeredPriceUZS <= 0 ||
      c.pickupDate !== driver.departureDate || !progresses(c.origin, c.destination, driver))) return null
  const start = time(driver.departureDate, driver.start)
  const end = time(driver.departureDate, driver.end)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null
  const events = shipments.flatMap(c => [{ c, city: c.origin, pickup: true }, { c, city: c.destination, pickup: false }])
  const routes = []
  function visit(pending, city, now, km, load, peak, volume, loadedKm, sequence, onboard) {
    if (!pending.length) {
      const finalLeg = remaining(city, driver)
      const total = km + finalLeg
      const extra = total - base
      if (now + finalLeg / 65 * hour <= end && extra <= Math.min(100, Math.max(25, base * 0.25))) {
        routes.push({ sequence, extra, total, peak, loadedKm, finish: now + finalLeg / 65 * hour })
      }
      return
    }
    for (const event of pending) {
      if (event.pickup === onboard.includes(event.c.id)) continue
      const nextLoad = load + event.c.weightKg * (event.pickup ? 1 : -1)
      const nextVolume = volume + (event.c.volume ?? 0) * (event.pickup ? 1 : -1)
      if (nextVolume > (driver.availableVolume ?? Infinity) + 1e-9) continue
      const leg = distance(city, event.city)
      const arrival = now + (leg / 65 + 0.25) * hour
      const deadline = time(event.c.deliveryDeadline, '23:59')
      if (nextLoad > driver.availableKg || arrival > end || !Number.isFinite(deadline) ||
          arrival > (event.pickup ? time(event.c.pickupDate, '23:59') : deadline)) continue
      visit(pending.filter(candidate => candidate !== event), event.city, arrival, km + leg, nextLoad, Math.max(peak, nextLoad),
        nextVolume, loadedKm + (onboard.length ? leg : 0), [...sequence, event], event.pickup ? [...onboard, event.c.id] : onboard.filter(id => id !== event.c.id))
    }
  }
  visit(events, driver.currentCity, start, 0, 0, 0, 0, 0, [], [])
  const best = routes.sort((a,b) => a.extra - b.extra || a.finish - b.finish || a.peak - b.peak)[0]
  if (!best) return null
  const revenue = shipments.reduce((sum,c) => sum + c.offeredPriceUZS, 0)
  const economics = returnEconomics(base,best.total,best.loadedKm,revenue)
  const net = economics.gain
  const parts = {
    corridor: Math.round(35 * (1 - best.extra / (Math.min(100, Math.max(25, base * .25)) + 1))),
    load: Math.round(15 * best.peak / driver.availableKg),
    timing: Math.round(10 + 10 * (end - best.finish) / (end - start)),
    trust: driver.rating == null ? 3 : Math.round(5 * driver.rating / 5),
    reliability: driver.finished + driver.cancelled > 0 ? Math.round(5 * driver.finished / (driver.finished + driver.cancelled)) : 3,
    economics: Math.round(20 * Math.min(1, Math.max(0, net) / (base * 3800))),
  }
  const route = [driver.currentCity, ...best.sequence.map(s => s.city), driver.returnCity].filter((value,i,all) => i === 0 || value !== all[i-1])
  return { cargoIds: best.sequence.filter(s => s.pickup).map(s => s.c.id), route, stops: best.sequence, revenue, net, extra: best.extra,
    peak: best.peak, economics, parts, score: Object.values(parts).reduce((a,b) => a+b,0) }
}
export function findMatches(driver, cargo) {
  const compatible = cargo.filter(c => c.status === 'open' && c.pickupDate === driver.departureDate &&
    c.requiredVehicle === driver.vehicle && c.weightKg <= driver.availableKg && progresses(c.origin, c.destination, driver))
  const results = []
  for (const [index, shipment] of compatible.entries()) {
    const single = evaluate(driver, [shipment])
    if (single) results.push(single)
    for (const other of compatible.slice(index + 1)) {
      const pair = evaluate(driver, [shipment, other])
      if (pair) results.push(pair)
    }
  }
  return results.sort((a,b) => b.score - a.score || b.net - a.net || a.cargoIds.join().localeCompare(b.cargoIds.join()))
}
