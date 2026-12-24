import test from 'node:test'
import {excerpt} from './editions.mjs'
import {parseRates} from './rates.mjs'
import {analyzeEdition} from './ai-review.mjs'
import assert from 'node:assert/strict'
import { openDatabase } from './database.mjs'
import { makeAPI } from './api.mjs'
import { migrateSettlement, sumPerLegacyRuble } from './settlement.mjs'

function setup(t){
 const db=openDatabase(':memory:')
 t.after(()=>db.db.close())
 const api=makeAPI(db,{demo:true})
 function client(id){
  let token=''
  const call=(act,p={})=>api(act,p,token,v=>token=v)
  if(id)call('demo',{id})
  return call
 }
 return {db,guest:client(),reader:client(1),author:client(2),admin:client(3),finance:client(4),editor:client(12),moderator:client(13),rights:client(14),support:client(15),controller:client(16),auditor:client(17),other:client(19),second:client(20),client}
}
const purchase={id:7,title:'Свет на краю мира',price:349}
test('Гостю доступен только фрагмент, а читателю недоступны рукописи и операции персонала',t=>{
 const {guest,reader}=setup(t)
 assert.equal(guest('state').books.length,12)
 assert.equal(typeof guest('state').books[0].chapters[0],'string')
 assert.ok(guest('read',{id:7,chapter:0}).text)
 assert.throws(()=>guest('read',{id:7,chapter:1}),{status:402})
 assert.throws(()=>reader('draft',{id:13}),{status:403})
 assert.throws(()=>reader('review',{id:13,version:1,approve:true}),{status:403})
 assert.throws(()=>reader('access',{id:6}),{status:403})
 assert.throws(()=>guest('purchase',purchase),{status:401})
})
test('Цена проверяется сервером, десять одинаковых оплат дают одно начисление',t=>{
 const {reader,author,editor}=setup(t)
 assert.throws(()=>reader('purchase',{...purchase,price:1}),{status:409})
 for(let i=0;i<10;i++)reader('purchase',purchase)
 assert.equal(author('state').balance,24430)
 assert.equal(author('state').sales.length,1)
 editor('visibility',{id:7})
 assert.ok(reader('read',{id:7,chapter:1}).full)
 assert.equal(author('state').sales[0].user,undefined)
})
test('Платёж и начисление откатываются вместе при ошибке журнала',t=>{
 const {db,reader}=setup(t)
 db.db.exec("CREATE TRIGGER fail BEFORE INSERT ON ledger BEGIN SELECT RAISE(ABORT, 'отказ'); END;")
 assert.throws(()=>reader('purchase',purchase),/отказ/)
 assert.equal(reader('state').books.find(b=>b.id===7).owned,false)
})
test('Платёж, раздельное подтверждение, выплата и последующий возврат',t=>{
 const {reader,author,controller,finance}=setup(t)
 const {order}=reader('purchase',purchase)
 author('withdraw')
 assert.throws(()=>author('withdraw'))
 const payout={type:'payout',id:1}
 assert.throws(()=>controller('settle',payout))
 finance('settle',payout)
 assert.throws(()=>finance('settle',payout))
 controller('settle',payout)
 assert.equal(author('state').balance,0)
 assert.throws(()=>controller('settle',payout))
 reader('refund',{id:order,reason:'Ошибка'})
 const refund={type:'refund',id:order}
 finance('settle',refund);controller('settle',refund)
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:402})
 assert.equal(author('state').balance,-24430)
 assert.throws(()=>controller('settle',refund))
})
test('Правки видит только автор до одобрения новой версии',t=>{
 const {author,reader,moderator}=setup(t)
 const draft=author('draft',{id:7})
 draft.data.title='Исправленный текст'
 const v=author('save',{...draft,id:7})
 assert.throws(()=>author('save',{...draft,id:7}),{status:409})
 const pub=author('save',{...v,data:draft.data,submit:true,rights:true})
 assert.equal(reader('state').books.find(b=>b.id===7).title,purchase.title)
 moderator('claimreview',pub)
 moderator('review',{...pub,approve:false,note:'Дополнить'})
 assert.equal(author('draft',{id:7}).state,'changes')
 const again=author('save',{...author('draft',{id:7}),id:7,submit:true,rights:true})
 moderator('claimreview',again)
 moderator('review',{...again,approve:true})
 assert.equal(reader('state').books.find(b=>b.id===7).title,draft.data.title)
})
test('Регистрация, вход, одобрение продаж и принудительный выход',t=>{
 const {guest,admin,author,rights}=setup(t)
 const login={name:'Автор',email:'test@example.invalid',password:'test-phrase',author:true}
 const u=guest('register',login)
 guest('logout')
 assert.throws(()=>guest('login',{...login,password:'wrong-phrase'}))
 guest('login',login)
 const data=author('draft',{id:7}).data
 data.cover=''
 assert.throws(()=>guest('save',{data,submit:true,rights:true}))
 guest('license',{reason:'Авторские права'})
 const id=rights('state').cases[0].id
 rights('takecase',{id})
 rights('decidecase',{id,reason:'Согласовано',territory:'РФ',until:Date.now()+86400000,verdict:'allow'})
 const draft=guest('save',{data,submit:true,rights:true})
 assert.throws(()=>author('draft',{id:draft.id}))
 admin('access',{id:u.id,blocked:true,reason:'Тестовый отзыв'})
 assert.equal(guest('state').me,null)
})
test('Полка, позиции и заявки на поддержку привязаны к пользователю',t=>{
 const {reader,author,support}=setup(t)
 reader('progress',{id:4,chapter:1,position:.47})
 reader('pin',{id:4,chapter:1})
 reader('ticket',{message:'Вопрос'})
 support('workticket',{id:2})
 support('answer',{id:2,answer:'Ответ'})
 assert.equal(reader('state').tickets[0].answer,'Ответ')
 assert.equal(reader('state').shelf.find(s=>s.book===4).position,.47)
 assert.equal(author('state').tickets.length,0)
 assert.equal(author('state').shelf.length,0)
})
import {bootstrap,totp} from './security.mjs'
import {roles,staffRoles,permissions} from './public/policy.js'
const forbidden=fn=>assert.throws(fn,{status:403})
test('Все 12 ролей и статусов. Сервер отдаёт только разрешённые разделы',t=>{
 const {guest,client}=setup(t)
 assert.equal(Object.keys(roles).length,12)
 const sections={admin:['users','settings','events','appointments'],editor:['editions','schedule'],rights:['cases','licenses'],support:['agents','inbox'],moderator:['queue','cases'],finance:['transactions','requests','reconciliation'],controller:['transactions','requests','reconciliation'],auditor:['reconciliation','events']}
 const keys=new Set(Object.values(sections).flat())
 for(const d of guest('state').demos){
  const ops=client(d.id),state=ops('state')
  for(const k of keys)assert.equal(k in state,!!sections[d.role]?.includes(k),d.role+'/'+k)
  if(staffRoles.includes(d.role)){
   assert.deepEqual(state.me.permissions,permissions(d.role,state.me.superadmin))
   forbidden(()=>ops('purchase',purchase))
   forbidden(()=>ops('ticket',{message:'demo'}))
   forbidden(()=>ops('profile',{name:'Другое имя'}))
   forbidden(()=>ops('save',{id:7}))
  }
 }
})
test('Назначение версии, отзыв сессий и запрет чужого решения',t=>{
 const {admin,editor,moderator,client}=setup(t)
 const second=client(21),b={id:13,version:1}
 for(const x of [admin,editor,moderator,second])forbidden(()=>x('draft',b))
 moderator('claimreview',b)
 assert.ok(moderator('draft',b).data)
 forbidden(()=>second('claimreview',b))
 forbidden(()=>second('review',{...b,approve:true}))
 admin('revoke',{id:13,reason:'Замена модератора'})
 assert.equal(moderator('state').me,null)
 second('claimreview',b)
 second('review',{...b,approve:true})
 forbidden(()=>second('draft',b))
})
test('Доступ к материалам дела и независимая апелляция',t=>{
 const {reader,rights,second,moderator,author}=setup(t)
 reader('report',{id:7,kind:'rights',reason:'Претензия по обложке'})
 const id=rights('state').cases[0].id
 assert.equal(rights('state').cases[0].details,undefined)
 forbidden(()=>moderator('takecase',{id}))
 rights('takecase',{id});forbidden(()=>second('opencase',{id}))
 assert.equal(rights('opencase',{id}).details,'Претензия по обложке')
 rights('decidecase',{id,verdict:'restrict',reason:'Нужна проверка'})
 assert.equal(reader('state').books.find(b=>b.id===7),undefined)
 forbidden(()=>author('appeal',{id,reason:'Проверка'}))
 reader('appeal',{id,reason:'Ошибка'})
 const next=second('state').cases[0].id
 forbidden(()=>rights('takecase',{id:next}))
 second('takecase',{id:next})
 second('decidecase',{id:next,reason:'Права подтверждены',verdict:'release'})
 assert.ok(reader('state').books.find(b=>b.id===7))
})
test('Два администратора, ограничение срока, отмена и запрет самоназначения',t=>{
 const {admin,other,editor,client,db}=setup(t)
 const p={id:12,role:'finance',minutes:30,reason:'Регламент',incident:'INC-7'}
 forbidden(()=>admin('grant',{...p,id:3}))
 forbidden(()=>admin('grant',{...p,id:2}))
 assert.ok(admin('grant',p).pending)
 const id=admin('state').appointments[0].id
 forbidden(()=>admin('confirmgrant',{id}))
 other('confirmgrant',{id})
 assert.equal(editor('state').me,null)
 const reassigned=client(12)
 assert.equal(reassigned('state').me.role,'finance')
 db.run('UPDATE users SET until=1 WHERE id=12')
 assert.equal(reassigned('state').me,null)
 forbidden(()=>client(12))
 assert.equal(admin('grant',{...p,id:0}).pending,true)
 const no=admin('state').appointments[0].id
 other('cancelgrant',{id:no,reason:'Отменено'})
 forbidden(()=>other('confirmgrant',{id:no}))
})
test('Тестовая база изолирована. Без демо требуются приглашение, пароль и TOTP',t=>{
 const db=openDatabase(':memory:');t.after(()=>db.db.close())
 const api=makeAPI(db)
 let token=''
 const call=(k,p={})=>api(k,p,token,v=>token=v)
 forbidden(()=>call('demo',{id:3}))
 assert.equal(call('state').demos,undefined)
 const code=bootstrap(db)[0].split(' — ')[1],secret=call('enroll',{code}).secret
 const data={email:'staff@local.test',password:'secure-demo-phrase',name:'Тест',code}
 assert.equal(totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ',1),'287082')
 forbidden(()=>call('activate',data))
 const otp=totp(secret,Math.floor(Date.now()/30000))
 const firstAdmin=call('activate',{...data,otp})
 assert.equal(firstAdmin.role,'admin')
 assert.equal(firstAdmin.superadmin,true)
 forbidden(()=>call('enroll',{code}))
 call('logout')
 forbidden(()=>call('login',data))
 forbidden(()=>call('login',{...data,otp}))
 db.run('UPDATE users SET last_step=-1 WHERE email=?',data.email)
 assert.equal(call('login',{...data,otp}).role,'admin')
})
test('Финансист только готовит, администратор не подтверждает, новая сумма сбрасывает решение',t=>{
 const {reader,finance,admin,controller,db,auditor}=setup(t)
 reader('refund',{id:1,reason:'тест'})
 const x={type:'refund',id:1}
 finance('settle',x)
 for(const f of [admin,finance,auditor])forbidden(()=>f('settle',x))
 db.run('UPDATE orders SET amount=42000 WHERE id=1')
 assert.equal(controller('settle',x).changed,true)
 assert.equal(finance('state').transactions[0].state,'refund')
 assert.throws(()=>db.run('DELETE FROM audit'))
})
test('Поддержка не раскрывает внутренние заметки и не меняет деньги',t=>{
 const {support,reader,admin}=setup(t)
 support('workticket',{id:1,internal:'только поддержке'})
 support('answer',{id:1,answer:'Проверьте библиотеку'})
 assert.equal(reader('state').tickets[0].internal,undefined)
 reader('reopen',{id:1,reason:'Повтор'})
 assert.equal(support('state').inbox[0].status,'open')
 support('resend',{id:1})
 assert.equal(reader('state').notifications.length,1)
 support('supportrefund',{id:1,reason:'Заявка'})
 forbidden(()=>support('settle',{id:1,type:'refund'}))
 forbidden(()=>admin('lookup',{id:1}))
})
test('Подборки, остановка продаж и сохранение купленного доступа',t=>{
 const {editor,guest,reader,admin}=setup(t)
 const p={kind:'shelf',books:[7],start:1,end:0,priority:10,label:'Полка'}
 const {id}=editor('display',{...p,description:'Книги о море и путешествиях.'})
 assert.equal(guest('state').displays[0].id,id)
 assert.equal(guest('state').displays[0].books[0],7)
 assert.equal(guest('state').displays[0].description,'Книги о море и путешествиях.')
 editor('visibility',{id:7})
 assert.equal(guest('state').displays[0].books.length,0)
 editor('visibility',{id:7})
 admin('setting',{setting:'sales',enabled:false,reason:'Проверка'})
 forbidden(()=>reader('purchase',purchase))
 assert.ok(reader('read',{id:1,chapter:1}).text)
})
test('Отдельное согласование CSV и закрытые материалы от гостя',t=>{
 const {guest,admin,other,client,auditor,rights}=setup(t)
 forbidden(()=>auditor('export'))
 const x=guest('guestreport',{email:'test@example.invalid',reason:'Обложка',id:7})
 assert.ok(x.report)
 assert.equal(rights('state').cases[0].details,undefined)
 rights('takecase',{id:x.report})
 assert.match(rights('opencase',{id:x.report}).details,/test@example/)
 assert.ok(admin('grant',{id:17,minutes:60,role:'auditor',allowExport:true,reason:'Сверка отчётов'}).pending)
 other('confirmgrant',{id:admin('state').appointments[0].id})
 const data=client(17)('export')
 assert.equal(data.orders[0].user,undefined)
 assert.equal(data.orders[0].actual,24430)
})
function publish(author,moderator,edit){
 const draft=author('draft',{id:7})
 edit(draft.data.chapters)
 const v=author('save',{...draft,id:7,submit:true,rights:true})
 moderator('claimreview',v)
 moderator('review',{...v,approve:true})
 return v
}
test('Один голос на книгу, обновление, проверенная покупка и удаление',t=>{
 const {author,reader,admin,guest}=setup(t)
 const input={id:7,score:2,body:'Первое впечатление'}
 for(const f of [author,admin])forbidden(()=>f('rate',input))
 assert.throws(()=>guest('rate',input),{status:401})
 forbidden(()=>reader('rate',input))
 reader('purchase',purchase)
 for(const score of [0,6,2.5,'4'])assert.throws(()=>reader('rate',{...input,score}))
 const get=()=>reader('state').books.find(b=>b.id===7)
 const before=get().votes
 const {id}=reader('rate',input)
 assert.equal(get().votes,before+1)
 assert.throws(()=>reader('rate',input))
 assert.equal(reader('discussion',{id:7}).mine.verified,1)
 reader('rate',{...input,score:4,post:id,revision:1})
 assert.equal(get().votes,before+1)
 assert.equal(reader('discussion',{id:7}).mine.score,4)
 assert.throws(()=>reader('rate',{...input,post:id,revision:1}),{status:409})
 forbidden(()=>author('deletepost',{id,revision:2}))
 reader('deletepost',{id,revision:2})
 assert.equal(get().votes,before)
})
test('Закрытые главы, ответы, привязка к книге и возврат',t=>{
 const {author,reader,guest,finance,controller}=setup(t)
 const {key}=author('read',{id:7,chapter:1})
 const data={id:7,chapter:key,body:'Скрытая глава'}
 for(const f of [guest,reader])forbidden(()=>f('discussion',data))
 forbidden(()=>reader('comment',data))
 const {order}=reader('purchase',purchase)
 reader('rate',{id:7,score:4,body:'Читаю'})
 const post=reader('comment',data)
 const reply=author('comment',{...data,body:'Спасибо',parent:post.id})
 const rows=reader('discussion',data).rows
 assert.equal(rows[0].replies[0].writer,true)
 assert.equal(reader('state').notifications[0].kind,'reply')
 assert.throws(()=>reader('comment',{id:4,body:'Чужая ветка',parent:post.id}))
 reader('refund',{id:order,reason:'Тест'})
 for(const f of [finance,controller])f('settle',{type:'refund',id:order})
 forbidden(()=>reader('discussion',data))
 assert.equal(reader('discussion',{id:7}).mine,null)
 assert.equal(reader('discussion',{id:7}).canRate,false)
 forbidden(()=>reader('rate',{id:7,score:5,body:'После возврата'}))
 forbidden(()=>reader('flagpost',{id:reply.id,revision:1,reason:'Жалоба'}))
})
test('Модерация отзыва и апелляция автором сообщения другому модератору',t=>{
 const {reader,author,moderator,client}=setup(t),second=client(21)
 reader('purchase',purchase)
 const post=reader('rate',{id:7,score:5,body:'Текст оценки'})
 const count=()=>reader('state').books.find(b=>b.id===7).votes
 const n=count()
 const {id}=author('flagpost',{id:post.id,revision:1,reason:'Спойлер'})
 moderator('takecase',{id})
 moderator('decidecase',{id,verdict:'hidepost',reason:'Нужна пометка'})
 assert.equal(count(),n-1)
 assert.equal(reader('discussion',{id:7}).held,true)
 assert.equal(reader('state').myCases[0].details.includes('Спойлер'),false)
 forbidden(()=>reader('rate',{id:7,score:4,body:'Замена'}))
 reader('appeal',{id,reason:'Это первая строка фрагмента'})
 const appeal=second('state').cases[0].id
 forbidden(()=>moderator('takecase',{id:appeal}))
 second('takecase',{id:appeal})
 second('decidecase',{id:appeal,verdict:'restorepost',reason:'Оснований нет'})
 assert.equal(count(),n)
 assert.equal(reader('discussion',{id:7}).mine.body,'Текст оценки')
})
test('Подписка бесплатна, правки и перестановки не рассылаются, ID и закладки сохраняются',t=>{
 const {reader,moderator,author,admin}=setup(t)
 const sub={id:2,books:true,chapters:true}
 forbidden(()=>author('follow',sub));forbidden(()=>admin('follow',sub))
 reader('follow',sub);reader('follow',sub)
 assert.equal(author('state').followers,1)
 assert.equal(reader('state').orders.length,1)
 reader('purchase',purchase)
 const chapter=reader('read',{id:7,chapter:1}).key
 reader('comment',{id:7,chapter,body:'О второй главе'})
 reader('pin',{id:7,chapter:1})
 publish(author,moderator,chapters=>{chapters.reverse();chapters[0].title='Новый заголовок';chapters[0].text+='!' })
 assert.equal(reader('state').unread,0)
 assert.equal(reader('state').shelf.find(b=>b.book===7).pin,0)
 assert.equal(reader('discussion',{id:7,chapter}).rows[0].body,'О второй главе')
 const next=publish(author,moderator,c=>c.push({title:'Глава третья',text:'Текст'}))
 assert.throws(()=>moderator('review',{...next,approve:true}))
 assert.equal(reader('state').unread,1)
 const note=reader('state').notifications[0]
 assert.equal(note.chapter,reader('read',{id:7,chapter:2}).key)
 assert.equal(note.kind,'chapter')
 forbidden(()=>author('seen',{id:note.id}))
 reader('seen',{id:note.id})
 assert.equal(reader('state').unread,0)
 reader('follow',{...sub,chapters:false})
 publish(author,moderator,c=>c.push({title:'Четвёртая',text:'Текст'}))
 assert.equal(reader('state').notifications.length,1)
 reader('follow',{id:2,enabled:false})
 assert.equal(author('state').followers,0)
})
test('Отклонённые рукописи и черновики не создают рассылок. На первую книгу одно уведомление',t=>{
 const {reader,author,moderator}=setup(t)
 reader('follow',{id:2,books:true,chapters:true})
 const first={id:13,version:1}
 moderator('claimreview',first)
 moderator('review',{...first,approve:false,note:'Исправьте'})
 const v=author('save',{id:13,...author('draft',{id:13})})
 assert.equal(reader('state').notifications.length,0)
 const res=author('save',{...v,submit:true,rights:true,data:author('draft',{id:13}).data})
 moderator('claimreview',res)
 moderator('review',{...res,approve:true})
 assert.deepEqual(reader('state').notifications.map(n=>n.kind),['book'])
})
test('Без демо нет подставных оценок, подписки и отзывы сохраняются при повторном входе',t=>{
 const db=openDatabase(':memory:');t.after(()=>db.db.close())
 const api=makeAPI(db)
 let token=''
 const client=(k,p={})=>api(k,p,token,v=>token=v)
 const login={name:'Читатель',email:'reader@example.invalid',password:'my-password'}
 client('register',login)
 const book=()=>client('state').books.find(b=>b.id===7)
 assert.equal(book().votes,0)
 client('purchase',purchase)
 client('rate',{id:7,score:3,body:''})
 client('follow',{id:2,books:false,chapters:true})
 client('logout');client('login',login)
 assert.equal(book().rating,3)
 assert.equal(book().reviews,0)
 assert.equal(client('state').following[0].chapters,1)
})
test('Несколько глав за выпуск, отметки о прочтении и отписка',t=>{
 const {reader,author,moderator}=setup(t)
 reader('follow',{id:2,books:false,chapters:true})
 const add=c=>c.push({title:'Утро',text:'Светает'},{title:'Вечер',text:'Темнеет'})
 publish(author,moderator,add)
 const first=reader('state').notifications
 assert.equal(first.length,2)
 assert.notEqual(first[0].chapter,first[1].chapter)
 publish(author,moderator,c=>c.push({title:'Ночь',text:'Звёзды'}))
 assert.equal(reader('seen',{id:first[0].id,all:true}).unread,1)
 assert.equal(reader('seen',{id:first[1].id,seen:false}).unread,2)
 reader('follow',{id:2,enabled:false})
 publish(author,moderator,add)
 assert.equal(reader('state').notifications.length,3)
})
test('Копия главы перед оригиналом не перехватывает обсуждение',t=>{
 const {reader,author,moderator}=setup(t)
 const chapter=reader('read',{id:7,chapter:0}).key
 reader('comment',{id:7,chapter,body:'У оригинала'})
 publish(author,moderator,c=>c.unshift({title:c[0].title,text:c[0].text}))
 const keys=reader('state').books.find(b=>b.id===7).keys
 assert.notEqual(keys[0],chapter)
 assert.equal(keys[1],chapter)
 assert.equal(reader('discussion',{id:7,chapter:keys[0]}).rows.length,0)
 assert.equal(author('discussion',{id:7,chapter}).rows[0].body,'У оригинала')
})

test('Скидка автора меняет базу, бюджет проверяется при покупке и восстанавливается при возврате',t=>{
 const {reader,author,finance,controller,client}=setup(t)
 const setupPromo={id:7,percent:20,budget:6980,expires:Date.now()+3600000}
 assert.throws(()=>reader('createpromo',setupPromo),{status:403})
 const {id}=author('createpromo',setupPromo)
 const another=client(18)
 const terms=reader('quote',purchase)
 const oldQuote=another('quote',purchase)
 assert.equal(terms.promotion,id)
 assert.equal(terms.amount,27920)
 const {order}=reader('purchase',{...purchase,...terms})
 assert.equal(author('state').balance,19544)
 assert.equal(author('state').promotions[0].used,6980)
 assert.throws(()=>another('purchase',{...purchase,...oldQuote}),{status:409})
 reader('refund',{id:order,reason:'Проверка возврата'})
 finance('settle',{type:'refund',id:order})
 controller('settle',{type:'refund',id:order})
 assert.equal(author('state').balance,0)
 assert.equal(author('state').promotions[0].used,0)
 assert.equal(another('quote',purchase).amount,27920)
})

test('Промокод площадки согласуется отдельно и сохраняет начисление с полной цены',t=>{
 const {author,reader,finance,controller,guest,db}=setup(t)
 const {id}=finance('createpromo',{id:7,code:'TEST20',percent:20,budget:6980,expires:Date.now()+3600000})
 const input={...purchase,code:' test20 '}
 assert.equal(guest('state').promotions,undefined)
 assert.equal(author('state').promotions.length,0)
 assert.throws(()=>reader('quote',input),{status:409})
 assert.throws(()=>finance('approvepromo',{id}),{status:403})
 controller('approvepromo',{id})
 assert.equal(reader('quote',purchase).amount,34900)
 const price=reader('quote',input)
 assert.equal(price.amount,27920)
 assert.throws(()=>reader('purchase',{...input,...price,amount:100}),{status:409})
 const {order}=reader('purchase',{...input,...price})
 assert.equal(author('state').balance,24430)
 const receipt=db.one('SELECT amount,royalty,list_amount,discount,funding FROM orders WHERE id=?',order)
 assert.deepEqual({...receipt},{amount:27920,royalty:24430,list_amount:34900,discount:6980,funding:'platform'})
 reader('refund',{id:order,reason:'Проверка возврата'})
 finance('settle',{type:'refund',id:order})
 controller('settle',{type:'refund',id:order})
 assert.equal(author('state').balance,0)
 assert.equal(finance('state').promotions[0].used,0)
 finance('stoppromo',{id})
 assert.throws(()=>reader('quote',input),{status:409})
})

function launchSerial(author,moderator){
 const deadlines={nextDue:Date.now()+86400000,finishDue:Date.now()+4*86400000}
 const data={title:'Роман по главам',price:399,age:'16+',genre:'Современная проза',description:'Описание',
  format:'writing',...deadlines,chapters:[{title:'Начало',text:'Фрагмент'},{title:'Первый выпуск',text:'Закрытая глава'}]}
 const {id,version}=author('save',{data,submit:true,rights:true})
 moderator('claimreview',{id,version})
 moderator('review',{id,version,approve:true})
 return {id,price:399,title:data.title,...deadlines}
}
function releaseSerial(author,moderator,id,finish=false){
 const draft=author('draft',{id})
 draft.data.chapters.push({title:finish?'Финал':'Продолжение',text:finish?'История завершена':'Новый текст'})
 if(finish)draft.data.format='complete'
 else draft.data.nextDue=draft.schedule.next_due+60000
 const {version}=author('save',{id,...draft,submit:true,rights:true})
 moderator('claimreview',{id,version})
 moderator('review',{id,version,approve:true})
}

test('Разовая покупка книги в процессе, уведомления без подписки, финал и снятие резерва',t=>{
 const {reader,guest,author,moderator}=setup(t)
 const offer=launchSerial(author,moderator)
 const {id}=offer
 assert.throws(()=>guest('read',{id,chapter:1}),{status:402})
 assert.throws(()=>reader('purchase',offer),{status:409})
 const terms=reader('quote',offer)
 assert.equal(terms.serial.next_due,offer.nextDue)
 const {order}=reader('purchase',{...offer,...terms})
 const receipt=reader('state').orders.find(o=>o.id===order)
 assert.equal(JSON.parse(receipt.serial_terms).finish_due,offer.finishDue)
 assert.equal(author('state').reserve,27930)
 assert.equal(author('state').available,0)
 assert.throws(()=>author('withdraw'))
 reader('follow',{id:2,books:false,chapters:true})
 releaseSerial(author,moderator,id)
 assert.equal(reader('read',{id,chapter:2}).text,'Новый текст')
 assert.equal(reader('state').notifications.filter(x=>x.book===id&&x.kind==='chapter').length,1)
 releaseSerial(author,moderator,id,true)
 assert.equal(reader('read',{id,chapter:3}).text,'История завершена')
 assert.equal(reader('state').books.find(b=>b.id===id).schedule.state,'complete')
 assert.equal(reader('state').orders.filter(o=>o.book===id).length,1)
 assert.equal(author('state').reserve,0)
 assert.equal(author('state').available,27930)
})

test('Просрочка открывает одно дело, закрывает продажи и блокирует устаревшую цену после переноса',t=>{
 const {db,reader,author,moderator,rights,admin}=setup(t)
 const offer=launchSerial(author,moderator)
 const quote=reader('quote',offer)
 db.run('UPDATE serials SET next_due=? WHERE book=?',Date.now()-1,offer.id)
 for(let i=0;i<2;i++)assert.equal(rights('state').serialCases.length,1)
 assert.equal(admin('state').serials,undefined)
 assert.throws(()=>reader('purchase',{...offer,...quote}),{status:409})
 const schedule=rights('state').serials[0]
 const change={id:offer.id,revision:schedule.revision,nextDue:Date.now()+86400000,finishDue:Date.now()+2*86400000,reason:'Получен новый график'}
 assert.throws(()=>moderator('extendserial',change),{status:403})
 rights('extendserial',change)
 assert.throws(()=>reader('purchase',{...offer,...quote}),{status:409})
 assert.equal(reader('quote',offer).serial.finish_due,change.finishDue)
 assert.equal(rights('state').serialCases[0].state,'closed')
 assert.throws(()=>rights('stopserial',change),{status:409})
})

test('Остановка публикации создаёт возврат на исходную сумму и отзывает доступ после расчёта',t=>{
 const {db,reader,author,moderator,rights,finance,controller}=setup(t)
 const offer=launchSerial(author,moderator)
 const {id}=offer
 const {order}=reader('purchase',{...offer,...reader('quote',offer)})
 db.run('UPDATE serials SET finish_due=? WHERE book=?',Date.now()-1,id)
 const schedule=rights('state').serials[0]
 rights('stopserial',{id,revision:schedule.revision,reason:'Автор прекратил публикацию'})
 assert.equal(reader('state').orders.find(o=>o.id===order).state,'refund')
 assert.equal(reader('read',{id,chapter:1}).text,'Закрытая глава')
 assert.equal(author('state').available,0)
 finance('settle',{id:order,type:'refund'})
 assert.throws(()=>controller('settle',{id:order,type:'refund',reject:true,reason:'Отказ'}),{status:403})
 controller('settle',{id:order,type:'refund'})
 assert.throws(()=>reader('read',{id,chapter:1}),{status:402})
 assert.equal(author('state').reserve,0)
 assert.equal(reader('state').orders.find(o=>o.id===order).amount,39900)
 assert.equal(author('state').balance,0)
})

test('Каналы: месяц первой оплаты, стоимость привлечения, возвраты и переходы в пределах окна',t=>{
 const {db,finance,auditor,reader,guest}=setup(t)
 guest('register',{name:'Читатель',email:'metrics@example.invalid',password:'example-123',channel:' Telegram '})
 const buyer=db.one('SELECT user FROM acquisition WHERE channel=?','telegram').user
 const add=(book,volume,date,state='paid')=>db.run(
  'INSERT INTO orders(user,book,title,amount,royalty,state,created,series_key,volume) VALUES(?,?,?,?,?,?,?,?,?)',
  buyer,book,'Том',10000,7000,state,date,JSON.stringify([2,'порт']),volume)
 const book=db.one('SELECT live FROM books WHERE id=7')
 db.run('UPDATE books SET live=? WHERE id=7',JSON.stringify({...JSON.parse(book.live),series:'Порт',volume:2}))
 add(1,1,'2025-01-31 12:00:00')
 add(3,3,'2025-02-01 12:00:00','refunded')
 add(7,2,'2025-03-02 12:00:00')
 const period={month:'2025-01',days:30}
 const cost={...period,channel:'telegram',amount:2500}
 assert.throws(()=>reader('analytics',period),{status:403})
 assert.throws(()=>auditor('channelcost',cost),{status:403})
 finance('channelcost',cost);finance('channelcost',cost)
 const short=auditor('analytics',period)
 assert.deepEqual(short.rows[0],{channel:'telegram',buyers:1,repeat:0,gross:10000,net:3000,cost:2500,observed:1})
 assert.equal(short.pairs[0].next,0)
 const long=finance('analytics',{...period,days:60})
 assert.equal(long.rows[0].gross,20000)
 assert.equal(long.rows[0].repeat,1)
 assert.equal(long.pairs[0].next,1)
 assert.equal(long.pairs[0].buyers,1)
 assert.deepEqual(finance('analytics',{...period,month:'2025-02'}).rows,[])
})







test('Заявки по форматам сохраняют цену и считаются один раз по каналу регистрации',t=>{
 const {db,guest,finance,auditor,reader,client}=setup(t)
 const book=7
 const print={id:book,kind:'print',price:99000,terms:'Мягкая обложка с доставкой',active:true,revision:0}
 assert.throws(()=>auditor('demandsetup',print),{status:403})
 assert.throws(()=>reader('demandreport'),{status:403})
 finance('demandsetup',print)
 finance('demandsetup',{...print,kind:'pass',price:34900,terms:'Доступ к подборке 30 дней'})
 const offers=guest('state').books.find(b=>b.id===book).offers
 assert.equal(offers.length,2)
 const o=offers.find(x=>x.kind==='print')
 const action={id:o.id,revision:o.revision,accept:true}
 assert.throws(()=>guest('demandrequest',action),{status:401})
 const buyer=client()
 buyer('register',{name:'Тест спроса',email:'demand@example.invalid',password:'example-123',channel:'telegram'})
 const before=db.one('SELECT count(*) n FROM orders').n
 for(let i=0;i<2;i++){
  buyer('demandview',action)
  buyer('demandrequest',action)
 }
 assert.equal(db.one('SELECT count(*) n FROM orders').n,before)
 assert.deepEqual(auditor('demandreport').rows.map(r=>[r.kind,r.channel,r.views,r.requests]),[['print','telegram',1,1]])
 finance('demandsetup',{...print,price:120000,revision:o.revision})
 assert.throws(()=>reader('demandrequest',action),{status:409})
 assert.equal(db.one('SELECT price FROM demand_requests').price,99000)
 assert.equal(buyer('state').books.find(b=>b.id===book).offers.find(x=>x.id===o.id).requested,true)
 finance('demandsetup',{...print,active:false,revision:o.revision+1})
 assert.equal(guest('state').books.find(b=>b.id===book).offers.length,1)
})

test('Пилот печати: согласование, защита адреса, оплата, отправка и возврат',t=>{
 const {db,reader,finance,support,guest,author}=setup(t)
 const offer={id:7,kind:'print',price:99000,terms:'Один экземпляр',revision:0,active:true}
 finance('demandsetup',offer)
 finance('demandsetup',{...offer,kind:'pass'})
 for(const o of reader('state').books.find(b=>b.id===7).offers){
  for(let repeat=0;repeat<2;repeat++)reader('demandrequest',{id:o.id,revision:o.revision,accept:true})
 }
 assert.equal(support('printlist').length,1)
 const [{id}]=reader('printlist')
 assert.equal(author('printlist').length,0)
 assert.throws(()=>guest('printlist'),{status:401})
 const step=(client,step,data={})=>client('printstep',{id,revision:reader('printlist')[0].revision,step,...data})
 assert.throws(()=>step(author,'address',{address:'Чужой адрес'}),{status:403})
 step(reader,'address',{address:'Тестовый пункт выдачи'})
 assert.equal(support('printlist')[0].address,'')
 step(support,'claim')
 assert.equal(support('printlist')[0].address,'Тестовый пункт выдачи')
 const quote={item:81000,shipping:16000,delivery:'Курьер · 5 дней'}
 step(support,'quote',quote)
 const old=reader('printlist')[0].revision
 step(reader,'address',{address:'Другой пункт выдачи'})
 assert.equal(reader('printlist')[0].item,null)
 assert.throws(()=>step(reader,'confirm',{revision:old,total:97000,accept:true}),{status:409})
 step(support,'quote',quote)
 assert.throws(()=>step(reader,'confirm',{total:99000,accept:true}))
 step(reader,'confirm',{total:97000,accept:true})
 assert.throws(()=>step(support,'print'),{status:409})
 step(reader,'pay')
 assert.throws(()=>step(reader,'pay'),{status:409})
 step(support,'print')
 assert.throws(()=>step(support,'ship',{tracking:''}))
 step(support,'ship',{tracking:'TEST-123'})
 step(support,'deliver')
 assert.equal(reader('printlist')[0].tracking,'TEST-123')
 step(reader,'problem',{reason:'Повреждена обложка'})
 step(support,'refund',{reason:'Согласован полный возврат'})
 assert.equal(reader('printlist')[0].state,'refunded')
 assert.equal(reader('state').notifications.filter(n=>n.kind==='print').length,reader('printlist')[0].revision)
 assert.equal(db.one("SELECT count(*) n FROM print_orders").n,1)
})

test('Абонемент фиксирует подборку, срок и цену и не заменяет купленные книги',t=>{
 const {db,finance,support,reader,author,guest}=setup(t)
 const setupOffer=id=>finance('demandsetup',{id,kind:'pass',price:34900,terms:'Подборка',active:true,revision:0,days:14})
 for(const id of [1,7])setupOffer(id)
 const [offer]=reader('state').books.find(b=>b.id===7).offers
 assert.equal(offer.days,14)
 const req={id:offer.id,revision:1,accept:true}
 reader('demandrequest',req)
 reader('demandrequest',req)
 const [{id,revision}]=support('passdesk')
 const quote={id,revision,price:29900,days:10,books:[7,1]}
 assert.throws(()=>reader('passquote',quote),{status:403})
 assert.throws(()=>reader('passdesk'),{status:403})
 assert.throws(()=>support('passquote',{...quote,days:0}))
 assert.throws(()=>support('passquote',{...quote,books:[2,7]}))
 support('passquote',quote)
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:402})
 assert.throws(()=>reader('passpay',{id,revision,accept:true}),{status:409})
 const activate={id,revision:revision+1,accept:true,amount:29900,test:true}
 assert.throws(()=>author('passpay',activate),{status:403})
 assert.throws(()=>reader('passpay',{...activate,accept:false}))
 reader('passpay',activate)
 assert.throws(()=>reader('passpay',activate),{status:409})
 const [row]=reader('mypass')
 assert.equal(row.ends-row.started,10*86400000)
 assert.equal(row.price,29900)
 assert.deepEqual(row.books.map(b=>b.book).sort(),[1,7])
 assert.equal(reader('state').books.find(b=>b.id===7).owned,false)
 assert.ok(reader('read',{id:7,chapter:1}).full)
 reader('progress',{id:7,chapter:1,position:.5})
 assert.throws(()=>guest('read',{id:7,chapter:1}),{status:402})
 assert.throws(()=>reader('read',{id:2,chapter:1}),{status:402})
 db.run('UPDATE books SET hidden=1 WHERE id=7')
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:404})
 db.run('UPDATE books SET hidden=0 WHERE id=7')
 db.run('UPDATE passes SET ends=? WHERE id=?',Date.now(),id)
 assert.equal(reader('mypass')[0].state,'expired')
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:402})
 assert.throws(()=>reader('pin',{id:7,chapter:1}))
 assert.ok(reader('read',{id:1,chapter:1}).full)
 assert.ok(reader('read',{id:7,chapter:0}).text)
})

test('Фонд оплаченного периода: активные чтения, копейка остатка, возврат после начисления',t=>{
 const {db,reader,finance,controller,auditor,support,author}=setup(t)
 let now=Date.now()
 t.mock.method(Date,'now',()=>now)
 const ids=[2,7]
 const buyer=reader
 for(const book of ids){
  finance('demandsetup',{id:book,kind:'pass',price:34902,terms:'Тестовый период',active:true,revision:0,days:1})
  const data=JSON.parse(db.one('SELECT live FROM books WHERE id=?',book).live)
  data.chapters[1].text='Текст страницы. '.repeat(650)
  db.run('UPDATE books SET live=? WHERE id=?',JSON.stringify(data),book)
 }
 const [offer]=buyer('state').books.find(b=>b.id===7).offers
 buyer('demandrequest',{id:offer.id,revision:1,accept:true})
 const [{id}]=support('passdesk')
 support('passquote',{id,revision:1,price:34902,days:1,books:ids})
 const pay={id,revision:2,test:true,accept:true,amount:34902}
 assert.throws(()=>buyer('passpay',{...pay,amount:34900}))
 assert.equal(finance('passfund').length,0)
 buyer('passpay',pay)
 assert.throws(()=>buyer('passpay',pay))
 const report=()=>auditor('passfund')[0]
 assert.equal(report().held,17501)
 assert.throws(()=>buyer('passfund'))
 assert.throws(()=>finance('passclose',{id}))
 for(const book of ids){
  const chapter=buyer('read',{id:book,chapter:1}).key
  const pulse=page=>buyer('passpulse',{id:book,chapter,page})
  assert.throws(()=>pulse(90))
  pulse(0)
  now+=90000
  pulse(0)
  for(let i=0;i<40;i++){now+=15000;pulse(i%5);pulse(i%5)}
 }
 const preview=report()
 assert.deepEqual(preview.titles.map(t=>[t.ms,t.pages,t.expected]),[[600000,5,8751],[600000,5,8750]])
 assert.equal(preview.actual,0)
 db.run('UPDATE passes SET ends=? WHERE id=?',now,id)
 assert.throws(()=>controller('passclose',{id}))
 finance('passclose',{id})
 assert.throws(()=>finance('passclose',{id}))
 assert.deepEqual([report().held,report().actual,report().difference],[0,17501,0])
 const credited=report().titles[0]
 db.run("UPDATE ledger SET amount=amount-1 WHERE kind='pass_credit' AND ref=?",credited.id)
 assert.equal(report().difference,1)
 db.run("UPDATE ledger SET amount=amount+1 WHERE kind='pass_credit' AND ref=?",credited.id)
 const refund={id,accept:true,amount:34902}
 assert.throws(()=>author('passrefund',refund))
 assert.throws(()=>buyer('passrefund',{...refund,amount:100}))
 buyer('passrefund',refund)
 assert.throws(()=>buyer('passrefund',refund))
 const end=report()
 assert.deepEqual([end.refund_amount,end.actual,end.held,end.difference],[34902,0,0,0])
 assert.equal(db.one("SELECT count(*) n FROM ledger WHERE kind='pass_reversal'").n,2)
 assert.equal(buyer('mypass')[0].state,'refunded')
})

test('Фонд без чтений остаётся в резерве, досрочный возврат отзывает доступ',t=>{
 const {db,reader,support,finance}=setup(t)
 for(const book of [2,7]){
  finance('demandsetup',{id:book,kind:'pass',price:34900,terms:'Пилот',active:true,revision:0})
  const [offer]=reader('state').books.find(b=>b.id===book).offers
  reader('demandrequest',{id:offer.id,revision:1,accept:true})
  const [{id}]=support('passdesk')
  support('passquote',{id,revision:1,price:34900,days:1,books:[book]})
  reader('passpay',{id,revision:2,test:true,amount:34900,accept:true})
  if(book===2){
   db.run('UPDATE passes SET ends=? WHERE id=?',Date.now(),id)
   finance('passclose',{id})
   const [row]=finance('passfund')
   assert.deepEqual([row.held,row.actual,row.difference],[17500,0,0])
  }else{
   assert.ok(reader('read',{id:book,chapter:1}).text)
   reader('passrefund',{id,accept:true,amount:34900})
   assert.throws(()=>reader('read',{id:book,chapter:1}),{status:402})
  }
 }
})

test('Фрагмент платной книги, приватная корзина и решение ИИ по назначенной версии',t=>{
 const {db,reader,guest,author,moderator,support}=setup(t)
 const price=199,title='Проверка фрагмента'
 const data={title,price,age:'16+',genre:'Проза',description:'Аннотация',chapters:[{title:'Первая',text:'А'.repeat(90)},{title:'Вторая',text:'Б'.repeat(8)}]}
 const {id,version}=author('save',{data,submit:true,rights:true})
 moderator('claimreview',{id,version})
 assert.throws(()=>moderator('review',{id,version,mode:'ai'}),{status:409})
 db.run("INSERT INTO ai_reviews VALUES(?,?,'local','allow','[]')",id,version)
 assert.throws(()=>support('draft',{id}),{status:403})
 assert.equal(author('draft',{id}).ai,undefined)
 assert.equal(moderator('draft',{id}).ai.state,'allow')
 moderator('review',{id,version,mode:'ai'})
 assert.deepEqual(guest('read',{id,chapter:0,accessOnly:true}),{full:false,reader:0})
 assert.equal(guest('read',{id,chapter:0}).text,'')
 assert.throws(()=>guest('read',{id,chapter:1}),{status:402})
 assert.throws(()=>guest('cartadd',{id}),{status:401})
 reader('cartadd',{id})
 reader('cartadd',{id})
 assert.deepEqual(reader('state').cart,[id])
 assert.deepEqual(author('state').cart,[])
 reader('purchase',{id,price,title})
 assert.deepEqual(reader('state').cart,[])
 assert.deepEqual(reader('read',{id,chapter:1,accessOnly:true}),{full:true,reader:1})
 assert.equal(reader('read',{id,chapter:1}).text,'Б'.repeat(8))
})

test('Сканы не попадают в каталог, сервер отдаёт только целые страницы фрагмента',t=>{
 const {guest,reader,author,moderator}=setup(t)
 const scan='data:image/jpeg;base64,/9j/AAD/2Q=='
 const data={title:'Скан',price:250,age:'16+',genre:'Проза',description:'Аннотация',edition:'scan',
  chapters:Array.from({length:20},(_,i)=>({title:'Страница '+(i+1),text:'',scan}))}
 assert.throws(()=>author('save',{data:{...data,chapters:data.chapters.slice(0,9)},submit:true,rights:true}))
 const {id,version}=author('save',{data,submit:true,rights:true})
 moderator('claimreview',{id,version})
 moderator('review',{id,version,approve:true})
 const published=guest('state').books.find(b=>b.id===id)
 assert.equal(published.edition,'scan')
 assert.equal(published.previewPages,2)
 assert.ok(!JSON.stringify(published).includes(scan))
 assert.equal(guest('read',{id,chapter:1}).scan,scan)
 assert.throws(()=>guest('read',{id,chapter:2}),{status:402})
 reader('purchase',{id,title:data.title,price:data.price})
 assert.equal(reader('read',{id,chapter:19}).scan,scan)
})

test('ИИ проверяет все части, отправляет сканы локальной модели и отклоняет неполный ответ',async()=>{
 const requests=[]
 const fetcher=async(url,options)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/generate')
  assert.equal(options.redirect,'error')
  requests.push(JSON.parse(options.body))
  return {ok:true,json:async()=>({done:true,done_reason:'stop',response:JSON.stringify({risk:requests.length===3,summary:'Вывод'})})}
 }
 const edition={age:'16+',chapters:[{text:'А'.repeat(5400)},{scan:'data:image/jpeg;base64,/9j/AAD/2Q=='}]}
 const result=await analyzeEdition(edition,'local',{fetcher})
 assert.equal(result.state,'flag')
 assert.equal(result.report.length,3)
 assert.deepEqual(requests[2].images,['/9j/AAD/2Q=='])
 await assert.rejects(()=>analyzeEdition(edition,'local',{fetcher:async()=>({ok:true,json:async()=>({done:true,done_reason:'length'})})}))
})

test('Корзина одной оплатой, повтор запроса, изоляция, сверка и отдельный возврат',t=>{
 const {db,reader,client,finance,controller}=setup(t)
 const other=client()
 other('register',{name:'Другой читатель',email:'cart-other@example.invalid',password:'cart-test-pass'})
 const items=[2,7]
 for(const id of items)reader('cartadd',{id})
 const snapshot=reader('cartquote',{items})
 assert.equal(reader('cartquote',{items:[7,2,2]}).id,snapshot.id)
 assert.equal(snapshot.state,'pending')
 assert.equal(snapshot.items[0].royalty,undefined)
 assert.throws(()=>other('checkoutview',{id:snapshot.id}),{status:404})
 assert.throws(()=>other('cartpay',{id:snapshot.id,total:snapshot.total,test:true}),{status:404})
 assert.throws(()=>reader('checkoutreconcile'),{status:403})
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:402})
 const request={id:snapshot.id,total:snapshot.total,test:true}
 assert.throws(()=>reader('cartpay',{...request,total:1}),{status:409})
 db.run("UPDATE books SET live=json_set(live,'$.price',400) WHERE id=7")
 assert.throws(()=>reader('cartpay',request),{status:409})
 assert.equal(db.one('SELECT count(*) n FROM orders WHERE checkout=?',snapshot.id).n,0)
 assert.deepEqual(reader('state').cart,items)
 const renewed=reader('cartquote',{items})
 const payment={...request,id:renewed.id,total:renewed.total}
 const paid=reader('cartpay',payment)
 assert.equal(paid.state,'paid')
 assert.deepEqual(reader('cartpay',payment).orders,paid.orders)
 assert.equal(reader('state').notifications.filter(n=>n.kind==='checkout').length,1)
 assert.deepEqual(reader('state').cart,[])
 for(const id of items)assert.ok(reader('read',{id,chapter:1}).full)
 const order=paid.orders.find(o=>o.book===7)
 reader('refund',{id:order.id,reason:'Возврат одной книги'})
 finance('settle',{type:'refund',id:order.id});controller('settle',{type:'refund',id:order.id})
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:402})
 assert.ok(reader('read',{id:2,chapter:1}).full)
 assert.equal(reader('checkoutview',{id:paid.id}).net,paid.total-order.amount)
 const [report]=finance('checkoutreconcile')
 assert.deepEqual([report.gross,report.total,report.refunded,report.actual_count,report.expected_count],[paid.total,paid.total,order.amount,2,2])
})
test('Истёкшее и отменённое оформление не открывают чтение',t=>{
 const {reader,db}=setup(t)
 reader('cartadd',{id:7})
 const items=[7],first=reader('cartquote',{items})
 db.run('UPDATE checkouts SET expires=? WHERE id=?',Date.now(),first.id)
 assert.equal(reader('checkoutview',first).state,'expired')
 assert.throws(()=>reader('cartpay',{...first,test:true}),{status:409})
 const second=reader('cartquote',{items})
 assert.notEqual(second.id,first.id)
 reader('cartcancel',second)
 assert.equal(reader('checkoutlist')[0].state,'cancelled')
 assert.throws(()=>reader('cartpay',{...second,test:true}),{status:409})
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:402})
})

test('Привилегии: подтверждённые продажи, права автора, повтор оплаты и срок',t=>{
 const {db,guest,author,reader}=setup(t)
 const id=7
 const buy={id,kind:'hit',amount:14900,test:true,request:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'}
 assert.throws(()=>guest('privilegebuy',buy),{status:401})
 assert.throws(()=>reader('privilegebuy',buy),{status:403})
 assert.throws(()=>author('privilegebuy',{...buy,id:1}),{status:403})
 assert.throws(()=>author('privilegebuy',buy),{status:409})
 for(let i=0;i<10;i++){
  const user=db.run("INSERT INTO users(name,role) VALUES(?,'reader')",'Читатель '+i).lastInsertRowid
  db.run("INSERT INTO orders(user,book,title,amount,royalty,state) VALUES(?,?,?,34900,0,'paid')",user,id,'Тестовая книга')
 }
 assert.throws(()=>author('privilegebuy',{...buy,amount:1}))
 const hit=author('privilegebuy',buy)
 assert.deepEqual(author('privilegebuy',buy),hit)
 assert.throws(()=>author('privilegebuy',{...buy,request:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'}),{status:409})
 const boost=author('privilegebuy',{...buy,kind:'boost',amount:29900,request:'cccccccc-cccc-4ccc-8ccc-cccccccccccc'})
 const get=()=>guest('state').books.find(b=>b.id===id)
 assert.equal(get().hit,true)
 assert.equal(get().boost,true)
 assert.equal(author('privilegelist').orders.length,2)
 assert.equal(guest('state').books.find(b=>b.id===1).privilegeExample,'hit')
 db.run("UPDATE orders SET state='refunded' WHERE id=(SELECT max(id) FROM orders WHERE book=?)",id)
 assert.equal(get().hit,false)
 assert.equal(get().boost,true)
 db.run("UPDATE book_privileges SET ends=? WHERE id=?",Date.now(),boost.id)
 assert.equal(get().boost,false)
})

test('Демозначки привилегий не появляются в обычном режиме',t=>{
 const db=openDatabase(':memory:')
 t.after(()=>db.db.close())
 const state=makeAPI(db)('state',{},'',()=>{})
 assert.ok(state.books.every(b=>!b.privilegeExample))
})

test('Курсы учитывают номинал ЦБ и отклоняют неполные данные',()=>{
 const row=(code,nominal,value)=>`<Valute ID="X"><CharCode>${code}</CharCode><Nominal>${nominal}</Nominal><Value>${value}</Value></Valute>`
 const usd=row('USD',1,'83,2114'),uzs=row('UZS',10000,'68,6638')
 assert.deepEqual(parseRates(`<ValCurs Date="22.12.2026">${usd}${uzs}</ValCurs>`),{date:'22.12.2026',USD:83.2114,UZS:68.6638/10000})
 assert.throws(()=>parseRates(`<ValCurs Date="22.12.2026">${usd}</ValCurs>`))
})

test('Один суперадмин приглашает сотрудников, второй администратор только согласует назначения',t=>{
 const {admin,other,reader,guest}=setup(t)
 assert.equal(admin('state').me.superadmin,true)
 assert.equal(other('state').me.superadmin,false)
 for(const right of ['role.invite','role.assign']){
  assert.ok(admin('state').me.permissions.includes(right))
  assert.ok(!other('state').me.permissions.includes(right))
 }
 assert.equal(reader('state').me.superadmin,false)
 const request={role:'moderator',minutes:0,reason:'Книжная редакция'}
 forbidden(()=>other('grant',request))
 forbidden(()=>reader('grant',request))
 const invite=admin('grant',request)
 assert.ok(invite.code)
 assert.equal(guest('enroll',{code:invite.code}).role,'moderator')
 forbidden(()=>other('access',{id:3,blocked:true,reason:'Проверка защиты владельца'}))
 const pending=admin('grant',{...request,role:'finance'})
 assert.equal(pending.pending,true)
 const row=admin('state').appointments.find(a=>a.role==='finance')
 const approved=other('confirmgrant',{id:row.id})
 assert.ok(approved.code)
})

test('Короткое превью сохраняет целые слова и обозначает продолжение',()=>{
 assert.equal(excerpt('Паром ушёл в семь. Затем стемнело.',23),'Паром ушёл в семь.')
 assert.equal(excerpt('Паром ушёл к маяку до темноты',17),'Паром ушёл к…')
 assert.equal(excerpt('Законченная фраза.',100),'Законченная фраза.')
 assert.equal(excerpt('Длинноеслово',4),'')
})

test('Корзина применяет код к одной книге, повторяет расчёт и проверяет акцию перед оплатой',t=>{
 const {reader,author}=setup(t)
 const expires=Date.now()+86400000
 author('createpromo',{id:7,percent:20,budget:90000,expires,code:'BOOK20'})
 const automatic=author('createpromo',{id:7,percent:10,budget:90000,expires})
 assert.equal(reader('state').books.find(b=>b.id===7).salePrice,31410)
 reader('cartadd',{id:7})
 reader('cartadd',{id:2})
 assert.throws(()=>reader('cartquote',{items:[2],code:'BOOK20'}),{status:409})
 const p={items:[2,7],code:'book20'}
 const quote=reader('cartquote',p)
 assert.deepEqual(quote.items.map(x=>x.discount),[0,6980])
 assert.equal(reader('cartquote',p).id,quote.id)
 author('stoppromo',{id:automatic.id})
 assert.equal(reader('state').books.find(b=>b.id===7).salePrice,undefined)
 const paid=reader('cartpay',{id:quote.id,total:quote.total,test:true})
 assert.equal(paid.state,'paid')
 assert.equal(paid.orders.length,2)
})

test('Остановленный промокод не позволяет оплатить старый расчёт',t=>{
 const {reader,author}=setup(t)
 const offer=author('createpromo',{id:7,percent:20,budget:90000,expires:Date.now()+86400000,code:'STOP20'})
 reader('cartadd',{id:7})
 const quote=reader('cartquote',{items:[7],code:'STOP20'})
 author('stoppromo',{id:offer.id})
 assert.throws(()=>reader('cartpay',{id:quote.id,total:quote.total,test:true}),{status:409})
 assert.equal(reader('checkoutview',quote).state,'pending')
 assert.deepEqual(reader('state').cart,[7])
})

test('Регистрация проверяет повтор пароля, а почта без пароля даёт обычную ошибку входа',t=>{
 const {guest,reader,db}=setup(t)
 const data={name:'Тест',email:'repeat@example.invalid',password:'demo-pass'}
 assert.throws(()=>guest('register',{...data,confirmation:'other-pass'}),{status:400})
 assert.ok(guest('register',{...data,confirmation:data.password}).id)
 const id=reader('state').me.id
 db.run('UPDATE users SET email=? WHERE id=?','not-active@example.invalid',id)
 assert.throws(()=>guest('login',{...data,email:'not-active@example.invalid'}),{status:403})
})

test('Отдельный сервер сотрудников изолирует сессии витрины и завершает вход',t=>{
 const db=openDatabase(':memory:')
 t.after(()=>db.db.close())
 const admin=makeAPI(db,{adminOnly:true})
 const store=makeAPI(db)
 let session=''
 const call=(action,p={})=>admin(action,p,session,v=>session=v)
 assert.equal(call('state').me,null)
 assert.equal(call('state').users,undefined)
 assert.throws(()=>call('setting',{}),{status:401})
 forbidden(()=>call('register',{}))
 forbidden(()=>call('demo',{id:3}))
 const credentials={email:'admin-panel@example.invalid',password:'panel-test-password'}
 const code=bootstrap(db)[0].split(' — ')[1]
 const secret=call('enroll',{code}).secret
 const now=Math.floor(Date.now()/30000)
 call('activate',{...credentials,name:'Проверка',code,otp:totp(secret,now-1)})
 assert.equal(call('state').me.superadmin,true)
 const previous=session
 call('logout')
 assert.equal(admin('state',{},previous,()=>{}).me,null)
 forbidden(()=>call('login',{...credentials,otp:'invalid'}))
 call('login',{...credentials,otp:totp(secret,Math.floor(Date.now()/30000))})
 assert.ok(call('state').users.length)
 assert.equal(store('state',{},session,()=>{}).me,null)
 const customer={email:'shop-only@example.invalid',password:'shop-only-password'}
 let customerToken
 store('register',{...customer,name:'Читатель'},'',v=>customerToken=v)
 forbidden(()=>call('login',customer))
 assert.equal(admin('state',{},customerToken,()=>{}).me,null)
 call('logout')
 assert.equal(store('state',{},customerToken,()=>{}).me.role,'reader')
})

test('Реклама книги: бесплатная публикация, тестовая оплата и независимые показатели продаж',t=>{
 const {db,author,guest,reader}=setup(t)
 const id=7
 db.run("UPDATE books SET live=json_set(live,'$.price',0) WHERE id=?",id)
 const request={id,amount:14900,kind:'sponsored',test:true,request:crypto.randomUUID()}
 assert.equal(author('privilegelist').books[0].eligible,true)
 assert.throws(()=>reader('privilegebuy',request),{status:403})
 assert.throws(()=>author('privilegebuy',{...request,amount:0}))
 assert.throws(()=>author('privilegebuy',{...request,test:false}))
 const order=author('privilegebuy',request)
 assert.deepEqual(author('privilegebuy',request),order)
 assert.throws(()=>author('privilegebuy',{...request,request:crypto.randomUUID()}),{status:409})
 const show=()=>guest('state').books.find(b=>b.id===id)
 assert.equal(show().hit,false)
 assert.equal(show().paidHit,true)
 assert.equal(author('privilegelist').books[0].sales,0)
 db.run('UPDATE book_privileges SET ends=? WHERE id=?',Date.now(),order.id)
 assert.equal(show().paidHit,false)
})

test('Баннер: оформление сотрудником, отдельные сессии, начало срока и возврат',t=>{
 const {db,author,guest,reader,other,editor}=setup(t)
 const api=makeAPI(db,{adminOnly:true,demo:true})
 let token=''
 const admin=(action,p={})=>api(action,p,token,v=>token=v)
 admin('demo',{id:3})
 const order={id:7,kind:'banner',amount:69900,request:crypto.randomUUID(),test:true}
 const {id}=author('privilegebuy',order)
 assert.deepEqual(author('privilegebuy',order),{id})
 assert.throws(()=>author('privilegebuy',{...order,request:crypto.randomUUID()}),{status:409})
 assert.deepEqual(guest('state').banners,[])
 assert.equal(author('privilegelist').orders[0].started,0)
 for(const call of [reader,other,author])assert.throws(()=>call('bannerqueue'),{status:403})
 assert.equal(admin('bannerqueue')[0].state,'pending')
 const ad={id,decision:'publish',caption:'Тайна старого маяка',photo:'woman'}
 assert.throws(()=>author('bannerdecide',ad),{status:403})
 assert.throws(()=>editor('bannerdecide',{...ad,image:'data:image/jpeg;base64,/9j/AAD/2Q=='}))
 assert.throws(()=>editor('bannerdecide',{...ad,photo:'bad'}))
 db.run('UPDATE books SET hidden=1 WHERE id=7')
 assert.throws(()=>admin('bannerdecide',ad),{status:409})
 db.run('UPDATE books SET hidden=0 WHERE id=7')
 admin('bannerdecide',ad)
 assert.throws(()=>admin('bannerdecide',ad),{status:409})
 assert.equal(guest('state').banners[0].caption,ad.caption)
 const paid=author('privilegelist').orders[0]
 assert.equal(paid.ends-paid.started,7*86400000)
 assert.equal(paid.state,'active')
 const refund={id,decision:'refund',reason:'Ошибка размещения'}
 assert.throws(()=>reader('bannerdecide',refund),{status:403})
 editor('bannerdecide',refund)
 assert.equal(guest('state').banners.length,0)
 assert.equal(author('privilegelist').orders[0].state,'refunded')
 assert.throws(()=>admin('bannerdecide',refund),{status:409})
 const again=author('privilegebuy',{...order,request:crypto.randomUUID()})
 admin('bannerdecide',{...ad,id:again.id})
 db.run('UPDATE book_privileges SET ends=? WHERE id=?',Date.now(),again.id)
 assert.deepEqual(guest('state').banners,[])
})

test('Счётчик читателей не зависит от подписки и считает один аккаунт на автора',t=>{
 const {guest,author,reader}=setup(t)
 const stats=()=>guest('state').books.find(b=>b.id===7)
 assert.equal(stats().readers,0)
 reader('follow',{id:2,books:true,chapters:true})
 reader('bookmark',{id:7})
 author('progress',{id:7,chapter:0,position:0})
 assert.equal(author('state').followers,1)
 assert.equal(author('state').readers,0)
 reader('progress',{id:7,chapter:0,position:0})
 reader('progress',{id:7,chapter:0,position:0})
 assert.equal(author('state').readers,1)
 assert.equal(stats().readers,1)
 for(const id of [2,9])reader('progress',{id,chapter:0,position:0})
 const sameAuthor=guest('state').books.filter(b=>b.owner===6)
 assert.deepEqual(sameAuthor.map(b=>b.readers),[1,1])
 author('progress',{id:2,chapter:0,position:0})
 assert.equal(guest('state').books.find(b=>b.id===9).readers,2)
})

test('Ознакомительная сцена «Леса» завершается предложением в пределах 10%',t=>{
 const {guest,reader}=setup(t)
 const sample=guest('read',{id:1,chapter:0})
 const full=[0,1].map(chapter=>reader('read',{id:1,chapter}).text).join('\n\n')
 assert.equal(sample.full,false)
 assert.ok(Array.from(sample.text).length<=Array.from(full).length/10)
 assert.match(sample.text,/накрывала на двоих\.$/)
 assert.ok(full.startsWith(sample.text))
})

test('Почтовый заказ хранит цену и проходит подтверждение только у своего покупателя',t=>{
 const {reader,author,client,guest}=setup(t)
 const other=client()
 other('register',{name:'Другой читатель',email:'other-postal@example.test',password:'test-password'})
 const data={id:7,total:115000,request:'postal-order-test-01',recipient:'Тестовый Читатель',phone:'+998 90 123 45 67',address:'100000, Ташкент, тестовый адрес'}
 assert.throws(()=>guest('postalcreate',data),{status:401})
 assert.throws(()=>reader('postalcreate',{...data,total:1}),{status:409})
 const {id}=reader('postalcreate',data)
 assert.equal(reader('postalcreate',data).id,id)
 assert.equal(reader('postallist').length,1)
 assert.equal(other('postallist').length,0)
 const active=()=>reader('postallist')[0]
 assert.equal(active().postage,30000)
 assert.equal(active().price,85000)
 assert.equal(author('postallist',{seller:true})[0].state,'requested')
 const step=(client,step,data={})=>client('postalstep',{id,step,revision:active().revision,...data})
 assert.throws(()=>step(other,'accept'),{status:404})
 assert.throws(()=>step(reader,'accept'),{status:403})
 step(author,'accept')
 assert.throws(()=>step(author,'ship'),{status:400})
 step(author,'ship',{tracking:'UZ123456789'})
 step(author,'arrived')
 assert.throws(()=>step(author,'received',{received:true,confirmed:true}),{status:403})
 assert.throws(()=>step(reader,'received',{received:true}),{status:400})
 step(reader,'missing')
 assert.equal(active().state,'disputed')
 step(author,'arrived')
 const revision=active().revision
 step(reader,'received',{received:true,confirmed:true})
 assert.equal(active().state,'closed')
 assert.throws(()=>step(reader,'received',{revision,received:true,confirmed:true}),{status:409})
 assert.equal(reader('state').orders.some(o=>o.book===7),false)
 assert.throws(()=>reader('read',{id:7,chapter:1}),{status:402})
})

test('Локальные кабинеты проверяют назначение, роль и пространство сессии',t=>{
 const db=openDatabase(':memory:')
 t.after(()=>db.db.close())
 const station=portal=>makeAPI(db,{demo:true,portal,adminOnly:['staff','super'].includes(portal)})
 const shop=station('shop'),reader=station('reader'),author=station('author'),staff=station('staff'),superuser=station('super')
 let key=''
 const cookie=value=>{key=value}
 shop('demo',{id:1},'',cookie)
 const shopKey=key
 assert.equal(reader('state',{},shopKey,cookie).me,null)
 assert.throws(()=>shop('demo',{id:3},'',cookie),{status:403})
 assert.throws(()=>staff('demo',{id:3},'',cookie),{status:403})
 const adminId=db.one("SELECT id FROM users WHERE name='Михаил Грин'").id
 assert.throws(()=>superuser('demo',{id:adminId},'',cookie),{status:403})
 assert.equal(staff('demo',{id:adminId},'',cookie).superadmin,false)
 assert.equal(superuser('demo',{id:3},'',cookie).superadmin,true)
 const account={name:'Новый автор',email:'portal-author@example.test',password:'test-password',confirmation:'test-password',bio:'Пишу о людях, городах и книгах. '.repeat(6)}
 assert.equal(author('register',account,'',cookie).role,'author')
 assert.throws(()=>reader('login',account,'',cookie),{status:403})
 author('logout',{},key,cookie)
 assert.equal(shop('state',{},shopKey,cookie).me.id,1)
})

test('Доступность печатной книги меняется после публикации, действующий заказ сохраняется',t=>{
 const {reader,author,moderator,guest}=setup(t)
 const order=reader('postalcreate',{id:7,total:115000,request:'previous-order-physical',recipient:'Тестовый Читатель',phone:'+998901234567',address:'Ташкент, тестовая улица 7'})
 for(const data of [{physical:false},{physical:true,physicalPrice:99000}]){
  const draft=author('draft',{id:7})
  const before=guest('state').books.find(b=>b.id===7).physical
  const revision=author('save',{...draft,id:7,data:{...draft.data,...data},submit:true,rights:true})
  assert.deepEqual(guest('state').books.find(b=>b.id===7).physical,before)
  moderator('claimreview',revision)
  moderator('review',{...revision,approve:true})
  assert.deepEqual(guest('state').books.find(b=>b.id===7).physical,data.physical?{price:99000}:null)
 }
 assert.equal(reader('postallist').find(item=>item.id===order.id).price,85000)
})

test('Первичное приглашение открывает кабинет суперадмина, второе открывает служебный',t=>{
 const db=openDatabase(':memory:')
 t.after(()=>db.db.close())
 const [first,second]=bootstrap(db).map(row=>row.split(' — ')[1])
 const superPortal=makeAPI(db,{adminOnly:true,portal:'super'})
 const staffPortal=makeAPI(db,{adminOnly:true,portal:'staff'})
 const cookie=()=>{}
 const enroll=(service,code)=>service('enroll',{code},'',cookie)
 assert.throws(()=>enroll(staffPortal,first),{status:403})
 assert.throws(()=>enroll(superPortal,second),{status:403})
 for(const [service,code,superadmin] of [[superPortal,first,true],[staffPortal,second,false]]){
  const {secret}=enroll(service,code)
  const name=superadmin?'Владелец':'Администратор'
  const result=service('activate',{code,name,email:superadmin?'owner@example.test':'staff@example.test',password:'one-test-password',otp:totp(secret,Math.floor(Date.now()/30000))},'',cookie)
  assert.equal(result.superadmin,superadmin)
  const credentials={email:superadmin?'owner@example.test':'staff@example.test',password:'one-test-password'}
  if(superadmin)assert.throws(()=>service('login',credentials,'',cookie))
  else assert.equal(service('login',credentials,'',cookie).id,result.id)
 }
})

test('Язык интерфейса сохраняется и не меняет пользовательские данные',async t=>{
 const saved=new Map([['glava.language','ru']])
 const store=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const doc=Object.getOwnPropertyDescriptor(globalThis,'document')
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:key=>saved.get(key)||null,setItem:(key,value)=>saved.set(key,value)
 }})
 Object.defineProperty(globalThis,'document',{configurable:true,value:{documentElement:{lang:''}}})
 t.after(()=>{
  for(const [key,descriptor] of [['localStorage',store],['document',doc]]){
   if(descriptor)Object.defineProperty(globalThis,key,descriptor)
   else delete globalThis[key]
  }
 })
 const {t:translate,setLanguage,htmlText,locale,systemMessage}=await import('./public/locale.js')
 assert.equal(translate('Почтовый заказ'),'Почтовый заказ')
 assert.equal(setLanguage('uz'),true)
 assert.equal(locale(),'uz-Latn-UZ')
 assert.equal(saved.get('glava.language'),'uz')
 assert.equal(document.documentElement.lang,'uz')
 assert.equal(translate('Почтовый заказ'),'Pochta buyurtmasi')
 assert.equal(systemMessage('Почтовый заказ №5 · Автор принял заказ'),'Pochta buyurtmasi №5 · Muallif buyurtmani qabul qildi')
 assert.equal(systemMessage('Свет на краю мира'),'Свет на краю мира')
 assert.equal(htmlText('<b>'), '&lt;b&gt;')
 assert.equal(setLanguage('ru'),true)
 assert.equal(locale(),'ru-RU')
 assert.equal(translate('Почтовый заказ'),'Почтовый заказ')
})

test('Суперадмин выдаёт права, а персональные и служебные кабинеты изолированы',t=>{
 const db=openDatabase(':memory:')
 t.after(()=>db.db.close())
 const superService=makeAPI(db,{demo:true,adminOnly:true,portal:'super'})
 const staffService=makeAPI(db,{demo:true,adminOnly:true,portal:'staff'})
 const readerService=makeAPI(db,{demo:true,portal:'reader'})
 const authorService=makeAPI(db,{demo:true,portal:'author'})
 const adminId=db.one("SELECT id FROM users WHERE name='Михаил Грин'").id
 const logged=(service,id)=>{
  let token=''
  service('demo',{id},'',value=>token=value)
  return (action,data={})=>service(action,data,token,()=>{})
 }
 const owner=logged(superService,3),admin=logged(staffService,adminId)
 const reader=logged(readerService,1),author=logged(authorService,2)
 assert.ok(admin('stafforders').digital.length)
 assert.throws(()=>admin('endsessions',{id:3,reason:'Проверка доступа'}),{status:403})
 assert.equal(owner('staffsession').id,3)
 owner('grantpermissions',{id:adminId,permissions:['display.schedule']})
 const scheduling=logged(staffService,adminId)
 assert.ok(Array.isArray(scheduling('state').schedule))
 assert.equal(scheduling('state').editions,undefined)
 assert.throws(()=>scheduling('genre',{label:'Новый жанр'}),{status:403})
 owner('grantpermissions',{id:adminId,permissions:['directory.read','orders.inspect','manuscript.read','manuscript.edit']})
 assert.throws(()=>reader('staffbook',{id:7}),{status:403})
 assert.throws(()=>author('postalcreate',{id:2}),{status:403})
 assert.throws(()=>logged(staffService,adminId)('grantpermissions',{id:4,permissions:[]}),{status:403})
 assert.throws(()=>owner('grantpermissions',{id:adminId,permissions:['role.assign']}),{status:400})
 const rights=owner('grantpermissions',{id:adminId}).permissions
 owner('grantpermissions',{id:adminId,permissions:rights.filter(key=>key!=='orders.inspect')})
 assert.throws(()=>scheduling('stafforders'),{status:401})
 const current=logged(staffService,adminId)
 assert.throws(()=>current('stafforders'),{status:403})
 const draft=current('staffbook',{id:7})
 current('staffbooksave',{id:7,version:draft.version,title:draft.title,description:draft.description,reason:'Проверка редакции',chapters:draft.chapters.map((c,i)=>({...c,text:i?c.text:c.text+' Новая редакция.'}))})
 assert.match(author('draft',{id:7}).data.chapters[0].text,/Новая редакция/)
 assert.doesNotMatch(reader('read',{id:7,chapter:0}).text,/Новая редакция/)
 assert.throws(()=>current('staffbooksave',{id:7,version:draft.version}),{status:409})
 assert.throws(()=>author('profile',{name:'Автор',bio:'Коротко'}),{status:400})
 assert.throws(()=>owner('createperson',{name:'Автор',role:'author',email:'new-author@example.test',password:'long-test-password',bio:'Коротко'}),{status:400})
 assert.ok(owner('createperson',{name:'Читатель',role:'reader',email:'new-reader@example.test',password:'long-test-password'}).id)
})

test('Редактор отклоняет пустые карточки и неверные тома, сохраняет печать и защищает удаление',t=>{
 const {author,reader}=setup(t)
 const data={price:0,chapters:[{title:'Глава 1',text:''}]}
 assert.throws(()=>author('save',{data}),{status:400})
 Object.assign(data,{title:'Тест',series:'Серия',physical:'on',physicalPrice:'10000'})
 for(const volume of [-2,0,1.5,10000,'abc'])assert.throws(()=>author('save',{data:{...data,volume}}),{status:400})
 const draft=author('save',{data:{...data,volume:1}})
 assert.equal(author('draft',draft).data.physical.price,10000)
 assert.throws(()=>reader('deletedraft',draft),{status:403})
 assert.throws(()=>author('deletedraft',{id:7,version:1}),{status:409})
 assert.throws(()=>author('deletedraft',{...draft,version:0}),{status:409})
 author('deletedraft',draft)
 assert.ok(!author('state').mine.some(b=>b.id===draft.id))
})

test('Переход на сумы сохраняет историю, завершает старые расчёты корзины и оплачивает новые заказы',t=>{
 const {db,reader}=setup(t)
 reader('cartadd',{id:7})
 const old=reader('cartquote',{items:[7]})
 const postage=db.one("SELECT json_extract(live,'$.physical.price') price FROM books WHERE id=7").price
 migrateSettlement(db)
 migrateSettlement(db)
 const rate=sumPerLegacyRuble
 assert.equal(db.one("SELECT amount FROM orders WHERE book=1").amount,34900*rate)
 assert.equal(db.one("SELECT amount FROM ledger WHERE kind='sale' AND ref=1").amount,24430*rate)
 assert.equal(db.one("SELECT json_extract(live,'$.physical.price') price FROM books WHERE id=7").price,postage)
 const service=makeAPI(db,{demo:true})
 let token=''
 const buy=(action,data={})=>service(action,data,token,value=>token=value)
 buy('demo',{id:1})
 assert.equal(buy('state').currency,'UZS')
 assert.equal(buy('checkoutview',{id:old.id}).state,'expired')
 assert.throws(()=>buy('cartpay',{id:old.id,total:old.total,test:true}),{status:409})
 const cart=buy('cartquote',{items:[7]})
 assert.equal(cart.total,old.total*rate)
 const paid=buy('cartpay',{id:cart.id,total:cart.total,test:true})
 assert.equal(paid.orders[0].amount,cart.total)
 assert.equal(buy('read',{id:7,chapter:1}).full,true)
 buy('refund',{id:paid.orders[0].id,reason:'Проверка расчёта в сумах'})
 const staff=(id)=>{
  let session=''
  service('demo',{id},'',value=>session=value)
  return (action,data)=>service(action,data,session,()=>{})
 }
 const refund={type:'refund',id:paid.orders[0].id}
 staff(4)('settle',refund)
 staff(16)('settle',refund)
 const order=db.one('SELECT amount,state,royalty FROM orders WHERE id=?',refund.id)
 assert.equal(order.amount,cart.total)
 assert.equal(order.state,'refunded')
 assert.equal(db.one("SELECT amount FROM ledger WHERE kind='refund' AND ref=?",refund.id).amount,-order.royalty)
 assert.equal(buy('checkoutview',{id:cart.id}).net,0)
})

test('Карточка на трёх языках, фрагменты и доступ к переводу после покупки',t=>{
 const {reader,guest,author,moderator}=setup(t)
 const {data,version}=author('draft',{id:7})
 data.localized={uz:{title:'Chiroq',description:'Dengiz'},en:{title:'Light',description:'The sea'}}
 data.language='ru'
 const save=()=>author('save',{id:7,data,version,submit:true,rights:true})
 data.localized.uz.title=' '
 assert.throws(save,/трёх языках/)
 data.localized.uz.title='Chiroq'
 data.chapters[0].translations={en:{title:'One',text:'At sea. '.repeat(40)+'SECRET'}}
 assert.throws(save,/перевод каждой/)
 data.chapters[1].translations={en:{title:'Two',text:'SECRET'}}
 const v=save()
 moderator('claimreview',v)
 moderator('review',{...v,approve:true})
 const b=guest('state').books.find(b=>b.id===7)
 assert.deepEqual(b.languages,['ru','en'])
 assert.equal(b.localized.uz.title,'Chiroq')
 assert.ok(!JSON.stringify(b).includes('SECRET'))
 const read=(language,chapter=0)=>reader('read',{id:7,chapter,language})
 assert.throws(()=>read('uz'),/Недоступный/)
 assert.throws(()=>read('es'),/Недоступный/)
 assert.throws(()=>read('en',1),{status:402})
 assert.match(read('en').text,/^At sea/)
 assert.ok(!read('en').text.includes('SECRET'))
 reader('purchase',purchase)
 assert.equal(read('en',1).text,'SECRET')
 assert.equal(read('ru',1).translations,undefined)
 assert.equal(read('en',1).key,read('ru',1).key)
})
test('Язык оригинала и незаконченный перевод сохраняются в черновике',t=>{
 const {author}=setup(t)
 const {data,version}=author('draft',{id:7})
 data.language='uz'
 data.chapters[1].translations={ru:{title:'Текст',text:''}}
 author('save',{id:7,version,data})
 const draft=author('draft',{id:7}).data
 assert.equal(draft.language,'uz')
 assert.equal(draft.chapters[1].translations.ru.title,'Текст')
})
