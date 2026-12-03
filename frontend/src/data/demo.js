import { localDay, vehicles } from './places'
export function demoData() {
  const today = localDay()
  const tomorrow = localDay(1)
  const rows = [
    ['Samarqand', 'Toshkent', 'Qadoqlangan mahsulotlar', 4500, 1800000],
    ['Samarqand', 'Jizzax', 'To‘qimachilik mahsulotlari', 3200, 780000],
    ['Jizzax', 'Toshkent', 'Qurilish materiallari', 4100, 1250000],
    ['Buxoro', 'Navoiy', 'Maishiy texnika', 2400, 890000],
    ['Toshkent', 'Farg‘ona', 'Sovutilgan mahsulotlar', 3600, 2400000, 1],
    ['Andijon', 'Namangan', 'Qadoqlangan mahsulotlar', 450, 420000, 3],
    ['Qarshi', 'Termiz', 'Qurilish materiallari', 7000, 1900000, 2],
    ['Urganch', 'Nukus', 'Mebel', 3200, 1200000],
    ['Guliston', 'Nurafshon', 'Maishiy texnika', 800, 630000, 3],
    ['Samarqand', 'Toshkent', 'Sanoat uskunalari', 18000, 4600000],
    ['Samarqand', 'Toshkent', 'Mebel', 1700, 1550000, 0, localDay(4)],
    ['Toshkent', 'Nurafshon', 'Ombor jihozlari', 900, 570000, 3],
  ]
  const cargo = rows.map(([origin, destination, cargoType, weightKg, offeredPriceUZS, type = 0, pickupDate = today], i) => ({
    id: 'Y' + (i + 1), origin, destination, cargoType, weightKg, offeredPriceUZS,
    requiredVehicle: vehicles[type], pickupDate, deliveryDeadline: pickupDate > tomorrow ? localDay(5) : tomorrow,
    ownerName: 'Demo yuk egasi ' + (i + 1), phone: '+998 00 000 00 00',
    status: 'open', createdAt: new Date().toISOString(),
  }))
  const drivers = [
    ['Aziz Karimov', 0, 12000, 8500, 'Samarqand', 'Toshkent'],
    ['Jasur Ergashev', 1, 10000, 6200, 'Toshkent', 'Farg‘ona'],
    ['Dilshod Rahimov', 3, 3500, 1400, 'Guliston', 'Nurafshon'],
    ['Otabek Aliyev', 1, 5000, 2000, 'Nukus', 'Urganch'],
  ].map(([name, type, capacityKg, availableKg, currentCity, returnCity], i) => ({
    id: 'H' + (i + 1), name, phone: '+998 00 000 00 00', vehicle: vehicles[type], capacityKg, availableKg, currentCity, returnCity,
    departureDate: today, start: '08:00', end: '21:00',
  }))
  cargo[11].status = 'delivered'
  return { version: 1, cargo, drivers, bookings: [{
    id: 'B1', cargoIds: [cargo[11].id], driverId: 'H3', driverName: drivers[2].name,
    route: ['Toshkent', 'Nurafshon'], cargoNames: [cargo[11].cargoType], ownerNames: [cargo[11].ownerName], status: 'delivered',
    revenue: cargo[11].offeredPriceUZS, score: 86, createdAt: new Date().toISOString(),
  }] }
}
