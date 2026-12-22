import {serialDetails} from './serials.js'
import {$,S,esc,icon,btn,cover,dialog,api,toast,roles,option,money,link,go} from './ui.js'
import {staffRoles,critical} from './policy.js'
const safe=t=>esc(t||'')
const reason=(label='Основание')=>`<label>${label}<textarea name="reason" required minlength="3" maxlength="800"></textarea></label>`
const ask=(title,act,id,body,submit='Подтвердить',wide=false)=>dialog(title,`<form id="task" class="stack" data-kind="${act}" data-id="${id}">${body}<button class="primary">${submit}</button></form>`,wide)
const pick=(key,label,items,selected)=>`<label>${label}<select name="${key}">${items.map(([v,t])=>option(v,selected,t)).join('')}</select></label>`
const field=(name,label,settings='required')=>`<label>${label}<input name="${name}" ${settings}></label>`
const operation=(k,label,id,cls='secondary')=>btn('desk',label,cls,'',k+':'+id)
const dateField=(name,label)=>field(name,label,'type="datetime-local"')
const timestamp=s=>s?new Date(s).getTime():0
const bookItems=ids=>ids.map(id=>S.editions.find(b=>b.id===Number(id))).filter(Boolean)
function preview(ids){
 return '<div class="row showpreview">'+bookItems(ids).map(b=>'<div>'+cover(b)+'<small>'+esc(b.title)+'</small></div>').join('')+'</div>'
}
document.addEventListener('change',e=>{
 if(e.target.name==='books')$('#showpreview').innerHTML=preview(new FormData($('#task')).getAll('books'))
})
async function resolveCase(id){
 const c=S.cases.find(c=>c.id===id),d=await api('opencase',{id})
 const intro=`<div class="notice">${safe(c.title)} · №${id}</div>${d.prev?'<p>Предыдущее обращение: '+safe(d.prev.details)+'</p><p>Решение: '+safe(d.prev.decision)+'</p>':''}<p>${safe(d.details)}</p>
 ${d.post?'<small>Запись №'+d.post+(d.score?' · '+d.score+' из 5':'')+'</small>':''}
 ${d.description?'<small>'+safe(d.description)+'</small>':''}
 ${d.chapters?.map(ch=>'<details><summary>'+safe(ch.title)+'</summary><p class="summary">'+safe(ch.text)+'</p></details>').join('')||''}`
 if(c.state==='closed')return dialog('Решение по делу',intro+'<p>'+safe(d.decision)+'</p>')
 const license=c.kind==='license'||d.prev?.kind==='license'
 const options=d.post?[['dismiss','Без изменения статуса'],d.prev?.hidden_post?['restorepost','Восстановить публикацию']:['hidepost','Скрыть публикацию']]:license?[['allow','Разрешить продажи'],['revise','Запросить уточнения'],['deny','Отказать']]:[['dismiss','Оставить без изменений'],...(c.kind==='content'?[['hold','Скрыть на сутки']]:[['restrict','Снять с продажи'],['release','Снять ограничение']])]
 ask('Материалы дела','decidecase',id,intro+pick('verdict','Решение',options)+(license?field('territory','Территория при одобрении','maxlength="100" value="РФ"')+dateField('until','Срок допуска при одобрении'):'')+reason('Обоснование для заявителя')+operation('releasecase','Вернуть в очередь',id,'text'),'Завершить рассмотрение',true)
}
async function review(id){
 const {data:b,version,previous,ai}=await api('draft',{id})
 const author=S.queue.find(x=>x.id===id).author
 const sections=b.chapters.map((c,i)=>`<details ${!i?'open':''}><summary>${esc(c.title)} · ${b.edition==='scan'?'скан':'текст'} ${previous&&previous.chapters[i]?.text!==c.text?' · Изменена':''}</summary>${c.scan?'<img class="scanpage" alt="Страница рукописи" src="'+esc(c.scan)+'">':'<p class="summary">'+esc(c.text)+'</p>'}</details>`).join('')
 dialog('Проверка рукописи',`<div class="checkout">${cover({...b,author})}<div><h3>${esc(b.title)}</h3>${esc(author)}<p>${esc(b.age)} · ${esc(b.genre)} · ${money(b.price*100)} · v${version}</p></div></div><p>${esc(b.description)}</p>
 ${previous?'<details><summary>Сравнить с опубликованной редакцией</summary><h3>'+safe(previous.title)+'</h3><p>'+safe(previous.description)+'</p>'+previous.chapters.map(c=>'<details><summary>'+safe(c.title)+'</summary><p class="summary">'+safe(c.text)+'</p></details>').join('')+'</details>':''}
 <section class="stack"><h3>Проверка содержания ИИ</h3>
 ${!ai?'<p>Отчёт ещё не готов. Доступно ручное решение.</p>':ai.state==='error'?'<p>Проверка не завершилась.</p>'+operation('airetry','Повторить проверку',id+':'+version):`
 <p>${esc(ai.model)} · ${ai.state==='allow'?'Риск не обнаружен':'Требуется доработка по рекомендации ИИ'}</p>
 <details><summary>Отчёт по содержанию</summary>${JSON.parse(ai.findings).map(x=>'<p><b>Раздел '+x.chapter+' · часть '+x.part+(x.risk?' · риск':'')+'</b><br>'+esc(x.summary)+'</p>').join('')}</details>
 ${operation('aidecide',ai.state==='allow'?'Применить ИИ: опубликовать':'Применить ИИ: вернуть на доработку',id+':'+version)}`}</section>
 ${sections}<label>Пункт правил, глава и замечания при возврате<textarea id="note" maxlength="800"></textarea></label>
 <div class="row">${operation('approve','Опубликовать',id+':'+version,'primary')+operation('changes','Вернуть на доработку',id+':'+version)}</div>`,true)
}
function help(id){
 const t=S.inbox.find(t=>t.id===id)
 const body=`<small>${esc(t.name)} · №${id}</small>${JSON.parse(t.history).map(m=>'<p>'+safe(m.question)+'</p><p class="notice">'+safe(m.answer)+'</p>').join('')}<p>${safe(t.message)}</p>`
 if(t.status==='closed'||(t.assigned&&t.assigned!==S.me.id))return dialog('Обращение',body+'<p>'+safe(t.answer||'Уже у другого сотрудника')+'</p>')
 const tools=pick('agent','Исполнитель',S.agents.map(a=>[a.id,a.name]),S.me.id)+`<label>Внутренняя заметка<textarea name="internal" maxlength="800">${safe(t.internal)}</textarea></label><label class="row"><input name="escalate" type="checkbox" ${t.status==='urgent'?'checked':''}> Повысить приоритет</label>`
 ask('Обращение №'+id,'workticket',id,body+tools+(t.assigned?operation('reply','Ответить и закрыть',id):''),t.assigned?'Обновить назначение':'Взять в работу')
}
async function run(kind,p,render){
 const result=await api(kind,p)
 await render(true)
 if(result.report)return dialog('Дело №'+result.report,'<p>Претензия передана специалисту по правам. Сохраните номер дела. Почтовая отправка в локальной версии отключена.</p>')
 if(result.code)return dialog('Приглашение готово',`<p>Код для одного сотрудника. Действует до 24 часов или до окончания доступа. Сохраните его сейчас.</p><textarea readonly aria-label="Код приглашения">${result.code}</textarea><small>Получатель выбирает «Войти → Принять приглашение» и настраивает приложение для кодов.</small>`)
 if(result.secret)return ask('Второй фактор','activate',0,`<input type="hidden" name="code" value="${esc(p.code)}"><p>${roles[result.role]}. Введите этот ключ в приложение для одноразовых кодов. Тип — по времени, 6 цифр, 30 секунд, SHA-1.</p><input readonly aria-label="Ключ для приложения" value="${esc(result.secret)}">${field('name','Имя')+field('email','Служебная почта','type="email" required')+field('password','Пароль от 12 символов','type="password" minlength="12" required autocomplete="new-password"')+field('otp','Код из приложения','inputmode="numeric" maxlength="6" required')}`,'Активировать')
 if(kind==='activate')return go('admin')
 if(result.pending)return toast('Назначение ждёт второго администратора')
 if(result.changed)return toast('Сумма изменилась. Подготовьте операцию ещё раз.')
 toast('Готово')
}
export async function deskAction(value,render){
 const [kind,key,extra]=value.split(':'),id=Number(key)||0
 const execute=(act,p={})=>run(act,{id,...p},render)
 switch(kind){
 case 'guestreport':return ask('Претензия по правам',kind,id,field('email','Контакт для ответа','type="email" required maxlength="180"')+reason('Основание и описание нарушения')+'<small>Локальная версия. Используйте вымышленные сведения.</small>','Передать специалисту')
 case 'export':{
  const r=await api('export')
  const rows=['Тип;Номер;Дата UTC;Ожидается в копейках;Факт в копейках']
  for(const [k,label] of [['orders','Заказ'],['payouts','Выплата']])for(const o of r[k])rows.push([label,o.id,o.created,o.expected,o.actual].join(';'))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}))
  a.download='glava-reconciliation.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  return
 }
 case 'invite':return ask('Принять приглашение','enroll',0,field('code','Одноразовый код','required maxlength="64" autocomplete="off"'),'Продолжить')
 case 'grant':{
  const user=S.users.find(u=>u.id===id)
  return ask(user?'Назначение · '+safe(user.name):'Пригласить сотрудника','grant',id,
   pick('role','Одна рабочая роль',staffRoles.map(r=>[r,roles[r]+(critical.includes(r)?' · согласование':'')]),user?.role)+
   pick('minutes','Срок полномочий',[[0,'Постоянно'],[30,'30 минут'],[60,'1 час'],[1440,'1 день'],[10080,'7 дней'],[43200,'30 дней'],[129600,'90 дней']])+
   field('incident','Номер инцидента для аварийного доступа','placeholder="Только на срок до часа" maxlength="70"')+
   '<label class="row"><input type="checkbox" name="allowExport"> Разрешить выгрузку сверки. Только оператор или аудитор, со вторым согласованием.</label>'+
   reason()+`<small>${user?'При смене роли прежние полномочия и сессии отзываются.':'Сотрудник получит отдельный служебный аккаунт.'} Для критических ролей нужен второй администратор.</small>`,'Создать назначение')
 }
 case 'confirmgrant':return ask('Согласовать назначение','confirmgrant',id,'<p>'+roles[S.appointments.find(x=>x.id===id).role]+' · №'+id+'</p>','Согласовать')
 case 'access':{
  const u=S.users.find(x=>x.id===id)
  return ask(u.blocked?'Восстановить вход':'Ограничить вход','access',id,'<p>'+safe(u.name)+'</p>'+reason())
 }
 case 'cancelgrant':case 'revoke':case 'endsessions':case 'suspend':case 'appeal':case 'reopen':case 'supportrefund':
  return ask(({cancelgrant:'Отменить назначение',revoke:'Отозвать роль',endsessions:'Завершить сессии',suspend:'Приостановить продажи',appeal:'Обжаловать решение',reopen:'Открыть обращение снова',supportrefund:'Запросить возврат'})[kind]+' №'+id,kind,id,reason())
 case 'license':return ask('Допуск к продажам',kind,0,reason('Укажите основание прав на книги, обложки, территорию и срок')+'<small>Без паспортных и банковских данных. В локальной версии используются только тестовые сведения.</small>','Подать заявку')
 case 'report':return ask('Сообщить о проблеме',kind,id,pick('kind','Вид претензии',[['content','Содержание или маркировка'],['rights','Нарушение авторских прав']])+reason('Опишите проблему и приведите доказательства'),'Отправить')
 case 'claimreview':case 'passreview':return execute(kind,{version:S.queue.find(x=>x.id===id).version})
 case 'airetry':return execute('airetry',{version:+extra})
 case 'aidecide':
  if(confirm('Применить рекомендацию ИИ к этой редакции?'))return execute('review',{mode:'ai',version:+extra})
  return
 case 'review':return review(id)
 case 'approve':case 'changes':return execute('review',{approve:kind==='approve',version:+extra,note:$('#note').value})
 case 'opencase':return resolveCase(id)
 case 'ticket':return help(id)
 case 'reply':return ask('Ответить и закрыть','answer',id,'<p>'+safe(S.inbox.find(x=>x.id===id).message)+'</p><label>Ответ<textarea required name="answer" maxlength="1500"></textarea></label>','Отправить ответ')
 case 'settle':case 'reject':{
  const row=(key==='payout'?S.requests:S.transactions).find(o=>o.id===+extra)
  return ask(kind==='reject'?'Отклонить операцию':row.state==='prepared'?'Подтвердить операцию':'Подготовить операцию','settle',extra,`<p>${key==='payout'?'Выплата':'Возврат'} №${extra} · ${money(row.amount)}</p><input type="hidden" name="type" value="${esc(key)}">${kind==='reject'?'<input type="hidden" name="reject" value="1">'+reason():''}`,'Выполнить')
 }
 case 'genre':return ask('Добавить жанр',kind,0,field('label','Название','maxlength="60" required'))
 case 'display':return ask('Новый показ','display',0,
  pick('kind','Тип',[['shelf','Полка книг'],['hero','Баннер на главной']])+field('label','Заголовок','maxlength="50" required')+
  `<label>Книги в порядке показа</label><div class="pair">${Array.from({length:6},(_,i)=>'<select aria-label="Книга '+(i+1)+'" name="books"><option value="">Позиция '+(i+1)+'</option>'+S.editions.filter(x=>x.available).map(b=>option(b.id,0,b.title)).join('')+'</select>').join('')}</div><div id="showpreview"></div><div class="pair">${dateField('start','Начало (сразу)')+dateField('end','Завершение')}</div>`+
  field('priority','Приоритет','type="number" min="0" max="100" value="50" required'),'Сохранить показ',true)
 case 'preview':{
  const d=S.schedule.find(d=>d.id===id)
  return dialog(safe(d.label),preview(d.books)+'<small>Скрытые книги автоматически исключаются из показа.</small>',true)
 }
 case 'setting':return ask('Изменение настройки','setting',0,`<input type="hidden" name="setting" value="${key}">${reason()}<small>Доступ к уже купленным книгам сохраняется.</small>`)
 default:return execute(kind)
 }
}
export async function handleTask(form,render){
 const fd=new FormData(form),kind=form.dataset.kind
 const p={...Object.fromEntries(fd),id:+form.dataset.id}
 if(form.id==='lookup'){
  const o=await api('lookup',{id:+fd.get('orderNo')})
  return dialog('Заказ №'+o.id,`<h3>${safe(o.title)}</h3><p>${safe(o.email)} · ${money(o.amount)}</p><p>${o.state==='refunded'?'Возвращён, доступ отозван':o.state==='paid'?'Оплачен, доступ активен':'Возврат на рассмотрении'}</p>${o.state==='paid'?'<div class="stack">'+operation('resend','Повторить уведомление в кабинете',o.id)+operation('supportrefund','Запросить возврат',o.id)+'</div>':''}`)
 }
 if(kind==='grant')p.minutes=+p.minutes
 if(kind==='access')p.blocked=!S.users.find(u=>u.id===p.id).blocked
 if(kind==='decidecase')p.until=timestamp(p.until)
 if(kind==='setting')p.enabled=!(p.setting==='sales'?S.salesOpen:S.submissions)
 if(kind==='display')Object.assign(p,{start:timestamp(p.start)||Date.now(),end:timestamp(p.end),priority:+p.priority,books:fd.getAll('books').filter(Boolean).map(Number)})
 return run(kind,p,render)
}
