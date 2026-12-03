import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {mkdtempSync,readFileSync,rmSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
test('upgrade populated schema v1, reopen v11 and restore online backup',()=>{
  const dir=mkdtempSync(resolve(tmpdir(),'truckora-restore-')),file=resolve(dir,'old.sqlite')
  try{
    const old=new DatabaseSync(file)
    old.exec(readFileSync(resolve(root,'backend/migrations/001.sql'),'utf8')+'; PRAGMA user_version=1;')
    old.prepare("INSERT INTO users(email,name,phone,role,salt,hash) VALUES(?,?,?,'owner',?,?)").run('v1@invalid.test','Upgrade','+998901234555','salt','hash')
    old.close()
    const env={...process.env,TRUCKORA_DB:file,TRUCKORA_BACKUP_DIR:dir}
    for(let i=0;i<2;i++)execFileSync(process.execPath,['--input-type=module','-e',"import {db} from './backend/db.js';db.close()"],{cwd:root,env})
    execFileSync(process.execPath,['scripts/backup.mjs'],{cwd:root,env})
    const db=new DatabaseSync(resolve(dir,readdirSync(dir).find(x=>x.startsWith('truckora-'))),{readOnly:true})
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
    assert.equal(db.prepare('PRAGMA user_version').get().user_version,11)
    assert.equal(db.prepare('SELECT name FROM users WHERE email=?').get('v1@invalid.test').name,'Upgrade')
    assert.equal(db.prepare('SELECT count(*) n FROM driver_checks').get().n,0)
    db.close()
  }finally{rmSync(dir,{recursive:true,force:true})}
})
