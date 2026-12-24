import {valid} from './security.mjs'
export function migrateAnalytics({db,one,tx}){
 if(one('pragma user_version').user_version>=6)return
 tx(()=>db.exec(`
 CREATE TABLE acquisition(user INTEGER PRIMARY KEY REFERENCES users,channel TEXT NOT NULL);
 CREATE TABLE channel_costs(month TEXT NOT NULL,channel TEXT NOT NULL,amount INTEGER NOT NULL CHECK(amount>=0),PRIMARY KEY(month,channel));
 ALTER TABLE orders ADD COLUMN series_key TEXT;
 ALTER TABLE orders ADD COLUMN volume INTEGER;
 CREATE INDEX cohort_orders ON orders(user,created,id);
 PRAGMA user_version=6;`))
}
export const channelName=value=>typeof value==='string'&&/^[\p{L}\p{N}_-]{1,64}$/u.test(value.trim())?value.trim().toLowerCase():''
export function analytics(ctx){
 const {action,p,run,all,requireRight}=ctx
 if(action!=='analytics'&&action!=='channelcost')return
 requireRight(action==='analytics'?'analytics.read':'analytics.cost')
 const month=p.month||new Date().toISOString().slice(0,7)
 valid(typeof month==='string'&&/^20\d\d-(0[1-9]|1[0-2])$/.test(month),'Выберите месяц')
 if(action==='channelcost'){
  const channel=channelName(p.channel)
  valid(channel&&Number.isSafeInteger(p.amount)&&p.amount>=0&&p.amount<=1e12*ctx.settlementScale,'Проверьте канал и сумму расходов')
  run('INSERT INTO channel_costs VALUES(?,?,?) ON CONFLICT(month,channel) DO UPDATE SET amount=excluded.amount',month,channel,p.amount)
  ctx.audit('Расходы на привлечение · '+month+' · '+channel+' · '+p.amount+' '+(ctx.settlementScale===1?'коп.':'тийин'),'money')
  return {}
 }
 const days=p.days??30
 valid([30,60,90].includes(days),'Выберите окно наблюдения')
 const start=month+'-01'
 const orders=all(`WITH cohort AS (
 SELECT user,min(created) first FROM orders GROUP BY user
 HAVING min(created)>=date(?) AND min(created)<date(?,'+1 month'))
 SELECT o.user,o.book,o.state,o.amount,o.royalty,o.series_key,o.volume,coalesce(a.channel,'unknown') channel,c.first
 FROM cohort c JOIN orders o ON o.user=c.user LEFT JOIN acquisition a ON a.user=c.user
 WHERE o.created<datetime(c.first,?) ORDER BY o.user,o.created,o.id`,start,start,'+'+days+' days')
 const rows=new Map(),pairs=new Map()
 function channelRow(channel){
  if(!rows.has(channel))rows.set(channel,{channel,buyers:0,repeat:0,gross:0,net:0,cost:null,observed:0})
  return rows.get(channel)
 }
 for(const r of all('SELECT channel,amount FROM channel_costs WHERE month=?',month))channelRow(r.channel).cost=r.amount
 const catalog=new Set(all("SELECT owner,json_extract(live,'$.series') series,json_extract(live,'$.volume') volume FROM books WHERE live IS NOT NULL").filter(b=>b.volume).map(b=>JSON.stringify([b.owner,b.series.trim().toLowerCase(),b.volume])))
 let user,books,volumes
 for(const o of orders){
  const row=channelRow(o.channel)
  if(user!==o.user){
   user=o.user;books=new Set();volumes=new Set();row.buyers++
   if(Date.parse(o.first.replace(' ','T')+'Z')+days*86400000<=Date.now())row.observed++
  }
  if(o.state==='refunded')continue
  row.gross+=o.amount;row.net+=o.amount-o.royalty
  if(!books.has(o.book)&&books.size===1)row.repeat++
  books.add(o.book)
  if(!o.volume||!o.series_key)continue
  const [owner,series]=JSON.parse(o.series_key)
  const key=n=>JSON.stringify([owner,series,n])
  if(volumes.has(key(o.volume)))continue
  function pair(n){
   const id=JSON.stringify([o.channel,owner,series,n])
   if(!pairs.has(id))pairs.set(id,{channel:o.channel,series,owner,volume:n,buyers:0,next:0})
   return pairs.get(id)
  }
  if(catalog.has(key(o.volume+1)))pair(o.volume).buyers++
  if(volumes.has(key(o.volume-1))&&catalog.has(key(o.volume)))pair(o.volume-1).next++
  volumes.add(key(o.volume))
 }
 return {month,days,rows:[...rows.values()].sort((a,b)=>b.buyers-a.buyers||a.channel.localeCompare(b.channel)),pairs:[...pairs.values()]}
}
