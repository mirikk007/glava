import {bookLanguages} from './ui.js'
import {authorLink} from './workspaces.js'
import {brandName,locale as formatLocale,t as tr,htmlText as trHtml,t,languageMenu} from './locale.js'
import {postalOffer} from './postal.js'
import {bannerVisual} from './privileges.js'
import {resultText,filtered,toolbar,noResults} from './filters.js'
import {collectionList,homeExtras,homeOffers,infoLinks,topContacts} from './merchandising.js'
import {demandCards} from './demand.js'
import {serialDetails} from './serials.js'
import {subscribe,readerCount,bell,discussion,reviewJump} from './community.js'
import {$,S,api,canBuyBook,safeExcerpt,esc,icon,btn,link,cards,privilegeBadges,cover,saveBtn,rating,empty,option,money,getBook,progressText,full,shelf,staff,initials,writerAvatar,genres,dialog,pageTitle} from './ui.js'

const logo=link('home',`<img src="/logo.svg" alt="">${brandName()}`,'brand')
export function header(){
 const u=S.me
 if(S.portal==='author'&&u)return `<header class="shop-header"><div class="wrap author-header">${link('studio',`<img src="/logo.svg" alt="">${brandName()}`,'brand')}
 <nav class="row">${link('studio',t('Кабинет автора'),'navitem','Feather')}${languageMenu()}${btn('logout',t('Выйти'),'secondary','LogOut')}</nav></div></header>`
 return `<header class="shop-header"><div class="wrap top">${logo}${btn('catalogmenu','<span>'+t('Каталог')+'</span>','catalog','LayoutGrid','',t('Каталог'))}
 <form id="search" role="search">${icon('Search',21)}<input aria-label="${t('Поиск книг')}" type="search" name="q" autocomplete="off" placeholder="${t('Книга, автор или серия')}" aria-controls="suggestions" value="${esc(query().get('q'))}"><kbd>/</kbd><span class="shop-access-label" role="status" id="search-count"></span><div id="suggestions" hidden></div></form>
 <div class="nav">${S.portal&&S.portal!=='author'?'':staff()?link('admin',`<span>${t('Управление')}</span>`,'navitem','ShieldCheck'):link('studio',u?.role==='author'?`<span>${t('Мои книги')}</span>`:`<span>${t('Авторам')}</span>`,'navitem studio-link','Feather')}
  ${S.portal==='reader'&&u?link('dashboard','<span>'+t('Обзор читателя')+'</span>','navitem dashboard-link','ChartNoAxesCombined'):''}
 ${staff()||u?.role==='author'?'':link('library',`<span>${t('Моя полка')}</span>`,'navitem shelf-link','BookMarked')+link('library/saved','<span class="shop-access-label">'+t('Избранное')+'</span>','navitem shop-favourites','Bookmark')}
 ${staff()||u?.role==='author'?'':btn('cartdrawer','<span class="cart-caption">'+t('Корзина')+'</span>'+(S.cart.length?'<span class="cart-count">'+S.cart.length+'</span>':''),'navitem cart-toggle','ShoppingBag','',t('Корзина'))}${languageMenu()}
 ${bell()}${u?btn('account','<b class="avatar">'+initials(u.name)+'</b>'+icon('ChevronDown',16),'profile','','',tr("Мой профиль")):btn('auth',t('Войти'),'dark')}</div></div></header>`
}
export const footer=()=>`<footer><div class="wrap shop-footer">
 <div class="between">${logo}<span>${t('Локальная версия · Тестовые платежи')}</span>
 <div class="row">${link('account/help',t('Поддержка'))}${S.demos&&!S.portal?btn('switch',t('Демо-кабинеты'),'plain','Users'):''}</div></div>
 <div class="between shop-footline"><nav class="shop-footlinks" aria-label="${trHtml("О магазине")}">${infoLinks()}${link('collections',tr("Подборки"))}
 ${[['marketplace',tr("Маркетплейс")],['newsletter',tr("Подписаться на рассылку")],['social',tr("Сообщество")]].map(([key,label])=>S.shop?.[key]?'<a href="'+esc(S.shop[key])+'">'+label+'</a>':'').join('')}</nav>
 <div class="row">${topContacts()}${btn('backtop',tr("Наверх"),'text','ArrowUp')}</div></div>
 </div></footer>`
const query=()=>new URLSearchParams(location.hash.split('?')[1])
export const listed=()=>S.books.filter(b=>!b.hidden)
const boostFirst=(a,b)=>Number(!!b.boost)-Number(!!a.boost)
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
 const sponsored=(S.banners||[]).filter(ad=>ad.ends>Date.now()&&getBook(ad.book)&&!getBook(ad.book).hidden)
 const items=[...sponsored,...(display?.books||[7,3,2,1]).filter(id=>getBook(id)&&!getBook(id).hidden&&!sponsored.some(ad=>ad.book===id)).map(book=>({book}))]
 if(!items.length)return ''
 slide=(index+items.length)%items.length
 const ad=items[slide],b=getBook(ad.book),extract=safeExcerpt(b,b.extract)
 const photo=ad.photo||({1:'woman',2:'woman',3:'man',7:'woman'}[b.id]||'none')
 const caption=ad.caption||display?.description
 return `<section class="hero aqua-hero${animate?' hero-transition':''}" ${items.length>1?'data-rotating':''} aria-label="${t('Выбор книг')}">
 ${link('book/'+b.id,bannerVisual(b,photo,ad.custom?'/banner-'+ad.id+'.jpg':null)+'<span class="shop-access-label">'+esc(b.title)+'</span>','aqua-link')}
 <div class="herotext"><div class="eyebrow">${ad.id?t('Реклама'):esc(t(display?.label||'Выбор редакции'))}</div>
 <h1>${link('book/'+b.id,esc(b.title))}</h1>
 <div class="meta">${link('writer/'+b.owner,esc(b.author))}<i></i>${esc(t(b.genre))}<i></i>${b.votes?rating(b):esc(b.age)}</div>
 <p class="extract">${caption?esc(caption):extract?'«'+esc(extract)+'»':esc(b.description)}</p><div class="row">${readLink(b)}${saveBtn(b)}</div></div>
</section>`
}
function readLink(b){
 const i=shelf(b.id)?.chapter??-1
 return link('read/'+b.id+'/'+(full(b)&&i>=0&&i<b.chapters.length?i:0),full(b)?(i>=0?t('Продолжить чтение'):t('Читать книгу')):t('Читать фрагмент'),'primary','BookOpen')
}
const block=(title,arr,path)=>arr.length?`<section class="shelf"><div class="between"><h2>${title}</h2>${link(path,`${tr("Все книги")} `+icon('ChevronRight',18),'more')}</div>${cards(arr)}</section>`:''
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
  nav.innerHTML=links+'<button class="all-genres" data-filters="genre" aria-haspopup="dialog">'+t('Все жанры')+icon('ChevronDown',16)+'</button>'
  nav.dataset.links=links
 }
 const params=query()
 const priority=['genre','format','cost','sort']
 const current=priority.find(key=>sections.some(([param,value])=>param===key&&params.has(key,value)))
 for(const [i,[key,value]] of sections.entries()){
  const anchor=nav.children[i]
  if(location.hash.startsWith('#catalog')&&current===key&&params.has(key,value))anchor.setAttribute('aria-current',params.getAll(key).length>1?'true':'page')
  else anchor.removeAttribute('aria-current')
 }
}

export function home(){
 pageTitle(t('Книжная платформа'))
 const books=listed()
 const collection=books.slice().sort(boostFirst).slice(0,6)
 const recent=books.filter(b=>!collection.includes(b)).sort((a,b)=>b.id-a.id)
 const shelves=collectionList().map(d=>block(esc(d.label),d.items,'collections/'+d.id)).join('')
 const next=S.shelf.find(s=>s.chapter>=0&&getBook(s.book)?.chapters[s.chapter]&&(!s.chapter||full(getBook(s.book))))
 const resume=next?link('read/'+next.book+'/'+next.chapter,`${trHtml("Продолжить чтение")} <b>`+esc(getBook(next.book).title)+'</b><span>'+progressText(getBook(next.book),next)+'</span>'+icon('ChevronRight',16),'continue','BookOpen'):''
 const recommendations=next?books.filter(b=>!b.owned&&b.id!==next.book&&b.genre===getBook(next.book).genre).slice(0,6):[]
 const intro='<div class="service-intro"><span>'+t('Электронные книги · Читайте в браузере')+'</span>'+link('catalog',t('Все книги')+icon('ArrowRight',17))+'</div>'
 return intro+hero()+`<section class="author-invite"><span>${trHtml('Пишете книги? Откройте кабинет автора.')}</span>${authorLink()}</section>`+resume+shelves+block(t('На витрине'),collection,'catalog')+
 (recent.length?`<section class="shelf latest"><div class="between"><h2>${t('Ещё в каталоге')}</h2>${link('catalog?sort=new',`${tr("По дате выхода")} `+icon('ChevronRight',18),'more')}</div>
 <div class="shortlist">${recent.slice(0,6).map(b=>`<article>${link('book/'+b.id,cover(b))}<div>${link('book/'+b.id,esc(b.title),'cardtitle')}${link('writer/'+b.owner,esc(b.author),'muted byline')}<p>${esc(b.description)}</p></div>${saveBtn(b,'plain')}</article>`).join('')}</div></section>`:'')+
 homeOffers(new Set([...collection,...recent.slice(0,6),...collectionList().flatMap(d=>d.items)].map(b=>b.id)))+block(tr("По жанру последней прочитанной книги"),recommendations,next?'catalog?genre='+encodeURIComponent(getBook(next.book).genre):'catalog')+homeExtras()
}
const sectionThemes=new Map([
 ['Фэнтези','fantasy'],['Любовные романы','romance'],['Детективы','mystery'],
 ['Современная проза','prose'],['Фантастика','space'],['Мистика','supernatural'],
 ['Приключения','adventure'],['Поэзия','poetry'],['Нон-фикшн','nonfiction'],
 ['Детские книги','children'],['История','history']
])
export function catalog(){
 const params=query(),q=params.get('q')||'',genre=params.getAll('genre').length===1?params.get('genre'):null,cost=params.get('cost'),sort=params.get('sort'),format=params.get('format')
 pageTitle(t('Каталог'))
 const view=params.get('view')==='list'?'list':'grid',items=filtered(params)
 const theme=sectionThemes.get(genre)||(cost==='free'?'free':format==='writing'?'writing':sort==='new'?'new':'catalogue')
 const sectionImage=!q&&theme!=='catalogue'?items.find(book=>book.cover)?.cover:null
 const title=q?t('Поиск')+' «'+esc(q)+'»':params.getAll('genre').length>1?t('Каталог книг'):esc(t(genre||(cost==='free'?tr("Бесплатно"):format==='writing'?tr("В процессе"):sort==='new'?tr("Новинки"):tr("Каталог книг"))))
 return `<div class="heading catalogue-banner" data-theme="${theme}"><div class="catalogue-art" aria-hidden="true"><i></i><i></i><i></i></div>
 ${sectionImage?`<img class="catalogue-photo" src="${esc(sectionImage)}" alt="" aria-hidden="true">`:''}
 <h1>${title}</h1><span class="muted result-count" role="status">${resultText(items.length)}</span></div>
 ${toolbar(params,view)}
 ${items.length?`<div class="shop-results" data-view="${view}">${cards(items,true)}</div>`:noResults(params)}`
}
export function writer(id){
 const arr=listed().filter(b=>b.owner==id),b=arr[0]
 if(!b)return empty(tr("Автор пока не опубликовал книг"),'','catalog')
 pageTitle(b.author)
 return `<div class="writer">${writerAvatar(b.owner)}<div><span class="muted">${trHtml("Автор")}</span><h1>${esc(b.author)}</h1><p class="writer-bio">${esc(b.bio||`${tr("Жанры:")} `+[...new Set(arr.map(item=>t(item.genre)))].join(', '))}</p><small class="writer-readers" title="${trHtml("Уникальные аккаунты с прогрессом чтения, включая фрагменты")}">${icon('BookOpen',16)}${readerCount(b)}</small></div>${subscribe(b)}</div><h2>${trHtml("Книги автора")}</h2>${cards(arr)}`
}
export async function detail(id){
 const b=getBook(id)
 if(!b)return empty(t('Книга недоступна'),'','catalog')
 pageTitle(b.title)
 const access=full(b)?'':(b.edition==='scan'?`${tr("Бесплатно доступны первые")} `+b.previewPages+` ${tr("стр. из")} `+b.chapters.length+'.':t('Бесплатно можно прочитать до 10% текста.'))+
  (['late','stopped'].includes(b.schedule?.state)?` ${tr("Продажи приостановлены.")}`:' '+t('После покупки откроются все главы на полке.')+(b.schedule?.state==='writing'?` ${tr("Новые главы включены в стоимость.")}`:''))
 const series=b.series?listed().filter(item=>item.id!==b.id&&item.owner===b.owner&&item.series?.trim().toLowerCase()===b.series.trim().toLowerCase()).sort((a,b)=>a.volume-b.volume):[]
 const buyButton=canBuyBook(b)?(S.cart.includes(b.id)?link('cart',tr("В корзине"),'secondary','ShoppingBag'):btn('cartadd',t('В корзину'),'secondary','ShoppingBag',b.id)):''
 const price=b.price&&!b.hidden?`<b id="book-price">${money(b.salePrice??b.price*100)}</b>${b.salePrice!=null?` <del>${money(b.price*100)}</del> <span class="badge">−${Math.round((b.price*100-b.salePrice)/b.price)}%</span>`:''}`:''
 return `<div class="crumb">${link('catalog',t('Каталог'))} ${icon('ChevronRight',16)} ${link('catalog?genre='+encodeURIComponent(b.genre),esc(t(b.genre)))}</div>
 <div class="detail">${cover(b)}<div><div class="meta">${rating(b)} ${reviewJump(b)} ${esc(b.age)}　${esc(b.series)}</div>
 <div class="book-heading"><h1>${esc(b.title)}</h1>
 <div class="row book-tools">${saveBtn(b)}${!b.hidden?btn('sharebook',tr("Поделиться"),'secondary','',id):''}</div></div>
 <div class="row authorstrip">${link('writer/'+b.owner,esc(b.author),'text')}${subscribe(b)}</div>
 ${privilegeBadges(b)}
 <p class="summary">${esc(b.description)}</p>
 ${b.languages?`<p class="book-languages">${t('Язык книги')} · <strong>${b.languages.map(code=>bookLanguages[code]).join(' · ')}</strong></p>`:''}
 <details class="author-note"><summary>${trHtml("Об авторе ·")} ${esc(b.author)}</summary><p>${esc(b.bio||`${tr("Жанры:")} `+[...new Set(listed().filter(item=>item.owner===b.owner).map(item=>t(item.genre)))].join(', '))}</p>${link('writer/'+b.owner,tr("Книги автора"),'text','ArrowRight')}</details>
 ${b.physical?`<h3>${trHtml("Электронное издание")}</h3>`:''}
 <p class="notice">${b.edition==='scan'?t('Скан страниц · Сохранена оригинальная вёрстка'):t('Текстовое издание · Настраиваемый размер шрифта')}${access?'<br>'+access:''}</p>
 ${serialDetails(b.schedule,b.owned)}
 ${price?`<div class="meta book-price-line">${price}</div>`:''}
 <div class="row actions" id="book-purchase">${readLink(b)}${buyButton}</div>
 <p class="muted">${b.owned?tr("Уже в вашей библиотеке"):b.passUntil>Date.now()?`${tr("По абонементу до")} `+new Date(b.passUntil).toLocaleString(formatLocale()):!b.price?tr("Бесплатная книга"):staff()?tr("Для покупки перейдите в аккаунт читателя."):b.owner===S.me?.id?tr("Ваша книга"):tr("Электронная книга")} ${trHtml("· Чтение в браузере ·")} ${b.edition==='scan'?tr("Страниц"):tr("Глав")}: ${b.chapters.length}</p>
 ${S.me&&!staff()&&!b.hidden?btn('desk',tr("Сообщить о проблеме"),'text','MessageSquare','report:'+id):''}
 ${!S.me?btn('desk',tr("Сообщить о нарушении прав"),'text','MessageSquare','guestreport:'+id):''}
 <details class="book-delivery"><summary>${trHtml("Доставка и получение")}</summary><p>${trHtml("Электронная книга доступна на полке. Печать и доставка согласуются отдельно, если для книги открыта заявка.")}</p>${link('info/delivery',tr("Подробнее"),'text')}</details>
 ${postalOffer(b,S.postage,!staff()&&b.owner!==S.me?.id)}
 ${demandCards(b)}
 <h3>${t('Содержание')}</h3>${b.chapters.map((t,i)=>link('read/'+id+'/'+i,'<span>'+String(i+1).padStart(2,'0')+'</span>'+esc(t)+icon(i>=b.previewPages&&!full(b)?'LockKeyhole':'ChevronRight',17),'chapter')).join('')}
 </div></div>${block(tr("Другие книги серии"),series,'catalog?q='+encodeURIComponent(b.series||''))}
 ${await discussion(b)}${buyButton?`<div id="book-buybar" class="book-buybar" hidden><div><strong>${esc(b.title)}</strong><small>${money(b.salePrice??b.price*100)}</small></div>${buyButton}</div>`:''}${block(t('Вам может понравиться'),listed().filter(x=>x.id!=id).sort((x,y)=>Number(y.genre===b.genre)-Number(x.genre===b.genre)).slice(0,6),'catalog')}`
}
let terms
export async function checkout(id,next=0){
 const b=getBook(id)
 terms=await api('quote',{id,price:b.price,title:b.originalTitle??b.title})
 dialog(t('Покупка книги'),`<div class="checkout">${cover(b)}<div><h3>${esc(b.title)}</h3>${esc(b.author)}<p class="muted">${trHtml("Все главы · Онлайн-чтение")}</p></div></div>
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
 $('#discount').textContent=terms.discount?`${tr("Цена")} `+money(terms.list)+` ${tr("· скидка")} `+money(terms.discount):''
}
export async function applyCode(form,code){
 const id=Number(form.dataset.book),b=getBook(id)
 const pay=$('[data-act=pay]')
 pay.disabled=true
 try{
  const next=await api('quote',{id,price:b.price,title:b.originalTitle??b.title,code})
  if($('#promoquote')!==form||!$('#modal').open)return
  terms=next
  $('#modal .error').textContent=''
  showTerms()
 }finally{pay.disabled=false}
}
export function buyAtQuote(id){
 const b=getBook(id),entered=$('#promoquote [name=code]').value.trim().toUpperCase()
 if(entered&&entered!==terms.code)throw Error(tr("Сначала примените промокод"))
 if(entered!==terms.code)throw Error(tr("Проверьте сумму после изменения промокода"))
 return api('purchase',{id,price:b.price,title:b.originalTitle??b.title,...terms})
}

const norm=s=>s.toLowerCase().replaceAll('ё','е')
function closeSearch(){
 const list=$('#suggestions')
 if(list){list.hidden=true;$('#search-count').textContent=''}
}
function suggest(input){
 const q=norm(input.value.trim()),list=$('#suggestions')
 if(!q)return closeSearch()
 const results=listed().filter(b=>norm([b.title,b.originalTitle,...Object.values(b.localized||{}).map(v=>v.title),b.author,b.series,b.genre,t(b.genre)].join(' ')).includes(q))
 list.innerHTML=results.slice(0,4).map(b=>link('book/'+b.id,cover(b)+'<span><b>'+esc(b.title)+'</b><small>'+esc(b.author)+'</small></span>','searchresult')).join('')+
 link('catalog?q='+encodeURIComponent(input.value.trim()),results.length?tr("Все результаты (")+results.length+')':tr("Искать в каталоге"),'searchall','Search')
 list.hidden=false;$('#search-count').textContent=resultText(results.length)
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
 const supportsCartCodes=S.books.some(b=>Object.hasOwn(b,'availableToBuy'))
 let availableCount=0,listTotal=0,discount=0
 const rows=S.cart.map(id=>{
  const b=getBook(id)
  const available=canBuyBook(b)
  if(available){availableCount++;listTotal+=b.price*100;discount+=b.price*100-(b.salePrice??b.price*100)}
  return `<article class="panel stack"><div class="between"><div class="cart-line">${b?link('book/'+id,cover(b))+'<div><h3>'+link('book/'+id,esc(b.title))+'</h3><small>'+esc(b.author)+'</small></div>':'<h3>'+t('Книга недоступна')+'</h3>'}</div>
  ${available?'<strong>'+money(b.salePrice??b.price*100)+'</strong>':''}</div><div class="row">
  ${available?`<label class="row"><input type="checkbox" name="book" value="${id}" checked> ${t('Включить в заказ')}</label>`:`<small>${t('Покупка недоступна')}</small>`}
  ${available?btn('buy',t('Купить отдельно'),'secondary','',id):''}${btn('cartremove',tr("Удалить"),'text','',id)}</div></article>`
 }).join('')
 return `<h1>${t('Корзина')}</h1><form id="cartform" class="stack">${rows}
 ${availableCount?`${supportsCartCodes?`<label class="cart-promo">${trHtml("Промокод")}<input name="code" maxlength="24" autocomplete="off"></label>`:''}
 <output id="cart-totals"><span>${trHtml("Исходная сумма")} <strong>${money(listTotal)}</strong></span><span>${trHtml("Скидка")} <strong>${money(discount)}</strong></span><span>${trHtml("К оплате")} <strong>${money(listTotal-discount)}</strong></span></output>
 <button class="primary">${t('Перейти к оформлению')}</button><small id="cart-help" role="status">${supportsCartCodes?tr("Промокод и итоговую цену проверим перед оплатой."):tr("Этот сервер проверяет промокод только при отдельной покупке книги.")}</small>`:''}
 </form>${link('library/checkouts',t('Мои оформления'),'text')}`
}

const checkoutLabels={pending:tr("Ожидает оплаты"),paid:tr("Оплачен"),cancelled:tr("Отменён"),expired:tr("Истёк срок подтверждения")}
export async function checkoutPage(id){
 const row=await api('checkoutview',{id})
 pageTitle(tr("Оформление №")+row.id)
 const orders=new Map(row.orders.map(o=>[o.book,o]))
 return `<section class="narrow stack"><div class="between"><h1>${trHtml("Оформление №")}${row.id}</h1><b>${checkoutLabels[row.state]}</b></div>
  ${row.items.map(item=>{
   const o=orders.get(item.id)
   return `<article class="panel stack"><div class="between"><h3>${esc(item.title)}</h3><strong>${money(item.amount)}</strong></div>
   ${item.discount?`<small>${trHtml("Скидка")} `+money(item.discount)+'</small>':''}
   ${serialDetails(item.serial,!!o&&o.state!=='refunded')}
   ${o?`<small>${trHtml("Заказ №")}`+o.id+' · '+({paid:tr("Оплачен"),refund:tr("Запрошен возврат"),prepared:tr("Возврат на согласовании"),refunded:tr("Возвращён")})[o.state]+'</small>':''}
   ${o&&o.state!=='refunded'?link('read/'+item.id+'/0',tr("Читать"),'secondary'):''}</article>`
  }).join('')}
  <div class="between"><b>${row.state==='paid'?tr("Исходная сумма"):tr("Итого")}</b><strong>${money(row.total)}</strong></div>
  ${row.state==='pending'?`<p>${trHtml("Тестовая оплата · подтверждение до")} ${new Date(row.expires).toLocaleTimeString(formatLocale())}</p>
   <form id="cartpay" data-id="${row.id}" data-total="${row.total}" class="stack">
    <label class="row"><input type="checkbox" name="accept" required> ${trHtml("Подтверждаю состав заказа и сумму")}</label>
    <div class="row"><button class="primary">${trHtml("Оплатить в тестовом режиме")}</button>${btn('cartcancel',tr("Отменить"),'secondary','',row.id)}</div></form>`:
   row.state==='paid'?`<p>${trHtml("Оплачено в тестовом режиме · после возвратов")} `+money(row.net)+'</p>'+link('library/orders',tr("Заказы и возвраты"),'secondary'):''}
  ${link('cart',tr("Вернуться в корзину"),'text')}
 </section>`
}

export async function checkoutHistory(){
 const rows=await api('checkoutlist')
 if(!rows.length)return empty(tr("Оформлений пока нет"),tr("Здесь появятся общие покупки из корзины."))
 return rows.map(r=>`<article class="panel between"><div><h3>${trHtml("Оформление №")}${r.id}</h3><small>${checkoutLabels[r.state]} ${trHtml("· книг")} ${r.items.length} · ${new Date(r.created).toLocaleDateString(formatLocale())}</small></div>
 <strong>${money(r.total)}</strong>${link('checkout/'+r.id,tr("Открыть"),'secondary')}</article>`).join('')
}
