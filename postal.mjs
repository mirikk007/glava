import {check,str,valid} from './security.mjs'

export const postage=30_000
export function physicalEdition(source){
 if(!source.physical)return null
 const enabled=source.physical===true||source.physical==='on'
 const price=Number(enabled?source.physicalPrice:source.physical.price)
 valid(Number.isSafeInteger(price)&&price>0&&price<=100_000_000,'Укажите цену печатной книги в сумах')
 return {price}
}

export function migratePostal({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=17)return
 tx(()=>db.exec(`
  CREATE TABLE postal_orders(
   id INTEGER PRIMARY KEY, book INTEGER NOT NULL REFERENCES books, buyer INTEGER NOT NULL REFERENCES users,
   seller INTEGER NOT NULL REFERENCES users, request TEXT NOT NULL, title TEXT NOT NULL,
   price INTEGER NOT NULL, postage INTEGER NOT NULL, recipient TEXT NOT NULL, phone TEXT NOT NULL,
   address TEXT NOT NULL, tracking TEXT, state TEXT NOT NULL DEFAULT 'requested',
   revision INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(buyer,request)
  );
  CREATE INDEX postal_seller ON postal_orders(seller,id);
  CREATE TABLE postal_events(
   order_id INTEGER NOT NULL REFERENCES postal_orders, revision INTEGER NOT NULL, state TEXT NOT NULL,
   created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(order_id,revision)
  );
  PRAGMA user_version=17;
 `))
}

const transitions={
 accept:['seller',['requested'],'accepted','Автор принял заказ'],
 decline:['seller',['requested'],'declined','Автор отклонил заказ'],
 ship:['seller',['accepted'],'shipped','Заказ отправлен почтой'],
 arrived:['seller',['shipped','disputed'],'awaiting','Подтвердите получение посылки'],
 received:['buyer',['awaiting'],'closed','Покупатель подтвердил получение. Заказ закрыт'],
 missing:['buyer',['awaiting'],'disputed','Покупатель сообщил, что посылка ещё не получена'],
 cancel:['buyer',['requested'],'cancelled','Покупатель отменил заказ']
}
export function postal(ctx){
 const {action,uid,p,id,book,one,all,run,visible,requireRight,role}=ctx
 if(!['postalcreate','postallist','postalstep'].includes(action))return
 requireRight('personal.use')

 function record(order,state,message,targets){
  run('INSERT INTO postal_events(order_id,revision,state) VALUES(?,?,?)',order.id,order.revision,state)
  for(const target of targets)run("INSERT INTO notifications(user,kind,body) VALUES(?,'postal',?)",target,'Почтовый заказ №'+order.id+' · '+message)
 }
 if(action==='postallist'){
  const seller=p.seller===true
  if(seller)requireRight('book.write')
  return all('SELECT * FROM postal_orders WHERE '+(seller?'seller':'buyer')+'=? ORDER BY id DESC',uid).map(
   ({buyer,seller,request,...order})=>({...order,history:all('SELECT state,created FROM postal_events WHERE order_id=? ORDER BY revision',order.id)}))
 }
 if(action==='postalcreate'){
  requireRight('order.buy')
  valid(typeof p.request==='string'&&/^[a-z0-9-]{16,64}$/i.test(p.request),'Откройте форму заказа заново')
  const prior=one('SELECT id,book FROM postal_orders WHERE buyer=? AND request=?',uid,p.request)
  if(prior){
   check(prior.book===id,'Откройте форму заказа заново',409)
   return {id:prior.id}
  }
  const b=book(id)
  check(b&&b.owner!==uid&&visible(b),'Издание недоступно',404)
  const edition=JSON.parse(b.live)
  check(edition.physical&&ctx.salesOpen(),'Печатное издание сейчас недоступно',409)
  check(p.total===edition.physical.price+postage,'Цена изменилась. Откройте заказ заново.',409)
  const recipient=str(p.recipient,120),phone=str(p.phone,24),address=str(p.address,400)
  valid(recipient.length>=2&&/^\+?[\d ()-]+$/.test(phone)&&phone.replace(/\D/g,'').length>=7&&address.length>=8,'Укажите имя, телефон и полный почтовый адрес')
  const key=run(`INSERT INTO postal_orders(book,buyer,seller,request,title,price,postage,recipient,phone,address)
   VALUES(?,?,?,?,?,?,?,?,?,?)`,id,uid,b.owner,p.request,edition.title,edition.physical.price,postage,recipient,phone,address).lastInsertRowid
  record({id:key,revision:1},'requested','Новый заказ ожидает решения автора',[uid,b.owner])
  return {id:key}
 }
 const order=one('SELECT * FROM postal_orders WHERE id=? AND (buyer=? OR seller=?)',id,uid,uid)
 check(order,'Заказ не найден',404)
 const rule=Object.hasOwn(transitions,p.step)&&transitions[p.step]
 valid(rule,'Неизвестное действие')
 const [actor,allowed,state,message]=rule
 check(order[actor]===uid&&(actor!=='seller'||role==='author'))
 check(order.revision===p.revision&&allowed.includes(order.state),'Заказ изменился. Обновите страницу.',409)
 if(p.step==='received')valid(p.received===true&&p.confirmed===true,'Подтвердите получение посылки')
 const tracking=p.step==='ship'?str(p.tracking,100):order.tracking
 valid(p.step!=='ship'||tracking.length>=3,'Укажите трек-номер')
 run('UPDATE postal_orders SET state=?,tracking=?,revision=revision+1 WHERE id=?',state,tracking,id)
 record({...order,revision:order.revision+1},state,message,[order.buyer,order.seller])
 return {}
}
