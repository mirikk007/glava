import {migrateWorkspaces} from './workspaces.mjs'
import {migratePostal} from './postal.mjs'
import {migratePrivileges} from './privileges.mjs'
import {migrateCheckout} from './checkout.mjs'
import {migrateEditions} from './editions.mjs'
import {migrateFund} from './pass-fund.mjs'
import {migratePass} from './passes.mjs'
import {migratePrint} from './print.mjs'
import {migrateDemand} from './demand.mjs'
import {migrateAnalytics} from './analytics.mjs'
import {migrateSerials} from './serials.mjs'
import {migratePromotions} from './promotions.mjs'
import {migrateCommunity} from './community-schema.mjs'
import {migrate} from './migration.mjs'
import { DatabaseSync } from 'node:sqlite'
import { stories } from './seed.mjs'

export function openDatabase(path){
 const db=new DatabaseSync(path)
 const run=(sql,...args)=>db.prepare(sql).run(...args)
 const one=(sql,...args)=>db.prepare(sql).get(...args)
 const all=(sql,...args)=>db.prepare(sql).all(...args)
 const tx=fn=>{
  db.exec('BEGIN IMMEDIATE')
  try {const result=fn(); db.exec('COMMIT'); return result}
  catch(e){db.exec('ROLLBACK');throw e}
 }
 db.exec(`
 PRAGMA busy_timeout=5000;
 PRAGMA foreign_keys=ON;
 PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE, pass TEXT,
  role TEXT NOT NULL, bio TEXT DEFAULT '', blocked INTEGER DEFAULT 0, verified INTEGER DEFAULT 0
 );
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user INTEGER REFERENCES users, expires INTEGER);
 CREATE TABLE IF NOT EXISTS books(
  id INTEGER PRIMARY KEY, owner INTEGER REFERENCES users, live TEXT, draft TEXT NOT NULL,
  state TEXT NOT NULL, version INTEGER DEFAULT 1, note TEXT DEFAULT '', hidden INTEGER DEFAULT 0, rank INTEGER DEFAULT 0
 );
 CREATE TABLE IF NOT EXISTS versions(id INTEGER PRIMARY KEY, book INTEGER REFERENCES books, content TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS shelf(user INTEGER REFERENCES users, book INTEGER REFERENCES books, saved INTEGER DEFAULT 0,
  chapter INTEGER DEFAULT -1, position REAL DEFAULT 0, pin INTEGER DEFAULT -1, updated TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user,book));
 CREATE TABLE IF NOT EXISTS orders(id INTEGER PRIMARY KEY, user INTEGER REFERENCES users, book INTEGER REFERENCES books,
  title TEXT, amount INTEGER, royalty INTEGER, state TEXT, reason TEXT DEFAULT '', prepared INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE UNIQUE INDEX IF NOT EXISTS active_order ON orders(user,book) WHERE state!='refunded';
 CREATE TABLE IF NOT EXISTS payouts(id INTEGER PRIMARY KEY,owner INTEGER REFERENCES users,amount INTEGER,state TEXT,prepared INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, owner INTEGER REFERENCES users, amount INTEGER, kind TEXT,ref INTEGER,created TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(kind,ref));
 CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY,actor INTEGER REFERENCES users,event TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE IF NOT EXISTS tickets(id INTEGER PRIMARY KEY,user INTEGER REFERENCES users,message TEXT,answer TEXT DEFAULT '',created TEXT DEFAULT CURRENT_TIMESTAMP);
 `)
 if(!one('SELECT id FROM users LIMIT 1'))tx(()=>{
  for(const [name,role] of [['Дарья Белова','reader'],['Анна Северина','author'],['Павел Лебедев','admin'],['Елена Горина','finance']])
   run('INSERT INTO users(name,role,verified) VALUES(?,?,1)',name,role)
  for(const [i,[title,author,genre,price,rating,description,a,b]] of stories.entries()){
   const owner=one('SELECT id FROM users WHERE name=?',author)?.id??run("INSERT INTO users(name,role,verified) VALUES(?,'author',1)",author).lastInsertRowid
   const edition={title,genre,price,rating,description,cover:(i+1)+'.webp',age:'16+',series:'',chapters:[{title:i===6?'Зелёная дверь':'Глава первая',text:a},{title:i===6?'Знакомый почерк':'Глава вторая',text:b}]}
   if(title==='Время чудес'){
    edition.localized={
     uz:{title:'Mo‘jizalar vaqti',description:'Yangi yil arafasida kichik kitob do‘koni g‘aroyib buyurtmalar qabul qiladi.'},
     en:{title:'A Time for Wonders',description:'Just before New Year, a little bookshop starts taking unusual orders.'}
    }
    edition.chapters[0].translations={
     uz:{title:'Birinchi bob',text:'Do‘kon yopilishiga uch daqiqa qolganida mushuk ro‘yxat olib keldi. Ro‘yxat boshida men yozib tugatolmagan kitob turardi.'},
     en:{title:'Chapter One',text:'Three minutes before closing, the cat brought me a list. At the top was the book I’d never finished writing.'}
    }
    edition.chapters[1].translations={
     uz:{title:'Ikkinchi bob',text:'Daftarimni oldim. Mushuk yonimga cho‘zilib, xurrillay boshladi. Tongga qadar birinchi bobni tugatdik va uni ilk xaridorimizga — qishga sotdik.'},
     en:{title:'Chapter Two',text:'I took out my notebook. The cat curled up beside me and purred. By dawn we’d finished the first chapter and sold it to our first customer — winter.'}
    }
   }
   const content=JSON.stringify(edition)
   run("INSERT INTO books(owner,live,draft,state,rank) VALUES(?,?,?,'published',?)",owner,content,content,12-i)
  }
  const story=JSON.stringify({title:'Третий прилив',genre:'Современная проза',price:219,description:'Два брата возвращаются на остров, чтобы восстановить старую лодочную станцию.',age:'12+',cover:'',series:'',chapters:[{title:'Причал',text:'Станцию закрыли пятнадцать лет назад. В лодочном сарае всё ещё стояли наши вёсла.'},{title:'Вёсла',text:'Я взял левое, он — правое. Первый раз за пятнадцать лет мы двигались в одну сторону.'}]})
  run("INSERT INTO books(owner,draft,state) VALUES(2,?,'pending')",story)
  run('INSERT INTO shelf(user,book,saved,chapter) VALUES(1,1,1,0),(1,11,1,1),(1,5,1,-1)')
  run("INSERT INTO orders(user,book,title,amount,royalty,state) VALUES(1,1,?,34900,24430,'paid')",stories[0][0])
  run("INSERT INTO ledger(owner,amount,kind,ref) SELECT owner,24430,'sale',1 FROM books WHERE id=1")
 })
 migrate({db,run,one,tx})
 migrateCommunity({db,all,run,one,tx})
 migratePromotions({db,one,tx})
 migrateSerials({db,one,tx})
 migrateAnalytics({db,one,tx})
 migrateDemand({db,one,tx})
 migratePrint({db,one,tx})
 migratePass({db,one,tx})
 migrateFund({db,one,tx})
 migrateEditions({db,one,tx})
 migrateCheckout({db,one,tx})
 migratePrivileges({db,one,tx})
 if(one('PRAGMA user_version').user_version<14)tx(()=>db.exec(`
  CREATE TABLE platform_owner(slot INTEGER PRIMARY KEY CHECK(slot=1),user INTEGER NOT NULL UNIQUE REFERENCES users);
  INSERT INTO platform_owner SELECT 1,u.id FROM users u JOIN workforce w ON w.user=u.id
   WHERE u.role='admin' AND u.pass IS NOT NULL AND u.until IS NULL AND u.blocked=0 ORDER BY u.id LIMIT 1;
  PRAGMA user_version=14;
 `))
 if(one('PRAGMA user_version').user_version<15)tx(()=>db.exec(`
  ALTER TABLE displays ADD COLUMN description TEXT NOT NULL DEFAULT '';
  PRAGMA user_version=15;
 `))
 if(one('PRAGMA user_version').user_version<16)tx(()=>db.exec(`
  ALTER TABLE book_privileges RENAME TO old_book_privileges;
  CREATE TABLE book_privileges(
   id INTEGER PRIMARY KEY, book INTEGER NOT NULL REFERENCES books, author INTEGER NOT NULL REFERENCES users,
   kind TEXT NOT NULL CHECK(kind IN ('hit','boost','sponsored','banner')), amount INTEGER NOT NULL CHECK(amount>0),
   started INTEGER NOT NULL, ends INTEGER NOT NULL, request TEXT NOT NULL, UNIQUE(author,request)
  );
  INSERT INTO book_privileges SELECT * FROM old_book_privileges;
  DROP TABLE old_book_privileges;
  CREATE INDEX book_privileges_active ON book_privileges(book,kind,ends);
  CREATE TABLE banner_art(
   placement INTEGER PRIMARY KEY REFERENCES book_privileges, state TEXT NOT NULL CHECK(state IN ('pending','active','refunded')),
   created INTEGER NOT NULL, manager INTEGER REFERENCES users, photo TEXT, image TEXT, caption TEXT, reason TEXT, updated INTEGER
  );
  PRAGMA user_version=16;
 `))
 migratePostal({db,one,tx})
 migrateWorkspaces({db,one,tx})
 return {db,run,one,all,tx}
}
