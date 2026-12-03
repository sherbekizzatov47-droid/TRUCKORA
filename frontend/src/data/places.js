import {currentLanguage,numberLocale} from '../i18n/messages.js'
export const places = {
  Toshkent: [41.2995, 69.2401, 'Toshkent shahri'],
  Nurafshon: [41.0417, 69.3577, 'Toshkent viloyati'],
  Samarqand: [39.6542, 66.9597, 'Samarqand'],
  Jizzax: [40.1158, 67.8422, 'Jizzax'],
  Buxoro: [39.7681, 64.4556, 'Buxoro'],
  Navoiy: [40.1039, 65.3688, 'Navoiy'],
  'Farg‘ona': [40.3894, 71.787, 'Farg‘ona'],
  Andijon: [40.7821, 72.3442, 'Andijon'],
  Namangan: [41.0011, 71.6726, 'Namangan'],
  Qarshi: [38.861, 65.7847, 'Qashqadaryo'],
  Termiz: [37.2242, 67.2783, 'Surxondaryo'],
  Urganch: [41.5507, 60.6312, 'Xorazm'],
  Nukus: [42.4619, 59.6166, 'Qoraqalpog‘iston'],
  Guliston: [40.4897, 68.7842, 'Sirdaryo'],
}
export const cities = Object.keys(places)
export const vehicles = ['Tentli fura', 'Refrijerator', 'Bortli yuk mashinasi', 'Furgon']
export const cityOptions = cities.map(city => [city, city === places[city][2] ? city : city + ' · ' + places[city][2]])
export const money = amount => new Intl.NumberFormat(numberLocale()).format(Math.round(amount)) + ({uz:' so‘m',en:' UZS',ru:' сум'})[currentLanguage()]
export const number = amount => new Intl.NumberFormat(numberLocale()).format(amount)
export const localDay = (offset = 0) => new Date(Date.now() + 18000000 + offset * 86400000).toISOString().slice(0, 10)
export const phonePattern = '[+]?[0-9\\s\\(\\).\\-]{9,22}'
