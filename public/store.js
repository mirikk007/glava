import {t,languageMenu} from './locale.js'
import {demandCards} from './demand.js'
import {salePaused,serialDetails} from './serials.js'
import {subscribe,fanCount,bell,discussion,reviewJump} from './community.js'
import {$,S,api,esc,icon,btn,link,cards,cover,saveBtn,rating,empty,option,money,getBook,full,shelf,staff,initials,genres,dialog,pageTitle} from './ui.js'

const logo=link('home','<img src="/logo.svg" alt="">Глава','brand')
export function header(){
 const u=S.me
 return `<header><div class="wrap top">${logo}${link('catalog',t('Каталог'),'catalog','LayoutGrid')}
 <form id="search" role="search">${icon('Search',21)}<input aria-label="${t('Поиск книг')}" type="search" name="q" autocomplete="off" placeholder="${t('Книга, автор или серия')}" aria-controls="suggestions" aria-expanded="false" value="${esc(query().get('q'))}"><kbd>/</kbd><div id="suggestions" hidden></div></form>
 <div class="nav">${staff()?link('admin',`<span>${t('Управление')}</span>`,'navitem','ShieldCheck'):link('studio',u?.role==='author'?`<span>${t('Мои книги')}</span>`:`<span>${t('Авторам')}</span>`,'navitem','Feather')}
 ${staff()?'':link('library',`<span>${t('Моя полка')}</span>`,'navitem','BookMarked')}
 ${u&&!staff()?link('cart',t('Корзина')+(S.cart.length?' '+S.cart.length:''),'navitem','ShoppingBag'):''}${languageMenu()}
 ${bell()}${u?btn('account','<b class="avatar">'+initials(u.name)+'</b>'+icon('ChevronDown',16),'profile','','','Мой профиль'):btn('auth','Войти','dark')}</div></div></header>`
}
export const footer=()=>`<footer><div class="wrap between">${logo}<span>${t('Локальная версия · Тестовые платежи')}</span><div class="row">${staff()?link('admin',t('Управление')):link('account/help',t('Поддержка'))}${S.demos?btn('switch',t('Демо-кабинеты'),'plain','Users'):''}</div></div></footer>`
const query=()=>new URLSearchParams(location.hash.split('?')[1])
export const listed=()=>S.books.filter(b=>!b.hidden)
let slide=0,slideTimer
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)')
export function queueSlide(){
 clearTimeout(slideTimer)
 const active=$('.hero[data-rotating]')
 if(!active||reduceMotion.matches||document.hidden)return
 slideTimer=setTimeout(()=>{
  if(active!==$('.hero[data-rotating]'))return
  if(!active.contains(document.activeElement)&&!(matchMedia('(hover: hover)').matches&&active.matches(':hover'))&&!$('#modal').open)showSlide(slide+1)
  else queueSlide()
 },7000)
}
function showSlide(index){
 const active=$('.hero')
 if(!active)return
 active.outerHTML=hero(index,true)
 queueSlide()
}
document.addEventListener('visibilitychange',queueSlide)
reduceMotion.addEventListener('change',queueSlide)
export function hero(index=slide,animate=false){
 const display=S.displays.find(d=>d.kind==='hero'&&d.books.length)
 const items=(display?.books||[7,1,2]).map(getBook).filter(b=>b&&!b.hidden)
 if(!items.length)return ''
 slide=(index+items.length)%items.length
 const b=items[slide]
 return `<section class="hero art${b.id}${animate?' hero-transition':''}" ${items.length>1?'data-rotating':''} aria-label="${t('Выбор книг')}">
 ${b.id!==7?link('book/'+b.id,cover(b),'featurecover'):''}
 <div class="herotext"><div class="eyebrow">${esc(t(display?.label||'Выбор редакции'))}</div>
 <h1>${link('book/'+b.id,esc(b.title))}</h1>
 <div class="meta">${link('writer/'+b.owner,esc(b.author))}<i></i>${esc(t(b.genre))}<i></i>${b.votes?rating(b):esc(b.age)}</div>
 ${b.extract?'<p class="extract">«'+esc(b.extract.replace(/\.$/,''))+'»'+(b.extract.endsWith('.')?'.':'')+'</p>':'<p>'+esc(b.description)+'</p>'}<div class="row">${readLink(b)}${saveBtn(b)}</div></div>
</section>`
}
function readLink(b){
 const i=shelf(b.id)?.chapter??-1
 return link('read/'+b.id+'/'+(full(b)&&i>=0&&i<b.chapters.length?i:0),full(b)?(i>=0?t('Продолжить чтение'):t('Читать книгу')):t('Читать фрагмент'),'primary','BookOpen')
}
const block=(title,arr,path)=>arr.length?`<section class="shelf"><div class="between"><h2>${title}</h2>${link(path,'Все книги '+icon('ChevronRight',18),'more')}</div>${cards(arr)}</section>`:''
export function browseSections(){
 const books=listed()
 const categories=[...new Set(books.map(b=>b.genre))].slice(0,6)
 return [
  ['sort','new',t('Новинки')],
  ...categories.map(genre=>['genre',genre,genre]),
  ...(books.some(b=>b.schedule?.state==='writing')?[['format','writing',t('В процессе')]]:[]),
  ['cost','free',t('Бесплатно')]
 ]
}

export function syncBrowse(nav){
 const sections=browseSections()
 const links=sections.map(([key,value,label])=>link('catalog?'+new URLSearchParams({[key]:value}),esc(t(label)))).join('')
 if(nav.dataset.links!==links){
  nav.innerHTML=links
  nav.dataset.links=links
 }
 const params=query()
 const priority=['genre','format','cost','sort']
 const current=priority.find(key=>sections.some(([param,value])=>param===key&&params.get(key)===value))
 for(const [i,[key,value]] of sections.entries()){
  const anchor=nav.children[i]
  if(location.hash.startsWith('#catalog')&&current===key&&params.get(key)===value)anchor.setAttribute('aria-current','page')
  else anchor.removeAttribute('aria-current')
 }
}

export function home(){
 pageTitle(t('Книжная платформа'))
 const books=listed()
 const collection=books.slice(0,6)
 const recent=books.filter(b=>!collection.includes(b)).sort((a,b)=>b.id-a.id)
 const shelves=S.displays.filter(d=>d.kind==='shelf').map(d=>block(esc(d.label),d.books.map(getBook).filter(b=>b&&!b.hidden),'catalog')).join('')
 const next=S.shelf.find(s=>s.chapter>=0&&getBook(s.book)?.chapters[s.chapter]&&(!s.chapter||full(getBook(s.book))))
 const resume=next?link('read/'+next.book+'/'+next.chapter,'Продолжить чтение <b>'+esc(getBook(next.book).title)+'</b>'+icon('ChevronRight',16),'continue','BookOpen'):''
 return hero()+resume+shelves+block(t('На витрине'),collection,'catalog')+
 (recent.length?`<section class="shelf latest"><div class="between"><h2>${t('Ещё в каталоге')}</h2>${link('catalog?sort=new','По дате выхода '+icon('ChevronRight',18),'more')}</div>
 <div class="shortlist">${recent.slice(0,6).map(b=>`<article>${link('book/'+b.id,cover(b))}<div>${link('book/'+b.id,esc(b.title),'cardtitle')}${link('writer/'+b.owner,esc(b.author),'muted byline')}<p>${esc(b.description)}</p></div>${saveBtn(b,'plain')}</article>`).join('')}</div></section>`:'')
}
const sectionThemes=new Map([
 ['Фэнтези','fantasy'],['Любовные романы','romance'],['Детективы','mystery'],
 ['Современная проза','prose'],['Фантастика','space'],['Мистика','supernatural'],
 ['Приключения','adventure'],['Поэзия','poetry'],['Нон-фикшн','nonfiction'],
 ['Детские книги','children'],['История','history']
])
export function catalog(){
 const params=query(),q=params.get('q')||'',genre=params.get('genre'),cost=params.get('cost'),sort=params.get('sort'),format=params.get('format')
 pageTitle(t('Каталог'))
 
 const items=listed().filter(b=>(!format||(b.schedule?.state||'complete')===format)&&(!genre||b.genre===genre)&&(!cost||(cost==='free'?!b.price:b.price))&&norm([b.title,b.author,b.series,b.genre,t(b.genre)].join(' ')).includes(norm(q.trim())))
 if(sort==='new')items.sort((a,b)=>b.id-a.id)
 if(sort==='price')items.sort((a,b)=>a.price-b.price)
 if(sort==='rating')items.sort((a,b)=>(b.rating||0)-(a.rating||0))
 const theme=sectionThemes.get(genre)||(cost==='free'?'free':format==='writing'?'writing':sort==='new'?'new':'catalogue')
 const title=q?t('Поиск')+' «'+esc(q)+'»':esc(t(genre||(cost==='free'?'Бесплатно':format==='writing'?'В процессе':sort==='new'?'Новинки':'Каталог книг')))
 return `<div class="heading catalogue-banner" data-theme="${theme}"><div class="catalogue-art" aria-hidden="true"><i></i><i></i><i></i></div>
 <h1>${title}</h1><span class="muted">${t('Найдено')}: ${items.length}</span></div>
 <form id="filters" class="row filters"><input type="hidden" name="q" value="${esc(q)}"><select name="genre" aria-label="${t('Жанр')}">${option('',genre,t('Все жанры'))+genres.map(g=>option(g,genre,t(g))).join('')}</select><select name="cost" aria-label="${t('Цена')}">${option('',cost,t('Любая цена'))+option('free',cost,t('Бесплатно'))+option('paid',cost,t('Платные'))}</select>
 <select name="format" aria-label="${t('Формат')}">${option('',format,t('Все форматы'))+option('writing',format,t('В процессе'))+option('complete',format,t('Готовая книга'))}</select>
 <select name="sort" aria-label="${t('Сортировка')}">${option('',sort,t('Порядок витрины'))+option('new',sort,t('Сначала новые'))+option('price',sort,t('Сначала дешевле'))+option('rating',sort,t('По рейтингу'))}</select>${link('catalog',t('Сбросить'),'text')}</form>
 ${items.length?cards(items):empty(t('Ничего не нашлось'),t('Попробуйте другой запрос или уберите фильтры.'),'catalog')}`
}
export function writer(id){
 const arr=listed().filter(b=>b.owner==id),b=arr[0]
 if(!b)return empty('Автор пока не опубликовал книг','','catalog')
 pageTitle(b.author)
 return `<div class="writer"><div class="avatar">${initials(b.author)}</div><div><span class="muted">Автор</span><h1>${esc(b.author)}</h1>${esc(b.bio)}<small>${fanCount(b)}</small></div>${subscribe(b)}</div><h2>Книги автора</h2>${cards(arr)}`
}
export async function detail(id){
 const b=getBook(id)
 if(!b)return empty(t('Книга недоступна'),'','catalog')
 pageTitle(b.title)
 return `<div class="crumb">${link('catalog',t('Каталог'))} ${icon('ChevronRight',16)} ${link('catalog?genre='+encodeURIComponent(b.genre),esc(t(b.genre)))}</div>
 <div class="detail">${cover(b)}<div><div class="meta">${rating(b)} ${reviewJump(b)} ${esc(b.age)}　${esc(b.series)}</div>
 <h1>${esc(b.title)}</h1><div class="row authorstrip">${link('writer/'+b.owner,esc(b.author),'text')}${subscribe(b)}</div>
 <p class="summary">${esc(b.description)}</p>
 <p class="notice">${b.edition==='scan'?t('Скан страниц · Сохранена оригинальная вёрстка'):t('Текстовое издание · Настраиваемый размер шрифта')}${b.price?' · '+t('До 10% бесплатно'):''}</p>
 ${serialDetails(b.schedule,b.owned)}
 <div class="row actions">${!b.price||b.owned||b.owner===S.me?.id||staff()||salePaused(b)?'':(S.cart.includes(b.id)?link('cart','В корзине','secondary','ShoppingBag'):btn('cartadd',t('В корзину')+' · '+b.price+' ₽','secondary','ShoppingBag',id))}${readLink(b)}${saveBtn(b)}${!b.hidden?btn('sharebook','Поделиться','secondary','',id):''}</div>
 <p class="muted">${b.owned?'Уже в вашей библиотеке':b.passUntil>Date.now()?'По абонементу до '+new Date(b.passUntil).toLocaleString('ru-RU'):!b.price?'Бесплатная книга':staff()?'Для покупки перейдите в аккаунт читателя.':'Доступен бесплатный фрагмент'} · Чтение в браузере · ${b.chapters.length} гл.</p>
 ${S.me&&!staff()&&!b.hidden?btn('desk','Сообщить о проблеме','text','MessageSquare','report:'+id):''}
 ${!S.me?btn('desk','Сообщить о нарушении прав','text','MessageSquare','guestreport:'+id):''}
 ${demandCards(b)}
 <h3>${t('Содержание')}</h3>${b.chapters.map((t,i)=>link('read/'+id+'/'+i,'<span>'+String(i+1).padStart(2,'0')+'</span>'+esc(t)+icon(i>=b.previewPages&&!full(b)?'LockKeyhole':'ChevronRight',17),'chapter')).join('')}
 </div></div>${await discussion(b)}${block(t('Вам может понравиться'),listed().filter(x=>x.id!=id).sort((x,y)=>Number(y.genre===b.genre)-Number(x.genre===b.genre)).slice(0,6),'catalog')}`
}
let terms
export async function checkout(id,next=0){
 const b=getBook(id)
 terms=await api('quote',{id,price:b.price,title:b.title})
 dialog(t('Покупка книги'),`<div class="checkout">${cover(b)}<div><h3>${esc(b.title)}</h3>${esc(b.author)}<p class="muted">Все главы · Онлайн-чтение</p></div></div>
 <div id="checkout-serial"></div>
 <p class="notice">${t('Тестовая оплата. Деньги не спишутся.')}</p>
 <form id="promoquote" class="row" data-book="${id}"><label class="grow">${t('Промокод')}<input name="code" maxlength="24" autocomplete="off"></label><button class="secondary">${t('Применить')}</button></form>
 <p class="muted" id="discount"></p><div class="between"><b>${t('К оплате')}</b><h3 id="total"></h3></div>
 ${btn('pay',t('Подтвердить покупку'),'primary widebtn','Check',id+':'+next)}`)
 showTerms()
}
function showTerms(){
 $('#checkout-serial').innerHTML=serialDetails(terms.serial)
 $('#total').textContent=money(terms.amount)
 $('#discount').textContent=terms.discount?'Цена '+money(terms.list)+' · скидка '+money(terms.discount):''
}
export async function applyCode(form,code){
 const id=Number(form.dataset.book),b=getBook(id)
 const pay=$('[data-act=pay]')
 pay.disabled=true
 try{
  const next=await api('quote',{id,price:b.price,title:b.title,code})
  if($('#promoquote')!==form||!$('#modal').open)return
  terms=next
  $('#modal .error').textContent=''
  showTerms()
 }finally{pay.disabled=false}
}
export function buyAtQuote(id){
 const b=getBook(id),entered=$('#promoquote [name=code]').value.trim().toUpperCase()
 if(entered&&entered!==terms.code)throw Error('Сначала примените промокод')
 if(entered!==terms.code)throw Error('Проверьте сумму после изменения промокода')
 return api('purchase',{id,price:b.price,title:b.title,...terms})
}

const norm=s=>s.toLowerCase().replaceAll('ё','е')
function closeSearch(){
 const list=$('#suggestions')
 if(list){list.hidden=true;$('#search input').setAttribute('aria-expanded','false')}
}
function suggest(input){
 const q=norm(input.value.trim()),list=$('#suggestions')
 if(!q)return closeSearch()
 const results=listed().filter(b=>norm([b.title,b.author,b.series,b.genre,t(b.genre)].join(' ')).includes(q))
 list.innerHTML=results.slice(0,4).map(b=>link('book/'+b.id,cover(b)+'<span><b>'+esc(b.title)+'</b><small>'+esc(b.author)+'</small></span>','searchresult')).join('')+
 link('catalog?q='+encodeURIComponent(input.value.trim()),results.length?'Все результаты ('+results.length+')':'Искать в каталоге','searchall','Search')
 list.hidden=false;input.setAttribute('aria-expanded','true')
}
document.addEventListener('input',e=>{if(e.target.matches('#search input'))suggest(e.target)})
document.addEventListener('focusin',e=>{
 if(e.target.matches('#search input'))suggest(e.target)
 else if(!e.target.closest('#search'))closeSearch()
})
document.addEventListener('click',e=>{if(!e.target.closest('#search input'))closeSearch()})
document.addEventListener('keydown',e=>{
 if(!e.target.closest('#search'))return
 const input=$('#search input')
 if(e.key==='Escape'){e.preventDefault();input.focus();closeSearch();return}
 if(!['ArrowDown','ArrowUp'].includes(e.key)||$('#suggestions').hidden)return
 const items=[input,...document.querySelectorAll('#suggestions a')]
 e.preventDefault()
 items[(items.indexOf(e.target)+(e.key==='ArrowUp'?-1:1)+items.length)%items.length].focus()
})

export function cartPage(){
 pageTitle(t('Корзина'))
 if(!S.cart.length)return `<h1>${t('Корзина')}</h1>`+empty(t('Корзина пуста'),t('Добавьте книгу из каталога.'),'catalog')+link('library/checkouts',t('Мои оформления'),'text')
 let availableCount=0
 const rows=S.cart.map(id=>{
  const b=getBook(id)
  const available=b&&!b.hidden&&!b.owned&&b.price&&!salePaused(b)
  if(available)availableCount++
  return `<article class="panel stack"><div class="between"><h3>${b?link('book/'+id,esc(b.title)):t('Книга недоступна')}</h3>
  ${available?'<strong>'+money(b.price*100)+'</strong>':''}</div><div class="row">
  ${available?`<label class="row"><input type="checkbox" name="book" value="${id}" checked> ${t('Включить в заказ')}</label>`:`<small>${t('Покупка недоступна')}</small>`}
  ${available?btn('buy',t('Купить отдельно'),'secondary','',id):''}${btn('cartremove','Удалить','text','',id)}</div></article>`
 }).join('')
 return `<h1>${t('Корзина')}</h1><form id="cartform" class="stack">${rows}
 ${availableCount?`<button class="primary">${t('Перейти к оформлению')}</button><small>${t('Итог с действующими скидками появится на следующем шаге.')}</small>`:''}
 </form>${link('library/checkouts',t('Мои оформления'),'text')}`
}

const checkoutLabels={pending:'Ожидает оплаты',paid:'Оплачен',cancelled:'Отменён',expired:'Истёк срок подтверждения'}
export async function checkoutPage(id){
 const row=await api('checkoutview',{id})
 pageTitle('Оформление №'+row.id)
 const orders=new Map(row.orders.map(o=>[o.book,o]))
 return `<section class="narrow stack"><div class="between"><h1>Оформление №${row.id}</h1><b>${checkoutLabels[row.state]}</b></div>
  ${row.items.map(item=>{
   const o=orders.get(item.id)
   return `<article class="panel stack"><div class="between"><h3>${esc(item.title)}</h3><strong>${money(item.amount)}</strong></div>
   ${item.discount?'<small>Скидка '+money(item.discount)+'</small>':''}
   ${serialDetails(item.serial,!!o&&o.state!=='refunded')}
   ${o?'<small>Заказ №'+o.id+' · '+({paid:'Оплачен',refund:'Запрошен возврат',prepared:'Возврат на согласовании',refunded:'Возвращён'})[o.state]+'</small>':''}
   ${o&&o.state!=='refunded'?link('read/'+item.id+'/0','Читать','secondary'):''}</article>`
  }).join('')}
  <div class="between"><b>${row.state==='paid'?'Исходная сумма':'Итого'}</b><strong>${money(row.total)}</strong></div>
  ${row.state==='pending'?`<p>Тестовая оплата · подтверждение до ${new Date(row.expires).toLocaleTimeString('ru-RU')}</p>
   <form id="cartpay" data-id="${row.id}" data-total="${row.total}" class="stack">
    <label class="row"><input type="checkbox" name="accept" required> Подтверждаю состав заказа и сумму</label>
    <div class="row"><button class="primary">Оплатить в тестовом режиме</button>${btn('cartcancel','Отменить','secondary','',row.id)}</div></form>`:
   row.state==='paid'?'<p>Оплачено в тестовом режиме · после возвратов '+money(row.net)+'</p>'+link('library/orders','Заказы и возвраты','secondary'):''}
  ${link('cart','Вернуться в корзину','text')}
 </section>`
}

export async function checkoutHistory(){
 const rows=await api('checkoutlist')
 if(!rows.length)return empty('Оформлений пока нет','Здесь появятся общие покупки из корзины.')
 return rows.map(r=>`<article class="panel between"><div><h3>Оформление №${r.id}</h3><small>${checkoutLabels[r.state]} · книг ${r.items.length} · ${new Date(r.created).toLocaleDateString('ru-RU')}</small></div>
 <strong>${money(r.total)}</strong>${link('checkout/'+r.id,'Открыть','secondary')}</article>`).join('')
}
