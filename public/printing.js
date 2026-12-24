import {systemMessage} from './locale.js'
import {t as tr,htmlText as trHtml} from './locale.js'
import {api,esc,btn,dialog,empty,money,toast} from './ui.js'

const states={new:tr("Нужен адрес доставки"),ready:tr("Ожидает расчёта"),quoted:tr("Предложение готово"),confirmed:tr("Ожидает тестовой оплаты"),paid:tr("Оплачен в пилоте"),printing:tr("В печати"),shipped:tr("Передан в доставку"),delivered:tr("Доставлен"),cancelled:tr("Отменён"),problem:tr("Открыто обращение"),refunded:tr("Тестовый возврат выполнен")}
const verbs={claim:tr("Взять в работу"),address:tr("Указать адрес"),quote:tr("Предложить условия"),confirm:tr("Подтвердить стоимость и доставку"),pay:tr("Тестовая оплата"),print:tr("Передать в печать"),ship:tr("Передать в доставку"),deliver:tr("Отметить доставленным"),cancel:tr("Отменить заказ"),problem:tr("Сообщить о проблеме"),refund:tr("Оформить тестовый возврат"),reprint:tr("Повторить печать")}
let current=[]
function available(o,staff){
 if(staff&&!o.assigned)return !o.claimed&&!['delivered','refunded','cancelled'].includes(o.state)?['claim']:[]
 const steps=staff?{ready:['quote'],quoted:['quote'],paid:['print'],printing:['ship'],shipped:['deliver'],problem:['reprint','refund']}:
  {new:['address'],ready:['address'],quoted:['confirm','address'],confirmed:['pay']}
 const result=[...(steps[o.state]||[])]
 if(['new','ready','quoted','confirmed'].includes(o.state))result.push('cancel')
 if(['paid','printing','shipped','delivered'].includes(o.state))result.push('problem')
 return result
}
export async function printPage(staff=false){
 current=await api('printlist')
 if(!current.length)return empty(tr("Печатных заказов пока нет"),staff?tr("Здесь появятся заявки читателей."):tr("Оставьте заявку на карточке книги с предложением печати."))
 return `<p class="muted">${trHtml("Пилот с ручной обработкой. Оплата и возврат тестовые.")}</p>`+current.map(o=>`<article class="panel stack">
 <div class="between"><h3>№${o.id} · ${esc(o.title)}</h3><strong>${states[o.state]}</strong></div>
 <div>${trHtml("Заявка на один экземпляр ·")} ${money(o.original)} ${trHtml("с доставкой")}<small>${esc(o.terms)}</small></div>
 ${o.address?`<p>${trHtml("Получатель и адрес ·")} `+esc(o.address)+'</p>':''}
 ${o.item!==null?`<div>${trHtml("Книга")} `+money(o.item)+` ${tr("+ доставка")} `+money(o.shipping)+`<br><strong>${trHtml("Итого")} `+money(o.item+o.shipping)+'</strong><p>'+esc(o.delivery)+'</p></div>':''}
 ${o.tracking?`<p>${trHtml("Трек-номер ·")} `+esc(o.tracking)+'</p>':''}
 <div class="row">${available(o,staff).map((step,i)=>btn('printstep',verbs[step],i?'secondary':'primary','',o.id+':'+step)).join('')}</div>
 <details><summary>${trHtml("История заказа")}</summary><p>${esc(o.created)} ${trHtml("UTC · Заявка принята")}</p>${o.history.map(h=>'<p>'+esc(h.created)+' UTC · '+esc(systemMessage(h.note))+'</p>').join('')}</details></article>`).join('')
}
export function printDialog(id,step){
 const o=current.find(row=>row.id===id)
 if(!o)return
 let fields=''
 if(step==='address')fields=`<label>${trHtml("Получатель и адрес или пункт выдачи")}<textarea required minlength="8" maxlength="400" name="address">`+esc(o.address)+`</textarea></label><small>${trHtml("В локальном пилоте используйте тестовый адрес.")}</small>`
 if(step==='quote')fields=`<label>${trHtml("Цена экземпляра, сум")}<input name="item" type="number" step=".01" min="1" required value="${(o.item??o.original)/100}"></label>
 <label>${trHtml("Доставка, сум")}<input name="shipping" type="number" step=".01" min="0" required value="${(o.shipping??0)/100}"></label>
 <label>${trHtml("Способ и срок доставки")}<textarea required name="delivery" minlength="4" maxlength="200">${esc(o.delivery||'')}</textarea></label>`
 if(step==='confirm')fields=`<p>${trHtml("Книга")} ${money(o.item)} ${trHtml("+ доставка")} ${money(o.shipping)}${trHtml(". Итого")} <b>${money(o.item+o.shipping)}</b>.</p>
 <p>${esc(o.address)}<br>${esc(o.delivery)}</p><label class="row"><input required type="checkbox" name="accept">${trHtml("Согласен с ценой, адресом и сроком доставки")}</label>`
 if(step==='pay')fields=`<p>${trHtml("Тестовая оплата")} `+money(o.item+o.shipping)+`${trHtml(". Деньги не списываются.")}</p>`
 if(step==='ship')fields=`<label>${trHtml("Трек-номер")}<input required name="tracking" minlength="3" maxlength="100"></label>`
 if(['cancel','problem','refund','reprint'].includes(step))fields=`<label>${trHtml("Причина")}<textarea required name="reason" minlength="3" maxlength="400"></textarea></label>`
 dialog(verbs[step],`<form class="stack" id="printform" data-id="${id}" data-step="${step}" data-revision="${o.revision}" data-total="${o.item+o.shipping}">
 <p>${trHtml("Заказ №")}${id} · ${esc(o.title)}</p>${fields}<button class="primary">${verbs[step]}</button></form>`)
}
export async function submitPrint(form,data){
 const {id,step,revision,total}=form.dataset
 await api('printstep',{...data,id:Number(id),step,revision:Number(revision),total:Number(total),
  item:Math.round(Number(data.item)*100),shipping:Math.round(Number(data.shipping)*100),accept:data.accept==='on'})
 toast(tr("Заказ обновлён"))
}
