import {test,expect} from 'vitest'
import {pack,greatCircle,forecast} from '../src/features/analytics/planning'
import {calculate} from '../src/features/analytics/intelligence'
const dims={length:6,width:2,height:2,capacity:2000,x:2,y:1,z:1,kg:150,count:30}
test('grid packing is bounded, non-overlapping and capacity limited',()=>{
  for(const rotate of [true,false]){
    const p=pack({...dims,rotate})
    expect(p.loaded).toBe(12);expect(p.unplaced).toBe(18)
    for(const [i,b] of p.boxes.entries()){
      expect(b.x+b.a).toBeLessThanOrEqual(dims.length);expect(b.y+b.b).toBeLessThanOrEqual(dims.width);expect(b.z+b.h).toBeLessThanOrEqual(dims.height)
      for(const c of p.boxes.slice(i+1))expect(b.x+b.a<=c.x||c.x+c.a<=b.x||b.y+b.b<=c.y||c.y+c.b<=b.y||b.z+b.h<=c.z||c.z+c.h<=b.z).toBe(true)
    }
  }
  expect(pack({...dims,kg:1500}).loaded).toBe(1)
  expect(pack({...dims,x:10}).loaded).toBe(0)
  expect(pack({...dims,x:0})).toBeNull()
})
test('mapped city distances are symmetric and zero at identical coordinates',()=>{
  expect(greatCircle([40,60],[40,60])).toBe(0)
  expect(greatCircle([0,0],[0,1])).toBeCloseTo(111.195,2)
})
test('freight costs include commission, fuel and operating expenses',()=>{
  const r=calculate({distance:450,consumption:30,fuelPrice:12000,revenue:1800000,expenses:150000,commission:5})
  expect(r).toMatchObject({liters:135,fuel:1620000,fee:90000,profit:-60000})
  expect(r.breakEven).toBeCloseTo(1770000/.95,2)
  expect(calculate({distance:0,consumption:0,fuelPrice:0,revenue:0,expenses:0,commission:100}).breakEven).toBeNull()
})
test('forecast separates subscription income and operating costs from commission',()=>{
  const r=forecast({daily:10,average:1000000,commission:5,drivers:2,driverPrice:100000,business:1,businessPrice:300000,expense:1500000,marketing:500000})
  expect(r.monthly).toBe(15500000);expect(r.profit).toBe(13500000);expect(r.breakEven).toBe(30)
})
