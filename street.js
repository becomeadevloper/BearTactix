import {sphere,basis,clamp,deg} from './sphere.js'
import {view,map} from './atlas.js'
import stops from './stops.js'
import {catalogue} from './catalogue.js'
const $=id=>document.getElementById(id),items=Object.entries(stops)
const wrap=x=>(x%360+360)%360
const bearing=(a,b)=>wrap(Math.atan2(b.x-a.x,b.z-a.z)/deg)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const colors={Callout:'#ffd275',Danger:'#ff6a78',Cover:'#77e6d0',Entry:'#bda5ff'}
export function connectStreet(api){
 const root=$('street'),canvas=$('sphere'),mini=$('localMap'),ctx=mini.getContext('2d')
 const pointers=new Map(),directions={},pins={},buttons={}
 let gpu,current='A',cam,sequence=0,show=false,loaded=false,mark=false,pan,prior,frame=0,labels=[],width
 const loc=()=>stops[current]
 const reset=()=>({yaw:loc().yaw,pitch:0,fov:innerWidth<600?66:90})
 for(const [k,s] of items){
  directions[k]=s.yaw
  let pin=document.createElement('button');pin.title='Street · '+s.name;pin.innerHTML='<b></b>'+k
  pin.onclick=()=>open(k);pins[k]=pin;$('pins').append(pin)
  const b=document.createElement('button');b.onclick=()=>open(k)
  b.title=s.name;buttons[k]=b;$('steps').append(b)
 }
 function mapPins(pixel,enabled,used=[]){ 
  const [w,h]=map.getSize()||[innerWidth,innerHeight]
  $('pins').hidden=show||!enabled
  if(show||!enabled)return
  // Reserve the squad hit areas first so a nearby camera never steals a drag.
  for(const [k,s] of [[current,loc()],...items.filter(v=>v[0]!==current)]){
   const pin=pins[k]
   pin.classList.toggle('current',current===k)
   const [x,y]=pixel([s.x,s.z]),a=directions[k]*deg
   pin.hidden=!(x>=0&&x<=w&&y>=0&&y<=h)||used.some(([u,v])=>Math.hypot(u-x,v-y)<34)
   if(pin.hidden)continue
   used.push([x,y])
   const [u,v]=pixel([s.x+4*Math.sin(a),s.z+4*Math.cos(a)])
   pin.style.left=x+'px';pin.style.top=y+'px'
   pin.firstChild.style.transform='rotate('+Math.atan2(u-x,y-v)+'rad)'
  }
 }
 // This inset uses original Phase 6A tiles, north up.
 const back=document.createElement('canvas');back.width=440;back.height=300
 let size=64
 const xy=s=>[220+(s.x-loc().x)*300/size,150+(loc().z-s.z)*300/size]
 function base(){
  const token=sequence
  size=loc().area==='Airport'?64:256
  const level=size===64?5:3
  const i0=Math.floor((loc().x+512)/size),j0=Math.floor((1088-loc().z)/size)
  back.getContext('2d').clearRect(0,0,440,300)
  for(let i=i0-1;i<=i0+1;i++)for(let j=j0-1;j<=j0+1;j++){
   if(i<0||j<0||i>=2**level||j>=2**level)continue
   const im=new Image(),[x,y]=xy({x:-512+i*size,z:1088-j*size})
   im.onload=()=>{if(token!==sequence)return;back.getContext('2d').drawImage(im,Math.round(x),Math.round(y),300,300);schedule()}
   im.src='data/tiles/'+level+'/'+i+'/'+j+'.webp'
  }
 }
 function inset(){
  ctx.clearRect(0,0,440,300);ctx.drawImage(back,0,0)
  const [x,y]=xy(loc()),a=(cam.yaw-90)*deg,h=cam.fov*deg/2
  ctx.beginPath();ctx.moveTo(x,y);ctx.arc(x,y,150,a-h,a+h);ctx.closePath()
  ctx.fillStyle='#ffce6677';ctx.fill();ctx.strokeStyle='#ffcf66';ctx.lineWidth=2;ctx.stroke()
  for(const [k,s] of items){
   const [u,v]=xy(s)
   ctx.beginPath();ctx.arc(u,v,21,0,Math.PI*2);ctx.fillStyle=k===current?'#ffc35c':'#71e3d3';ctx.fill()
   ctx.lineWidth=4;ctx.strokeStyle='#10191e';ctx.stroke()
   ctx.fillStyle='#111';ctx.font='bold 17px Inter';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(k,u,v)
  }
 }
 mini.onclick=e=>{
  const r=mini.getBoundingClientRect()
  for(const [k,s] of items){
   const [x,y]=xy(s)
   if(Math.hypot(x-e.offsetX*440/r.width,y-e.offsetY*300/r.height)<34)return open(k)
  }
 }
 function toggle(value){
  mark=value;root.classList.toggle('mark',value);$('pinIt').textContent=value?'Tap a point…':'+ Callout'
 }
 function annotate(q,index=-1){
  toggle(false)
  const old=api.plan().street?.[index]
  api.modal('View '+current+' · Directional note','<p>Anchored to this image only. No distance or ground position is inferred.</p><label>Label<input id="noteText" required maxlength="56"></label><label>Type<select id="noteKind">'+Object.keys(colors).map(k=>'<option>'+k+'</option>').join('')+'</select></label>'+(old?'<button id="eraseNote" type="button">Delete callout</button>':''),()=>{
   const text=$('noteText').value.trim()
   if(!text)return false
   const note={id:current,text,type:$('noteKind').value,yaw:q.yaw,pitch:q.pitch}
   api.change(s=>{s.street??=[];if(old)s.street[index]=note;else s.street.push(note)})
  })
  if(old){
   $('noteText').value=old.text;$('noteKind').value=old.type
   $('eraseNote').onclick=()=>{api.change(s=>s.street.splice(index,1));document.querySelector('dialog').close()}
  }
  $('noteText').focus()
 }
 function sync(){
  if(!show)return
  const tags=$('tags');tags.replaceChildren();labels=[]
  const add=(q,str,fn,tint)=>{
   const b=document.createElement('button');b.textContent=str;b.onclick=fn;b.hidden=true
   if(tint)b.style.setProperty('--tag',tint)
   else b.className='hop'
   tags.append(b);labels.push({q,b})
  }
  for(const [k,s] of items){
   const active=k===current,d=distance(loc(),s)
   buttons[k].hidden=!active&&!loc().links.includes(k)
   if(buttons[k].hidden)continue
   buttons[k].title=s.area+' · '+s.name+' (camera jump only)'
   buttons[k].innerHTML=k+' <span class="long">'+s.short+'</span>'+(active?'':'<span>'+d.toFixed(0)+' m</span>')
   buttons[k].classList.toggle('active',active)
   if(!active&&d<140)add({yaw:bearing(loc(),s),pitch:-9},'↗ '+k+' · '+s.short,()=>open(k))
  }
  const notes=api.plan().street||[]
  notes.forEach((n,i)=>{if(n.id===current)add(n,n.type+' · '+n.text,()=>annotate(n,i),colors[n.type])})
  schedule()
 }
 function draw(){
  if(!show||!loaded)return
  const b=gpu.draw(cam)
  if(!b)return
  directions[current]=cam.yaw
  $('heading').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(cam.yaw/45)%8]+' '+(Math.round(cam.yaw)%360)+'°'
  $('lens').textContent='FOV '+Math.round(cam.fov)+'°'
  inset()
  for(const {q,b:el} of labels){
   const p=b.screen(q);el.hidden=!p||p[0]<0||p[1]<0||p[0]>canvas.clientWidth||p[1]>canvas.clientHeight
   if(!el.hidden){el.style.left=p[0]+'px';el.style.top=p[1]+'px'}
  }
 }
 function schedule(){if(show&&!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
 function look(yaw,pitch,fov){
  cam={yaw:wrap(yaw),pitch:clamp(pitch,-90,90),fov:clamp(fov,32,115)};schedule()
 }
 function fail(){if(!show)return;$('loading').textContent='Image unavailable. Choose a viewpoint or exit.'}
 window.airportFrame=async(key,bytes)=>{
  if(!show||key!==current)return
  const seq=sequence
  try{
   const img=new Image();img.src='data:image/webp;base64,'+bytes;await img.decode()
   if(!show||seq!==sequence)return
   width=gpu.upload(img);img.src='';loaded=true;canvas.style.visibility='visible';$('loading').textContent='';sync()
  }catch(e){if(seq===sequence)fail()}
 }
 function open(key){
  if(show&&key===current&&loaded)return
  if(!show){
   try{gpu??=sphere(canvas)}catch(e){api.toast('Street requires WebGL 2. Enable hardware acceleration.');return}
   prior=api.scene.active();api.scene.switchTo(false);api.cancel()
   show=true;root.hidden=false;document.body.classList.add('walk')
   $('streetMode').classList.add('active');$('streetMode').setAttribute('aria-pressed','true')
   $('two').setAttribute('aria-pressed','false')
  }
  sequence++;loaded=false;current=key;toggle(false);base();pointers.clear();gpu.dispose();$('tags').replaceChildren()
  const s=loc();cam={...reset(),yaw:directions[key]}
  $('regionName').textContent='BERMUDA  /  '+s.area.toUpperCase()
  $('siteName').textContent=key+'  /  '+s.name
  $('sitePos').textContent='X '+s.x+'   Z '+s.z+'   Eye Y '+s.y.toFixed(2)+' m'
  $('loading').textContent='Opening view '+key+'…';canvas.style.visibility='hidden'
  sync();inset()
  const node=document.createElement('script');node.src='street/'+key+'.js'
  node.onload=()=>node.remove();node.onerror=()=>{node.remove();if(key===current)fail()};document.head.append(node)
 }
 function close(three=prior){
  if(!show)return
  sequence++;show=loaded=false;gpu.dispose();toggle(false);root.hidden=true
  document.body.classList.remove('walk');$('streetMode').classList.remove('active');$('streetMode').setAttribute('aria-pressed','false')
  $('two').setAttribute('aria-pressed',String(!three))
  map.updateSize();view.cancelAnimations()
  view.setResolution(Math.min(.23,Math.max(.10,60/map.getSize()[0])))
  view.setCenter([loc().x,loc().z]);api.scene.switchTo(three);map.render()
 }
 catalogue({plan:api.plan,visit(k,n){
  directions[k]=n?.yaw??stops[k].yaw;open(k)
  look(directions[k],n?.pitch??0,reset().fov)
 },focus(k,three){
  current=k
  if(show)close(three)
  else{
   api.cancel();view.cancelAnimations();view.setCenter([loc().x,loc().z])
   view.setResolution(.24);api.scene.switchTo(three);map.render()
  }
 }})
 $('streetMode').onclick=()=>show?close():open(current)
 $('exitStreet').onclick=()=>close()
 for(const id of ['two','three','strategy','present','menu'])$(id).addEventListener('click',()=>{if(show)close(id==='three')},true)
 $('pinIt').onclick=()=>toggle(!mark)
 $('recenter').onclick=()=>{cam=reset();schedule()}
 const zoom=f=>look(cam.yaw,cam.pitch,cam.fov*f)
 $('wider').onclick=()=>zoom(1.2);$('tighter').onclick=()=>zoom(1/1.2)
 canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(e.deltaY*.0017,-.3,.3)))}
 const span=()=>{const [a,b]=pointers.values();return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]))}
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
  pan={x:e.clientX,y:e.clientY,...cam,d:pointers.size>1?span():0,moved:false}
 }
 canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId))return
  pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pan.d){if(pointers.size>1)look(cam.yaw,cam.pitch,pan.fov*pan.d/span());return}
  const dx=e.clientX-pan.x,dy=e.clientY-pan.y
  if(Math.hypot(dx,dy)<3&&!pan.moved)return
  pan.moved=true
  look(pan.yaw-dx*pan.fov/canvas.clientWidth,pan.pitch+dy*pan.fov/canvas.clientWidth,pan.fov)
 }
 canvas.onpointerup=e=>{
  pointers.delete(e.pointerId)
  if(mark&&pan&&!pan.moved&&!pan.d)annotate(basis(cam,canvas.clientWidth,canvas.clientHeight).look(e.offsetX,e.offsetY))
 }
 canvas.onpointercancel=()=>pointers.clear()
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();close(false);gpu=null})
 new ResizeObserver(schedule).observe(canvas)
 document.addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]')||e.target.matches('input,textarea,select')||e.ctrlKey||e.metaKey)return
  const k=e.key.toLowerCase()
  if(k==='j'&&!show){open(current);return}
  if(!show)return
  e.stopImmediatePropagation()
  if(k==='escape'||k==='j')close()
  if(k==='t')close(true)
  if(k.startsWith('arrow')){e.preventDefault();look(cam.yaw+({arrowleft:-5,arrowright:5}[k]||0),cam.pitch+({arrowup:5,arrowdown:-5}[k]||0),cam.fov)}
 },true)
 return {open,close,sync,look,mapPins,get active(){return show},get state(){return {current,loaded,width,...cam}},get gl(){return gpu?.g}}
}
