import {locale as formatLocale,t as tr,htmlText as trHtml} from './locale.js'
import {S,api,esc,empty,table,money,link,toast,icon} from './ui.js'

const labels={new:tr("На рассмотрении"),quoted:tr("Ожидает активации"),active:tr("Действует"),expired:tr("Срок истёк"),declined:tr("Отклонена"),refunded:tr("Оплата возвращена")}
export async function passPage(staff=false){
 if(staff)return staffPassRequests()
 const rows=await api('mypass')
 if(!rows.length)return `<section class="pass-empty"><span>${icon('BookOpen',28)}</span>
 <h2>${trHtml("Заявок на абонемент пока нет")}</h2><p>${trHtml("Оставьте заявку в карточке книги с предложением абонемента.")}</p>
 ${link('catalog',tr('В каталог'),'primary','ArrowRight')}</section>`
 return `<div class="reader-passes">${rows.map(readerPass).join('')}</div>`
}

function readerPass(row){
 const {id,state,title,revision,price,days,books,ends,paidAmount,refundAmount}=row
 const metadata=`<dl class="pass-metrics"><div><dt>${trHtml('Цена')}</dt><dd>${money(price)}</dd></div>
 <div><dt>${trHtml('Срок доступа')}</dt><dd>${days} ${trHtml('дн.')}</dd></div>
 ${ends?`<div><dt>${trHtml('Срок доступа до')}</dt><dd>${new Date(ends).toLocaleDateString(formatLocale())}</dd></div>`:''}</dl>`
 const selection=books.length?`<div class="pass-books"><h3>${trHtml('Книги абонемента')}</h3><ul>${books.map(book=>
  `<li>${icon('BookOpen',16)}${state==='active'?link('book/'+book.book,esc(book.title)):esc(book.title)}</li>`).join('')}</ul></div>`:''
 const payment=state==='quoted'?`<label class="row"><input type="checkbox" name="accept" required> ${trHtml("Принимаю цену, срок и состав подборки")}</label>
 <small>${trHtml("Деньги тестовые. Срок начнётся сразу после оплаты.")}</small><button class="primary" value="passpay">${trHtml("Оплатить")} ${money(price)} ${trHtml("в пилоте")}</button>`:''
 const refund=paidAmount&&!refundAmount?`<details class="pass-refund"><summary>${trHtml("Оформить тестовый возврат")}</summary>
 <label class="row"><input type="checkbox" name="accept" required> ${trHtml("Вернуть")} ${money(paidAmount)} ${trHtml("и закрыть доступ по абонементу")}</label>
 <button class="secondary" value="passrefund">${trHtml("Оформить тестовый возврат")}</button></details>`:''
 return `<article class="reader-pass"><header><div><small>${trHtml('Заявка №')}${id}</small><h2>${esc(title)}</h2></div>
 <span class="badge ${state==='active'?'paid':'pending'}">${labels[state]}</span></header>
 ${row.terms?`<p class="pass-terms">${esc(row.terms)}</p>`:''}${metadata}${selection}
 ${refundAmount?`<p>${trHtml('Оплата возвращена')} · ${money(refundAmount)}</p>`:''}
 ${payment||refund?`<form class="passform stack" data-id="${id}" data-revision="${revision}" data-amount="${price}">${payment||refund}</form>`:''}</article>`
}

async function staffPassRequests(){
 const rows=await api('passdesk')
 if(!rows.length)return empty(tr("Заявок на абонемент пока нет"),tr("Здесь появятся заявки читателей."))
 return rows.map(r=>{
  const pending=['new','quoted'].includes(r.state)
  const fields=pending?`<label>${trHtml("Стоимость, сум")}<input name="price" type="number" value="${r.price/100}" min="1" max="146000000" step=".01" required></label>
   <label>${trHtml("Срок в днях")}<input name="days" type="number" value="${r.days}" min="1" max="365" required></label>
   <fieldset><legend>${trHtml("Книги с согласованным временным доступом")}</legend>${S.books.filter(b=>!b.hidden&&(!b.schedule||b.schedule.state==='complete')&&b.offers?.some(o=>o.kind==='pass')).map(b=>
    `<label class="row"><input type="checkbox" name="book" value="${b.id}" ${r.source===b.id||r.books.some(item=>item.book===b.id)?'checked':''}> ${esc(b.title)}</label>`).join('')}</fieldset>
   <div class="row"><button class="primary" value="passquote">${trHtml("Предложить условия")}</button><button class="secondary" value="passdecline" formnovalidate>${trHtml("Отклонить заявку")}</button></div>`:
   ''
  return `<article class="panel stack"><div class="between"><h3>${trHtml("Заявка №")}${r.id} · ${esc(r.title)}</h3><strong>${labels[r.state]}</strong></div>
   <p>${esc(r.terms)}</p><strong>${money(r.price)} · ${r.days} ${trHtml("дн.")}</strong>
   ${r.paidAmount?`<p>${trHtml("Тестовая оплата")} ${money(r.paidAmount)}${r.refundAmount?' '+tr("· Возвращено")+' '+money(r.refundAmount):''}</p>`:''}
   ${r.ends?`<p>${trHtml("Срок доступа до")} ${new Date(r.ends).toLocaleString(formatLocale())}</p>`:''}
   ${r.books.length?`<div><b>${trHtml("Книги абонемента")}</b><ul>${r.books.map(b=>'<li>'+esc(b.title)+'</li>').join('')}</ul></div>`:''}
   ${fields?`<form class="passform stack" data-id="${r.id}" data-revision="${r.revision}" data-amount="${r.price}">${fields}</form>`:''}</article>`
 }).join('')
}
export async function submitPass(form,data,action){
 await api(action,{id:Number(form.dataset.id),revision:Number(form.dataset.revision),amount:Number(form.dataset.amount),test:true,books:new FormData(form).getAll('book').map(Number),price:Math.round(Number(data.price)*100),days:Number(data.days),accept:data.accept==='on'})
 toast(action==='passclose'?tr("Период закрыт"):action==='passrefund'?tr("Оплата возвращена"):action==='passpay'?tr("Оплата принята. Абонемент активирован"):action==='passquote'?tr("Условия отправлены читателю"):tr("Заявка отклонена"))
}

export async function fundPage(){
 const rows=await api('passfund')
 if(!rows.length)return empty(tr("Тестовых оплат пока нет"))
 return `<p>${trHtml("Квалифицированное чтение — минимум 10 активных минут и 5 разных страниц одной книги. Фонд периода составляет 175/349 стоимости. После окончания срока он делится поровну между книгами с квалифицированным чтением. Без таких чтений сумма остаётся в резерве.")}</p>`+rows.map(r=>{
  const status=r.refund_at?tr("Возвращён"):r.closed?tr("Закрыт"):r.ends<=Date.now()?tr("Готов к закрытию"):tr("Идёт чтение")
  return `<article class="panel stack"><h3>${trHtml("Абонемент №")}${r.pass} · ${status}</h3>
   <p>${trHtml("Оплата")} ${money(r.amount)} ${trHtml("· Возврат")} ${money(r.refund_amount)} ${trHtml("· Исходный фонд")} ${money(r.fund)}</p>
   <p>${trHtml("В резерве")} ${money(r.held)} ${trHtml("· В журнале")} ${money(r.actual)} ${trHtml("· Расхождение")} ${money(r.difference)}</p>
   ${table([tr("Книга"),tr("Автор"),tr("Минуты"),tr("Страницы"),tr("По расчёту"),tr("В журнале")],r.titles.map(t=>[esc(t.name),'№'+t.owner,Math.floor(t.ms/60000),t.pages,money(t.expected),money(t.actual)]))}
   ${!r.refund_at&&!r.closed&&r.ends<=Date.now()&&S.me.permissions.includes('payment.prepare')?`<form class="passform" data-id="${r.pass}"><button class="primary" value="passclose">${trHtml("Начислить и закрыть период")}</button></form>`:''}</article>`
 }).join('')
}
