import {setLanguage,t,languageMenu} from './locale.js'
import {submitPass} from './passes.js'
import {printDialog,submitPrint} from './printing.js'
import {demandDialog,observeDemand,submitDemand} from './demand.js'
import {serialDialog,submitSerial} from './serials.js'
import {promotionDialog,submitPromotion} from './promotions.js'
import {socialAction,socialSubmit,focusTarget,poll} from './community.js'
import {$,S,esc,api,refresh,btn,dialog,toast,go,current,redirect,staff,getBook,shelf,empty,error} from './ui.js'
import {header,footer,home,syncBrowse,queueSlide,detail,writer,catalog,cartPage,checkoutPage,checkout,applyCode,buyAtQuote} from './store.js'
import {auth,accountMenu,account,library,read,readerAction,stopReading} from './reader.js'
import {studio,edit,editAction,leaveEditor} from './studio.js'
import {adminArea,filterRows} from './desk.js'
import {deskAction,handleTask} from './actions.js'
import {isStaff} from './policy.js'

const firstSourceKey='glava.firstSource'
if(!sessionStorage.getItem(firstSourceKey)){
 const query=new URLSearchParams(location.search)
 sessionStorage.setItem(firstSourceKey,(query.get('utm_source')||'direct').slice(0,64))
}
let demandObserver
let destination='',revision=0,pendingAction,renderedLocation
async function render(keep=false){
 const top=scrollY,seq=++revision
 stopReading();$('#modal').close()
 try{await leaveEditor()}catch(e){
  if(!confirm(e.message+'\nИзменения не сохранены. Покинуть редактор?')){
    history.replaceState(null,'',$('#editor')?.dataset.path||'#edit/new')
    return
  }
 }
 try{
  await refresh()
  if(seq!==revision)return
  let [path,arg,n]=current()
  const guarded=['library','studio','edit','account','admin','cart','checkout'].includes(path)&&!S.me
  const pages={home,catalog,cart:cartPage,checkout:()=>checkoutPage(Number(arg)),book:()=>detail(arg),writer:()=>writer(arg),read:()=>read(Number(arg),Number(n)),library:()=>library(arg),account:()=>account(arg),studio:()=>studio(arg),edit:()=>edit(Number(arg)||0),admin:()=>adminArea(arg)}
  const content=guarded?empty('Войдите, чтобы продолжить')+btn('auth','Войти','primary'):await (Object.hasOwn(pages,path)?pages[path]():home())
  if(seq!==revision)return
  const discovery=!path||path==='home'||path==='catalog'
  if(discovery){
   const updated=location.hash!==renderedLocation&&renderedLocation!==undefined
   if(!$('.discovery-content')){
    $('#page').innerHTML=header()+'<main class="wrap"><nav class="browse" aria-label="'+t('Разделы каталога')+'"></nav><div class="discovery-content"></div></main>'+footer()
   }else{
    $('#page > header').outerHTML=header()
    $('#page > footer').outerHTML=footer()
   }
   syncBrowse($('.browse'))
   const panel=$('.discovery-content')
   panel.innerHTML=updated?'<div class="section-arrive">'+content+'</div>':content
  }else{
   $('#page').innerHTML=(path==='read'?'':header())+'<main class="wrap">'+content+'</main>'+(path==='read'?'':footer())
  }
  renderedLocation=location.hash
  queueSlide()
  demandObserver?.disconnect()
  demandObserver=observeDemand()
  filterRows()
  if($('#editor'))$('#editor').dataset.path=location.hash
  scrollTo(0,keep?top:0)
  const focus=new URLSearchParams(location.hash.split('?')[1]).get('focus')
  if(focus&&!keep)requestAnimationFrame(()=>focusTarget(focus))
  if(guarded)login(location.hash.slice(1))
  else if(pendingAction&&S.me&&!staff()){
   const {act,id,chapter,pendingValue}=pendingAction
   pendingAction=null
   if(act==='social')await socialAction(pendingValue,render)
   if(act==='demand')demandDialog(id)
   if(act==='cartadd')await update('cartadd',{id},'Книга добавлена в корзину')
   if(act==='buy'&&getBook(id)&&!getBook(id).owned)await checkout(id,chapter)
   if(act==='bookmark'&&!shelf(id)?.saved)await update('bookmark',{id},'Добавлено на полку')
  }
 }catch(e){$('#page').innerHTML='<main class="wrap">'+empty('Не удалось открыть страницу',esc(e.message),'catalog')+btn('refresh','Повторить')+'</main>'}
}
function login(target='',mode='login',after=null){destination=target;pendingAction=after;auth(mode,target)}
function change(path){
 $('#modal').close()
 if(location.hash==='#'+path)return render()
 go(path)
}
function signedIn(u){
 const head=destination.split('/')[0]
 let path=isStaff(u.role)?'admin':u.role==='author'?'studio':'library'
 if(isStaff(u.role))pendingAction=null
 if(destination&&!isStaff(u.role)&&!['admin','studio','edit'].includes(head))path=destination
 if(head==='studio'&&u.role==='author')path='studio'
 destination=''
 change(path)
}
async function update(act,data,msg){
 await api(act,data);await render(true);if(msg)toast(msg)
}
function message(action,id,title,field,label){
 dialog(title,`<form id="message" data-action="${action}" data-id="${id}" class="stack"><label>${field}<textarea name="${action==='refund'?'reason':'answer'}" maxlength="600" required></textarea></label><button class="primary">${label}</button></form>`)
}
async function click(el){
 const act=el.dataset.act,v=el.dataset.val||'',id=Number(v.split(':')[0]),[type,key]=v.split(':')
 switch(act){
  case 'close':return $('#modal').close()
  case 'language':{
   const menu=$('#language-picker')
   menu.open=false
   if(setLanguage(v)){
    if(current()[0]==='edit')menu.outerHTML=languageMenu()
    else await render(true)
   }
   return $('#language-picker summary')?.focus({preventScroll:true})
  }
  case 'refresh':return render(true)
  case 'auth':return login(['library','studio','edit','account','admin'].includes(current()[0])?location.hash.slice(1):'')
  case 'authmode':return auth(v,destination)
  case 'demo':return signedIn(await api('demo',{id}))
  case 'account':return accountMenu()
  case 'switch':return login('','demo')
  case 'logout':await api('logout');return change('home')
  case 'become':await api('become');return change('studio')
  case 'bookmark':
   if(!S.me)return login(location.hash.slice(1)||'home','login',{act,id})
   return update('bookmark',{id},shelf(id)?.saved?'Убрано из отложенных':'Добавлено на полку')
  case 'pin':
   if(!S.me)return login(location.hash.slice(1))
   return update('pin',{id,chapter:+key},+key<0?'Закладка удалена':'Глава отмечена')
  case 'theme':case 'font':case 'toc':return readerAction(act,v)
  case 'sharebook':{
   const url=new URL(location.pathname,location.origin)
   url.hash='book/'+id
   try{await navigator.clipboard.writeText(url.href);toast('Ссылка на книгу скопирована')}
   catch{dialog('Поделиться книгой',`<input aria-label="Ссылка на книгу" readonly value="${esc(url.href)}">`)}
   return
  }
  case 'cartadd':
   if(!S.me)return login(location.hash.slice(1),'login',{act,id})
   return update(act,{id},'Книга добавлена в корзину')
  case 'cartremove':return update(act,{id},'Книга удалена из корзины')
  case 'cartcancel':return update(act,{id},'Оформление отменено')
  case 'buy':
   if(!S.me)return login(location.hash.slice(1)||'home','login',{act,id,chapter:Number(key)||0})
   return checkout(id,Number(key)||0)
  case 'pay':{
   await buyAtQuote(id)
   toast('Покупка подтверждена. Книга на вашей полке')
   return change('read/'+id+'/'+key)
  }
  case 'refund':return message('refund',id,'Возврат заказа №'+id,'Причина возврата','Отправить заявку')
  case 'social':
   if(!S.me&&v!=='jump:')return login(location.hash.slice(1),'login',{act,pendingValue:v})
   return socialAction(v,render)
  case 'serial':return serialDialog(id)
  case 'printstep':return printDialog(id,key)
  case 'demand':
   if(!S.me)return login(location.hash.slice(1),'login',{act,id})
   return demandDialog(id)
  case 'promotion':return promotionDialog(type,Number(key))
  case 'desk':return deskAction(v,render)
  case 'withdraw':return update(act,{},'Заявка на выплату создана')
  default:return editAction(act,el)
 }
}
document.addEventListener('click',async e=>{
 const languages=$('#language-picker')
 if(languages?.open&&!languages.contains(e.target))languages.open=false
 if(e.target===$('#modal')&&!e.target.matches(':hover'))$('#modal').close()
 const a=e.target.closest('a')
 if(a){
  $('#modal').close()
  if(a.hash===location.hash){e.preventDefault();render()}
  return
 }
 const el=e.target.closest('button[data-act]')
 if(!el||el.disabled)return
 el.disabled=true
 try{await click(el)}catch(err){error(err)}finally{el.disabled=false}
})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,data=Object.fromEntries(new FormData(f)),submit=e.submitter
 if(submit)submit.disabled=true
 try{
  if(f.id==='serialform'){if(await submitSerial(f,data,submit?.value))await render(true);return}
  if(f.id==='cartform'){
   const items=new FormData(f).getAll('book').map(Number)
   const order=await api('cartquote',{items})
   return change('checkout/'+order.id)
  }
  if(f.id==='cartpay'){
   if(data.accept!=='on')return
   await api('cartpay',{id:Number(f.dataset.id),total:Number(f.dataset.total),test:true})
   toast('Книги добавлены на вашу полку')
   return render(true)
  }
  if(f.id==='promoquote')return await applyCode(f,data.code)
  if(f.id==='promotionform'){await submitPromotion(f,data);return render(true)}
  if(f.id==='socialform')return await socialSubmit(f,render)
  if(['task','lookup'].includes(f.id))return await handleTask(f,render)
  if(f.matches('.passform')){await submitPass(f,data,submit.value);return render(true)}
  if(f.id==='printform'){await submitPrint(f,data);return render(true)}
  if(f.id==='demandperiod')return change('admin/demand?'+new URLSearchParams(data))
  if(f.id==='demandrequest'||f.classList.contains('demandsetup')){
   await submitDemand(f,data)
   return render(true)
  }
  if(f.id==='analyticsperiod')return change('admin/analytics?'+new URLSearchParams(data))
  if(f.id==='channelcost'){
   await api('channelcost',{month:data.month,channel:data.channel,amount:Math.round(Number(data.amount)*100)})
   await render(true);return toast('Расходы сохранены')
  }
  if(f.id==='login'){
   if(f.dataset.mode==='register')data.channel=sessionStorage.getItem(firstSourceKey)
   signedIn(await api(f.dataset.mode,data))
  }
  if(f.id==='search'||f.id==='filters'){
   const params=new URLSearchParams(Object.entries(data).filter(([,v])=>v.trim()))
   change('catalog'+(params.size?'?'+params:''))
  }
  if(f.id==='profile'||f.id==='ticket')await update(f.id,data,f.id==='ticket'?'Вопрос отправлен':'Изменения сохранены')
  if(f.id==='message')await update(f.dataset.action,{...data,id:+f.dataset.id},'Отправлено')
 }catch(err){error(err)}finally{if(submit)submit.disabled=false}
})
document.addEventListener('change',e=>{
 if(e.target.closest('#filters'))$('#filters').requestSubmit()
})
document.addEventListener('keydown',e=>{
 const languages=$('#language-picker')
 if(e.key==='Escape'&&languages?.open){
  languages.open=false
  languages.querySelector('summary').focus()
  return
 }
 if(e.target.id==='desksearch')return
 if(e.key==='/'&&!$('#modal').open&&!e.target.matches('input,textarea,select')&&$('#search input')){e.preventDefault();$('#search input').focus()}
})
addEventListener('hashchange',()=>render())
history.scrollRestoration='manual'
render()
setInterval(()=>poll(render),25000)
addEventListener('focus',()=>poll(render))
