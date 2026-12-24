import {readerEntry,readerDashboard,entryClick,entrySubmit,workTask,submitWorkTask,authorArtwork} from './workspaces.js'
import {t as tr,htmlText as trHtml,setLanguage,currentLanguage,t,languageMenu} from './locale.js'
import {postalOrder,postalStep,submitPostal} from './postal.js'
import {openFilters,restoreFilterFocus,focusOnResults} from './filters.js'
import {cartDrawer,collections,shopInfo,showOffers} from './merchandising.js'
import {submitPrivilege,privilegeDialog,bannerDialog,submitBanner} from './privileges.js'
import {submitPass} from './passes.js'
import {printDialog,submitPrint} from './printing.js'
import {demandDialog,observeDemand,submitDemand} from './demand.js'
import {serialDialog,submitSerial} from './serials.js'
import {promotionDialog,submitPromotion} from './promotions.js'
import {socialAction,socialSubmit,focusTarget,poll} from './community.js'
import {$,S,esc,api,refresh,mainMenuLink,btn,dialog,toast,go,current,redirect,staff,getBook,shelf,empty,error,money} from './ui.js'
import {header,footer,home,syncBrowse,queueSlide,detail,writer,catalog,cartPage,checkoutPage,checkout,applyCode,buyAtQuote} from './store.js'
import {auth,accountMenu,account,library,read,readerAction,stopReading} from './reader.js'
import {studio,deleteDraft,edit,editAction,leaveEditor} from './studio.js'
import {adminArea,filterRows} from './desk.js'
import {deskAction,handleTask} from './actions.js'
import {isStaff} from './policy.js'

const firstSourceKey='glava.firstSource'
if(!sessionStorage.getItem(firstSourceKey)){
 const query=new URLSearchParams(location.search)
 sessionStorage.setItem(firstSourceKey,(query.get('utm_source')||'direct').slice(0,64))
}
const portal=document.documentElement.dataset.portal
const adminOnly=document.documentElement.hasAttribute('data-admin')
let demandObserver
const searchWidth=new ResizeObserver(([{target,contentRect}])=>{
 target.placeholder=t(contentRect.width<104?tr("Поиск"):contentRect.width<180?tr("Поиск книг"):tr("Книга, автор или серия"))
})
let destination='',revision=0,pendingAction,renderedLocation,authorTabTarget
let languageReading=null
try{languageReading=JSON.parse(sessionStorage.getItem('glava.languageReading'))}catch{}
sessionStorage.removeItem('glava.languageReading')
async function render(keep=false,{keepCartDrawer=false}={}){
 const top=scrollY,seq=++revision
 const scrollToAuthorTabs=authorTabTarget===location.hash
 authorTabTarget=undefined
 const previousReading=stopReading()||languageReading
 languageReading=null
 if(!keepCartDrawer||!$('#modal.cart-drawer[open]'))$('#modal').close()
 try{await leaveEditor()}catch(e){
  if(!confirm(e.message+`
${tr("Изменения не сохранены. Покинуть редактор?")}`)){
    history.replaceState(null,'',$('#editor')?.dataset.path||'#edit/new')
    return
  }
 }
 try{
  await refresh()
  if(seq!==revision)return
  let [path,arg,n]=current()
  if(adminOnly){
   const {adminPage}=await import('./admin.js')
   if(seq!==revision)return
   const html=await adminPage(path==='admin'?arg:undefined)
   if(seq!==revision)return
   $('#page').innerHTML=html
   filterRows()
   scrollTo(0,keep?top:0)
   return
  }
  if(!path&&portal==='author')path='studio'
  if(portal==='reader'&&(!path||['studio','edit'].includes(path)))path='dashboard'
  if(S.me?.role==='author'&&['dashboard','library','cart','checkout'].includes(path))path='studio'
  if(path==='admin'&&portal)path=portal==='reader'?'dashboard':portal==='author'?'studio':'home'
  if(path==='account'&&S.me?.role==='author'&&!['help','cases'].includes(arg)){
   path='studio'
   arg='profile'
   history.replaceState(null,'','#studio/profile')
  }
  if(portal==='reader'&&!S.me&&(!current()[0]||['dashboard','account','library'].includes(path))){
   $('#page').innerHTML=readerEntry()
   return
  }
  if(!S.me&&(portal==='reader'||portal==='author')&&(!current()[0]||['studio','edit','account','library'].includes(path))){
   const title=portal==='author'?tr("Кабинет автора"):tr("Кабинет читателя")
   $('#page').innerHTML=`<main class="staff-entry"><section class="staff-card stack"><div class="local-language">${languageMenu()}</div><h1>${title}</h1>
    ${btn('auth',tr("Войти"),'primary')}${btn('portalregister',tr("Зарегистрироваться"),'secondary')}
    ${S.demos?btn('demo',tr("Демо-вход"),'text','',portal==='author'?2:1):''}</section></main>`
   return
  }
  const guarded=['dashboard','library','studio','edit','account','admin','cart','checkout'].includes(path)&&!S.me
  const pages={dashboard:readerDashboard,home,catalog,collections:()=>collections(arg),info:()=>shopInfo(arg),cart:cartPage,checkout:()=>checkoutPage(Number(arg)),book:()=>detail(arg),writer:()=>writer(arg),read:()=>read(Number(arg),Number(n),previousReading),library:()=>library(arg),account:()=>account(arg),studio:()=>studio(arg),edit:()=>edit(Number(arg)||0),admin:()=>adminArea(arg)}
  const content=guarded?empty(tr("Войдите, чтобы продолжить"))+btn('auth',tr("Войти"),'primary'):await (Object.hasOwn(pages,path)?pages[path]():home())
  if(seq!==revision)return
  const discovery=!path||path==='home'||path==='catalog'
  const menuPath=path==='admin'?'admin/overview':S.me?.role==='author'?'studio':portal==='reader'&&S.me?'dashboard':'home'
  const mainMenu=!path||(path===menuPath&&!arg)||path==='dashboard'||path==='home'?'' : mainMenuLink(menuPath)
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
   panel.innerHTML=mainMenu+(updated?'<div class="section-arrive">'+content+'</div>':content)
  }else{
   $('#page').innerHTML=(path==='read'?'':header())+'<main class="wrap">'+mainMenu+content+'</main>'+(path==='read'?'':footer())
  }
  for(const item of document.querySelectorAll('.shop-header .navitem[href]'))item.title=item.textContent.trim()
  searchWidth.disconnect()
  if($('#search input'))searchWidth.observe($('#search input'))
  renderedLocation=location.hash
  queueSlide()
  showOffers()
  demandObserver?.disconnect()
  demandObserver=observeDemand()
  filterRows()
  if($('#editor'))$('#editor').dataset.path=location.hash
  const authorTabs=scrollToAuthorTabs&&$('.author-home > .tabs')
  if(authorTabs){
   authorTabs.querySelector('.selected')?.focus({preventScroll:true})
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
   authorTabs.scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'})
  }else scrollTo(0,keep?top:0)
  syncBuybar()
  restoreFilterFocus()
  const focus=new URLSearchParams(location.hash.split('?')[1]).get('focus')
  if(focus&&!keep)requestAnimationFrame(()=>focusTarget(focus))
  if(guarded)login(location.hash.slice(1))
  else if(pendingAction&&S.me&&!staff()){
   const {act,id,chapter,pendingValue}=pendingAction
   pendingAction=null
   if(act==='social')await socialAction(pendingValue,render)
   if(act==='demand')demandDialog(id)
   if(act==='postalorder'&&getBook(id)?.physical)postalOrder(getBook(id),S.postage)
   if(act==='cartadd')await update('cartadd',{id},tr("Книга добавлена в корзину"))
   if(act==='buy'&&getBook(id)&&!getBook(id).owned)await checkout(id,chapter)
   if(act==='bookmark'&&!shelf(id)?.saved)await update('bookmark',{id},tr("Добавлено на полку"))
  }
 }catch(e){document.body.className='';$('#page').innerHTML='<main class="wrap">'+empty(tr("Не удалось открыть страницу"),esc(e.message),'catalog')+btn('refresh',tr("Повторить"))+'</main>'}
}
function syncBuybar(){
 const bar=$('#book-buybar')
 if(bar)bar.hidden=$('#book-purchase').getBoundingClientRect().bottom>0
}
addEventListener('scroll',syncBuybar,{passive:true})
addEventListener('resize',syncBuybar)
function login(target='',mode='login',after=null){destination=target;pendingAction=after;auth(mode,target)}
function change(path){
 $('#modal').close()
 if(location.hash==='#'+path)return render()
 go(path)
}
function signedIn(u){
 const head=destination.split('/')[0]
 let path=isStaff(u.role)?'admin':u.role==='author'?'studio':portal==='reader'?'dashboard':'library'
 if(isStaff(u.role))pendingAction=null
 if(destination&&!isStaff(u.role)&&!['admin','studio','edit'].includes(head))path=destination
 if(head==='studio'&&u.role==='author')path=destination
 if(adminOnly&&isStaff(u.role)&&current()[0]==='admin')path=location.hash.slice(1)
 if(portal==='reader'&&u.role==='reader'&&current()[0]==='account')path=location.hash.slice(1)
 if(portal==='author'&&u.role==='author'&&current()[0]==='studio')path=location.hash.slice(1)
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
  case 'privilege':return privilegeDialog(id,key)
  case 'bannerdesign':case 'bannerrefund':return bannerDialog(id,act==='bannerrefund')
  case 'close':return $('#modal').close()
  case 'language':{
   const menu=$('#language-picker')
   menu.open=false
   if(v!==currentLanguage()){
    if(current()[0]==='edit')await leaveEditor()
    const position=stopReading()
    if(position)sessionStorage.setItem('glava.languageReading',JSON.stringify(position))
    sessionStorage.setItem('glava.languageScroll',String(scrollY))
    if(setLanguage(v))return location.reload()
   }
   return $('#language-picker summary')?.focus({preventScroll:true})
  }
  case 'refresh':{
   const status=$('[data-refresh-status]')
   const search=$('#desksearch')?.value
   if(status)status.textContent=t('Обновляем данные…')
   await render(true)
   const input=$('#desksearch')
   if(input&&search!==undefined){
    input.value=search
    filterRows()
   }
   $('.refresh-controls button')?.focus({preventScroll:true})
   const next=$('[data-refresh-status]')
   if(next)next.textContent=t('Данные обновлены')+' · '+new Intl.DateTimeFormat(document.documentElement.lang,{timeStyle:'short'}).format(new Date())
   return
  }
  case 'worktask':return workTask(v)
  case 'auth':return login(['library','studio','edit','account','admin'].includes(current()[0])?location.hash.slice(1):'')
  case 'portalregister':return login('','register')
  case 'postalorder':
   if(!S.me)return login(location.hash.slice(1),'login',{act,id})
   if(getBook(id)?.physical)return postalOrder(getBook(id),S.postage)
   return
  case 'postalstep':return postalStep(v)
  case 'authmode':return auth(v,destination)
  case 'deletedraft':if(await deleteDraft(id))await render(true)
   return
  case 'demo':return signedIn(await api('demo',{id}))
  case 'account':return accountMenu()
  case 'switch':return login('','demo')
  case 'logout':
   await api('logout')
   if(adminOnly||portal==='reader'||portal==='author')return location.replace(location.pathname)
   return change('home')
  case 'become':await api('become');return change('studio')
  case 'bookmark':
   if(!S.me)return login(location.hash.slice(1)||'home','login',{act,id})
   return update('bookmark',{id},shelf(id)?.saved?tr("Убрано из отложенных"):tr("Добавлено на полку"))
  case 'pin':
   if(!S.me)return login(location.hash.slice(1))
   return update('pin',{id,chapter:+key},+key<0?tr("Закладка удалена"):tr("Глава отмечена"))
  case 'theme':case 'font':case 'typeface':case 'toc':return readerAction(act,v)
  case 'sharebook':{
   const url=new URL(location.pathname,location.origin)
   url.hash='book/'+id
   try{await navigator.clipboard.writeText(url.href);toast(tr("Ссылка на книгу скопирована"))}
   catch{dialog(tr("Поделиться книгой"),`<input aria-label="${trHtml("Ссылка на книгу")}" readonly value="${esc(url.href)}">`)}
   return
  }

  case 'offer':return showOffers(v)
  case 'backtop':scrollTo(0,0);return
  case 'cartdrawer':return cartDrawer()
  case 'drawerremove':case 'draweradd':
   await api(act==='drawerremove'?'cartremove':'cartadd',{id})
   await render(true,{keepCartDrawer:true})
   if($('#modal.cart-drawer[open]'))cartDrawer()
   toast(act==='drawerremove'?tr("Книга удалена из корзины"):tr("Книга добавлена в корзину"))
   return
  case 'cartadd':
   if(!S.me)return login(location.hash.slice(1),'login',{act,id})
   return update(act,{id},tr("Книга добавлена в корзину"))
  case 'cartremove':return update(act,{id},tr("Книга удалена из корзины"))
  case 'cartcancel':return update(act,{id},tr("Оформление отменено"))
  case 'buy':
   if(!S.me)return login(location.hash.slice(1)||'home','login',{act,id,chapter:Number(key)||0})
   return checkout(id,Number(key)||0)
  case 'pay':{
   await buyAtQuote(id)
   toast(tr("Покупка подтверждена. Книга на вашей полке"))
   return change('read/'+id+'/'+key)
  }
  case 'refund':return message('refund',id,tr("Возврат заказа №")+id,tr("Причина возврата"),tr("Отправить заявку"))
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
  case 'withdraw':return update(act,{},tr("Заявка на выплату создана"))
  default:return editAction(act,el)
 }
}
document.addEventListener('click',async e=>{
 entryClick(e)
 for(const selector of ['#language-picker','#currency-picker']){
  const menu=$(selector)
  if(menu?.open&&!menu.contains(e.target))menu.open=false
 }
 if(e.target===$('#modal')&&!e.target.matches(':hover'))$('#modal').close()
 const a=e.target.closest('a')
 if(a){
  if(a.matches('.author-home > .tabs a')&&e.button===0&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey){
   authorTabTarget=a.hash
  }
  focusOnResults(a)
  $('#modal').close()
  if(a.hash&&a.hash===location.hash&&a.origin===location.origin&&a.pathname===location.pathname){e.preventDefault();render()}
  return
 }
 const trigger=e.target.closest('[data-filters],[data-act=catalogmenu]')
 if(trigger)return openFilters(trigger,change)
 const el=e.target.closest('button[data-act]')
 if(!el||el.disabled)return
 if(['auth','portalregister','postalorder','postalstep','account','cartdrawer','switch','toc'].includes(el.dataset.act)){
  el.focus({preventScroll:true})
  try{await click(el)}catch(err){error(err)}
  return
 }
 el.disabled=true
 try{await click(el)}catch(err){error(err)}finally{el.disabled=false}
})
document.addEventListener('invalid',event=>{
 const field=event.target
 if(currentLanguage()!=='uz'||!field.validity||field.validity.customError)return
 const validity=field.validity
 const phrase=validity.valueMissing?(field.type==='checkbox'?'Подтвердите это действие.':'Заполните это поле.'):
  validity.typeMismatch&&field.type==='email'?'Укажите корректный email.':
  validity.rangeUnderflow||validity.rangeOverflow?'Введите число в допустимом диапазоне.':
  validity.tooShort?'Введите более длинное значение.':validity.tooLong?'Значение слишком длинное.':'Проверьте формат значения.'
 field.setCustomValidity(t(phrase))
 field.addEventListener('input',()=>field.setCustomValidity(''),{once:true})
},{capture:true})
document.addEventListener('submit',async e=>{
 e.preventDefault()
 const f=e.target,data=Object.fromEntries(new FormData(f)),submit=e.submitter
 if(submit)submit.disabled=true
 try{
  if(f.id==='reader-entry-form'){
   const user=await entrySubmit(f,data)
   if(user)signedIn(user)
   return
  }
  if(f.id==='workspace-task'){
   await submitWorkTask(f,data)
   $('#modal').close()
   return render(true)
  }
  if(f.id==='author-artwork'){await authorArtwork(f);return render(true)}
  if(f.id==='serialform'){if(await submitSerial(f,data,submit?.value))await render(true);return}
  if(f.matches('.banner-form')){await submitBanner(f,data);return render(true)}
  if(f.matches('.privilege-form')){await submitPrivilege(f);return render(true)}
  if(f.id==='cartform'){
   const items=new FormData(f).getAll('book').map(Number)
   if(!items.length)return
   $('#cart-help').textContent=tr("Проверяем состав и цену…")
   const order=await api('cartquote',{items,code:data.code})
   return change('checkout/'+order.id)
  }
  if(f.id==='cartpay'){
   if(data.accept!=='on')return
   await api('cartpay',{id:Number(f.dataset.id),total:Number(f.dataset.total),test:true})
   toast(tr("Книги добавлены на вашу полку"))
   return render(true)
  }
  if(f.id==='promoquote')return await applyCode(f,data.code)
  if(f.id==='promotionform'){await submitPromotion(f,data);return render(true)}
  if(f.id==='socialform')return await socialSubmit(f,render)
  if(['task','lookup'].includes(f.id))return await handleTask(f,render)
  if(f.matches('.passform')){await submitPass(f,data,submit.value);return render(true)}
  if(f.id==='postal-create'||f.id==='postal-step'){
   await submitPostal(f,data)
   if(f.id==='postal-create'){toast(tr("Заказ отправлен автору"));return change('account/postal')}
   return render(true)
  }
  if(f.id==='printform'){await submitPrint(f,data);return render(true)}
  if(f.id==='demandperiod')return change('admin/demand?'+new URLSearchParams(data))
  if(f.id==='demandrequest'||f.classList.contains('demandsetup')){
   await submitDemand(f,data)
   return render(true)
  }
  if(f.id==='analyticsperiod')return change('admin/analytics?'+new URLSearchParams(data))
  if(f.id==='channelcost'){
   await api('channelcost',{month:data.month,channel:data.channel,amount:Math.round(Number(data.amount)*100)})
   await render(true);return toast(tr("Расходы сохранены"))
  }
  if(f.id==='login'){
   if(f.dataset.mode==='register')data.channel=sessionStorage.getItem(firstSourceKey)
   if(f.dataset.mode==='login')data.remember=data.remember==='on'
   signedIn(await api(f.dataset.mode,data))
  }
  if(f.id==='search'){
   const params=new URLSearchParams(Object.entries(data).filter(([,v])=>v.trim()))
   change('catalog'+(params.size?'?'+params:''))
  }
  if(f.id==='profile'||f.id==='ticket')await update(f.id,data,f.id==='ticket'?tr("Вопрос отправлен"):tr("Изменения сохранены"))
  if(f.id==='message')await update(f.dataset.action,{...data,id:+f.dataset.id},tr("Отправлено"))
 }catch(err){
  if(adminOnly&&f.id==='login'){
   $('#staff-error').textContent=err.message
   const field=f.elements.otp||f.elements.password
   field.value=''
   field.focus()
  }else if(f.id==='cartform'){
   $('#cart-help').textContent=err.message
   if(data.code)f.elements.code.focus()
  }else error(err)
 }finally{if(submit)submit.disabled=false}
})
document.addEventListener('change',e=>{
 if(e.target.id==='book-language'){
  localStorage.setItem('glava.bookLanguage.'+(S.me?.id||0)+'.'+e.target.dataset.book,e.target.value)
  return render(true).then(()=>$('#book-language')?.focus({preventScroll:true}))
 }
 if(e.target.matches('#cartform [name=book]')){
  const books=[...$('#cartform').querySelectorAll('[name=book]:checked')].map(input=>getBook(input.value))
  const list=books.reduce((sum,b)=>sum+b.price*100,0)
  const total=books.reduce((sum,b)=>sum+(b.salePrice??b.price*100),0)
  for(const [i,value] of [list,list-total,total].entries())$('#cart-totals').querySelectorAll('strong')[i].textContent=money(value)
  $('#cartform button.primary').disabled=!books.length
  $('#cart-help').textContent=!books.length?tr("Выберите хотя бы одну книгу для оформления."):
   $('#cartform [name=code]')?tr("Промокод и итоговую цену проверим перед оплатой."):tr("Этот сервер проверяет промокод только при отдельной покупке книги.")
 }
})
document.addEventListener('keydown',e=>{
 const picker=$('#language-picker[open],#currency-picker[open]')
 if(picker&&picker.contains(e.target)&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
  e.preventDefault()
  const rows=[...picker.querySelectorAll('button')],i=rows.indexOf(e.target)
  const next={Home:0,End:rows.length-1,ArrowDown:i+1,ArrowUp:i<0?rows.length-1:i-1}[e.key]
  rows[(next+rows.length)%rows.length].focus()
  return
 }
 if(e.key==='Escape'&&picker){
  picker.open=false
  picker.querySelector('summary').focus()
  return
 }
 if(e.target.id==='desksearch')return
 if(e.key==='/'&&!$('#modal').open&&!e.target.matches('input,textarea,select')&&$('#search input')){e.preventDefault();$('#search input').focus()}
})
addEventListener('hashchange',()=>render())
history.scrollRestoration='manual'
const languageScroll=Number(sessionStorage.getItem('glava.languageScroll'))||0
sessionStorage.removeItem('glava.languageScroll')
render().then(()=>{if(languageScroll)scrollTo(0,languageScroll)})
if(adminOnly){
 const checkSession=async()=>{
  if(!S.me||document.hidden)return
  try{
   const {id}=await api('staffsession')
   if(id!==S.me?.id)location.reload()
  }catch(e){error(e)}
 }
 setInterval(checkSession,30000)
 addEventListener('focus',checkSession)
 addEventListener('pageshow',event=>{if(event.persisted)location.reload()})
}else{
 setInterval(()=>poll(render),25000)
 addEventListener('focus',()=>poll(render))
}

document.addEventListener('input',({target})=>{
 if(target.id!=='manuscript-search')return
 const query=target.value.trim().toLowerCase()
 const items=[...document.querySelectorAll('.manuscripts .bookrow')]
 for(const item of items)item.hidden=!item.querySelector('h3').textContent.toLowerCase().includes(query)
 $('.manuscripts > [role=status]').hidden=items.some(item=>!item.hidden)
})
