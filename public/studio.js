import {scheduleFields,serialDetails} from './serials.js'
import {promotions} from './promotions.js'
import {$,S,esc,icon,btn,link,cover,empty,option,genres,dialog,pageTitle,table,tabs,badge,date,money,api,toast,go,stats,error} from './ui.js'
import {importDocx} from './docx.js'
const royalties=()=>table(['Продажа','Название','Оплачено','Скидка','База','Автору','Статус'],S.sales.map(s=>['№'+s.id+' · '+date(s.created),esc(s.title),money(s.amount),s.discount?money(s.discount)+' · '+(s.funding==='platform'?'площадка':'автор'):'—',money(s.funding==='platform'?s.list_amount:s.amount),money(s.state==='refunded'?0:s.royalty),badge(s.state)]))
export function studio(tab='books'){
 pageTitle('Кабинет автора')
 if(S.me.role!=='author')return `<div class="writer"><div><h1>Станьте автором</h1><p>Соберите книгу из глав, загрузите обложку и отправьте рукопись в редакцию.</p><div class="row">${S.me.role==='reader'&&S.me.id>4?btn('become','Создать профиль автора','primary'):''}${S.demos?btn('demo','Открыть демо автора','secondary','Feather',2):''}</div></div></div>`
 const list=S.mine.map(b=>`<div class="bookrow">${cover(b)}<div class="grow"><div class="row">${badge(b.state)} ${b.hidden?'Скрыта с витрины':''}</div>
 <h3>${esc(b.title)||'Без названия'}</h3><span class="muted">${esc(b.genre)} · Глав: ${b.chapters.length}${b.votes?` · ★ ${b.rating.toFixed(1).replace(".",",")} (${b.votes})`:""} · ${b.price?b.price+' ₽':'Бесплатно'}</span>
 ${b.schedule?serialDetails(b.schedule,true):''}
 ${b.note?'<p class="notice">'+esc(b.note)+'</p>':''}</div>
 <div class="row">${b.live&&!b.hidden?link('book/'+b.id,'На витрине','text'):''}${link('edit/'+b.id,b.state==='pending'?'Посмотреть':'Редактировать','secondary',b.state==='pending'?'Eye':'Pencil')}</div></div>`).join('')
 const withdraw=`${S.reserve?'<p class="notice">В резерве до завершения книг '+money(S.reserve)+'</p>':''}<p class="notice">Тестовые выплаты. Суммы в открытых заявках уже вычтены из доступного баланса.</p>${S.available>0?btn('withdraw','Запросить '+money(S.available),'primary','Wallet'):''}
 ${table(['Заявка','Дата','Сумма','Статус'],S.payouts.map(p=>['№'+p.id,date(p.created),money(p.amount),badge(p.state)]))}`
 return `<div class="heading between"><div><div class="eyebrow">Кабинет автора</div><h1>${esc(S.me.name)}</h1></div>${link('edit/new','Добавить книгу','primary','Plus')}</div>
 ${stats([[S.mine.filter(b=>b.live&&!b.hidden).length,'На витрине','BookOpen'],[S.sales.filter(s=>s.state!=='refunded').length,'Продано','ShoppingBag'],[money(S.balance),'Баланс','Wallet'],[money(S.available),'Доступно к выплате','CreditCard'],[S.followers,'Подписчики','Users']])}
 ${!S.me.verified?`<div class="notice">Для платных книг необходим допуск специалиста по правам. Бесплатные публикации доступны сразу. ${esc(S.me.license_note)} <div class="row">${S.myCases.some(c=>c.kind==='license'&&c.state==='open')?'Заявка рассматривается':btn('desk','Подать заявку','text','','license')} ${link('account/cases','Мои дела','text')}</div></div>`:''}
 ${tabs('studio',[['books','Мои книги'],['sales','Продажи'],['payouts','Выплаты'],['profile','Профиль автора'],...(S.promotions&&(S.me.verified||S.promotions.length)?[['promos','Акции']]:[])],tab)}
 ${tab==='promos'?promotions():tab==='books'?(list||empty('Здесь появятся ваши книги','Нажмите «Добавить книгу», чтобы начать.')):tab==='sales'?royalties():tab==='payouts'?withdraw:`<div class="panel"><h2>${esc(S.me.name)}</h2><p>${esc(S.me.bio)}</p><p>${S.me.verified?'Продажи разрешены':'Ожидается допуск к продажам'}</p>${link('account','Изменить профиль','secondary','Pencil')}</div>`}`
}
let draft,timer,saving,locked
export async function leaveEditor(){
 clearTimeout(timer)
 if(saving)await saving
 if(draft?.dirty&&!locked)await persist()
 draft=null
}
addEventListener('beforeunload',e=>{
 if(!locked&&(draft?.dirty||saving)){e.preventDefault();e.returnValue=true}
})
const chapter=c=>`<div class="chapteredit" data-key="${esc(c.key)}"><div class="between"><b>Глава</b><div class="row">${btn('up','↑','round','','','Выше')+btn('down','↓','round','','','Ниже')+btn('deletechapter','','round','Trash2','','Удалить главу')}</div></div><input aria-label="Заголовок главы" maxlength="160" placeholder="Заголовок главы" value="${esc(c.title)}"><textarea aria-label="Текст главы" maxlength="300000" placeholder="Напишите или вставьте текст главы…">${esc(c.text)}</textarea>${c.scan?'<img class="scanpage" alt="Страница скана" src="'+esc(c.scan)+'">':''}</div>`
export async function edit(id){
 if(S.me.role!=='author')return studio()
 const r=id?await api('draft',{id}):{data:{genre:genres[0],price:0,age:'16+',chapters:[{title:'Глава 1'}]}}
 if(!location.hash.startsWith('#edit/'))return ''
 draft={...r,id};locked=r.state==='pending';pageTitle('Редактор книги')
 const b=r.data
 return `<div class="crumb">${link('studio','Мои книги','plain','ArrowLeft')} <span id="status">${locked?'На проверке':'Изменения сохраняются автоматически'}</span></div>
 <h1>${id?esc(b.title)||'Черновик':'Новая книга'}</h1>${r.note?'<p class="notice">'+esc(r.note)+'</p>':''}
 <form id="editor"><fieldset ${locked?'disabled':''}><div class="editor">
 <aside class="stack panel"><div id="artwork">${cover(b)}</div><label class="secondary upload">${icon('Upload')} Обложка<input id="cover" type="file" accept="image/jpeg,image/png"></label><small>JPG или PNG до 8 МБ, формат 2:3</small>
 <label>Цена, ₽<input type="number" name="price" value="${b.price}" min="0" max="100000"></label>
 <div id="estimate" class="notice">${estimate(b.price)}</div>
 ${!r.previous||r.schedule?scheduleFields(b,r.schedule):''}
 <label>Возраст<select name="age">${['0+','6+','12+','16+'].map(a=>option(a,b.age)).join('')}</select></label>
 </aside>
 <div class="stack"><div class="stack panel"><h3>Карточка книги</h3>
 <label>Название<input name="title" maxlength="150" value="${esc(b.title)}" placeholder="Как называется книга?"></label>
 <div class="pair"><label>Жанр<select name="genre">${genres.map(g=>option(g,b.genre)).join('')}</select></label><label>Название серии<input name="series" maxlength="100" value="${esc(b.series)}" placeholder="Необязательно"></label><label>Номер тома<input type="number" name="volume" min="1" max="9999" value="${esc(b.volume||'')}"></label></div>
 <label>Аннотация<textarea name="description" maxlength="3000">${esc(b.description)}</textarea></label></div>
 <div class="panel stack"><div class="between"><h3>Файл книги</h3><label class="secondary upload">${icon('Upload',16)} DOCX / TXT<input id="txt" type="file" accept=".txt,.docx"></label></div><label>Формат издания<select name="edition">${option('text',b.edition||'text','Текст для онлайн-чтения')}${option('scan',b.edition,'Скан страниц')}</select></label>
 <label class="secondary upload">Загрузить страницы JPG / PNG<input id="scanfiles" type="file" accept="image/jpeg,image/png" multiple></label>
 <small>Для платных книг доступно до 10% содержания. Для скана добавьте страницы в нужном порядке, минимум 10 для продажи. Подписчики получат уведомления о новых главах после одобрения. Импорт добавляет простой текст в конец книги. В DOCX разделите главы стилем «Заголовок 1».</small>
 <div id="chapters">${b.chapters.map(chapter).join('')}</div>${btn('addchapter','Добавить главу','secondary','Plus')}</div>
 ${locked?'':`<label class="row"><input type="checkbox" name="rights"> Подтверждаю права на текст и обложку. Книга готова к публикации.</label>
 <div class="row">${btn('save','Сохранить черновик','secondary','Save')+btn('submitbook','На модерацию','primary','Send')}</div>`}</div></div></fieldset></form>`
}
const estimate=p=>Number(p)>0?'Вам 70% · '+money(Number(p)*70)+' с продажи':'Бесплатная книга'
function collect(){
 const form=$('#editor'),data=Object.fromEntries(new FormData(form))
 return {...data,nextDue:new Date(data.nextDue).getTime()||0,finishDue:draft.schedule?.finish_due||new Date(data.finishDue).getTime()||0,cover:draft.data.cover,chapters:[...form.querySelectorAll('.chapteredit')].map(el=>({key:el.dataset.key,title:el.querySelector('input').value,text:el.querySelector('textarea').value,scan:el.querySelector('.scanpage')?.getAttribute('src')}))}
}
async function persist(submit=false,manual=false){
 clearTimeout(timer)
 if(!draft||locked)return
 if(saving)await saving
 if(!draft||locked)return
 const nodes=[...document.querySelectorAll('.chapteredit')]
 const local=draft,data=collect()
 if(!manual&&!submit&&draft.state==='published'&&!local.dirty)return
 $('#status').textContent='Сохраняем…'
 saving=api('save',{id:local.id,version:local.version,data,rights:!!data.rights,submit})
 try{
  const r=await saving
  if(local!==draft)return
  nodes.forEach((node,i)=>{node.dataset.key=r.keys[i];data.chapters[i].key=r.keys[i]})
  Object.assign(local,r)
  if(location.hash.startsWith('#edit/'))history.replaceState(null,'','#edit/'+r.id)
  local.dirty=JSON.stringify(collect())!==JSON.stringify(data)
  $('#status').textContent='Черновик сохранён'
  if(submit){locked=true;toast('Отправлено на проверку');go('studio')}
  else if(manual)toast('Черновик сохранён')
 }catch(e){if(draft===local)$('#status').textContent='Не сохранено';throw e}
 finally{saving=null}
}
function changed(){
 if(!draft||locked)return
 draft.dirty=true;$('#status').textContent='Есть изменения'
 clearTimeout(timer);timer=setTimeout(()=>persist().catch(error),850)
}
document.addEventListener('input',e=>{
 if(!e.target.closest('#editor')||e.target.type==='file'||e.target.name==='rights')return
 if(e.target.name==='price')$('#estimate').textContent=estimate(e.target.value)
 changed()
})
document.addEventListener('change',async e=>{
 const file=e.target.files?.[0]
 if(!file||!draft)return
 try{
  if(e.target.id==='cover'){
   if(file.size>8388608||!['image/png','image/jpeg'].includes(file.type))throw Error('Нужны PNG или JPG до 8 МБ')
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
    if(item.size>8388608||!['image/png','image/jpeg'].includes(item.type))throw Error('Нужны страницы JPG или PNG до 8 МБ каждая')
    const im=await createImageBitmap(item),c=document.createElement('canvas')
    const scale=Math.min(1,1500/Math.max(im.width,im.height))
    c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale))
    const ctx=c.getContext('2d',{alpha:false})
    ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height)
    im.close()
    items.push({title:item.name.replace(/\.[^.]+$/,''),scan:c.toDataURL('image/jpeg',.8)})
   }
   const area=$('#chapters')
   if(area.children.length===1&&!$('.chapteredit textarea').value&&!area.querySelector('.scanpage'))area.innerHTML=''
   if(area.children.length+items.length>100)throw Error('В книге может быть до 100 страниц')
   const size=[...area.querySelectorAll('.scanpage')].reduce((sum,im)=>sum+im.getAttribute('src').length,0)+items.reduce((sum,page)=>sum+page.scan.length,0)
   if(size>5200000||items.some(page=>page.scan.length>=950000))throw Error('Сканы слишком большие. Уменьшите размер изображений.')
   area.insertAdjacentHTML('beforeend',items.map(chapter).join(''))
   $('#editor [name=edition]').value='scan'
   e.target.value=''
  }else if(e.target.id==='txt'){
   let chapters
   if(/\.docx$/i.test(file.name)){
    const result=await importDocx(file)
    chapters=result.chapters
    const preview=chapters.slice(0,6).map(c=>c.title+' — '+c.text.length+' зн.').join('\n')
    if(!confirm('Найдено глав: '+chapters.length+'\n'+preview+'\n\nРисунки ('+result.images+'), сноски ('+result.notes+') и оформление не переносятся. Добавить текст?'))return
   }else{
    if(file.size>1000000||!file.name.toLowerCase().endsWith('.txt'))throw Error('Выберите DOCX или TXT до 1 МБ')
    const text=await file.text()
    if(text.length>300000)throw Error('Разделите текст на главы до 300 000 символов')
    chapters=[{title:file.name.replace(/\.txt$/i,''),text}]
   }
   if($('#chapters').children.length===1&&!$('.chapteredit textarea').value)$('#chapters').innerHTML=''
   $('#chapters').insertAdjacentHTML('beforeend',chapters.map(chapter).join(''))
  }else return
  changed()
 }catch(err){error(err)}
})
export function editAction(act,el){
 if(act==='save'||act==='submitbook')return persist(act==='submitbook',true)
 const c=el.closest('.chapteredit')
 if(act==='addchapter')$('#chapters').insertAdjacentHTML('beforeend',chapter({title:'Глава '+($('#chapters').children.length+1)}))
 if(act==='deletechapter'&&confirm('Удалить главу из черновика?'))c.remove()
 if(act==='up'&&c.previousElementSibling)c.previousElementSibling.before(c)
 if(act==='down'&&c.nextElementSibling)c.before(c.nextElementSibling)
 changed()
}
