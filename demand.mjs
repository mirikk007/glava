
import {check,valid,str} from './security.mjs'
import {channelName} from './analytics.mjs'

export function migrateDemand({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=7)return
 tx(()=>db.exec(`
 CREATE TABLE demand_offers(
  id INTEGER PRIMARY KEY,book INTEGER NOT NULL REFERENCES books,
  kind TEXT NOT NULL CHECK(kind IN ('print','pass')),
  price INTEGER NOT NULL CHECK(price>0),terms TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,active INTEGER NOT NULL DEFAULT 1,
  UNIQUE(book,kind)
 );
 CREATE TABLE demand_views(
  offer INTEGER NOT NULL REFERENCES demand_offers,user INTEGER NOT NULL REFERENCES users,
  channel TEXT NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(offer,user)
 );
 CREATE INDEX demand_view_period ON demand_views(created);
 CREATE TABLE demand_requests(
  offer INTEGER NOT NULL,user INTEGER NOT NULL,price INTEGER NOT NULL,
  terms TEXT NOT NULL,revision INTEGER NOT NULL,created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(offer,user), FOREIGN KEY(offer,user) REFERENCES demand_views(offer,user)
 );
 PRAGMA user_version=7;`))
}

export function demandState(ctx,result){
 const offers=ctx.all('SELECT id,book,kind,price,terms,revision,days FROM demand_offers WHERE active=1')
 const byBook=Map.groupBy(offers,o=>o.book)
 const requested=new Set(ctx.all('SELECT offer FROM demand_requests WHERE user=?',ctx.uid).map(r=>r.offer))
 for(const book of result.books){
  if(!book.hidden)book.offers=(byBook.get(book.id)||[]).map(o=>({...o,requested:requested.has(o.id)}))
 }
 return result
}

export function demand(ctx){
 const {action,p,id,uid,all,one,run,requireRight,audit,book,visible}=ctx
 if(action==='demandreport'){
  requireRight('analytics.read')
  const month=p.month||new Date().toISOString().slice(0,7)
  valid(typeof month==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(month),'Выберите месяц')
  const rows=all(`SELECT v.offer,o.kind,json_extract(b.live,'$.title') title,v.channel,
   count(*) views,count(r.user) requests
   FROM demand_views v JOIN demand_offers o ON o.id=v.offer JOIN books b ON b.id=o.book
   LEFT JOIN demand_requests r ON r.offer=v.offer AND r.user=v.user
   WHERE v.created>=date(?) AND v.created<date(?,'+1 month')
   GROUP BY v.offer,v.channel ORDER BY requests DESC,views DESC,v.offer,v.channel`,month+'-01',month+'-01')
  const offers=all("SELECT o.*,json_extract(b.live,'$.title') title FROM demand_offers o JOIN books b ON b.id=o.book ORDER BY o.id DESC")
  return {month,rows,offers}
 }
 if(action==='demandsetup'){
  requireRight('analytics.cost')
  const {kind,price,active,revision}=p,terms=str(p.terms,500)
  valid(['print','pass'].includes(kind)&&Number.isSafeInteger(price)&&price>=100&&price<=100000000*ctx.settlementScale&&terms&&typeof active==='boolean','Укажите формат, условия и цену от 1 сум')
  const b=book(id)
  check(b?.live&&(!active||visible(b)),'Для публикации предложения нужна книга на витрине')
  const days=p.days??30
  valid(kind!=='pass'||Number.isInteger(days)&&days>=1&&days<=365,'Укажите срок от 1 до 365 дней')
  const old=one('SELECT revision FROM demand_offers WHERE book=? AND kind=?',id,kind)
  check((old?.revision??0)===revision,'Предложение уже изменилось. Обновите страницу.',409)
  run(`INSERT INTO demand_offers(book,kind,price,terms,active,days) VALUES(?,?,?,?,?,?)
   ON CONFLICT(book,kind) DO UPDATE SET price=excluded.price,terms=excluded.terms,
    days=excluded.days,active=excluded.active,revision=demand_offers.revision+1`,id,kind,price,terms,+active,kind==='pass'?days:30)
  audit('Обновлено предложение '+kind+' для книги №'+id,'product')
  return {}
 }
 if(!['demandview','demandrequest'].includes(action))return
 requireRight('personal.use')
 const o=one('SELECT * FROM demand_offers WHERE id=?',id)
 check(o?.active&&visible(book(o.book)),'Предложение уже недоступно',409)
 check(p.revision===o.revision,'Условия изменились. Обновите карточку книги.',409)
 if(action==='demandrequest')valid(p.accept===true,'Подтвердите цену и условия заявки')
 const channel=one('SELECT channel FROM acquisition WHERE user=?',uid)?.channel??'unknown'
 run('INSERT INTO demand_views(offer,user,channel) VALUES(?,?,?) ON CONFLICT(offer,user) DO NOTHING',id,uid,channelName(channel)||'unknown')
 if(action==='demandrequest'){
  run('INSERT INTO demand_requests(offer,user,price,terms,revision) VALUES(?,?,?,?,?) ON CONFLICT(offer,user) DO NOTHING',id,uid,o.price,o.terms,o.revision)
 }
 return {}
}
