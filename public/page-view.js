import {t as tr,t} from './locale.js'
import {paperCurl} from './paper-curl.js'
import {$,go,icon} from './ui.js'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const gap=32
let mode=localStorage.getItem('glava.readMode')==='scroll'?'scroll':'book'

export function modePicker(){
 return `<div class="mode-picker" role="group" aria-label="${t('Режим чтения')}">
 ${[['book',tr("Книга"),'BookOpen'],['scroll',tr("Прокрутка"),'ScrollText']].map(([key,label,glyph])=>
  `<button type="button" data-mode="${key}" aria-pressed="${mode===key}">${icon(glyph,17)}${t(label)}</button>`
 ).join('')}</div>`
}

export function pageControls(){
 return `<div class="page-controls">
 <button type="button" class="round" data-turn="prev" aria-label="${t('Предыдущая страница')}">${icon('ChevronLeft')}</button>
 <label>${t('Страница')} <input id="page-number" type="number" inputmode="numeric" min="1" step="1" required>
 <span id="page-count"></span></label>
 <button type="button" class="round" data-turn="next" aria-label="${t('Следующая страница')}">${icon('ChevronRight')}</button></div>`
}

// Measure actual browser columns so line breaks follow the chosen font and viewport.
export function mountPages(book,chapter,initial,save){
 const sheet=$('.readingtext')
 const flow=sheet.querySelector('.page-flow')
 const number=$('#page-number')
 const controls=$('.page-controls')
 const top=$('.readtop')
 const scan=book.edition==='scan'
 const chapterCount=book.chapters.length
 const events=new AbortController()
 const {signal}=events
 let page=0,count=1,stride=0,backward=false
 const previewEnd=sheet.querySelector('.purchase-prompt')
 const isBook=()=>mode==='book'
 const endOfText=()=>Math.max(0,Math.ceil(flow.getBoundingClientRect().bottom+scrollY-innerHeight))
 const position=()=>{
  if(isBook())return count>1?page/(count-1):Number(chapter===chapterCount-1&&!sheet.hasAttribute('data-sample'))
  const end=endOfText()
  if(end<=1)return Number(chapter===chapterCount-1&&!sheet.hasAttribute('data-sample'))
  return scrollY>=end-1?1:Math.max(0,scrollY/end)
 }
 const displayNumber=()=>scan?chapter+1:page+1
 const moveChapter=target=>{
  if(target<0||target>=chapterCount)return
  backward=target<chapter
  go('read/'+book.id+'/'+target)
 }
 function describe(delta){
  if(!isBook()||!Number.isInteger(delta)||!delta)return null
  const target=page+delta
  if(target>=0&&target<count)return {left:target*stride}
  const destination=chapter+(scan?delta:Math.sign(delta))
  if(destination<0||destination>=chapterCount||delta>0&&previewEnd)return null
  return {title:book.chapters[destination]}
 }
 function commit(delta){
  const target=page+delta
  if(target<0||target>=count){
   moveChapter(chapter+(scan?delta:Math.sign(delta)))
   return
  }
  page=target
  update()
  scrollTo(0,0)
  save()
 }
 const curl=paperCurl(sheet,flow,{signal,reduced,describe,commit})
 function update(){
  curl.refresh()
  const fraction=scan?(chapter+1)/chapterCount:(page+1)/count
  sheet.style.setProperty('--page-fraction',fraction)
  sheet.querySelector('.chapter-track').hidden=!isBook()||!scan&&count===1
  const last=page===count-1
  flow.scrollLeft=page*stride
  number.max=scan?chapterCount:count
  number.value=displayNumber()
  $('#page-count').textContent='/ '+number.max
  controls.querySelector('[data-turn=prev]').disabled=page===0&&chapter===0
  controls.querySelector('[data-turn=next]').disabled=last&&(chapter+1>=chapterCount||!!previewEnd)
  controls.hidden=!isBook()||!scan&&count===1
  if(previewEnd)previewEnd.hidden=!last
  sheet.querySelector('.chapter-forward')?.toggleAttribute('hidden',!last)
  sheet.querySelector('.chapter-back').hidden=page>0||isBook()&&count>1
  sheet.querySelector('.readbottom').hidden=isBook()&&(!last||scan&&chapter+1<chapterCount&&!previewEnd)
 }
 function layout(offset){
  curl.reset()
  sheet.classList.toggle('paged',isBook())
  sheet.style.setProperty('--reader-bar',top.offsetHeight+'px')
  flow.style.columnGap=gap+'px'
  stride=parseFloat(getComputedStyle(flow).width)+gap
  count=isBook()&&!scan?Math.max(1,Math.round((flow.scrollWidth+gap)/stride)):1
  page=Math.round(Math.max(0,Math.min(offset,1))*(count-1))
  update()
 }
 function jump(){
  const value=number.valueAsNumber
  if(!number.validity.valid){number.value=displayNumber();return}
  curl.finish()
  number.value=displayNumber()
  if(scan&&value>book.previewPages&&sheet.hasAttribute('data-sample'))moveChapter(value-1)
  else curl.turn(value-displayNumber())
 }
 number.addEventListener('change',jump)
 number.addEventListener('keydown',e=>{
  if(e.key==='Enter'){e.preventDefault();number.blur()}
 })
 sheet.querySelector('.readbottom').addEventListener('click',e=>{
  const link=e.target.closest('a')
  if(!link?.hash.startsWith('#read/')||!isBook()||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return
  e.preventDefault()
  curl.turn(link.closest('.chapter-back')?-1:1)
 })
 controls.addEventListener('click',e=>{
  const button=e.target.closest('button')
  if(button&&!button.disabled)curl.turn(button.dataset.turn==='prev'?-1:1)
 })
 top.querySelector('.mode-picker').addEventListener('click',e=>{
  const key=e.target.closest('button')?.dataset.mode
  if(!key||mode===key)return
  const offset=position()
  mode=key
  localStorage.setItem('glava.readMode',mode)
  for(const button of top.querySelectorAll('[data-mode]'))button.setAttribute('aria-pressed',button.dataset.mode===mode)
  layout(offset)
  scrollTo(0,isBook()?0:offset*endOfText())
  save()
 })
 window.addEventListener('keydown',e=>{
  if(!isBook()||e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||$('#modal').open||
   e.target.closest('input,select,textarea,[contenteditable]')||sheet.getBoundingClientRect().bottom<top.offsetHeight)return
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
   e.preventDefault()
   curl.turn(e.key==='ArrowLeft'?-1:1)
  }
 },{signal})
 layout(initial)
 if(!isBook())scrollTo(0,initial*endOfText())
 const observer=new ResizeObserver(()=>layout(position()))
 observer.observe(top)
 observer.observe(flow)
 return {position,layout,get backward(){return backward},stop(){observer.disconnect();events.abort()}}
}
