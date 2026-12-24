import {createHash,createHmac,randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {roles,isStaff,critical,permissions} from './public/policy.js'
export const check=(ok,message='Недостаточно прав',status=403)=>{if(!ok)throw Object.assign(new Error(message),{status})}
export const valid=(ok,message)=>check(ok,message,400)
export const str=(v,n=100)=>typeof v==='string'?v.trim().slice(0,n):''
export const random=()=>randomBytes(32).toString('hex')
const digest=v=>createHash('sha256').update(v).digest('hex')
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
function secret(){return [...randomBytes(32)].map(b=>alphabet[b&31]).join('')}
export function totp(key,step){
 const bits=[...key].map(c=>alphabet.indexOf(c).toString(2).padStart(5,'0')).join('')
 const bytes=Buffer.from(bits.match(/.{8}/g).map(v=>parseInt(v,2)))
 const count=Buffer.alloc(8);count.writeBigUInt64BE(BigInt(step))
 const mac=createHmac('sha1',bytes).update(count).digest()
 return String((mac.readUInt32BE(mac.at(-1)&15)&0x7fffffff)%1000000).padStart(6,'0')
}
function verify(key,code,previous=-1){
 const now=Math.floor(Date.now()/30000)
 const step=[now-1,now,now+1].find(s=>s>previous&&totp(key,s)===str(code))
 check(step,'Требуется действующий код из приложения. Если код уже использован, дождитесь следующего.')
 return step
}
const week=604800000
export const day=86400000
export const effective=u=>!u?'guest':u.role==='author'&&u.verified&&(!u.license_until||u.license_until>Date.now())?'seller':u.role
export const active=u=>u&&!u.blocked&&(!u.until||u.until>Date.now())&&u.role!=='revoked'
export const ownerId=({one})=>one('SELECT user FROM platform_owner WHERE slot=1')?.user
export const publicUser=(u,superadmin=false)=>({superadmin,id:u.id,name:u.name,email:u.email,bio:u.bio,role:u.role,verified:effective(u)==='seller',license_note:u.license_note,license_until:u.license_until,until:u.until,territory:u.territory,permissions:permissions(effective(u),superadmin)})

function issue({run},id){
 const code=random()
 run("UPDATE appointments SET state='invited',code=?,expires=?,seed=? WHERE id=?",digest(code),Date.now()+day,secret(),id)
 return {code}
}
export function bootstrap(db){
 const {one,run,tx}=db
 return tx(()=>{
 const codes=[]
 for(const slot of ['Первый администратор','Второй администратор']){
  const row=one('SELECT * FROM appointments WHERE issuer IS NULL AND reason=?',slot)
  if(row&&(row.state!=='invited'||row.expires>Date.now()))continue
  const id=row?.id||run("INSERT INTO appointments(role,reason,created) VALUES('admin',?,?)",slot,Date.now()).lastInsertRowid
  codes.push(slot+' — '+issue(db,id).code)
 }
 return codes
 })
}
export function portalAllows(ctx,user){
 if(!user)return false
 if(ctx.portal==='super')return user.role==='admin'&&user.id===ownerId(ctx)
 if(ctx.portal==='staff')return isStaff(user.role)&&user.id!==ownerId(ctx)
 if(ctx.portal==='author')return user.role==='author'
 if(ctx.portal==='reader'||ctx.portal==='shop')return user.role==='reader'
 return !ctx.adminOnly||isStaff(user.role)
}
export function authentication(ctx){
 const {action,p,one,run,token,cookie,demo,id}=ctx
 function auth(user){
  check(active(user),'Вход недоступен')
  check(portalAllows(ctx,user),'Этот аккаунт использует другой кабинет')
  run('DELETE FROM sessions WHERE token=? OR expires<=?',token,Date.now())
  const value=random(),ttl=isStaff(user.role)?8*3600000:week
  run('INSERT INTO sessions(token,user,expires,created) VALUES(?,?,?,?)',ctx.sessionPrefix+value,user.id,Date.now()+ttl,Date.now())
  cookie(value,action==='login'&&p.remember===false?null:ttl/1000)
  if(isStaff(user.role))run("INSERT INTO audit(actor,actor_role,event,category) VALUES(?,?,'Вход сотрудника','access')",user.id,user.role)
  return publicUser(user,user.role==='admin'&&ownerId(ctx)===user.id)
 }
 if(action==='logout'){
  if(ctx.adminOnly&&ctx.u)ctx.audit('Выход сотрудника','access')
  run('DELETE FROM sessions WHERE token=?',token)
  cookie('')
  return {}
 }
 if(action==='demo'){
  check(demo,'Демо-вход доступен только в изолированной версии')
  return auth(one('SELECT users.* FROM users JOIN demos ON demos.user=users.id WHERE id=? AND pass IS NULL',id))
 }
 if(!['login','register','enroll','activate'].includes(action))return
 let invite
 if(action==='enroll'||action==='activate'){
  invite=one("SELECT * FROM appointments WHERE code=? AND state='invited'",digest(str(p.code)))
  check(invite&&invite.expires>Date.now()&&(!invite.until||invite.until>Date.now()),'Приглашение истекло или недействительно')
  const ownerInvite=invite.role==='admin'&&invite.issuer===null&&!ownerId(ctx)&&invite.reason==='Первый администратор'
  if(ctx.portal==='super')check(ownerInvite,'Требуется первичное приглашение суперадмина')
  if(ctx.portal==='staff')check(!ownerInvite,'Откройте кабинет суперадмина')
  if(['reader','shop','author'].includes(ctx.portal))check(false,'Приглашения принимаются в служебном кабинете')
  if(action==='enroll')return {secret:invite.seed,role:invite.role}
 }
 const email=str(p.email,180).toLowerCase(),pass=p.password
 valid(/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)&&typeof pass==='string'&&pass.length>=(invite?12:8)&&pass.length<=160,'Проверьте адрес и длину пароля')
 let user=one('SELECT * FROM users WHERE email=?',email)
 if(action==='login'){
  const [salt,hash]=(user?.pass||':').split(':')
  check(user&&hash?.length===128&&timingSafeEqual(Buffer.from(hash,'hex'),scryptSync(pass,salt,64)),'Почта или пароль не подходят')
  check(portalAllows(ctx,user),'Этот аккаунт использует другой кабинет')
  if(isStaff(user.role)&&ctx.portal!=='staff'){
   check(user.otp)
   const step=verify(user.otp,p.otp,user.last_step)
   run('UPDATE users SET last_step=? WHERE id=?',step,user.id)
  }
 }else{
  if(action==='register'&&p.confirmation!==undefined)valid(p.confirmation===pass,'Пароли не совпадают')
  valid(!user&&str(p.name),'Введите имя или используйте другой адрес')
  const salt=random(),step=invite?verify(invite.seed,p.otp):-1
  const uid=run('INSERT INTO users(name,email,pass,role,otp,last_step,until) VALUES(?,?,?,?,?,?,?)',str(p.name),email,salt+':'+scryptSync(pass,salt,64).toString('hex'),invite?invite.role:ctx.portal?ctx.portal==='author'?'author':'reader':p.author?'author':'reader',invite?.seed||null,step,invite?.until||null).lastInsertRowid
  if(!invite&&ctx.portal==='author')run('UPDATE users SET bio=? WHERE id=?',ctx.authorBio(p.bio),uid)
  user=one('SELECT * FROM users WHERE id=?',uid)
  if(invite){
   run('INSERT INTO workforce VALUES(?)',uid)
   if(invite.role==='admin'&&invite.issuer===null&&(!ctx.portal||ctx.portal==='super'))run('INSERT OR IGNORE INTO platform_owner VALUES(1,?)',uid)
   run("UPDATE appointments SET state='active',target=?,code=NULL,seed=NULL WHERE id=?",uid,invite.id)
   run("INSERT INTO audit(actor,actor_role,event,category) VALUES(?,?,?,'access')",uid,user.role,'Принято приглашение №'+invite.id)
  }
 }
 return auth(user)
}

export function manageAccess(ctx){
 const {action,p,one,run,all,uid,id,requireRight,audit}=ctx
 const reason=str(p.reason,400)
 function reasonRequired(){valid(reason.length>=3,'Укажите основание действия')}
 function revoke(user){
  run('DELETE FROM sessions WHERE user=?',user)
  run('UPDATE books SET reviewer=NULL WHERE reviewer=?',user)
  run("UPDATE cases SET assignee=NULL WHERE assignee=? AND state='open'",user)
  run("UPDATE tickets SET assigned=NULL WHERE assigned=? AND status!='closed'",user)
 }
 function protect(user){
  check(user&&user.id!==uid,'Нельзя менять собственный доступ')
  check(user.id!==ownerId(ctx),'Доступ суперадмина нельзя менять через назначения')
  if(user.role==='admin'&&active(user)){
   const count=all("SELECT * FROM users JOIN workforce ON workforce.user=users.id WHERE role='admin'").filter(active).length
   check(count>2,'Оставьте минимум двух действующих администраторов')
  }
 }
 function assign(row){
  const target=one('SELECT * FROM users JOIN workforce ON workforce.user=users.id WHERE id=?',row.target)
  protect(target)
  check(!target.blocked&&target.id!==row.issuer)
  run("UPDATE appointments SET state='replaced' WHERE target=? AND state='active'",target.id)
  run('UPDATE users SET role=?,until=? WHERE id=?',row.role,row.until,target.id)
  run('DELETE FROM staff_permissions WHERE user=?',target.id)
  run("UPDATE appointments SET state='active' WHERE id=?",row.id)
  revoke(target.id)
 }
 if(action==='grant'){
  requireRight(id?'role.assign':'role.invite')
  check(ctx.superadmin,'Приглашения и назначения создаёт суперадмин')
  reasonRequired()
  valid(isStaff(p.role),'Выберите роль сотрудника')
  const target=id?one('SELECT * FROM users JOIN workforce ON workforce.user=users.id WHERE id=?',id):null
  if(id){
   protect(target);check(!target.blocked)
   check(!one("SELECT id FROM appointments WHERE target=? AND state='pending'",id),'Назначение уже ожидает решения')
  }
  const incident=str(p.incident,70),minutes=Number(p.minutes)
  valid(Number.isInteger(minutes)&&minutes>=0&&minutes<=525600&&(!incident||minutes>0&&minutes<=60),'Проверьте срок. Аварийный доступ ограничен часом.')
  const until=minutes?Date.now()+minutes*60000:null
  const key=run("INSERT INTO appointments(target,role,issuer,reason,created,until,state,incident) VALUES(?,?,?,?,?,?,'pending',?)",id||null,p.role,uid,reason,Date.now(),until,incident).lastInsertRowid
  if(p.allowExport){
   valid(['finance','auditor'].includes(p.role),'Выгрузку можно разрешить только финансовому оператору и аудитору')
   run('UPDATE appointments SET allow_export=1 WHERE id=?',key)
   audit('Запрошена выгрузка сверок · назначение №'+key,'access')
  }
  const dual=critical.includes(p.role)||!!incident||critical.includes(target?.role)||!!p.allowExport
  audit('Назначение №'+key+' · '+roles[p.role]+' · '+(id?'профиль №'+id:'приглашение')+' · '+reason+(incident?' · Инцидент '+incident:''),'access')
  if(dual)return {pending:true}
  if(id){assign(one('SELECT * FROM appointments WHERE id=?',key));return {}}
  return issue(ctx,key)
 }
 if(action==='confirmgrant'){
  requireRight('role.confirm')
  const row=one("SELECT * FROM appointments WHERE id=? AND state='pending'",id)
  check(row&&row.issuer!==uid&&row.target!==uid,'Нужен другой администратор')
  check(!row.until||row.until>Date.now(),'Срок истёк')
  check(active(one("SELECT * FROM users WHERE id=? AND role='admin'",row.issuer)),'Инициатор больше не администратор')
  run('UPDATE appointments SET approver=? WHERE id=?',uid,id)
  audit('Согласовано назначение №'+id,'access')
  if(row.target){assign(row);return {}}
  return issue(ctx,id)
 }
 if(action==='cancelgrant'){
  requireRight('role.revoke');reasonRequired()
  check(run("UPDATE appointments SET state='cancelled',code=NULL,seed=NULL WHERE issuer IS NOT NULL AND id=? AND state IN ('pending','invited')",id).changes)
  audit('Отмена назначения №'+id+' · '+reason,'access');return {}
 }
 if(['access','revoke','endsessions'].includes(action)){
  requireRight(action==='access'?'account.manage':action==='revoke'?'role.revoke':'session.revoke')
  reasonRequired()
  const person=one('SELECT * FROM users WHERE id=?',id)
  check(person&&uid!==id)
  if(action==='endsessions'){
   check(id!==ownerId(ctx),'Доступ суперадмина нельзя менять через назначения')
   run('DELETE FROM sessions WHERE user=?',id)
  }
  else{
   protect(person)
   if(action==='revoke'){
    check(isStaff(person.role))
    run("UPDATE users SET role='revoked' WHERE id=?",id)
    run("UPDATE appointments SET state='revoked' WHERE target=? AND state='active'",id)
   }else{
    valid(typeof p.blocked==='boolean'&&!p.verify,'Укажите состояние входа')
    run('UPDATE users SET blocked=? WHERE id=?',+p.blocked,id)
   }
   run("UPDATE appointments SET state='cancelled',seed=NULL,code=NULL WHERE (target=? OR issuer=?) AND state IN ('pending','invited')",id,id)
   revoke(id)
  }
  audit((action==='revoke'?'Отзыв роли':action==='endsessions'?'Завершение сессий':p.blocked?'Блокировка':'Разблокировка')+' №'+id+' · '+reason,'access');return {}
 }
}
