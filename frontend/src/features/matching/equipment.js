// Typical marketplace operating envelopes, in kg, m³ and m. These limits are
// deployment configuration, not gross vehicle weights or road permits.
export const equipmentLimits = {
  'Tentli fura': {kg:26000,volume:110,length:16.4,width:2.55,height:3.05},
  'Refrijerator': {kg:24000,volume:105,length:16.8,width:2.5,height:2.95},
  'Bortli yuk mashinasi': {kg:24000,volume:90,length:13.7,width:2.55,height:3},
  'Furgon': {kg:2500,volume:17,length:4.85,width:1.9,height:2.2}
}
const measured=values=>values.some(v=>v!=null && v!=='')
function dimensionsIssue(values,limits){
  if(!measured(values))return ''
  if(values.some(v=>!Number.isFinite(v)||v<=0))return 'Uzunlik, en va balandlikni birgalikda kiriting.'
  if(values.some((v,i)=>v>limits[i]))return 'O‘lcham transport toifasi chegarasidan oshadi.'
  return ''
}
export function equipmentIssue(v){
  const e=equipmentLimits[v.vehicle]
  if(!e)return 'Transport turi noma’lum.'
  if(!Number.isSafeInteger(v.capacityKg)||v.capacityKg<1||v.capacityKg>e.kg)return 'Ushbu toifa uchun maksimal yuk '+e.kg+' kg.'
  if(!Number.isFinite(v.volume)||v.volume<.01||v.volume>e.volume)return 'Ushbu toifa uchun maksimal hajm '+e.volume+' m³.'
  const dimensions=[v.lengthM,v.widthM,v.heightM], issue=dimensionsIssue(dimensions,[e.length,e.width,e.height])
  if(issue)return issue
  if(measured(dimensions)&&v.volume>v.lengthM*v.widthM*v.heightM+.005)return 'Hajm kuzovning ichki o‘lchamlariga sig‘maydi.'
  return ''
}
export function cargoIssue(c){
  const e=equipmentLimits[c.requiredVehicle]
  if(!e)return 'Kerakli transport turini tanlang.'
  if(!Number.isSafeInteger(c.weightKg)||c.weightKg<1||c.weightKg>e.kg)return 'Bu toifaga yuk og‘irligi mos emas (maksimal '+e.kg+' kg).'
  if(!Number.isFinite(c.volume)||c.volume<.01||c.volume>e.volume)return 'Bu toifaga yuk hajmi mos emas (maksimal '+e.volume+' m³).'
  const dims=[c.pieceLength,c.pieceWidth,c.pieceHeight]
  const issue=dimensionsIssue(dims,[e.length,e.length,e.height])
  if(issue)return issue
  if(measured(dims)){
    if(Math.min(c.pieceLength,c.pieceWidth)>e.width)return 'Eng katta o‘ramning eni sig‘maydi.'
    if(c.pieceLength*c.pieceWidth*c.pieceHeight>c.volume+.005)return 'Eng katta o‘ram hajmi umumiy hajmdan katta.'
  }
  return ''
}
export function fitsPiece(v,c){
  if(c.pieceLength==null)return true
  if(!v.lengthM||!v.widthM||!v.heightM)return false
  return c.pieceHeight<=v.heightM&&Math.max(c.pieceLength,c.pieceWidth)<=Math.max(v.lengthM,v.widthM)&&Math.min(c.pieceLength,c.pieceWidth)<=Math.min(v.lengthM,v.widthM)
}
export function tripEquipmentIssue(t){
  const issue=equipmentIssue(t)
  if(issue)return issue
  if(!Number.isSafeInteger(t.availableKg)||t.availableKg<1||t.availableKg>t.capacityKg)return 'Safar og‘irlik chegarasini tuzating.'
  if(!Number.isFinite(t.availableVolume)||t.availableVolume<.01||t.availableVolume>t.volume)return 'Safar hajmi kuzovdan oshadi.'
  return ''
}
export function auctionClosed(c,now=Date.now()){
  return !!c.closesAt&&Date.parse(c.closesAt)<=now
}
export function expiredOffer(o,c,now=Date.now()){
  const pickupEnd=c?.pickupDate&&Date.parse(c.pickupDate+'T23:59:59.999+05:00')
  return !!o.expiredAt||(o.status==='pending'&&((o.expiresAt&&Date.parse(o.expiresAt)<=now)||auctionClosed(c||{},now)||(pickupEnd&&pickupEnd<now)))
}
