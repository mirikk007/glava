import {t as tr,htmlText as trHtml,t} from './locale.js'
import {S,staff,btn,canBuyBook,cards,cover,dialog,empty,esc,getBook,icon,link,money,pageTitle} from './ui.js'

const catalogue=()=>S.books.filter(b=>!b.hidden)
export const catalogueLink=(key,value)=>'catalog?'+new URLSearchParams({[key]:value})
export const byGenre=books=>[...new Set(books.map(b=>b.genre))].map(genre=>[genre,books.filter(b=>b.genre===genre).length]).sort((a,b)=>b[1]-a[1])
export const flags={
 hit:[tr("Хиты"),b=>b.hit||b.paidHit],
 sale:[tr("Со скидкой"),b=>b.salePrice!=null],
 new:[tr("Новинки"),b=>freshBooks().includes(b)],
 recommended:[tr("Рекомендуем"),b=>S.displays.some(d=>d.books.includes(b.id))]
}
const freshBooks=()=>catalogue().slice().sort((a,b)=>b.id-a.id).slice(0,6)
const prices=b=>money(b.salePrice??b.price*100)
export const collectionList=()=>S.displays.filter(d=>d.kind==='shelf').map(d=>({...d,items:d.books.map(getBook).filter(b=>b&&!b.hidden)})).filter(d=>d.items.length)
const collectionPath=d=>'collections/'+d.id

export function collections(id){
 const d=collectionList().find(row=>row.id===Number(id))
 if(id&&!d)return empty(tr("Подборка недоступна"),'','catalog')
 if(d){
  pageTitle(d.label)
  return `<div class="collection-intro">${cover(d.items[0])}<div>${link('collections',tr("Все подборки"),'text')}<h1>${esc(d.label)}</h1><p>${trHtml("Подборка редакции «Глава» · Книг:")} ${d.items.length}</p>${d.description?'<p>'+esc(d.description)+'</p>':''}</div></div>${cards(d.items)}`
 }
 pageTitle(tr("Подборки"))
 return `<h1>${trHtml("Подборки")}</h1>`+collectionTiles()
}

function collectionTiles(){
 const rows=collectionList()
 return rows.length?'<div class="collection-grid">'+rows.map(d=>link(collectionPath(d),cover(d.items[0])+'<div><b>'+esc(d.label)+`</b><small>${trHtml("Книг:")} `+d.items.length+'</small></div>','collection-tile')).join('')+'</div>':empty(tr("Подборок пока нет"),'','catalog')
}

export function categoryLinks(){
 return byGenre(catalogue()).map(([genre,count])=>link(catalogueLink('genre',genre),esc(t(genre))+' <small>'+count+'</small>')).join('')
}

function offerItems(key,shown){
 const rows=key==='new'?freshBooks():catalogue()
 return rows.filter(b=>flags[key][1](b)&&(key!=='hit'||!shown.has(b.id))).slice(0,6)
}
let selectedOffer='hit'
export function homeOffers(shown){
 const offers=['hit','sale','new'].filter(k=>offerItems(k,shown).length)
 if(!offers.length)return ''
 if(!offers.includes(selectedOffer))selectedOffer=offers[0]
 return `<section class="shelf storefront-offers"><div class="between"><h2>${offers.length===1?t(flags[offers[0]][0]):tr("Лучшие предложения")}</h2>${link('catalog',tr("В каталог"),'more')}</div>
 ${offers.length>1?`<div class="tabs" aria-label="${trHtml("Предложения")}">`+offers.map(key=>btn('offer',esc(t(flags[key][0])),'','',key)).join('')+'</div>':''}<div id="home-offer-books" data-shown="${[...shown].join(',')}"></div></section>`
}
export function showOffers(key=selectedOffer){
 const area=document.querySelector('#home-offer-books')
 if(!area||!Object.hasOwn(flags,key))return
 selectedOffer=key
 for(const button of area.parentNode.querySelectorAll('[data-act=offer]')){
  const selected=button.dataset.val===key
  button.classList.toggle('selected',selected)
  button.setAttribute('aria-pressed',selected)
 }
 const items=offerItems(key,new Set(area.dataset.shown.split(',').map(Number)))
 area.innerHTML=cards(items,true)
}

export function homeExtras(){
 return `<details class="shelf"><summary>${trHtml("Жанры и число книг")}</summary><div class="genre-links">${categoryLinks()}</div></details>
 <div class="shop-notes muted"><span>${trHtml("Фрагмент перед покупкой")}</span><span>${trHtml("Купленные книги на полке")}</span><span>${trHtml("Новые главы от авторов")}</span>
 ${link('info/delivery',tr("Как заказать печатный экземпляр"),'text')}</div>`
}

const info={
 delivery:[tr("Доставка"),tr("Электронные книги открываются на полке после оплаты. Для книг с предложением печати можно оставить заявку на один экземпляр. Сотрудник согласует способ, срок и цену доставки отдельно.")],
 payment:[tr("Оплата"),tr("В этой версии доступны тестовые платежи. Деньги не списываются. Стоимость печати и доставки подтверждается перед тестовой оплатой печатного заказа.")],
 discounts:[tr("Скидки"),tr("Действующие скидки видны в карточках. Код применяется к выбранной электронной книге перед подтверждением оплаты.")],
 contacts:[tr("Контакты"),tr("По заказам и доступу к книгам можно написать в поддержку из личного кабинета.")]
}
export const infoLinks=()=>Object.entries(info).map(([key,[title]])=>link('info/'+key,title)).join('')
export function shopInfo(key){
 const entry=info[key]
 if(!entry)return empty(tr("Страница недоступна"),'','catalog')
 const [title,body]=entry
 pageTitle(title)
 const shop=S.shop||{}
 const contacts=key==='contacts'?`${shop.hours?`<p>${trHtml("Часы работы ·")} `+esc(shop.hours)+'</p>':''}${shop.phone?'<p><a href="tel:'+esc(shop.phone.replace(/[^+\d]/g,''))+'">'+esc(shop.phone)+'</a></p>':''}
 ${shop.email?'<p><a href="mailto:'+esc(shop.email)+'">'+esc(shop.email)+'</a></p>':''}
 ${shop.social?'<p><a href="'+esc(shop.social)+`">${trHtml("Сообщество магазина")}</a></p>`:''}`:''
 const action=key==='contacts'?link('account/help',tr("Написать в поддержку"),'primary'):key==='discounts'?link(catalogueLink('flag','sale'),tr("Книги со скидкой"),'primary'):link('catalog',tr("В каталог"),'secondary')
 return `<section class="panel narrow stack"><h1>${title}</h1><p>${body}</p>${contacts}<div>${action}</div></section>`
}

export function topContacts(){
 const {phone,hours}=S.shop||{}
 return `${hours?'<span>'+esc(hours)+'</span>':''}${phone?'<a href="tel:'+esc(phone.replace(/[^+\d]/g,''))+'">'+esc(phone)+'</a>':''}`
}

export function cartDrawer(){
 const rows=S.cart.map(getBook).filter(Boolean)
 const subtotal=rows.reduce((sum,b)=>sum+(canBuyBook(b)?b.salePrice??b.price*100:0),0)
 const recommendations=catalogue().filter(b=>canBuyBook(b)&&!S.cart.includes(b.id)).slice(0,3)
 const content=S.cart.length?`
 ${S.cart.map(id=>{
  const b=getBook(id)
  return '<div class="between drawer-line"><div>'+(b?link('book/'+id,esc(b.title)):tr("Книга недоступна"))+'<small>'+(canBuyBook(b)?prices(b):tr("Покупка недоступна"))+'</small></div>'+btn('drawerremove',tr("Удалить"),'text','',id)+'</div>'
 }).join('')}
 <div class="between"><strong>${trHtml("За доступные книги")}</strong><strong>${money(subtotal)}</strong></div>
 ${link('cart',tr("Открыть корзину"),'primary')}
 ${recommendations.length?`<h3>${trHtml("Добавить к заказу")}</h3>`+recommendations.map(b=>'<div class="between drawer-line">'+link('book/'+b.id,esc(b.title))+btn('draweradd',prices(b),'secondary','ShoppingBag',b.id)+'</div>').join(''):''}`:
 empty(t('Корзина пуста'),t('Добавьте книгу из каталога.'),'catalog')
 const alreadyOpen=document.querySelector('#modal.cart-drawer[open]')
 dialog(t('Корзина'),'<div class="stack">'+content+'</div>',false,'cart-drawer')
 if(alreadyOpen)alreadyOpen.querySelector('[data-act=close]').focus({preventScroll:true})
}
