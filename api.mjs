import {sumPerLegacyRuble} from './settlement.mjs'
import {accountRights,authorBio,workspaceAction} from './workspaces.mjs'
import {privilegeAction,privilegeState} from './privileges.mjs'
import {checkoutAction,createSale,saleTerms} from './checkout.mjs'
import {cartAction,scanPages,previewCount,previewText,excerpt} from './editions.mjs'
import {fundAction} from './pass-fund.mjs'
import {passAction,passExpiry} from './passes.mjs'
import {postal,physicalEdition,postage} from './postal.mjs'
import {printing} from './print.mjs'
import {demand,demandState} from './demand.mjs'
import {analytics,channelName} from './analytics.mjs'
import {checkDeadlines,publishSerial,reserve,serialAction,serialDraft,serialState,validateSerial} from './serials.mjs'
import {promotionAction,promotionState} from './promotions.mjs'
import {chapterKeys} from './community-schema.mjs'
import {community,decorate,publishUpdates} from './community.mjs'
import {authentication,portalAllows,active,ownerId,publicUser,check,valid,str,effective,manageAccess} from './security.mjs'
import {isStaff,permissions} from './public/policy.js'
import {extendState,operations,enabled} from './operations.mjs'
import {seedDemo} from './migration.mjs'
const json=JSON.parse
function extract(text=''){return excerpt(text.split('\n',1)[0].trim(),175)}
const publicBook=data=>({...mask(data),extract:data.edition==='scan'?'':extract(data.price?previewText(data):data.chapters[0]?.text),previewPages:data.edition==='scan'?previewCount(data):1})
const mask=({chapters,...data})=>({...data,language:data.language||"ru",languages:[data.language||"ru",...Object.keys(chapters[0]?.translations||{})],chapterTitles:Object.fromEntries(Object.keys(chapters[0]?.translations||{}).map(lang=>[lang,chapters.map(c=>c.translations?.[lang]?.title)])),chapters:chapters.map(c=>c.title),keys:chapters.map(c=>c.key)})
export function makeAPI(db,{demo=false,adminOnly=false,portal=null,isolatedDemo=false}={}){
 const {run,one,all,tx}=db
 const settlementScale=one('PRAGMA user_version').user_version>=19?sumPerLegacyRuble:1
 if(demo){
  const temporary=isolatedDemo&&one("SELECT name FROM sqlite_master WHERE type='table' AND name='glava_temporary_demo'")&&one('SELECT marker FROM glava_temporary_demo')?.marker===1
  check(one("PRAGMA database_list").file===''||temporary,'Демо требует отдельной тестовой базы')
  seedDemo(db)
  run('INSERT OR IGNORE INTO platform_owner VALUES(1,3)')
 }
 const book=id=>one('SELECT b.*,u.name author,u.blocked,u.verified,u.license_until FROM books b JOIN users u ON b.owner=u.id WHERE b.id=?',id)
 const visible=b=>!!b.live&&!b.hidden&&!b.restricted&&!b.blocked&&b.hold<=Date.now()&&(!(json(b.live).price||json(b.live).physical)||b.verified&&(!b.license_until||b.license_until>Date.now()))
 const owns=(user,id)=>!!one("SELECT id FROM orders WHERE user=? AND book=? AND state!='refunded'",user,id)
 const passUntil=(user,id)=>user?passExpiry(db,user,id):null
 const balance=id=>one('SELECT coalesce(sum(amount),0) amount FROM ledger WHERE owner=?',id).amount
 const available=id=>balance(id)-reserve(db,id)-one("SELECT coalesce(sum(amount),0) amount FROM payouts WHERE owner=? AND state IN ('request','prepared')",id).amount
 const sessionPrefix=portal?portal+':':adminOnly?'admin:':''
 function api(action,p,token,cookie){
  if(adminOnly){
   check(action!=='register','Регистрация сотрудников доступна по приглашению')
  }
  token=sessionPrefix?sessionPrefix+token:token.includes(':')?'':token
  checkDeadlines(db)
  const found=one('SELECT u.* FROM users u JOIN sessions s ON s.user=u.id WHERE token=? AND expires>? AND blocked=0',token,Date.now())
  const u=active(found)&&(demo||found.pass)&&portalAllows({one,portal,adminOnly},found)?found:null
  const uid=u?.id||0,role=u?.role||'guest',author=role==='author'
  const superadmin=role==='admin'&&ownerId(db)===uid
  const rights=accountRights(db,uid,effective(u),superadmin).filter(right=>
   portal!=='author'||!['order.buy','rating.own','author.follow'].includes(right))
  const can=right=>rights.includes(right)
  const requireRight=right=>check(can(right))
  const audit=(event,category='general')=>run('INSERT INTO audit(actor,actor_role,event,category) VALUES(?,?,?,?)',uid||null,role,event,category)
  const id=Number(p.id)||0
  const ctx={...db,settlementScale,u,uid,role,action,id,p,token,cookie,demo,adminOnly,portal,sessionPrefix,superadmin,authorBio,book,visible,owns,passUntil,can,requireRight,audit}
  const auth=authentication(ctx)
  if(auth){
   if(action==='register')run('INSERT INTO acquisition VALUES(?,?)',auth.id,channelName(p.channel)||'direct')
   return auth
  }
  if(adminOnly&&action==='staffsession')return {id:isStaff(role)?uid:null}
  if(adminOnly&&!isStaff(role)){
   if(action==='state')return {me:null,genres:[],adminDemo:demo,adminDemoId:demo&&portal==='staff'?one("SELECT id FROM users WHERE name='Михаил Грин' AND role='admin'")?.id:null}
   check(false,'Войдите в служебный аккаунт',401)
  }
  if(portal==='shop'&&action==='become')check(false,'Регистрация автора доступна в кабинете автора')
  if(portal==='reader'&&action==='become')check(false,'Используйте кабинет автора')
  if(action==='guestreport'){
   requireRight('rights.report')
   const b=book(id)
   valid(!u&&b&&visible(b)&&str(p.reason)&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(str(p.email,180)),'Укажите контакт и описание нарушения')
   const n=run("INSERT INTO cases(kind,book,author,details,created,due,version) VALUES('rights',?,?,?,?,?,?)",id,b.owner,str(p.reason,800)+' · '+str(p.email,180),Date.now(),Date.now()+172800000,b.live).lastInsertRowid
   audit('Претензия гостя №'+n,'case')
   return {report:n}
  }
  if(action==='export'){
   check(u&&['auditor','finance'].includes(role)&&one("SELECT id FROM appointments WHERE target=? AND role=? AND state='active' AND allow_export=1 AND approver IS NOT NULL",uid,role))
   const state=extendState(ctx,{books:[]})
   audit('Выгружена обезличенная сверка','money')
   return {orders:state.reconciliation,payouts:state.reconciledPayouts}
  }
  if(action==='state'){
   const orders=uid?all('SELECT * FROM orders WHERE user=? ORDER BY id DESC',uid):[]
   const books=all('SELECT b.*,u.name author,u.bio,u.blocked,u.verified,u.license_until FROM books b JOIN users u ON b.owner=u.id WHERE b.live IS NOT NULL ORDER BY rank DESC,b.id DESC')
   .filter(b=>visible(b)||owns(uid,b.id)).map(b=>({...publicBook(json(b.live)),id:b.id,author:b.author,bio:b.bio,owner:b.owner,hidden:!visible(b),rank:b.rank,owned:owns(uid,b.id),passUntil:visible(b)?passUntil(uid,b.id):null,schedule:one('SELECT state,next_due,finish_due,revision FROM serials WHERE book=?',b.id)||null}))
   const salesOpen=enabled(ctx,'sales')&&!isStaff(role)
   for(const b of books)b.availableToBuy=!!(salesOpen&&b.price&&!b.hidden&&!b.owned&&b.owner!==uid&&!['late','stopped'].includes(b.schedule?.state))
   const result={portal,bookLanguages:true,currency:settlementScale===1?'RUB':'UZS',postage,cart:uid?all('SELECT book FROM cart WHERE user=?',uid).map(r=>r.book):[],me:u?publicUser(u,superadmin):null,books,orders,
    shelf:uid?all('SELECT * FROM shelf WHERE user=? ORDER BY updated DESC',uid):[],
    tickets:uid?all('SELECT id,message,answer,status,history,created FROM tickets WHERE user=? ORDER BY id DESC',uid):[]}
   if(result.me)result.me.permissions=rights
   if(!adminOnly)result.dashboard={
    reviews:one("SELECT count(*) n FROM discussions WHERE score IS NOT NULL AND state='visible'").n,
    sales:one("SELECT count(*) n FROM orders WHERE state='paid'").n+one("SELECT count(*) n FROM postal_orders WHERE state='closed'").n
   }
   if(author){
    result.brand=one('SELECT logo,banner FROM author_brand WHERE user=?',uid)||{}

    result.canDeleteDraft=true
    result.mine=all('SELECT * FROM books WHERE owner=? ORDER BY id DESC',uid).map(b=>({...mask(json(b.draft)),id:b.id,version:b.version,state:b.state,note:b.note,hidden:b.hidden,live:!!b.live}))
    result.sales=all('SELECT o.id,o.amount,o.royalty,o.list_amount,o.discount,o.funding,o.title,o.created,o.state FROM orders o JOIN books b ON o.book=b.id WHERE b.owner=? ORDER BY o.id DESC',uid)
    result.balance=balance(uid);result.available=Math.max(0,available(uid));result.reserve=reserve(db,uid)
    result.payouts=all('SELECT * FROM payouts WHERE owner=? ORDER BY id DESC',uid)
   }
   return privilegeState(ctx,demandState(ctx,serialState(ctx,promotionState(ctx,decorate(ctx,extendState(ctx,result))))))
  }
  if(action==='bannerimage'){
   const ad=one(`SELECT p.book,a.image FROM banner_art a JOIN book_privileges p ON a.placement=p.id
    WHERE p.id=? AND a.state='active' AND p.started<=? AND p.ends>?`,id,Date.now(),Date.now())
   check(ad?.image&&visible(book(ad.book)),'Баннер недоступен',404)
   return ad.image
  }
  if(action==='discussion')return community(ctx)
  if(action==='read'){
   const b=book(id),i=Number(p.chapter)
   check(b?.live&&(visible(b)||owns(uid,id)),'Книга недоступна',404)
   const data=json(b.live),full=!data.price||owns(uid,id)||uid===b.owner||passUntil(uid,id)>Date.now()
   valid(Number.isInteger(i)&&data.chapters[i],'Глава не найдена')
   if(p.accessOnly===true)return {full,reader:uid}
   const primary=data.language||'ru',lang=p.language??primary
   valid(['ru','uz','en'].includes(lang),'Недоступный язык книги')
   if(lang!==primary){
    valid(data.chapters.every(c=>c.translations?.[lang]),'Недоступный язык книги')
    data.chapters=data.chapters.map(c=>({key:c.key,...c.translations[lang]}))
   }
   const {translations,...chapter}=data.chapters[i]
   if(full)return {...chapter,full}
   if(data.edition==='scan'){
    check(i<previewCount(data),'Сначала купите книгу',402)
    return {key:chapter.key,title:chapter.title,scan:chapter.scan,full:false}
   }
   check(i===0,'Сначала купите книгу',402)
   return {key:chapter.key,title:'Ознакомительный фрагмент',text:previewText(data),full:false}
  }
  check(u,'Войдите в аккаунт',401)
  ctx.salesOpen=()=>enabled(ctx,'sales')
  const handled=workspaceAction(ctx)??postal(ctx)??privilegeAction(ctx)??checkoutAction(ctx)??cartAction(ctx)??fundAction(ctx)??passAction(ctx)??printing(ctx)??demand(ctx)??analytics(ctx)??serialAction(ctx)??promotionAction(ctx)??community(ctx)??manageAccess(ctx)??operations(ctx)
  if(handled!==undefined)return handled
  if(['profile','ticket','refund','bookmark','pin','progress','become'].includes(action))requireRight('personal.use')
  if(action==='profile'){
   valid(str(p.name),'Укажите имя')
   run('UPDATE users SET name=?,bio=? WHERE id=?',str(p.name),author&&portal==='author'?authorBio(p.bio):str(p.bio,800),uid)
   return {}
  }
  if(action==='become'){
   check(role==='reader'&&uid>4,'Создайте личный аккаунт автора или откройте демо автора')
   run("UPDATE users SET role='author' WHERE id=?",uid);audit('Создан профиль автора');return {}
  }
  if(action==='ticket'){
   valid(str(p.message),'Опишите вопрос')
   run('INSERT INTO tickets(user,message) VALUES(?,?)',uid,str(p.message,1500));return {}
  }
  if(action==='refund'){
   valid(str(p.reason),'Укажите причину')
   check(run("UPDATE orders SET state='refund',reason=? WHERE id=? AND user=? AND state='paid'",str(p.reason,600),id,uid).changes)
   audit('Заявка на возврат №'+id);return {}
  }
  if(action==='withdraw'){
   requireRight('income.request')
   const amount=available(uid);valid(amount>0,'Нет доступных начислений')
   run("INSERT INTO payouts(owner,amount,state) VALUES(?,?,'request')",uid,amount);audit('Заявка на выплату автора №'+uid);return {}
  }
  if(action==='settle'){
   requireRight('payment.read')
   valid(['refund','payout'].includes(p.type),'Тип операции')
   const payout=p.type==='payout',table=payout?'payouts':'orders'
   const entry=one('SELECT * FROM '+table+' WHERE id=?',id)
   const initial=payout?'request':'refund'
   check(entry&&[initial,'prepared'].includes(entry.state),'Операция уже обработана')
   const owner=payout?entry.owner:book(entry.book).owner
   check(uid!==owner&&uid!==entry.user)
   const label=(payout?'Выплата №':'Возврат №')+id
   if(p.reject){
    requireRight('payment.approve')
    if(!payout&&entry.serial_terms)check(one('SELECT state FROM serials WHERE book=?',entry.book)?.state!=='stopped',
     'Возврат за остановленную книгу обязателен')
    check(entry.state==='prepared'&&entry.prepared!==uid&&str(p.reason),'Нужно основание и независимое решение')
    run('UPDATE '+table+' SET state=?,prepared=NULL WHERE id=?',payout?'rejected':'paid',id);audit(label+' · отказ: '+str(p.reason,400),'money')
    run('INSERT INTO notifications(user,body) VALUES(?,?)',payout?owner:entry.user,label+' · отказ: '+str(p.reason,400));return {}
   }
   if(entry.state===initial){
    requireRight('payment.prepare')
    run("UPDATE "+table+" SET state='prepared',prepared=?,snapshot=? WHERE id=?",uid,entry.amount,id);audit(label+' — подготовлено');return {}
   }
   requireRight('payment.approve')
   check(entry.prepared!==uid)
   if(entry.snapshot!==entry.amount){
    run('UPDATE '+table+' SET state=?,prepared=NULL,snapshot=NULL WHERE id=?',initial,id)
    audit(label+' · сумма изменилась, подготовить заново','money');return {changed:true}
   }
   if(payout)valid(active(one('SELECT * FROM users WHERE id=?',owner))&&effective(one('SELECT * FROM users WHERE id=?',owner))==='seller'&&balance(owner)-reserve(db,owner)>=entry.amount,'Изменился баланс. Отклоните заявку и сформируйте новую.')
   run('INSERT INTO ledger(owner,amount,kind,ref) VALUES(?,?,?,?)',owner,payout?-entry.amount:-entry.royalty,payout?'payout':'refund',id)
   run('UPDATE '+table+' SET state=? WHERE id=?',payout?'done':'refunded',id)
   if(!payout)run('UPDATE shelf SET chapter=-1,position=0,pin=-1 WHERE user=? AND book=?',entry.user,entry.book)
   audit(label+' — тестовая операция завершена');return {}
  }
  const b=book(id)
  if(action==='deletedraft'){
   requireRight('book.write')
   check(b&&b.owner===uid)
   check(b.state==='draft'&&!b.live&&b.version===p.version,'Книга изменилась в другой вкладке. Откройте её заново.',409)
   check(!one('SELECT id FROM versions WHERE book=?',id),'Нельзя удалить опубликованную книгу',409)
   run('DELETE FROM ai_reviews WHERE book=?',id)
   run('DELETE FROM books WHERE id=?',id)
   audit('Удалён черновик №'+id,'book')
   return {}
  }
  if(action==='save'){
   requireRight('book.write')
   check(author&&(!id||b?.owner===uid))
   check(!b||b.state!=='pending','Версия уже на проверке')
   check(!b||b.version===p.version,'Книга изменилась в другой вкладке. Откройте её заново.',409)
   const source=p.data,price=Number(source.price)
   valid(Number.isInteger(price)&&price>=0&&price<=100000*settlementScale,settlementScale===1?'Допустимая цена от 0 до 100 000 ₽':'Допустимая цена от 0 до 14 600 000 сум')
   valid(Array.isArray(source.chapters)&&source.chapters.length<=100,'Допустимо до 100 глав')
   const volume=String(source.volume??'').trim()
   valid(!volume||(/^\d+$/.test(volume)&&Number(volume)>=1&&Number(volume)<=9999&&str(source.series,100)),'Укажите серию и номер тома от 1 до 9999')
   const previous=json(b?.draft||'{}')
   const chapters=scanPages(source,chapterKeys(source.chapters.map(c=>({key:c.key,title:str(c.title,160),text:str(c.text,300000)})),previous.chapters))
   valid(!source.chapters.some(c=>c.text.length>300000),'Глава превышает 300 000 символов')
   const language=source.language??previous.language??'ru'
   valid(['ru','uz','en'].includes(language),'Недоступный язык книги')
   const languages=new Set()
   for(const [i,c] of source.chapters.entries()){
    for(const [lang,v] of Object.entries(c.translations||{})){
     valid(['ru','uz','en'].includes(lang)&&lang!==language,'Недоступный язык книги')
     valid(typeof v?.title==='string'&&v.title.length<=160&&typeof v.text==='string'&&v.text.length<=300000,'Проверьте заголовок и текст перевода')
     const title=str(v.title,160),text=str(v.text,300000)
     if(!title&&!text)continue
     valid(source.edition!=='scan','Для скана доступен один язык')
     languages.add(lang)
     ;(chapters[i].translations??={})[lang]={title,text}
    }
   }
   if(p.submit)for(const lang of languages)valid(chapters.every(c=>c.translations?.[lang]?.title&&c.translations[lang].text),'Заполните перевод каждой главы')
   const cover=source.cover
   valid(!cover||cover===previous.cover||(/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(cover)&&cover.length<950000),'Нужна обложка JPEG до 690 КБ после сжатия')
   const localized={}
   for(const code of ['ru','uz','en'])if(code!==language){
    const entry=(source.localized??previous.localized)?.[code]
    if(entry){
     valid(typeof entry.title==='string'&&entry.title.length<=150&&typeof entry.description==='string'&&entry.description.length<=3000,'Заполните карточку на трёх языках')
     localized[code]={title:str(entry.title,150),description:str(entry.description,3000)}
    }
    if(p.submit&&(portal==='author'||source.localized||Object.keys(previous.localized||{}).length))
     valid(localized[code]?.title&&localized[code].description,'Заполните карточку на трёх языках')
   }
   const data={...(Object.keys(localized).length?{localized}:{}),language,title:str(source.title,150),description:str(source.description,3000),genre:str(source.genre,60),age:str(source.age,4),series:str(source.series,100),volume:Number(source.volume)||null,price,physical:physicalEdition(source),chapters,edition:source.edition==='scan'?'scan':'text',...serialDraft(source),cover:cover||''}
   valid(id||Object.values(localized).some(v=>v.title||v.description)||data.title||data.description||cover||chapters.some(c=>c.text||c.scan),'Добавьте название, аннотацию или текст книги')
   if(p.submit){
    valid(data.title&&data.genre&&data.description&&data.age&&chapters.length&&chapters.every(c=>c.title&&(data.edition==='scan'?c.scan:c.text)),'Заполните карточку, названия и текст глав')
    valid(data.edition!=='scan'||(!price||chapters.length>=10)&&data.format!=='writing','Для платного скана нужно минимум 10 страниц. Скан публикуется целиком.')
    valid(data.edition==='scan'||!price||chapters.length>=2,'Для продажи нужны минимум две главы')
    if(portal==='author'&&!demo)authorBio(u.bio)
    valid(enabled(ctx,'submissions'),'Приём рукописей приостановлен')
    valid(!(price||data.physical)||can('book.sell'),'Дождитесь допуска к продажам. Черновик можно сохранить.')
    valid(p.rights,'Подтвердите права на публикацию')
    validateSerial(ctx,b,data)
   }
   const serialized=JSON.stringify(data),state=p.submit?'pending':'draft'
   let key=id
   if(!id)key=run('INSERT INTO books(owner,draft,state) VALUES(?,?,?)',uid,serialized,state).lastInsertRowid
   else run("UPDATE books SET draft=?,state=?,version=version+1,note='' WHERE id=?",serialized,state,key)
   if(p.submit){
    run('UPDATE books SET submitted=?,reviewer=NULL WHERE id=?',Date.now(),key)
    audit('Отправлена на проверку книга №'+key,'review')
   }
   return {id:key,version:book(key).version,keys:chapters.map(c=>c.key)}
  }
  check(b,'Книга не найдена',404)
  if(action==='draft'){
   check(b.owner===uid&&author||can('review.read')&&b.state==='pending'&&b.reviewer===uid&&b.owner!==uid)
   if(!author)audit('Просмотр версии '+b.version+' рукописи №'+id,'review')
   return {ai:!author?one('SELECT model,state,findings FROM ai_reviews WHERE book=? AND version=?',id,b.version):undefined,schedule:one('SELECT * FROM serials WHERE book=?',id)||null,data:json(b.draft),previous:b.live?json(b.live):null,version:b.version,state:b.state,note:b.note}
  }
  if(action==='airetry'){
   requireRight('review.decide')
   check(b.reviewer===uid&&b.owner!==uid&&b.state==='pending'&&b.version===p.version)
   run("DELETE FROM ai_reviews WHERE book=? AND version=? AND state='error'",id,b.version)
   return {}
  }
  if(action==='review'){
   requireRight('review.decide')
   check(b.reviewer===uid&&b.owner!==uid&&b.state==='pending'&&b.version===p.version,'Заявка изменилась')
   const ai=p.mode==='ai'?one("SELECT state FROM ai_reviews WHERE book=? AND version=?",id,b.version):null
   if(p.mode==='ai')check(ai?.state==='allow'||ai?.state==='flag','Дождитесь завершения ИИ-проверки',409)
   const approve=ai?ai.state==='allow':p.approve===true
   const note=ai&&!approve?'Рекомендована ручная проверка содержания. Обратитесь к модератору для уточнения замечаний.':str(p.note,800)
   if(ai)audit('Применена рекомендация ИИ для книги №'+id+' v'+b.version,'review')
   valid(approve||note,'Напишите, что нужно исправить')
   if(approve){
    check(!b.blocked&&(!(json(b.draft).price||json(b.draft).physical)||effective(one('SELECT * FROM users WHERE id=?',b.owner))==='seller'),'Продажи автора ограничены')
    const edition=json(b.draft)
    if(edition.volume){
     const siblings=all("SELECT live FROM books WHERE owner=? AND id!=? AND live IS NOT NULL",b.owner,b.id)
     valid(!siblings.some(row=>{
      const other=json(row.live)
      return other.volume===edition.volume&&other.series?.trim().toLowerCase()===edition.series.trim().toLowerCase()
     }),'В этой серии уже опубликован том с таким номером')
    }
    publishSerial(ctx,b,edition)
    publishUpdates(ctx,b)
    run('INSERT INTO versions(book,content) VALUES(?,?)',id,b.draft)
    run("UPDATE books SET live=draft,state='published',version=version+1,note='' WHERE id=?",id)
   }else run("UPDATE books SET state='changes',note=?,version=version+1 WHERE id=?",note,id)
   audit((approve?'Опубликована книга №':'Нужны правки №')+id+' v'+b.version,'review');return {}
  }
  if(action==='visibility'||action==='feature'){
   requireRight('display.edit')
   check(b.live&&(action!=='feature'||visible(b)))
   if(action==='feature')run('UPDATE books SET rank=(SELECT max(rank)+1 FROM books) WHERE id=?',id)
   else run('UPDATE books SET hidden=1-hidden WHERE id=?',id)
   audit((action==='feature'?'На первую позицию №':b.hidden?'Возвращена на витрину №':'Скрыта с витрины №')+id);return {}
  }
  check(b.live&&(visible(b)||owns(uid,id)))
  const data=json(b.live)
  if(action==='purchase'||action==='quote'){
   requireRight('order.buy')
   check(b.owner!==uid&&data.price>0)
   check(enabled(ctx,'sales'),'Продажи временно приостановлены')
   if(owns(uid,id))return {owned:true}
   check(visible(b)&&p.price===data.price&&p.title===data.title,'Условия изменились. Обновите карточку.',409)
   const terms=saleTerms(ctx,b,p.code)
   const {list,amount,discount,promotion,serial}=terms
   if(action==='quote')return {list,amount,discount,promotion,code:terms.code,serial}
   check((!promotion&&p.amount===undefined||p.amount===amount)&&(p.promotion??null)===promotion,
    'Скидка или цена изменилась. Проверьте сумму ещё раз.',409)
   check((p.serial?.revision??null)===(serial?.revision??null),'График изменился. Откройте окно покупки заново.',409)
   return {order:createSale(ctx,b,terms)}
  }
  if(['bookmark','progress','pin'].includes(action)){
   run('INSERT OR IGNORE INTO shelf(user,book) VALUES(?,?)',uid,id)
   if(action==='bookmark')run('UPDATE shelf SET saved=1-saved,updated=CURRENT_TIMESTAMP WHERE user=? AND book=?',uid,id)
   else{
    const c=p.chapter
    check(Number.isInteger(c)&&((c===-1&&action==='pin')||data.chapters[c])&&(!data.price||c<(data.edition==='scan'?previewCount(data):1)||owns(uid,id)||b.owner===uid||passUntil(uid,id)>Date.now()))
    if(action==='pin')run('UPDATE shelf SET pin=? WHERE user=? AND book=?',c,uid,id)
    else run('UPDATE shelf SET chapter=?,position=?,updated=CURRENT_TIMESTAMP WHERE user=? AND book=?',c,Math.max(0,Math.min(1,Number(p.position)||0)),uid,id)
   }
   return {}
  }
  check(false,'Неизвестная операция',404)
 }
 return (...args)=>tx(()=>api(...args))
}
