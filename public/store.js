import {demandCards} from './demand.js'
import {salePaused,serialDetails} from './serials.js'
import {subscribe,fanCount,bell,discussion,reviewJump} from './community.js'
import {$,S,api,esc,icon,btn,link,cards,cover,saveBtn,rating,empty,option,money,getBook,full,shelf,staff,initials,genres,dialog,pageTitle} from './ui.js'

const logo=link('home','<img src="/logo.svg" alt="">Глава','brand')
export function header(){
 const u=S.me
 return `<header><div class="wrap top">${logo}${link('catalog','Каталог','catalog','LayoutGrid')}
 <form id="search" role="search">${icon('Search',21)}<input aria-label="Поиск книг" type="search" name="q" autocomplete="off" placeholder="Книга, автор или серия" aria-controls="suggestions" aria-expanded="false" value="${esc(query().get('q'))}"><kbd>/</kbd><div id="suggestions" hidden></div></form>
 <div class="nav">${staff()?link('admin','<span>Управление</span>','navitem','ShieldCheck'):link('studio',u?.role==='author'?'<span>Мои книги</span>':'<span>Авторам</span>','navitem','Feather')}
 ${staff()?'':link('library','<span>Моя полка</span>','navitem','BookMarked')}
 ${bell()}${u?btn('account','<b class="avatar">'+initials(u.name)+'</b>'+icon('ChevronDown',16),'profile','','','Мой профиль'):btn('auth','Войти','dark')}</div></div></header>`
}
export const footer=()=>`<footer><div class="wrap between">${logo}<span>Локальная версия · Тестовые платежи</span><div class="row">${staff()?link('admin','Управление'):link('account/help','Поддержка')}${S.demos?btn('switch','Демо-кабинеты','plain','Users'):''}</div></div></footer>`
const query=()=>new URLSearchParams(location.hash.split('?')[1])
export const listed=()=>S.books.filter(b=>!b.hidden)
let slide=0
export function hero(index=slide){
 const display=S.displays.find(d=>d.kind==='hero'&&d.books.length)
 const items=(display?.books||[7,1,2]).map(getBook).filter(b=>b&&!b.hidden)
 if(!items.length)return ''
 slide=(index+items.length)%items.length
 const b=items[slide]
 return `<section class="hero art${b.id}">
 ${b.id!==7?link('book/'+b.id,cover(b),'featurecover'):''}
 <div class="herotext"><div class="eyebrow">${esc(display?.label||'Выбор редакции')}</div>
 <h1>${link('book/'+b.id,esc(b.title))}</h1>
 <div class="meta">${link('writer/'+b.owner,esc(b.author))}<i></i>${esc(b.genre)}<i></i>${b.votes?rating(b):esc(b.age)}</div>
 ${b.extract?'<p class="extract">«'+esc(b.extract.replace(/\.$/,''))+'»'+(b.extract.endsWith('.')?'.':'')+'</p>':'<p>'+esc(b.description)+'</p>'}<div class="row">${readLink(b)}${saveBtn(b)}</div></div>
 ${items.length>1?`<div class="arrows">${btn('slide','','round','ChevronLeft',slide-1,'Предыдущая книга')}<span>${String(slide+1).padStart(2,'0')} <i>/</i> ${String(items.length).padStart(2,'0')}</span>${btn('slide','','round','ChevronRight',slide+1,'Следующая книга')}</div>`:''}</section>`
}
function readLink(b){
 const i=shelf(b.id)?.chapter??-1
 return link('read/'+b.id+'/'+(full(b)&&i>=0&&i<b.chapters.length?i:0),full(b)?(i>=0?'Продолжить чтение':'Читать книгу'):'Читать фрагмент','primary','BookOpen')
}
const block=(title,arr,path)=>arr.length?`<section class="shelf"><div class="between"><h2>${title}</h2>${link(path,'Все книги '+icon('ChevronRight',18),'more')}</div>${cards(arr)}</section>`:''
export function home(){
 pageTitle('Книжная платформа')
 const books=listed()
 const collection=books.slice(0,6)
 const recent=books.filter(b=>!collection.includes(b)).sort((a,b)=>b.id-a.id)
 const shelves=S.displays.filter(d=>d.kind==='shelf').map(d=>block(esc(d.label),d.books.map(getBook).filter(b=>b&&!b.hidden),'catalog')).join('')
 const categories=[...new Set(books.map(b=>b.genre))].slice(0,6)
 const browse=`<nav class="browse" aria-label="Разделы каталога">${link('catalog?sort=new','Новинки')}${categories.map(g=>link('catalog?genre='+encodeURIComponent(g),esc(g))).join('')}${(books.some(b=>b.schedule?.state==='writing')?link('catalog?format=writing','В процессе'):'')} ${link('catalog?cost=free','Бесплатно')}}</nav>`
 const next=S.shelf.find(s=>s.chapter>=0&&getBook(s.book)?.chapters[s.chapter]&&(!s.chapter||full(getBook(s.book))))
 const resume=next?link('read/'+next.book+'/'+next.chapter,'Продолжить чтение <b>'+esc(getBook(next.book).title)+'</b>'+icon('ChevronRight',16),'continue','BookOpen'):''
 return browse+hero()+resume+shelves+block('На витрине',collection,'catalog')+
 (recent.length?`<section class="shelf latest"><div class="between"><h2>Ещё в каталоге</h2>${link('catalog?sort=new','По дате выхода '+icon('ChevronRight',18),'more')}</div>
 <div class="shortlist">${recent.slice(0,6).map(b=>`<article>${link('book/'+b.id,cover(b))}<div>${link('book/'+b.id,esc(b.title),'cardtitle')}${link('writer/'+b.owner,esc(b.author),'muted byline')}<p>${esc(b.description)}</p></div>${saveBtn(b,'plain')}</article>`).join('')}</div></section>`:'')
}
export function catalog(){
 const params=query(),q=params.get('q')||'',genre=params.get('genre'),cost=params.get('cost'),sort=params.get('sort'),format=params.get('format')
 pageTitle('Каталог')
 
 const items=listed().filter(b=>(!format||(b.schedule?.state||'complete')===format)&&(!genre||b.genre===genre)&&(!cost||(cost==='free'?!b.price:b.price))&&norm([b.title,b.author,b.series,b.genre].join(' ')).includes(norm(q.trim())))
 if(sort==='new')items.sort((a,b)=>b.id-a.id)
 if(sort==='price')items.sort((a,b)=>a.price-b.price)
 if(sort==='rating')items.sort((a,b)=>(b.rating||0)-(a.rating||0))
 return `<div class="heading"><h1>${q?'Поиск «'+esc(q)+'»':'Каталог книг'}</h1><span class="muted">Найдено: ${items.length}</span></div>
 <form id="filters" class="row filters"><input type="hidden" name="q" value="${esc(q)}"><select name="genre" aria-label="Жанр">${option('',genre,'Все жанры')+genres.map(g=>option(g,genre)).join('')}</select><select name="cost" aria-label="Цена">${option('',cost,'Любая цена')+option('free',cost,'Бесплатно')+option('paid',cost,'Платные')}</select>
 <select name="format" aria-label="Формат">${option('',format,'Все форматы')+option('writing',format,'В процессе')+option('complete',format,'Готовая книга')}</select>
 <select name="sort" aria-label="Сортировка">${option('',sort,'Порядок витрины')+option('new',sort,'Сначала новые')+option('price',sort,'Сначала дешевле')+option('rating',sort,'По рейтингу')}</select>${link('catalog','Сбросить','text')}</form>
 ${items.length?cards(items):empty('Ничего не нашлось','Попробуйте другой запрос или уберите фильтры.','catalog')}`
}
export function writer(id){
 const arr=listed().filter(b=>b.owner==id),b=arr[0]
 if(!b)return empty('Автор пока не опубликовал книг','','catalog')
 pageTitle(b.author)
 return `<div class="writer"><div class="avatar">${initials(b.author)}</div><div><span class="muted">Автор</span><h1>${esc(b.author)}</h1>${esc(b.bio)}<small>${fanCount(b)}</small></div>${subscribe(b)}</div><h2>Книги автора</h2>${cards(arr)}`
}
export async function detail(id){
 const b=getBook(id)
 if(!b)return empty('Книга недоступна','','catalog')
 pageTitle(b.title)
 return `<div class="crumb">${link('catalog','Каталог')} ${icon('ChevronRight',16)} ${link('catalog?genre='+encodeURIComponent(b.genre),esc(b.genre))}</div>
 <div class="detail">${cover(b)}<div><div class="meta">${rating(b)} ${reviewJump(b)} ${esc(b.age)}　${esc(b.series)}</div>
 <h1>${esc(b.title)}</h1><div class="row authorstrip">${link('writer/'+b.owner,esc(b.author),'text')}${subscribe(b)}</div>
 <p class="summary">${esc(b.description)}</p>
 ${serialDetails(b.schedule,b.owned)}
 <div class="row actions">${!b.price||b.owned||b.owner===S.me?.id||staff()||salePaused(b)?'':btn('buy',(b.schedule?.state==='writing'?'Доступ за ':'Купить за ')+b.price+' ₽','primary','ShoppingBag',id)}${readLink(b)}${saveBtn(b)}</div>
 <p class="muted">${b.owned?'Уже в вашей библиотеке':b.passUntil>Date.now()?'По абонементу до '+new Date(b.passUntil).toLocaleString('ru-RU'):!b.price?'Бесплатная книга':staff()?'Для покупки перейдите в аккаунт читателя.':'Первая глава доступна бесплатно'} · Чтение в браузере · ${b.chapters.length} гл.</p>
 ${S.me&&!staff()&&!b.hidden?btn('desk','Сообщить о проблеме','text','MessageSquare','report:'+id):''}
 ${!S.me?btn('desk','Сообщить о нарушении прав','text','MessageSquare','guestreport:'+id):''}
 ${demandCards(b)}
 <h3>Содержание</h3>${b.chapters.map((t,i)=>link('read/'+id+'/'+i,'<span>'+String(i+1).padStart(2,'0')+'</span>'+esc(t)+icon(i&&!full(b)?'LockKeyhole':'ChevronRight',17),'chapter')).join('')}
 </div></div>${await discussion(b)}${block('Вам может понравиться',listed().filter(x=>x.id!=id).sort((x,y)=>Number(y.genre===b.genre)-Number(x.genre===b.genre)).slice(0,6),'catalog')}`
}
let terms
export async function checkout(id,next=0){
 const b=getBook(id)
 terms=await api('quote',{id,price:b.price,title:b.title})
 dialog('Покупка книги',`<div class="checkout">${cover(b)}<div><h3>${esc(b.title)}</h3>${esc(b.author)}<p class="muted">Все главы · Онлайн-чтение</p></div></div>
 <div id="checkout-serial"></div>
 <p class="notice">Тестовая оплата. Деньги не спишутся.</p>
 <form id="promoquote" class="row" data-book="${id}"><label class="grow">Промокод<input name="code" maxlength="24" autocomplete="off"></label><button class="secondary">Применить</button></form>
 <p class="muted" id="discount"></p><div class="between"><b>К оплате</b><h3 id="total"></h3></div>
 ${btn('pay','Подтвердить покупку','primary widebtn','Check',id+':'+next)}`)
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
 const results=listed().filter(b=>norm([b.title,b.author,b.series,b.genre].join(' ')).includes(q))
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
