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
   const content=JSON.stringify({title,genre,price,rating,description,cover:(i+1)+'.webp',age:'16+',series:'',chapters:[{title:i===6?'Зелёная дверь':'Глава первая',text:a},{title:i===6?'Знакомый почерк':'Глава вторая',text:b}]})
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
 return {db,run,one,all,tx}
}
