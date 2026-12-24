import {directoryPage,orderRegistry} from './workspaces.js'
import {systemMessage,locale as formatLocale,t as tr,htmlText as trHtml} from './locale.js'
import {bannerDesk} from './privileges.js'
import {passPage,fundPage} from './passes.js'
import {printPage} from './printing.js'
import {demandDesk} from './demand.js'
import {analyticsPage} from './analytics.js'
import {serialDesk} from './serials.js'
import {promotions} from './promotions.js'
import {$,S,esc,icon,btn,link,cover,dialog,pageTitle,table,badge,date,money,api,toast,roles,empty,option,initials} from './ui.js'
import {scopes,staffRoles,critical,permissions,descriptions} from './policy.js'
export const can=right=>S.me?.permissions?.includes(right)
const stamp=n=>n?new Date(n).toLocaleString(formatLocale(),{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):tr("Бессрочно")
const person=id=>esc(S.users?.find(u=>u.id===id)?.name||'№'+id)
const mini=b=>`<div class="mini">${cover(b)}<div><b>${esc(b.title)}</b><small>${esc(b.author)} · №${b.id}</small></div></div>`
const pair=(...buttons)=>'<div class="row">'+buttons.join('')+'</div>'
const pill=(s,c='')=>`<span class="badge ${c}">${esc(s)}</span>`
const note=(t)=>'<p class="notice">'+t+'</p>'
const op=(act,label,id='',cls='secondary',img='')=>btn('desk',label,cls,img,act+':'+id)
const info=(t,d)=>`<div class="info"><small>${t}</small><strong>${d}</strong></div>`
const issue={feedback:tr("Отзыв или комментарий"),rebuttal:tr("Апелляция на модерацию"),rights:tr("Права на книгу"),content:tr("Контент"),license:tr("Допуск автора"),appeal:tr("Апелляция")}
const ticketState={open:tr("Новое"),working:tr("В работе"),urgent:tr("Эскалация"),closed:tr("Закрыто")}
const grantState={invited:tr("Приглашение"),pending:tr("На согласовании"),active:tr("Назначено"),revoked:tr("Отозвано"),cancelled:tr("Отменено"),replaced:tr("Заменено")}
const stale=a=>a.until&&a.until<=Date.now()||a.state==='invited'&&a.expires<=Date.now()
const pending=a=>['pending','invited'].includes(a.state)&&!stale(a)
const terms=x=>x.until?stamp(x.until):tr("Постоянно")
const actions=[
 ['overview',tr('Обзор'),'LayoutGrid'],
 ['directory',tr('Читатели и авторы'),'Users','directory.read'],
 ['orderregistry',tr('Реестр заказов'),'ShoppingBag','orders.inspect'],
 ['users',tr("Пользователи"),'Users','account.manage'],['grants',tr("Сотрудники"),'ShieldCheck','role.confirm'],
 ['queue',tr("Модерация книг"),'BookOpenText','review.claim'],['cases',tr("Жалобы"),'MessageSquare','complaint.handle'],
 ['serials',tr("Сроки публикаций"),'Clock3','serial.manage'],
 ['cases',tr("Дела и заявки"),'FileText','case.handle'],['licenses',tr("Допуски авторов"),'Feather','license.handle'],
 ['banners',tr("Реклама книг"),'LayoutGrid','banner.manage'],
 ['books',tr("Витрина"),'LibraryBig','display.edit'],['schedule',tr("Баннеры и полки"),'LayoutGrid','display.schedule'],
 ['support',tr("Обращения"),'MessageSquare','ticket.manage'],['lookup',tr("Поиск заказа"),'Search','order.lookup'],
 ['promos',tr("Акции"),'Tag','promo.prepare'],['promos',tr("Акции"),'Tag','promo.approve'],
 ['money',tr("Возвраты и выплаты"),'Wallet','payment.read'],['orders',tr("Заказы"),'ShoppingBag','payment.read'],
 ['passfund',tr("Фонд абонементов"),'ChartNoAxesCombined','reconcile.read'],['passes',tr("Абонементы"),'BookOpen','pass.manage'],['prints',tr("Печатные заказы"),'BookOpen','print.manage'],['demand',tr("Спрос на форматы"),'ChartNoAxesCombined','analytics.read'],['analytics',tr("Аналитика продаж"),'ChartNoAxesCombined','analytics.read'],['reconcile',tr("Сверка"),'ChartNoAxesCombined','reconcile.read'],['settings',tr("Настройки"),'Settings','settings.manage'],
 ['log',tr("Журнал доступа"),'History','access.log'],['log',tr("Журнал событий"),'History','audit.read'],
 ['matrix',tr("Матрица прав"),'LockKeyhole']
]
function metrics(){
 const count=(a,p)=>a?.filter(p).length||0
 const opened=t=>t.status!=='closed'
 const unresolved=c=>c.state==='open'
 const money=[...(S.transactions||[]),...(S.requests||[])]
 const all=[...(S.reconciliation||[]),...(S.reconciledPayouts||[])]
 switch(S.me.role){
 case 'admin':return [[tr("Пользователи"),(S.users||[]).length,'users','Users'],[tr("Ждут согласования"),count(S.appointments,a=>pending(a)&&a.state==='pending'),'grants','Clock3',tr("На согласовании")],[tr("Активные сессии"),(S.users||[]).reduce((n,u)=>n+u.sessions,0),'users','ShieldCheck']]
 case 'editor':return [[tr("На витрине"),count(S.editions,b=>b.available),'books','LibraryBig',tr("В продаже")],[tr("Скрыто"),count(S.editions,b=>!b.available),'books','Eye',tr("Скрыта")],[tr("Показы"),S.schedule?.length||0,'schedule','LayoutGrid']]
 case 'moderator':return [[tr("На проверке"),(S.queue||[]).length,'queue','BookOpen'],[tr("Назначено мне"),count(S.queue,b=>b.reviewer===S.me.id),'queue','UserRound',tr("У меня")],[tr("Жалобы"),count(S.cases,unresolved),'cases','MessageSquare',tr("Открыто")]]
 case 'rights':return [[tr("Открытые дела"),count(S.cases,unresolved),'cases','FileText',tr("Открыто")],[tr("Просрочки публикаций"),count(S.serials,s=>s.state==='late'),'serials','Clock3'],[tr("Допуски"),S.licenses?.length||0,'licenses','Feather']]
 case 'support':return [[tr("В очереди"),count(S.inbox,opened),'support','MessageSquare'],[tr("Эскалация"),count(S.inbox,t=>t.status==='urgent'),'support','Bell',tr("Эскалация")],[tr("Закрыто"),count(S.inbox,t=>!opened(t)),'support','CircleCheck',tr("Закрыто")]]
 case 'auditor':return [[tr("События"),S.events?.length||0,'log','History'],[tr("Заказы"),S.reconciliation?.length||0,'reconcile','FileText'],[tr("Расхождения"),count(all,x=>x.actual!==x.expected),'reconcile','ChartNoAxesCombined',tr("Расхождение")]]
 default:return [[tr("К подготовке"),count(money,x=>['refund','request'].includes(x.state)),'money','FileText'],[tr("К подтверждению"),count(money,x=>x.state==='prepared'),'money','Clock3',tr("На подтверждении")],[tr("Расхождения"),count(all,x=>x.actual!==x.expected),'reconcile','ChartNoAxesCombined',tr("Расхождение")]]
 }
}
function people(){
 return table([tr("Профиль"),tr("Роль"),tr("Сессии"),tr("Доступ"),tr("Действия")],S.users.map(u=>[
 `<div class="row"><span class="avatar">${initials(u.name)}</span><div><b>${esc(u.name)}</b><small>№${u.id}${u.id===S.me.id?` ${tr("· Вы")}`:''}</small></div></div>`,
 esc(u.superadmin?tr("Суперадмин"):tr(roles[u.role])||tr("Без роли"))+(u.staff?'<small>'+(u.mfa?(S.portal&& !u.superadmin?tr("Пароль"):tr("Два фактора")):tr("Тестовый вход"))+'</small>':''),
 u.sessions,u.blocked?pill(tr("Заблокирован"),'changes'):u.role==='revoked'||stale(u)?pill(tr("Нет доступа")):pill(tr("Активен"),'paid'),
 u.id===S.me.id?'—':pair(u.superadmin?tr("Владелец"):op('access',u.blocked?tr("Разблокировать"):tr("Ограничить"),u.id),u.sessions&&!u.superadmin&&can('session.revoke')?op('endsessions',tr("Завершить сессии"),u.id,'text'):'')]))
}
function grants(){
 return `<div class="subheading"><h2>${trHtml("Приглашения и назначения")}</h2>${S.me.superadmin?op('grant',tr("Пригласить"),0,'primary','Plus'):''}</div>
 <p class="muted">${trHtml("Финансовые роли, доступ к документам, назначение администратора и экстренный доступ согласуют два администратора.")}</p>
 ${table(['№',tr("Назначение"),tr("Инициатор"),tr("Срок роли"),tr("Статус"),tr("Решение")],S.appointments.map(a=>['№'+a.id,'<b>'+tr(roles[a.role])+(a.allow_export?' + CSV':'')+'</b><small>'+(a.target?person(a.target):tr("Новый сотрудник"))+' · '+esc(a.reason)+' '+esc(a.incident)+'</small>',person(a.issuer)+(a.approver?`<small>${trHtml("Согласовал:")} `+person(a.approver)+'</small>':''),terms(a),pill(stale(a)?tr("Истекло"):grantState[a.state],pending(a)?'pending':''),pending(a)?pair(a.state==='pending'&&a.issuer!==S.me.id&&a.target!==S.me.id?op('confirmgrant',tr("Согласовать"),a.id):'',op('cancelgrant',tr("Отменить"),a.id,'text')):'—']))}
 <h3>${trHtml("Служебные аккаунты")}</h3>
 ${table([tr("Сотрудник"),tr("Роль"),tr("Срок"),tr("Управление")],S.users.filter(u=>u.staff).map(u=>[person(u.id),u.superadmin?tr("Суперадмин"):tr(roles[u.role])||tr("Отозвана"),terms(u),u.id===S.me.id?tr("Ваш аккаунт"):u.superadmin?tr("Владелец"):u.blocked?tr("Заблокирован"):pair(S.me.superadmin?op('grant',tr("Назначить роль"),u.id):'',S.me.superadmin?btn('worktask',tr('Права сотрудника'),'text','','rights:'+u.id):'',u.role!=='revoked'?op('revoke',tr("Отозвать"),u.id,'text'):'')]))}`
}
function matrix(){
 const rows=Object.entries(roles).map(([role,label])=>({role,label,owner:false}))
 rows.push({role:'admin',label:tr("Суперадмин"),owner:true})
 return `<p class="muted">${trHtml("Для закрытых материалов дополнительно проверяются назначение, владелец и срок.")}</p>`+table([tr("Роль"),tr("Область"),tr("Разрешённые действия")],rows.map(({role,label,owner})=>{
  const mine=role===S.me.role&&owner===S.me.superadmin
  const rights=mine?S.me.permissions:permissions(role,owner)
  return [`<b>${tr(label)}</b>${mine?`<small>${trHtml("Ваша роль")}</small>`:''}`,tr(scopes[role]),'<div class="pills">'+rights.map(x=>'<span title="'+x+'">'+tr(descriptions[x])+'</span>').join('')+'</div>']
 }))
}
function cases(){
 return table([tr("Дело"),tr("Объект"),tr("Срок"),tr("Состояние"),tr("Действия")],S.cases.map(c=>[
 '№'+c.id+' · '+issue[c.kind],esc(c.title),stamp(c.due),
 c.state==='closed'?pill(tr("Закрыто"),'paid'):pill(`${tr("Открыто ·")} `+(c.assignee===S.me.id?tr("у меня"):c.assignee?tr("занято"):tr("новое")),c.due<Date.now()?'changes':'pending'),
 c.prior===S.me.id?tr("Нужен другой специалист"):c.assignee===S.me.id?op('opencase',tr("Открыть"),c.id):!c.assignee?op('takecase',tr("Взять в работу"),c.id):'—']))
}
async function reconcile(){
 const checkoutRows=await api('checkoutreconcile')
 const group=rows=>table(['№',tr("Дата"),tr("Ожидается"),tr("В журнале"),tr("Результат")],rows.map(o=>[o.id,date(o.created),money(o.expected),money(o.actual),o.expected===o.actual?pill(tr("Совпадает"),'paid'):pill(tr("Расхождение"),'changes')]))
 return (can('reconcile.export')?op('export',tr("Скачать CSV"),'','secondary','FileText'):'')+`<p class="muted">${trHtml("Внутренняя сверка начислений и выплат в тестовом журнале. Выписка банка не подключена.")}</p><h3>${trHtml("Начисления по заказам")}</h3>`+group(S.reconciliation)+`<h3>${trHtml("Выплаты авторам")}</h3>`+group(S.reconciledPayouts)+
  `<h3>${trHtml("Оформления корзины")}</h3><p class="muted">${trHtml("Последние 100 тестовых оплат корзины.")}</p>`+
  table([tr("Оформление"),tr("Оплачено"),tr("По заказам"),tr("Возвращено"),tr("Книг"),tr("Расхождение")],checkoutRows.map(r=>[
   '№'+r.id,money(r.total),money(r.gross),money(r.refunded),r.actual_count+` ${tr("из")} `+r.expected_count,
   r.actual_count===r.expected_count&&r.gross===r.total?'—':money(r.total-r.gross)+(r.actual_count!==r.expected_count?` ${tr("· Состав отличается")}`:'')]))
}
function moneyArea(){
 const control=can('payment.approve')
 const row=(o,kind)=>{
  const key=kind+':'+o.id
  const action=o.state==='prepared'&&control&&o.prepared!==S.me.id?pair(op('settle',tr("Подтвердить"),key),op('reject',tr("Отклонить"),key,'text')):can('payment.prepare')&&['request','refund'].includes(o.state)?op('settle',tr("Подготовить"),key):'—'
  return ['№'+o.id+' · '+date(o.created),esc(o.name||o.title)+'<small>'+esc(o.reason)+'</small>',money(o.amount),badge(o.state),action]
 }
 const group=(data,type)=>table([tr("Заявка"),tr("Основание"),tr("Сумма"),tr("Статус"),tr("Действия")],data.map(x=>row(x,type)))
 return `<p class="muted">${trHtml("Тестовый расчёт.")} `+(control?tr("Доступно решение по заявкам, подготовленным другим сотрудником."):tr("После подготовки заявку проверяет финансовый контролёр."))+`</p><h3>${trHtml("Возвраты")}</h3>`+group(S.transactions.filter(o=>o.state!=='paid'),'refund')+`<h3>${trHtml("Выплаты")}</h3>`+group(S.requests,'payout')
}
function showQueue(){
 return table([tr("Рукопись"),tr("Жанр"),tr("Срок проверки"),tr("Статус"),tr("Действия")],S.queue.map(b=>[mini(b),esc(tr(b.genre))+'<small>'+esc(b.age)+' · v'+b.version+'</small>',stamp(b.submitted+172800000),pill(b.reviewer===S.me.id?tr("У меня"):b.reviewer?tr("В работе"):tr("Новая"),b.submitted+172800000<Date.now()?'changes':'pending'),b.reviewer===S.me.id?pair(can('review.read')?op('review',tr("Проверить"),b.id):'',op('passreview',tr("Освободить"),b.id,'text')):b.reviewer?'—':op('claimreview',tr("Взять в работу"),b.id)]))
}
function showSupport(){
 return table([tr("Обращение"),tr("Читатель"),tr("Тема"),tr("Этап"),tr("Действия")],S.inbox.map(t=>['№'+t.id+' · '+date(t.created),esc(t.name),esc(t.message.slice(0,130)),pill(ticketState[t.status],t.status==='urgent'?'changes':t.status==='closed'?'paid':'pending'),op('ticket',tr("Открыть"),t.id)]))
}
function showBooks(){
 return `<div class="subheading"><h3>${trHtml("Опубликованные книги")}</h3>`+(can('genres.edit')?op('genre',tr("Добавить жанр"),'','secondary','Plus'):'')+'</div>'+table([tr("Книга"),tr("Жанр"),tr("Показ"),tr("Действия")],S.editions.map(b=>[mini(b),esc(tr(b.genre)),b.available?pill(tr("В продаже"),'paid'):pill(tr("Скрыта"),'changes'),pair(op('visibility',b.hidden?tr("Вернуть"):tr("Скрыть"),b.id),b.available?op('feature',tr("В начало"),b.id,'text'):'')]))
}
function schedule(){
 return `<div class="subheading"><h3>${trHtml("Порядок показов")}</h3>`+op('display',tr("Новый показ"),'','primary','Plus')+`</div><p class="muted">${trHtml("Приоритет от 0 до 100. Выше показывается подборка с большим значением. Отключите её, чтобы вернуть предыдущий показ.")}</p>`+table([tr("Название"),tr("Позиция"),tr("Начало и конец"),tr("Статус"),tr("Управление")],S.schedule.map(d=>[esc(d.label),d.priority+' · '+(d.kind==='hero'?tr("Баннер"):tr("Полка")),stamp(d.start)+'<small>'+stamp(d.end)+'</small>',pill(!d.enabled?tr("Выключено"):d.start>Date.now()?tr("Запланировано"):d.end&&d.end<=Date.now()?tr("Завершено"):tr("Активно")),pair(op('preview',tr("Просмотр"),d.id,'text'),op('toggledisplay',d.enabled?tr("Отключить"):tr("Включить"),d.id))]))
}
function settings(){
 return table([tr("Функция"),tr("Состояние"),tr("Решение")],[['sales',tr("Покупки"),S.salesOpen],['submissions',tr("Новые рукописи"),S.submissions]].map(([k,n,on])=>[n,pill(on?tr("Работает"):tr("Приостановлено"),on?'paid':'changes'),op('setting',on?tr("Приостановить"):tr("Включить"),k)]))+`<h3>${trHtml("История настроек")}</h3>`+table([tr("Версия"),tr("Дата"),tr("Функция"),tr("Значение"),tr("Автор")],S.settings.map(o=>[o.id,date(o.created),o.setting==='sales'?tr("Покупки"):tr("Приём рукописей"),o.value==='on'?tr("Вкл"):tr("Выкл"),person(o.actor)]))
}
const renderers={
 directory:directoryPage,orderregistry:orderRegistry,
 banners:bannerDesk,passfund:fundPage,passes:()=>passPage(true),prints:()=>printPage(true),demand:demandDesk,analytics:analyticsPage,serials:serialDesk,promos:promotions,users:people,grants,queue:showQueue,cases,books:showBooks,schedule,support:showSupport,money:moneyArea,reconcile,settings,matrix,
 licenses:()=>table([tr("Автор"),tr("Территория"),tr("Срок"),tr("Решение")],S.licenses.map(u=>[esc(u.name),esc(u.territory)||tr("Демо"),stamp(u.license_until),op('suspend',tr("Приостановить"),u.id)])),
 lookup:()=>`<form class="stack panel narrow" id="lookup"><label>${trHtml("Номер заказа")}<input type="number" required min="1" name="orderNo" placeholder="${trHtml("Например, 1")}"></label><button class="primary">${trHtml("Найти заказ")}</button></form>`,
 orders:()=>table([tr("Заказ"),tr("Книга"),tr("Оплата"),tr("Автору"),tr("Статус")],S.transactions.map(o=>['№'+o.id+' · '+date(o.created),esc(o.title),money(o.amount)+(o.discount?`<small>${trHtml("Скидка")} `+money(o.discount)+' · '+(o.funding==='platform'?tr("площадка"):tr("автор"))+'</small>':''),money(o.state==='refunded'?0:o.royalty),badge(o.state)])),
 log:()=>table([tr("Событие"),tr("Дата и время"),tr("Исполнитель"),tr("Действие")],S.events.map(e=>['№'+e.id,stamp(Date.parse(e.created.replace(' ','T')+'Z')),(tr(roles[e.actor_role])||tr("Участник"))+' · №'+e.actor,esc(systemMessage(e.event))]))
}
const groups=[
 ['Обзор', ['overview']],
 ['Доступ и безопасность',['directory','users','grants','matrix','settings','log']],
 ['Книги и витрина',['queue','cases','licenses','serials','books','schedule','banners','promos']],
 ['Заказы и финансы',['orderregistry','orders','lookup','money','prints','passes','passfund','reconcile','analytics','demand']],
 ['Поддержка',['support']]
]

function navigation(menu,tab){
 return groups.map(([label,keys])=>{
  const items=keys.map(key=>menu.find(item=>item[0]===key)).filter(Boolean)
  if(!items.length)return ''
  return `<div class="rail-group">${label==='Обзор'?'':`<h2>${trHtml(label)}</h2>`}
  ${items.map(([key,title,glyph])=>`<a href="#admin/${key}" ${tab===key?'class="chosen" aria-current="page"':''}>${icon(glyph,18)}${title}</a>`).join('')}</div>`
 }).join('')
}

export async function adminArea(tab){
 if(!S.me?.permissions||!staffRoles.includes(S.me.role))return empty(tr("Требуется служебный аккаунт"))
 const menu=actions.filter(a=>!a[3]||can(a[3]))
 const authorized=menu.find(a=>a[0]===tab)
 const unavailable=tab&&!authorized
 const selected=authorized||menu[0]
 tab=selected[0]
 pageTitle(selected[1])
 const q=new URLSearchParams(location.hash.split('?')[1]).get('filter')||''
 const cards=metrics().filter(([, ,path])=>menu.some(item=>item[0]===path))
 const content=unavailable?empty(tr('Раздел недоступен'),tr('Выберите раздел из меню.')):tab==='overview'?
  `<div class="staff-shortcuts">${groups.slice(1).map(([label,keys])=>{
   const items=keys.map(key=>menu.find(item=>item[0]===key)).filter(Boolean)
   return items.length?`<section><h2>${trHtml(label)}</h2>${items.map(([key,title,glyph])=>link('admin/'+key,icon(glyph,18)+title+icon('ChevronRight',16))).join('')}</section>`:''
  }).join('')}</div>`:await renderers[tab]()
 return `<div class="desk ${S.me.superadmin?'owner-desk':''}">
 <aside class="rail">
  <div class="identity"><span class="avatar">${initials(S.me.name)}</span><div><strong>${esc(S.me.name)}</strong><small>${S.me.superadmin?tr("Суперадмин"):tr(roles[S.me.role])}</small></div></div>
  <nav aria-label="${trHtml('Разделы кабинета')}">${navigation(menu,tab)}</nav>
  <details class="rail-mobile"><summary>${icon('LayoutGrid',18)}${trHtml('Разделы кабинета')}${icon('ChevronDown',18)}</summary>
   <nav aria-label="${trHtml('Разделы кабинета')}">${navigation(menu,tab)}</nav></details>
  ${document.documentElement.hasAttribute('data-admin')?'':`<div class="railfoot">${btn('logout',tr("Выйти"),'plain','LogOut')}</div>`}</aside>
 <section class="workspace"><div class="desk-hero"><div><span class="eyebrow">${S.adminDemo||S.demos?tr("Демо ·")+' ':''}${S.me.superadmin?tr("Кабинет суперадмина"):tr("Управление платформой")}</span><h1>${selected[1]}</h1></div>
  <div class="refresh-controls">${btn('refresh',tr("Обновить"),'secondary','RefreshCw')}<small data-refresh-status role="status"></small></div></div>
 ${S.alerts?.length?note(tr("Аварийные назначения:")+' '+S.alerts.map(a=>'№'+a.id+' · '+esc(a.incident)+' '+tr("до")+' '+stamp(a.until)).join(', ')):''}
 ${S.me.until?note(tr("Временный доступ до")+' '+stamp(S.me.until)):''}
 ${tab==='overview'&&!unavailable&&cards.length?`<div class="counters">${cards.map(([name,value,path,i,filter])=>link('admin/'+path+(filter?'?filter='+encodeURIComponent(filter):''),`<div class="between">${icon(i,22)}${icon('ChevronRight',16)}</div><strong>${value}</strong><span>${name}</span>`)).join('')}</div>`:''}
 ${content.includes('<tbody')&&tab!=='matrix'?`<div class="desksearch">${icon('Search')}<input type="search" placeholder="${trHtml("Поиск по разделу")}" aria-label="${trHtml("Поиск по разделу")}" id="desksearch" value="${esc(q)}"><span id="matches" role="status"></span></div>
 <p class="notice" id="desk-empty-search" hidden>${trHtml('Ничего не найдено')}</p>`:''}
 <div class="results">${content}</div></section></div>`
}
export function filterRows(){
 const input=$('#desksearch')
 if(!input)return
 const rows=[...document.querySelectorAll('.results tbody tr')]
 const query=input.value.toLocaleLowerCase().trim()
 for(const row of rows)row.hidden=!row.textContent.toLocaleLowerCase().includes(query)
 const count=rows.filter(row=>!row.hidden).length
 $('#matches').textContent=count+' '+tr("из")+' '+rows.length
 $('#desk-empty-search').hidden=!query||count>0
}
document.addEventListener('input',e=>{if(e.target.id==='desksearch')filterRows()})
