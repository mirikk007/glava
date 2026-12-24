import { randomUUID } from 'node:crypto'

// Метка главы не зависит от номера, заголовка и содержимого.
export function chapterKeys(chapters,previous=[]){
 const reserved=new Set(chapters.map(c=>c.key).filter(Boolean))
 const free=new Map(previous.map(c=>[c.key,c]))
 return chapters.map(c=>{
  let key=free.has(c.key)?c.key:null
  if(!key&&!c.key){
   const candidates=[...free.values()].filter(x=>!reserved.has(x.key))
   const match=candidates.find(x=>x.text===c.text&&x.title===c.title)
     ||candidates.find(x=>x.text&&x.text===c.text)
   key=match?.key
  }
  free.delete(key)
  return {title:c.title,text:c.text,key:key||randomUUID(),...(c.translations?{translations:c.translations}:{})}
 })
}
export function migrateCommunity({db,all,run,one,tx}){
 if(one('PRAGMA user_version').user_version>=3)return
 tx(()=>{
  db.exec(`
   CREATE TABLE follows(
    reader INTEGER NOT NULL REFERENCES users, author INTEGER NOT NULL REFERENCES users,
    books INTEGER NOT NULL DEFAULT 1, chapters INTEGER NOT NULL DEFAULT 1,
    since TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(reader,author), CHECK(reader<>author)
   );
   CREATE INDEX followers_by_author ON follows(author);
   CREATE TABLE discussions(
    id INTEGER PRIMARY KEY,book INTEGER NOT NULL REFERENCES books,user INTEGER NOT NULL REFERENCES users,
    chapter TEXT, parent INTEGER REFERENCES discussions, score INTEGER CHECK(score BETWEEN 1 AND 5),
    body TEXT NOT NULL, spoiler INTEGER NOT NULL DEFAULT 0, state TEXT NOT NULL DEFAULT 'visible',
    created TEXT DEFAULT CURRENT_TIMESTAMP,updated TEXT,revision INTEGER NOT NULL DEFAULT 1,
    CHECK((chapter IS NULL AND parent IS NULL AND score IS NOT NULL) OR ((chapter IS NOT NULL OR parent IS NOT NULL) AND score IS NULL))
   );
   CREATE UNIQUE INDEX one_rating ON discussions(book,user) WHERE score IS NOT NULL AND state!='deleted';
   CREATE INDEX thread_by_book ON discussions(book,chapter,parent,state);
   ALTER TABLE notifications ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
   ALTER TABLE notifications ADD COLUMN kind TEXT NOT NULL DEFAULT 'service';
   ALTER TABLE notifications ADD COLUMN book INTEGER REFERENCES books;
   ALTER TABLE notifications ADD COLUMN chapter TEXT;
   ALTER TABLE notifications ADD COLUMN post INTEGER REFERENCES discussions;
   ALTER TABLE notifications ADD COLUMN event TEXT;
   CREATE UNIQUE INDEX notice_once ON notifications(user,event);
   CREATE INDEX notice_feed ON notifications(user,seen,id);
   ALTER TABLE cases ADD COLUMN post INTEGER REFERENCES discussions;
   ALTER TABLE cases ADD COLUMN post_revision INTEGER;
   ALTER TABLE cases ADD COLUMN hidden_post INTEGER DEFAULT 0;
   PRAGMA user_version=3;
  `)
  for(const b of all('SELECT id,live,draft FROM books')){
   const live=JSON.parse(b.live),draft=JSON.parse(b.draft)
   if(live){live.chapters=chapterKeys(live.chapters);delete live.rating}
   draft.chapters=chapterKeys(draft.chapters,live?.chapters)
   delete draft.rating
   run('UPDATE books SET live=?,draft=? WHERE id=?',live?JSON.stringify(live):null,JSON.stringify(draft),b.id)
  }
 })
}

export function sampleDiscussions({one,run}){
 const names=['Полина Демина','Максим Рощин','Ася Сомова','Лев Губин','Марина Руднева','Вера Котова']
 const readers=names.map(n=>run("INSERT INTO users(name,role) VALUES(?,'reader')",n).lastInsertRowid)
 const notes=[
 'У этой сказки чудесная деталь: забытому имени нужна пустая рамка. Прочитала в два захода, чтобы заметить все подсказки.',
 'После последней строчки захотелось испечь лимонный пирог. Лёгкая история на один вечер.',
 'Редкий случай, когда город сам становится свидетелем. Больше всего запомнился красный свет в переулке.',
 'Короткая зарисовка о том, что остаётся в памяти. Очень точно написан финал.',
 'Поразило, как много можно рассказать о семье через один старый атлас.',
 'Последние строки заставили вернуться к первому абзацу и взглянуть на дом с другого берега.',
 'С первых строчек слышно море. Особенно понравилось, как обычные вещи в доме смотрителя постепенно складываются в семейную историю.',
 'Развязку я не угадал. Отличная короткая история для дороги.',
 'Мне понравилась эта тихая встреча, хотя хотелось побыть с героями подольше.',
 'Шкатулка с семейными тайнами в миниатюре. Буду ждать новых рассказов.',
 'Кот в роли первого читателя совершенно очарователен.',
 'Сначала читала про звёзды, а в конце думала о доме. Красивый образ моря над головой.'
 ]
 for(const [index,body] of notes.entries()){
  const book=index+1
  for(let i=0;i<6;i++){
   const text=i===0?body:book===7&&i===1?'Понравился ритм: гудок парома, чайник, шелест бумаги. Я бы с удовольствием прочитал ещё одну главу о самом острове.':book===7&&i===2?'Тот самый узел на канате сказал мне больше, чем могла бы сказать целая страница диалога.':''
   run("INSERT INTO discussions(book,user,body,score,spoiler,created) VALUES(?,?,?,?,?,datetime('now',?))",book,readers[i],text,i===1||i===index%5+1?4:5,+(i===2&&book===7),'-'+(i+1)+' days')
  }
 }
 const key=JSON.parse(one('SELECT live FROM books WHERE id=7').live).chapters[0].key
 run("INSERT INTO discussions(book,user,chapter,body,created) VALUES(7,?,?,?,datetime('now','-2 hours'))",readers[2],key,'А вы бы открыли ящик в первый же день? Я точно не выдержала бы до вечера.')
}
