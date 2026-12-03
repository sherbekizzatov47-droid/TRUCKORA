import { DatabaseSync } from 'node:sqlite'
import { mkdirSync, readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomBytes, scryptSync } from 'node:crypto'

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
export const dbPath = resolve(process.env.TRUCKORA_DB || resolve(root,'data','truckora.sqlite'))
mkdirSync(dirname(dbPath),{recursive:true,mode:0o700})
export const db = new DatabaseSync(dbPath)
db.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;')
export const one = (sql,...args) => db.prepare(sql).get(...args)
export const all = (sql,...args) => db.prepare(sql).all(...args)
export const run = (sql,...args) => db.prepare(sql).run(...args)
export function transaction(fn) {
  db.exec('BEGIN IMMEDIATE')
  try { const result=fn(); db.exec('COMMIT'); return result }
  catch (error) { db.exec('ROLLBACK'); throw error }
}
transaction(() => {
  const version=one('PRAGMA user_version').user_version
  const dir=resolve(root,'backend/migrations')
  const files=readdirSync(dir).filter(f=>/^\d{3}\.sql$/.test(f)).sort()
  const latest=Number(files.at(-1).slice(0,3))
  if(version>latest) throw Error('Unsupported database version')
  if(version<1){
  db.exec(readFileSync(resolve(root,'backend/migrations/001.sql'),'utf8'))
  const legacy=resolve(root,'backend/accounts.local.json')
  if(existsSync(legacy)){
    for(const u of JSON.parse(readFileSync(legacy,'utf8'))){
      if(!['owner','driver','business'].includes(u.role)||!/^([a-f0-9]{128})$/i.test(u.hash)) throw Error('Invalid legacy user')
      run("INSERT INTO users(email,name,phone,role,salt,hash) VALUES(?,?,'',?,?,?)",u.login,u.label,u.role,u.salt,u.hash)
    }
  }
  db.exec('PRAGMA user_version=1')
  }
  for(const file of files){
    const next=Number(file.slice(0,3))
    if(next>1&&next>version){db.exec(readFileSync(resolve(dir,file),'utf8'));db.exec('PRAGMA user_version='+next)}
  }
})
export function passwordHash(password,salt=randomBytes(16).toString('hex')){
  return {salt,hash:scryptSync(password,salt,64).toString('hex')}
}
const adminPassword=process.env.QY_LOCAL_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD
if(adminPassword){
  if(adminPassword.length<12) throw Error('Admin password must have at least 12 characters')
  const email=(process.env.QY_LOCAL_ADMIN_EMAIL||'admin@qaytishyuk.test').trim().toLowerCase()
  const {salt,hash}=passwordHash(adminPassword)
  const found=one('SELECT role FROM users WHERE email=?',email)
  if(found && found.role!=='admin') throw Error('Admin email belongs to another account')
  if(!found) run("INSERT INTO users(email,name,phone,role,salt,hash,onboarded) VALUES(?,'Administrator','','admin',?,?,1)",email,salt,hash)
}
