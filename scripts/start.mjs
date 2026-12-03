// One local process serves the API and forwards the frontend port to that exact API.
import http from 'node:http'
import { randomBytes,timingSafeEqual } from 'node:crypto'
import { dirname,resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync,readFileSync,writeFileSync,mkdirSync,unlinkSync } from 'node:fs'
import { spawn } from 'node:child_process'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
if(Number(process.versions.node.split('.')[0])!==24)throw Error('TRUCKORA requires Node.js 24 LTS.')
if(existsSync(resolve(root,'.env')))process.loadEnvFile(resolve(root,'.env'))
const host='127.0.0.1', port=Number(process.env.PORT||4000), web=Number(process.env.FRONTEND_PORT||5173)
const runtime=resolve(process.env.TRUCKORA_RUNTIME||resolve(root,'data/runtime'))
const controlFile=resolve(runtime,'control-'+web+'.json')
if(process.argv.includes('--stop')){
  if(!existsSync(controlFile)){console.log('No running instance recorded.');process.exit(0)}
  const {key}=JSON.parse(readFileSync(controlFile,'utf8'))
  const res=await fetch('http://'+host+':'+web+'/__truckora_stop',{method:'POST',headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(3000)})
  if(res.status!==204)throw Error('Unable to verify the running Truckora instance.')
  console.log('Shutdown requested.');process.exit(0)
}
if(!existsSync(resolve(root,'frontend/dist/index.html'))||!existsSync(resolve(root,'backend/server.bundle.mjs')))throw Error('Missing release build. Run npm run setup and npm run build.')
const key=randomBytes(32).toString('hex')
const filesMatch=()=>{try{return JSON.parse(readFileSync(controlFile,'utf8')).key===key}catch{return false}}
let backend,closing=false
const gateway=http.createServer((req,res)=>{
  if(req.url==='/__truckora_stop'){
    const a=Buffer.from(req.headers.authorization||''),b=Buffer.from('Bearer '+key)
    if(req.method!=='POST'||a.length!==b.length||!timingSafeEqual(a,b)){res.writeHead(403).end();return}
    res.writeHead(204).end();setImmediate(()=>close(0));return
  }
  if(!backend||backend.exitCode!==null){res.writeHead(503).end();return}
  const upstream=http.request({host,port,method:req.method,path:req.url,headers:req.headers},reply=>{res.writeHead(reply.statusCode,reply.headers);reply.pipe(res)})
  upstream.on('error',()=>{if(!res.headersSent)res.writeHead(503);res.end('Truckora API unavailable')})
  req.pipe(upstream)
})
function close(code){
  if(closing)return;closing=true
  if(filesMatch())unlinkSync(controlFile)
  gateway.close();gateway.closeAllConnections()
  if(backend&&backend.exitCode===null&&backend.signalCode===null){backend.once('exit',()=>process.exit(code));backend.kill();setTimeout(()=>{backend.kill('SIGKILL');process.exit(code)},3000).unref()}
  else process.exit(code)
}
process.on('SIGTERM',()=>close(0));process.on('SIGINT',()=>close(0))
try{
  await new Promise((ok,no)=>{gateway.once('error',no);gateway.listen(web,host,ok)})
  // Reserve the backend port before starting our child. The child also must report readiness.
  const preflight=http.createServer()
  await new Promise((ok,no)=>{preflight.once('error',no);preflight.listen(port,host,()=>preflight.close(ok))})
  backend=spawn(process.execPath,[resolve(root,'backend/server.bundle.mjs')],{cwd:root,env:{NODE_USE_ENV_PROXY:'1',...process.env,PORT:String(port),QY_BIND_HOST:host},stdio:['ignore','inherit','inherit','ipc']})
  backend.once('error',e=>{console.error(e.message);close(1)})
  backend.once('exit',code=>{if(!closing)close(code||1)})
  await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('API startup timed out')),20000);backend.once('message',()=>{clearTimeout(timer);ok()})})
  const url='http://'+host+':'+web
  if(!(await (await fetch(url+'/api/health')).json()).ok||!(await (await fetch(url)).text()).includes('id="root"'))throw Error('Frontend or API health check failed.')
  mkdirSync(runtime,{recursive:true,mode:0o700});writeFileSync(controlFile,JSON.stringify({key}),{mode:0o600})
  console.log('TRUCKORA ready at '+url)
  if(process.argv.includes('--open')&&process.platform==='win32')spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{detached:true,stdio:'ignore'}).unref()
}catch(e){console.error(e.message);close(1)}
