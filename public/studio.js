import {bookLanguages} from './ui.js'
import {t as tr,htmlText as trHtml,t} from './locale.js'
import {postalPage,sum} from './postal.js'
import {scheduleFields,serialDetails} from './serials.js'
import {privilegesPage} from './privileges.js'
import {promotions} from './promotions.js'
import {$,S,legacyPortal,esc,icon,btn,link,cover,writerAvatar,empty,option,genres,dialog,pageTitle,table,tabs,badge,date,money,api,toast,go,stats,error} from './ui.js'
import {importDocx} from './docx.js'
function confirmEdit(title,message,action){
 return new Promise(resolve=>{
  dialog(title,`<p class="edit-question">${esc(message)}</p><div class="row edit-decision">
   ${btn('close',tr("Отмена"),'secondary')}<button type="button" class="primary" data-accept>${esc(action)}</button></div>`)
  const modal=$('#modal')
  let accepted=false
  modal.querySelector('[data-accept]').onclick=()=>{accepted=true;modal.close()}
  modal.addEventListener('close',()=>resolve(accepted),{once:true})
 })
}
export async function deleteDraft(id){
 const book=S.mine.find(item=>item.id===id)
 if(!book||book.live||book.state!=='draft')return false
 const accepted=await confirmEdit(tr('Удалить черновик'),book.title||tr('Без названия'),tr('Удалить'))
 if(!accepted)return false
 await api('deletedraft',{id,version:book.version})
 return true
}
function salesPanel(){
 const live=S.mine.find(b=>b.live&&!b.hidden&&b.price)
 const next=live?link('book/'+live.id,tr("Открыть карточку книги"),'secondary','BookOpen'):S.mine.length?link('studio/books',tr("К моим книгам"),'secondary','BookMarked'):link('edit/new',tr("Добавить книгу"),'primary','Plus')
 return `<section class="sales-empty">${icon('ChartNoAxesCombined',30)}<h2>${trHtml("Продаж пока нет")}</h2>
 <p>${trHtml("После первой покупки здесь появятся сумма заказа, скидка, ваше вознаграждение и статус возврата.")}</p>
 <p>${live?tr("Откройте карточку опубликованной книги и поделитесь ссылкой с читателями."):tr("Чтобы начать продажи, укажите цену книги и отправьте её на проверку.")}</p>${next}</section>`
}
const royalties=()=>!S.sales.length?salesPanel():table([tr("Продажа"),tr("Название"),tr("Оплачено"),tr("Скидка"),tr("База"),tr("Автору"),tr("Статус")],S.sales.map(s=>['№'+s.id+' · '+date(s.created),esc(s.title),money(s.amount),s.discount?money(s.discount)+' · '+(s.funding==='platform'?tr("площадка"):tr("автор")):'—',money(s.funding==='platform'?s.list_amount:s.amount),money(s.state==='refunded'?0:s.royalty),badge(s.state)]))
export async function studio(tab='books'){
 pageTitle(tr("Кабинет автора"))
 if(S.me.role!=='author')return `<div class="writer"><div><h1>${trHtml("Станьте автором")}</h1><p>${trHtml("Соберите книгу из глав, загрузите обложку и отправьте рукопись в редакцию.")}</p><div class="row">${S.me.role==='reader'&&S.me.id>4?btn('become',tr("Создать профиль автора"),'primary'):''}${S.demos?btn('demo',tr("Открыть демо автора"),'secondary','Feather',2):''}</div></div></div>`
 const list=S.mine.map(b=>`<div class="bookrow">${cover(b)}<div class="grow"><div class="row">${badge(b.state)} ${b.hidden?tr("Скрыта с витрины"):''}</div>
 <h3>${esc(b.title)||tr("Без названия")}</h3><p class="studio-excerpt">${esc(b.description)}</p><span class="muted">${esc(tr(b.genre))} ${trHtml("· Глав:")} ${b.chapters.length}${b.votes?` · ★ ${b.rating.toFixed(1).replace(".",",")} (${b.votes})`:""} · ${b.price?money(b.price*100):tr("Бесплатно")}</span>
 ${b.physical?`<p>${trHtml("Печатное издание ·")} `+sum(b.physical.price)+'</p>':''}
 ${b.schedule?serialDetails(b.schedule,true):''}
 ${b.note?'<p class="notice">'+esc(b.note)+'</p>':''}</div>
 <div class="row">${b.live&&!b.hidden?link('book/'+b.id,tr("На витрине"),'text'):''}${link('edit/'+b.id,b.state==='pending'?tr("Посмотреть"):tr("Редактировать"),'secondary',b.state==='pending'?'Eye':'Pencil')}${S.canDeleteDraft&&!b.live&&b.state==='draft'?btn('deletedraft',tr('Удалить черновик'),'text','Trash2',b.id):''}</div></div>`).join('')
 const withdraw=`${S.reserve?`<p class="notice">${trHtml("В резерве до завершения книг")} `+money(S.reserve)+'</p>':''}<p class="notice">${trHtml("Тестовые выплаты. Суммы в открытых заявках уже вычтены из доступного баланса.")}</p>${S.available>0?btn('withdraw',`${tr("Запросить")} `+money(S.available),'primary','Wallet'):''}
 ${table([tr("Заявка"),tr("Дата"),tr("Сумма"),tr("Статус")],S.payouts.map(p=>['№'+p.id,date(p.created),money(p.amount),badge(p.state)]))}`
 const brand=S.brand||{}
 const theme=`<section class="workspace-hero author-hero"><img class="author-banner" src="${esc(brand.banner||'/hero.webp')}" alt="">
 <div><div class="author-identity">${writerAvatar(S.me.id,'author-logo',brand.logo)}<div><p class="eyebrow">${trHtml("Кабинет автора")}</p>
 <h1>${esc(S.me.name)}</h1></div></div><div class="row">${link('edit/new',tr("Добавить книгу"),'primary','Plus')}${link('studio/profile',tr('Оформление профиля'),'secondary','Settings')}</div></div></section>`
 const artwork=`<form id="author-artwork" class="panel stack"><h2>${trHtml('Баннер и логотип')}</h2>
 <label>${trHtml('Баннер')}<input name="banner" type="file" accept="image/jpeg,image/png,image/webp"></label>
 ${brand.banner?`<label class="row"><input name="remove_banner" type="checkbox">${trHtml('Удалить баннер')}</label>`:''}
 <label>${trHtml('Логотип')}<input name="logo" type="file" accept="image/jpeg,image/png,image/webp"></label>
 ${brand.logo?`<label class="row"><input name="remove_logo" type="checkbox">${trHtml('Удалить логотип')}</label>`:''}
 <button class="primary">${trHtml('Сохранить оформление')}</button></form>`
 return `<div class="author-home">${theme}
 ${tab==='privileges'?'':`<p class="metrics-caption">${trHtml("Продажи за всё время без возвратов · Баланс на сегодня")}</p>`+stats([[S.mine.filter(b=>b.live&&!b.hidden).length,tr("На витрине"),'BookOpen'],[S.sales.filter(s=>s.state!=='refunded').length,tr("Продано"),'ShoppingBag'],[money(S.balance),tr("Баланс"),'Wallet'],[money(S.available),tr("Доступно к выплате"),'CreditCard'],[S.readers??'—',tr("Читатели"),'Users']])}
 ${tab==='sales'?'<p class="metrics-caption">'+(S.readers==null?tr("Счётчик читателей недоступен на этой версии сервера."):tr("Читатели — уникальные аккаунты с сохранённым прогрессом по вашим книгам, включая бесплатные фрагменты."))+'</p>':''}
 ${!S.me.verified?`<div class="notice">${trHtml("Для платных книг необходим допуск специалиста по правам. Бесплатные публикации доступны сразу.")} ${esc(S.me.license_note)} <div class="row">${S.myCases.some(c=>c.kind==='license'&&c.state==='open')?tr("Заявка рассматривается"):btn('desk',tr("Подать заявку"),'text','','license')} ${link('account/cases',tr("Мои дела"),'text')}</div></div>`:''}
 ${tabs('studio',[['books',tr("Мои книги")],['sales',tr("Продажи")],['postal',tr("Почтовые заказы")],['payouts',tr("Выплаты")],['privileges',t('Привилегии')],['profile',tr("Профиль автора")],...(S.promotions&&(S.me.verified||S.promotions.length)?[['promos',tr("Акции")]]:[])],tab)}
 ${tab==='privileges'?await privilegesPage():tab==='promos'?promotions():tab==='books'?(list?`<div class="manuscript-tools"><h2>${trHtml('Мои книги')} <span>${S.mine.length}</span></h2>
 <label>${icon('Search',18)}<input type="search" id="manuscript-search" placeholder="${trHtml('Поиск по названию')}" aria-label="${trHtml('Поиск по названию')}"></label></div>
 <div class="manuscripts">${list}<p role="status" hidden>${trHtml('Ничего не найдено')}</p></div>`:empty(tr("Здесь появятся ваши книги"),tr("Нажмите «Добавить книгу», чтобы начать."))):tab==='sales'?royalties():tab==='postal'?await postalPage(true):tab==='payouts'?withdraw:`<div class="author-profile-grid"><div class="panel"><h2>${esc(S.me.name)}</h2><form class="stack" id="profile"><label>${trHtml("Псевдоним")}<input name="name" value="${esc(S.me.name)}" required maxlength="100"></label><label>${trHtml('Описание автора от 150 символов')}<textarea name="bio" minlength="150" maxlength="800" rows="4" required>${esc(S.me.bio)}</textarea></label><button class="primary">${trHtml("Сохранить описание")}</button></form><p>${S.me.verified?tr("Продажи разрешены"):tr("Ожидается допуск к продажам")}</p></div>${artwork}</div>`}</div>`
}
let draft,timer,saving,locked
export async function leaveEditor(){
 clearTimeout(timer)
 if(saving)await saving
 if(draft?.dirty&&!locked){
  await persist()
  if(draft?.dirty)throw Error(tr('Не сохранено'))
 }
 draft=null
}
addEventListener('beforeunload',e=>{
 if(!locked&&(draft?.dirty||saving)){e.preventDefault();e.returnValue=true}
})
function cardFields(b){
 const primary=b.language||'ru'
 return Object.entries(bookLanguages).map(([code,name])=>{
  const v=code===primary?b:b.localized?.[code]
  const suffix=code===primary?'':'_'+code
  return `<div class="card-language stack" data-card-language="${code}"><strong>${name}</strong>
   <label>${trHtml('Название')}<input lang="${code}" name="title${suffix}" maxlength="150" value="${esc(v?.title)}"></label>
   <label>${trHtml('Аннотация')}<textarea lang="${code}" name="description${suffix}" maxlength="3000">${esc(v?.description)}</textarea></label></div>`
 }).join('')
}
function translations(c){
 if(!S.bookLanguages)return ''
 const primary=$('#editor [name=language]')?.value||draft.data.language||'ru'
 return Object.entries(bookLanguages).map(([code,name])=>{
  const v=c.translations?.[code]
  return `<details data-translation="${code}" ${primary===code?'hidden':''}><summary>${trHtml('Перевод')} · ${name}</summary>
   <input lang="${code}" aria-label="${trHtml('Заголовок главы')} · ${name}" placeholder="${trHtml('Заголовок главы')}" maxlength="160" value="${esc(v?.title)}">
   <textarea lang="${code}" aria-label="${trHtml('Текст главы')} · ${name}" placeholder="${trHtml('Текст главы')}" maxlength="300000">${esc(v?.text)}</textarea></details>`
 }).join('')
}
function collectTranslations(el){
 return Object.fromEntries([...el.querySelectorAll('[data-translation]:not([hidden])')].map(node=>[
  node.dataset.translation,{title:node.querySelector('input').value,text:node.querySelector('textarea').value}
 ]).filter(([,v])=>v.title.trim()||v.text.trim()))
}
const chapter=c=>`<div class="chapteredit" data-key="${esc(c.key)}"><div class="between"><b>${trHtml("Глава")}</b><div class="row">${btn('up','↑','round','','',tr("Выше"))+btn('down','↓','round','','',tr("Ниже"))+btn('deletechapter','','round','Trash2','',tr("Удалить главу"))}</div></div><input aria-label="${trHtml("Заголовок главы")}" maxlength="160" placeholder="${trHtml("Заголовок главы")}" value="${esc(c.title)}"><textarea aria-label="${trHtml("Текст главы")}" maxlength="300000" placeholder="${trHtml("Напишите или вставьте текст главы…")}">${esc(c.text)}</textarea>${translations(c)}${c.scan?`<img class="scanpage" alt="${trHtml("Страница скана")}" src="`+esc(c.scan)+'">':''}</div>`
export async function edit(id){
 if(S.me.role!=='author')return studio()
 const r=id?await api('draft',{id}):{data:{genre:genres[0],price:0,age:'16+',chapters:[{title:tr('Глава 1')}]}}
 if(!location.hash.startsWith('#edit/'))return ''
 draft={...r,id};locked=r.state==='pending';pageTitle(tr("Редактор книги"))
 const b=r.data
 return `<div class="crumb">${link('studio',tr("Мои книги"),'plain','ArrowLeft')} <span id="status">${locked?tr("На проверке"):tr("Изменения сохраняются автоматически")}</span></div>
 <h1>${id?esc(b.title)||tr("Черновик"):tr("Новая книга")}</h1>${r.note?'<p class="notice">'+esc(r.note)+'</p>':''}
 <form id="editor"><fieldset ${locked?'disabled':''}><div class="editor">
 <aside class="stack panel"><div id="artwork">${cover(b)}</div><label class="secondary upload">${icon('Upload')} ${trHtml("Обложка")}<input id="cover" type="file" accept="image/jpeg,image/png"></label><small>${trHtml("JPG или PNG до 8 МБ, формат 2:3")}</small>
 <label>${trHtml(S.currency==='UZS'?"Цена, сум":"Цена, ₽")}<input type="number" name="price" value="${b.price}" min="0" max="${S.currency==='UZS'?14600000:100000}"></label>
 <small>${trHtml(S.currency==='UZS'?'Цены электронных книг и расчёты указаны в сумах.':'Электронная книга оплачивается в рублях. Пересчёт в сумы справочный. Печатная книга и доставка указаны в сумах.')}</small>
 <div id="estimate" class="notice">${estimate(b.price)}</div>
 ${!r.previous||r.schedule?scheduleFields(b,r.schedule):''}
 ${S.postage==null?legacyPortal('author','studio/books'):`<fieldset class="stack postal-edition"><legend>${trHtml("Печатное издание")}</legend>
  <label class="row"><input type="checkbox" name="physical" ${b.physical?'checked':''}> ${trHtml("Есть готовые экземпляры")}</label>
  <label>${trHtml("Цена экземпляра, сум")}<input type="number" name="physicalPrice" min="1" max="100000000" value="${b.physical?.price||''}"></label>
  <small>${trHtml("Доставка почтой оплачивается отдельно. Наличие подтверждает автор по каждому заказу.")}</small>
 </fieldset>`}
 <label>${trHtml("Возраст")}<select name="age">${['0+','6+','12+','16+'].map(a=>option(a,b.age)).join('')}</select></label>
 </aside>
 <div class="stack"><div class="stack panel"><h3>${trHtml("Карточка книги")}</h3>
 ${S.bookLanguages?`<small>${trHtml('Для публикации заполните название и аннотацию на всех трёх языках. Языки чтения зависят от текста глав.')}</small>`+cardFields(b):`<label>${trHtml("Название")}<input name="title" maxlength="150" value="${esc(b.title)}"></label><label>${trHtml("Аннотация")}<textarea name="description" maxlength="3000">${esc(b.description)}</textarea></label>`}
 <div class="pair"><label>${trHtml("Жанр")}<select name="genre">${genres.map(g=>option(g,b.genre,t(g))).join('')}</select></label><label>${trHtml("Название серии")}<input name="series" maxlength="100" value="${esc(b.series)}" placeholder="${trHtml("Необязательно")}"></label><label>${trHtml("Номер тома")}<input type="number" name="volume" min="1" max="9999" value="${esc(b.volume||'')}"></label></div>
 </div>
 <div class="panel stack"><div class="between"><h3>${trHtml("Файл книги")}</h3><label class="secondary upload">${icon('Upload',16)} DOCX / TXT<input id="txt" type="file" accept=".txt,.docx"></label></div><label>${trHtml("Формат издания")}<select name="edition">${option('text',b.edition||'text',tr("Текст для онлайн-чтения"))}${option('scan',b.edition,tr("Скан страниц"))}</select></label>
 <label class="secondary upload">${trHtml("Загрузить страницы JPG / PNG")}<input id="scanfiles" type="file" accept="image/jpeg,image/png" multiple></label>
 <small>${trHtml("Для платных книг доступно до 10% содержания. Для скана добавьте страницы в нужном порядке, минимум 10 для продажи. После одобрения новых глав мы уведомим читателей, которые подписались на их выход. Импорт добавляет простой текст в конец книги. В DOCX разделите главы стилем «Заголовок 1».")}</small>
 ${S.bookLanguages?`<label>${trHtml('Язык книги')}<select name="language" data-primary="${b.language||'ru'}">${Object.entries(bookLanguages).map(([code,name])=>option(code,b.language||'ru',name)).join('')}</select></label>
 <small>${trHtml('Добавьте перевод каждой главы для публикации на другом языке.')}</small>`:''}
 <div id="chapters">${b.chapters.map(chapter).join('')}</div>${btn('addchapter',tr("Добавить главу"),'secondary','Plus')}</div>
 ${locked?'':`<label class="row"><input type="checkbox" name="rights"> ${trHtml("Подтверждаю права на текст и обложку. Книга готова к публикации.")}</label>
 <div class="row">${btn('save',tr("Сохранить черновик"),'secondary','Save')+btn('submitbook',tr("На модерацию"),'primary','Send')}</div>`}</div></div></fieldset></form>`
}
const estimate=p=>Number(p)>0?`${tr("Вам 70% ·")} `+money(Number(p)*70)+` ${tr("с продажи")}`:tr("Бесплатная книга")
function collect(){
 const form=$('#editor'),data=Object.fromEntries(new FormData(form))
 if(S.bookLanguages){
  data.localized={}
  for(const lang of Object.keys(bookLanguages))if(lang!==data.language){
   data.localized[lang]={title:data['title_'+lang],description:data['description_'+lang]}
   delete data['title_'+lang]
   delete data['description_'+lang]
  }
 }
 return {...data,nextDue:new Date(data.nextDue).getTime()||0,finishDue:draft.schedule?.finish_due||new Date(data.finishDue).getTime()||0,cover:draft.data.cover,chapters:[...form.querySelectorAll('.chapteredit')].map(el=>({key:el.dataset.key,translations:collectTranslations(el),title:el.querySelector('input').value,text:el.querySelector('textarea').value,scan:el.querySelector('.scanpage')?.getAttribute('src')}))}
}
function clearIssues(form){
 for(const node of form.querySelectorAll('.field-issue'))node.remove()
 for(const field of form.querySelectorAll('[aria-invalid]')){
  field.removeAttribute('aria-invalid')
  field.removeAttribute('aria-describedby')
 }
}
function validateDraft(data,submit,manual,nodes){
 const form=$('#editor')
 clearIssues(form)
 const fields=form.elements
 const errors=new Map()
 function issue(field,message){
  if(!errors.has(field))errors.set(field,tr(message))
 }
 if(!draft.id&&!Object.values(data.localized||{}).some(v=>v.title.trim()||v.description.trim())&&!data.title.trim()&&!data.description.trim()&&!data.cover&&!data.chapters.some(c=>c.text.trim()||c.scan)){
  if(!submit&&!manual){
   draft.dirty=false
   $('#status').textContent=tr('Добавьте название, аннотацию или текст книги')
   return false
  }
  issue(fields.title,'Добавьте название, аннотацию или текст книги')
 }
 if(!fields.price.validity.valid)issue(fields.price,S.currency==='UZS'?'Допустимая цена от 0 до 14 600 000 сум':'Допустимая цена от 0 до 100 000 ₽')
 if(!fields.volume.validity.valid||data.volume&&!/^\d+$/.test(data.volume))
  issue(fields.volume,'Укажите серию и номер тома от 1 до 9999')
 if(data.volume&&!data.series.trim())issue(fields.series,'Укажите название серии')
 if(data.physical&&(!data.physicalPrice||!fields.physicalPrice.validity.valid))
  issue(fields.physicalPrice,'Укажите цену печатной книги в сумах')
 if(submit){
  for(const [lang,v] of Object.entries(data.localized||{})){
   if(!v.title.trim())issue(fields['title_'+lang],'Введите название книги')
   if(!v.description.trim())issue(fields['description_'+lang],'Добавьте аннотацию')
  }
  const variants=new Set(data.chapters.flatMap(c=>Object.keys(c.translations)))
  for(const lang of variants)data.chapters.forEach((c,i)=>{
   const v=c.translations[lang]
   if(v?.title.trim()&&v.text.trim())return
   const panel=nodes[i].querySelector(`[data-translation="${lang}"]`)
   panel.open=true
   issue(panel.querySelector(v?.title.trim()?'textarea':'input'),'Заполните перевод каждой главы')
  })
  if(!data.title.trim())issue(fields.title,'Введите название книги')
  if(!data.description.trim())issue(fields.description,'Добавьте аннотацию')
  const scan=data.edition==='scan'
  for(const [index,c] of data.chapters.entries()){
   if(!c.title.trim())issue(nodes[index].querySelector('input'),'Добавьте заголовок главы')
   if(scan&&!c.scan)issue(fields.edition,'Загрузите сканы страниц')
   if(!scan&&!c.text.trim())issue(nodes[index].querySelector('textarea'),'Добавьте текст главы')
  }
  if(!nodes.length||Number(data.price)>0&&nodes.length<(scan?10:2))
   issue(form.querySelector('[data-act=addchapter]'),!nodes.length?'Добавьте главу':scan?'Для платного скана нужно минимум 10 страниц. Скан публикуется целиком.':'Для продажи нужны минимум две главы')
  if(!data.rights)issue(fields.rights,'Подтвердите права на публикацию')
 }
 if(!errors.size)return true
 let index=0
 for(const [field,message] of errors){
  const hint=document.createElement('small')
  hint.id='field-issue-'+(++index)
  hint.className='field-issue'
  hint.textContent=message
  field.setAttribute('aria-invalid','true')
  field.setAttribute('aria-describedby',hint.id)
  const anchor=field.type==='checkbox'?field.closest('label'):field
  anchor.after(hint)
 }
 $('#status').textContent=tr('Не сохранено')
 if(manual){
  const first=form.querySelector('[aria-invalid]')
  first.focus({preventScroll:true})
  first.scrollIntoView({block:'center'})
 }
 return false
}
document.addEventListener('wheel',event=>{
 const field=document.activeElement
 if(field?.matches('#editor input[type=number]'))field.blur()
},{capture:true,passive:true})

async function persist(submit=false,manual=false){
 clearTimeout(timer)
 if(!draft||locked)return
 if(saving)await saving
 if(!draft||locked)return
 const nodes=[...document.querySelectorAll('.chapteredit')]
 const local=draft,data=collect()
 if(!validateDraft(data,submit,manual,nodes)){
  return
 }
 if(!manual&&!submit&&draft.state==='published'&&!local.dirty)return
 $('#status').textContent=tr("Сохраняем…")
 saving=api('save',{id:local.id,version:local.version,data,rights:!!data.rights,submit})
 try{
  const r=await saving
  if(local!==draft)return
  nodes.forEach((node,i)=>{node.dataset.key=r.keys[i];data.chapters[i].key=r.keys[i]})
  Object.assign(local,r)
  if(location.hash.startsWith('#edit/'))history.replaceState(null,'','#edit/'+r.id)
  local.dirty=JSON.stringify(collect())!==JSON.stringify(data)
  $('#status').textContent=tr("Черновик сохранён")
  if(submit){locked=true;toast(tr("Отправлено на проверку"));go('studio')}
  else if(manual)toast(tr("Черновик сохранён"))
 }catch(e){if(draft===local)$('#status').textContent=tr("Не сохранено");throw e}
 finally{saving=null}
}
function changed(){
 if(!draft||locked)return
 draft.dirty=true;$('#status').textContent=tr("Есть изменения")
 clearTimeout(timer);timer=setTimeout(()=>persist().catch(error),850)
}
document.addEventListener('input',e=>{
 if(!e.target.closest('#editor')||e.target.type==='file')return
 if(e.target.name==='edition'&&e.target.value==='scan'&&[...document.querySelectorAll('.chapteredit')].some(el=>Object.keys(collectTranslations(el)).length)){
  e.target.value='text'
  return error(Error(tr('Для скана доступен один язык')))
 }
 if(e.target.name==='language'){
  const select=e.target,code=select.value
  if([...document.querySelectorAll('.chapteredit')].some(el=>collectTranslations(el)[code])){
   // Move an existing translation into the main editor without losing the original.
   for(const el of document.querySelectorAll('.chapteredit')){
    const from=el.querySelector(`[data-translation="${code}"]`)
    const to=el.querySelector(`[data-translation="${select.dataset.primary}"]`)
    for(const tag of ['input','textarea']){
     const main=el.querySelector(tag),translated=from.querySelector(tag)
     to.querySelector(tag).value=main.value
     main.value=translated.value
     translated.value=''
    }
   }
  }
  for(const area of document.querySelectorAll('[data-card-language]')){
   const lang=area.dataset.cardLanguage,suffix=lang===code?'':'_'+lang
   area.querySelector('input').name='title'+suffix
   area.querySelector('textarea').name='description'+suffix
  }
  select.dataset.primary=code
  for(const node of document.querySelectorAll('[data-translation]'))node.hidden=node.dataset.translation===code
 }
 const hint=e.target.getAttribute('aria-describedby')
 if(hint?.startsWith('field-issue-')){
  document.getElementById(hint)?.remove()
  e.target.removeAttribute('aria-invalid')
  e.target.removeAttribute('aria-describedby')
 }
 if(e.target.name==='rights')return
 if(e.target.name==='price')$('#estimate').textContent=estimate(e.target.value)
 changed()
})
document.addEventListener('change',async e=>{
 const file=e.target.files?.[0]
 if(!file||!draft)return
 try{
  if(e.target.id==='cover'){
   if(file.size>8388608||!['image/png','image/jpeg'].includes(file.type))throw Error(tr("Нужны PNG или JPG до 8 МБ"))
   const im=await createImageBitmap(file),c=document.createElement('canvas')
   c.width=600;c.height=900
   const scale=Math.max(600/im.width,900/im.height)
   c.getContext('2d').drawImage(im,(600-im.width*scale)/2,(900-im.height*scale)/2,im.width*scale,im.height*scale)
   im.close();draft.data.cover=c.toDataURL('image/jpeg',.85)
   $('#artwork').innerHTML=cover(draft.data)
  }else if(e.target.id==='scanfiles'){
   const files=Array.from(e.target.files).sort((a,b)=>a.name.localeCompare(b.name,'ru',{numeric:true}))
   const items=[]
   for(const item of files){
    if(item.size>8388608||!['image/png','image/jpeg'].includes(item.type))throw Error(tr("Нужны страницы JPG или PNG до 8 МБ каждая"))
    const im=await createImageBitmap(item),c=document.createElement('canvas')
    const scale=Math.min(1,1500/Math.max(im.width,im.height))
    c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale))
    const ctx=c.getContext('2d',{alpha:false})
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height)
    im.close()
    items.push({title:item.name.replace(/\.[^.]+$/,''),scan:c.toDataURL('image/jpeg',.8)})
   }
   if([...document.querySelectorAll('.chapteredit')].some(el=>Object.keys(collectTranslations(el)).length))throw Error(tr('Для скана доступен один язык'))
   const area=$('#chapters')
   if(area.children.length===1&&!$('.chapteredit textarea').value&&!area.querySelector('.scanpage')&&!Object.keys(collectTranslations(area.firstElementChild)).length)area.innerHTML=''
   if(area.children.length+items.length>100)throw Error(tr("В книге может быть до 100 страниц"))
   const size=[...area.querySelectorAll('.scanpage')].reduce((sum,im)=>sum+im.getAttribute('src').length,0)+items.reduce((sum,page)=>sum+page.scan.length,0)
   if(size>5200000||items.some(page=>page.scan.length>=950000))throw Error(tr("Сканы слишком большие. Уменьшите размер изображений."))
   area.insertAdjacentHTML('beforeend',items.map(chapter).join(''))
   $('#editor [name=edition]').value='scan'
   e.target.value=''
  }else if(e.target.id==='txt'){
   let chapters
   if(/\.docx$/i.test(file.name)){
    const result=await importDocx(file)
    chapters=result.chapters
    const preview=chapters.slice(0,6).map(c=>c.title+' — '+c.text.length+` ${tr("зн.")}`).join('\n')
    if(!await confirmEdit(tr("Импорт глав"),`${tr("Найдено глав:")} `+chapters.length+'\n'+preview+`

${tr("Рисунки (")}`+result.images+tr("), сноски (")+result.notes+tr(") и оформление не переносятся."),tr("Добавить текст")))return
   }else{
    if(file.size>1000000||!file.name.toLowerCase().endsWith('.txt'))throw Error(tr("Выберите DOCX или TXT до 1 МБ"))
    const text=await file.text()
    if(text.length>300000)throw Error(tr("Разделите текст на главы до 300 000 символов"))
    chapters=[{title:file.name.replace(/\.txt$/i,''),text}]
   }
   if($('#chapters').children.length===1&&!$('.chapteredit textarea').value&&!Object.keys(collectTranslations($('.chapteredit'))).length)$('#chapters').innerHTML=''
   $('#chapters').insertAdjacentHTML('beforeend',chapters.map(chapter).join(''))
  }else return
  changed()
 }catch(err){error(err)}
})
export async function editAction(act,el){
 if(act==='save'||act==='submitbook')return persist(act==='submitbook',true)
 const c=el.closest('.chapteredit')
 if(act==='addchapter')$('#chapters').insertAdjacentHTML('beforeend',chapter({title:`${tr("Глава")} `+($('#chapters').children.length+1)}))
 if(act==='deletechapter'){
  const title=c.querySelector('input').value.trim()
  if(!await confirmEdit(tr("Удалить главу?"),(title?'«'+title+'»':tr("Глава"))+` ${tr("будет удалена из черновика вместе с текстом.")}`,tr("Удалить"))){
   requestAnimationFrame(()=>el.focus())
   return
  }
  const next=c.nextElementSibling||c.previousElementSibling
  c.remove()
  ;(next?.querySelector('input')||$('#editor [data-act=addchapter]'))?.focus()
 }
 if(act==='up'&&c.previousElementSibling)c.previousElementSibling.before(c)
 if(act==='down'&&c.nextElementSibling)c.before(c.nextElementSibling)
 changed()
}
