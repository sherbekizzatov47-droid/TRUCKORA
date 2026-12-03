import {DatabaseSync,backup} from 'node:sqlite'
import {mkdirSync,existsSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
if(existsSync(resolve(root,'.env')))process.loadEnvFile(resolve(root,'.env'))
const source=resolve(process.env.TRUCKORA_DB||resolve(root,'data/truckora.sqlite'))
const dir=resolve(process.env.TRUCKORA_BACKUP_DIR||resolve(root,'backups'));mkdirSync(dir,{recursive:true,mode:0o700})
const dest=resolve(dir,'truckora-'+new Date().toISOString().replace(/[:.]/g,'-')+'.sqlite')
const db=new DatabaseSync(source,{readOnly:true})
await backup(db,dest);db.close()
const check=new DatabaseSync(dest,{readOnly:true})
if(check.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Backup integrity check failed')
check.close();console.log(dest)
