import {locale as formatLocale,systemMessage,t as tr,htmlText as trHtml} from './locale.js'
import {$,S,api,esc,icon,btn,link,empty,getBook,staff,initials,dialog,toast,go,full} from './ui.js'

const number=n=>Number(n).toFixed(1).replace('.',',')
const when=s=>new Date(s.replace(' ','T')+'Z').toLocaleString(formatLocale(),{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const noun=(n,a,b,c)=>n+' '+(n%100>=11&&n%100<=14?c:n%10===1?a:n%10>=2&&n%10<=4?b:c)
const votes=n=>noun(n,tr("оценка"),tr("оценки"),tr("оценок"))
const reviews=n=>noun(n,tr("отзыв"),tr("отзыва"),tr("отзывов"))
const action=(a,t,id='',style='text',img='',title='')=>btn('social',t,style,img,a+':'+id,title)
const followBy=id=>S.following?.find(d=>d.author===id)
const stars=(n,size=16)=>`<span role="img" aria-label="${n} ${trHtml("из 5")}" class="stars">${[1,2,3,4,5].map(i=>'<span class="'+(i<=Math.round(n)?'lit':'')+'">'+icon('Star',size,true)+'</span>').join('')}</span>`
const label={postal:tr("Почтовый заказ"),checkout:tr("Покупка"),pass:tr("Абонемент"),print:tr("Печатный заказ"),deadline:tr("Сроки публикации"),chapter:tr("Новая глава"),book:tr("Новая книга"),review:tr("Отзыв о книге"),comment:tr("Комментарий"),reply:tr("Ответ"),service:tr("Сообщение")}
const glyph={chapter:'BookOpen',book:'LibraryBig',review:'Star',comment:'MessageSquare',reply:'MessageSquare',service:'Bell'}
export function bell(){
 if(!S.me||staff())return ''
 return `<a class="socialbell" href="#account/notes" aria-label="${trHtml("Уведомления, непрочитанных:")} ${S.unread}" title="${trHtml("Уведомления")}">${icon('Bell',22)}<b ${S.unread?'':'hidden'}>${S.unread>99?'99+':S.unread}</b></a>`
}
export async function poll(render){
 if(!S.me||staff()||document.hidden||$('#modal')?.open)return
 try{
  const status=await api('unread')
  if(status.user!==S.me?.id||status.unread===S.unread)return
  S.unread=status.unread
  if($('.socialbell'))$('.socialbell').outerHTML=bell()
  if(location.hash.split('?')[0]==='#account/notes')await render(true)
 }catch{}
}
export function subscribe(b){
 if(staff()||S.me?.id===b.owner)return ''
 const saved=followBy(b.owner)
 return action(saved?'manage':'follow',saved?tr("Вы подписаны"):tr("Подписаться"),b.owner,'followbtn '+(saved?'followed':''),saved?'Check':'Plus',saved?tr("Настроить подписку"):tr("Подписаться на автора бесплатно"))
}
export const readerCount=b=>Number.isInteger(b.readers)?noun(b.readers,tr("читатель"),tr("читателя"),tr("читателей")):tr("Читатели · нет данных")
export function subscriptions(){
 const data=S.following
 if(!data.length)return empty(tr("Подписок пока нет"),tr("На странице автора нажмите «Подписаться», чтобы узнавать о новых книгах и главах."),'catalog')
 return `<p class="muted">${trHtml("Бесплатные подписки. Уведомления приходят в этот кабинет.")}</p>${data.map(d=>{
  const b=S.books.find(x=>x.owner===d.author&&!x.hidden)
  const channels=d.books&&d.chapters?tr("Книги и главы"):d.books?tr("Новые книги"):d.chapters?tr("Новые главы"):tr("Уведомления выключены")
  return `<div class="followrow"><span class="avatar">${initials(d.name)}</span><div class="grow">${b?link('writer/'+d.author,esc(d.name),'cardtitle'):'<b>'+esc(d.name)+'</b>'}<small>${channels}</small></div>${action('manage',tr("Настроить"),d.author,'secondary','Settings')}</div>`
 }).join('')}`
}
export function history(){
 const data=S.myReviews
 if(!data.length)return empty(tr("Оценок пока нет"),tr("Откройте книгу в каталоге, чтобы оставить первую оценку."),'catalog')
 return data.map(r=>`<div class="myreview">${stars(r.score)} <small>${when(r.created)}${r.state==='hidden'?` ${tr("· Скрыто модератором")}`:''}</small><h3>${getBook(r.book)?link('book/'+r.book+'?focus=reviews',esc(getBook(r.book).title)):tr("Книга недоступна")}</h3><p>${esc(r.body)}</p>${r.state==='hidden'?link('account/cases',tr("Решение по делу"),'text'):''}</div>`).join('')
}
export function notifications(){
 const items=S.notifications
 if(!items.length)return empty(tr("Уведомлений пока нет"),tr("Подпишитесь на автора, чтобы не пропустить продолжение."),'catalog')
 const filter=new URLSearchParams(location.hash.split('?')[1]).get('show')
 const list=items.filter(n=>filter==='unread'?!n.seen:filter==='news'?['book','chapter'].includes(n.kind):true)
 return `<div class="between feedhead"><div class="row">${[['',tr("Все")],['unread',tr("Непрочитанные")],['news',tr("Книги и главы")]].map(([k,name])=>link('account/notes'+(k?'?show='+k:''),name,(!filter&&!k||filter===k)?'chip on':'chip')).join('')}</div>
 ${S.unread?action('allseen',tr("Прочитать все"),items[0].id,'text','CheckCheck'):''}</div>
 ${list.length?list.map(n=>{
  const b=getBook(n.book)
  return `<article class="feeditem ${n.seen?'':'fresh'}"><span class="feedicon">${icon(glyph[n.kind]||'Bell')}</span><div class="grow">
  <div class="row"><strong>${label[n.kind]}</strong><small>${when(n.created)}</small></div>
  <p>${esc(systemMessage(n.body))}</p>
  ${n.kind==='checkout'?link('library/checkouts',tr("К оформлениям"),'text'):n.kind==='pass'?link('account/passes',tr("К абонементам"),'text'):n.kind==='postal'?link(S.me.role==='author'?'studio/postal':'account/postal',tr("К почтовым заказам"),'text'):n.kind==='print'?link('account/prints',tr("К печатным заказам"),'text'):b?action('open',n.kind==='chapter'?tr("К новой главе"):['book','deadline'].includes(n.kind)?tr("Открыть книгу"):tr("К обсуждению"),n.id):n.book?`<small>${trHtml("Книга сейчас недоступна")}</small>`:''}
  </div>${action('seen','',n.id,'round',n.seen?'Mail':'Check',n.seen?tr("Отметить непрочитанным"):tr("Отметить прочитанным"))}</article>`
 }).join(''):empty(tr("Здесь пока пусто"))}`
}

let thread
const find=id=>thread.rows.flatMap(r=>[r,...r.replies]).find(p=>p.id===id)||thread.mine
function postCard(p,reply=false){
 const controls=S.me&&!staff()
 const body='<p class="posttext">'+esc(p.body)+'</p>'
 return `<article id="post-${p.id}" class="post ${reply?'nested':''}">
 <div class="postby"><span class="avatar">${initials(p.name)}</span><div class="grow"><div class="row"><b>${esc(p.name)}</b>${p.own?`<small>${trHtml("Вы")}</small>`:''}
 ${p.writer?`<span class="badge pending">${trHtml("Автор книги")}</span>`:''}
 ${p.verified?'<span class="verified">'+icon('CircleCheck',15)+` ${trHtml("Покупка подтверждена")}</span>`:''}</div>
 <small>${when(p.created)}${p.updated?` ${tr("· Изменено")}`:''}</small></div>${p.score?stars(p.score):''}</div>
 ${p.spoiler?`<details class="spoiler"><summary>${trHtml("Показать спойлер")}</summary>`+body+'</details>':body}
 <div class="postactions">${!reply&&!staff()?action('reply',tr("Ответить"),p.id,'plain','MessageSquare'):''}
 ${controls?(p.own?action(p.score?'rate':'edit',tr("Изменить"),p.id,'plain')+action('delete',tr("Удалить"),p.id,'plain'):action('flag',tr("Пожаловаться"),p.id,'plain')):''}</div>
 ${p.replies?.map(r=>postCard(r,true)).join('')||''}</article>`
}
function threadList(order='new'){
 const sorted=[...thread.rows].sort((a,b)=>{
  const newest=b.created.localeCompare(a.created)||b.id-a.id
  if(order==='best')return b.score-a.score||newest
  if(order==='worst')return a.score-b.score||newest
  return order==='old'?-newest:newest
 })
 return sorted.map(p=>postCard(p)).join('')||`<p class="threadempty">${thread.chapter?tr("Начните обсуждение этой главы."):tr("Здесь ещё нет текстовых отзывов.")}</p>`
}
document.addEventListener('change',e=>{
 if(e.target.id==='postsort'&&$('#postlist'))$('#postlist').innerHTML=threadList(e.target.value)
 if(e.target.name==='score'&&$('#starhint'))$('#starhint').textContent=['',tr("Не понравилось"),tr("Скорее нет"),tr("Неплохо"),tr("Понравилось"),tr("Отлично")][Number(e.target.value)]
})
export async function discussion(b,chapter=null){
 const path=location.hash
 const data=await api('discussion',{id:b.id,chapter})
 if(path!==location.hash)return ''
 thread=data
 const count=data.rows.length,canPost=!b.hidden&&!staff()
 if(chapter)return `<section class="discussion chapterdiscussion" id="reviews">
 <div class="between"><h2>${trHtml("Комментарии")} <span>${count}</span></h2>${canPost?action('comment',tr("Обсудить главу"),'','secondary','MessageSquare'):''}</div>
 <div id="postlist">${threadList()}</div></section>`
 const {mine,counts}=data
 const summary=`<div class="reviewsummary"><div class="bigscore">${b.votes?number(b.rating):'—'}</div>${stars(b.rating,22)}<p>${votes(b.votes)}</p>
 <div class="distribution">${[5,4,3,2,1].map(n=>`<div>${n} ${icon('Star',12,true)}<span><i style="width:${100*counts[n-1]/Math.max(1,b.votes)}%"></i></span>${counts[n-1]}</div>`).join('')}</div>
 ${data.canRate?(data.held?link('account/cases',tr("Решение модератора"),'text'):action('rate',mine?tr("Изменить оценку"):tr("Оценить книгу"),'','primary','Star')):
  canPost&&b.price&&b.owner!==S.me?.id?`<small>${trHtml("Оценка доступна после покупки книги.")}</small>`:''}
 ${mine?`<small>${trHtml("Ваша оценка:")} `+mine.score+` ${trHtml("из 5")}</small>`+(!mine.body?action('delete',tr("Удалить оценку"),mine.id,'plain'):''):''}</div>`
 return `<section class="discussion reviewarea" id="reviews">${summary}
 <div><div class="between"><h2>${trHtml("Отзывы читателей")} <span>${count}</span></h2>
 ${count>1?`<select id="postsort" aria-label="${trHtml("Порядок отзывов")}"><option value="new">${trHtml("Сначала новые")}</option><option value="old">${trHtml("Сначала ранние")}</option><option value="best">${trHtml("Высокие оценки")}</option><option value="worst">${trHtml("Низкие оценки")}</option></select>`:''}</div>
 <div id="postlist">${threadList()}</div></div></section>`
}
export const reviewJump=b=>action('jump',b.votes?votes(b.votes)+' · '+reviews(b.reviews):tr("Отзывы и оценки"),'','reviewjump')
const showForm=(title,cmd,id,content,submit=tr("Сохранить"))=>dialog(title,`<form class="stack" id="socialform" data-kind="${cmd}" data-num="${id}">${content}<button class="primary">${submit}</button></form>`)
const checkbox=(name,text,on)=>`<label class="row"><input type="checkbox" name="${name}" ${on?'checked':''}>${text}</label>`
const textarea=(text,body='',required=true,limit=3000)=>`<label>${text}<textarea name="body" maxlength="${limit}" ${required?'required':''}>${esc(body)}</textarea></label>`
const slider=s=>`<fieldset class="scoreinput"><legend>${trHtml("Ваша оценка")}</legend><div>${[5,4,3,2,1].map(n=>`<label><input aria-label="${n} ${trHtml("из 5")}" type="radio" name="score" value="${n}" required ${n===s?'checked':''}>${icon('Star',36,true)}</label>`).join('')}</div><small id="starhint">${s?`${tr("Оценка:")} `+s+` ${tr("из 5")}`:tr("Выберите от 1 до 5 звёзд")}</small></fieldset>`
export function focusTarget(focus){
 const target=focus&&/^post-\d+$/.test(focus)?document.getElementById(focus):null
 const dest=target||$('#reviews')
 if(dest)dest.scrollIntoView({block:'start'})
 if(target){target.classList.add('highlight');setTimeout(()=>target.classList.remove('highlight'),1800)}
}
export async function socialAction(value,render){
 const [kind,key]=value.split(':'),id=Number(key)
 if(kind==='jump')return focusTarget('reviews')
 if(kind==='manage'||kind==='follow'){
  const existing=followBy(id)
  const name=existing?.name||S.books.find(b=>b.owner===id)?.author
  return showForm(esc(name),'follow',id,`<p class="muted">${trHtml("Бесплатная подписка. Выберите, о чём сообщать в личном кабинете.")}</p>${checkbox('books',tr("Новые книги"),existing?existing.books:true)}${checkbox('chapters',tr("Новые главы"),existing?existing.chapters:true)}
  ${existing?action('unfollow',tr("Отписаться"),id,'text'):''}`,existing?tr("Сохранить"):tr("Подписаться бесплатно"))
 }
 if(kind==='unfollow'){
  await api('follow',{id,enabled:false});await render(true);return toast(tr("Подписка отменена"))
 }
 if(['open','seen','allseen'].includes(kind)){
  const row=S.notifications.find(n=>n.id===id)
  await api('seen',{id,all:kind==='allseen',seen:kind!=='seen'||!row?.seen})
  if(kind==='open'){
   const b=getBook(row.book),index=b?.keys.indexOf(row.chapter)??-1
   if(b&&row.chapter&&index>=0&&(!index||full(b)))return go('read/'+b.id+'/'+index+(row.post?'?focus=post-'+row.post:''))
   return go('book/'+row.book+(row.post&&!row.chapter?'?focus=post-'+row.post:''))
  }
  return render(true)
 }
 const post=id?find(id):null
 if(kind==='rate'){
  const m=thread.mine
  return showForm(m?tr("Изменить оценку"):tr("Оценить книгу"),'rate',m?.id||0,slider(m?.score)+textarea(tr("Отзыв · по желанию"),m?.body,false)+checkbox('spoiler',tr("В тексте есть спойлеры"),m?.spoiler),m?tr("Сохранить"):tr("Опубликовать"))
 }
 if(kind==='delete')return showForm(post.score?tr("Удалить оценку?"):tr("Удалить сообщение?"),kind,id,`<p>${trHtml("Запись и ответы на неё исчезнут из обсуждения.")}</p>`,tr("Удалить"))
 if(kind==='flag')return showForm(tr("Жалоба модератору"),kind,id,textarea(tr("Что нарушено?"),'',true,800),tr("Отправить"))
 const heading=kind==='reply'?`${tr("Ответ для")} `+esc(post.name):kind==='edit'?tr("Редактирование"):tr("Комментарий к главе")
 return showForm(heading,kind,id,textarea(tr("Текст"),kind==='edit'?post.body:'')+checkbox('spoiler',tr("В тексте есть спойлеры"),kind==='edit'&&post.spoiler),kind==='edit'?tr("Сохранить"):tr("Опубликовать"))
}

export async function socialSubmit(form,render){
 const data=new FormData(form),id=Number(form.dataset.num),kind=form.dataset.kind
 if(kind==='follow'){
  await api('follow',{id,books:data.has('books'),chapters:data.has('chapters')})
  await render(true);return toast(tr("Настройки подписки сохранены"))
 }
 const p={body:data.get('body'),spoiler:data.has('spoiler'),id:thread.book,chapter:thread.chapter}
 let result
 if(kind==='rate')result=await api('rate',{...p,score:Number(data.get('score')),post:id,revision:thread.mine?.revision})
 if(kind==='comment'||kind==='reply')result=await api('comment',{...p,parent:id||null})
 if(['delete','edit','flag'].includes(kind)){
  const post=find(id)
  result=await api(({delete:'deletepost',edit:'editcomment',flag:'flagpost'})[kind],{...p,id,revision:post.revision,reason:p.body})
 }
 await render(true)
 if(kind==='reply'||kind==='comment'||kind==='rate')requestAnimationFrame(()=>focusTarget('post-'+result.id))
 toast(({rate:tr("Оценка сохранена"),delete:tr("Удалено"),flag:tr("Жалоба отправлена. Решение появится в «Моих делах»."),edit:tr("Изменения сохранены")})[kind]||tr("Сообщение опубликовано"))
}
