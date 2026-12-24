import {check,valid} from './security.mjs'

export function migrateFund({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=10)return
 tx(()=>db.exec(`
 CREATE TABLE pass_payments(pass INTEGER PRIMARY KEY REFERENCES passes,amount INTEGER NOT NULL,fund INTEGER NOT NULL,
  paid_at INTEGER NOT NULL,refund_at INTEGER,refund_amount INTEGER NOT NULL DEFAULT 0,closed INTEGER);
 CREATE TABLE pass_titles(id INTEGER PRIMARY KEY,pass INTEGER NOT NULL REFERENCES pass_payments(pass),
  book INTEGER NOT NULL REFERENCES books,owner INTEGER NOT NULL REFERENCES users,ms INTEGER NOT NULL DEFAULT 0,UNIQUE(pass,book));
 CREATE TABLE pass_pages(title INTEGER NOT NULL REFERENCES pass_titles,chapter TEXT NOT NULL,page INTEGER NOT NULL,PRIMARY KEY(title,chapter,page));
 CREATE TABLE pass_clock(user INTEGER PRIMARY KEY REFERENCES users,title INTEGER NOT NULL REFERENCES pass_titles,at INTEGER NOT NULL);
 PRAGMA user_version=10;`))
}

export function charge(ctx,row){
 const amount=row.price
 check(ctx.p.amount===amount&&ctx.p.test===true,'Подтвердите сумму тестовой оплаты',409)
 ctx.run('INSERT INTO pass_payments(pass,amount,fund,paid_at) VALUES(?,?,?,?)',row.id,amount,Math.round(amount*175/349),Date.now())
 ctx.run('INSERT INTO pass_titles(pass,book,owner) SELECT pb.pass,pb.book,b.owner FROM pass_books pb JOIN books b ON b.id=pb.book WHERE pb.pass=?',row.id)
}

function pulse(ctx){
 const {uid,id,p,book,visible,owns,one,run}=ctx
 const b=book(id),now=Date.now()
 if(!b?.live||!visible(b)||owns(uid,id)||b.owner===uid)return {}
 const data=JSON.parse(b.live),chapter=data.chapters.find(c=>c.key===p.chapter)
 if(!data.price||!chapter)return {}
 const body=p.language&&p.language!==(data.language||'ru')?chapter.translations?.[p.language]:chapter
 valid(typeof body?.text==='string'||chapter.scan,'Страница недоступна')
 valid(Number.isInteger(p.page)&&p.page>=0&&p.page<(chapter.scan?1:Math.ceil(body.text.length/1800)),'Страница недоступна')
 const title=one(`SELECT t.id FROM pass_titles t JOIN passes s ON s.id=t.pass JOIN pass_payments pay ON pay.pass=s.id
 WHERE s.user=? AND t.book=? AND s.state='active' AND s.started<=? AND s.ends>? AND pay.refund_at IS NULL AND pay.closed IS NULL
 ORDER BY s.ends,s.id LIMIT 1`,uid,id,now,now)
 if(!title)return {}
 const last=one('SELECT * FROM pass_clock WHERE user=?',uid)
 const elapsed=last?.title===title.id?now-last.at:0
 if(elapsed>0&&elapsed<1000)return {}
 run('INSERT INTO pass_clock VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET title=excluded.title,at=excluded.at',uid,title.id,now)
 if(elapsed>=1000&&elapsed<=35000){
  run('UPDATE pass_titles SET ms=ms+? WHERE id=?',elapsed,title.id)
  run('INSERT OR IGNORE INTO pass_pages VALUES(?,?,?)',title.id,chapter.key,p.page)
 }
 return {}
}

function breakdown(ctx,payment){
 const titles=ctx.all(`SELECT t.*,pb.title name,(SELECT count(*) FROM pass_pages WHERE title=t.id) pages,
 coalesce((SELECT sum(amount) FROM ledger WHERE kind IN ('pass_credit','pass_reversal') AND ref=t.id AND owner=t.owner),0) actual
 FROM pass_titles t JOIN pass_books pb ON pb.pass=t.pass AND pb.book=t.book WHERE t.pass=? ORDER BY t.book`,payment.pass)
 const qualified=titles.filter(t=>t.ms>=600000&&t.pages>=5)
 let index=0
 for(const t of titles){
  t.expected=0
  if(t.ms>=600000&&t.pages>=5&&!payment.refund_at){
   t.expected=Math.floor(payment.fund/qualified.length)+Number(index<payment.fund%qualified.length)
   index++
  }
 }
 return titles
}

export function fundAction(ctx){
 const {action,uid,id,p,one,all,run,requireRight}=ctx
 if(action==='passpulse'){requireRight('personal.use');return pulse(ctx)}
 if(action==='passfund'){
  requireRight('reconcile.read')
  return all('SELECT pay.*,p.ends FROM pass_payments pay JOIN passes p ON p.id=pay.pass ORDER BY pay.pass DESC').map(pay=>{
   const titles=breakdown(ctx,pay)
   const held=pay.refund_at?0:pay.fund-(pay.closed?titles.reduce((sum,t)=>sum+t.expected,0):0)
   const actual=titles.reduce((sum,t)=>sum+t.actual,0)
   return {...pay,titles,held,actual,difference:(pay.refund_at?0:pay.fund)-held-actual}
  })
 }
 if(!['passclose','passrefund'].includes(action))return
 requireRight(action==='passclose'?'payment.prepare':'personal.use')
 if(action==='passrefund')check(ctx.role==='reader')
 const row=one('SELECT pay.*,p.user,p.ends FROM pass_payments pay JOIN passes p ON p.id=pay.pass WHERE pay.pass=?',id)
 check(row&&(action==='passclose'||row.user===uid))
 check(!row.refund_at,'Оплата уже возвращена',409)
 if(action==='passclose'){
  check(!row.closed&&row.ends<=Date.now(),'Закрыть можно завершённый период',409)
  for(const t of breakdown(ctx,row))if(t.expected)run("INSERT INTO ledger(owner,amount,kind,ref) VALUES(?,?,'pass_credit',?)",t.owner,t.expected,t.id)
  run('UPDATE pass_payments SET closed=? WHERE pass=?',Date.now(),id)
  ctx.audit('Закрыт авторский фонд абонемента №'+id,'money')
 }else{
  valid(p.accept===true&&p.amount===row.amount,'Подтвердите сумму возврата')
  run(`INSERT INTO ledger(owner,amount,kind,ref) SELECT l.owner,-l.amount,'pass_reversal',l.ref FROM ledger l
   JOIN pass_titles t ON t.id=l.ref WHERE t.pass=? AND l.kind='pass_credit'`,id)
  run('UPDATE pass_payments SET refund_at=?,refund_amount=amount WHERE pass=?',Date.now(),id)
  run("UPDATE passes SET state='refunded',revision=revision+1 WHERE id=?",id)
  run("INSERT INTO notifications(user,kind,body) VALUES(?,'pass',?)",uid,'Абонемент №'+id+'. Выполнен полный тестовый возврат.')
  ctx.audit('Полный тестовый возврат по абонементу №'+id,'money')
 }
 return {}
}
