import {fork} from 'node:child_process'
import {mkdtempSync,rmSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {openDatabase} from './database.mjs'

const demo=process.argv.includes('--demo')
const directory=demo?mkdtempSync(join(tmpdir(),'glava-portals-')):null
const database=directory?join(directory,'demo.sqlite'):null
const server=fileURLToPath(new URL('./server.mjs',import.meta.url))
const children=new Set()
let stopping=false

function stop(code){
 if(stopping)return
 stopping=true
 process.exitCode=code
 for(const child of children)child.kill()
}
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>stop(0))
process.on('exit',()=>{
 if(!directory)return
 for(const suffix of ['', '-wal', '-shm', '-journal'])rmSync(database+suffix,{force:true})
 rmdirSync(directory)
})

if(database){
 const temporary=openDatabase(database)
 temporary.db.exec('CREATE TABLE glava_temporary_demo (marker INTEGER PRIMARY KEY CHECK(marker=1)); INSERT INTO glava_temporary_demo VALUES (1)')
 temporary.db.close()
}
async function start(portal){
 const args=[`--portal=${portal}`]
 if(demo)args.push('--demo')
 const env=demo?{...process.env,GLAVA_LOCAL_DEMO_DB:database}:process.env
 const child=fork(server,args,{env,windowsHide:true})
 children.add(child)
 await new Promise((resolve,reject)=>{
  child.once('message',message=>{
   if(message.ready)resolve()
  })
  child.once('error',reject)
  child.once('exit',code=>{
   children.delete(child)
   if(!stopping){
    reject(new Error(`Кабинет ${portal} остановился (${code})`))
    stop(1)
   }
  })
 })
}

try{
 for(const portal of ['shop','reader','author','staff','super']){
  if(stopping)break
  await start(portal)
 }
}catch(error){
 console.error(error.message)
 stop(1)
}
