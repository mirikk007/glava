import {check,valid} from './security.mjs'

const stages={
 new:'Нужен адрес доставки',ready:'Ожидает расчёта',quoted:'Ожидает подтверждения читателя',
 confirmed:'Ожидает тестовой оплаты',paid:'Оплачен в пилоте',printing:'В печати',
 shipped:'Передан в доставку',delivered:'Доставлен',cancelled:'Отменён',problem:'Проблема с заказом',refunded:'Тестовый возврат выполнен'
}

export function migratePrint({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=8)return
 tx(()=>db.exec(`
 CREATE TABLE print_orders(
 id INTEGER PRIMARY KEY,offer INTEGER NOT NULL,user INTEGER NOT NULL,title TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'new',revision INTEGER NOT NULL DEFAULT 1,operator INTEGER REFERENCES users,
 address TEXT NOT NULL DEFAULT '',item INTEGER,shipping INTEGER,delivery TEXT,tracking TEXT,
 UNIQUE(offer,user),FOREIGN KEY(offer,user) REFERENCES demand_requests(offer,user));
 CREATE TABLE print_events(id INTEGER PRIMARY KEY,order_id INTEGER NOT NULL REFERENCES print_orders,
 revision INTEGER NOT NULL,state TEXT NOT NULL,actor INTEGER REFERENCES users,note TEXT NOT NULL,
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,UNIQUE(order_id,revision));
 CREATE TRIGGER demand_print AFTER INSERT ON demand_requests
 WHEN (SELECT kind FROM demand_offers WHERE id=NEW.offer)='print'
 BEGIN
 INSERT INTO print_orders(offer,user,title) SELECT NEW.offer,NEW.user,json_extract(b.live,'$.title') FROM demand_offers o JOIN books b ON b.id=o.book WHERE o.id=NEW.offer;
 INSERT INTO notifications(user,kind,body) VALUES(NEW.user,'print','Заявка на печать принята. Укажите адрес в разделе «Печатные заказы».');
 END;
 INSERT INTO print_orders(offer,user,title)
 SELECT r.offer,r.user,coalesce(json_extract(b.live,'$.title'),rtrim('Книга №'||b.id)) FROM demand_requests r JOIN demand_offers o ON o.id=r.offer JOIN books b ON b.id=o.book WHERE o.kind='print';
 INSERT INTO notifications(user,kind,body) SELECT user,'print','Заявка №'||id||' доступна в разделе «Печатные заказы». Укажите адрес доставки.' FROM print_orders;
 PRAGMA user_version=8;`))
}

const rules={
 address:['reader',['new','ready','quoted'],'ready'],
 quote:['operator',['ready','quoted'],'quoted'],
 confirm:['reader',['quoted'],'confirmed'],
 pay:['reader',['confirmed'],'paid'],
 print:['operator',['paid'],'printing'],
 ship:['operator',['printing'],'shipped'],
 deliver:['operator',['shipped'],'delivered'],
 cancel:['either',['new','ready','quoted','confirmed'],'cancelled'],
 problem:['either',['paid','printing','shipped','delivered'],'problem'],
 refund:['operator',['problem'],'refunded'],
 reprint:['operator',['problem'],'printing']
}
function field(value,min,max){
 valid(typeof value==='string'&&value.trim().length>=min&&value.trim().length<=max,'Проверьте заполненные поля')
 return value.trim()
}
export function printing(ctx){
 const {action,id,uid,p,one,all,run,can,requireRight}=ctx
 if(!['printlist','printstep'].includes(action))return
 const staff=can('print.manage')
 if(!staff)requireRight('personal.use')
 if(action==='printlist'){
  const rows=all(`SELECT o.*,r.price original,r.terms,r.created FROM print_orders o JOIN demand_requests r ON r.user=o.user AND r.offer=o.offer
   WHERE ? OR o.user=? ORDER BY o.id DESC`,+staff,uid)
  return rows.map(row=>{
   const assigned=row.operator===uid
   const {address,user,operator,tracking,delivery,...order}=row
   const detailed=!staff||assigned
   return {...order,address:detailed?address:'',delivery:detailed?delivery:null,tracking:detailed?tracking:null,assigned,claimed:!!operator,
    history:detailed?all('SELECT created,note,state FROM print_events WHERE order_id=? ORDER BY revision',row.id):[]}
  })
 }
 const order=one('SELECT * FROM print_orders WHERE id=?',id)
 const op=p.step
 check(order&&(staff||order.user===uid))
 check(order.revision===p.revision,'Заказ уже изменился. Обновите страницу.',409)
 let state=order.state,note=''
 if(op==='claim'){
  check(staff&&!order.operator&&!['cancelled','refunded','delivered'].includes(state))
  run('UPDATE print_orders SET operator=? WHERE id=?',uid,id)
  note='Сотрудник принял заказ в работу'
 }else{
  const rule=Object.hasOwn(rules,op)&&rules[op]
  valid(rule,'Неизвестная операция')
  const [who,allowed,next]=rule
  check(staff?who!=='reader'&&order.operator===uid:who!=='operator'&&order.user===uid)
  check(allowed.includes(state),'Переход недоступен',409)
  state=next
  if(op==='address'){
   run('UPDATE print_orders SET address=?,item=NULL,shipping=NULL,delivery=NULL WHERE id=?',field(p.address,8,400),id)
  }
  if(op==='quote'){
   valid(Number.isSafeInteger(p.item)&&p.item>=100&&p.item<=100000000*ctx.settlementScale&&Number.isSafeInteger(p.shipping)&&p.shipping>=0&&p.shipping<=10000000*ctx.settlementScale,'Проверьте стоимость книги и доставки')
   const delivery=field(p.delivery,4,200)
   run('UPDATE print_orders SET item=?,shipping=?,delivery=? WHERE id=?',p.item,p.shipping,delivery,id)
   note='Предложение · книга '+p.item/100+' сум, доставка '+p.shipping/100+' сум. '+delivery
  }
  if(op==='confirm'){
   valid(p.accept===true&&p.total===order.item+order.shipping,'Подтвердите итоговую стоимость и доставку')
   note='Читатель подтвердил сумму '+p.total/100+' сум и условия доставки'
  }
  if(op==='reprint')run('UPDATE print_orders SET tracking=NULL WHERE id=?',id)
  if(op==='ship')run('UPDATE print_orders SET tracking=? WHERE id=?',field(p.tracking,3,100),id)
  if(op==='problem'||op==='cancel'||op==='refund'||op==='reprint')note=field(p.reason,3,400)
 }
 run('UPDATE print_orders SET state=?,revision=revision+1 WHERE id=?',state,id)
 run('INSERT INTO print_events(order_id,revision,state,actor,note) VALUES(?,?,?,?,?)',id,order.revision+1,state,uid,note||stages[state])
 run("INSERT INTO notifications(user,kind,body) VALUES(?,'print',?)",order.user,'Заказ №'+id+' · '+order.title+' · '+(op==='claim'?note:stages[state]))
 ctx.audit('Печатный заказ №'+id+' · '+op,'print')
 return {}
}
