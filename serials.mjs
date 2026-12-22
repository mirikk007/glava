import {check,valid,str,day} from './security.mjs'

export function migrateSerials({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=5)return
 tx(()=>db.exec(`
 CREATE TABLE serials(
  book INTEGER PRIMARY KEY REFERENCES books,
  state TEXT NOT NULL CHECK(state IN ('writing','late','complete','stopped')),
  next_due INTEGER NOT NULL,
  finish_due INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  case_id INTEGER REFERENCES cases
 );
 CREATE INDEX serial_deadlines ON serials(state,next_due);
 ALTER TABLE orders ADD COLUMN serial_terms TEXT;
 CREATE INDEX serial_order_reserves ON orders(book,state) WHERE serial_terms IS NOT NULL;
 PRAGMA user_version=5;
 `))
}

export function serialNotice(db,book,kind,event,body,chapter=null,author){
 db.run(`INSERT INTO notifications(user,kind,event,body,book,chapter)
  SELECT u.id,?,?,?,?,? FROM users u WHERE u.id=? OR u.id IN
   (SELECT user FROM orders WHERE book=? AND state!='refunded')
  ON CONFLICT(user,event) DO NOTHING`,kind,event,body,book,chapter,author??0,book)
}

export function checkDeadlines(db,now=Date.now()){
 const {run,all}=db
 const overdue=all(`SELECT s.book,s.revision,s.next_due,s.finish_due,b.owner,b.live FROM serials s
  JOIN books b ON b.id=s.book WHERE s.state='writing' AND (s.next_due<=? OR s.finish_due<=?)`,now,now)
 for(const row of overdue){
  const title=JSON.parse(row.live).title
  const reason=row.finish_due<=now?'Истёк срок завершения':'Истёк срок выхода главы'
  const details=reason+' · «'+title+'»'
  const id=run(`INSERT INTO cases(kind,book,author,details,created,due) VALUES('deadline',?,?,?,?,?)`,
   row.book,row.owner,details,now,now+2*day).lastInsertRowid
  run("UPDATE serials SET state='late',case_id=?,revision=revision+1 WHERE book=?",id,row.book)
  run("INSERT INTO audit(actor_role,event,category) VALUES('system',?,'serial')",'Открыто дело №'+id+' по срокам книги №'+row.book)
  serialNotice(db,row.book,'deadline','late:'+id,details+'. Продажи приостановлены.',null,row.owner)
 }
}

const serialProjection='FROM serials s LEFT JOIN cases c ON c.id=s.case_id'
export function serialState(ctx,result){
 if(ctx.can('serial.manage')){
  result.serials=ctx.all(`SELECT s.*,json_extract(b.live,'$.title') title,u.name author ${serialProjection}
   JOIN books b ON b.id=s.book JOIN users u ON u.id=b.owner
   ORDER BY CASE s.state WHEN 'late' THEN 0 WHEN 'writing' THEN 1 ELSE 2 END,s.next_due`)
  result.serialCases=ctx.all(`SELECT c.id,c.book,c.details,c.created,c.due,c.state,c.decision,json_extract(b.live,'$.title') title
   FROM cases c JOIN books b ON b.id=c.book WHERE c.kind='deadline' ORDER BY c.id DESC`)
 }
 if(result.mine)for(const b of result.mine)b.schedule=ctx.one('SELECT s.* '+serialProjection+' WHERE s.book=?',b.id)||null
 return result
}

export function reserve(ctx,owner){
 return ctx.one(`SELECT coalesce(sum(o.royalty),0) amount FROM orders o JOIN books b ON b.id=o.book
  JOIN serials s ON s.book=o.book WHERE b.owner=? AND o.serial_terms IS NOT NULL
  AND o.state!='refunded' AND (s.state!='complete' OR o.state IN ('refund','prepared'))`,owner).amount
}

function dates(next,finish,now=Date.now()){
 valid(Number.isSafeInteger(next)&&Number.isSafeInteger(finish)&&next>now&&next<=finish&&finish<=now+366*day,
  'Укажите будущие сроки в пределах года. Следующая глава должна выйти к завершению книги.')
}

export function serialDraft(source){
 if(source.format!=='writing')return {}
 return {format:'writing',nextDue:Number(source.nextDue)||0,finishDue:Number(source.finishDue)||0}
}

export function validateSerial(ctx,b,data,now){
 const schedule=b&&ctx.one('SELECT * FROM serials WHERE book=?',b.id)
 const previous=b?.live&&JSON.parse(b.live)
 const continuing=schedule&&['writing','late'].includes(schedule.state)
 if(schedule){
  check(schedule.state!=='stopped','Публикация этой книги остановлена',409)
  valid(data.price>0,'Сохраните платный доступ к опубликованной книге')
  valid(previous.chapters.every((chapter,i)=>chapter.key===data.chapters[i]?.key),
    'Сохраните опубликованные главы и их порядок. Добавляйте новые главы в конец.')
 }
 if(data.format==='writing'){
  valid(data.price>0,'Укажите цену доступа к книге в процессе')
  valid(!previous||continuing,'Публикация по главам доступна для новых книг')
  dates(data.nextDue,data.finishDue,now)
  if(continuing){
   valid(data.finishDue===schedule.finish_due,'Срок завершения меняет специалист по правам')
   if(data.chapters.length===previous.chapters.length){
    valid(data.nextDue===schedule.next_due,'Для нового срока добавьте главу или обратитесь в поддержку')
   }
  }
 }else if(continuing){
  valid(data.chapters.length>previous.chapters.length,'Добавьте финальную главу перед завершением книги')
 }
 return schedule
}

function closeDeadline(ctx,id,note){
 if(id)ctx.run("UPDATE cases SET state='closed',closed=?,decision=? WHERE id=? AND state='open'",Date.now(),note,id)
}

export function publishSerial(ctx,b,data){
 const prior=validateSerial(ctx,b,data)
 const {run}=ctx
 if(data.format==='writing'){
  const added=prior&&data.chapters.length>JSON.parse(b.live).chapters.length
  if(!prior){
   run("INSERT INTO serials(book,state,next_due,finish_due) VALUES(?,'writing',?,?)",b.id,data.nextDue,data.finishDue)
  }else if(added){
   closeDeadline(ctx,prior.case_id,'Опубликована новая глава')
   run("UPDATE serials SET state='writing',next_due=?,revision=revision+1 WHERE book=?",data.nextDue,b.id)
  }
 }else if(prior&&prior.state!=='complete'){
  closeDeadline(ctx,prior.case_id,'Опубликована финальная глава')
  run("UPDATE serials SET state='complete',revision=revision+1 WHERE book=?",b.id)
  serialNotice(ctx,b.id,'deadline','complete:'+b.id,'Книга «'+data.title+'» завершена. Все главы доступны по вашему заказу.')
 }
 if(prior&&prior.state!=='complete'){
  const known=new Set(JSON.parse(b.live).chapters.map(c=>c.key))
  for(const c of data.chapters)if(!known.has(c.key)){
   serialNotice(ctx,b.id,'chapter','chapter:'+b.id+':'+c.key,'«'+data.title+'» · '+c.title,c.key)
  }
 }
}

export function serialAction(ctx){
 const {action,id,p,one,run,book,requireRight,audit}=ctx
 if(!['extendserial','stopserial'].includes(action))return
 requireRight('serial.manage')
 const s=one('SELECT * FROM serials WHERE book=?',id)
 check(s?.state==='late'&&s.revision===p.revision,'Дело уже обновлено',409)
 const reason=str(p.reason,600)
 valid(reason.length>=3,'Укажите основание решения')
 const b=book(id),title='«'+JSON.parse(b.live).title+'»'
 if(action==='extendserial'){
  dates(p.nextDue,p.finishDue)
  if(b.state==='pending'){
   run("UPDATE books SET state='changes', reviewer=NULL, version=version+1, note=? WHERE id=?",
    'График изменён. Сверьте даты и отправьте книгу на проверку.',id)
  }
  const draft=JSON.parse(b.draft)
  if(draft.format==='writing'){
   draft.nextDue=p.nextDue
   draft.finishDue=p.finishDue
   run('UPDATE books SET draft=?,version=version+1 WHERE id=?',JSON.stringify(draft),id)
  }
  run("UPDATE serials SET state='writing',next_due=?,finish_due=?,revision=revision+1 WHERE book=?",p.nextDue,p.finishDue,id)
  closeDeadline(ctx,s.case_id,'Утверждён новый график. '+reason)
  serialNotice(ctx,id,'deadline','extended:'+s.case_id,'Для книги '+title+' обновили сроки. Новый график в карточке книги.',null,b.owner)
 }else{
  if(b.state==='pending'){
   run("UPDATE books SET state='changes', reviewer=NULL, version=version+1, note=? WHERE id=?",
    'Решение по срокам: публикация остановлена.',id)
  }
  run("UPDATE serials SET state='stopped',revision=revision+1 WHERE book=?",id)
  run("UPDATE orders SET state='refund',reason=? WHERE book=? AND serial_terms IS NOT NULL AND state='paid'",'Книга не завершена. Дело №'+s.case_id,id)
  closeDeadline(ctx,s.case_id,'Публикация остановлена. '+reason)
  serialNotice(ctx,id,'deadline','stopped:'+s.case_id,'Публикация '+title+' остановлена. Запущен возврат за доступ к книге в процессе.',null,b.owner)
 }
 audit('Решение по срокам книги №'+id+' · дело №'+s.case_id+' · '+reason,'serial')
 return {}
}
