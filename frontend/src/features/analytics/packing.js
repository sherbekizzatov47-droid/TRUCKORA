// metres and kg; a face in contact with another face is allowed.
const tolerance = 1e-7
const validNumber = (v, min, max) => Number.isFinite(v) && v >= min && v <= max
const rounded = v => Math.round(v * 1e5) / 1e5
const between = (value, min, max) => value >= min - tolerance && value <= max + tolerance

export function validateManifest(trailer, types) {
  if (!trailer || !validNumber(trailer.length, .1, 30) || !validNumber(trailer.width, .1, 5) ||
      !validNumber(trailer.height, .1, 5) || !validNumber(trailer.capacity, 1, 60000)) {
    throw Error('Kuzov o‘lchami yoki sig‘imini tekshiring.')
  }
  if (!Array.isArray(types) || !types.length || types.length > 20) throw Error('1–20 xil yuk kiriting.')
  let total = 0
  for (const t of types) {
    if (!t || typeof t.name !== 'string' || t.name.trim().length < 1 || t.name.length > 80 ||
        !['box', 'pallet'].includes(t.kind) || ![t.x, t.y, t.z].every(v => validNumber(v, .01, 30)) ||
        !validNumber(t.kg, .01, 60000) || !Number.isInteger(t.count) || t.count < 1 ||
        typeof t.rotate !== 'boolean') throw Error('Yuk o‘lchami, turi, soni va vaznini tekshiring.')
    total += t.count
  }
  if (total > 500) throw Error('Bir rejaga 500 tagacha yuk sig‘adi.')
}
function boxAt(types, pos) {
  const [type, unit, x, y, z, turn] = pos
  const t = types[type]
  return {type, unit, x, y, z, a: turn ? t.y : t.x, b: turn ? t.x : t.y, h: t.z, kg:t.kg, kind:t.kind}
}
function intersects(a, b) {
  return a.x < b.x+b.a-tolerance && b.x < a.x+a.a-tolerance &&
         a.y < b.y+b.b-tolerance && b.y < a.y+a.b-tolerance &&
         a.z < b.z+b.h-tolerance && b.z < a.z+a.h-tolerance
}
function fits(t,b) {
  return between(b.x,0,t.length-b.a) && between(b.y,0,t.width-b.b) && between(b.z,0,t.height-b.h)
}
function supported(b, boxes) {
  if (b.z <= tolerance) return true
  return boxes.some(p =>
    Math.abs(p.z+p.h-b.z) <= tolerance && between(b.x,p.x,p.x+p.a-b.a) &&
    between(b.y,p.y,p.y+p.b-b.b))
}
export function inspectLoad(trailer, types, positions) {
  validateManifest(trailer,types)
  if (!Array.isArray(positions) || positions.length > 500) throw Error('Joylashuvlar ro‘yxati yaroqsiz.')
  const keys = new Set(), boxes = []
  let kg = 0, volume = 0
  for (const p of positions) {
    if (!Array.isArray(p) || p.length !== 6) throw Error('Joylashuv formati xato.')
    const [type,unit,x,y,z,turn] = p
    if (!Number.isInteger(type) || type<0 || type>=types.length || !Number.isInteger(unit) ||
        unit<0 || unit>=types[type].count || ![x,y,z].every(v=>validNumber(v,0,30)) || ![0,1].includes(turn)) {
      throw Error('Yuk raqami yoki koordinatalar noto‘g‘ri.')
    }
    const key=type+':'+unit
    if (keys.has(key)) throw Error('Bitta yuk ikki marta joylashtirilgan.')
    const b=boxAt(types,p)
    if (!fits(trailer,b)) throw Error('Yuk kuzov chegarasidan tashqarida.')
    if (boxes.some(existing=>intersects(existing,b))) throw Error('Yuklar o‘zaro to‘qnashadi.')
    if (!supported(b,boxes)) throw Error('Yuk ostiga tayanch kerak. Pastki yukni birinchi joylashtiring.')
    keys.add(key);boxes.push(b);kg+=b.kg;volume+=b.a*b.b*b.h
  }
  if(kg>trailer.capacity+tolerance)throw Error('Maksimal yuk vazni oshib ketdi.')
  // Assume each item's mass is uniformly distributed within its declared envelope.
  const center=kg ? boxes.reduce((c,b)=>({
    x:c.x+(b.x+b.a/2)*b.kg/kg,y:c.y+(b.y+b.b/2)*b.kg/kg,z:c.z+(b.z+b.h/2)*b.kg/kg
  }),{x:0,y:0,z:0}) : null
  const requested=types.reduce((n,t)=>n+t.count,0)
  return {boxes,center,loaded:boxes.length,requested,unplaced:requested-boxes.length,kg:rounded(kg),volume:rounded(volume),
    remaining:rounded(trailer.length*trailer.width*trailer.height-volume),remainingKg:rounded(trailer.capacity-kg)}
}

// Deterministic orthogonal packing heuristic. Try the three exposed corners of each placed box.
export function autoLoad(trailer, types) {
  validateManifest(trailer,types)
  const boxes=[], positions=[]
  let candidates=[[0,0,0]], kg=0
  for (const [type,t] of types.entries()) {
    for (let unit=0; unit<t.count; unit++) {
      if(kg+t.kg>trailer.capacity+tolerance)break
      let placed=false
      const directions=t.rotate?[1,0]:[0,1]
      for(const [x,y,z] of candidates) {
        for(const turn of directions){
          const p=[type,unit,x,y,z,turn], b=boxAt(types,p)
          if(!fits(trailer,b)||boxes.some(old=>intersects(old,b))||!supported(b,boxes))continue
          positions.push(p);boxes.push(b);kg+=t.kg
          const next=candidates.filter(pt=>pt[0]!==x||pt[1]!==y||pt[2]!==z)
          const fresh=[[rounded(x+b.a),y,z],[x,rounded(y+b.b),z],[x,y,rounded(z+b.h)]]
          for(const point of fresh) {
            if(point[0]>=trailer.length||point[1]>=trailer.width||point[2]>=trailer.height)continue
            if(!next.some(o=>o.every((v,i)=>v===point[i])))next.push(point)
          }
          candidates=next.sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0]-b[0])
          placed=true;break
        }
        if(placed)break
      }
      if(!placed)break
    }
  }
  return positions
}
