import {describe,it,expect} from 'vitest'
import {defaults,result,parseAnnouncement,rankOffers} from '../src/features/analytics/business'
describe('business estimates',()=>{
 it('accepts Russian and Uzbek listings with manual blanks',()=>{
  expect(parseAnnouncement('Ташкент → Самарканд\nГруз: Paxta\n5 тонн, 2 млн сум')).toMatchObject({origin:'Toshkent',destination:'Samarqand',weight:5000,revenue:2000000,title:'Paxta'})
  expect(parseAnnouncement('Buxoro → Navoiy 1200 kg 3 500 000 so‘m +998901234567')).toMatchObject({title:'',weight:1200,revenue:3500000,contact:'+998901234567'})
 })
 it('adds loaded and empty running costs once and solves commission-adjusted break-even',()=>{
  const actual=result({...defaults,revenue:3000000,loaded:300,empty:100,consumption:25,fuelPrice:10000,driver:50000,road:20000,commission:5,service:200,wear:100,expenses:10000})
  expect(actual.breakEven).toBeCloseTo(1200000/.95,5)
  expect(actual).toMatchObject({liters:100,fuel:1000000,operating:1200000,fee:150000,profit:1650000,margin:55,profitPerKm:4125})
 })
})

it('ranks by margin eligibility, then absolute profit, and leaves missing hourly estimates unknown',()=>{
 const sample=(id,revenue,expenses,hours)=>({id,fields:{...defaults,loaded:100,consumption:0,revenue,expenses,hours}})
 const sorted=rankOffers([sample(1,20000,18000,2),sample(2,2000,500,3),sample(3,1000,200,0)],20)
 expect(sorted.map(q=>q.id)).toEqual([2,3,1]);expect(sorted[0].perHour).toBe(500);expect(sorted[1].perHour).toBeNull()
})
