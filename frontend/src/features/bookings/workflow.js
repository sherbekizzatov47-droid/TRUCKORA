import { evaluate } from '../matching/engine'

export const statuses = { new:'Yangi', offered:'Taklif yuborildi', accepted:'Qabul qilindi', transit:'Jarayonda', delivered:'Yetkazildi', cancelled:'Bekor qilindi' }
const actions = {
  owner: { new:['offered','cancelled'], offered:['cancelled'], accepted:['cancelled'] },
  driver: { offered:['accepted','cancelled'], accepted:['transit','cancelled'], transit:['delivered'] },
}
const committed = ['accepted','transit']
export const driverBusy = (state, driverId) => state.bookings.some(b => b.driverId === driverId && committed.includes(b.status))
export const terminal = status => ['cancelled','delivered'].includes(status)
export const transitions = (status, role) => actions[role]?.[status] ?? []
export function createBooking(state, driverId, cargoIds, id = crypto.randomUUID()) {
  const driver = state.drivers.find(d => d.id === driverId)
  const cargo = cargoIds.map(cargoId => state.cargo.find(c => c.id === cargoId))
  const duplicate = state.bookings.some(b => b.driverId === driverId && !terminal(b.status) && b.cargoIds.some(c => cargoIds.includes(c)))
  const match = driver && cargo.every(Boolean) && evaluate(driver, cargo)
  if (duplicate || !match || driverBusy(state,driverId)) return null
  return { ...state, bookings: [{ id, driverId, driverName: driver.name, cargoIds: match.cargoIds, route: match.route,
    cargoNames: cargo.map(c => c.cargoType), ownerNames: cargo.map(c => c.ownerName), revenue: match.revenue,
    score: match.score, status: 'new', createdAt: new Date().toISOString() }, ...state.bookings] }
}
export function changeBooking(state, id, next, role) {
  const booking = state.bookings.find(b => b.id === id)
  if (!booking || !transitions(booking.status, role).includes(next)) return null
  const cargo = state.cargo.filter(c => booking.cargoIds.includes(c.id))
  let terms
  if (next === 'accepted' || next === 'offered') {
    const driver = state.drivers.find(d => d.id === booking.driverId)
    const match = driver && cargo.length === booking.cargoIds.length && evaluate(driver, cargo)
    if (!match || (next === 'accepted' && driverBusy(state,driver.id))) return null
    terms = { driverName:driver.name, route:match.route, score:match.score }
  }
  const cargoStatus = next === 'accepted' ? 'reserved' : next === 'delivered' ? 'delivered' :
    next === 'cancelled' && booking.status === 'accepted' ? 'open' : null
  return { ...state, cargo: cargoStatus ? state.cargo.map(c => booking.cargoIds.includes(c.id) ? { ...c, status: cargoStatus } : c) : state.cargo,
    bookings: state.bookings.map(b => {
      if (b.id === id) return { ...b, ...terms, status: next }
      if (next === 'accepted' && ['new','offered'].includes(b.status) && b.cargoIds.some(c => booking.cargoIds.includes(c))) return { ...b, status:'cancelled' }
      return b
    }) }
}
