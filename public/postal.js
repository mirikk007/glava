import {locale as formatLocale,t as tr,htmlText as trHtml} from './locale.js'
import {$,S,legacyPortal,api,btn,dialog,empty,esc,link} from './ui.js'

const labels={
 requested:tr("Ожидает решения автора"),accepted:tr("Заказ принят"),shipped:tr("Отправлен почтой"),
 awaiting:tr("Ожидает подтверждения получения"),closed:tr("Получен · заказ закрыт"),
 disputed:tr("Покупатель ещё не получил посылку"),declined:tr("Автор отклонил заказ"),cancelled:tr("Заказ отменён")
}
export const postalStateLabel=state=>labels[state]||'—'
const actions={
 accept:tr("Принять заказ"),decline:tr("Отклонить заказ"),ship:tr("Отправить почтой"),arrived:tr("Запросить подтверждение получения"),
 received:tr("Да, посылку получил"),missing:tr("Нет, посылка не получена"),cancel:tr("Отменить заказ")
}
const options={
 seller:{requested:['accept','decline'],accepted:['ship'],shipped:['arrived'],disputed:['arrived']},
 buyer:{requested:['cancel'],awaiting:['received','missing']}
}
export const sum=value=>new Intl.NumberFormat(formatLocale()).format(value)+` ${(formatLocale().startsWith('uz')?'so‘m':formatLocale().startsWith('en')?'UZS':'сум')}`
const prices=(price,postage)=>`<dl class="postal-prices"><div><dt>${trHtml("Печатная книга")}</dt><dd>${sum(price)}</dd></div>
 <div><dt>${trHtml("Доставка почтой")}</dt><dd>${sum(postage)}</dd></div>
 <div><dt>${trHtml("Итого")}</dt><dd><strong>${sum(price+postage)}</strong></dd></div></dl>`

export function postalOffer(b,postage,available){
 if(!b.physical||b.hidden||!postage)return ''
 return `<section class="postal-offer panel stack"><h3>${trHtml("Печатное издание")}</h3>${prices(b.physical.price,postage)}
 <p class="muted">${trHtml("Автор подтвердит наличие и отправку. Оплата пока не подключена.")}</p>
 ${available?btn('postalorder',tr("Заказать с доставкой"),'secondary','ShoppingBag',b.id):''}</section>`
}
export function postalOrder(b,postage){
 dialog(tr("Заказать печатную книгу"),`<form id="postal-create" class="stack" data-book="${b.id}" data-total="${b.physical.price+postage}" data-request="${crypto.randomUUID()}">
  <strong>${esc(b.title)}</strong>${prices(b.physical.price,postage)}
  <label>${trHtml("Имя получателя")}<input name="recipient" autocomplete="name" minlength="2" maxlength="120" required></label>
  <label>${trHtml("Телефон")}<input type="tel" name="phone" autocomplete="tel" maxlength="24" required></label>
  <label>${trHtml("Почтовый адрес")}<textarea name="address" autocomplete="street-address" minlength="8" maxlength="400" placeholder="${trHtml("Индекс, город, улица, дом и квартира")}" required></textarea></label>
  <p class="muted">${trHtml("Контакты получит автор для отправки. Деньги при оформлении не списываются.")}</p>
  <button class="primary">${trHtml("Отправить заказ автору")}</button>
 </form>`)
}
export async function postalPage(seller=false){
 if(S.postage==null)return seller?legacyPortal('author','studio/postal'):legacyPortal('reader','account/postal')
 const rows=await api('postallist',{seller})
 if(!rows.length)return empty(tr("Почтовых заказов пока нет"),seller?tr("Здесь появятся заказы на ваши печатные издания."):tr("Закажите печатное издание в карточке книги."))
 return rows.map(order=>{
  const steps=options[seller?'seller':'buyer'][order.state]||[]
  return `<article class="panel stack postal-order">
   <div><small>${trHtml("Почтовый заказ №")}${order.id}</small><h3>${esc(order.title)}</h3></div>
   <strong>${labels[order.state]}</strong>
   ${prices(order.price,order.postage)}
   <p>${esc(order.recipient)} · ${esc(order.phone)}<br>${esc(order.address)}</p>
   ${order.tracking?`<p>${trHtml("Трек-номер")} <strong>`+esc(order.tracking)+'</strong></p>':''}
   ${order.state==='awaiting'&&!seller?`<p>${trHtml("Вы приняли посылку?")}</p>`:''}
   ${steps.length?'<div class="row postal-actions">'+steps.map((step,i)=>btn('postalstep',actions[step],i?'secondary':'primary','',order.id+':'+order.revision+':'+step)).join('')+'</div>':''}
   <details><summary>${trHtml("История заказа")}</summary><ol>${order.history.map(event=>'<li>'+labels[event.state]+' · '+esc(event.created)+'</li>').join('')}</ol></details>
  </article>`
 }).join('')
}
export function postalStep(value){
 const [id,revision,step]=value.split(':')
 const received=step==='received'
 dialog(received?tr("Подтверждение получения"):actions[step],`<form id="postal-step" class="stack" data-order="${Number(id)}" data-revision="${Number(revision)}" data-step="${step}">
  ${received?`<p>${trHtml("После подтверждения заказ будет закрыт.")}</p>
   <label class="row"><input type="checkbox" name="received" required> ${trHtml("Я получил посылку")}</label>`:
   step==='ship'?`<label>${trHtml("Трек-номер почты")}<input name="tracking" minlength="3" maxlength="100" required></label>`:
   step==='arrived'?`<p>${trHtml("Покупатель получит вопрос о доставке и сможет подтвердить получение или сообщить, что посылки ещё нет.")}</p>`:''}
  <button class="primary">${received?tr("Подтвердить и закрыть заказ"):actions[step]}</button>
 </form>`)
}
export function submitPostal(form,data){
 if(form.id==='postal-create')return api('postalcreate',{...data,id:Number(form.dataset.book),total:Number(form.dataset.total),request:form.dataset.request})
 return api('postalstep',{id:Number(form.dataset.order),revision:Number(form.dataset.revision),step:form.dataset.step,tracking:data.tracking,received:data.received==='on',confirmed:data.received==='on'})
}
