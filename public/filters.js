import {t as tr,t,locale} from './locale.js'
import {S,esc,icon,link,dialog,staff} from './ui.js'
import {byGenre,flags} from './merchandising.js'

const norm=s=>s.trim().toLowerCase().replaceAll('ё','е')
const books=()=>S.books.filter(b=>!b.hidden)
const sections=[
 ['genre',tr("Жанры"),'LibraryBig'],['author',tr("Авторы"),'Feather'],['cost',tr("Цена"),'Wallet'],
 ['format',tr("Статус"),'BookOpen'],['flag',tr("Метки"),'Star'],['sort',tr("Сортировка"),'List']
]
const multiple=key=>key==='genre'||key==='author'
const keys=sections.slice(0,-1).map(([key])=>key)
const values=(p,key)=>[...new Set(p.getAll(key).filter(Boolean))]
const count=p=>keys.reduce((n,k)=>n+values(p,k).length,0)
const route=p=>'catalog'+(p.size?'?'+p:'')
const modified=(p,change)=>{const copy=new URLSearchParams(p);change(copy);return route(copy)}
const clear=(p,keepGenre=false)=>keys.forEach(k=>{if(!keepGenre||k!=='genre')p.delete(k)})
export function bookCount(n,action=false){
 if(locale()==='en-GB')return n+(n===1?' book':' books')
 if(locale().startsWith('uz'))return n+' ta kitob'
 return n+' '+(n%100>=11&&n%100<=14?tr("книг"):n%10===1?(action?tr("книгу"):tr("книга")):n%10>=2&&n%10<=4?tr("книги"):tr("книг"))
}
function choices(){
 const all=books()
 return {
  genre:[['',tr("Все жанры")],...byGenre(all)],
  author:[['',tr("Все авторы")],...[...new Map(all.map(b=>[String(b.owner),b.author]))].sort((a,b)=>a[1].localeCompare(b[1],locale()))],
  cost:[['',tr("Любая цена")],['free',tr("Бесплатно")],['paid',tr("Платные")]],
  format:[['',tr("Любой статус")],['writing',tr("В процессе")],['complete',tr("Готовая книга")],['late',tr("Срок нарушен")],['stopped',tr("Публикация остановлена")]],
  flag:[['',tr("Все предложения")],...Object.entries(flags).map(([k,[label]])=>[k,label])],
  sort:[['',tr("По умолчанию")],['new',tr("Сначала новые")],['price',tr("Сначала дешевле")],['rating',tr("По рейтингу")]]
 }
}
const label=(key,[id,text])=>key==='genre'&&id?t(id):key==='author'&&id?text:t(text)
export function resultText(n){
 return (locale()==='ru-RU'&&n%10===1&&n%100!==11?tr("Найдена"):t('Найдено'))+' '+bookCount(n)
}
export function filtered(p){
 const q=norm(p.get('q')||''),genres=values(p,'genre'),authors=values(p,'author')
 const cost=p.get('cost'),format=p.get('format'),flag=p.get('flag'),sort=p.get('sort')
 const result=books().filter(b=>
  (!genres.length||genres.includes(b.genre))&&(!authors.length||authors.includes(String(b.owner)))&&
  (!Object.hasOwn(flags,flag)||flags[flag][1](b))&&(!format||(b.schedule?.state||'complete')===format)&&
  (!cost||(cost==='free'?!b.price:b.price))&&norm([b.title,b.originalTitle,...Object.values(b.localized||{}).map(v=>v.title),b.author,b.series,b.genre,t(b.genre)].join(' ')).includes(q))
 if(!sort&&!q)result.sort((a,b)=>Number(!!b.boost)-Number(!!a.boost))
 if(sort==='new')result.sort((a,b)=>b.id-a.id)
 if(sort==='price')result.sort((a,b)=>(a.salePrice??a.price*100)-(b.salePrice??b.price*100))
 if(sort==='rating')result.sort((a,b)=>(b.rating||0)-(a.rating||0))
 return result
}
export function toolbar(p,view){
 const options=choices(),n=count(p)
 const chips=keys.flatMap(k=>values(p,k).map(v=>{
  const item=options[k].find(([id])=>id===v)
  const title=esc(item?label(k,item):v)
  return `<a class="refinement" href="#${modified(p,x=>x.delete(k,v))}" aria-label="${t('Убрать')} · ${title}"><span>${title}</span>${icon('X',16)}</a>`
 })).join('')
 const sort=options.sort.find(([id])=>id===p.get('sort'))?.[1]
 const sortLabel=t(sort&&p.get('sort')?sort:tr("Сортировка"))
 const compact=t(new Map([['new',tr("Новые")],['price',tr("Дешевле")],['rating',tr("Рейтинг")]]).get(p.get('sort'))||tr("Порядок"))
 return `<div class="catalog-tools">
 <button type="button" data-filters="genre" aria-haspopup="dialog">${icon('SlidersHorizontal',18)}${t('Фильтры')}${n?'<b>'+n+'</b>':''}</button>
 <button type="button" data-filters="sort" aria-haspopup="dialog" title="${sortLabel}">${icon('Sort',18)}<span>${sortLabel}</span><span class="short-sort">${esc(compact)}</span></button>
 <div class="view-switch">${[['grid',tr("Сетка"),'LayoutGrid'],['list',tr("Список"),'List']].map(([id,name,glyph])=>
 `<a href="#${modified(p,x=>id==='list'?x.set('view',id):x.delete('view'))}" aria-label="${t(name)}" title="${t(name)}" ${view===id?'aria-current="true"':''}>${icon(glyph,19)}</a>`).join('')}</div></div>
 ${chips?`<nav class="refinements" aria-label="${t('Применённые фильтры')}">${chips}${link(modified(p,x=>clear(x)),t('Сбросить всё'),'text')}</nav>`:''}`
}
export function noResults(p){
 const refine=count(p)>values(p,'genre').length
 const reset=refine?modified(p,x=>clear(x,true)):p.get('q')?modified(p,x=>x.delete('q')):modified(p,x=>clear(x))
 return `<section class="empty catalog-empty">${icon('Search',30)}<h2>${t('Ничего не нашлось')}</h2><p>${t('Попробуйте другой запрос или уберите фильтры.')}</p>
 ${link(reset,t(refine?tr("Сбросить уточнения"):p.get('q')?tr("Очистить поиск"):tr("Все книги")),'secondary')}</section>`
}
let focusAfterApply
export function focusOnResults(link){
 if(link.matches('.refinements a,.catalog-empty a,.view-switch a'))focusAfterApply=link.matches('.view-switch a')?'.view-switch [aria-current]':'.catalog-tools [data-filters=genre]'
}
export function restoreFilterFocus(){
 if(!focusAfterApply)return
 document.querySelector(focusAfterApply)?.focus({preventScroll:true})
 focusAfterApply=null
}
export function openFilters(trigger,change){
 const menu=trigger.dataset.act==='catalogmenu'
 const applied=new URLSearchParams(location.hash.startsWith('#catalog')?location.hash.split('?')[1]:'')
 const draft=new URLSearchParams(applied),options=choices()
 let key=trigger.dataset.filters||'genre'
 const searches={}
 trigger.focus({preventScroll:true})
 dialog(t(menu?tr("Каталог"):tr("Фильтры")),`
 <div class="filter-body">
 ${menu?`<nav class="sheet-links">${link('catalog',t('Все книги'))}${link('collections',t('Подборки'))}
 ${staff()?'':link('library',t('Моя полка'))+link('library/saved',t('Избранное'))+(S.portal&&S.portal!=='author'?'':link('studio',t(S.me?.role==='author'?tr("Мои книги"):tr("Авторам"))))}</nav>`:''}
 <div class="filter-columns">
 <div class="filter-tabs" role="tablist" aria-label="${t('Фильтры')}">${sections.map(([k,name,glyph])=>
 `<button type="button" role="tab" id="tab-${k}" data-section="${k}" aria-controls="filter-panel">${icon(glyph,18)}${t(name)}<b></b></button>`).join('')}</div>
 <div id="filter-panel" role="tabpanel"></div></div>
 <div class="filter-footer"><button type="button" class="text" data-reset>${t('Сбросить всё')}</button>
 <button type="button" class="primary" data-apply aria-live="polite"></button></div></div>`,false,'filter-sheet')
 const body=document.querySelector('.filter-body'),panel=body.querySelector('#filter-panel')
 const tabs=[...body.querySelectorAll('[role=tab]')]
 body.closest('dialog').querySelector('.between').insertAdjacentHTML('beforeend','<span class="shop-access-label" id="filter-state" role="status"></span>')
 function update(){
  for(const tab of tabs){
   const k=tab.dataset.section,active=k===key,n=values(draft,k).length
   tab.setAttribute('aria-selected',active)
   tab.tabIndex=active?0:-1
   tab.querySelector('b').textContent=k!=='sort'&&n?n:''
  }
  for(const button of panel.querySelectorAll('[data-choice]')){
   const v=button.dataset.choice,list=values(draft,key)
   button.setAttribute('aria-pressed',v?list.includes(v):!list.length)
  }
  const total=filtered(draft).length
  const verb=locale().startsWith('uz')?'':t('Показать')+' '
  body.querySelector('[data-apply]').textContent=verb+bookCount(total,true)+(verb?'':'ni ko‘rsatish')
  body.querySelector('[data-reset]').disabled=!count(draft)&&!draft.get('sort')
  const changed=[...keys,'sort'].some(k=>JSON.stringify(values(draft,k).sort())!==JSON.stringify(values(applied,k).sort()))
  const title=body.closest('dialog').querySelector('h2')
  title.dataset.changed=changed?t('Не применено'):''
  document.querySelector('#filter-state').textContent=title.dataset.changed
 }
 function search(){
  const text=norm(searches[key]||'')
  let found=false
  for(const row of panel.querySelectorAll('[data-choice]')){
   row.hidden=!!text&&(!row.dataset.choice||!norm(row.querySelector('span').textContent).includes(text))
   if(!row.hidden)found=true
  }
  panel.querySelector('.filter-missing').hidden=found
 }
 function display(){
  panel.setAttribute('aria-labelledby','tab-'+key)
  const hint=t(key==='genre'?tr("Поиск по жанрам"):tr("Поиск по авторам"))
  panel.innerHTML=(multiple(key)?`<label class="filter-search">${icon('Search',18)}<input type="search" placeholder="${hint}" aria-label="${hint}" value="${esc(searches[key])}"></label>`:'')+
   (key==='genre'?'<div class="totals-label">'+t('Всего книг в жанре')+'</div>':'')+
   `<div class="filter-options">${options[key].map(row=>{
    const v=row[0]
    return `<button type="button" data-choice="${esc(v)}"><i class="${multiple(key)&&v?'check':'radio'}">${icon('Check',15)}</i><span>${esc(label(key,row))}</span>${key==='genre'&&v?'<strong>'+row[1]+'</strong>':''}</button>`
   }).join('')}<p class="filter-missing" hidden>${t('Ничего не нашлось')}</p></div>`
  update()
  search()
 }
 body.addEventListener('input',e=>{searches[key]=e.target.value;search()})
 body.addEventListener('keydown',e=>{
  const i=tabs.indexOf(e.target)
  if(i<0)return
  const index={ArrowLeft:i-1,ArrowRight:i+1,ArrowDown:i+1,ArrowUp:i-1,Home:0,End:tabs.length-1}[e.key]
  if(index===undefined)return
  e.preventDefault()
  const next=tabs[(index+tabs.length)%tabs.length]
  next.click()
  next.focus()
 })
 body.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(!button)return
  const {section,choice}=button.dataset
  if(section){key=section;display();return}
  if(button.hasAttribute('data-reset')){
   clear(draft);draft.delete('sort')
   for(const k of Object.keys(searches))delete searches[k]
   display()
   tabs.find(tab=>tab.dataset.section===key).focus()
   return
  }
  if(button.hasAttribute('data-apply')){
   focusAfterApply=trigger.dataset.filters==='sort'?'[data-filters=sort]':'.catalog-tools [data-filters=genre]'
   change(route(draft))
   return
  }
  if(choice===undefined)return
  if(!choice)draft.delete(key)
  else if(!multiple(key))draft.set(key,choice)
  else if(draft.has(key,choice))draft.delete(key,choice)
  else draft.append(key,choice)
  update()
 })
 display()
}
