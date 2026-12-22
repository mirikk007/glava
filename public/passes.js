import {S,api,esc,empty,table,money,link,toast} from './ui.js'

const labels={new:'На рассмотрении',quoted:'Ожидает активации',active:'Действует',expired:'Срок истёк',declined:'Отклонена',refunded:'Оплата возвращена'}
export async function passPage(staff=false){
 const rows=await api(staff?'passdesk':'mypass')
 if(!rows.length)return empty('Заявок на абонемент пока нет',staff?'Здесь появятся заявки читателей.':'Оставьте заявку в карточке книги с предложением абонемента.')
 return rows.map(r=>{
  const pending=['new','quoted'].includes(r.state)
  const fields=staff&&pending?`<label>Стоимость, ₽<input name="price" type="number" value="${r.price/100}" min="1" max="1000000" step=".01" required></label>
   <label>Срок в днях<input name="days" type="number" value="${r.days}" min="1" max="365" required></label>
   <fieldset><legend>Книги с согласованным временным доступом</legend>${S.books.filter(b=>!b.hidden&&(!b.schedule||b.schedule.state==='complete')&&b.offers?.some(o=>o.kind==='pass')).map(b=>
    `<label class="row"><input type="checkbox" name="book" value="${b.id}" ${r.source===b.id||r.books.some(item=>item.book===b.id)?'checked':''}> ${esc(b.title)}</label>`).join('')}</fieldset>
   <div class="row"><button class="primary" value="passquote">Предложить условия</button><button class="secondary" value="passdecline" formnovalidate>Отклонить заявку</button></div>`:
   !staff&&r.state==='quoted'?`<label class="row"><input type="checkbox" name="accept" required> Принимаю цену, срок и состав подборки</label>
   <small>Деньги тестовые. Срок начнётся сразу после оплаты.</small><button class="primary" value="passpay">Оплатить ${money(r.price)} в пилоте</button>`:
   !staff&&r.paidAmount&&!r.refundAmount?`<label class="row"><input type="checkbox" name="accept" required> Вернуть ${money(r.paidAmount)} и закрыть доступ по абонементу</label><button class="secondary" value="passrefund">Оформить тестовый возврат</button>`:''
  return `<article class="panel stack"><div class="between"><h3>Заявка №${r.id} · ${esc(r.title)}</h3><strong>${labels[r.state]}</strong></div>
   <p>${esc(r.terms)}</p><strong>${money(r.price)} · ${r.days} дн.</strong>
   ${r.paidAmount?'<p>Тестовая оплата '+money(r.paidAmount)+(r.refundAmount?' · Возвращено '+money(r.refundAmount):'')+'</p>':''}
   ${r.ends?'<p>Срок доступа до '+new Date(r.ends).toLocaleString('ru-RU')+' (местное время)</p>':''}
   ${r.books.length?'<div><b>Книги абонемента</b><ul>'+r.books.map(b=>'<li>'+(!staff&&r.state==='active'?link('book/'+b.book,esc(b.title)):esc(b.title))+'</li>').join('')+'</ul></div>':''}
   ${fields?`<form class="passform stack" data-id="${r.id}" data-revision="${r.revision}" data-amount="${r.price}">${fields}</form>`:''}</article>`
 }).join('')
}
export async function submitPass(form,data,action){
 await api(action,{id:Number(form.dataset.id),revision:Number(form.dataset.revision),amount:Number(form.dataset.amount),test:true,books:new FormData(form).getAll('book').map(Number),price:Math.round(Number(data.price)*100),days:Number(data.days),accept:data.accept==='on'})
 toast(action==='passclose'?'Период закрыт':action==='passrefund'?'Оплата возвращена':action==='passpay'?'Оплата принята. Абонемент активирован':action==='passquote'?'Условия отправлены читателю':'Заявка отклонена')
}

export async function fundPage(){
 const rows=await api('passfund')
 if(!rows.length)return empty('Тестовых оплат пока нет')
 return '<p>Квалифицированное чтение — минимум 10 активных минут и 5 разных страниц одной книги. Фонд периода составляет 175/349 стоимости. После окончания срока он делится поровну между книгами с квалифицированным чтением. Без таких чтений сумма остаётся в резерве.</p>'+rows.map(r=>{
  const status=r.refund_at?'Возвращён':r.closed?'Закрыт':r.ends<=Date.now()?'Готов к закрытию':'Идёт чтение'
  return `<article class="panel stack"><h3>Абонемент №${r.pass} · ${status}</h3>
   <p>Оплата ${money(r.amount)} · Возврат ${money(r.refund_amount)} · Исходный фонд ${money(r.fund)}</p>
   <p>В резерве ${money(r.held)} · В журнале ${money(r.actual)} · Расхождение ${money(r.difference)}</p>
   ${table(['Книга','Автор','Минуты','Страницы','По расчёту','В журнале'],r.titles.map(t=>[esc(t.name),'№'+t.owner,Math.floor(t.ms/60000),t.pages,money(t.expected),money(t.actual)]))}
   ${!r.refund_at&&!r.closed&&r.ends<=Date.now()&&S.me.permissions.includes('payment.prepare')?`<form class="passform" data-id="${r.pass}"><button class="primary" value="passclose">Начислить и закрыть период</button></form>`:''}</article>`
 }).join('')
}
