import {migrateSettlement} from './settlement.mjs'
import {reviewNext} from './ai-review.mjs'
import {checkDeadlines} from './serials.mjs'
import { createServer } from 'node:http'
import { readFileSync,existsSync,mkdirSync,writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { openDatabase } from './database.mjs'
import { bootstrap } from './security.mjs'
import { makeAPI } from './api.mjs'

const root=fileURLToPath(new URL('./public/',import.meta.url))
const demo=process.argv.includes('--demo')
const portalPorts={shop:['GLAVA_PORT',4210],reader:['GLAVA_READER_PORT',4211],author:['GLAVA_AUTHOR_PORT',4212],staff:['GLAVA_ADMIN_PORT',4213],super:['GLAVA_SUPER_PORT',4214]}
const portalArgument=process.argv.find(arg=>arg.startsWith('--portal='))
const selectedPortal=portalArgument?.slice('--portal='.length)
if(portalArgument&&!Object.hasOwn(portalPorts,selectedPortal))throw Error('Неизвестный кабинет')
const adminOnly=process.argv.includes('--admin')||['staff','super'].includes(selectedPortal)
const runsMaintenance=!adminOnly&&(!selectedPortal||selectedPortal==='shop')
function shopUrl(key){
 const value=process.env[key]
 if(!value)return ''
 try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.href:''}
 catch{return ''}
}
const shop={
 phone:(process.env.GLAVA_SHOP_PHONE||'').slice(0,40),
 hours:(process.env.GLAVA_SHOP_HOURS||'').slice(0,120),
 email:/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(process.env.GLAVA_SHOP_EMAIL||'')?process.env.GLAVA_SHOP_EMAIL:'',
 social:shopUrl('GLAVA_SHOP_SOCIAL'),
 marketplace:shopUrl('GLAVA_SHOP_MARKETPLACE'),
 newsletter:shopUrl('GLAVA_SHOP_NEWSLETTER')
}
const data=new URL('./data/',import.meta.url)
if(!demo)mkdirSync(data,{recursive:true})
const isolatedDemo=Boolean(demo&&selectedPortal&&process.send&&process.env.GLAVA_LOCAL_DEMO_DB)
const dbPath=demo?(isolatedDemo?process.env.GLAVA_LOCAL_DEMO_DB:':memory:'):(process.env.GLAVA_DB||fileURLToPath(new URL('store.sqlite',data)))
const db=openDatabase(dbPath)
migrateSettlement(db)
const reviewModel=process.env.GLAVA_REVIEW_MODEL
if(runsMaintenance&&!demo&&reviewModel&&process.env.OLLAMA_NO_CLOUD==='1'&&/^[\w./:-]{1,120}$/.test(reviewModel)&&!/cloud/i.test(reviewModel)){
 let checking=false
 setInterval(async()=>{
  if(checking)return
  checking=true
  try{await reviewNext(db,reviewModel)}
  catch{console.error('Не удалось сохранить результат ИИ-проверки')}
  finally{checking=false}
 },5000).unref()
}
function scanDeadlines(){
 try{db.tx(()=>checkDeadlines(db))}
 catch(error){console.error('Ошибка проверки сроков',error.message)}
}
if(runsMaintenance){
 scanDeadlines()
 setInterval(scanDeadlines,30000).unref()
}
if(!demo&&runsMaintenance){
 const codes=bootstrap(db)
 if(codes.length)writeFileSync(new URL('first-access.txt',data),'Глава. Одноразовые приглашения на 24 часа. Храните отдельно.\n'+codes.join('\n')+'\n', {mode:0o600})
}
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css',jpg:'image/jpeg',webp:'image/webp',svg:'image/svg+xml'}
function listen(adminOnly,portal=null,portalPort=null){
const port=portalPort??(adminOnly?Number(process.env.GLAVA_ADMIN_PORT||(demo?4201:4200)):Number(process.env.GLAVA_PORT||(demo?4174:4173)))
const sessionName=(portal?'glava_'+portal:adminOnly?'glava_admin':'glava')+(demo?'_demo':'')
const failed=[]
const api=makeAPI(db,{demo,adminOnly,portal,isolatedDemo})
const hosts=['127.0.0.1:'+port,'localhost:'+port]
createServer(async(req,res)=>{
 const send=(status,out)=>{res.statusCode=status;res.end(JSON.stringify(out))}
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Type','application/json; charset=utf-8')
 try{
  if(!hosts.includes(req.headers.host))return send(403,{error:'Только локальный доступ'})
  if(req.method==='POST'&&/^\/api\/[a-z]+$/.test(req.url)){
   if(req.headers.origin!=='http://'+req.headers.host||req.headers['content-type']!=='application/json')return send(403,{error:'Доступ запрещён'})
   let bytes=0,chunks=[]
   for await(const part of req){bytes+=part.length;if(bytes>6000000)return send(413,{error:'Размер книги превышает 6 МБ'});chunks.push(part)}
    let body
   try{body=JSON.parse(Buffer.concat(chunks).toString())}
   catch{return send(400,{error:'Некорректный запрос'})}
   if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'Некорректный запрос'})
   const token=req.headers.cookie?.split('; ').find(s=>s.startsWith(sessionName+'='))?.split('=')[1]||''
   const action=req.url.slice(5)
   const limited=['login','activate','enroll','register'].includes(action)
   while(failed.length&&failed[0]<Date.now()-60000)failed.shift()
   if(limited&&failed.length>=12)return send(429,{error:'Слишком много неудачных попыток, повторите через минуту'})
   let result
   try{result=api(action,body,token,(v,ttl)=>res.setHeader('Set-Cookie',sessionName+'='+v+'; Path=/; HttpOnly; SameSite=Strict'+(ttl===null?'':'; Max-Age='+(ttl||0))))}
   catch(e){if(limited)failed.push(Date.now());throw e}
   if(action==='state'){
    result.shop=shop
    for(const [role,[key,fallback]] of Object.entries(portalPorts)){
     result[role+'Portal']='http://127.0.0.1:'+Number(process.env[key]||fallback)
    }
   }
   return send(200,result)
  }
  const path=req.url.split('?',1)[0]
  const asset=/^\/banner-(\d+)\.jpg$/.exec(path)
  if(req.method==='GET'&&asset&&!adminOnly){
   const image=api('bannerimage',{id:Number(asset[1])},'',()=>{})
   res.setHeader('Content-Type','image/jpeg')
   return res.end(Buffer.from(image.split(',')[1],'base64'))
  }
  const entry=adminOnly?'admin.html':'index.html'
  const file=path==='/'?entry:path.slice(1)
  if(file.endsWith('.html')&&file!==entry)return send(404,{error:'Страница недоступна'})
  const type=mime[file.split('.').at(-1)]
  if(req.method!=='GET'||!/^[-\w]+\.\w+$/.test(file)||!type||!existsSync(root+file))return send(404,{error:'Страница не найдена'})
  res.setHeader('Content-Type',type)
  if(file.endsWith('.webp'))res.setHeader('Cache-Control','public,max-age=3600')
  if(file===entry&&portal){
   const html=readFileSync(root+file,'utf8')
   return res.end(html.replace('<html ','<html data-portal="'+portal+'" '))
  }
  res.end(readFileSync(root+file))
 }catch(e){
  if(!e.status)console.error('Ошибка обработки запроса')
  send(e.status||500,{error:e.status?e.message:'Не удалось завершить запрос'})
 }
}).listen(port,'127.0.0.1',()=>{
 console.log((adminOnly?'Глава · Управление':'Глава')+' — http://127.0.0.1:'+port)
 process.send?.({ready:true,portal})
})
}
if(selectedPortal){
 const [key,fallback]=portalPorts[selectedPortal]
 listen(adminOnly,selectedPortal,Number(process.env[key]||fallback))
}else if(!adminOnly&&process.argv.includes('--portals')){
 listen(false,'shop',Number(process.env.GLAVA_PORT||4210))
 listen(false,'reader',Number(process.env.GLAVA_READER_PORT||4211))
 listen(false,'author',Number(process.env.GLAVA_AUTHOR_PORT||4212))
 listen(true,'staff',Number(process.env.GLAVA_ADMIN_PORT||4213))
 listen(true,'super',Number(process.env.GLAVA_SUPER_PORT||4214))
}else{
 listen(adminOnly)
 if(demo&&!adminOnly&&process.argv.includes('--with-admin'))listen(true)
}
