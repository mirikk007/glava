import {t as tr,htmlText as trHtml,t,locale,systemMessage} from './locale.js'
import {money,configureCurrency} from './currency.js'
export {money}
export const $=s=>document.querySelector(s)
export const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const icon=(n,size=20,fill=false)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><use href="/icons.svg#${n}"/></svg>`
export const btn=(action,label,cls='secondary',name='',value='',title='')=>`<button type="button" data-act="${action}" data-val="${esc(value)}" class="${cls}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${name?icon(name):''}${label}</button>`
export const link=(href,label,cls='',name='')=>`<a class="${cls}" href="#${href}">${name?icon(name):''}${label}</a>`
export function portalLink(role,path,label){
 const ports={reader:4261,author:4262,staff:4263,super:4264}
 const base=S[role+'Portal']||'http://127.0.0.1:'+ports[role]
 return `<a class="secondary" href="${esc(base)}/#${path}">${esc(label)}</a>`
}
export function legacyPortal(role,path){
 return `<div class="notice">${trHtml('Этот сервер устарел. Откройте новый кабинет с отдельной демобазой.')} ${portalLink(role,path,t('Открыть кабинет'))}</div>`
}
export function writerAvatar(owner, className='avatar writer-avatar', logo=''){
 const variant=(Math.imul(Number(owner),2654435761)>>>0)%6+1
 const src=logo||'/writer-avatar-'+variant+'.webp'
 return `<img class="${className}" src="${esc(src)}" alt="" decoding="async">`
}
export function mainMenuLink(path){
 return `<nav class="main-menu-return">${link(path,t('Главное меню'),'secondary','ArrowLeft')}</nav>`
}
export const date=v=>new Date(v.replace(' ','T')+'Z').toLocaleDateString(locale())
import {roles,isStaff} from './policy.js'
export {roles}
export const labels={paid:tr("Оплачен"),refund:tr("Запрошен возврат"),refunded:tr("Возвращён"),published:tr("Опубликована"),draft:tr("Черновик"),changes:tr("Нужны правки"),pending:tr("На проверке"),prepared:tr("На подтверждении"),request:tr("Новая заявка"),done:tr("Выплачено"),rejected:tr("Отклонено")}
export const badge=s=>`<span class="badge ${s}">${labels[s]||esc(s)}</span>`
export const option=(v,s,name=v)=>`<option value="${esc(v)}" ${String(v)===String(s)?'selected':''}>${esc(name)}</option>`
export const empty=(heading,d='',to='')=>`<div class="empty">${icon('BookOpen',34)}<h3>${heading}</h3><p>${d}</p>${to?link(to,t('В каталог'),'primary'):''}</div>`
export const genres=['Современная проза','Фэнтези','Любовные романы','Детективы','Мистика','Фантастика','Приключения','Поэзия','Нон-фикшн','Детские книги','История','Другое']
export const api=async(action,data={})=>{
 const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json()
 if(!r.ok)throw Error(systemMessage(result.error))
 return result
}
export const bookLanguages={ru:'Русский',uz:'O‘zbekcha',en:'English'}
export const S={}
const builtin=genres.slice()
export const refresh=async()=>{const state=await api('state');for(const key in S)delete S[key];Object.assign(S,state);for(const b of S.books||[]){
 const display=b.localized?.[document.documentElement.lang]
 if(display?.title&&display.description)Object.assign(b,{originalTitle:b.title,title:display.title,description:display.description})
 }configureCurrency(state.currency);genres.splice(0,genres.length,...new Set([...builtin,...S.genres]))}
export function safeExcerpt(b,text){
 if(!text||!b.price||Object.hasOwn(b,'availableToBuy')||/[.!?…»”]$/u.test(text))return text
 // Legacy APIs return the exact character slice without a boundary marker.
 const end=text.search(/\s+\S+$/u)
 return end<0?'':text.slice(0,end).trimEnd().replace(/[,;:–—]+$/u,'')+'…'
}
export const canBuyBook=b=>!!(
 b?.price&&!b.hidden&&!b.owned&&b.owner!==S.me?.id&&S.me?.role!=='author'&&!isStaff(S.me?.role)&&
 S.salesOpen!==false&&!['late','stopped'].includes(b.schedule?.state)&&b.availableToBuy!==false
)
export const getBook=id=>S.books.find(x=>x.id==id)
export const shelf=id=>S.shelf.find(x=>x.book==id)
export const full=b=>!b.price||b.owned||b.passUntil>Date.now()||b.owner===S.me?.id
export const cover=b=>b.cover?`<img class="cover" src="${esc(b.cover)}" alt="${esc(b.title)}">`:`<div class="cover generated"><span>${esc(b.author||S.me?.name)}</span><strong>${esc(b.title)}</strong>${icon('Feather',38)}</div>`
export const rating=b=>b.rating?`<span class="rating" title="${trHtml("Оценок:")} ${b.votes||0}">${icon('Star',16,true)} ${Number(b.rating).toLocaleString(locale(),{minimumFractionDigits:1,maximumFractionDigits:1})}</span>`:''
export const saved=b=>shelf(b.id)?.saved
export const saveBtn=(b,cls='square')=>`<button type="button" data-act="bookmark" data-val="${b.id}" class="${cls} ${saved(b)?'saved':''}" aria-pressed="${!!saved(b)}" title="${t(saved(b)?tr("Убрать из отложенных"):tr("Отложить книгу"))}" aria-label="${t(saved(b)?tr("Убрать из отложенных"):tr("Отложить книгу"))}">${icon('Bookmark',20,saved(b))}</button>`
const serialLabel={writing:tr("В процессе"),late:tr("Срок нарушен"),stopped:tr("Публикация остановлена")}
export function privilegeBadges(b){
 const badge=kind=>`<span class="privilege-badge ${kind}${b.paidHit&&kind==='hit'?' paid-hit':''}">${t(kind==='hit'?tr("Хит продаж"):tr("Продвижение"))}${kind==='hit'&&b.paidHit?' · '+t('Реклама'):''}</span>`
 return (b.hit||b.paidHit?badge('hit'):'')+(b.boost?badge('boost'):'')
}
export function progressText(b,s){
 const chapter=`${tr("Глава")} `+(s.chapter+1)
 if(!full(b)&&b.edition!=='scan'){
  const fraction=Number(sessionStorage.getItem('glava.sample.'+S.me.id+'.'+b.id))||0
  return `${tr("Фрагмент ·")} `+Math.round(fraction*100)+'%'
 }
 return chapter+' · '+Math.round(100*(s.chapter+(s.position||0))/b.chapters.length)+'%'
}
export const cards=(books,shop=false)=>books.length?`<div class="cards">${books.map(b=>`<article class="card">
<div class="card-status">${privilegeBadges(b)}${serialLabel[b.schedule?.state]?'<small class="serial-label">'+t(serialLabel[b.schedule.state])+'</small>':''}</div><div class="card-main">
<div class="art">${link('book/'+b.id,cover(b)+'<span class="card-details">'+icon('Eye',16)+t('Посмотреть')+'</span>','cover-link')}${saveBtn(b,'flag')}${shop&&canBuyBook(b)?(S.cart.includes(b.id)?link('cart',icon('Check')+'<span class="card-cart-label">'+t('В корзине')+'</span>','card-cart'):btn('cartadd','','card-cart','ShoppingBag',b.id,t('В корзину'))):''}</div>
${link('book/'+b.id,esc(b.title),'cardtitle')}
${link('writer/'+b.owner,esc(b.author),'muted byline')}
<div class="cost">${rating(b)}<strong>${b.hidden?tr("Снята с продажи"):b.owned?t('Куплено'):b.passUntil>Date.now()?t('По абонементу'):['late','stopped'].includes(b.schedule?.state)?tr("Продажи на паузе"):b.price?money(b.salePrice??b.price*100):t('Бесплатно')}</strong></div>
${b.salePrice!=null&&!b.owned&&!b.hidden?`<del>${money(b.price*100)}</del>`:''}</div></article>`).join('')}</div>`:empty(t('Книг пока нет'))
export const table=(titles,rows)=>rows.length?`<div class="table"><table><thead><tr>${titles.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map((cell,i)=>`<td data-label="${titles[i]}">${cell}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`:empty(t('Здесь пока нет записей'))
export const stats=items=>`<div class="stats">${items.map(([n,s,i])=>`<div><div class="row muted">${icon(i)} ${s}</div><strong>${n}</strong></div>`).join('')}</div>`
export const tabs=(base,items,current)=>`<div class="tabs">${items.map(([k,v])=>link(base+'/'+k,v,current===k?'selected':'')).join('')}</div>`
export const initials=name=>esc(name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase())
let timer
export function toast(msg){
 clearTimeout(timer);$('#toast').textContent=msg;$('#toast').classList.add('show')
 timer=setTimeout(()=>$('#toast').classList.remove('show'),3400)
}
export function dialog(title,content,wide=false,style=''){
 const m=$('#modal');m.className=style||(wide?'wide':'')
 m.setAttribute('aria-labelledby','dialog-title')
 m.innerHTML=`<div class="between"><h2 id="dialog-title">${title}</h2>${btn('close','','round','X','',tr("Закрыть"))}</div>${content}<div class="error" role="alert"></div>`
 m.showModal();m.scrollTop=0
}
export function error(e){if($('#modal').open)$('#modal .error').textContent=e.message;else toast(e.message)}
export function go(path){location.hash=path}
export const current=()=>location.hash.slice(1).split('?')[0].split('/')
export const staff=()=>isStaff(S.me?.role)
export const redirect=()=>staff()?'admin':S.me?.role==='author'?'studio':'library'
export const pageTitle=title=>{document.title=`${title} ${tr('— Глава')}`}
