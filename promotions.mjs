import {check,valid} from './security.mjs'

export function migratePromotions({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=4)return
 tx(()=>db.exec(`
 CREATE TABLE promotions(
  id INTEGER PRIMARY KEY, book INTEGER NOT NULL REFERENCES books,
  source TEXT NOT NULL CHECK(source IN ('author','platform')),
  code TEXT UNIQUE, percent INTEGER NOT NULL CHECK(percent BETWEEN 1 AND 90),
  budget INTEGER NOT NULL CHECK(budget>0), issuer INTEGER NOT NULL REFERENCES users,
  state TEXT NOT NULL CHECK(state IN ('pending','active','stopped')),
  expires INTEGER NOT NULL, approver INTEGER REFERENCES users
 );
 ALTER TABLE orders ADD COLUMN promotion INTEGER REFERENCES promotions;
 ALTER TABLE orders ADD COLUMN list_amount INTEGER;
 ALTER TABLE orders ADD COLUMN discount INTEGER NOT NULL DEFAULT 0;
 ALTER TABLE orders ADD COLUMN funding TEXT;
 CREATE INDEX promotion_redemptions ON orders(promotion,state);
 CREATE INDEX promotion_books ON promotions(book,state);
 PRAGMA user_version=4;
 `))
}

const liveSpend="SELECT coalesce(sum(discount),0) used FROM orders WHERE promotion=? AND state!='refunded'"

export function normalizeCode(raw){
 valid(raw==null||typeof raw==='string','Введите промокод')
 const code=(raw??'').trim().toUpperCase()
 valid(!code||/^[A-Z0-9-]{4,24}$/.test(code),'Промокод должен содержать от 4 до 24 латинских букв, цифр или дефисов')
 return code
}

export function promotionState(ctx,result){
 const offers=ctx.all(`SELECT p.book,p.percent,p.budget,
  coalesce((SELECT sum(o.discount) FROM orders o WHERE o.promotion=p.id AND o.state!='refunded'),0) used
  FROM promotions p WHERE p.state='active' AND p.code IS NULL AND p.expires>?
  ORDER BY p.percent DESC,p.id`,Date.now())
 const prices=new Map()
 for(const offer of offers){
  const b=result.books.find(b=>b.id===offer.book)
  if(!b||prices.has(b.id)||b.hidden||['late','stopped'].includes(b.schedule?.state))continue
  const discount=Math.floor(b.price*offer.percent)
  if(discount>0&&offer.used+discount<=offer.budget)prices.set(b.id,b.price*100-discount)
 }
 for(const b of result.books)if(prices.has(b.id))b.salePrice=prices.get(b.id)
 const staff=ctx.can('promo.prepare')||ctx.can('promo.approve')
 if(staff||ctx.can('book.write')){
  const scope=staff?"p.source='platform'":"p.source='author' AND b.owner=?"
  result.promotions=ctx.all(`SELECT p.*,json_extract(b.live,'$.title') title,
   coalesce((SELECT sum(o.discount) FROM orders o WHERE o.promotion=p.id AND o.state!='refunded'),0) used
   FROM promotions p JOIN books b ON b.id=p.book WHERE ${scope} ORDER BY p.id DESC`,...(staff?[]:[ctx.uid]))
 }
 return result
}

export function promotionAction(ctx){
 const {action,p,id,uid,run,one,book,visible,can,requireRight,audit}=ctx
 if(action==='createpromo'){
  const author=can('promo.own')
  if(!author)requireRight('promo.prepare')
  const b=book(id)
  check(b&&visible(b)&&JSON.parse(b.live).price>0&&(!author||b.owner===uid),'Выберите доступную платную книгу')
  const code=normalizeCode(p.code)
  const percent=p.percent,budget=p.budget,expires=p.expires
  valid(Number.isInteger(percent)&&percent>=1&&percent<=90,'Скидка от 1 до 90%')
  valid(Number.isSafeInteger(budget)&&budget>=100&&budget<=1000000000*ctx.settlementScale,'Укажите допустимый бюджет скидок')
  const now=Date.now()
  valid(Number.isSafeInteger(expires)&&expires>now&&expires<=now+366*86400000,'Укажите срок действия в пределах года')
  valid(!code||!one('SELECT id FROM promotions WHERE code=?',code),'Такой промокод уже существует')
  const created=run('INSERT INTO promotions(book,source,code,percent,budget,issuer,state,expires) VALUES(?,?,?,?,?,?,?,?)',
   id,author?'author':'platform',code||null,percent,budget,uid,author?'active':'pending',expires).lastInsertRowid
  audit('Создана акция №'+created,'money')
  return {id:created}
 }
 if(!['approvepromo','stoppromo'].includes(action))return
 const row=one('SELECT * FROM promotions WHERE id=?',id)
 check(row,'Акция недоступна',404)
 if(action==='approvepromo'){
  requireRight('promo.approve')
  check(row.source==='platform'&&row.issuer!==uid&&row.state==='pending'&&row.expires>Date.now(),'Акция недоступна для согласования',409)
  run("UPDATE promotions SET state='active',approver=? WHERE id=?",uid,id)
 }else{
  const allowed=row.source==='author'
   ?book(row.book)?.owner===uid&&can('book.write')
   :can('promo.prepare')||can('promo.approve')
  check(allowed&&row.state!=='stopped')
  run("UPDATE promotions SET state='stopped' WHERE id=?",id)
 }
 audit((action==='approvepromo'?'Согласована акция №':'Остановлена акция №')+id,'money')
 return {}
}

export function quote(ctx,b,rawCode){
 const code=normalizeCode(rawCode)
 const list=JSON.parse(b.live).price*100
 const rows=ctx.all(`SELECT id,source,percent,budget FROM promotions WHERE book=? AND state='active'
  AND expires>? AND code IS ? ORDER BY percent DESC,id`,b.id,Date.now(),code||null)
 for(const row of rows){
  const discount=Math.floor(list*row.percent/100)
  if(!discount||ctx.one(liveSpend,row.id).used+discount>row.budget)continue
  const amount=list-discount
  const base=row.source==='platform'?list:amount
  return {list,amount,discount,royalty:Math.round(base*70/100),promotion:row.id,source:row.source,code}
 }
 check(!code,'Промокод недоступен для этой покупки',409)
 return {list,amount:list,discount:0,royalty:Math.round(list*70/100),promotion:null,source:null,code:''}
}
