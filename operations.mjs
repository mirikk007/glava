import {active,effective,check,valid,str,day} from './security.mjs'
import {accountRights} from './workspaces.mjs'
import {roles,isStaff} from './public/policy.js'
export const masked=email=>email?email[0]+'•••@'+email.split('@')[1]:'Демо-профиль'
const parse=JSON.parse
const openCase=(ctx,kind,reporter,author,book,details,version=null,previous=null)=>ctx.run(
 'INSERT INTO cases(kind,reporter,author,book,details,version,previous,created,due) VALUES(?,?,?,?,?,?,?,?,?)',
 kind,reporter,author,book,details,version,previous,Date.now(),Date.now()+2*day).lastInsertRowid
const caseRole=kind=>['content','feedback','rebuttal'].includes(kind)?'moderator':'rights'
const current=(ctx,setting)=>ctx.one('SELECT value FROM options WHERE setting=? ORDER BY id DESC LIMIT 1',setting)?.value
export const enabled=(ctx,setting)=>current(ctx,setting)!=='off'
function activeReviewer(ctx,user){
 const account=ctx.one('SELECT role,blocked,until FROM users WHERE id=?',user)
 return active(account)&&accountRights(ctx,user,account.role,false).includes('review.claim')
}
function usable(ctx,user,role){
 const u=ctx.one('SELECT role,blocked,until FROM users WHERE id=?',user)
 return active(u)&&u.role===role
}
const staffList=(ctx,role)=>ctx.all('SELECT users.id,name,role,blocked,until FROM users JOIN workforce ON user=users.id WHERE role=?',role).filter(active).map(({id,name})=>({id,name}))
export function extendState(ctx,r){
 const {one,all,uid,role,can,demo}=ctx
 const now=Date.now()
 if(demo)r.demos=all("SELECT d.user id,u.name,u.role,u.verified,d.alias FROM demos d JOIN users u ON u.id=d.user WHERE u.blocked=0 AND u.role!='revoked' AND (u.until IS NULL OR u.until>?)",now)
 r.genres=all("SELECT DISTINCT value FROM options WHERE setting='genre' ORDER BY value").map(x=>x.value)
 const displays=all('SELECT * FROM displays ORDER BY priority DESC,id DESC').map(d=>({...d,books:parse(d.books)}))
 r.displays=displays.filter(d=>d.enabled&&d.start<=now&&(!d.end||d.end>now)).map(d=>({...d,books:d.books.filter(id=>r.books.some(b=>b.id===id&&!b.hidden))}))
 r.salesOpen=enabled(ctx,'sales')
 if(can('personal.use')){
  r.notifications=all('SELECT * FROM notifications WHERE user=? ORDER BY id DESC',uid)
  r.myCases=all(`SELECT id,kind,book,state,created,decision,
   CASE WHEN reporter=? THEN details ELSE 'Замечание к вашей публикации №'||post END details,
   due,reply,previous,post,hidden_post,reporter=? own,EXISTS(SELECT 1 FROM cases c WHERE c.previous=cases.id) appealed
   FROM cases WHERE reporter=? OR (author=? AND post IS NOT NULL AND state='closed') ORDER BY id DESC`,uid,uid,uid,uid)
 }
 if(can('account.manage')){
  r.users=all(`SELECT u.id,name,role,blocked,verified,until,otp IS NOT NULL mfa,w.user IS NOT NULL staff, EXISTS(SELECT 1 FROM platform_owner p WHERE p.user=u.id) superadmin,
   (SELECT count(*) FROM sessions WHERE user=u.id AND expires>?) sessions FROM users u LEFT JOIN workforce w ON w.user=u.id
   WHERE pass IS NOT NULL OR w.user IS NOT NULL OR u.id IN (SELECT user FROM demos) ORDER BY u.id DESC`,now)
  r.appointments=all('SELECT id,target,role,issuer,reason,created,until,expires,approver,state,incident,allow_export FROM appointments WHERE issuer IS NOT NULL ORDER BY id DESC')
  r.settings=all("SELECT * FROM options WHERE setting IN ('sales','submissions') ORDER BY id DESC")
  r.submissions=enabled(ctx,'submissions')
 }
 if(can('access.log')||can('audit.read')){
  r.events=all("SELECT id,actor,actor_role,event,category,created FROM audit WHERE ? OR category='access' ORDER BY id DESC LIMIT 500",+can('audit.read'))
  r.alerts=all("SELECT id,incident,state,until,role FROM appointments WHERE incident!='' AND state IN ('pending','active','invited') AND until>?",now)
 }
 if(can('review.claim')){
  r.queue=all("SELECT b.id,b.version,b.draft,b.reviewer,b.owner,b.submitted,u.name author FROM books b JOIN users u ON u.id=b.owner WHERE state='pending' ORDER BY submitted")
   .filter(b=>b.owner!==uid).map(({draft,reviewer,...b})=>{
    const {title,genre,age,cover,price}=parse(draft)
    return {...b,title,genre,age,cover,price,reviewer:reviewer&&activeReviewer(ctx,reviewer)?reviewer:null}
   })
 }
 if(can('license.handle')||can('complaint.handle')){
  r.cases=all(`SELECT c.id,c.book,c.author,c.kind,c.assignee,c.state,c.created,c.previous,c.due,u.name,b.live,
   (SELECT assignee FROM cases WHERE id=c.previous) prior FROM cases c LEFT JOIN users u ON u.id=c.author LEFT JOIN books b ON b.id=c.book ORDER BY c.id DESC`)
   .filter(c=>c.kind!=='deadline'&&caseRole(c.kind)===role&&(c.state==='open'||c.assignee===uid))
   .map(({live,assignee,...c})=>({...c,title:live?parse(live).title:c.name,assignee:c.state==='open'&&!usable(ctx,assignee,role)?null:assignee}))
  if(can('license.handle'))r.licenses=all("SELECT u.id,name,license_until,territory FROM users u WHERE role='author' AND verified=1")
 }
 if(can('display.edit')){
  r.editions=all("SELECT b.id,b.live,b.hidden,b.hold,b.restricted,b.rank,u.name author FROM books b JOIN users u ON b.owner=u.id WHERE live IS NOT NULL ORDER BY rank DESC").map(({live,...row})=>{
   const {title,genre,cover}=parse(live)
   return {...row,title,genre,cover,available:r.books.some(b=>b.id===row.id&&!b.hidden)}
  })
 }
 if(can('display.schedule'))r.schedule=displays
 if(can('ticket.manage')){
  r.agents=staffList(ctx,role)
  r.inbox=all('SELECT t.*,u.name FROM tickets t JOIN users u ON u.id=t.user ORDER BY t.id DESC')
   .map(t=>({...t,assigned:r.agents.some(a=>a.id===t.assigned)?t.assigned:null}))
 }
 if(can('payment.read')){
  r.transactions=all('SELECT * FROM orders ORDER BY id DESC')
  r.requests=all('SELECT p.*,u.name FROM payouts p JOIN users u ON u.id=p.owner ORDER BY p.id DESC')
 }
 if(can('reconcile.read')){
  if(r.me&&['auditor','finance'].includes(role)&&one("SELECT id FROM appointments WHERE target=? AND role=? AND state='active' AND allow_export=1 AND approver IS NOT NULL",uid,role))r.me.permissions.push('reconcile.export')
  r.reconciliation=all(`SELECT o.id,o.created,o.state,o.amount,o.royalty,o.list_amount,o.discount,o.funding,
   CASE WHEN o.state='refunded' THEN 0 ELSE o.royalty END expected,
   coalesce(sum(l.amount),0) actual FROM orders o LEFT JOIN ledger l ON l.ref=o.id AND l.kind IN ('sale','refund') GROUP BY o.id ORDER BY o.id DESC`)
  r.reconciledPayouts=all(`SELECT p.id,p.created,p.state,p.amount,CASE WHEN p.state='done' THEN p.amount ELSE 0 END expected,coalesce(-l.amount,0) actual FROM payouts p LEFT JOIN ledger l ON l.ref=p.id AND l.kind='payout' ORDER BY p.id DESC`)
 }
 return r
}

export function operations(ctx){
 const {action,p,id,run,one,uid,role,book,visible,requireRight,audit}=ctx
 const reason=str(p.reason,800),now=Date.now()
 const notify=(user,msg)=>run('INSERT INTO notifications(user,body) VALUES(?,?)',user,msg)
 if(action==='setting'){
  requireRight('settings.manage')
  valid(['sales','submissions'].includes(p.setting)&&typeof p.enabled==='boolean'&&reason,'Укажите причину')
  run('INSERT INTO options(setting,value,actor) VALUES(?,?,?)',p.setting,p.enabled?'on':'off',uid)
  audit((p.setting==='sales'?'Продажи':'Приём рукописей')+(p.enabled?' включены':' приостановлены')+' · '+reason,'access');return {}
 }
 if(action==='claimreview'||action==='passreview'){
  requireRight('review.claim')
  const b=book(id)
  check(b?.state==='pending'&&b.owner!==uid&&p.version===b.version,'Версия уже изменилась')
  if(action==='claimreview')check(!activeReviewer(ctx,b.reviewer),'Уже в работе')
  else check(b.reviewer===uid)
  run('UPDATE books SET reviewer=? WHERE id=?',action==='claimreview'?uid:null,id)
  audit((action==='claimreview'?'Назначена':'Освобождена')+' рукопись №'+id+' v'+b.version,'review');return {}
 }
 if(action==='license'){
  requireRight('book.write')
  valid(reason&&effective(ctx.u)!=='seller','Введите сведения о правах')
  valid(!one("SELECT id FROM cases WHERE kind='license' AND state='open' AND author=?",uid),'Заявка уже подана')
  openCase(ctx,'license',uid,uid,null,reason)
  audit('Заявка на допуск №'+uid,'rights');return {}
 }
 if(action==='report'){
  requireRight('issue.report')
  const b=book(id)
  valid(b?.live&&visible(b)&&reason&&['content','rights'].includes(p.kind),'Проверьте книгу и основание')
  const n=openCase(ctx,p.kind,uid,b.owner,id,reason,b.live)
  audit('Новая жалоба №'+n+' на книгу №'+id,'case');return {}
 }
 if(action==='appeal'){
  requireRight('issue.report')
  const c=one('SELECT * FROM cases WHERE id=?',id)
  check(c?.state==='closed'&&!c.previous&&reason&&!one('SELECT id FROM cases WHERE previous=?',id))
  check(c.kind==='feedback'?(c.hidden_post?c.author:c.reporter)===uid:c.reporter===uid)
  const n=openCase(ctx,c.post?'rebuttal':'appeal',uid,c.author,c.book,reason,c.version,c.id)
  if(c.post)run('UPDATE cases SET post=?,post_revision=? WHERE id=?',c.post,c.post_revision,n)
  audit('Апелляция №'+n+' по делу №'+id,'case');return {}
 }
 if(action==='suspend'){
  requireRight('license.handle')
  const author=one("SELECT id FROM users WHERE id=? AND verified=1 AND role='author'",id)
  check(author&&reason)
  run('UPDATE users SET verified=0,license_note=? WHERE id=?',reason,id)
  notify(id,'Продажи приостановлены. '+reason)
  audit('Остановлены продажи автора №'+id,'rights');return {}
 }
 if(['takecase','opencase','decidecase','releasecase'].includes(action)){
  const c=one('SELECT * FROM cases WHERE id=?',id)
  check(c&&c.kind!=='deadline'&&caseRole(c.kind)===role&&c.author!==uid&&c.reporter!==uid)
  requireRight(({license:'license.handle',feedback:'complaint.handle',rebuttal:'complaint.handle',content:'complaint.handle',rights:'case.handle',appeal:'appeal.handle'})[c.kind])
  const prev=c.previous?one('SELECT kind,assignee,details,decision,hidden_post,reporter FROM cases WHERE id=?',c.previous):null
  check(prev?.assignee!==uid,'Апелляцию рассматривает другой специалист')
  if(action==='takecase'){
   check(c.state==='open'&&!usable(ctx,c.assignee,role))
   run('UPDATE cases SET assignee=? WHERE id=?',uid,id)
   audit('Назначено дело №'+id,'case');return {}
  }
  check(c.assignee===uid)
  if(action==='opencase'){
   audit('Открыты материалы дела №'+id,'case')
   const data=c.version?parse(c.version):null
   return {details:c.details,decision:c.decision,prev,title:data?.title,description:data?.description,post:c.post,score:data?.score,chapters:role==='moderator'?data?.chapters:undefined}
  }
  check(c.state==='open')
  if(action==='releasecase'){
   run('UPDATE cases SET assignee=NULL WHERE id=?',id)
   audit('Дело возвращено в очередь №'+id,'case');return {}
  }
  valid(reason,'Укажите мотивированное решение')
  let result
  if(c.post){
   valid(['dismiss','hidepost','restorepost'].includes(p.verdict),'Неизвестное решение')
   const isHide=p.verdict==='hidepost',isRestore=p.verdict==='restorepost'
   if(isHide||isRestore){
    check(isHide?!prev?.hidden_post:prev?.hidden_post,'Действие недоступно')
    check(run('UPDATE discussions SET state=? WHERE id=? AND revision=? AND state=?',
     isHide?'hidden':'visible',c.post,c.post_revision,isHide?'visible':'hidden').changes,
     'Запись изменена или удалена. Закройте дело без изменения статуса.',409)
   }
   run('UPDATE cases SET hidden_post=? WHERE id=?',isHide?1:isRestore?0:prev?.hidden_post||0,id)
   result=isHide?'Публикация скрыта':isRestore?'Публикация восстановлена':'Без изменения статуса'
   for(const user of new Set([c.author,prev?.reporter])){
    if(user&&user!==c.reporter)notify(user,'Решение по делу №'+id+' · '+result+'. '+reason)
   }
  }else if(c.kind==='license'||prev?.kind==='license'){
   valid(['allow','deny','revise'].includes(p.verdict),'Выберите решение')
   if(p.verdict==='allow'){
    valid(str(p.territory)&&Number.isSafeInteger(p.until)&&p.until>now,'Укажите территорию и будущую дату окончания')
    run('UPDATE users SET verified=1,license_until=?,territory=?,license_note=? WHERE id=?',p.until,str(p.territory),reason,c.author)
    result='Продажи разрешены'
   }else{
    result=p.verdict==='deny'?'Отказано':'Запрошены уточнения'
    run('UPDATE users SET license_note=? WHERE id=?',reason,c.author)
   }
  }else{
   valid(p.verdict==='dismiss'||(role==='moderator'?p.verdict==='hold':['restrict','release'].includes(p.verdict)),'Недопустимое решение')
   if(p.verdict==='hold'){
    requireRight('review.hold')
    run('UPDATE books SET hold=? WHERE id=?',now+day,c.book)
   }
   if(p.verdict==='restrict')run('UPDATE books SET restricted=1 WHERE id=?',c.book)
   if(p.verdict==='release')run('UPDATE books SET restricted=0,hold=0 WHERE id=?',c.book)
   result=({dismiss:'Без изменения статуса',hold:'Скрыто на 24 часа',restrict:'Снято с продажи по претензии',release:'Ограничение снято'})[p.verdict]
   notify(c.author,'Книга №'+c.book+' · '+result+'. '+reason)
  }
  run("UPDATE cases SET state='closed',decision=?,closed=? WHERE id=?",result+'. '+reason,now,id)
  if(c.reporter)notify(c.reporter,'Решение по делу №'+id+' · '+result+'. '+reason)
  audit('Дело №'+id+' · '+result,'case');return {}
 }
 if(action==='genre'){
  requireRight('genres.edit')
  const label=str(p.label,60)
  valid(label&&!one("SELECT id FROM options WHERE setting='genre' AND value=?",label),'Жанр уже существует или не указан')
  run("INSERT INTO options(setting,value,actor) VALUES('genre',?,?)",label,uid)
  audit('Добавлен жанр '+label,'display');return {}
 }
 if(action==='display'||action==='toggledisplay'){
  requireRight('display.schedule')
  if(action==='toggledisplay'){
   check(run('UPDATE displays SET enabled=1-enabled WHERE id=?',id).changes)
   audit('Изменён показ подборки №'+id,'display');return {}
  }
  valid(['hero','shelf'].includes(p.kind)&&str(p.label)&&Array.isArray(p.books)&&p.books.length>=1&&p.books.length<=6,'Выберите от одной до шести книг')
  valid(p.books.every(i=>Number.isInteger(i)&&book(i)&&visible(book(i)))&&new Set(p.books).size===p.books.length,'Нужны разные опубликованные книги')
  valid(Number.isSafeInteger(p.start)&&Number.isSafeInteger(p.end)&&(!p.end||p.end>p.start)&&Number.isInteger(p.priority)&&p.priority>=0&&p.priority<=100,'Проверьте срок и приоритет')
  const key=run('INSERT INTO displays(kind,label,books,start,end,priority,description) VALUES(?,?,?,?,?,?,?)',p.kind,str(p.label,50),JSON.stringify(p.books),p.start,p.end,p.priority,str(p.description,600)).lastInsertRowid
  audit('Запланирована подборка №'+key,'display');return {id:key}
 }
 if(['lookup','supportrefund','resend'].includes(action)){
  requireRight(action==='lookup'?'order.lookup':action==='resend'?'mail.retry':'refund.request')
  const o=one('SELECT o.id,o.user,o.amount,o.title,o.state,o.created,u.email FROM orders o JOIN users u ON u.id=o.user WHERE o.id=?',id)
  check(o,'Заказ не найден',404)
  if(action==='lookup'){
   audit('Поиск заказа №'+id,'support');return {...o,email:masked(o.email)}
  }
  check(o.state==='paid','Проверьте статус заказа')
  if(action==='resend'){
   notify(o.user,'Повторное уведомление. Заказ №'+id+' оплачен. «'+o.title+'» доступна на вашей полке.')
   audit('Повтор уведомления №'+id,'support')
  }else{
   valid(reason,'Укажите основание')
   run("UPDATE orders SET state='refund',reason=? WHERE id=?",reason,id)
   audit('Заявка на возврат №'+id,'support')
  }
  return {}
 }
 if(['answer','workticket','reopen'].includes(action)){
  const t=one('SELECT * FROM tickets WHERE id=?',id)
  check(t)
  if(action==='reopen'){
   requireRight('personal.use')
   check(t.user===uid&&t.status==='closed'&&reason)
   const history=[...parse(t.history),{question:t.message,answer:t.answer}]
   run("UPDATE tickets SET message=?,history=?,answer='',status='open',assigned=NULL WHERE id=?",reason,JSON.stringify(history),id)
  }else if(action==='answer'){
   requireRight('ticket.reply');check(t.assigned===uid&&t.status!=='closed')
   valid(str(p.answer),'Введите ответ')
   run("UPDATE tickets SET answer=?,status='closed' WHERE id=?",str(p.answer,1500),id)
  }else{
   requireRight('ticket.manage')
   check(t.status!=='closed'&&(t.assigned===uid||!usable(ctx,t.assigned,role)))
   const assignee=Number(p.agent)||uid
   check(usable(ctx,assignee,role))
   run('UPDATE tickets SET assigned=?,status=?,internal=? WHERE id=?',assignee,p.escalate?'urgent':'working',str(p.internal,800),id)
  }
  audit('Обращение №'+id+' · '+({workticket:'назначено',reopen:'открыто повторно',answer:'отправлен ответ'})[action],'support')
  return {}
 }
}
