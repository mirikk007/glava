import {scryptSync} from 'node:crypto'
import {check,valid,str,random,ownerId} from './security.mjs'
import {delegable,isStaff,permissions} from './public/policy.js'

export function migrateWorkspaces({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=18)return
 tx(()=>db.exec(`
  CREATE TABLE staff_permissions(user INTEGER NOT NULL REFERENCES users,permission TEXT NOT NULL,
   allowed INTEGER NOT NULL CHECK(allowed IN (0,1)),PRIMARY KEY(user,permission));
  CREATE TABLE author_brand(user INTEGER PRIMARY KEY REFERENCES users, logo TEXT NOT NULL, banner TEXT NOT NULL);
  PRAGMA user_version=18;
 `))
}

export function accountRights(ctx,user,role,superadmin){
 const base=new Set(permissions(role,superadmin))
 if(user&&isStaff(role)&&!superadmin){
  for(const {permission,allowed} of ctx.all('SELECT permission,allowed FROM staff_permissions WHERE user=?',user)){
   if(!delegable.includes(permission))continue
   if(allowed)base.add(permission)
   else base.delete(permission)
  }
 }
 return [...base]
}

export function authorBio(value){
 const bio=str(value,800)
 valid(Array.from(bio).length>=150,'Описание автора должно содержать от 150 символов')
 return bio
}

export function workspaceAction(ctx){
 const {action,uid,role,id,p,one,all,run,requireRight,audit}=ctx
 if(action==='authorbrand'){
  check(role==='author')
  const stored=one('SELECT * FROM author_brand WHERE user=?',uid)||{logo:'',banner:''}
  const image=(key,max)=>{
   if(p[key]===undefined)return stored[key]
   valid(typeof p[key]==='string'&&p[key].length<=max&&(!p[key]||/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(p[key])),'Загрузите изображение JPEG допустимого размера')
   return p[key]
  }
  run(`INSERT INTO author_brand VALUES(?,?,?) ON CONFLICT(user) DO UPDATE SET logo=excluded.logo,banner=excluded.banner`,uid,image('logo',180000),image('banner',720000))
  return {}
 }
 if(action==='grantpermissions'){
  check(ctx.superadmin&&ctx.adminOnly)
  const user=one('SELECT id,role,blocked FROM users WHERE id=?',id)
  check(user&&isStaff(user.role)&&id!==ownerId(ctx))
  if(p.permissions===undefined)return {permissions:accountRights(ctx,id,user.role,false).filter(x=>delegable.includes(x))}
  valid(Array.isArray(p.permissions)&&p.permissions.every(x=>delegable.includes(x)),'Выберите допустимые права')
  const chosen=new Set(p.permissions)
  run('DELETE FROM staff_permissions WHERE user=?',id)
  for(const permission of delegable){
   const allowed=chosen.has(permission)
   if(permissions(user.role).includes(permission)!==allowed)run('INSERT INTO staff_permissions VALUES(?,?,?)',id,permission,+allowed)
  }
  run('DELETE FROM sessions WHERE user=?',id)
  audit('Изменены права сотрудника №'+id,'access')
  return {}
 }
 if(action==='createperson'){
  check(ctx.superadmin&&ctx.adminOnly)
  const email=str(p.email,180).toLowerCase(),name=str(p.name),password=p.password
  valid(['reader','author'].includes(p.role)&&name&&/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)&&typeof password==='string'&&password.length>=12&&password.length<=160,'Проверьте роль, имя, почту и пароль от 12 символов')
  check(!one('SELECT id FROM users WHERE email=?',email),'Этот адрес уже зарегистрирован',409)
  const salt=random(),bio=p.role==='author'?authorBio(p.bio):''
  const person=run('INSERT INTO users(name,email,pass,role,bio) VALUES(?,?,?,?,?)',name,email,salt+':'+scryptSync(password,salt,64).toString('hex'),p.role,bio).lastInsertRowid
  run("INSERT INTO acquisition VALUES(?,'direct')",person)
  audit('Создан аккаунт №'+person,'access')
  return {id:person}
 }
 if(!['directory','persondetail','stafforders','staffbook','staffbooksave'].includes(action))return
 check(ctx.adminOnly)
 if(action==='directory'){
  requireRight('directory.read')
  return all(`SELECT u.id,u.name,u.role,u.blocked,u.verified,
   (SELECT count(*) FROM books WHERE owner=u.id) AS books
   FROM users u WHERE u.role IN ('reader','author') ORDER BY u.id DESC LIMIT 250`)
 }
 if(action==='persondetail'){
  requireRight('directory.read')
  const user=one("SELECT id,name,email,role,bio,blocked,verified FROM users WHERE id=? AND role IN ('reader','author')",id)
  check(user,'Пользователь не найден',404)
  audit('Просмотр карточки пользователя №'+id,'access')
  const books=all("SELECT id,state,version,json_extract(draft,'$.title') AS title FROM books WHERE owner=? ORDER BY id DESC",id)
  return {user,books}
 }
 if(action==='stafforders'){
  requireRight('orders.inspect')
  audit('Просмотр реестра заказов','access')
  const digital=all('SELECT o.id,o.title,o.amount,o.state,o.created,u.name buyer FROM orders o JOIN users u ON u.id=o.user ORDER BY o.id DESC LIMIT 250')
  const physical=all('SELECT o.id,o.title,o.price,o.postage,o.state,o.created,u.name buyer,a.name author FROM postal_orders o JOIN users u ON u.id=o.buyer JOIN users a ON a.id=o.seller ORDER BY o.id DESC LIMIT 250')
  return {digital,physical}
 }
 requireRight(action==='staffbooksave'?'manuscript.edit':'manuscript.read')
 const book=one('SELECT id,version,draft,state FROM books WHERE id=?',id)
 check(book,'Книга недоступна',404)
 const data=JSON.parse(book.draft)
 if(action==='staffbook'){
  audit('Просмотр рукописи №'+id,'review')
  return {version:book.version,state:book.state,title:data.title,description:data.description,edition:data.edition,chapters:data.chapters.map(({title,text,scan})=>({title,text,scan}))}
 }
 check(book.version===p.version,'Книга изменилась в другой вкладке. Откройте её заново.',409)
 check(book.state!=='pending','Версия уже на проверке',409)
 valid(Array.isArray(p.chapters)&&p.chapters.length===data.chapters.length,'Список глав изменился')
 const reason=str(p.reason,400)
 valid(reason.length>=3&&str(p.title,150)&&str(p.description,3000),'Укажите название, аннотацию и причину изменений')
 data.title=str(p.title,150)
 data.description=str(p.description,3000)
 data.chapters=data.chapters.map((chapter,i)=>{
  const edit=p.chapters[i]
  valid(edit&&str(edit.title,160)&&(data.edition==='scan'||str(edit.text,300000)&&edit.text.length<=300000),'Заполните все главы')
  return {...chapter,title:str(edit.title,160),text:data.edition==='scan'?chapter.text:str(edit.text,300000)}
 })
 run("UPDATE books SET draft=?,state='draft',version=version+1,note=?,reviewer=NULL WHERE id=?",JSON.stringify(data),reason,id)
 audit('Сотрудник изменил черновик книги №'+id,'review')
 return {}
}
