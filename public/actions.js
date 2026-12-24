import {can} from './desk.js'
import {t as tr,htmlText as trHtml} from './locale.js'
import {serialDetails} from './serials.js'
import {$,S,esc,icon,btn,cover,dialog,api,toast,roles,option,money,link,go} from './ui.js'
import {staffRoles,critical} from './policy.js'
const safe=t=>esc(t||'')
const reason=(label=tr("Основание"))=>`<label>${label}<textarea name="reason" required minlength="3" maxlength="800"></textarea></label>`
const ask=(title,act,id,body,submit=tr("Подтвердить"),wide=false)=>dialog(title,`<form id="task" class="stack" data-kind="${act}" data-id="${id}">${body}<button class="primary">${submit}</button></form>`,wide)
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
 const intro=`<div class="notice">${safe(c.title)} · №${id}</div>${d.prev?`<p>${trHtml("Предыдущее обращение:")} `+safe(d.prev.details)+`</p><p>${trHtml("Решение:")} `+safe(d.prev.decision)+'</p>':''}<p>${safe(d.details)}</p>
 ${d.post?`<small>${trHtml("Запись №")}`+d.post+(d.score?' · '+d.score+` ${tr("из 5")}`:'')+'</small>':''}
 ${d.description?'<small>'+safe(d.description)+'</small>':''}
 ${d.chapters?.map(ch=>'<details><summary>'+safe(ch.title)+'</summary><p class="summary">'+safe(ch.text)+'</p></details>').join('')||''}`
 if(c.state==='closed')return dialog(tr("Решение по делу"),intro+'<p>'+safe(d.decision)+'</p>')
 const license=c.kind==='license'||d.prev?.kind==='license'
 const options=d.post?[['dismiss',tr("Без изменения статуса")],d.prev?.hidden_post?['restorepost',tr("Восстановить публикацию")]:['hidepost',tr("Скрыть публикацию")]]:license?[['allow',tr("Разрешить продажи")],['revise',tr("Запросить уточнения")],['deny',tr("Отказать")]]:[['dismiss',tr("Оставить без изменений")],...(c.kind==='content'?[['hold',tr("Скрыть на сутки")]]:[['restrict',tr("Снять с продажи")],['release',tr("Снять ограничение")]])]
 ask(tr("Материалы дела"),'decidecase',id,intro+pick('verdict',tr("Решение"),options)+(license?field('territory',tr("Территория при одобрении"),'maxlength="100" value="РФ"')+dateField('until',tr("Срок допуска при одобрении")):'')+reason(tr("Обоснование для заявителя"))+operation('releasecase',tr("Вернуть в очередь"),id,'text'),tr("Завершить рассмотрение"),true)
}
async function review(id){
 const {data:b,version,previous,ai}=await api('draft',{id})
 const author=S.queue.find(x=>x.id===id).author
 const sections=b.chapters.map((c,i)=>`<details ${!i?'open':''}><summary>${esc(c.title)} · ${b.edition==='scan'?tr("скан"):tr("текст")} ${previous&&previous.chapters[i]?.text!==c.text?` ${tr("· Изменена")}`:''}</summary>${c.scan?`<img class="scanpage" alt="${trHtml("Страница рукописи")}" src="`+esc(c.scan)+'">':'<p class="summary">'+esc(c.text)+'</p>'+Object.entries(c.translations||{}).map(([lang,v])=>'<h4>'+esc(lang.toUpperCase()+' · '+v.title)+'</h4><p class="summary">'+esc(v.text)+'</p>').join('')}</details>`).join('')
 dialog(tr("Проверка рукописи"),`<div class="checkout">${cover({...b,author})}<div><h3>${esc(b.title)}</h3>${esc(author)}<p>${esc(b.age)} · ${esc(tr(b.genre))} · ${money(b.price*100)} · v${version}</p></div></div><p>${esc(b.description)}</p>
 ${Object.entries(b.localized||{}).map(([lang,v])=>`<h4>${esc(lang.toUpperCase()+' · '+v.title)}</h4><p>${esc(v.description)}</p>`).join('')}
 ${previous?`<details><summary>${trHtml("Сравнить с опубликованной редакцией")}</summary><h3>`+safe(previous.title)+'</h3><p>'+safe(previous.description)+'</p>'+previous.chapters.map(c=>'<details><summary>'+safe(c.title)+'</summary><p class="summary">'+safe(c.text)+'</p></details>').join('')+'</details>':''}
 <section class="stack"><h3>${trHtml("Проверка содержания ИИ")}</h3>
 ${!ai?`<p>${trHtml("Отчёт ещё не готов. Доступно ручное решение.")}</p>`:ai.state==='error'?`<p>${trHtml("Проверка не завершилась.")}</p>`+(can('review.decide')?operation('airetry',tr("Повторить проверку"),id+':'+version):''):`
 <p>${esc(ai.model)} · ${ai.state==='allow'?tr("Риск не обнаружен"):tr("Требуется доработка по рекомендации ИИ")}</p>
 <details><summary>${trHtml("Отчёт по содержанию")}</summary>${JSON.parse(ai.findings).map(x=>`<p><b>${trHtml("Раздел")} `+x.chapter+` ${tr("· часть")} `+x.part+(x.risk?` ${tr("· риск")}`:'')+'</b><br>'+esc(x.summary)+'</p>').join('')}</details>
 ${can('review.decide')?operation('aidecide',ai.state==='allow'?tr("Применить ИИ: опубликовать"):tr("Применить ИИ: вернуть на доработку"),id+':'+version):''}`}</section>
 ${sections}${can('review.decide')?`<label>${trHtml("Пункт правил, глава и замечания при возврате")}<textarea id="note" maxlength="800"></textarea></label>
 <div class="row">${operation('approve',tr("Опубликовать"),id+':'+version,'primary')+operation('changes',tr("Вернуть на доработку"),id+':'+version)}</div>`:''}`,true)
}
function help(id){
 const t=S.inbox.find(t=>t.id===id)
 const body=`<small>${esc(t.name)} · №${id}</small>${JSON.parse(t.history).map(m=>'<p>'+safe(m.question)+'</p><p class="notice">'+safe(m.answer)+'</p>').join('')}<p>${safe(t.message)}</p>`
 if(t.status==='closed'||(t.assigned&&t.assigned!==S.me.id))return dialog(tr("Обращение"),body+'<p>'+safe(t.answer||tr("Уже у другого сотрудника"))+'</p>')
 const tools=pick('agent',tr("Исполнитель"),S.agents.map(a=>[a.id,a.name]),S.me.id)+`<label>${trHtml("Внутренняя заметка")}<textarea name="internal" maxlength="800">${safe(t.internal)}</textarea></label><label class="row"><input name="escalate" type="checkbox" ${t.status==='urgent'?'checked':''}> ${trHtml("Повысить приоритет")}</label>`
 ask(tr("Обращение №")+id,'workticket',id,body+tools+(t.assigned&&can('ticket.reply')?operation('reply',tr("Ответить и закрыть"),id):''),t.assigned?tr("Обновить назначение"):tr("Взять в работу"))
}
async function run(kind,p,render){
 const result=await api(kind,p)
 await render(true)
 if(result.report)return dialog(tr("Дело №")+result.report,`<p>${trHtml("Претензия передана специалисту по правам. Сохраните номер дела. Почтовая отправка в локальной версии отключена.")}</p>`)
 if(result.code)return dialog(tr("Приглашение готово"),`<p>${trHtml("Код для одного сотрудника. Действует до 24 часов или до окончания доступа. Сохраните его сейчас.")}</p><textarea readonly aria-label="${trHtml("Код приглашения")}">${result.code}</textarea><small>${trHtml("Получатель выбирает «Войти → Принять приглашение» и настраивает приложение для кодов.")}</small>`)
 if(result.secret)return ask(tr("Второй фактор"),'activate',0,`<input type="hidden" name="code" value="${esc(p.code)}"><p>${tr(roles[result.role])}${trHtml(". Введите этот ключ в приложение для одноразовых кодов. Тип — по времени, 6 цифр, 30 секунд, SHA-1.")}</p><input readonly aria-label="${trHtml("Ключ для приложения")}" value="${esc(result.secret)}">${field('name',tr("Имя"))+field('email',tr("Служебная почта"),'type="email" required')+field('password',tr("Пароль от 12 символов"),'type="password" minlength="12" required autocomplete="new-password"')+field('otp',tr("Код из приложения"),'inputmode="numeric" maxlength="6" required')}`,tr("Активировать"))
 if(kind==='activate')return go('admin')
 if(result.pending)return toast(tr("Назначение ждёт второго администратора"))
 if(result.changed)return toast(tr("Сумма изменилась. Подготовьте операцию ещё раз."))
 toast(tr("Готово"))
}
export async function deskAction(value,render){
 const [kind,key,extra]=value.split(':'),id=Number(key)||0
 const execute=(act,p={})=>run(act,{id,...p},render)
 switch(kind){
 case 'guestreport':return ask(tr("Претензия по правам"),kind,id,field('email',tr("Контакт для ответа"),'type="email" required maxlength="180"')+reason(tr("Основание и описание нарушения"))+`<small>${trHtml("Локальная версия. Используйте вымышленные сведения.")}</small>`,tr("Передать специалисту"))
 case 'export':{
  const r=await api('export')
  const rows=[tr("Тип;Номер;Дата UTC;Ожидается в тийинах;Факт в тийинах")]
  for(const [k,label] of [['orders',tr("Заказ")],['payouts',tr("Выплата")]])for(const o of r[k])rows.push([label,o.id,o.created,o.expected,o.actual].join(';'))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}))
  a.download='glava-reconciliation.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
  return
 }
 case 'invite':return ask(tr("Принять приглашение"),'enroll',0,field('code',tr("Одноразовый код"),'required maxlength="64" autocomplete="off"'),tr("Продолжить"))
 case 'grant':{
  const user=S.users.find(u=>u.id===id)
  return ask(user?`${tr("Назначение ·")} `+safe(user.name):tr("Пригласить сотрудника"),'grant',id,
   pick('role',tr("Одна рабочая роль"),staffRoles.map(r=>[r,tr(roles[r])+(critical.includes(r)?` ${tr("· согласование")}`:'')]),user?.role)+
   pick('minutes',tr("Срок полномочий"),[[0,tr("Постоянно")],[30,tr("30 минут")],[60,tr("1 час")],[1440,tr("1 день")],[10080,tr("7 дней")],[43200,tr("30 дней")],[129600,tr("90 дней")]])+
   field('incident',tr("Номер инцидента для аварийного доступа"),`placeholder="${trHtml("Только на срок до часа")}" maxlength="70"`)+
   `<label class="row"><input type="checkbox" name="allowExport"> ${trHtml("Разрешить выгрузку сверки. Только оператор или аудитор, со вторым согласованием.")}</label>`+
   reason()+`<small>${user?tr("При смене роли прежние полномочия и сессии отзываются."):tr("Сотрудник получит отдельный служебный аккаунт.")} ${trHtml("Для критических ролей нужен второй администратор.")}</small>`,tr("Создать назначение"))
 }
 case 'confirmgrant':return ask(tr("Согласовать назначение"),'confirmgrant',id,'<p>'+tr(roles[S.appointments.find(x=>x.id===id).role])+' · №'+id+'</p>',tr("Согласовать"))
 case 'access':{
  const u=S.users.find(x=>x.id===id)
  return ask(u.blocked?tr("Восстановить вход"):tr("Ограничить вход"),'access',id,'<p>'+safe(u.name)+'</p>'+reason())
 }
 case 'cancelgrant':case 'revoke':case 'endsessions':case 'suspend':case 'appeal':case 'reopen':case 'supportrefund':
  return ask(({cancelgrant:tr("Отменить назначение"),revoke:tr("Отозвать роль"),endsessions:tr("Завершить сессии"),suspend:tr("Приостановить продажи"),appeal:tr("Обжаловать решение"),reopen:tr("Открыть обращение снова"),supportrefund:tr("Запросить возврат")})[kind]+' №'+id,kind,id,reason())
 case 'license':return ask(tr("Допуск к продажам"),kind,0,reason(tr("Укажите основание прав на книги, обложки, территорию и срок"))+`<small>${trHtml("Без паспортных и банковских данных. В локальной версии используются только тестовые сведения.")}</small>`,tr("Подать заявку"))
 case 'report':return ask(tr("Сообщить о проблеме"),kind,id,pick('kind',tr("Вид претензии"),[['content',tr("Содержание или маркировка")],['rights',tr("Нарушение авторских прав")]])+reason(tr("Опишите проблему и приведите доказательства")),tr("Отправить"))
 case 'claimreview':case 'passreview':return execute(kind,{version:S.queue.find(x=>x.id===id).version})
 case 'airetry':return execute('airetry',{version:+extra})
 case 'aidecide':
  if(confirm(tr("Применить рекомендацию ИИ к этой редакции?")))return execute('review',{mode:'ai',version:+extra})
  return
 case 'review':return review(id)
 case 'approve':case 'changes':return execute('review',{approve:kind==='approve',version:+extra,note:$('#note').value})
 case 'opencase':return resolveCase(id)
 case 'ticket':return help(id)
 case 'reply':return ask(tr("Ответить и закрыть"),'answer',id,'<p>'+safe(S.inbox.find(x=>x.id===id).message)+`</p><label>${trHtml("Ответ")}<textarea required name="answer" maxlength="1500"></textarea></label>`,tr("Отправить ответ"))
 case 'settle':case 'reject':{
  const row=(key==='payout'?S.requests:S.transactions).find(o=>o.id===+extra)
  return ask(kind==='reject'?tr("Отклонить операцию"):row.state==='prepared'?tr("Подтвердить операцию"):tr("Подготовить операцию"),'settle',extra,`<p>${key==='payout'?tr("Выплата"):tr("Возврат")} №${extra} · ${money(row.amount)}</p><input type="hidden" name="type" value="${esc(key)}">${kind==='reject'?'<input type="hidden" name="reject" value="1">'+reason():''}`,tr("Выполнить"))
 }
 case 'genre':return ask(tr("Добавить жанр"),kind,0,field('label',tr("Название"),'maxlength="60" required'))
 case 'display':return ask(tr("Новый показ"),'display',0,
  pick('kind',tr("Тип"),[['shelf',tr("Полка книг")],['hero',tr("Баннер на главной")]])+field('label',tr("Заголовок"),'maxlength="50" required')+
   `<label>${trHtml("Описание подборки")}<textarea name="description" maxlength="600"></textarea></label>`+
  `<label>${trHtml("Книги в порядке показа")}</label><div class="pair">${Array.from({length:6},(_,i)=>`<select aria-label="${trHtml("Книга")} `+(i+1)+`" name="books"><option value="">${trHtml("Позиция")} `+(i+1)+'</option>'+S.editions.filter(x=>x.available).map(b=>option(b.id,0,b.title)).join('')+'</select>').join('')}</div><div id="showpreview"></div><div class="pair">${dateField('start',tr("Начало (сразу)"))+dateField('end',tr("Завершение"))}</div>`+
  field('priority',tr("Приоритет"),'type="number" min="0" max="100" value="50" required'),tr("Сохранить показ"),true)
 case 'preview':{
  const d=S.schedule.find(d=>d.id===id)
  return dialog(safe(d.label),preview(d.books)+`<small>${trHtml("Скрытые книги автоматически исключаются из показа.")}</small>`,true)
 }
 case 'setting':return ask(tr("Изменение настройки"),'setting',0,`<input type="hidden" name="setting" value="${key}">${reason()}<small>${trHtml("Доступ к уже купленным книгам сохраняется.")}</small>`)
 default:return execute(kind)
 }
}
export async function handleTask(form,render){
 const fd=new FormData(form),kind=form.dataset.kind
 const p={...Object.fromEntries(fd),id:+form.dataset.id}
 if(form.id==='lookup'){
  const o=await api('lookup',{id:+fd.get('orderNo')})
  return dialog(tr("Заказ №")+o.id,`<h3>${safe(o.title)}</h3><p>${safe(o.email)} · ${money(o.amount)}</p><p>${o.state==='refunded'?tr("Возвращён, доступ отозван"):o.state==='paid'?tr("Оплачен, доступ активен"):tr("Возврат на рассмотрении")}</p>${o.state==='paid'?'<div class="stack">'+(can('mail.retry')?operation('resend',tr("Повторить уведомление в кабинете"),o.id):'')+(can('refund.request')?operation('supportrefund',tr("Запросить возврат"),o.id):'')+'</div>':''}`)
 }
 if(kind==='grant')p.minutes=+p.minutes
 if(kind==='access')p.blocked=!S.users.find(u=>u.id===p.id).blocked
 if(kind==='decidecase')p.until=timestamp(p.until)
 if(kind==='setting')p.enabled=!(p.setting==='sales'?S.salesOpen:S.submissions)
 if(kind==='display')Object.assign(p,{start:timestamp(p.start)||Date.now(),end:timestamp(p.end),priority:+p.priority,books:fd.getAll('books').filter(Boolean).map(Number)})
 return run(kind,p,render)
}
