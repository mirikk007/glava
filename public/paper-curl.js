// Clip the lifted part of the sheet along the perpendicular bisector of
// the original corner and its dragged position. The reverse face is its
// reflection across that line, with a small bow along the two free edges.
function foldPath(width,height,nx,ny,offset,bow){
 const distance=([x,y])=>x*nx+y*ny-offset
 const corners=[[0,0],[width,0],[width,height],[0,height]]
 const points=[]
 for(let i=0;i<4;i++){
  const a=corners[i],b=corners[(i+1)%4]
  const da=distance(a),db=distance(b)
  if(da>=0)points.push(a)
  if((da<0)!==(db<0)){
   const t=da/(da-db)
   points.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])
  }
 }
 let path='M'+points[0].join(' ')
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length]
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
  if(length>1&&Math.max(distance(a),distance(b))>1){
   const bend=Math.min(bow/length,.075)
   path+=' Q'+[(a[0]+b[0])/2-dy*bend,(a[1]+b[1])/2+dx*bend,...b].join(' ')
  }else path+=' L'+b.join(' ')
 }
 return 'path("'+path+' Z")'
}

function createLeaf(sheet,flow,target,side,vertical){
 const leaf=document.createElement('div')
 leaf.className='turn-leaf'
 leaf.inert=true
 leaf.setAttribute('aria-hidden','true')
 leaf.innerHTML='<div class="curl-reveal"></div><div class="curl-shadow"><div class="curl-back"></div></div>'
 const reveal=leaf.firstChild,back=leaf.lastChild.firstChild
 const rect=flow.getBoundingClientRect(),box=sheet.getBoundingClientRect()
 const w=sheet.clientWidth,h=sheet.clientHeight
 function copy(parent,left){
  const layer=flow.cloneNode(true)
  Object.assign(layer.style,{position:'absolute',left:(rect.left-box.left-sheet.clientLeft)+'px',
   top:(rect.top-box.top-sheet.clientTop)+'px',width:rect.width+'px',height:rect.height+'px'})
  if(left===undefined){
   const heading=document.createElement('h1')
   heading.textContent=target.title
   layer.replaceChildren(heading)
  }
  parent.append(layer)
  return layer
 }
 const next=copy(reveal,target.left)
 const ink=copy(back,flow.scrollLeft)
 sheet.append(leaf)
 next.scrollLeft=target.left??0
 ink.scrollLeft=flow.scrollLeft
 sheet.classList.add('curling')
 const x=side>0?w:0,y=vertical>0?h:0
 function draw(travel,lift){
  const dx=Math.min(2*w,Math.max(1,travel))
  // Constrain the tip to the radius of the bound edge.
  const arc=Math.sin(Math.PI*dx/(2*w))
  const dy=Math.min(Math.sqrt(dx*(2*w-dx)),Math.max(lift,Math.min(h*.28,dx*.58)*arc**.35))
  const length=Math.hypot(dx,dy),nx=side*dx/length,ny=vertical*dy/length
  const offset=x*nx+y*ny-length/2
  reveal.style.clipPath=foldPath(w,h,nx,ny,offset,0)
  back.style.clipPath=foldPath(w,h,nx,ny,offset,Math.min(24,length*.095)*arc**.4)
  back.style.transform='matrix('+[1-2*nx*nx,-2*nx*ny,-2*nx*ny,1-2*ny*ny,2*offset*nx,2*offset*ny].join(',')+')'
  leaf.style.setProperty('--fold-angle',Math.atan2(nx,-ny)+'rad')
  leaf.style.setProperty('--fold-pos','calc(50% + '+(offset-(nx*w+ny*h)/2)+'px)')
  leaf.style.setProperty('--roll',Math.min(86,w*.13,length*.23)+'px')
  leaf.style.setProperty('--shade',Math.min(1,length/70,(2*w-dx)/70))
 }
 return {draw,remove(){leaf.remove();sheet.classList.remove('curling')}}
}

export function paperCurl(sheet,flow,{signal,reduced,describe,commit}){
 let pointer=null,leaf=null,frame=0,pending=0
 const handles=[]
 for(const side of [-1,1]){
  for(const vertical of [-1,1]){
   const handle=document.createElement('span')
   handle.className='paper-corner '+(side>0?'right':'left')+' '+(vertical>0?'bottom':'top')
   handle.dataset.side=side
   handle.dataset.vertical=vertical
   handle.setAttribute('aria-hidden','true')
   sheet.append(handle)
   handles.push(handle)
  }
 }
 function refresh(){
  for(const handle of handles)handle.hidden=!describe(Number(handle.dataset.side))
 }
 function reset(){
  cancelAnimationFrame(frame)
  frame=0
  pending=0
  leaf?.remove()
  leaf=null
  const id=pointer?.id
  pointer=null
  if(id!=null&&sheet.hasPointerCapture(id))sheet.releasePointerCapture(id)
 }
 function finish(){
  const delta=pending
  reset()
  if(delta)commit(delta)
 }
 function prepare(delta,vertical){
  const target=describe(delta)
  if(!target)return false
  if(!reduced.matches)leaf=createLeaf(sheet,flow,target,Math.sign(delta),vertical)
  return true
 }
 function settle(delta,travel=0,lift=0){
  pending=delta
  if(!leaf||reduced.matches){finish();return}
  const width=sheet.clientWidth,end=delta?2*width:0
  const start=performance.now()
  const duration=delta?Math.max(220,510*(1-travel/(2*width))):240
  function tick(now){
   const t=Math.min(1,Math.max(0,(now-start)/duration))
   if(t>=1){finish();return}
   const ease=travel?1-(1-t)**2:t*t*(3-2*t)
   const curve=delta?Math.sin(Math.PI*ease)*Math.min(width*.27,240):0
   leaf.draw(travel+(end-travel)*ease,lift*(1-ease)+curve)
   frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
 }
 function turn(delta,vertical=1){
  if(pointer||!delta)return
  finish()
  if(prepare(delta,vertical))settle(delta)
 }
 function down(e){
  if(!e.isPrimary){if(pointer)reset();return}
  if(e.button!==0||!sheet.classList.contains('paged')||sheet.classList.contains('privacy-cover'))return
  const corner=e.target.closest('.paper-corner')
  if(!corner&&(e.pointerType==='mouse'||!flow.contains(e.target)))return
  finish()
  if(corner)e.preventDefault()
  const rect=sheet.getBoundingClientRect()
  pointer={id:e.pointerId,x:e.clientX,y:e.clientY,side:Number(corner?.dataset.side)||0,
   vertical:Number(corner?.dataset.vertical)||(e.clientY<rect.top+rect.height/2?-1:1),
   corner:!!corner,moving:false,travel:0,lift:0,last:e.timeStamp,speed:0}
  sheet.setPointerCapture(e.pointerId)
 }
 function move(e){
  const p=pointer
  if(!p||e.pointerId!==p.id)return
  const dx=p.x-e.clientX,dy=p.y-e.clientY
  if(!p.moving){
   if(Math.hypot(dx,dy)<5)return
   if(!p.corner&&Math.abs(dx)<Math.abs(dy)*1.3){reset();return}
   p.side ||= Math.sign(dx)
   if(!prepare(p.side,p.vertical)){reset();return}
   p.moving=true
  }
  const distance=Math.max(0,dx*p.side)
  if(e.timeStamp>p.last)p.speed=(distance-p.travel)/(e.timeStamp-p.last)
  p.last=e.timeStamp
  p.travel=distance
  p.lift=Math.max(0,dy*p.vertical)
  if(leaf&&!frame)frame=requestAnimationFrame(()=>{
   frame=0
   leaf.draw(p.travel,p.lift)
  })
 }
 function up(e){
  const p=pointer
  if(!p||e.pointerId!==p.id)return
  if(!p.moving||Math.abs((p.x-e.clientX)*p.side-p.travel)>1)move(e)
  if(!pointer)return
  pointer=null
  cancelAnimationFrame(frame)
  frame=0
  if(!p.moving){
   if(p.corner)turn(p.side,p.vertical)
   return
  }
  const flick=e.timeStamp-p.last<100&&p.speed>.48&&p.travel>36
  const threshold=p.corner?sheet.clientWidth*.28:Math.min(80,sheet.clientWidth*.2)
  settle(p.travel>=threshold||flick?p.side:0,p.travel,p.lift)
 }
 function cancel(e){
  if(!pointer||e.pointerId!=null&&pointer.id!==e.pointerId)return
  reset()
 }
 sheet.addEventListener('pointerdown',down,{signal})
 sheet.addEventListener('pointermove',move,{signal})
 sheet.addEventListener('pointerup',up,{signal})
 sheet.addEventListener('pointercancel',cancel,{signal})
 sheet.addEventListener('lostpointercapture',cancel,{signal})
 window.addEventListener('blur',()=>{if(pointer)reset()},{signal})
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&pointer)reset()},{signal})
 reduced.addEventListener('change',finish,{signal})
 signal.addEventListener('abort',reset,{once:true})
 return {turn,refresh,reset,finish}
}
