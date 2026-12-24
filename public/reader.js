import {bookLanguages} from './ui.js'
import {t as tr,htmlText as trHtml,t,languageMenu} from './locale.js'
import {postalPage} from './postal.js'
import {modePicker,pageControls,mountPages} from './page-view.js'
import {salePaused,dateTime} from './serials.js'
import {passPage} from './passes.js'
import {printPage} from './printing.js'
import {subscriptions,notifications,history,discussion} from './community.js'
import {$,S,portalLink,api,canBuyBook,safeExcerpt,esc,icon,btn,link,cover,cards,empty,option,getBook,progressText,full,shelf,staff,initials,dialog,pageTitle,roles,table,tabs,badge,date,money,go,error} from './ui.js'
import {checkout,checkoutHistory} from './store.js'

export function auth(mode='login',target=''){
 const reg=mode==='register',demo=mode==='demo'
 const demoIcons={reader:'BookOpen',author:'Feather',editor:'LibraryBig',moderator:'BookOpenText',rights:'FileText',support:'MessageSquare',admin:'ShieldCheck',controller:'CheckCheck',finance:'Wallet',auditor:'History'}
 const demos=S.demos&&S.portal!=='shop'?`<div class="pickrole">${S.demos.filter(d=>(S.portal?[S.portal==='author'?2:1]:[1,2,3]).includes(d.id)).map(d=>btn('demo',
  '<span>'+esc(d.id===3?tr("Суперадмин"):tr(roles[d.role]))+'<small>'+esc(d.name)+'</small></span>',
  target==='studio'&&d.id===2?'primary':'secondary',demoIcons[d.role],d.id)).join('')}</div>`:''
 const title=reg?t('Создать аккаунт'):demo?t('Демо-кабинеты'):t('Войти в «Главу»')
 dialog(title,`
 <div class="auth-content">
 ${demo?demos:`<form id="login" class="stack auth-form" data-mode="${mode}">
 ${reg?`<label>${t('Имя или псевдоним')}<input required name="name" maxlength="100" autocomplete="name"></label>`:''}
 <label>${t('Электронная почта')}<input type="email" name="email" autocomplete="email" required></label>
 <label>${t('Пароль')}<input type="password" name="password" minlength="8" maxlength="160" required autocomplete="${reg?'new':'current'}-password"></label>
 ${reg?`<label>${trHtml("Повторите пароль")}<input type="password" name="confirmation" minlength="8" maxlength="160" autocomplete="new-password" required></label>${S.portal==='author'?`<label>${trHtml('Описание автора от 150 символов')}<textarea name="bio" minlength="150" maxlength="800" required></textarea></label>`:''}${S.portal?'':`<label class="auth-check"><input type="checkbox" name="author" ${target==='studio'?'checked':''}> ${t('Хочу публиковать книги')}</label>`}`:
 `<label class="auth-check"><input type="checkbox" name="remember"> ${trHtml("Запомнить меня")}</label>`}
 <button class="primary auth-submit">${reg?t('Зарегистрироваться'):t('Войти')}</button></form>
 <div class="auth-actions">
 ${btn('authmode',reg?t('Уже есть аккаунт'):t('Создать аккаунт'),'text','',reg?'login':'register')}
 ${S.portal&&S.portal!=='shop'?'':portalLink('staff','admin',t('Вход сотрудника'))}</div>
 ${demos?`<details class="auth-demo"><summary>${t('Демо-кабинеты')}</summary>${demos}</details>`:''}`}
 </div>`,demo)
 $('#modal').classList.add('auth-dialog')
}
export function accountMenu(){
 const u=S.me
 const staffLinks=link('admin',tr("Управление платформой"),'secondary','ShieldCheck')
 const authorLinks=link('studio/profile',tr("Профиль автора"),'secondary','Feather')+
  link('studio/books',t('Мои книги'),'secondary','BookOpen')+
  link('account/help',t('Поддержка'),'secondary','MessageSquare')
 const readerLinks=(S.portal==='reader'?link('dashboard',t('Обзор читателя'),'secondary','ChartNoAxesCombined'):'')+
  link('library',t('Моя полка'),'secondary','LibraryBig')+link('account/passes',t('Абонементы'),'secondary','BookOpen')+
  link('account',tr("Настройки и поддержка"),'secondary','Settings')+
  link('account/following',tr("Мои подписки"),'secondary','Users')+
  link('account/notes',tr("Уведомления ·")+' '+S.unread,'secondary','Bell')
 dialog(esc(u.name),`<p class="muted">${u.superadmin?t("Суперадмин"):tr(roles[u.role])} · ${esc(u.email||tr("Демо-профиль"))}</p><div class="stack">
 ${staff()?staffLinks:u.role==='author'?authorLinks:readerLinks}
 ${S.demos&&!S.portal?btn('switch',tr("Сменить демо-кабинет"),'secondary','Users'):''}
 ${btn('logout',t('Выйти'),'plain','LogOut')}</div>`)
}
export async function account(tab='profile'){
 const u=S.me;pageTitle(t('Личный кабинет'))
 if(staff())return link("admin",tr("Вернуться к управлению"),"primary")
 const help=`<form id="ticket" class="stack panel"><h3>${trHtml("Написать в поддержку")}</h3><label>${trHtml("Вопрос или жалоба")}<textarea required name="message" maxlength="1500" placeholder="${trHtml("Укажите книгу или номер заказа")}"></textarea></label><button class="primary">${trHtml("Отправить")}</button></form>${S.tickets.map(t=>`<div class="panel"><b>${trHtml("Обращение №")}${t.id}</b><p>${esc(t.message)}</p><div class="notice">${esc(t.answer)||tr("Ждёт ответа")}</div>${t.status==='closed'?btn('desk',tr("Открыть повторно"),'text','','reopen:'+t.id):''}</div>`).join('')}`
 const cases=S.myCases.map(c=>`<div class="panel"><b>${trHtml("Дело №")}${c.id}</b><p>${esc(c.details)}</p><p>${esc(c.decision)||tr("На рассмотрении")}</p>${c.state==='closed'&&!c.previous&&!c.appealed&&(!c.post||(c.hidden_post?!c.own:c.own))?btn('desk',tr("Обжаловать"),'text','','appeal:'+c.id):''}</div>`).join('')
 const readerSections=[['profile',t('Профиль')],['passes',t('Абонементы')],['postal',tr("Почтовые заказы")],['prints',t('Печатные заказы')],['following',t('Подписки')],['reviews',t('Мои оценки')],['notes',t('Уведомления')+(S.unread?' ('+S.unread+')':'')],['help',tr("Поддержка")],['cases',tr("Мои дела")]]
 const sections=u.role==='author'?readerSections.filter(([key])=>['help','cases'].includes(key)):readerSections
 if(!sections.some(([key])=>key===tab))tab=sections[0][0]
 const title=sections.find(([key])=>key===tab)?.[1]||t('Профиль')
 pageTitle(title)
 return `<section class="personal"><aside><div class="person"><div class="avatar">${initials(u.name)}</div><div><b>${esc(u.name)}</b><small>${tr(roles[u.role])}</small></div></div>${tabs('account',sections,tab)}</aside><div class="narrow"><h1>${title}</h1>${tab==='passes'?await passPage():tab==='prints'?await printPage():tab==='postal'?await postalPage():tab==='following'?subscriptions():tab==='reviews'?history():tab==='cases'?cases||empty(tr("Обращений пока нет")):tab==='notes'?notifications():tab==='help'?help:`<form class="stack panel" id="profile"><div class="muted">${esc(u.email||tr("Демо-профиль"))}</div>
 <label>${u.role==='author'?tr("Псевдоним"):tr("Имя")}<input required name="name" maxlength="100" value="${esc(u.name)}"></label><label>${trHtml("О себе")} ${u.role==='author'?tr("(видно на странице автора)"):''}<textarea name="bio" maxlength="800">${esc(u.bio)}</textarea></label><button class="primary">${trHtml("Сохранить")}</button></form>
 ${S.demos&&!S.portal?btn('switch',t('Демо-кабинеты'),'secondary','Users'):''} ${btn('logout',t('Выйти'),'plain','LogOut')}`}</div></section>`
}
export async function library(tab='all'){
 pageTitle(t('Моя полка'))
 const progress=S.shelf.filter(s=>s.chapter>=0).map(s=>getBook(s.book)).filter(Boolean)
 const arr=tab==='reading'?progress:S.books.filter(b=>{
  const s=shelf(b.id)
  if(tab==='saved')return s?.saved
  if(tab==='bought')return b.owned
  return b.owned||b.passUntil>Date.now()||s?.saved||s?.chapter>=0
 })
 const orders=table([tr("Заказ"),tr("Книга"),tr("Сумма"),tr("Статус"),tr("Действие")],S.orders.map(o=>['№'+o.id+' · '+date(o.created)+(o.checkout?'<small>'+link('checkout/'+o.checkout,tr("Оформление №")+o.checkout,'text')+'</small>':''),esc(o.title),money(o.amount)+(o.serial_terms?`<small>${trHtml("Доступ ко всем главам · завершение по заказу до")} `+dateTime(JSON.parse(o.serial_terms).finish_due)+'</small>':'')+(o.discount?`<small>${trHtml("Скидка")} `+money(o.discount)+'</small>':''),badge(o.state),o.state==='paid'?btn('refund',tr("Запросить возврат"),'text','',o.id):link('account/help',tr("Поддержка"),'text')]))
 const b=progress[0]
 return `<div class="between heading"><h1>${t('Моя полка')}</h1>${link('account',t('Профиль'),'secondary','Settings')}</div>
 ${tabs('library',[['all',t('Все книги')],['reading',t('Читаю')],['saved',t('Отложенные')],['bought',t('Купленные')],['orders',t('История покупок')],['checkouts',t('Оформления')]],tab)}
 ${tab==='checkouts'?await checkoutHistory():tab==='orders'?`<p class="notice">${trHtml("Все операции проходят в тестовом режиме.")}</p>`+orders:
 (b&&tab==='all'?`<div class="resume between">${cover(b)}<div class="grow"><div class="eyebrow">${trHtml("Вы читали ·")} ${progressText(b,shelf(b.id))}</div><h3>${esc(b.title)}</h3>${esc((b.chapterTitles?.[bookLanguage(b)]||b.chapters)[shelf(b.id).chapter])}<progress aria-label="${trHtml("Прогресс по главам")}" max="${b.chapters.length}" value="${shelf(b.id).chapter+shelf(b.id).position}"></progress></div>${link('read/'+b.id+'/'+Math.min(shelf(b.id).chapter,b.chapters.length-1),tr("Продолжить"),'dark','BookOpen')}</div>`:'')+
 (arr.length?cards(arr):empty(tr("На этой полке пока пусто"),tr("Начните читать или отложите понравившуюся книгу."),'catalog'))}`
}
let pulseTimer,lastActivity=0
for(const event of ['pointerdown','keydown','scroll','focus'])addEventListener(event,()=>{lastActivity=Date.now()},{passive:true})
function measureReading(id,chapter){
 lastActivity=Date.now()
 const pulse=()=>{
  if(document.hidden||!document.hasFocus()||Date.now()-lastActivity>60000)return
  const flow=$('.readingtext .page-flow')
  if(!flow)return
  const bounds=flow.getBoundingClientRect()
  const page=Array.from(flow.querySelectorAll('[data-page]')).find(el=>
   Array.from(el.getClientRects()).some(rect=>rect.bottom>Math.max(bounds.top,$('.readtop').offsetHeight)&&
    rect.top<Math.min(bounds.bottom,innerHeight)&&rect.right>bounds.left&&rect.left<bounds.right))
  if(page)api('passpulse',{id,chapter,page:Number(page.dataset.page),language:bookLanguage(getBook(id))}).catch(()=>{})
 }
 pulse()
 pulseTimer=setInterval(pulse,15000)
}
function readingPages(text){
 const pages=[]
 for(let offset=0;offset<text.length;offset+=1800){
  const chunk=text.slice(offset,offset+1800)
  pages.push(`<span data-page="${pages.length}">${esc(chunk).replaceAll('\n','<br>')}</span>`)
 }
 return '<p>'+pages.join('')+'</p>'
}
let expiryTimer
let size=Number(localStorage.font)||20,theme=localStorage.getItem('glava.readerTheme')||(localStorage.theme==='night'?'night':'light'),timer,reading
let serif=localStorage.getItem('glava.readerSerif')==='true'
export function stopReading(){
 const previous=reading?{id:reading.id,chapter:reading.chapter,position:reading.view?.position()??0,backward:reading.view?.backward,full:reading.full}:null
 clearTimeout(timer)
 clearTimeout(expiryTimer)
 clearInterval(pulseTimer)
 if(reading)savePosition()
 reading?.guard?.abort()
 reading?.view?.stop()
 reading=null
 if(!location.hash.startsWith('#read/'))document.body.className=''
 return previous
}
// The page may have been suspended while the session or entitlement changed.
function protectSession(session){
 const guard=new AbortController()
 const {signal}=guard
 const sheet=$('.reader-sheet')
 const reader=S.me?.id
 let version=0
 const conceal=()=>{
  version++
  sheet.classList.add('privacy-cover')
 }
 const reveal=async()=>{
  if(document.hidden||!sheet.classList.contains('privacy-cover'))return
  const check=++version
  const {id,chapter}=session
  const access=await api('read',{id,chapter,accessOnly:true}).catch(()=>null)
  if(signal.aborted||check!==version||document.hidden)return
  if(!access?.full||access.reader!==undefined&&access.reader!==reader){
   location.reload()
   return
  }
  sheet.classList.remove('privacy-cover')
 }
 document.addEventListener('visibilitychange',()=>document.hidden?conceal():reveal(),{signal})
 addEventListener('pagehide',conceal,{signal})
 addEventListener('pageshow',reveal,{signal})
 if(document.hidden)conceal()
 return guard
}
function savePosition(){
 if(!reading||reading.locked||!S.me||staff()||$('.privacy-cover'))return
 let position=reading.view?.position()??0
 const {id,chapter,sampleKey}=reading
 // The last page of a sample is not the last page of the paid chapter.
 if(sampleKey){
  sessionStorage.setItem(sampleKey,String(position))
  position=0
 }
 api('progress',{id,chapter,position}).catch(error)
}
addEventListener('scroll',()=>{if(reading){clearTimeout(timer);timer=setTimeout(savePosition,400)}},{passive:true})
addEventListener('pagehide',savePosition)
for(const event of ['copy','contextmenu','dragstart'])document.addEventListener(event,e=>{
 if(e.target.closest?.('[data-protected]'))e.preventDefault()
})
function style(){
 document.body.className='reading '+theme
 document.documentElement.style.setProperty('--font',size+'px')
 document.documentElement.style.setProperty('--reading-font',serif?'Georgia, serif':'var(--interface-font)')
 localStorage.font=size
 localStorage.setItem('glava.readerTheme',theme)
}
export function readerAction(act,v){
 if(!reading)return
 const {id,chapter,view}=reading,b=getBook(id)
 const offset=view?.position()
 if(act==='font')size=Math.max(16,Math.min(34,size+Number(v)))
 if(act==='theme'){
  theme=v
  for(const swatch of document.querySelectorAll('.readtop .swatch'))swatch.setAttribute('aria-pressed',swatch.dataset.val===theme)
 }
 if(act==='typeface'){
  serif=!serif
  localStorage.setItem('glava.readerSerif',serif)
  $('.typeface').setAttribute('aria-pressed',serif)
 }
 if(act==='toc')dialog(t('Содержание'),(b.chapterTitles?.[bookLanguage(b)]||b.chapters).map((title,i)=>{
  const locked=!full(b)&&i>=b.previewPages
  return link('read/'+id+'/'+i,esc(title)+(locked?` <small>${trHtml("После покупки")}</small>`+icon('LockKeyhole',17):i===shelf(id)?.pin?icon('Bookmark',18,true):''),i===chapter?'chapter text':'chapter')
 }).join(''))
 style()
 if((act==='font'||act==='typeface')&&view){
  view.layout(offset)
  if(!$('.readingtext').classList.contains('paged'))scrollTo(0,offset*Math.max(0,$('.readingtext').offsetTop+$('.readingtext').offsetHeight-innerHeight))
 }
}

function purchaseAction(b){
 if(staff())return `<small>${trHtml("Для покупки нужен аккаунт читателя.")}</small>`
 if(!canBuyBook(b))return `<small>${trHtml("Покупка сейчас недоступна.")}</small>`
 if(S.cart.includes(b.id))return link('cart',t('В корзине'),'primary','ShoppingBag')
 return btn('cartadd',t('В корзину')+' · '+money(b.salePrice??b.price*100),'primary','ShoppingBag',b.id)
}

function nextPaidBook(book){
 const candidates=S.books.filter(candidate=>candidate.id!==book.id&&canBuyBook(candidate)&&!full(candidate))
 const series=book.series?.trim().toLocaleLowerCase()
 const sequel=series&&book.volume?candidates
  .filter(candidate=>candidate.owner===book.owner&&candidate.volume>book.volume&&candidate.series?.trim().toLocaleLowerCase()===series)
  .sort((a,b)=>a.volume-b.volume)[0]:null
 const next=sequel||candidates.find(candidate=>candidate.genre===book.genre)||candidates[0]
 if(!next)return ''
 return `<section class="reader-recommendation">
  ${cover(next)}
  <div><small>${trHtml(sequel?'Следующий том':'Продолжить чтение')}</small>
   <strong>${link('book/'+next.id,esc(next.title))}</strong><span>${esc(next.author)}</span></div>
  ${purchaseAction(next)}
 </section>`
}

function bookLanguage(b){
 const preferred=localStorage.getItem('glava.bookLanguage.'+(S.me?.id||0)+'.'+b.id)
 return b.languages?.includes(preferred)?preferred:b.language||'ru'
}
export async function read(id,n,previous){
 const b=getBook(id)
 if(!b||!b.chapters[n]){
  document.body.className=''
  return empty(t('Глава недоступна'),'','catalog')
 }
 if(!full(b)&&n>=b.previewPages){
  style()
  reading={id,chapter:n,locked:true}
  const heading=b.chapterTitles?.[bookLanguage(b)]?.[n]||b.chapters[n]
  pageTitle(heading)
  return readToolbar(b,n)+`<article class="readingtext"><h1>${esc(heading)}</h1><p>${t('Глава доступна после покупки')}.</p>
  <div class="row locked-actions">${b.previewPages?link('read/'+id+'/0',tr("Вернуться к фрагменту"),'secondary','ArrowLeft'):link('book/'+id,t('К книге'),'secondary')}
  ${purchaseAction(b)}</div></article>`
 }
 const language=bookLanguage(b)
 const chapter=await api('read',{id,chapter:n,language})
 if(!chapter.full&&!chapter.scan)chapter.text=safeExcerpt(b,chapter.text)
 const comments=chapter.full?await discussion(b,chapter.key):''
 if(location.hash.split('?')[0]!=='#read/'+id+'/'+n)return ''
 pageTitle(chapter.title)
 const sampleKey=!chapter.full&&!chapter.scan&&S.me?'glava.sample.'+S.me.id+'.'+id:null
 const saved=sampleKey?Number(sessionStorage.getItem(sampleKey))||0:shelf(id)?.chapter===n?shelf(id).position:0
 const sameBook=previous?.id===id&&previous.full===chapter.full
 const position=sameBook&&previous.chapter===n?previous.position:
  sameBook&&previous.backward&&previous.chapter===n+1?1:saved
 style()
 requestAnimationFrame(()=>{
  if(location.hash.split('?')[0]!=='#read/'+id+'/'+n)return
  if(!$('.page-flow'))return
  reading={id,chapter:n,full:chapter.full,sampleKey,view:mountPages(b,n,position,savePosition)}
  if(chapter.full&&b.price)reading.guard=protectSession(reading)
  if(b.price&&!b.owned&&b.owner!==S.me?.id&&b.passUntil>Date.now())measureReading(id,chapter.key)
  if(chapter.full&&b.price&&!b.owned&&b.owner!==S.me?.id&&b.passUntil){
   const expire=()=>{
    const remaining=b.passUntil-Date.now()
    if(remaining<=0)location.reload()
    else expiryTimer=setTimeout(expire,Math.min(remaining,2147483647))
   }
   expire()
  }
  savePosition()
 })
 const scan=!!chapter.scan
 const title=esc(chapter.full?chapter.title:t(chapter.title))
 const next=n+1<(chapter.full?b.chapters.length:b.previewPages)
 const end=!chapter.full&&!next
 const mark=S.me?tr("Глава · Читатель №")+S.me.id:tr("Глава · Фрагмент")
 const label=chapter.full?(scan?t('Страница')+' ':t('Глава')+' ')+(n+1)+' / '+b.chapters.length:t('Бесплатный фрагмент')
 let content
 if(scan)content=`<img class="scanpage" data-page="0" draggable="false" src="${esc(chapter.scan)}" alt="${title}">`
 else if(!chapter.text)content=`<p>${trHtml("Фрагмент слишком короткий для показа целого слова.")}</p>`
 else if(b.passUntil>Date.now()&&!b.owned)content=readingPages(chapter.text)
 else content=chapter.text.split(/\n+/).map(text=>'<p>'+esc(text)+'</p>').join('')
 const back=n?link('read/'+id+'/'+(n-1),t('Назад'),'plain','ArrowLeft'):link('book/'+id,t('О книге'),'secondary')
 const forward=next?link('read/'+id+'/'+(n+1),scan?t('Следующая страница'):t('Следующая глава'),'primary','ChevronRight'):link('library',t('Моя полка'),'primary','BookMarked')
 return readToolbar(b,n,!chapter.full)+`
 <article class="readingtext reader-sheet ${b.price?'protected-reading':''}" ${b.price?'data-protected':''} ${chapter.full?'':'data-sample'}>
  <header class="sheet-heading"><span class="chapter-label">${label}</span><span class="chapter-track" aria-hidden="true" hidden></span>
   ${b.price&&S.me?`<span class="reading-mark" aria-hidden="true">${mark}</span>`:''}</header>
  <div class="page-window" ${b.price?`data-stamp="${mark}"`:''}>
   <div class="page-flow" lang="${language}">${scan?'':'<h1>'+title+'</h1>'}${content}</div>
  </div>
  ${pageControls()}
  <div class="between readbottom">
   <div class="chapter-back">${back}</div>
   ${end?`<div class="purchase-prompt"><div><strong>${t('Конец бесплатного фрагмента')}</strong>
    <small>${t('Купите книгу, чтобы продолжить чтение.')}</small></div>${purchaseAction(b)}</div>`:
    `<div class="chapter-forward${next?'':' reader-finish'}">${forward}${next?'':nextPaidBook(b)}</div>`}
  </div>
 </article>${comments}`
}

function readToolbar(b,n,preview=false){
 const pinned=shelf(b.id)?.pin===n
 const locked=!full(b)&&n>=b.previewPages
 const swatches=[['light',tr("Белая")],['paper',tr("Шалфей")],['night',tr("Ночная")]].map(([tone,name])=>
  `<button type="button" data-act="theme" data-val="${tone}" class="swatch ${tone}" aria-label="${t(name)}" title="${t(name)}" aria-pressed="${theme===tone}"></button>`).join('')
 const thumb=b.cover?`<img class="read-thumb" src="${esc(b.cover)}" alt="">`:''
 const title=`<span class="read-title"><b>${esc(b.title)}</b><small>${esc(b.author)}</small></span>`
 return `<div class="readtop between">${link('book/'+b.id,thumb+title,'plain','ArrowLeft')}
 ${b.languages?.length>1?`<div class="reading-options"><select id="book-language" data-book="${b.id}" aria-label="${t('Язык книги')}">${b.languages.map(code=>option(code,bookLanguage(b),bookLanguages[code])).join('')}</select>${locked?'':modePicker()}</div>`:locked?'':modePicker()}
 <div class="row">
 ${btn('toc','','round','List','',t('Содержание'))}
 ${locked||b.edition==='scan'?'':`<div class="font-tools">
 ${btn('font','А−','round','','-2',`${tr("А− ·")} `+t('Уменьшить шрифт'))}
 <button type="button" class="typeface round" data-act="typeface" aria-pressed="${serif}" title="${t('Шрифт с засечками')}" aria-label="Aa · ${t('Шрифт с засечками')}">Aa</button>
 ${btn('font','А+','round','','2',`${tr("А+ ·")} `+t('Увеличить шрифт'))}</div>`}
 <div class="tone-tools">${swatches}</div>${languageMenu()}
 ${locked||staff()?'':btn('pin',icon('Bookmark',19,pinned),pinned?'round saved':'round','',b.id+':'+(pinned?-1:n),t('Закладка главы'))}
 ${preview?btn('sharebook','','round','Send',b.id,t('Поделиться')):''}</div></div>`
}
