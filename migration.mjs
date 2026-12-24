import {sampleDiscussions} from './community-schema.mjs'
export function migrate({db,run,one,tx}){
 tx(()=>{
 if(one('PRAGMA user_version').user_version>=2)return
 db.exec(`
 ALTER TABLE users ADD COLUMN otp TEXT;
 ALTER TABLE users ADD COLUMN last_step INTEGER DEFAULT -1;
 ALTER TABLE users ADD COLUMN until INTEGER;
 ALTER TABLE users ADD COLUMN license_until INTEGER;
 ALTER TABLE users ADD COLUMN license_note TEXT DEFAULT '';
 ALTER TABLE users ADD COLUMN territory TEXT DEFAULT '';
 ALTER TABLE sessions ADD COLUMN created INTEGER;
 ALTER TABLE books ADD COLUMN reviewer INTEGER REFERENCES users;
 ALTER TABLE books ADD COLUMN submitted INTEGER;
 ALTER TABLE books ADD COLUMN hold INTEGER DEFAULT 0;
 ALTER TABLE books ADD COLUMN restricted INTEGER DEFAULT 0;
 ALTER TABLE orders ADD COLUMN snapshot INTEGER;
 ALTER TABLE payouts ADD COLUMN snapshot INTEGER;
 ALTER TABLE tickets ADD COLUMN assigned INTEGER REFERENCES users;
 ALTER TABLE tickets ADD COLUMN internal TEXT DEFAULT '';
 ALTER TABLE tickets ADD COLUMN status TEXT DEFAULT 'open';
 ALTER TABLE tickets ADD COLUMN history TEXT DEFAULT '[]';
 ALTER TABLE audit ADD COLUMN category TEXT DEFAULT 'legacy';
 ALTER TABLE audit ADD COLUMN actor_role TEXT;
 UPDATE tickets SET status='closed' WHERE answer!='';
 UPDATE orders SET state='refund',prepared=NULL WHERE state='prepared';
 UPDATE payouts SET state='request',prepared=NULL WHERE state='prepared';
 DELETE FROM sessions WHERE user IN (SELECT id FROM users WHERE pass IS NULL);
 CREATE TABLE appointments(
  id INTEGER PRIMARY KEY,target INTEGER REFERENCES users,role TEXT,issuer INTEGER REFERENCES users,
  reason TEXT,created INTEGER,until INTEGER,code TEXT UNIQUE,expires INTEGER,approver INTEGER REFERENCES users,
  state TEXT,incident TEXT,seed TEXT,allow_export INTEGER DEFAULT 0
 );
 CREATE TABLE cases(
  id INTEGER PRIMARY KEY,kind TEXT,book INTEGER REFERENCES books,author INTEGER REFERENCES users,
  reporter INTEGER REFERENCES users,details TEXT,assignee INTEGER REFERENCES users,decision TEXT DEFAULT '',
  state TEXT DEFAULT 'open',created INTEGER,previous INTEGER REFERENCES cases UNIQUE,version TEXT,
  reply TEXT DEFAULT '',due INTEGER,closed INTEGER
 );
 CREATE TABLE displays(id INTEGER PRIMARY KEY,kind TEXT,label TEXT,books TEXT,start INTEGER,end INTEGER,priority INTEGER,enabled INTEGER DEFAULT 1);
 CREATE TABLE notifications(id INTEGER PRIMARY KEY,user INTEGER REFERENCES users,body TEXT,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE options(id INTEGER PRIMARY KEY,setting TEXT,value TEXT,actor INTEGER REFERENCES users,created TEXT DEFAULT CURRENT_TIMESTAMP);
 CREATE TABLE demos(user INTEGER PRIMARY KEY REFERENCES users,alias TEXT);
 CREATE TABLE workforce(user INTEGER PRIMARY KEY REFERENCES users);
 CREATE INDEX assigned_cases ON cases(assignee,state);
 CREATE TRIGGER immutable_log BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Журнал неизменяем'); END;
 CREATE TRIGGER keep_log BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Журнал неизменяем'); END;
 PRAGMA user_version=2;`)
 run("UPDATE books SET submitted=? WHERE state='pending'",Date.now())
 })
}
export function seedDemo({run,one,tx}){
 if(one('SELECT user FROM demos'))return
 tx(()=>{
 for(const id of [1,2,3,4])run("INSERT INTO demos VALUES(?,'')",id)
 for(const [role,name,alias] of [
 ['editor','Сергей Карпов',''],['moderator','Кира Ветрова',''],['rights','Ирина Дроздова',''],
 ['support','Тимур Серов',''],['controller','Виктория Лукина',''],['auditor','Лидия Лескова',''],
 ['author','Нина Белова','Без допуска'],['admin','Михаил Грин','Второй администратор'],
 ['rights','Яна Сергеева','Повторная проверка'],['moderator','Григорий Левин','Второй модератор']
 ]){
  const id=run('INSERT INTO users(name,role) VALUES(?,?)',name,role).lastInsertRowid
  run('INSERT INTO demos VALUES(?,?)',id,alias)
  if(role==='author')run("INSERT INTO cases(kind,reporter,author,details,created,due) VALUES('license',?,?,?, ?,?)",id,id,'Нина Белова. Собственные тексты и обложки. Территория РФ.',Date.now(),Date.now()+172800000)
 }
 run(`UPDATE books SET live=json_set(live,'$.physical',json('{"price":85000}')),
  draft=json_set(draft,'$.physical',json('{"price":85000}')) WHERE id=7 AND live IS NOT NULL`)
 sampleDiscussions({run,one})
 run("INSERT INTO workforce SELECT id FROM users WHERE role NOT IN ('reader','author')")
 run("INSERT INTO tickets(user,message) VALUES(1,'Подскажите, как открыть купленную книгу на другом устройстве? Заказ №1.')")
 run("INSERT INTO cases(kind,reporter,book,details,created,due,version) SELECT 'content',1,id,?,?,?,live FROM books WHERE id=4",'Проверьте соответствие возрастной маркировки.',Date.now(),Date.now()+172800000)
 })
}
