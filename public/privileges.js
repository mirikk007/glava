import {locale as formatLocale,t as tr,htmlText as trHtml} from './locale.js'
import {$,api,S,legacyPortal,esc,empty,link,money,toast,btn,icon,cover,dialog,getBook,option,table} from './ui.js'

const offers={
 sponsored:[tr("Хит продаж"),'Star',tr("Значок над обложкой и размещение в подборке «Хиты». Читатели увидят пометку «Реклама». Счётчик продаж не меняется.")],
 boost:[tr("Поднять карточку"),'ArrowRight',tr("Книга появится выше обычных карточек на витрине и в каталоге при стандартной сортировке.")],
 banner:[tr("Баннер на главной"),'LayoutGrid',tr("Отдельный слайд в карусели. Редакция оформит баннер и выберет обложку. Семь дней показа начнутся после запуска.")]
}
const title=kind=>kind==='hit'?tr("Хит продаж"):offers[kind][0]
const stamp=n=>new Date(n).toLocaleString(formatLocale(),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})
const status=o=>o.paused?tr("Приостановлено до достижения порога"):o.state==='pending'?tr("Ждёт оформления"):o.state==='refunded'?tr("Тестовый возврат"):o.ends>Date.now()?`${tr("Действует до")} `+stamp(o.ends):tr("Завершено")
const active=o=>o.state==='pending'||o.state!=='refunded'&&o.ends>Date.now()
let selected
export async function privilegesPage(){
 const info=await api('privilegelist')
 const legacy=!info.plans.banner
 const {plans,books,orders}=info
 const available=books.filter(b=>b.eligible)
 const book=available.find(b=>b.id===selected)||available[0]
 const canBuy=S.me.permissions.includes('book.sell')
 const warning=!canBuy?tr("Для заказа нужен действующий допуск к продажам."):info.salesOpen===false?tr("Оплата временно приостановлена."):''
 const current=book&&getBook(book.id)
 for(const order of orders)if(order.kind==='hit'&&order.ends>Date.now()&&books.find(b=>b.id===order.book)?.sales<info.minimumSales)order.paused=true
 return `<section class="privileges"><div class="between"><h2>${trHtml("Привилегии")}</h2><span class="muted">${trHtml("Тестовая оплата · Без автопродления")}</span></div>
 ${legacy?legacyPortal('author','studio/privileges'):''}
 ${book?`<div class="promo-book">${cover(current)}<div><label>${trHtml("Продвигаемая книга")}<select id="privilege-book">${available.map(b=>option(b.id,book.id,b.title)).join('')}</select></label>
 <small>${esc(tr(current.genre))} ${trHtml("· Покупателей за 30 дней:")} ${book.sales}</small></div>${link('book/'+book.id,tr("На витрине"),'text','ArrowRight')}</div>`:legacy?'':empty(tr("Для продвижения опубликуйте книгу на витрине"))}
 ${warning?'<p class="notice">'+warning+'</p>':''}
 <div class="offer-grid">${Object.entries(offers).filter(([kind])=>!legacy||kind==='boost').map(([kind,[name,glyph,description]])=>{
 const order=orders.find(o=>o.book===book?.id&&(o.kind===kind||kind==='sponsored'&&o.kind==='hit')&&active(o))
 return `<article class="offer-card"><span class="offer-icon">${icon(glyph,23)}</span><h3>${name}</h3><p>${description}</p>
 <div class="offer-price">${money(order?.amount??plans[kind])}<small> ${trHtml("/ 7 дней")}</small></div>
 ${order?`<strong class="offer-state">${status(order)}</strong>`:!book?link('studio/books',tr("К моим книгам"),'secondary'):warning?`<small>${trHtml("Покупка недоступна")}</small>`:btn('privilege',kind==='banner'?tr("Заказать баннер"):tr("Купить"),'primary','',book.id+':'+kind)}
 </article>`
 }).join('')}</div>
 ${book&&book.sales>=info.minimumSales&&!warning&&!orders.some(o=>o.book===book.id&&['hit','sponsored'].includes(o.kind)&&active(o))?`<div class="between panel"><span>${trHtml("Подтверждённые продажи ·")} ${book.sales} ${trHtml("покупателей за 30 дней")}</span>${btn('privilege',`${tr("Хит продаж без пометки «Реклама» ·")} `+money(plans.hit),'secondary','Star',book.id+':hit')}</div>`:''}
 ${orders.length?`<h3>${trHtml("История заказов")}</h3>${table([tr("Заказ"),tr("Книга"),tr("Сумма"),tr("Статус")],orders.map(o=>['№'+o.id+' · '+title(o.kind),esc(books.find(b=>b.id===o.book)?.title||'№'+o.book),money(o.amount),status(o)+(o.reason?'<small>'+esc(o.reason)+'</small>':'')]))}`:''}</section>`
}

export async function privilegeDialog(id,kind){
 const {plans,books}=await api('privilegelist')
 const book=books.find(b=>b.id===id&&b.eligible)
 if(!book)throw Error(tr("Выберите книгу на витрине"))
 dialog(tr("Подтверждение заказа"),`<form class="privilege-form stack" data-book="${id}" data-kind="${kind}" data-amount="${plans[kind]}" data-request="${crypto.randomUUID()}">
 <div class="promo-book">${cover(getBook(id))}<div><b>${esc(book.title)}</b><small>${title(kind)} ${trHtml("· 7 дней")}</small></div></div>
 <p>${kind==='hit'?tr("Значок доступен при 10 покупателях за последние 30 дней. Если их станет меньше, показ приостановится."):offers[kind][2]}</p>
 <label class="row"><input name="accept" type="checkbox" required> ${trHtml("Подтверждаю тестовую оплату без списания денег")}</label>
 <button class="primary">${icon('CreditCard')} ${trHtml("Оплатить")} ${money(plans[kind])}</button></form>`)
}
export async function submitPrivilege(form){
 const {book,kind,amount,request}=form.dataset
 if(!form.elements.accept.checked)throw Error(tr("Подтвердите тестовую оплату"))
 const order=await api('privilegebuy',{id:Number(book),kind,amount:Number(amount),request,test:true})
 toast(tr("Заказ №")+order.id+(kind==='banner'?` ${tr("передан редакции")}`:` ${tr("· привилегия подключена")}`))
}

export async function bannerDesk(){
 const rows=await api('bannerqueue')
 return `<p class="muted">${trHtml("Оплаченные баннеры. Срок показа начинается с публикации в карусели.")}</p>`+table([tr("Книга"),tr("Оплата"),tr("Статус"),tr("Действия")],rows.map(o=>[
  '<b>'+esc(o.title||tr("Книга №")+o.book)+'</b><small>'+esc(o.author)+' · №'+o.id+'</small>',
  money(o.amount)+'<small>'+stamp(o.created)+'</small>',status(o)+(o.reason?'<small>'+esc(o.reason)+'</small>':''),
  '<div class="row">'+(o.state==='pending'&&getBook(o.book)?btn('bannerdesign',tr("Оформить"),'primary','',o.id):'')+(active(o)?btn('bannerrefund',tr("Вернуть оплату"),'text','',o.id):'—')+'</div>'
 ]))
}
export function bannerVisual(book,photo,image){
 const scene=photo==='woman'||photo==='man'?'<img class="aqua-photo" alt="" src="/reader-'+photo+'.webp">':''
 return `<div class="aqua-art" aria-hidden="true">${scene}<div class="aqua-ripple"></div>${cover({...book,cover:image||book.cover})}</div>`
}
export async function bannerDialog(id,refund){
 const row=(await api('bannerqueue')).find(r=>r.id===id)
 if(!row||!active(row))throw Error(tr("Заявка закрыта"))
 const book=getBook(row.book)
 if(refund){
  dialog(tr("Возврат за баннер №")+id,`<form class="banner-form stack" data-id="${id}" data-decision="refund"><p>${esc(row.title)} · ${money(row.amount)}</p>
   <label>${trHtml("Причина для автора")}<textarea name="reason" minlength="3" maxlength="300" required></textarea></label>
   <button class="primary">${trHtml("Подтвердить тестовый возврат")}</button></form>`)
  return
 }
 if(!book)throw Error(tr("Книга недоступна"))
 dialog(tr("Оформление баннера"),`<form class="banner-form stack" data-id="${id}" data-decision="publish">
 <div class="aqua-preview"></div>
 <label>${trHtml("Фотография для фона")}<select name="photo"><option value="none">${trHtml("Без фотографии")}</option><option value="woman">${trHtml("Читательница")}</option><option value="man">${trHtml("Читатель")}</option></select></label>
 <label>${trHtml("Обложка")}<select name="source"><option value="book" ${book.cover?'':'disabled'}>${trHtml("Из карточки книги")}</option><option value="custom">${trHtml("Загрузить другую")}</option></select></label>
 <label class="ad-upload" hidden>${trHtml("Обложка баннера · JPG или PNG до 8 МБ · Кадрирование 2:3")}<input type="file" name="upload" accept="image/png,image/jpeg"></label>
 <label>${trHtml("Описание")}<textarea name="caption" required maxlength="160">${esc(book.description.slice(0,160))}</textarea></label>
 <button class="primary">${trHtml("Запустить на 7 дней")}</button></form>`,true)
 const form=$('.banner-form'),fields=form.elements
 const preview=()=>{
  const custom=fields.source.value==='custom'
  fields.upload.required=custom
  form.querySelector('.ad-upload').hidden=!custom
  form.querySelector('.aqua-preview').innerHTML=`<div><b>${esc(book.title)}</b><p>${esc(fields.caption.value)}</p></div>${bannerVisual(book,fields.photo.value,custom&&form.picture)}`
 }
 form.addEventListener('input',preview)
 fields.upload.addEventListener('change',async()=>{
  const file=fields.upload.files[0]
  form.picture=null
  preview()
  $('#modal .error').textContent=''
  if(!file)return
  try{
   if(file.size>8388608||!['image/jpeg','image/png'].includes(file.type))throw Error(tr("Используйте JPG или PNG до 8 МБ"))
   const bitmap=await createImageBitmap(file)
   const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
   canvas.width=540;canvas.height=810
   const scale=Math.max(540/bitmap.width,810/bitmap.height)
   ctx.fillStyle='#fff';ctx.fillRect(0,0,540,810)
   ctx.drawImage(bitmap,(540-bitmap.width*scale)/2,(810-bitmap.height*scale)/2,bitmap.width*scale,bitmap.height*scale)
   bitmap.close()
   if(fields.upload.files[0]!==file)return
   form.picture=canvas.toDataURL('image/jpeg',.87)
   preview()
  }catch(e){if(form.isConnected)$('#modal .error').textContent=tr("Не удалось прочитать обложку. Нужен JPG или PNG до 8 МБ.")}
 })
 preview()
}
export async function submitBanner(form,data){
 const {decision,id}=form.dataset
 const image=data.source==='custom'?form.picture:null
 if(data.source==='custom'&&!image)throw Error(tr("Проверьте загруженную обложку и дождитесь предпросмотра"))
 await api('bannerdecide',{id:Number(id),decision,image,photo:data.photo,caption:data.caption,reason:data.reason})
 toast(decision==='refund'?tr("Тестовый платёж возвращён"):tr("Баннер добавлен в карусель"))
}
document.addEventListener('change',async e=>{
 if(e.target.id!=='privilege-book')return
 selected=Number(e.target.value)
 const section=e.target.closest('.privileges')
 try{const html=await privilegesPage();if(section.isConnected)section.outerHTML=html}catch(err){toast(err.message)}
})
