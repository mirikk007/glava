import {$,S,api,esc,btn,dialog,table,money,option,toast} from './ui.js'

const allowed=right=>S.me?.permissions.includes(right)
const action=(name,title,id='',style='secondary')=>btn('promotion',title,style,'',name+':'+id)

export function promotions(){
 const canCreate=allowed('promo.own')||allowed('promo.prepare')
 const labels={pending:'На согласовании',active:'Действует',stopped:'Остановлена'}
 return `<div class="between"><p class="muted">Возврат восстанавливает доступный бюджет акции.</p>${canCreate?action('new','Создать акцию','','primary'):''}</div>
 ${table(['Книга','Условие','Использовано из бюджета','До','Статус','Действия'],(S.promotions||[]).map(p=>{
  const expired=p.expires<=Date.now()
  const status=p.state==='stopped'?labels.stopped:expired?'Истекла':labels[p.state]
  const approve=allowed('promo.approve')&&p.state==='pending'&&!expired&&p.issuer!==S.me.id
  return [esc(p.title||'Книга №'+p.book),p.percent+'% · '+(p.code?' <b>'+esc(p.code)+'</b>':'автоматически'),
   money(p.used)+' из '+money(p.budget),new Date(p.expires).toLocaleString('ru-RU'),
   status,p.state==='stopped'||expired?'—':(approve?action('approve','Согласовать',p.id):'')+action('stop','Остановить',p.id,'text')]
 }))}`
}

export function promotionDialog(kind,id){
 if(kind==='approve'||kind==='stop'){
  const p=S.promotions.find(row=>row.id===id)
  if(!p)return
  const approve=kind==='approve'
  dialog(approve?'Согласовать акцию?':'Остановить акцию?',`<p>${esc(p.title)} · скидка ${p.percent}% · бюджет ${money(p.budget)}</p>
   <form id="promotionform" data-action="${approve?'approvepromo':'stoppromo'}" data-id="${id}">
   <button class="primary">${approve?'Согласовать':'Остановить'}</button></form>`)
  return
 }
 const options=S.books.filter(b=>b.price&&!b.hidden&&(!allowed('promo.own')||b.owner===S.me.id))
 if(!options.length)return dialog('Создать акцию','<p>Для акции нужна опубликованная платная книга.</p>')
 dialog('Создать акцию',`<form class="stack" id="promotionform" data-action="createpromo">
  <label>Книга<select name="book" required>${options.map(b=>option(b.id,'',b.title)).join('')}</select></label>
  <div class="pair"><label>Скидка, %<input type="number" name="percent" min="1" max="90" required></label>
  <label>Бюджет скидок, ₽<input type="number" name="budget" min="1" max="10000000" step=".01" required></label></div>
  <label>Действует до<input type="datetime-local" name="expires" required></label>
  <label>Промокод<input name="code" maxlength="24" pattern="[A-Za-z0-9\\-]{4,24}" autocomplete="off" placeholder="Например, KNIGA20"></label>
  <small>Если оставить поле пустым, скидка применится автоматически.</small>
  <p class="muted">${allowed('promo.own')?'Начисление автору составит 70% от цены после скидки.':'Начисление автору составит 70% от полной цены. Акцию должен согласовать контролёр.'}</p>
  <button class="primary">${allowed('promo.own')?'Запустить':'Передать на согласование'}</button>
 </form>`)
}

export async function submitPromotion(form,data){
 const actionName=form.dataset.action
 const id=actionName==='createpromo'?Number(data.book):Number(form.dataset.id)
 await api(actionName,{id,percent:Number(data.percent),budget:Math.round(Number(data.budget)*100),
  code:data.code,expires:new Date(data.expires).getTime()})
 toast({createpromo:'Акция создана',stoppromo:'Акция остановлена',approvepromo:'Акция запущена'}[actionName])
}
