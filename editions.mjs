import {valid,check} from './security.mjs'

export function migrateEditions({db,one,tx}){
 if(one('PRAGMA user_version').user_version>=11)return
 tx(()=>db.exec(`
 CREATE TABLE cart(user INTEGER NOT NULL REFERENCES users, book INTEGER NOT NULL REFERENCES books,PRIMARY KEY(user,book));
 CREATE TABLE ai_reviews(book INTEGER NOT NULL REFERENCES books,version INTEGER NOT NULL,
 model TEXT NOT NULL,state TEXT NOT NULL,findings TEXT NOT NULL,PRIMARY KEY(book,version));
 PRAGMA user_version=11;`))
}

export function scanPages(source,chapters){
 if(source.edition!=='scan')return chapters
 let size=0
 return chapters.map((chapter,i)=>{
  const scan=source.chapters[i].scan||''
  valid(!scan||(typeof scan==='string'&&scan.length<950000&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(scan)),'Некорректная страница JPEG')
  size+=scan.length
  valid(size<=5200000,'Суммарный размер страниц после сжатия превышает лимит')
  return {...chapter,scan}
 })
}
export const previewCount=data=>Math.floor(data.chapters.length/10)
export function excerpt(text,limit){
 const chars=Array.from(text)
 if(chars.length<=limit)return text.trim()
 let part=chars.slice(0,limit).join('').trimEnd()
 const word=/[\p{L}\p{M}\p{N}'’‐‑-]/u
 if(!/\s/u.test(chars[limit-1])&&word.test(chars[limit])&&word.test(chars[limit-1])){
  part=part.replace(/[\p{L}\p{M}\p{N}'’‐‑-]+$/u,'').trimEnd()
 }
 if(!part)return ''
 return /[.!?…»”]$/u.test(part)?part:part.replace(/[,;:–—]+$/u,'').trimEnd()+'…'
}
export function previewText(data){
 const text=data.chapters.map(c=>c.text).join('\n\n')
 return excerpt(text,Math.floor(Array.from(text).length/10))
}
export function cartAction(ctx){
 const {action,id,uid,run,book,owns,visible,requireRight}=ctx
 if(!['cartadd','cartremove'].includes(action))return
 requireRight('order.buy')
 if(action==='cartremove')run('DELETE FROM cart WHERE user=? AND book=?',uid,id)
 else{
  const b=book(id)
  check(b&&visible(b)&&JSON.parse(b.live).price&&!owns(uid,id),'Книга недоступна для покупки',409)
  run('INSERT OR IGNORE INTO cart VALUES(?,?)',uid,id)
 }
 return {}
}
