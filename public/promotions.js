import {locale as formatLocale,t as tr,htmlText as trHtml} from './locale.js'
import {$,S,api,esc,btn,dialog,table,money,option,toast} from './ui.js'

const allowed=right=>S.me?.permissions.includes(right)
const action=(name,title,id='',style='secondary')=>btn('promotion',title,style,'',name+':'+id)

export function promotions(){
 const canCreate=allowed('promo.own')||allowed('promo.prepare')
 const labels={pending:tr("На согласовании"),active:tr("Действует"),stopped:tr("Остановлена")}
 return `<div class="between"><p class="muted">${trHtml("Возврат восстанавливает доступный бюджет акции.")}</p>${canCreate?action('new',tr("Создать акцию"),'','primary'):''}</div>
 ${table([tr("Книга"),tr("Условие"),tr("Использовано из бюджета"),tr("До"),tr("Статус"),tr("Действия")],(S.promotions||[]).map(p=>{
  const expired=p.expires<=Date.now()
  const status=p.state==='stopped'?labels.stopped:expired?tr("Истекла"):labels[p.state]
  const approve=allowed('promo.approve')&&p.state==='pending'&&!expired&&p.issuer!==S.me.id
  return [esc(p.title||tr("Книга №")+p.book),p.percent+'% · '+(p.code?' <b>'+esc(p.code)+'</b>':tr("автоматически")),
   money(p.used)+` ${tr("из")} `+money(p.budget),new Date(p.expires).toLocaleString(formatLocale()),
   status,p.state==='stopped'||expired?'—':(approve?action('approve',tr("Согласовать"),p.id):'')+action('stop',tr("Остановить"),p.id,'text')]
 }))}`
}

export function promotionDialog(kind,id){
 if(kind==='approve'||kind==='stop'){
  const p=S.promotions.find(row=>row.id===id)
  if(!p)return
  const approve=kind==='approve'
  dialog(approve?tr("Согласовать акцию?"):tr("Остановить акцию?"),`<p>${esc(p.title)} ${trHtml("· скидка")} ${p.percent}${trHtml("% · бюджет")} ${money(p.budget)}</p>
   <form id="promotionform" data-action="${approve?'approvepromo':'stoppromo'}" data-id="${id}">
   <button class="primary">${approve?tr("Согласовать"):tr("Остановить")}</button></form>`)
  return
 }
 const options=S.books.filter(b=>b.price&&!b.hidden&&(!allowed('promo.own')||b.owner===S.me.id))
 if(!options.length)return dialog(tr("Создать акцию"),`<p>${trHtml("Для акции нужна опубликованная платная книга.")}</p>`)
 dialog(tr("Создать акцию"),`<form class="stack" id="promotionform" data-action="createpromo">
  <label>${trHtml("Книга")}<select name="book" required>${options.map(b=>option(b.id,'',b.title)).join('')}</select></label>
  <div class="pair"><label>${trHtml("Скидка, %")}<input type="number" name="percent" min="1" max="90" required></label>
  <label>${trHtml("Бюджет скидок, сум")}<input type="number" name="budget" min="1" max="1460000000" step=".01" required></label></div>
  <label>${trHtml("Действует до")}<input type="datetime-local" name="expires" required></label>
  <label>${trHtml("Промокод")}<input name="code" maxlength="24" pattern="[A-Za-z0-9\\-]{4,24}" autocomplete="off" placeholder="${trHtml("Например, KNIGA20")}"></label>
  <small>${trHtml("Если оставить поле пустым, скидка применится автоматически.")}</small>
  <p class="muted">${allowed('promo.own')?tr("Начисление автору составит 70% от цены после скидки."):tr("Начисление автору составит 70% от полной цены. Акцию должен согласовать контролёр.")}</p>
  <button class="primary">${allowed('promo.own')?tr("Запустить"):tr("Передать на согласование")}</button>
 </form>`)
}

export async function submitPromotion(form,data){
 const actionName=form.dataset.action
 const id=actionName==='createpromo'?Number(data.book):Number(form.dataset.id)
 await api(actionName,{id,percent:Number(data.percent),budget:Math.round(Number(data.budget)*100),
  code:data.code,expires:new Date(data.expires).getTime()})
 toast({createpromo:tr("Акция создана"),stoppromo:tr("Акция остановлена"),approvepromo:tr("Акция запущена")}[actionName])
}
