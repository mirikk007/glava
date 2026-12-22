import {S,api,esc,empty,money,link,toast} from './ui.js'

const labels={new:'На рассмотрении',quoted:'Ожидает активации',active:'Действует',expired:'Срок истёк',declined:'Отклонена'}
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
   <small>Пилотная активация без списания денег. Срок начнётся сразу.</small><button class="primary" value="passactivate">Активировать абонемент</button>`:''
  return `<article class="panel stack"><div class="between"><h3>Заявка №${r.id} · ${esc(r.title)}</h3><strong>${labels[r.state]}</strong></div>
   <p>${esc(r.terms)}</p><strong>${money(r.price)} · ${r.days} дн.</strong>
   ${r.ends?'<p>Срок доступа до '+new Date(r.ends).toLocaleString('ru-RU')+' (местное время)</p>':''}
   ${r.books.length?'<div><b>Книги абонемента</b><ul>'+r.books.map(b=>'<li>'+(!staff&&r.state==='active'?link('book/'+b.book,esc(b.title)):esc(b.title))+'</li>').join('')+'</ul></div>':''}
   ${fields?`<form class="passform stack" data-id="${r.id}" data-revision="${r.revision}">${fields}</form>`:''}</article>`
 }).join('')
}
export async function submitPass(form,data,action){
 await api(action,{id:Number(form.dataset.id),revision:Number(form.dataset.revision),books:new FormData(form).getAll('book').map(Number),price:Math.round(Number(data.price)*100),days:Number(data.days),accept:data.accept==='on'})
 toast(action==='passactivate'?'Абонемент активирован':action==='passquote'?'Условия отправлены читателю':'Заявка отклонена')
}
