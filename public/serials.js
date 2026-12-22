import {$,S,api,esc,btn,dialog,table,toast} from './ui.js'

export const dateTime=n=>new Date(n).toLocaleString('ru-RU',{dateStyle:'medium',timeStyle:'short'})
const labels={writing:'В процессе',late:'Срок нарушен',complete:'Завершена',stopped:'Остановлена'}
export const salePaused=b=>['late','stopped'].includes(b?.schedule?.state)
export const dateInput=n=>{
 if(!n)return ''
 const local=new Date(n)
 return new Date(n-local.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
export function serialDetails(s,owned=false){
 if(!s)return ''
 const {state,next_due,finish_due}=s
 if(state==='complete')return '<p class="muted">Книга завершена. Все главы опубликованы.</p>'
 if(state==='stopped')return '<p class="notice">Публикация остановлена.'+(owned?' Состояние возврата видно в истории покупок.':'')+'</p>'
 return `<div class="notice"><strong>${labels[state]}</strong>
 <p>Следующая глава до ${dateTime(next_due)}<br>Завершение до ${dateTime(finish_due)}</p>
 ${state==='late'?'Продажи приостановлены. Купившие сохраняют доступ к опубликованным главам.':owned?'Новые главы входят в покупку.':'Разовая оплата за опубликованные и будущие главы. При остановке публикации оформляется полный возврат.'}</div>`
}
export function scheduleFields(b,s){
 const locked=s?.state==='complete'||s?.state==='stopped'
 if(locked)return serialDetails(s)
 const writing=b.format==='writing'
 const started=!!s
 return `<label>Формат<select name="format">
  <option value="complete" ${writing?'':'selected'}>${started?'Завершить книгу':'Готовая книга'}</option>
  <option value="writing" ${writing?'selected':''}>В процессе написания</option>
 </select></label>
 <div id="serialdates" class="stack" ${writing?'':'hidden'}>
 <label>Следующая глава до<input name="nextDue" type="datetime-local" value="${dateInput(b.nextDue||s?.next_due)}"></label>
 <label>Завершение до<input name="finishDue" type="datetime-local" value="${dateInput(s?.finish_due||b.finishDue)}" ${started?'readonly':''}></label>
 <small>70% начисляются с продажи по действующим условиям. Начисления за доступ к книге в процессе резервируются до завершения.</small>
 ${started?'<small>Добавляйте главы в конец. Срок завершения меняет специалист по правам.</small>':''}
 </div>`
}
document.addEventListener('change',e=>{
 if(e.target.matches('#editor [name=format]'))$('#serialdates').hidden=e.target.value!=='writing'
})

export function serialDesk(){
 return '<h3>График публикаций</h3>'+table(['Книга','Следующая глава','Завершение','Состояние','Действия'],S.serials.map(s=>[
  esc(s.title)+'<small>'+esc(s.author)+'</small>',dateTime(s.next_due),dateTime(s.finish_due),labels[s.state],
  s.state==='late'?btn('serial','Рассмотреть дело №'+s.case_id,'secondary','',s.book):'—'
 ]))+'<h3>Дела о просрочке</h3>'+table(['Дело','Книга','Срок решения','Решение'],S.serialCases.map(c=>[
  '№'+c.id,esc(c.title)+'<small>'+esc(c.details)+'</small>',dateTime(c.due),c.state==='open'?'Открыто':esc(c.decision)
 ]))
}
export function serialDialog(id){
 const s=S.serials.find(r=>r.book===id)
 if(!s||s.state!=='late')return
 dialog('Дело №'+s.case_id,`<p>${esc(s.details)}</p>
 <form id="serialform" class="stack" data-book="${s.book}" data-revision="${s.revision}">
 <label>Основание решения<textarea required name="reason" minlength="3" maxlength="600"></textarea></label>
 <div class="pair"><label>Новый срок главы<input type="datetime-local" name="next"></label>
 <label>Новый срок завершения<input type="datetime-local" name="finish"></label></div>
 <div class="row"><button name="decision" value="extend" class="primary">Утвердить график</button>
 <button name="decision" value="stop" class="secondary">Остановить и начать возвраты</button></div>
 </form>`)
}
export async function submitSerial(form,data,decision){
 const stop=decision==='stop'
 if(stop&&!confirm('Остановить публикацию и передать оплаченные заказы на возврат?'))return false
 await api(stop?'stopserial':'extendserial',{
  id:Number(form.dataset.book),revision:Number(form.dataset.revision),reason:data.reason,
  nextDue:new Date(data.next).getTime(),finishDue:new Date(data.finish).getTime()
 })
 toast(stop?'Продажи остановлены. Возвраты переданы финансисту.':'График обновлён')
 return true
}
