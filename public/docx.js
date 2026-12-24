import {t as tr} from './locale.js'
// Read only the main story of a DOCX in the browser. Never resolve external resources.
const ensure=(ok,message=tr("Файл DOCX повреждён или использует неподдерживаемый формат"))=>{if(!ok)throw Error(message)}
async function mainPart(file){
 ensure(file.size<=25*1024*1024,tr("DOCX должен быть не больше 25 МБ"))
 const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer)
 const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true)
 let end=bytes.length-22
 while(end>=0&&end>=bytes.length-65557&&u32(end)!==0x06054b50)end--
 ensure(end>=0&&end>=bytes.length-65557&&u16(end+10)<5000)
 let offset=u32(end+16),start,size,format,unpacked
 const decoder=new TextDecoder('utf-8',{fatal:true})
 for(let i=0;i<u16(end+10);i++){
  ensure(u32(offset)===0x02014b50)
  const len=u16(offset+28),path=decoder.decode(bytes.slice(offset+46,offset+46+len))
  if(path==='word/document.xml'){
   const local=u32(offset+42)
   ensure(start===undefined&&u32(local)===0x04034b50&&!(u16(offset+8)&1))
   start=local+30+u16(local+26)+u16(local+28)
   size=u32(offset+20);unpacked=u32(offset+24);format=u16(offset+10)
   ensure(start+size<=bytes.length&&unpacked<=12*1024*1024,tr("Текстовый блок DOCX превышает лимит или повреждён"))
  }
  offset+=46+len+u16(offset+30)+u16(offset+32)
 }
 ensure(start!==undefined&&[0,8].includes(format))
 const slice=bytes.slice(start,start+size)
 if(format===0){ensure(slice.length===unpacked);return decoder.decode(slice)}
 const stream=new Blob([slice]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
 const reader=stream.getReader(),out=new Uint8Array(unpacked)
 let n=0
 for(;;){
  const {done,value}=await reader.read()
  if(done)break
  if(value.length+n>unpacked){await reader.cancel();throw Error(tr("Размер текста не совпадает с данными DOCX"))}
  out.set(value,n);n+=value.length
 }
 ensure(n===unpacked)
 return decoder.decode(out)
}
export async function importDocx(file){
 const xml=await mainPart(file)
 ensure(!/<!DOCTYPE|<!ENTITY/i.test(xml))
 const doc=new DOMParser().parseFromString(xml,'application/xml')
 ensure(!doc.querySelector('parsererror')&&doc.documentElement.localName==='document')
 const ns=doc.documentElement.namespaceURI
 const tags=(el,tag)=>Array.from(el.getElementsByTagNameNS(ns,tag))
 const chapters=[]
 let current=null
 for(const p of tags(doc,'p')){
  const text=tags(p,'t').map(n=>n.textContent).join('').trim()
  if(!text)continue
  const style=tags(p,'pStyle')[0]?.getAttributeNS(ns,'val')||''
  if((/^(Heading\s*1|Заголовок\s*1|1)$/i.test(style)||/^глава\s+\d+\b/i.test(text))&&text.length<=160){
   current={title:text,text:''};chapters.push(current)
   continue
  }
  if(!current){current={title:tr("Начало"),text:''};chapters.push(current)}
  current.text+=(current.text?'\n':'')+text
  ensure(current.text.length<=300000,tr("Одна глава длиннее 300 000 символов. Разделите текст заголовками первого уровня."))
 }
 ensure(chapters.length&&chapters.length<=100,tr("Ожидается от 1 до 100 глав с текстом"))
 return {chapters,images:tags(doc,'drawing').length,notes:tags(doc,'footnoteReference').length}
}
