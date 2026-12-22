import {t,locale} from './locale.js'
export const $=s=>document.querySelector(s)
export const esc=s=>String(s??'').replace(/[<>&"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export const icon=(n,size=20,fill=false)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><use href="/icons.svg#${n}"/></svg>`
export const btn=(action,label,cls='secondary',name='',value='',title='')=>`<button type="button" data-act="${action}" data-val="${esc(value)}" class="${cls}" ${title?'aria-label="'+esc(title)+'" title="'+esc(title)+'"':''}>${name?icon(name):''}${label}</button>`
export const link=(href,label,cls='',name='')=>`<a class="${cls}" href="#${href}">${name?icon(name):''}${label}</a>`
export const money=v=>(v/100).toLocaleString(locale(),{maximumFractionDigits:2})+' ₽'
export const date=v=>new Date(v.replace(' ','T')+'Z').toLocaleDateString(locale())
import {roles,isStaff} from './policy.js'
export {roles}
export const labels={paid:'Оплачен',refund:'Запрошен возврат',refunded:'Возвращён',published:'Опубликована',draft:'Черновик',changes:'Нужны правки',pending:'На проверке',prepared:'На подтверждении',request:'Новая заявка',done:'Выплачено',rejected:'Отклонено'}
export const badge=s=>`<span class="badge ${s}">${labels[s]||esc(s)}</span>`
export const option=(v,s,name=v)=>`<option value="${esc(v)}" ${String(v)===String(s)?'selected':''}>${esc(name)}</option>`
export const empty=(heading,d='',to='')=>`<div class="empty">${icon('BookOpen',34)}<h3>${heading}</h3><p>${d}</p>${to?link(to,t('В каталог'),'primary'):''}</div>`
export const genres=['Современная проза','Фэнтези','Любовные романы','Детективы','Мистика','Фантастика','Приключения','Поэзия','Нон-фикшн','Детские книги','История','Другое']
export const api=async(action,data={})=>{
 const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json()
 if(!r.ok)throw Error(result.error)
 return result
}
export const S={}
const builtin=genres.slice()
export const refresh=async()=>{const state=await api('state');for(const key in S)delete S[key];Object.assign(S,state);genres.splice(0,genres.length,...new Set([...builtin,...S.genres]))}
export const getBook=id=>S.books.find(x=>x.id==id)
export const shelf=id=>S.shelf.find(x=>x.book==id)
export const full=b=>!b.price||b.owned||b.passUntil>Date.now()||b.owner===S.me?.id
export const cover=b=>b.cover?`<img class="cover" src="${esc(b.cover)}" alt="${esc(b.title)}">`:`<div class="cover generated"><span>${esc(b.author||S.me?.name)}</span><strong>${esc(b.title)}</strong>${icon('Feather',38)}</div>`
export const rating=b=>b.rating?`<span class="rating" title="Оценок: ${b.votes||0}">${icon('Star',16,true)} ${Number(b.rating).toLocaleString(locale(),{minimumFractionDigits:1,maximumFractionDigits:1})}</span>`:''
export const saved=b=>shelf(b.id)?.saved
export const saveBtn=(b,cls='square')=>`<button type="button" data-act="bookmark" data-val="${b.id}" class="${cls} ${saved(b)?'saved':''}" aria-pressed="${!!saved(b)}" title="${t(saved(b)?'Убрать из отложенных':'Отложить книгу')}" aria-label="${t(saved(b)?'Убрать из отложенных':'Отложить книгу')}">${icon('Bookmark',20,saved(b))}</button>`
const serialLabel={writing:'В процессе',late:'Срок нарушен',stopped:'Публикация остановлена'}
export const cards=books=>books.length?`<div class="cards">${books.map(b=>`<article class="card">
<div class="art">${link('book/'+b.id,cover(b))}${saveBtn(b,'flag')}</div>
${link('book/'+b.id,esc(b.title),'cardtitle')}
${link('writer/'+b.owner,esc(b.author),'muted byline')}
${serialLabel[b.schedule?.state]?'<small class="serial-label">'+t(serialLabel[b.schedule.state])+'</small>':''}
<div class="cost">${rating(b)}<strong>${b.hidden?'Снята с продажи':b.owned?t('Куплено'):b.passUntil>Date.now()?t('По абонементу'):['late','stopped'].includes(b.schedule?.state)?'Продажи на паузе':b.price?b.price+' ₽':t('Бесплатно')}</strong></div></article>`).join('')}</div>`:empty(t('Книг пока нет'))
export const table=(titles,rows)=>rows.length?`<div class="table"><table><thead><tr>${titles.map(t=>'<th>'+t+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map((cell,i)=>`<td data-label="${titles[i]}">${cell}</td>`).join('')+'</tr>').join('')}</tbody></table></div>`:empty(t('Здесь пока нет записей'))
export const stats=items=>`<div class="stats">${items.map(([n,s,i])=>`<div><div class="row muted">${icon(i)} ${s}</div><strong>${n}</strong></div>`).join('')}</div>`
export const tabs=(base,items,current)=>`<div class="tabs">${items.map(([k,v])=>link(base+'/'+k,v,current===k?'selected':'')).join('')}</div>`
export const initials=name=>esc(name.split(' ').slice(0,2).map(x=>x[0]).join('').toUpperCase())
let timer
export function toast(msg){
 clearTimeout(timer);$('#toast').textContent=msg;$('#toast').classList.add('show')
 timer=setTimeout(()=>$('#toast').classList.remove('show'),3400)
}
export function dialog(title,content,wide=false){
 const m=$('#modal');m.className=wide?'wide':''
 m.innerHTML=`<div class="between"><h2>${title}</h2>${btn('close','','round','X','','Закрыть')}</div>${content}<div class="error" role="alert"></div>`
 m.showModal();m.scrollTop=0
}
export function error(e){if($('#modal').open)$('#modal .error').textContent=e.message;else toast(e.message)}
export function go(path){location.hash=path}
export const current=()=>location.hash.slice(1).split('?')[0].split('/')
export const staff=()=>isStaff(S.me?.role)
export const redirect=()=>staff()?'admin':S.me?.role==='author'?'studio':'library'
export const pageTitle=t=>document.title=t+' — Глава'
