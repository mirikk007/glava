import {t} from './locale.js'
import {salePaused,dateTime} from './serials.js'
import {passPage} from './passes.js'
import {printPage} from './printing.js'
import {subscriptions,notifications,history,discussion} from './community.js'
import {$,S,api,esc,icon,btn,link,cover,cards,empty,option,getBook,full,shelf,staff,initials,dialog,pageTitle,roles,table,tabs,badge,date,money,go,error} from './ui.js'
import {checkout,checkoutHistory} from './store.js'

export function auth(mode='login',target=''){
 const reg=mode==='register'
 dialog(reg?t('Создать аккаунт'):mode==='demo'?t('Демо-кабинеты'):t('Войти в «Главу»'),`
 ${mode==='demo'?'':`<form id="login" class="stack" data-mode="${mode}">
 ${reg?'<label>Имя или псевдоним<input required name="name" maxlength="100"></label>':''}
 <label>${t('Электронная почта')}<input type="email" name="email" autocomplete="email" required></label>
 <label>${t('Пароль')}<input type="password" name="password" minlength="8" maxlength="160" placeholder="От 8 символов" required autocomplete="${reg?'new':'current'}-password"></label>
 ${reg?'':'<label>Код сотрудника <small>Для обычного входа оставьте пустым</small><input name="otp" inputmode="numeric" maxlength="6" autocomplete="one-time-code"></label>'}
 ${reg?'<label class="row"><input type="checkbox" name="author" '+(target==='studio'?'checked':'')+'> Хочу публиковать книги</label>':''}
 <button class="primary">${reg?t('Зарегистрироваться'):t('Войти')}</button>
 ${btn('authmode',reg?t('Уже есть аккаунт'):t('Создать аккаунт'),'text','',reg?'login':'register')}</form>`}
 ${S.demos?`<p class="muted">Демо-кабинеты · изолированная база</p>
 <div class="pickrole">${S.demos.map(d=>btn('demo','<span>'+esc(d.alias||roles[d.role])+'<small>'+esc(d.name)+'</small></span>',target==='studio'&&d.id===2?'primary':'secondary',({reader:'BookOpen',author:'Feather',editor:'LibraryBig',moderator:'BookOpenText',rights:'FileText',support:'MessageSquare',admin:'ShieldCheck',controller:'CheckCheck',finance:'Wallet',auditor:'History'})[d.role],d.id)).join('')}</div>`:''}
 <div class="row">${btn('desk',t('Принять приглашение'),'text','LockKeyhole','invite')}</div>`,!!S.demos)
}
export function accountMenu(){
 const u=S.me
 dialog(esc(u.name),`<p class="muted">${roles[u.role]} · ${esc(u.email||'Демо-профиль')}</p><div class="stack">
 ${staff()?link('admin','Управление платформой','secondary','ShieldCheck'):link('library',t('Моя полка'),'secondary','LibraryBig')+link('studio','Кабинет автора','secondary','Feather')+link('account','Настройки и поддержка','secondary','Settings')}
 ${!staff()?link('account/following','Мои подписки','secondary','Users')+link('account/notes','Уведомления · '+S.unread,'secondary','Bell'):''}
 ${(S.demos?btn('switch','Сменить демо-кабинет','secondary','Users'):'')+btn('logout',t('Выйти'),'plain','LogOut')}</div>`)
}
export async function account(tab='profile'){
 const u=S.me;pageTitle(t('Личный кабинет'))
 if(staff())return link("admin","Вернуться к управлению","primary")
 const help=`<form id="ticket" class="stack panel"><h3>Написать в поддержку</h3><label>Вопрос или жалоба<textarea required name="message" maxlength="1500" placeholder="Укажите книгу или номер заказа"></textarea></label><button class="primary">Отправить</button></form>${S.tickets.map(t=>`<div class="panel"><b>Обращение №${t.id}</b><p>${esc(t.message)}</p><div class="notice">${esc(t.answer)||'Ждёт ответа'}</div>${t.status==='closed'?btn('desk','Открыть повторно','text','','reopen:'+t.id):''}</div>`).join('')}`
 const cases=S.myCases.map(c=>`<div class="panel"><b>Дело №${c.id}</b><p>${esc(c.details)}</p><p>${esc(c.decision)||'На рассмотрении'}</p>${c.state==='closed'&&!c.previous&&!c.appealed&&(!c.post||(c.hidden_post?!c.own:c.own))?btn('desk','Обжаловать','text','','appeal:'+c.id):''}</div>`).join('')
 const sections=[['profile',t('Профиль')],['passes',t('Абонементы')],['prints',t('Печатные заказы')],['following',t('Подписки')],['reviews',t('Мои оценки')],['notes',t('Уведомления')+(S.unread?' ('+S.unread+')':'')],['help','Поддержка'],['cases','Мои дела']]
 const title=sections.find(([key])=>key===tab)?.[1]||t('Профиль')
 pageTitle(title)
 return `<section class="personal"><aside><div class="person"><div class="avatar">${initials(u.name)}</div><div><b>${esc(u.name)}</b><small>${roles[u.role]}</small></div></div>${tabs('account',sections,tab)}</aside><div class="narrow"><h1>${title}</h1>${tab==='passes'?await passPage():tab==='prints'?await printPage():tab==='following'?subscriptions():tab==='reviews'?history():tab==='cases'?cases||empty('Обращений пока нет'):tab==='notes'?notifications():tab==='help'?help:`<form class="stack panel" id="profile"><div class="muted">${esc(u.email||'Демо-профиль')}</div>
 <label>${u.role==='author'?'Псевдоним':'Имя'}<input required name="name" maxlength="100" value="${esc(u.name)}"></label><label>О себе ${u.role==='author'?'(видно на странице автора)':''}<textarea name="bio" maxlength="800">${esc(u.bio)}</textarea></label><button class="primary">Сохранить</button></form>
 ${S.demos?btn('switch',t('Демо-кабинеты'),'secondary','Users'):''} ${btn('logout',t('Выйти'),'plain','LogOut')}`}</div></section>`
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
 const orders=table(['Заказ','Книга','Сумма','Статус','Действие'],S.orders.map(o=>['№'+o.id+' · '+date(o.created)+(o.checkout?'<small>'+link('checkout/'+o.checkout,'Оформление №'+o.checkout,'text')+'</small>':''),esc(o.title),money(o.amount)+(o.serial_terms?'<small>Доступ ко всем главам · завершение по заказу до '+dateTime(JSON.parse(o.serial_terms).finish_due)+'</small>':'')+(o.discount?'<small>Скидка '+money(o.discount)+'</small>':''),badge(o.state),o.state==='paid'?btn('refund','Запросить возврат','text','',o.id):link('account/help','Поддержка','text')]))
 const b=progress[0]
 return `<div class="between heading"><h1>${t('Моя полка')}</h1>${link('account',t('Профиль'),'secondary','Settings')}</div>
 ${tabs('library',[['all',t('Все книги')],['reading',t('Читаю')],['saved',t('Отложенные')],['bought',t('Купленные')],['orders',t('История покупок')],['checkouts',t('Оформления')]],tab)}
 ${tab==='checkouts'?await checkoutHistory():tab==='orders'?'<p class="notice">Все операции проходят в тестовом режиме.</p>'+orders:
 (b&&tab==='all'?`<div class="resume between">${cover(b)}<div class="grow"><div class="eyebrow">Вы читали</div><h3>${esc(b.title)}</h3>${esc(b.chapters[shelf(b.id).chapter])}<progress aria-label="Прогресс по главам" max="${b.chapters.length}" value="${shelf(b.id).chapter+shelf(b.id).position}"></progress></div>${link('read/'+b.id+'/'+Math.min(shelf(b.id).chapter,b.chapters.length-1),'Продолжить','dark','BookOpen')}</div>`:'')+
 (arr.length?cards(arr):empty('На этой полке пока пусто','Начните читать или отложите понравившуюся книгу.','catalog'))}`
}
let pulseTimer,lastActivity=0
for(const event of ['pointerdown','keydown','scroll','focus'])addEventListener(event,()=>{lastActivity=Date.now()},{passive:true})
function measureReading(id,chapter){
 lastActivity=Date.now()
 const pulse=()=>{
  if(document.hidden||!document.hasFocus()||Date.now()-lastActivity>60000)return
  const pages=document.querySelectorAll('.readingtext [data-page]')
  const page=Array.from(pages).find(el=>el.getBoundingClientRect().bottom>innerHeight*.3)
  if(page&&page.getBoundingClientRect().top<innerHeight)api('passpulse',{id,chapter,page:Number(page.dataset.page)}).catch(()=>{})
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
let size=Number(localStorage.font)||21,theme=localStorage.theme||'paper',timer,reading
export function stopReading(){
 clearTimeout(timer)
 clearTimeout(expiryTimer)
 clearInterval(pulseTimer)
 if(reading)savePosition()
 reading=null
 document.body.className=''
}
function savePosition(){
 if(!reading||!S.me||staff())return
 const position=Math.min(1,scrollY/Math.max(1,($('.readingtext')?.offsetTop||0)+($('.readingtext')?.offsetHeight||0)-innerHeight))
 const {id,chapter}=reading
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
 localStorage.font=size;localStorage.theme=theme
}
export function readerAction(act,v){
 const {id,chapter}=reading,b=getBook(id)
 if(act==='font')size=Math.max(16,Math.min(34,size+Number(v)))
 if(act==='theme')theme=v
 if(act==='toc')dialog(t('Содержание'),b.chapters.map((t,i)=>link('read/'+id+'/'+i,esc(t)+(i===shelf(id)?.pin?icon('Bookmark',18,true):''),i===chapter?'chapter text':'chapter')).join(''))
 style()
}
export async function read(id,n){
 const b=getBook(id)
 if(!b||!b.chapters[n])return empty(t('Глава недоступна'),'','catalog')
 if(!full(b)&&n>=b.previewPages){return `<div class="empty"><h2>${t('Глава доступна после покупки')}</h2>${salePaused(b)?'<p class="muted">Продажи приостановлены</p>':staff()?btn('switch','Сменить кабинет'):S.cart.includes(id)?link('cart',t('В корзине'),'primary'):btn('cartadd',t('Добавить в корзину'),'primary','ShoppingBag',id)} ${link('book/'+id,t('К книге'),'secondary')}</div>`}
 const chapter=await api('read',{id,chapter:n})
 const comments=chapter.full?await discussion(b,chapter.key):''
 if(location.hash.split('?')[0]!=='#read/'+id+'/'+n)return ''
 pageTitle(chapter.title)
 const pinned=shelf(id)?.pin===n
 const position=shelf(id)?.chapter===n?shelf(id).position:0
 style()
 requestAnimationFrame(()=>{
  if(location.hash.split('?')[0]!=='#read/'+id+'/'+n)return
  scrollTo(0,position*Math.max(0,$('.readingtext').offsetTop+$('.readingtext').offsetHeight-innerHeight))
  reading={id,chapter:n}
  if(b.price&&!b.owned&&b.owner!==S.me?.id&&b.passUntil>Date.now())measureReading(id,chapter.key)
  if(n>0&&b.price&&!b.owned&&b.owner!==S.me?.id&&b.passUntil){
   const expire=()=>{
    const remaining=b.passUntil-Date.now()
    if(remaining<=0)location.reload()
    else expiryTimer=setTimeout(expire,Math.min(remaining,2147483647))
   }
   expire()
  }
  if(S.me&&!staff())api('progress',{id,chapter:n,position}).catch(error)
 })
 const next=n+1<b.chapters.length
 const previewNext=!chapter.full&&n+1<b.previewPages
 return `<div class="readtop between">${link('book/'+id,esc(b.title),'plain','ArrowLeft')}
 <div class="row">${btn('toc','','round','List','','Содержание')+btn('font','А−','round','','-2','Меньше')+btn('font','А+','round','','2','Больше')}
 ${['light','paper','night'].map((t,i)=>btn('theme','','swatch '+t,'',t,['Светлая','Бумага','Ночная'][i])).join('')}
 ${btn('pin',icon('Bookmark',19,pinned),pinned?'round saved':'round','',id+':'+(pinned?-1:n),'Закладка главы')}${!chapter.full?btn('sharebook','Поделиться','text','',id):''}</div></div>
 <article class="readingtext ${b.price?'protected-reading':''}" ${b.price?'data-protected':''}><div class="muted">${chapter.full?(b.edition==='scan'?'Страница ':'Глава ')+(n+1)+' из '+b.chapters.length:t('Бесплатный фрагмент')} </div>
 ${b.price?`<span class="reading-mark" aria-hidden="true">Глава · ${S.me?'Читатель №'+S.me.id:'Фрагмент'}</span>`:''}
 <h1>${esc(chapter.full?chapter.title:t(chapter.title))}</h1>${chapter.scan?`<img class="scanpage" data-page="0" draggable="false" src="${esc(chapter.scan)}" alt="${esc(chapter.full?chapter.title:t(chapter.title))}">`:b.passUntil>Date.now()&&!b.owned?readingPages(chapter.text):chapter.text.split(/\n+/).map(t=>'<p>'+esc(t)+'</p>').join('')}
 <div class="between readbottom">${n?link('read/'+id+'/'+(n-1),t('Назад'),'secondary','ArrowLeft'):link('book/'+id,t('О книге'),'secondary')}
 ${!next?link('library',t('Моя полка'),'primary','BookMarked'):chapter.full||previewNext?link('read/'+id+'/'+(n+1),t('Следующая глава'),'primary'):staff()?btn('switch','Сменить кабинет'):S.cart.includes(id)?link('cart',t('В корзине'),'secondary'):btn('cartadd',t('Добавить в корзину'),'secondary','',id)}</div></article>${comments}`
}
