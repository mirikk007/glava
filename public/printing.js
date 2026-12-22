import {api,esc,btn,dialog,empty,money,toast} from './ui.js'

const states={new:'Нужен адрес доставки',ready:'Ожидает расчёта',quoted:'Предложение готово',confirmed:'Ожидает тестовой оплаты',paid:'Оплачен в пилоте',printing:'В печати',shipped:'Передан в доставку',delivered:'Доставлен',cancelled:'Отменён',problem:'Открыто обращение',refunded:'Тестовый возврат выполнен'}
const verbs={claim:'Взять в работу',address:'Указать адрес',quote:'Предложить условия',confirm:'Подтвердить стоимость и доставку',pay:'Тестовая оплата',print:'Передать в печать',ship:'Передать в доставку',deliver:'Отметить доставленным',cancel:'Отменить заказ',problem:'Сообщить о проблеме',refund:'Оформить тестовый возврат',reprint:'Повторить печать'}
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
 if(!current.length)return empty('Печатных заказов пока нет',staff?'Здесь появятся заявки читателей.':'Оставьте заявку на карточке книги с предложением печати.')
 return '<p class="muted">Пилот с ручной обработкой. Оплата и возврат тестовые.</p>'+current.map(o=>`<article class="panel stack">
 <div class="between"><h3>№${o.id} · ${esc(o.title)}</h3><strong>${states[o.state]}</strong></div>
 <div>Заявка на один экземпляр · ${money(o.original)} с доставкой<small>${esc(o.terms)}</small></div>
 ${o.address?'<p>Получатель и адрес · '+esc(o.address)+'</p>':''}
 ${o.item!==null?'<div>Книга '+money(o.item)+' + доставка '+money(o.shipping)+'<br><strong>Итого '+money(o.item+o.shipping)+'</strong><p>'+esc(o.delivery)+'</p></div>':''}
 ${o.tracking?'<p>Трек-номер · '+esc(o.tracking)+'</p>':''}
 <div class="row">${available(o,staff).map((step,i)=>btn('printstep',verbs[step],i?'secondary':'primary','',o.id+':'+step)).join('')}</div>
 <details><summary>История заказа</summary><p>${esc(o.created)} UTC · Заявка принята</p>${o.history.map(h=>'<p>'+esc(h.created)+' UTC · '+esc(h.note)+'</p>').join('')}</details></article>`).join('')
}
export function printDialog(id,step){
 const o=current.find(row=>row.id===id)
 if(!o)return
 let fields=''
 if(step==='address')fields='<label>Получатель и адрес или пункт выдачи<textarea required minlength="8" maxlength="400" name="address">'+esc(o.address)+'</textarea></label><small>В локальном пилоте используйте тестовый адрес.</small>'
 if(step==='quote')fields=`<label>Цена экземпляра, ₽<input name="item" type="number" step=".01" min="1" required value="${(o.item??o.original)/100}"></label>
 <label>Доставка, ₽<input name="shipping" type="number" step=".01" min="0" required value="${(o.shipping??0)/100}"></label>
 <label>Способ и срок доставки<textarea required name="delivery" minlength="4" maxlength="200">${esc(o.delivery||'')}</textarea></label>`
 if(step==='confirm')fields=`<p>Книга ${money(o.item)} + доставка ${money(o.shipping)}. Итого <b>${money(o.item+o.shipping)}</b>.</p>
 <p>${esc(o.address)}<br>${esc(o.delivery)}</p><label class="row"><input required type="checkbox" name="accept">Согласен с ценой, адресом и сроком доставки</label>`
 if(step==='pay')fields='<p>Тестовая оплата '+money(o.item+o.shipping)+'. Деньги не списываются.</p>'
 if(step==='ship')fields='<label>Трек-номер<input required name="tracking" minlength="3" maxlength="100"></label>'
 if(['cancel','problem','refund','reprint'].includes(step))fields='<label>Причина<textarea required name="reason" minlength="3" maxlength="400"></textarea></label>'
 dialog(verbs[step],`<form class="stack" id="printform" data-id="${id}" data-step="${step}" data-revision="${o.revision}" data-total="${o.item+o.shipping}">
 <p>Заказ №${id} · ${esc(o.title)}</p>${fields}<button class="primary">${verbs[step]}</button></form>`)
}
export async function submitPrint(form,data){
 const {id,step,revision,total}=form.dataset
 await api('printstep',{...data,id:Number(id),step,revision:Number(revision),total:Number(total),
  item:Math.round(Number(data.item)*100),shipping:Math.round(Number(data.shipping)*100),accept:data.accept==='on'})
 toast('Заказ обновлён')
}
