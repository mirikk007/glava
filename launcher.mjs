import {spawn} from 'node:child_process'
const url=process.argv.includes('--demo')?'http://127.0.0.1:4174/':'http://127.0.0.1:4173/'
const running=async()=>{
 try{return (await (await fetch(url,{signal:AbortSignal.timeout(1500)})).text()).includes('Глава — книжная платформа')}
 catch{return false}
}
if(!await running())await import('./server.mjs')
if(await running())spawn('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true,detached:true,stdio:'ignore'}).unref()
