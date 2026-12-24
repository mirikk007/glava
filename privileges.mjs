import {check,valid} from './security.mjs'
import {enabled} from './operations.mjs'

const day=86400000
const duration=7*day
const minimumSales=10
const legacyPlans={hit:14900,sponsored:14900,boost:29900,banner:69900}

export function migratePrivileges({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=13)return
 tx(()=>db.exec(`
 CREATE TABLE book_privileges(
  id INTEGER PRIMARY KEY,book INTEGER NOT NULL REFERENCES books,author INTEGER NOT NULL REFERENCES users,
  kind TEXT NOT NULL CHECK(kind IN ('hit','boost')),amount INTEGER NOT NULL CHECK(amount>0),
  started INTEGER NOT NULL,ends INTEGER NOT NULL,request TEXT NOT NULL,UNIQUE(author,request)
 );
 CREATE INDEX book_privileges_active ON book_privileges(book,kind,ends);
 PRAGMA user_version=13;`))
}

function sales(ctx,id,now){
 return ctx.one(`SELECT count(DISTINCT user) n FROM orders WHERE book=? AND state='paid' AND amount>0
  AND created>=datetime(?,'unixepoch')`,id,Math.floor((now-30*day)/1000)).n
}

export function privilegeState(ctx,result){
 const now=Date.now()
 result.banners=ctx.all(`SELECT p.id,p.book,p.ends,a.photo,a.caption,a.image IS NOT NULL AS custom
  FROM book_privileges p JOIN banner_art a ON a.placement=p.id
  WHERE a.state='active' AND p.started<=? AND p.ends>? ORDER BY p.started DESC,p.id DESC`,now,now)
  .filter(ad=>result.books.some(b=>b.id===ad.book&&!b.hidden))
 const active=Map.groupBy(ctx.all('SELECT book,kind,ends FROM book_privileges WHERE started<=? AND ends>?',now,now),p=>p.book)
 for(const b of result.books){
  if(b.hidden)continue
  const records=active.get(b.id)||[]
  b.hit=records.some(p=>p.kind==='hit')&&sales(ctx,b.id,now)>=minimumSales
  b.paidHit=records.some(p=>p.kind==='sponsored')
  b.boost=records.some(p=>p.kind==='boost')
  // Эти примеры существуют только на витрине с изолированным демо-режимом.
  if(ctx.demo&&[1,2].includes(b.id)&&!records.length)b.privilegeExample=b.id===1?'hit':'boost'
 }
 return result
}

export function privilegeAction(ctx){
 const {action,uid,id,p,one,all,run,book,visible,requireRight}=ctx
 if(action==='bannerqueue'||action==='bannerdecide')return manageBanner(ctx)
 if(!['privilegelist','privilegebuy'].includes(action))return
 const plans=Object.fromEntries(Object.entries(legacyPlans).map(([kind,price])=>[kind,price*ctx.settlementScale]))
 requireRight('book.write')
 const now=Date.now()
 if(action==='privilegelist'){
  const books=all('SELECT id,live FROM books WHERE owner=? AND live IS NOT NULL',uid).map(b=>({
   id:b.id,title:JSON.parse(b.live).title,eligible:visible(book(b.id)),
   sales:sales(ctx,b.id,now)
  }))
  return {plans,minimumSales,books,salesOpen:enabled(ctx,'sales'),orders:all(`SELECT p.*,a.state,a.reason,a.created FROM book_privileges p
    LEFT JOIN banner_art a ON p.id=a.placement WHERE p.author=? ORDER BY p.id DESC`,uid)}
 }
 requireRight('book.sell')
 check(enabled(ctx,'sales'),'Тестовые покупки временно приостановлены',409)
 const b=book(id)
 check(b?.owner===uid,'Недостаточно прав',403)
 const kind=p.kind,amount=typeof kind==='string'&&Object.hasOwn(plans,kind)?plans[kind]:null
 valid(amount!==null&&amount===p.amount&&p.test===true&&typeof p.request==='string'&&/^[a-f0-9-]{36}$/.test(p.request),'Подтвердите цену и тестовую оплату')
 const existing=one('SELECT id,book,kind,amount FROM book_privileges WHERE author=? AND request=?',uid,p.request)
 if(existing){
  check(existing.book===id&&existing.kind===kind&&existing.amount===amount,'Запрос оплаты уже использован',409)
  return {id:existing.id}
 }
 check(b.live&&visible(b),'Выберите опубликованную книгу на витрине',409)
 check(kind!=='hit'||sales(ctx,id,now)>=minimumSales,'Для значка нужно 10 покупателей за последние 30 дней',409)
 const duplicate=one(`SELECT p.id FROM book_privileges p LEFT JOIN banner_art a ON p.id=a.placement
  WHERE p.book=? AND (p.kind=? OR (p.kind IN ('hit','sponsored') AND ? IN ('hit','sponsored')))
   AND (p.ends>? OR a.state='pending')`,id,kind,kind,now)
 check(!duplicate,'Привилегия уже подключена или ждёт оформления',409)
 const start=kind==='banner'?0:now
 const order=run('INSERT INTO book_privileges(book,author,kind,amount,started,ends,request) VALUES(?,?,?,?,?,?,?)',
  id,uid,kind,amount,start,start?start+duration:0,p.request).lastInsertRowid
 if(kind==='banner')run("INSERT INTO banner_art(placement,state,created) VALUES(?,'pending',?)",order,now)
 ctx.audit('Тестовая оплата привилегии №'+order+' · книга №'+id,'money')
 return {id:order}
}

function manageBanner(ctx){
 const {action,id,p,one,run,all,book,visible,uid}=ctx
 ctx.requireRight('banner.manage')
 const now=Date.now()
 if(action==='bannerqueue'){
  return all(`SELECT p.id,p.book,p.amount,p.started,p.ends,a.created,a.state,a.photo,a.caption,a.reason,
   json_extract(b.live,'$.title') AS title,u.name AS author
   FROM banner_art a JOIN book_privileges p ON p.id=a.placement JOIN books b ON b.id=p.book
   JOIN users u ON u.id=p.author ORDER BY a.state='pending' DESC,p.id DESC`)
 }
 const row=one('SELECT p.book,p.ends,a.state FROM banner_art a JOIN book_privileges p ON p.id=a.placement WHERE p.id=?',id)
 check(row,'Заявка не найдена',404)
 if(p.decision==='refund'){
  check(row.state==='pending'||row.state==='active'&&row.ends>now,'Заявка закрыта',409)
  valid(typeof p.reason==='string'&&p.reason.trim().length>=3&&p.reason.length<=300,'Укажите причину возврата')
  run("UPDATE banner_art SET state='refunded',manager=?,reason=?,updated=?,image=NULL WHERE placement=?",uid,p.reason.trim(),now,id)
  run('UPDATE book_privileges SET ends=? WHERE id=?',now,id)
  ctx.audit('Тестовый возврат за баннер №'+id,'money')
  return {id}
 }
 check(row.state==='pending','Заявка уже обработана',409)
 const b=book(row.book)
 check(b?.live&&visible(b),'Книга скрыта с витрины',409)
 valid(p.decision==='publish'&&['woman','man','none'].includes(p.photo),'Выберите фон')
 valid(typeof p.caption==='string'&&p.caption.trim().length>0&&p.caption.length<=160,'Введите описание до 160 символов')
 const image=p.image??null
 if(image!==null){
  valid(typeof image==='string'&&image.length<=950000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(image),'Нужна обложка JPEG')
  const bytes=Buffer.from(image.split(',')[1],'base64')
  valid(bytes.length>128&&bytes.at(-2)===255&&bytes.at(-1)===217,'Повреждённый JPEG')
 }else valid(JSON.parse(b.live).cover,'Загрузите обложку для баннера')
 run("UPDATE banner_art SET state='active',photo=?,image=?,caption=?,manager=?,updated=? WHERE placement=?",p.photo,image,p.caption.trim(),uid,now,id)
 run('UPDATE book_privileges SET started=?,ends=? WHERE id=?',now,now+duration,id)
 ctx.audit('Запущен баннер №'+id+' · книга №'+row.book,'general')
 return {id,ends:now+duration}
}
