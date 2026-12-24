import {charge} from './pass-fund.mjs'
import {check,valid} from './security.mjs'

export function migratePass({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=9)return
 tx(()=>db.exec(`
 ALTER TABLE demand_offers ADD COLUMN days INTEGER NOT NULL DEFAULT 30;
 CREATE TABLE passes(id INTEGER PRIMARY KEY,offer INTEGER NOT NULL,user INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'new',price INTEGER NOT NULL,days INTEGER NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,started INTEGER,ends INTEGER,
  UNIQUE(offer,user),FOREIGN KEY(offer,user) REFERENCES demand_requests(offer,user));
 CREATE TABLE pass_books(pass INTEGER NOT NULL REFERENCES passes,book INTEGER NOT NULL REFERENCES books,
  title TEXT NOT NULL,PRIMARY KEY(pass,book));
 CREATE INDEX passes_access ON passes(user,state,ends);
 INSERT INTO passes(offer,user,price,days) SELECT r.offer,r.user,r.price,30 FROM demand_requests r
 JOIN demand_offers o ON o.id=r.offer WHERE o.kind='pass';
 CREATE TRIGGER demand_pass AFTER INSERT ON demand_requests WHEN (SELECT kind FROM demand_offers WHERE id=NEW.offer)='pass'
 BEGIN INSERT INTO passes(offer,user,price,days) SELECT NEW.offer,NEW.user,NEW.price,days FROM demand_offers WHERE id=NEW.offer; END;
 PRAGMA user_version=9;`))
}

export function passExpiry({one},user,book){
 return one(`SELECT max(p.ends) until FROM passes p JOIN pass_books b ON b.pass=p.id
 WHERE p.user=? AND b.book=? AND p.state='active' AND p.started<=? AND p.ends>?`,user,book,Date.now(),Date.now()).until
}

export function passAction(ctx){
 const {action,uid,id,p,all,run,one,book,visible,requireRight}=ctx
 if(!['passdesk','mypass','passquote','passdecline','passpay'].includes(action))return
 const staff=['passdesk','passquote','passdecline'].includes(action)
 requireRight(staff?'pass.manage':'personal.use')
 if(!staff)check(ctx.role==='reader')
 if(action==='passdesk'||action==='mypass'){
  return all(`SELECT p.*,pay.amount paidAmount,pay.refund_amount refundAmount,r.terms,r.created,o.book source,json_extract(b.live,'$.title') title FROM passes p LEFT JOIN pass_payments pay ON pay.pass=p.id
   JOIN demand_requests r ON r.offer=p.offer AND r.user=p.user JOIN demand_offers o ON o.id=p.offer
   JOIN books b ON b.id=o.book WHERE ? OR p.user=? ORDER BY p.id DESC`,+staff,uid)
   .map(row=>({...row,state:row.state==='active'&&Date.now()>=row.ends?'expired':row.state,
    books:all('SELECT book,title FROM pass_books WHERE pass=? ORDER BY title',row.id)}))
 }
 const row=one('SELECT * FROM passes WHERE id=?',id)
 check(row&&(staff||row.user===uid))
 check(row.revision===p.revision&&['new','quoted'].includes(row.state),'Заявка уже изменилась. Обновите страницу.',409)
 let note
 if(action==='passquote'){
  valid(Number.isSafeInteger(p.price)&&p.price>=100&&p.price<=100000000*ctx.settlementScale&&Number.isInteger(p.days)&&p.days>=1&&p.days<=365,'Проверьте цену и срок от 1 до 365 дней')
  valid(Array.isArray(p.books)&&p.books.length>0&&p.books.length<=200&&p.books.every(Number.isSafeInteger),'Выберите от 1 до 200 книг')
  const books=[...new Set(p.books)].map(key=>{
   const b=book(key)
   check(b?.live&&visible(b)&&one("SELECT id FROM demand_offers WHERE active=1 AND kind='pass' AND book=?",key)&&
    !one("SELECT book FROM serials WHERE book=? AND state!='complete'",key),'Книга недоступна для подборки',409)
   return b
  })
  const source=one('SELECT book FROM demand_offers WHERE id=?',row.offer).book
  check(books.some(b=>b.id===source),'Исходная книга недоступна в подборке',409)
  run('DELETE FROM pass_books WHERE pass=?',id)
  for(const b of books)run('INSERT INTO pass_books VALUES(?,?,?)',id,b.id,JSON.parse(b.live).title)
  run("UPDATE passes SET state='quoted',price=?,days=?,revision=revision+1 WHERE id=?",p.price,p.days,id)
  note='Условия готовы. Проверьте цену, срок и книги.'
 }else if(action==='passdecline'){
  run("UPDATE passes SET state='declined',revision=revision+1 WHERE id=?",id)
  note='Заявка отклонена.'
 }else{
  check(row.state==='quoted'&&p.accept===true,'Подтвердите условия предложения',409)
  check(all('SELECT book FROM pass_books WHERE pass=?',id).every(r=>visible(book(r.book))),'Состав изменился. Попросите поддержку обновить предложение.',409)
  charge(ctx,row)
  const now=Date.now()
  run("UPDATE passes SET state='active',started=?,ends=?,revision=revision+1 WHERE id=?",now,now+row.days*86400000,id)
  note='Тестовая оплата принята. Доступ к книгам активирован.'
 }
 run("INSERT INTO notifications(user,kind,body) VALUES(?,'pass',?)",row.user,'Абонемент №'+id+'. '+note)
 ctx.audit('Абонемент №'+id+' · '+note,'product')
 return {}
}
