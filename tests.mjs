import test from 'node:test'
import assert from 'node:assert/strict'
import { openDatabase } from './database.mjs'
import { makeAPI } from './api.mjs'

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
   assert.deepEqual(state.me.permissions,permissions(d.role))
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
 assert.equal(call('activate',{...data,otp}).role,'admin')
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
 editor('display',p)
 assert.equal(guest('state').displays[0].books[0],7)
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
 for(const score of [0,6,2.5,'4'])assert.throws(()=>reader('rate',{...input,score}))
 const get=()=>reader('state').books.find(b=>b.id===7)
 const before=get().votes
 const {id}=reader('rate',input)
 assert.equal(get().votes,before+1)
 assert.throws(()=>reader('rate',input))
 assert.equal(reader('discussion',{id:7}).mine.verified,0)
 reader('purchase',purchase)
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
 assert.equal(reader('discussion',{id:7}).mine.verified,0)
 forbidden(()=>reader('flagpost',{id:reply.id,revision:1,reason:'Жалоба'}))
})
test('Модерация отзыва и апелляция автором сообщения другому модератору',t=>{
 const {reader,author,moderator,client}=setup(t),second=client(21)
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
