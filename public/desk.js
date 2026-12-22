import {passPage,fundPage} from './passes.js'
import {printPage} from './printing.js'
import {demandDesk} from './demand.js'
import {analyticsPage} from './analytics.js'
import {serialDesk} from './serials.js'
import {promotions} from './promotions.js'
import {$,S,esc,icon,btn,link,cover,dialog,pageTitle,table,badge,date,money,api,toast,roles,empty,option,initials} from './ui.js'
import {scopes,staffRoles,critical,permissions,descriptions} from './policy.js'
export const can=right=>S.me?.permissions?.includes(right)
const stamp=n=>n?new Date(n).toLocaleString('ru-RU',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):'Бессрочно'
const person=id=>esc(S.users?.find(u=>u.id===id)?.name||'№'+id)
const mini=b=>`<div class="mini">${cover(b)}<div><b>${esc(b.title)}</b><small>${esc(b.author)} · №${b.id}</small></div></div>`
const pair=(...buttons)=>'<div class="row">'+buttons.join('')+'</div>'
const pill=(s,c='')=>`<span class="badge ${c}">${esc(s)}</span>`
const note=(t)=>'<p class="notice">'+t+'</p>'
const op=(act,label,id='',cls='secondary',img='')=>btn('desk',label,cls,img,act+':'+id)
const info=(t,d)=>`<div class="info"><small>${t}</small><strong>${d}</strong></div>`
const issue={feedback:'Отзыв или комментарий',rebuttal:'Апелляция на модерацию',rights:'Права на книгу',content:'Контент',license:'Допуск автора',appeal:'Апелляция'}
const ticketState={open:'Новое',working:'В работе',urgent:'Эскалация',closed:'Закрыто'}
const grantState={invited:'Приглашение',pending:'На согласовании',active:'Назначено',revoked:'Отозвано',cancelled:'Отменено',replaced:'Заменено'}
const stale=a=>a.until&&a.until<=Date.now()||a.state==='invited'&&a.expires<=Date.now()
const pending=a=>['pending','invited'].includes(a.state)&&!stale(a)
const terms=x=>x.until?stamp(x.until):'Постоянно'
const actions=[
 ['users','Пользователи','Users','account.manage'],['grants','Сотрудники','ShieldCheck','role.invite'],
 ['queue','Модерация книг','BookOpenText','review.claim'],['cases','Жалобы','MessageSquare','complaint.handle'],
 ['serials','Сроки публикаций','Clock3','serial.manage'],
 ['cases','Дела и заявки','FileText','case.handle'],['licenses','Допуски авторов','Feather','license.handle'],
 ['books','Витрина','LibraryBig','display.edit'],['schedule','Баннеры и полки','LayoutGrid','display.schedule'],
 ['support','Обращения','MessageSquare','ticket.manage'],['lookup','Поиск заказа','Search','order.lookup'],
 ['promos','Акции','Tag','promo.prepare'],['promos','Акции','Tag','promo.approve'],
 ['money','Возвраты и выплаты','Wallet','payment.read'],['orders','Заказы','ShoppingBag','payment.read'],
 ['passfund','Фонд абонементов','ChartNoAxesCombined','reconcile.read'],['passes','Абонементы','BookOpen','pass.manage'],['prints','Печатные заказы','BookOpen','print.manage'],['demand','Спрос на форматы','ChartNoAxesCombined','analytics.read'],['analytics','Аналитика продаж','ChartNoAxesCombined','analytics.read'],['reconcile','Сверка','ChartNoAxesCombined','reconcile.read'],['settings','Настройки','Settings','settings.manage'],
 ['log','Журнал доступа','History','access.log'],['log','Журнал событий','History','audit.read'],
 ['matrix','Матрица прав','LockKeyhole']
]
function metrics(){
 const count=(a,p)=>a?.filter(p).length||0
 const opened=t=>t.status!=='closed'
 const unresolved=c=>c.state==='open'
 const money=[...(S.transactions||[]),...(S.requests||[])]
 const all=[...(S.reconciliation||[]),...(S.reconciledPayouts||[])]
 switch(S.me.role){
 case 'admin':return [['Пользователи',S.users.length,'users','Users'],['Ждут согласования',count(S.appointments,a=>pending(a)&&a.state==='pending'),'grants','Clock3','На согласовании'],['Активные сессии',S.users.reduce((n,u)=>n+u.sessions,0),'users','ShieldCheck']]
 case 'editor':return [['На витрине',count(S.editions,b=>b.available),'books','LibraryBig','В продаже'],['Скрыто',count(S.editions,b=>!b.available),'books','Eye','Скрыта'],['Показы',S.schedule.length,'schedule','LayoutGrid']]
 case 'moderator':return [['На проверке',S.queue.length,'queue','BookOpen'],['Назначено мне',count(S.queue,b=>b.reviewer===S.me.id),'queue','UserRound','У меня'],['Жалобы',count(S.cases,unresolved),'cases','MessageSquare','Открыто']]
 case 'rights':return [['Открытые дела',count(S.cases,unresolved),'cases','FileText','Открыто'],['Просрочки публикаций',count(S.serials,s=>s.state==='late'),'serials','Clock3'],['Допуски',S.licenses.length,'licenses','Feather']]
 case 'support':return [['В очереди',count(S.inbox,opened),'support','MessageSquare'],['Эскалация',count(S.inbox,t=>t.status==='urgent'),'support','Bell','Эскалация'],['Закрыто',count(S.inbox,t=>!opened(t)),'support','CircleCheck','Закрыто']]
 case 'auditor':return [['События',S.events.length,'log','History'],['Заказы',S.reconciliation.length,'reconcile','FileText'],['Расхождения',count(all,x=>x.actual!==x.expected),'reconcile','ChartNoAxesCombined','Расхождение']]
 default:return [['К подготовке',count(money,x=>['refund','request'].includes(x.state)),'money','FileText'],['К подтверждению',count(money,x=>x.state==='prepared'),'money','Clock3','На подтверждении'],['Расхождения',count(all,x=>x.actual!==x.expected),'reconcile','ChartNoAxesCombined','Расхождение']]
 }
}
function people(){
 return table(['Профиль','Роль','Сессии','Доступ','Действия'],S.users.map(u=>[
 `<div class="row"><span class="avatar">${initials(u.name)}</span><div><b>${esc(u.name)}</b><small>№${u.id}${u.id===S.me.id?' · Вы':''}</small></div></div>`,
 esc(roles[u.role]||'Без роли')+(u.staff?'<small>'+(u.mfa?'Два фактора':'Тестовый вход')+'</small>':''),
 u.sessions,u.blocked?pill('Заблокирован','changes'):u.role==='revoked'||stale(u)?pill('Нет доступа'):pill('Активен','paid'),
 u.id===S.me.id?'—':pair(op('access',u.blocked?'Разблокировать':'Ограничить',u.id),u.sessions?op('endsessions','Завершить сессии',u.id,'text'):'')]))
}
function grants(){
 return `<div class="subheading"><h3>Приглашения и назначения</h3>${op('grant','Пригласить',0,'primary','Plus')}</div>
 <p class="muted">Финансовые роли, доступ к документам, назначение администратора и экстренный доступ согласуют два администратора.</p>
 ${table(['№','Назначение','Инициатор','Срок роли','Статус','Решение'],S.appointments.map(a=>['№'+a.id,'<b>'+roles[a.role]+(a.allow_export?' + CSV':'')+'</b><small>'+(a.target?person(a.target):'Новый сотрудник')+' · '+esc(a.reason)+' '+esc(a.incident)+'</small>',person(a.issuer)+(a.approver?'<small>Согласовал: '+person(a.approver)+'</small>':''),terms(a),pill(stale(a)?'Истекло':grantState[a.state],pending(a)?'pending':''),pending(a)?pair(a.state==='pending'&&a.issuer!==S.me.id&&a.target!==S.me.id?op('confirmgrant','Согласовать',a.id):'',op('cancelgrant','Отменить',a.id,'text')):'—']))}
 <h3>Служебные аккаунты</h3>
 ${table(['Сотрудник','Роль','Срок','Управление'],S.users.filter(u=>u.staff).map(u=>[person(u.id),roles[u.role]||'Отозвана',terms(u),u.id===S.me.id?'Ваш аккаунт':u.blocked?'Заблокирован':pair(op('grant','Назначить роль',u.id),u.role!=='revoked'?op('revoke','Отозвать',u.id,'text'):'')]))}`
}
function matrix(){
 return '<p class="muted">Включены права, которые наследует роль. Для закрытых материалов дополнительно проверяются назначение, владелец и срок.</p>'+table(['Роль','Область','Разрешённые действия'],Object.keys(roles).map(k=>[`<b>${roles[k]}</b>${k===S.me.role?'<small>Ваша роль</small>':''}`,scopes[k],'<div class="pills">'+permissions(k).map(x=>'<span title="'+x+'">'+descriptions[x]+'</span>').join('')+'</div>']))
}
function cases(){
 return table(['Дело','Объект','Срок','Состояние','Действия'],S.cases.map(c=>[
 '№'+c.id+' · '+issue[c.kind],esc(c.title),stamp(c.due),
 c.state==='closed'?pill('Закрыто','paid'):pill('Открыто · '+(c.assignee===S.me.id?'у меня':c.assignee?'занято':'новое'),c.due<Date.now()?'changes':'pending'),
 c.prior===S.me.id?'Нужен другой специалист':c.assignee===S.me.id?op('opencase','Открыть',c.id):!c.assignee?op('takecase','Взять в работу',c.id):'—']))
}
async function reconcile(){
 const checkoutRows=await api('checkoutreconcile')
 const group=rows=>table(['№','Дата','Ожидается','В журнале','Результат'],rows.map(o=>[o.id,date(o.created),money(o.expected),money(o.actual),o.expected===o.actual?pill('Совпадает','paid'):pill('Расхождение','changes')]))
 return (can('reconcile.export')?op('export','Скачать CSV','','secondary','FileText'):'')+'<p class="muted">Внутренняя сверка начислений и выплат в тестовом журнале. Выписка банка не подключена.</p><h3>Начисления по заказам</h3>'+group(S.reconciliation)+'<h3>Выплаты авторам</h3>'+group(S.reconciledPayouts)+
  '<h3>Оформления корзины</h3><p class="muted">Последние 100 тестовых оплат корзины.</p>'+
  table(['Оформление','Оплачено','По заказам','Возвращено','Книг','Расхождение'],checkoutRows.map(r=>[
   '№'+r.id,money(r.total),money(r.gross),money(r.refunded),r.actual_count+' из '+r.expected_count,
   r.actual_count===r.expected_count&&r.gross===r.total?'—':money(r.total-r.gross)+(r.actual_count!==r.expected_count?' · Состав отличается':'')]))
}
function moneyArea(){
 const control=can('payment.approve')
 const row=(o,kind)=>{
  const key=kind+':'+o.id
  const action=o.state==='prepared'&&control&&o.prepared!==S.me.id?pair(op('settle','Подтвердить',key),op('reject','Отклонить',key,'text')):!control&&['request','refund'].includes(o.state)?op('settle','Подготовить',key):'—'
  return ['№'+o.id+' · '+date(o.created),esc(o.name||o.title)+'<small>'+esc(o.reason)+'</small>',money(o.amount),badge(o.state),action]
 }
 const group=(data,type)=>table(['Заявка','Основание','Сумма','Статус','Действия'],data.map(x=>row(x,type)))
 return '<p class="muted">Тестовый расчёт. '+(control?'Доступно решение по заявкам, подготовленным другим сотрудником.':'После подготовки заявку проверяет финансовый контролёр.')+'</p><h3>Возвраты</h3>'+group(S.transactions.filter(o=>o.state!=='paid'),'refund')+'<h3>Выплаты</h3>'+group(S.requests,'payout')
}
function showQueue(){
 return table(['Рукопись','Жанр','Срок проверки','Статус','Действия'],S.queue.map(b=>[mini(b),esc(b.genre)+'<small>'+esc(b.age)+' · v'+b.version+'</small>',stamp(b.submitted+172800000),pill(b.reviewer===S.me.id?'У меня':b.reviewer?'В работе':'Новая',b.submitted+172800000<Date.now()?'changes':'pending'),b.reviewer===S.me.id?pair(op('review','Проверить',b.id),op('passreview','Освободить',b.id,'text')):b.reviewer?'—':op('claimreview','Взять в работу',b.id)]))
}
function showSupport(){
 return table(['Обращение','Читатель','Тема','Этап','Действия'],S.inbox.map(t=>['№'+t.id+' · '+date(t.created),esc(t.name),esc(t.message.slice(0,130)),pill(ticketState[t.status],t.status==='urgent'?'changes':t.status==='closed'?'paid':'pending'),op('ticket','Открыть',t.id)]))
}
function showBooks(){
 return '<div class="subheading"><h3>Опубликованные книги</h3>'+op('genre','Добавить жанр','','secondary','Plus')+'</div>'+table(['Книга','Жанр','Показ','Действия'],S.editions.map(b=>[mini(b),esc(b.genre),b.available?pill('В продаже','paid'):pill('Скрыта','changes'),pair(op('visibility',b.hidden?'Вернуть':'Скрыть',b.id),b.available?op('feature','В начало',b.id,'text'):'')]))
}
function schedule(){
 return '<div class="subheading"><h3>Порядок показов</h3>'+op('display','Новый показ','','primary','Plus')+'</div><p class="muted">Приоритет от 0 до 100. Выше показывается подборка с большим значением. Отключите её, чтобы вернуть предыдущий показ.</p>'+table(['Название','Позиция','Начало и конец','Статус','Управление'],S.schedule.map(d=>[esc(d.label),d.priority+' · '+(d.kind==='hero'?'Баннер':'Полка'),stamp(d.start)+'<small>'+stamp(d.end)+'</small>',pill(!d.enabled?'Выключено':d.start>Date.now()?'Запланировано':d.end&&d.end<=Date.now()?'Завершено':'Активно'),pair(op('preview','Просмотр',d.id,'text'),op('toggledisplay',d.enabled?'Отключить':'Включить',d.id))]))
}
function settings(){
 return table(['Функция','Состояние','Решение'],[['sales','Покупки',S.salesOpen],['submissions','Новые рукописи',S.submissions]].map(([k,n,on])=>[n,pill(on?'Работает':'Приостановлено',on?'paid':'changes'),op('setting',on?'Приостановить':'Включить',k)]))+'<h3>История настроек</h3>'+table(['Версия','Дата','Функция','Значение','Автор'],S.settings.map(o=>[o.id,date(o.created),o.setting==='sales'?'Покупки':'Приём рукописей',o.value==='on'?'Вкл':'Выкл',person(o.actor)]))
}
const renderers={
 passfund:fundPage,passes:()=>passPage(true),prints:()=>printPage(true),demand:demandDesk,analytics:analyticsPage,serials:serialDesk,promos:promotions,users:people,grants,queue:showQueue,cases,books:showBooks,schedule,support:showSupport,money:moneyArea,reconcile,settings,matrix,
 licenses:()=>table(['Автор','Территория','Срок','Решение'],S.licenses.map(u=>[esc(u.name),esc(u.territory)||'Демо',stamp(u.license_until),op('suspend','Приостановить',u.id)])),
 lookup:()=>`<form class="stack panel narrow" id="lookup"><label>Номер заказа<input type="number" required min="1" name="orderNo" placeholder="Например, 1"></label><button class="primary">Найти заказ</button></form>`,
 orders:()=>table(['Заказ','Книга','Оплата','Автору','Статус'],S.transactions.map(o=>['№'+o.id+' · '+date(o.created),esc(o.title),money(o.amount)+(o.discount?'<small>Скидка '+money(o.discount)+' · '+(o.funding==='platform'?'площадка':'автор')+'</small>':''),money(o.state==='refunded'?0:o.royalty),badge(o.state)])),
 log:()=>table(['Событие','Дата и время','Исполнитель','Действие'],S.events.map(e=>['№'+e.id,stamp(Date.parse(e.created.replace(' ','T')+'Z')),(roles[e.actor_role]||'Участник')+' · №'+e.actor,esc(e.event)]))
}
export async function adminArea(tab){
 if(!S.me?.permissions||!staffRoles.includes(S.me.role))return empty('Требуется служебный аккаунт')
 const menu=actions.filter(a=>!a[3]||can(a[3])),selected=menu.find(a=>a[0]===tab)||menu[0]
 tab=selected[0];pageTitle(selected[1])
 const q=new URLSearchParams(location.hash.split('?')[1]).get('filter')||''
 return `<div class="desk">
 <aside class="rail"><div class="identity"><span class="avatar">${initials(S.me.name)}</span><div><strong>${esc(S.me.name)}</strong><small>${roles[S.me.role]}</small></div></div>
 <nav>${menu.map(([k,t,i])=>link('admin/'+k,t,tab===k?'chosen':'',i)).join('')}</nav>
 <div class="railfoot">${S.demos?btn('switch','Сменить роль','plain','Users'):''}${btn('logout','Выйти','plain','LogOut')}</div></aside>
 <section class="workspace"><div class="between"><div><span class="eyebrow">${S.demos?'Демо · ':''}Управление платформой</span><h1>${selected[1]}</h1></div>${btn('refresh','Обновить','secondary','RefreshCw')}</div>
 ${S.alerts?.length?note('Аварийные назначения: '+S.alerts.map(a=>'№'+a.id+' · '+esc(a.incident)+' до '+stamp(a.until)).join(', ')):''}
 ${S.me.until?note('Временный доступ до '+stamp(S.me.until)):''}
 <div class="counters">${metrics().map(([name,value,path,i,filter])=>link('admin/'+path+(filter?'?filter='+encodeURIComponent(filter):''),`<div class="between">${icon(i,22)}${icon('ChevronRight',16)}</div><strong>${value}</strong><span>${name}</span>`)).join('')}</div>
 ${['lookup','analytics','demand','prints','passes','passfund'].includes(tab)?'':`<div class="desksearch">${icon('Search')}<input type="search" placeholder="Поиск по разделу" aria-label="Поиск по разделу" id="desksearch" value="${esc(q)}"><span id="matches"></span></div>`}
 <div class="results">${await renderers[tab]()}</div></section></div>`
}
export function filterRows(){
 const input=$('#desksearch');if(!input)return
 const rows=[...document.querySelectorAll('.results tbody tr')],q=input.value.toLocaleLowerCase().trim()
 for(const tr of rows)tr.hidden=!tr.textContent.toLocaleLowerCase().includes(q)
 $('#matches').textContent=rows.filter(t=>!t.hidden).length+' из '+rows.length
}
document.addEventListener('input',e=>{if(e.target.id==='desksearch')filterRows()})
