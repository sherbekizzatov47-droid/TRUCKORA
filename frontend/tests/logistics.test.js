import { describe, expect, it } from 'vitest'
import { demoData } from '../src/data/demo'
import { distance, evaluate, findMatches } from '../src/features/matching/engine'
import { createBooking, changeBooking } from '../src/features/bookings/workflow'
import { calculateRevenue } from '../src/features/analytics/revenue'

describe('return-trip matching', () => {
  const { cargo, drivers } = demoData()
  const [direct, first, second] = cargo
  const driver = drivers[0]

  it('computes a deterministic direct result from the road graph', () => {
    expect(distance('Samarqand','Toshkent')).toBe(300)
    const result = evaluate(driver,[direct])
    expect(result).toMatchObject({ route:['Samarqand','Toshkent'],extra:0,peak:4500,revenue:1800000 })
    expect(result.score).toBe(Object.values(result.parts).reduce((a,b) => a+b,0))
    expect(result.score).toBeLessThanOrEqual(100)
    expect(findMatches(driver,cargo)).toEqual(findMatches(driver,cargo))
  })

  it('unloads before picking up a second shipment when their combined weight exceeds capacity', () => {
    const result = evaluate({...driver,availableKg:4500},[first,second])
    expect(result).toMatchObject({ route:['Samarqand','Jizzax','Toshkent'],peak:4100,revenue:2030000 })
    expect(result.stops.map(({city,pickup}) => [city,pickup])).toEqual([
      ['Samarqand',true],['Jizzax',false],['Jizzax',true],['Toshkent',false],
    ])
  })

  it('rejects a multi-load plan when both shipments must be onboard together', () => {
    expect(evaluate({...driver,availableKg:6000},[direct,{...direct,id:'same-route'}])).toBeNull()
  })

  it('rejects capacity, date, vehicle, direction, deadline, time, and excessive detour mismatches', () => {
    expect(evaluate(driver,[cargo[9]])).toBeNull()
    expect(evaluate(driver,[cargo[10]])).toBeNull()
    expect(evaluate(driver,[{...direct,requiredVehicle:'Refrijerator'}])).toBeNull()
    expect(evaluate(driver,[{...direct,origin:'Toshkent',destination:'Samarqand'}])).toBeNull()
    expect(evaluate(driver,[{...direct,deliveryDeadline:'2020-01-01'}])).toBeNull()
    expect(evaluate({...driver,end:'10:00'},[direct])).toBeNull()
    expect(evaluate(driver,[{...direct,origin:'Buxoro'}])).toBeNull()
    expect(findMatches(drivers[3],cargo)).toEqual([])
  })
})

describe('local booking state machine', () => {
  it('prevents duplicates and enforces the actor and transition sequence', () => {
    let state = createBooking(demoData(),'H1',['Y1'],'TEST')
    expect(state.bookings[0].status).toBe('new')
    expect(createBooking(state,'H1',['Y1'],'DUP')).toBeNull()
    expect(changeBooking(state,'TEST','accepted','driver')).toBeNull()
    state = changeBooking(state,'TEST','offered','owner')
    expect(changeBooking(state,'TEST','accepted','owner')).toBeNull()
    state = changeBooking(state,'TEST','accepted','driver')
    expect(state.cargo[0].status).toBe('reserved')
    expect(changeBooking(state,'TEST','delivered','driver')).toBeNull()
    state = changeBooking(state,'TEST','transit','driver')
    state = changeBooking(state,'TEST','delivered','driver')
    expect(state.bookings[0].status).toBe('delivered')
    expect(state.cargo[0].status).toBe('delivered')
    expect(changeBooking(state,'TEST','cancelled','owner')).toBeNull()
  })

  it('prevents a driver from accepting overlapping work and reopens cargo on cancellation', () => {
    let state = createBooking(demoData(),'H1',['Y1'],'ONE')
    state = createBooking(state,'H1',['Y2','Y3'],'PAIR')
    state = changeBooking(state,'ONE','offered','owner')
    state = changeBooking(state,'PAIR','offered','owner')
    state = changeBooking(state,'ONE','accepted','driver')
    expect(changeBooking(state,'PAIR','accepted','driver')).toBeNull()
    state = changeBooking(state,'ONE','cancelled','owner')
    expect(state.cargo[0].status).toBe('open')
    state = changeBooking(state,'PAIR','accepted','driver')
    expect(state.cargo.slice(1,3).every(c => c.status === 'reserved')).toBe(true)
  })

  it('revalidates stale offers and cancels competing offers on acceptance', () => {
    let state = demoData()
    state.drivers.push({...state.drivers[0],id:'H5'})
    state = createBooking(state,'H1',['Y1'],'ONE')
    state = createBooking(state,'H5',['Y1','Y2'],'TWO')
    state = changeBooking(state,'ONE','offered','owner')
    state = changeBooking(state,'TWO','offered','owner')
    const changed = {...state,drivers:state.drivers.map(d => d.id === 'H1' ? {...d,availableKg:1} : d)}
    expect(changeBooking(changed,'ONE','accepted','driver')).toBeNull()
    state = changeBooking(state,'ONE','accepted','driver')
    expect(state.bookings.find(b => b.id === 'TWO').status).toBe('cancelled')
    expect(state.cargo[1].status).toBe('open')
  })
})

describe('commission', () => {
  it('reports transport value, gross commission and expenses separately', () => {
    expect(calculateRevenue({daily:10,average:1500000,commission:5,expenses:1000000})).toEqual({
      gross:450000000,fee:22500000,net:21500000,
    })
    expect(calculateRevenue({daily:0,average:1500000,commission:5,expenses:1000000}).net).toBe(-1000000)
  })
})
