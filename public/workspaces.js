import {t,htmlText as tx,languageMenu,locale,brandName} from './locale.js'
import {$,S,legacyPortal,api,btn,dialog,esc,icon,link,money,pageTitle,table,toast,full,shelf,cover,cards,progressText} from './ui.js'
import {delegable,descriptions,roles} from './policy.js'
import {sum,postalStateLabel} from './postal.js'

const number=value=>new Intl.NumberFormat(locale()).format(value)
const coverScenes=[
 ['/reader-woman.webp','/7.webp'],['/reader-man.webp','/3.webp'],['/hero.webp','/1.webp']
]
const metric=(name,value,glyph)=>`<div class="workspace-metric">${icon(glyph,20)}<strong>${number(value)}</strong><span>${t(name)}</span></div>`
const libraryStats=()=>[
 ['Книги в каталоге',S.books.filter(b=>!b.hidden).length,'BookOpen'],
 ['Покупки',S.dashboard?.sales??0,'ShoppingBag'],
 ['Оценки читателей',S.dashboard?.reviews??0,'Star']
]
export function authorLink(){
 const url=S.authorPortal||'http://127.0.0.1:4212'
 return `<a class="secondary author-cta" href="${esc(url)}">${icon('Feather',18)}${tx('Стать автором')}</a>`
}
export function readerEntry(){
 const register=new URLSearchParams(location.search).get('mode')!=='login'
 pageTitle(t('Кабинет читателя'))
 return `<main class="reader-entry">
 <div class="reader-entry-top"><a href="#catalog" class="brand"><img src="/logo.svg" alt="">${brandName()}</a>${languageMenu()}</div>
 <section class="reader-entry-copy">
  <p class="eyebrow">${tx('Кабинет читателя')}</p><h1>${tx('Ваша книжная полка')}</h1>
  <p>${tx('Соберите свою полку, читайте в браузере и следите за печатными заказами.')}</p>
  <div class="reader-entry-stats">${libraryStats().map(args=>metric(...args)).join('')}</div>
 </section>
 <aside class="reader-entry-side">
  <div class="reader-gallery" aria-hidden="true">${coverScenes.map(([photo,cover])=>`<div class="reader-scene"><img src="${photo}" alt=""><img src="${cover}" alt=""></div>`).join('')}</div>
  <div class="reader-entry-card"><div id="reader-auth-panel">${readerForm(register?'register':'login',1)}</div></div>
 </aside>
 </main>`
}
export function readerForm(mode,step=1,values={}){
 const login=mode==='login'
 return `<div class="reader-auth-tabs" aria-label="${tx('Вход и регистрация')}">
  ${['register','login'].map(m=>`<button type="button" data-reader-mode="${m}" aria-pressed="${m===mode}">${tx(m==='register'?'Зарегистрироваться':'Войти')}</button>`).join('')}
 </div>${!login?`<p class="eyebrow">${tx('Шаг')} ${step} / 2</p>`:''}
 <h2 tabindex="-1">${tx(login?'Войти в «Главу»':step===1?'Создать профиль читателя':'Защитить аккаунт')}</h2>
 <form id="reader-entry-form" class="stack" data-mode="${mode}" data-step="${step}">
  ${!login&&step===1?`<label>${tx('Имя')}<input autocomplete="name" name="name" maxlength="100" required value="${esc(values.name)}"></label>`:''}
  ${login||step===1?`<label>${tx('Электронная почта')}<input type="email" autocomplete="email" name="email" required value="${esc(values.email)}"></label>`:''}
  ${login||step===2?`<label>${tx('Пароль')}<input type="password" autocomplete="${login?'current-password':'new-password'}" name="password" minlength="8" maxlength="160" required></label>
  ${login?'':`<label>${tx('Повторите пароль')}<input type="password" autocomplete="new-password" name="confirmation" minlength="8" maxlength="160" required></label>`}`:''}
  <div role="alert" id="reader-auth-error" class="error"></div>
  <button class="primary">${tx(login?'Войти':step===1?'Продолжить':'Создать аккаунт')}</button>
  ${!login&&step===2?`<button type="button" data-reader-back class="text">${tx('Назад')}</button>`:''}
 </form>
 ${S.demos?btn('demo',t('Демо-вход'),'text','',1):''}`
}
let signup={}
export function entryClick(event){
 const button=event.target.closest('[data-reader-mode],[data-reader-back]')
 if(!button)return
 $('#reader-auth-panel').innerHTML=readerForm(button.dataset.readerMode||'register',1,signup)
 $('#reader-auth-panel h2').focus()
}
export async function entrySubmit(form,data){
 if(form.dataset.mode==='register'&&form.dataset.step==='1'){
  signup={name:data.name,email:data.email}
  $('#reader-auth-panel').innerHTML=readerForm('register',2,signup)
  $('#reader-auth-panel h2').focus()
  return null
 }
 try{
  const result=await api(form.dataset.mode,{...signup,...data,remember:true})
  signup={}
  return result
 }catch(error){
  $('#reader-auth-error').textContent=error.message
  return null
 }
}

export async function readerDashboard(){
 pageTitle(t('Обзор читателя'))
 const bought=S.books.filter(b=>b.owned)
 const ratings=(S.myReviews||[]).filter(r=>r.score)
 const progress=S.shelf.filter(r=>r.chapter>=0).length
 const recent=S.shelf.find(r=>r.chapter>=0&&S.books.some(b=>b.id===r.book&&!b.hidden))
 const book=recent&&S.books.find(b=>b.id===recent.book)
 const avg=ratings.length?new Intl.NumberFormat(locale(),{maximumFractionDigits:1}).format(ratings.reduce((a,r)=>a+r.score,0)/ratings.length):'—'
 const postal=(await api('postallist')).slice(0,3)
 const popular=S.books.filter(b=>!b.hidden&&b.votes>0).sort((a,b)=>b.rating-a.rating||b.votes-a.votes).slice(0,4)
 const discovery=S.books.filter(b=>!b.hidden&&!b.owned&&!shelf(b.id)?.saved&&!(shelf(b.id)?.chapter>=0))
 const art=[...new Set([book,...bought,...discovery].filter(b=>b?.cover&&!b.hidden))].slice(0,3)
 const reading=book?'read/'+book.id+'/'+(full(book)?recent.chapter:0):'catalog'
 const recommendations=popular.length?popular:discovery.slice(0,6)
 return `<div class="reader-home">
 <section class="workspace-hero reader-hero"><div><p class="eyebrow">${tx('Кабинет читателя')}</p><h1>${esc(S.me.name)}</h1>
 <div class="row">${link('library',t('Моя полка'),'primary','BookMarked')}${authorLink()}</div></div>
 <div class="book-fan" aria-hidden="true">${art.map(b=>cover(b)).join('')}</div></section>
 <div class="workspace-metrics">${metric('Купленные книги',bought.length,'BookOpen')}${metric('Начато книг',progress,'BookMarked')}${metric('Ваши оценки',ratings.length,'Star')}
 <div class="workspace-metric">${icon('Star',20)}<strong>${avg}</strong><span>${tx('Средняя оценка книг')}</span></div></div>
 <div class="workspace-panels"><section class="panel reading-next">
 <h2>${book?tx('Продолжить чтение'):tx('Выбрать книгу')}</h2>
 ${book?`<div class="reading-item">${link(reading,cover(book))}<div><h3>${esc(book.title)}</h3><p>${esc(book.author)}</p>
 <strong>${progressText(book,recent)}</strong></div></div>`:'<p>'+tx('Начните читать или отложите понравившуюся книгу.')+'</p>'}
 ${link(reading,book?t(full(book)?'Читать книгу':'Читать фрагмент'):t('Каталог'),'primary',book?'BookOpen':'LibraryBig')}</section>
 <section class="panel order-summary"><h2>${tx('Почтовые заказы')}</h2>
 ${postal.length?postal.map(o=>`<div><strong>${esc(o.title)}</strong><p>${postalStateLabel(o.state)}</p></div>`).join(''):`<div class="orders-quiet">${icon('ShoppingBag',26)}<p>${tx('Почтовых заказов пока нет')}</p></div>`}
 <div class="row">${link('account/postal',t('Открыть заказы'),'secondary')}${link('library/orders',t('История покупок'),'text')}${link('account/passes',t('Абонементы'),'text')}</div></section></div>
 ${recommendations.length?`<section class="shelf workspace-ranking"><div class="between"><h2>${popular.length?tx('Книги с высокими оценками'):tx('Ещё в каталоге')}</h2>${link('catalog',t('Все книги'),'more','ChevronRight')}</div>${cards(recommendations,true)}</section>`:''}</div>`
}

export async function directoryPage(){
 const rows=await api('directory')
 return `${S.me.superadmin?btn('worktask',t('Создать аккаунт'),'primary','Plus','create'):''}${table(
 [t('Имя'),t('Роль'),t('Книги'),t('Действия')],
 rows.map(u=>[esc(u.name),t(roles[u.role]),u.books,btn('worktask',t('Открыть'),'text','','person:'+u.id)]))}`
}
export async function orderRegistry(){
 const {digital,physical}=await api('stafforders')
 return `<h2>${tx('Электронные заказы')}</h2>${table([t('Заказ'),t('Книга'),t('Покупатель'),t('Сумма'),t('Статус')],
 digital.map(o=>['№'+o.id,esc(o.title),esc(o.buyer),money(o.amount),t(({paid:'Оплачен',refund:'Запрошен возврат',refunded:'Возвращён'})[o.state]||o.state)]))}
 
 <h2>${tx('Почтовые заказы')}</h2>${table([t('Заказ'),t('Книга'),t('Покупатель'),t('Автор'),t('Итого'),t('Статус')],
 physical.map(o=>['№'+o.id,esc(o.title),esc(o.buyer),esc(o.author),sum(o.price+o.postage),postalStateLabel(o.state)]))}`
}
const allowed=right=>S.me.permissions.includes(right)
const form=(action,id,fields,label)=>`<form id="workspace-task" class="stack" data-action="${action}" data-id="${Number(id)}">${fields}<button class="primary">${tx(label)}</button></form>`
export async function workTask(value){
 const [kind,key]=value.split(':'),id=Number(key)||0
 if(kind==='create'){
  dialog(t('Создать аккаунт'),form('createperson',0,`
   <label>${tx('Роль')}<select name="role"><option value="reader">${tx('Читатель')}</option><option value="author">${tx('Автор')}</option></select></label>
   <label>${tx('Имя')}<input name="name" maxlength="100" required></label>
   <label>${tx('Электронная почта')}<input name="email" type="email" required></label>
   <label>${tx('Пароль от 12 символов')}<input name="password" type="password" minlength="12" maxlength="160" required autocomplete="new-password"></label>
   <label>${tx('Описание автора от 150 символов')}<textarea name="bio" maxlength="800"></textarea></label>`,'Создать аккаунт'))
 }else if(kind==='rights'){
  if(!document.documentElement.hasAttribute('data-admin')){
   return dialog(t('Права сотрудника'),legacyPortal('super','admin/grants'))
  }
  const {permissions}=await api('grantpermissions',{id})
  const sections=[
   ['Доступ и безопасность',['directory','audit']],
   ['Книги и витрина',['manuscript','display','genres','banner','review']],
   ['Заказы и финансы',['orders','analytics','payment','reconcile','print','pass']],
   ['Поддержка',['ticket','order']]
  ]
  const fields=sections.map(([label,areas])=>`<fieldset class="rights-group"><legend>${tx(label)}</legend>
   ${delegable.filter(right=>areas.includes(right.split('.')[0])).map(right=>`<label><input type="checkbox" name="permission" value="${right}" ${permissions.includes(right)?'checked':''}>${tx(descriptions[right])}</label>`).join('')}</fieldset>`).join('')
  dialog(t('Права сотрудника'),form('grantpermissions',id,fields,'Сохранить права'),true)
 }else if(kind==='person'){
  const {user,books}=await api('persondetail',{id})
  dialog(esc(user.name),`<p>${tx(roles[user.role])} · ${esc(user.email||'—')}</p><p>${esc(user.bio)}</p>
   ${books.length?`<h3>${tx('Книги автора')}</h3>${books.map(b=>`<div class="between"><span>${esc(b.title)}</span>${allowed('manuscript.read')?btn('worktask',t('Открыть'),'text','','book:'+b.id):''}</div>`).join('')}`:''}`,true)
 }else if(kind==='book'){
  const book=await api('staffbook',{id})
  const edit=allowed('manuscript.edit')&&book.state!=='pending'
  const chapterFields=book.chapters.map(c=>`<fieldset class="stack"><label>${tx('Заголовок главы')}<input name="chapter" value="${esc(c.title)}" maxlength="160" required></label>
   ${c.scan?`<img class="scanpage" src="${esc(c.scan)}" alt="${tx('Страница рукописи')}">`:`<textarea name="chaptertext" aria-label="${tx('Текст главы')}" rows="7" maxlength="300000">${esc(c.text)}</textarea>`}</fieldset>`).join('')
  const fields=`<input type="hidden" name="version" value="${book.version}"><label>${tx('Название')}<input name="title" required maxlength="150" value="${esc(book.title)}"></label>
   <label>${tx('Аннотация')}<textarea name="description" maxlength="3000" required>${esc(book.description)}</textarea></label>${chapterFields}`
  dialog(esc(book.title),edit?form('staffbooksave',id,fields+`<label>${tx('Причина изменений')}<input required name="reason" minlength="3" maxlength="400"></label><p>${tx('Изменения сохраняются в черновике. Опубликованная версия останется доступна до новой модерации.')}</p>`,'Сохранить черновик'):`<fieldset disabled class="stack">${fields}</fieldset>`,true)
 }
}
export async function submitWorkTask(form,data){
 const action=form.dataset.action,id=Number(form.dataset.id),fields=new FormData(form)
 const payload={...data,id}
 if(action==='grantpermissions')payload.permissions=fields.getAll('permission')
 if(action==='staffbooksave'){
  payload.version=Number(data.version)
  const text=fields.getAll('chaptertext')
  payload.chapters=fields.getAll('chapter').map((title,i)=>({title,text:text[i]||''}))
 }
 await api(action,payload)
 toast(t('Изменения сохранены'))
}
export async function authorArtwork(form){
 const input=new FormData(form)
 const payload={}
 for(const [name,width,height] of [['logo',320,320],['banner',1440,510]]){
  const file=input.get(name)
  if(input.get('remove_'+name)==='on'){payload[name]='';continue}
  if(!file?.size)continue
  if(file.size>10_000_000||!['image/jpeg','image/png','image/webp'].includes(file.type))throw new Error(t('Выберите JPG, PNG или WebP до 10 МБ'))
  const image=await createImageBitmap(file)
  try{
   const canvas=document.createElement('canvas')
   canvas.width=width;canvas.height=height
   const scale=Math.max(width/image.width,height/image.height)
   canvas.getContext('2d').drawImage(image,(width-image.width*scale)/2,(height-image.height*scale)/2,image.width*scale,image.height*scale)
   payload[name]=canvas.toDataURL('image/jpeg',.82)
  }finally{image.close()}
 }
 await api('authorbrand',payload)
 toast(t('Изменения сохранены'))
}
