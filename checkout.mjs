import {check,valid} from './security.mjs'
import {enabled} from './operations.mjs'
import {quote,normalizeCode} from './promotions.mjs'

export function migrateCheckout({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=12)return
 tx(()=>db.exec(`
  CREATE TABLE checkouts(
   id INTEGER PRIMARY KEY,user INTEGER NOT NULL REFERENCES users,items TEXT NOT NULL,total INTEGER NOT NULL,
   state TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,paid INTEGER);
  CREATE INDEX checkout_user ON checkouts(user,id DESC);
  ALTER TABLE orders ADD COLUMN checkout INTEGER REFERENCES checkouts;
  CREATE INDEX orders_checkout ON orders(checkout) WHERE checkout IS NOT NULL;
  PRAGMA user_version=12;`))
}

export function saleTerms(ctx,b,code){
 check(b?.live&&ctx.visible(b)&&b.owner!==ctx.uid,'Книга недоступна для покупки',409)
 check(enabled(ctx,'sales'),'Продажи временно приостановлены',409)
 const data=JSON.parse(b.live)
 check(data.price>0,'Книга доступна бесплатно',409)
 const schedule=ctx.one('SELECT state,next_due,finish_due,revision FROM serials WHERE book=?',b.id)
 const serial=schedule?.state==='writing'?schedule:null
 check(!schedule||serial||schedule.state==='complete','Продажи этой книги приостановлены',409)
 return {...quote(ctx,b,code),serial,id:b.id,title:data.title}
}

export function createSale(ctx,b,terms,checkout=null){
 const {run,uid}=ctx
 const {title,list,amount,royalty,discount,promotion,source,serial}=terms
 const data=JSON.parse(b.live)
 const order=run(`INSERT INTO orders(user,book,title,amount,royalty,state,list_amount,discount,promotion,funding,serial_terms,checkout)
  VALUES(?,?,?,?,?,'paid',?,?,?,?,?,?)`,uid,b.id,title,amount,royalty,list,discount,promotion,source,serial?JSON.stringify(serial):null,checkout).lastInsertRowid
 if(data.series&&data.volume)run('UPDATE orders SET series_key=?,volume=? WHERE id=?',JSON.stringify([b.owner,data.series.trim().toLowerCase()]),data.volume,order)
 run("INSERT INTO ledger(owner,amount,kind,ref) VALUES(?,?,'sale',?)",b.owner,royalty,order)
 run('DELETE FROM cart WHERE user=? AND book=?',uid,b.id)
 ctx.audit('Тестовая покупка №'+order)
 return order
}

function details(ctx,row){
 const state=row.state==='pending'&&row.expires<=Date.now()?'expired':row.state
 const {user,items:stored,...summary}=row
 const items=JSON.parse(stored)
 const orders=ctx.all('SELECT id,book,state,amount FROM orders WHERE checkout=? AND user=? ORDER BY id',row.id,ctx.uid)
 return {...summary,state,items:items.map(({id,title,list,discount,amount,serial})=>({id,title,list,discount,amount,serial})),orders,net:orders.reduce((sum,o)=>sum+(o.state==='refunded'?0:o.amount),0)}
}

export function checkoutAction(ctx){
 const {uid,p,action,id,book,owns,run,one,all,requireRight}=ctx
 if(action==='checkoutreconcile'){
  requireRight('reconcile.read')
  return all(`SELECT c.id,c.total,c.paid,json_array_length(c.items) expected_count,count(o.id) actual_count,
   coalesce(sum(o.amount),0) gross,
   coalesce(sum(CASE WHEN o.state='refunded' THEN o.amount ELSE 0 END),0) refunded
   FROM checkouts c LEFT JOIN orders o ON o.checkout=c.id AND o.user=c.user
   WHERE c.state='paid' GROUP BY c.id ORDER BY c.id DESC LIMIT 100`)
 }
 if(!['cartquote','cartpay','cartcancel','checkoutview','checkoutlist'].includes(action))return
 requireRight('order.buy')
 if(action==='checkoutlist')return all('SELECT * FROM checkouts WHERE user=? ORDER BY id DESC LIMIT 50',uid).map(row=>details(ctx,row))
 const get=id=>one('SELECT * FROM checkouts WHERE id=? AND user=?',id,uid)
 if(action==='cartquote'){
  valid(Array.isArray(p.items)&&p.items.length>0&&p.items.length<=30&&p.items.every(Number.isSafeInteger),'Выберите от 1 до 30 книг')
  const selected=[...new Set(p.items)].sort((a,b)=>a-b)
  const code=normalizeCode(p.code)
  const promoBook=code?one('SELECT book FROM promotions WHERE code=?',code)?.book:null
  check(!code||selected.includes(promoBook),'Промокод не действует на выбранные книги',409)
  const items=selected.map(key=>{
   check(one('SELECT book FROM cart WHERE user=? AND book=?',uid,key)&&!owns(uid,key),'Корзина изменилась. Обновите страницу.',409)
   return saleTerms(ctx,book(key),key===promoBook?code:undefined)
  })
  const total=items.reduce((sum,item)=>sum+item.amount,0),now=Date.now()
  const snapshot=JSON.stringify(items)
  const existing=one("SELECT * FROM checkouts WHERE user=? AND state='pending' AND expires>? AND items=? ORDER BY id DESC LIMIT 1",uid,now,snapshot)
  if(existing)return details(ctx,existing)
  const key=run("INSERT INTO checkouts(user,items,total,state,created,expires) VALUES(?,?,?,'pending',?,?)",
   uid,snapshot,total,now,now+15*60000).lastInsertRowid
  return details(ctx,get(key))
 }
 const row=get(id)
 check(row,'Оформление не найдено',404)
 if(action==='checkoutview')return details(ctx,row)
 if(action==='cartcancel'){
  if(row.state==='pending')run("UPDATE checkouts SET state='cancelled' WHERE id=?",id)
  return details(ctx,get(id))
 }
 if(row.state==='paid')return details(ctx,row)
 check(row.state==='pending'&&row.expires>Date.now(),'Срок подтверждения истёк. Пересчитайте корзину.',409)
 check(p.test===true&&p.total===row.total,'Подтвердите итоговую сумму тестовой оплаты',409)
 for(const item of JSON.parse(row.items)){
  check(!owns(uid,item.id)&&one('SELECT book FROM cart WHERE user=? AND book=?',uid,item.id),'Состав корзины изменился. Пересчитайте заказ.',409)
  const b=book(item.id)
  const fresh=saleTerms(ctx,b,item.code)
  check(JSON.stringify(fresh)===JSON.stringify(item),'Изменились цена, скидка или график. Пересчитайте заказ.',409)
  createSale(ctx,b,fresh,id)
 }
 run("UPDATE checkouts SET state='paid',paid=? WHERE id=?",Date.now(),id)
 run("INSERT INTO notifications(user,kind,body) VALUES(?,'checkout',?)",uid,'Оформление №'+id+' оплачено в тестовом режиме. Книги доступны на полке.')
 return details(ctx,get(id))
}
