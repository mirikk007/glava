import {check,valid,str,day} from './security.mjs'
const parse=JSON.parse
const visiblePosts="d.state='visible' AND u.blocked=0"
const purchased=`EXISTS(SELECT 1 FROM orders o WHERE o.book=d.book AND o.user=d.user AND o.state!='refunded' AND o.amount>0)`
const validRating=`(d.score IS NULL OR ${purchased})`
const canRate=(ctx,b)=>!!(ctx.uid&&b.owner!==ctx.uid&&ctx.can('rating.own')&&ctx.visible(b)&&
 ctx.one("SELECT id FROM orders WHERE book=? AND user=? AND state!='refunded' AND amount>0",b.id,ctx.uid))
const countUnread=(ctx)=>ctx.one('SELECT count(*) n FROM notifications WHERE user=? AND seen=0',ctx.uid).n
const canRead=(ctx,b,key)=>{
 if(!key)return true
 const data=parse(b.live),index=data.chapters.findIndex(c=>c.key===key)
 return index>=0&&(!index||!data.price||b.owner===ctx.uid||ctx.owns(ctx.uid,b.id)||ctx.passUntil(ctx.uid,b.id)>Date.now())
}
function notify(ctx,user,kind,event,body,book,chapter=null,post=null){
 if(user===ctx.uid)return
 ctx.run(`INSERT INTO notifications(user,kind,event,body,book,chapter,post) VALUES(?,?,?,?,?,?,?)
  ON CONFLICT(user,event) DO NOTHING`,user,kind,event,body,book,chapter,post)
}

// Вызывается внутри транзакции публикации. Уведомления и выданная читателям версия фиксируются вместе.
export function publishUpdates(ctx,b){
 const previous=parse(b.live),data=parse(b.draft)
 const positions=new Map(data.chapters.map((c,i)=>[c.key,i]))
 const old=new Set((previous?.chapters||[]).map(c=>c.key))
 if(previous){
  for(const row of ctx.all('SELECT * FROM shelf WHERE book=? AND (chapter>=0 OR pin>=0)',b.id)){
   const index=n=>positions.get(previous.chapters[n]?.key)??-1
   const chapter=index(row.chapter)
   ctx.run('UPDATE shelf SET chapter=?,pin=?,position=? WHERE book=? AND user=?',chapter,index(row.pin),chapter<0?0:row.position,b.id,row.user)
  }
 }
 if(!ctx.visible({...b,live:b.draft}))return
 const readers=ctx.all('SELECT f.* FROM follows f JOIN users u ON u.id=f.reader WHERE f.author=? AND u.blocked=0',b.owner)
 for(const f of readers){
  if(!previous){
   if(f.books)notify(ctx,f.reader,'book','book:'+b.id,'«'+data.title+'» · '+b.author,b.id)
   continue
  }
  if(f.chapters)for(const c of data.chapters){
   if(!old.has(c.key))notify(ctx,f.reader,'chapter','chapter:'+b.id+':'+c.key,'«'+data.title+'» · '+c.title,b.id,c.key)
  }
 }
}

export function decorate(ctx,r){
 const {uid,all,can}=ctx
 const aggregates=new Map(all(`SELECT d.book,round(avg(d.score),1) rating,count(*) votes,
  sum(d.body!='') reviews FROM discussions d JOIN users u ON d.user=u.id
  WHERE ${visiblePosts} AND d.score IS NOT NULL AND ${purchased} GROUP BY d.book`).map(a=>[a.book,a]))
 // An account with saved reading progress counts once per author, including samples.
 const readers=new Map(all(`SELECT b.owner,count(DISTINCT s.user) AS n
  FROM shelf s JOIN books b ON b.id=s.book JOIN users u ON u.id=s.user
  WHERE s.chapter>=0 AND b.live IS NOT NULL AND s.user<>b.owner AND u.blocked=0
  GROUP BY b.owner`).map(row=>[row.owner,row.n]))
 const fans=new Map(all('SELECT author,count(*) n FROM follows JOIN users ON users.id=follows.reader WHERE blocked=0 GROUP BY author').map(a=>[a.author,a.n]))
 for(const b of r.books){
  const a=aggregates.get(b.id)
  Object.assign(b,{rating:a?.rating||0,votes:a?.votes||0,reviews:a?.reviews||0,readers:readers.get(b.owner)||0,followers:fans.get(b.owner)||0})
 }
 if(!can('personal.use'))return r
 r.following=all('SELECT f.author,f.books,f.chapters,f.since,u.name FROM follows f JOIN users u ON u.id=f.author WHERE reader=? ORDER BY since DESC',uid)
 r.unread=countUnread(ctx)
 r.myReviews=all("SELECT id,book,score,body,state,created FROM discussions WHERE user=? AND score IS NOT NULL AND state!='deleted' ORDER BY id DESC",uid)
 if(r.mine){
  r.readers=readers.get(uid)||0
  r.followers=fans.get(uid)||0
  for(const b of r.mine)Object.assign(b,aggregates.get(b.id)||{rating:null,votes:0,reviews:0})
 }
 return r
}
function discussion(ctx,b,chapter){
 const {all,uid,one}=ctx
 const rows=all(`SELECT d.id,d.user,d.parent,d.score,d.body,d.spoiler,d.created,d.updated,d.revision,u.name,
  ${purchased} verified
  FROM discussions d JOIN users u ON u.id=d.user
  WHERE d.book=? AND d.chapter IS ? AND ${visiblePosts} AND ${validRating} ORDER BY d.created DESC,d.id DESC`,b.id,chapter)
 const counts=[0,0,0,0,0],roots=new Map(),replies=[]
 let mine=null
 for(const {user,...p} of rows){
  const row={...p,own:user===uid,writer:user===b.owner}
  if(p.parent){replies.push(row);continue}
  if(p.score){
   counts[p.score-1]++
   if(row.own)mine=row
   if(!p.body)continue
  }
  roots.set(p.id,{...row,replies:[]})
 }
 for(const reply of replies.reverse())roots.get(reply.parent)?.replies.push(reply)
 const held=uid&&chapter===null&&!!one("SELECT id FROM discussions WHERE user=? AND book=? AND score IS NOT NULL AND state='hidden'",uid,b.id)
 return {book:b.id,chapter,rows:[...roots.values()],counts,mine,held:!!held,canRate:chapter===null&&canRate(ctx,b)}
}
function getPost(ctx,id){
 const post=ctx.one('SELECT d.* FROM discussions d JOIN users u ON u.id=d.user WHERE d.id=? AND '+visiblePosts,id)
 check(post,'Публикация недоступна',404)
 const b=ctx.book(post.book)
 check(b?.live&&(ctx.visible(b)||ctx.owns(ctx.uid,b.id))&&canRead(ctx,b,post.chapter),'Обсуждение недоступно')
 if(post.parent)check(ctx.one('SELECT d.id FROM discussions d JOIN users u ON u.id=d.user WHERE d.id=? AND '+visiblePosts,post.parent))
 return {post,b}
}
function cleanText(value,required=true){
 const body=str(value,3001)
 valid(body.length<=3000&&(!required||body),'Введите текст до 3000 символов')
 return body
}
function unchanged(post,p){
 check(post.revision===p.revision,'Запись уже изменена. Обновите страницу.',409)
}
export function community(ctx){
 const {action,p,id,uid,one,run,requireRight,book,visible,audit}=ctx
 if(action==='discussion'){
  const b=book(id)
  check(b?.live&&(visible(b)||ctx.owns(uid,id)),'Книга недоступна',404)
  const chapter=p.chapter??null
  valid(chapter===null||typeof chapter==='string'&&chapter.length===36,'Некорректный идентификатор главы')
  check(canRead(ctx,b,chapter),'Сначала откройте главу')
  return discussion(ctx,b,chapter)
 }
 if(action==='unread'||action==='seen'){
  requireRight('personal.use')
  if(action==='seen'){
   if(p.all===true)run('UPDATE notifications SET seen=1 WHERE user=? AND id<=?',uid,id)
   else check(run('UPDATE notifications SET seen=? WHERE user=? AND id=?',p.seen===false?0:1,uid,id).changes)
  }
  return {unread:countUnread(ctx),user:uid}
 }
 if(action==='follow'){
  requireRight('author.follow')
  check(uid!==id,'Вы не можете подписаться на себя')
  if(p.enabled===false){
   run('DELETE FROM follows WHERE reader=? AND author=?',uid,id)
   return {}
  }
  const target=one("SELECT id FROM users WHERE id=? AND role='author' AND blocked=0",id)
  check(target,'Автор недоступен')
  valid(typeof p.books==='boolean'&&typeof p.chapters==='boolean','Выберите уведомления')
  run(`INSERT INTO follows(reader,author,books,chapters) VALUES(?,?,?,?)
   ON CONFLICT(reader,author) DO UPDATE SET books=excluded.books,chapters=excluded.chapters`,uid,id,+p.books,+p.chapters)
  return {}
 }
 if(action==='rate'){
  requireRight('rating.own')
  const b=book(id)
  check(b&&canRate(ctx,b),'Оценка доступна после покупки книги')
  valid(Number.isInteger(p.score)&&p.score>=1&&p.score<=5,'Выберите от 1 до 5 звёзд')
  const body=cleanText(p.body,false)
  const existing=one("SELECT * FROM discussions WHERE book=? AND user=? AND score IS NOT NULL AND state!='deleted'",id,uid)
  if(existing){
   check(existing.state==='visible','Отзыв скрыт модератором. Решение можно обжаловать в кабинете.')
   unchanged(existing,p)
   valid(existing.id===p.post,'Оценка уже существует')
   if(!body&&existing.body)valid(!one("SELECT id FROM discussions WHERE parent=? AND state!='deleted'",existing.id),'На отзыв уже ответили. Оставьте текст или удалите отзыв целиком.')
   run('UPDATE discussions SET score=?,body=?,spoiler=?,updated=CURRENT_TIMESTAMP,revision=revision+1 WHERE id=?',p.score,body,+!!p.spoiler,existing.id)
  }else{
   check(!p.post,'Отзыв удалён. Обновите страницу.',409)
   run('INSERT INTO discussions(book,user,score,body,spoiler) VALUES(?,?,?,?,?)',id,uid,p.score,body,+!!p.spoiler)
  }
  const key=existing?.id||one('SELECT last_insert_rowid() id').id
  if(body&&!existing?.body)notify(ctx,b.owner,'review','review:'+key,'Новый отзыв о книге «'+parse(b.live).title+'»',id,null,key)
  return {id:key}
 }
 if(action==='comment'){
  requireRight('comment.own')
  const b=book(id),chapter=p.chapter??null
  check(b&&visible(b)&&canRead(ctx,b,chapter),'Глава недоступна')
  const body=cleanText(p.body)
  valid(chapter||p.parent,'Выберите главу или отзыв')
  let parent
  if(p.parent){
   parent=getPost(ctx,p.parent).post
   valid(!parent.parent&&parent.body&&parent.book===id&&parent.chapter===chapter,'Неверная ветка обсуждения')
  }
  const key=run('INSERT INTO discussions(book,user,chapter,parent,body,spoiler) VALUES(?,?,?,?,?,?)',id,uid,chapter,parent?.id||null,body,+!!p.spoiler).lastInsertRowid
  const kind=parent?'reply':'comment'
  notify(ctx,parent?.user||b.owner,kind,kind+':'+key,(parent?'Ответ в обсуждении':'Комментарий к главе')+' · «'+parse(b.live).title+'»',id,chapter,key)
  return {id:key}
 }
 if(['editcomment','deletepost','flagpost'].includes(action)){
  requireRight('comment.own')
  const {post,b}=getPost(ctx,id)
  unchanged(post,p)
  if(action==='flagpost'){
   check(post.body&&post.user!==uid,'Жалоба доступна только на чужую публикацию')
   const reason=str(p.reason,800)
   valid(reason.length>=3,'Уточните причину жалобы')
   valid(!one("SELECT id FROM cases WHERE reporter=? AND post=? AND state='open'",uid,id),'Жалоба уже рассматривается')
   const data={title:parse(b.live).title,description:post.body,score:post.score}
   const no=run(`INSERT INTO cases(kind,book,author,reporter,details,created,due,version,post,post_revision)
    VALUES('feedback',?,?,?,?,?,?,?,?,?)`,b.id,post.user,uid,reason,Date.now(),Date.now()+2*day,JSON.stringify(data),id,post.revision).lastInsertRowid
   audit('Жалоба №'+no+' на запись №'+id,'case')
   return {id:no}
  }
  check(post.user===uid)
  if(action==='deletepost'){
   run("UPDATE discussions SET state='deleted',body='',revision=revision+1 WHERE id=?",id)
  }else{
   valid(post.score===null,'Оценка меняется в форме отзыва')
   run('UPDATE discussions SET body=?,spoiler=?,updated=CURRENT_TIMESTAMP,revision=revision+1 WHERE id=?',cleanText(p.body),+!!p.spoiler,id)
  }
  return {}
 }
}
