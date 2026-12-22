
import {$,S,api,esc,btn,dialog,money,option,table,toast} from './ui.js'

const title={print:'Печать по требованию',pass:'Абонемент'}
const channelTitle=channel=>channel==='direct'?'Прямой заход':channel==='unknown'?'Источник неизвестен':channel
const rate=(n,d)=>d?new Intl.NumberFormat('ru-RU',{style:'percent',maximumFractionDigits:1}).format(n/d):'—'

export function demandCards(book){
 if(!book.offers?.length)return ''
 return `<section class="pilot-offers" aria-label="Пилотные предложения">${book.offers.map(o=>`<article>
  <h3>${title[o.kind]} · ${money(o.price)}</h3><p>${esc(o.terms)}</p>
  <small>${o.kind==='print'?'Цена включает доставку.':'Срок доступа · '+o.days+' дн.'} Заявка без оплаты.</small>
  ${o.requested?'<p role="status">Заявка принята</p>'+(o.kind==='print'?'<a href="#account/prints" class="text">К печатным заказам</a>':'<a href="#account/passes" class="text">К абонементам</a>'):btn('demand','Оставить заявку','secondary','',o.id)}
 </article>`).join('')}</section>`
}

export function observeDemand(){
 if(!S.me?.permissions.includes('personal.use'))return
 const targets=document.querySelectorAll('.pilot-offers button[data-act="demand"]')
 if(!targets.length)return
 const offers=new Map(S.books.flatMap(b=>(b.offers||[]).map(o=>[o.id,o])))
 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue
   observer.unobserve(entry.target)
   const o=offers.get(Number(entry.target.dataset.val))
   if(o)api('demandview',{id:o.id,revision:o.revision}).catch(()=>{})
  }
 },{threshold:.5})
 targets.forEach(target=>observer.observe(target))
 return observer
}

export function demandDialog(id){
 const book=S.books.find(b=>b.offers?.some(o=>o.id===id))
 const o=book?.offers.find(o=>o.id===id)
 if(!o||o.requested)return
 dialog(title[o.kind],`<p><strong>${esc(book.title)} · ${money(o.price)}</strong></p>
 <p>${esc(o.terms)} ${o.kind==='pass'?'Срок · '+o.days+' дн.':''}</p><p>Заявка подтверждает интерес по указанной цене. Оплата сейчас не требуется.</p>
 <form id="demandrequest" data-offer="${o.id}" data-revision="${o.revision}" class="stack">
 <label class="row"><input type="checkbox" name="accept" required> Готов рассмотреть предложение на этих условиях</label>
 <button class="primary">Отправить заявку</button></form>`)
}

export async function submitDemand(form,data){
 if(form.id==='demandrequest'){
  await api('demandrequest',{id:Number(form.dataset.offer),revision:Number(form.dataset.revision),accept:data.accept==='on'})
  toast('Заявка принята')
  return
 }
 await api('demandsetup',{id:Number(data.book),kind:data.kind,price:Math.round(Number(data.price)*100),
  terms:data.terms,days:Number(data.days||30),active:data.active==='on',revision:Number(form.dataset.revision)})
 toast('Предложение сохранено')
}

function offerEditor(kind){
 return `<details><summary>Настроить · ${title[kind]}</summary>
 <form class="stack panel narrow demandsetup" data-kind="${kind}" data-revision="0">
 <input type="hidden" name="kind" value="${kind}">
 <label>Книга<select name="book" required>${option('','','Выберите книгу')}${S.books.filter(b=>!b.hidden).map(b=>option(b.id,'',b.title)).join('')}</select></label>
 <label>${kind==='print'?'Цена с доставкой, ₽':'Цена за срок доступа, ₽'}<input type="number" name="price" min="1" max="1000000" step=".01" required></label>
 ${kind==='pass'?'<label>Срок в днях<input type="number" name="days" value="30" min="1" max="365" required></label>':''}
 <label>${kind==='print'?'Формат, география и срок доставки':'Состав подборки и условия доступа'}<textarea name="terms" maxlength="500" required></textarea></label>
 <label class="row"><input type="checkbox" name="active"> Показать на карточке книги</label>
 <button class="primary">Сохранить</button></form></details>`
}

export async function demandDesk(){
 const query=new URLSearchParams(location.hash.split('?')[1])
 const report=await api('demandreport',{month:query.get('month')||undefined})
 const totals=new Map()
 for(const r of report.rows){
  const key=r.kind+' '+r.channel
  if(!totals.has(key))totals.set(key,{...r,views:0,requests:0})
  const sum=totals.get(key)
  sum.views+=r.views
  sum.requests+=r.requests
 }
 const cells=r=>[title[r.kind],esc(channelTitle(r.channel)),r.views,r.requests,rate(r.requests,r.views)]
 const headings=['Формат','Канал','Просмотры','Заявки','Конверсия']
 return `<h3>Интерес к печати и абонементу</h3>
 <form id="demandperiod" class="row filters"><label>Месяц первого просмотра (UTC)<input type="month" name="month" value="${report.month}" required></label><button class="secondary">Показать</button></form>
 <p class="muted">Просмотр и заявка считаются один раз на зарегистрированного читателя и предложение. Заявка относится к месяцу первого просмотра. Канал берётся из регистрации. В сводке по каналам суммируются предложения по книгам.</p>
 <h3>По каналам</h3>${table(headings,[...totals.values()].map(cells))}
 <h3>По книгам и каналам</h3>${table(['Книга',...headings],report.rows.map(r=>[esc(r.title),...cells(r)]))}
 <h3>Предложения</h3>${table(['Книга','Формат','Цена','Условия','Статус'],report.offers.map(o=>[esc(o.title),title[o.kind],money(o.price),esc(o.terms),o.active?'Показывается':'Скрыто']))}
 ${S.me.permissions.includes('analytics.cost')?['print','pass'].map(offerEditor).join(''):''}
 <template id="demandconfig">${esc(JSON.stringify(report.offers))}</template>`
}

document.addEventListener('change',event=>{
 const select=event.target
 if(!select.matches('.demandsetup [name=book]'))return
 const form=select.form
 const offers=JSON.parse($('#demandconfig').content.textContent)
 const old=offers.find(o=>o.book===Number(select.value)&&o.kind===form.dataset.kind)
 form.dataset.revision=old?.revision??0
 form.elements.price.value=old?old.price/100:''
 if(form.elements.days)form.elements.days.value=old?.days??30
 form.elements.terms.value=old?.terms??''
 form.elements.active.checked=!!old?.active
})
