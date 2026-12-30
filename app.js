import {map,view,extent,inside,heightAt,region,masks,sources,dim} from './atlas.js'
import {Book,fresh,formation,clamp,validate,colors} from './plans.js'
import {Users,Layers,Route,FolderOpen,Mountain,PanelLeft,Undo2,Redo2,MonitorPlay,CircleHelp,ChevronDown,Plus,Minus,Scan,Pencil,LocateFixed,MousePointer2,MapPin,MoveUpRight,Slash,Pentagon,Circle,TriangleAlert,Crosshair,Eye,ChartSpline,Trash2,Save,Download,Upload,Copy,Maximize} from 'lucide'
const icons={Squad:Users,Objects:Route,Layers,Terrain:Mountain,Strategies:FolderOpen,menu:PanelLeft,undo:Undo2,redo:Redo2,present:MonitorPlay,help:CircleHelp,ChevronDown,Plus,Minus,Scan,Pencil,LocateFixed,Pan:MousePointer2,Location:MapPin,Route,Arrow:MoveUpRight,Line:Slash,Polygon:Pentagon,Circle,Danger:TriangleAlert,Zone:Crosshair,Sight:Eye,Profile:ChartSpline,Trash2,Save,Download,Upload,Copy,Maximize}
const $=id=>document.getElementById(id),esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">'+icons[k].map(([tag,props])=>'<'+tag+' '+Object.entries(props).map(([a,v])=>a+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
function button(k,label,fn,cls=''){
 let n=document.createElement('button');n.type='button';n.title=label;n.setAttribute('aria-label',label);n.innerHTML=icon(k);n.onclick=fn;n.className=cls;return n
}
const book=new Book(),plan=()=>book.plan, panel=$('panel'),dialog=document.querySelector('dialog')
const mobile=()=>innerWidth<=850
let tab='Squad',mode='Pan',draft=[],cursor=[512,64],player=-1,color=colors[0],meeting=false,drag=null,timer,selected=-1
const visible={Squad:true,Locations:true,Routes:true,Drawings:true,Zone:true,Grid:false,Quality:false,Elevation:false}
import {terrainControls} from './controls.js'
import {connectStreet} from './street.js'
let scene,street
const pixel=p=>scene?.active()?scene.terrain.pixel(p):map.getPixelFromCoordinate(p),dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const length=pts=>pts.slice(1).reduce((sum,p,i)=>sum+dist(p,pts[i]),0)
const coords=p=>'X '+p[0].toFixed(1)+'   Z '+p[1].toFixed(1)
function toast(s){clearTimeout(timer);$('notice').hidden=false;$('notice').textContent=s;timer=setTimeout(()=>$('notice').hidden=true,3000)}
function fold(v){document.body.classList.toggle('fold',v);requestAnimationFrame(()=>map.updateSize())}
function go(p,r=.22){if(mobile())fold(true);view.cancelAnimations();view.animate({center:p,resolution:r,duration:360})}
function fit(){
 if(scene?.active()){
  const {yaw,tilt}=scene.terrain.orbit,a=yaw*Math.PI/180
  const span=2048*(Math.abs(Math.cos(a))+Math.abs(Math.sin(a)))
  const [w,h]=dim()
  view.animate({center:[512,64],resolution:Math.max(span/w,(span*Math.cos(tilt*Math.PI/180)+170*scene.terrain.orbit.gain)/h)*1.08,duration:300})
 }else view.fit(extent,{duration:300})
}
function change(fn){try{book.edit(fn);refresh()}catch(e){toast(e.message)}}
function refresh(){
 $('strategy').innerHTML=esc(plan().name)+icon('ChevronDown')
 $('saved').textContent=book.failed?'Export to save':'Local draft'
 $('undo').disabled=!book.back.length;$('redo').disabled=!book.next.length
 panel.innerHTML='<h2>'+tab+'</h2>'
 renderers[tab]()
 street?.sync()
 map.render()
}
const add=html=>panel.insertAdjacentHTML('beforeend',html)
function field(label,id,value,type='text'){return '<label>'+label+'<input id="'+id+'" type="'+type+'" value="'+esc(value)+'" maxlength="60" step="any" required></label>'}
function modal(title,body,fn){
 $('content').innerHTML='<h2>'+title+'</h2>'+body+(fn?'<button class="gold full">Apply</button>':'')
 dialog.querySelector('.x').type='button';dialog.querySelector('.x').onclick=()=>dialog.close()
 dialog.querySelector('form').onsubmit=e=>{e.preventDefault();if(fn&&fn()!==false)dialog.close()}
 dialog.showModal()
}
function editPlayer(i){
 const a=plan().squad[i]
 modal('Player '+(i+1),field('Call sign','call',a.name)+field('Role','role',a.role)+field('Color','tint',a.color,'color')+'<div class="row">'+field('X','px',a.p[0],'number')+field('Z','pz',a.p[1],'number')+'</div>',()=>change(s=>s.squad[i]={name:$('call').value,role:$('role').value,color:$('tint').value,p:clamp([+$('px').value,+$('pz').value])}))
}
function squad(){
 add('<span class="label">04 / 04 &nbsp; ROSTER</span>')
 plan().squad.forEach((a,i)=>{
  add('<div class="player"><span class="badge" style="background:'+a.color+'">'+(i+1)+'</span><div class="grow"><strong>'+esc(a.name)+'</strong><small>'+esc(a.role)+'</small></div></div>')
  panel.lastChild.append(button('LocateFixed','Focus '+a.name,()=>go(a.p)),button('Pencil','Edit player '+(i+1),()=>editPlayer(i)))
 })
 add('<h3>Formation</h3><div class="row" id="forms"></div>'+field('Half spread in metres','gap',Math.max(5,Math.round(view.getResolution()*55)),'number')+'<p>Apply at map center. Drag numbered markers for a custom setup or press 1–4 to place a player.</p><hr><h3>Jump to</h3><select id="jump"><option value="">Bermuda landmarks</option>'+region.landmarks.map((a,i)=>'<option value="'+i+'">'+a.name+'</option>').join('')+'</select>')
 for(const name of ['2:2','3:1','Square']){const n=document.createElement('button');n.textContent=name;n.onclick=()=>{const pts=formation(name,view.getCenter(),Math.min(700,Math.max(1,+$('gap').value)));change(s=>s.squad.forEach((a,i)=>a.p=pts[i]));if(mobile())fold(true)};$('forms').append(n)}
 $('jump').onchange=e=>{const a=region.landmarks[e.target.value];if(a)go([a.x,a.z],a.span===72?.043:a.span/Math.min(...dim()))}
}
const renderers={Squad:squad}
function openTab(name){tab=name;fold(false);for(let b of document.querySelectorAll('nav button'))b.classList.toggle('active',b.title===name);refresh()}
function tool(k){
 mode=k;draft=[];selected=-1;player=-1;appendIndex=-1;$('plot').hidden=true
 for(let b of $('tools').children)b.classList.toggle('active',b.title===k)
 $('hint').textContent=k==='Pan'?'':k+' · Click the map'
 if(mobile())fold(true);map.render()
}
const ctx=$('ink').getContext('2d')
const boxes=[]
function label(text,x,y,tint='#fff'){
 ctx.save();ctx.font='600 12px Inter';ctx.textAlign='center';ctx.textBaseline='middle'
 const w=ctx.measureText(text).width+16
 if(scene?.active()&&boxes.length<180){
  const dy=[0,-26,26,-52,52].find(d=>!boxes.some(b=>Math.abs(b.x-x)<(w+b.w)/2+4&&Math.abs(b.y-y-d)<24))
  y+=dy??0;boxes.push({x,y,w})
 }
 const path=new Path2D();path.roundRect(x-w/2,y-11,w,22,5)
 ctx.fillStyle='#10151bef';ctx.fill(path);ctx.fillStyle=tint;ctx.fillText(text,x,y);ctx.restore()
}
function draw(){
 boxes.length=0
 if(scene?.active())scene.render()
 const [w,h]=dim(),d=devicePixelRatio||1,c=ctx.canvas
 if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=w*d;c.height=h*d}
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h)
 const r=view.getResolution(),m=[1,2,5,10,20,50,100,200,500].find(n=>n/r>=38)||500
 $('scale').style.width=m/r+'px';$('scale').textContent=m+' m'
 drawObjects()
 street?.mapPins(pixel,mode==='Pan'&&player<0&&appendIndex<0&&!meeting&&visible.Viewpoints,
  visible.Squad?plan().squad.map((a,i)=>pixel(drag?.kind==='player'&&drag.i===i?drag.p:a.p)):[])
 if(visible.Squad)plan().squad.forEach((a,i)=>{
  const [x,y]=pixel(drag?.kind==='player'&&drag.i===i?drag.p:a.p)
  ctx.beginPath();ctx.arc(x,y,15,0,Math.PI*2);ctx.fillStyle=a.color;ctx.fill();ctx.strokeStyle='#101419';ctx.lineWidth=3;ctx.stroke()
  ctx.fillStyle='#101419';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 14px Mono';ctx.fillText(i+1,x,y)
  const nearby=plan().squad.some((b,j)=>j!==i&&dist(pixel(b.p),[x,y])<55)
  if(!nearby||mobile()&&r>3)label(a.name,x,y+(nearby&&i%2?-29:29),a.color)
 })
}
function position(p){
 cursor=p
 if(scene?.active()){$('pos').textContent=coords(p)+'   Y '+scene.terrain.reading(p);return}
 const h=heightAt(p);$('pos').textContent=coords(p)+'   Y '+(Number.isFinite(h)?h.toFixed(1):'—')
}
document.addEventListener('heightready',()=>position(cursor))
map.on('postrender',draw);map.on('moveend',()=>position(view.getCenter()))
map.on('pointermove',e=>{if(!e.dragging&&inside(e.coordinate,extent)){position(e.coordinate);if(draft.length)map.render()}})
const surface=$('map')
function hit(e){
 const p=Array.isArray(e)?e:map.getEventPixel(e)
 if(visible.Squad)for(let i=3;i>=0;i--)if(dist(p,pixel(plan().squad[i].p))<20)return {kind:'player',i,p:plan().squad[i].p}
 return hitPoint(p)
}
surface.addEventListener('pointerdown',e=>{
 if(meeting||mode!=='Pan'||e.button!==0||player>=0||appendIndex>=0)return
 drag=hit(e)
 if(drag){e.stopPropagation();surface.setPointerCapture(e.pointerId)}
},true)
surface.addEventListener('pointermove',e=>{if(drag){drag.p=clamp(map.getEventCoordinate(e));map.render()}},true)
function drop(){
 if(!drag)return
 const a=drag;drag=null
 if(a.kind==='player')change(s=>s.squad[a.i].p=a.p)
 else movePoint(a)
}
surface.addEventListener('pointerup',drop,true)
surface.addEventListener('pointercancel',()=>{drag=null;map.render()})
map.on('click',e=>clickWorld(e.coordinate))
function clickWorld(point){
 if(meeting)return
 if(!inside(point,extent))return
 const p=point.slice()
 if(player>=0){change(s=>s.squad[player].p=p);tool('Pan')}
 else if(appendIndex>=0){change(s=>s.items[appendIndex].pts.push(p));tool('Pan')}
 else clickPoint(p)
}
function history(forward){tool('Pan');book.undo(forward);refresh()}
function start(){
 for(let k of Object.keys(renderers))document.querySelector('nav').append(button(k,k,()=>openTab(k)))
 for(let k of ['Pan','Location','Route','Arrow','Line','Polygon','Circle','Danger','Zone','Profile','Sight'])$('tools').append(button(k,k,()=>tool(k)))
 for(let [k,fn] of [['Plus',()=>view.setZoom(view.getZoom()+1)],['Minus',()=>view.setZoom(view.getZoom()-1)],['Scan',fit]])$('zoom').append(button(k,k,fn))
 for(const k of ['menu','undo','redo','present','help'])$(k).innerHTML=icon(k)
 $('present').innerHTML+='<span>Present</span>'
 $('menu').onclick=()=>fold(!document.body.classList.contains('fold'))
 $('undo').onclick=()=>history(false);$('redo').onclick=()=>history(true)
 $('strategy').onclick=()=>openTab('Strategies')
 openTab('Squad');if(mobile())fold(true)
 tool('Pan');position(cursor);map.updateSize();fit()
}
import {category,paint} from './geometry.js'
let appendIndex=-1
function drawObjects(){
 const r=view.getResolution(),z=plan().zone
 if(!scene?.active())terrainDraw(r)
 pixel.terrain=scene?.active()
 if(z&&visible.Zone){
  const a=drag?.kind==='zone'?drag.p:z.p
  paint(ctx,pixel,r,label,{type:'Zone',color:'#73d8ff',name:'Zone',pts:[a,[a[0]+z.r,a[1]]]})
 }
 plan().items.forEach((o,i)=>{
  if(!visible[category(o.type)])return
  let pts=o.pts.slice()
  if(drag?.kind==='item'&&drag.i===i)pts[drag.j]=drag.p
  paint(ctx,pixel,r,label,{...o,pts},selected===i)
 })
 if(draft.length)paint(ctx,pixel,r,label,{type:mode,name:mode,color:inkColor(),pts:[...draft,cursor]},true,true)
}
function hitPoint(p){
 if(visible.Zone&&plan().zone&&dist(pixel(plan().zone.p),p)<14)return {kind:'zone',p:plan().zone.p}
 for(let i=plan().items.length-1;i>=0;i--){
  let o=plan().items[i]
  if(!visible[category(o.type)])continue
  const j=o.pts.findIndex(q=>dist(pixel(q),p)<14)
  if(j>=0)return {kind:'item',i,j,p:o.pts[j]}
 }
}
function movePoint(a){
 change(s=>{if(a.kind==='zone')s.zone.p=a.p;else s.items[a.i].pts[a.j]=a.p})
 if(a.kind==='item'){selected=a.i;analyze(plan().items[a.i])}
}
function inkColor(){return mode==='Danger'?'#ff525e':mode==='Zone'?'#73d8ff':color}
function finish(){
 if(!draft.length)return
 if(draft.length<(mode==='Polygon'?3:2)){toast('Add more points first');return}
 const type=mode,pts=draft.slice(),c=inkColor()
 visible[category(type)]=true
 if(type==='Zone')change(s=>s.zone={p:pts[0],r:Math.min(3000,Math.max(1,dist(...pts)))})
 else {
  const name=type==='Route'?'Route '+(1+plan().items.filter(t=>t.type===type).length):type
  change(s=>s.items.push({name,type,color:c,pts}))
 }
 tool('Pan')
 if(type!=='Zone'){selected=plan().items.length-1;analyze(plan().items[selected])}
 if(!mobile())openTab('Objects')
}
function clickPoint(p){
 if(mode==='Pan'){position(p);return}
 if(mode==='Location'){editObject(-1,p);return}
 if(draft.length&&dist(draft.at(-1),p)<.01)return
 draft.push(p);cursor=p
 if(['Route','Polygon'].includes(mode)){
  $('hint').innerHTML=mode+' · '+length(draft).toFixed(1)+' m <button id="step">Back</button><button id="done" class="gold">Finish</button>'
  $('done').onclick=finish;$('step').onclick=()=>{draft.pop();if(!draft.length)tool(mode);else $('hint').firstChild.textContent=mode+' · '+length(draft).toFixed(1)+' m ';map.render()}
 }else if(draft.length===2){finish();return}
 else $('hint').textContent=['Circle','Danger','Zone'].includes(mode)?'Select the radius':'Choose the endpoint'
 map.render()
}
function editObject(i,p){
 const o=i<0?{name:'',type:'Location',pts:[p],color}:plan().items[i]
 const loc=category(o.type)==='Locations'
 modal(i<0?'Name this place':'Edit '+o.type,(loc?'<select id="kind">'+['Location','Building','Compound'].map(k=>'<option '+(k===o.type?'selected':'')+'>'+k+'</option>').join('')+'</select>':'')+field('Name','title',o.name)+field('Color','tint',o.color,'color'),()=>{
  let item={...o,type:loc?$('kind').value:o.type,color:$('tint').value,name:$('title').value}
  visible[category(item.type)]=true
  change(s=>{if(i<0)s.items.push(item);else s.items[i]=item})
  tool('Pan');if(!mobile())openTab('Objects')
 })
}
function objects(){
 add('<div class="row"><button id="newRoute">+ Route</button><button id="newPlace">+ Place</button></div>'+field('Drawing color','color',color,'color')+'<p>Select an object below to show its handles. Drag points in Pan mode.</p>')
 $('newRoute').onclick=()=>tool('Route');$('newPlace').onclick=()=>tool('Location');$('color').oninput=e=>{color=e.target.value;map.render()}
 const z=plan().zone
 add('<h3>Safe zone</h3><button class="full" id="zoneEdit">'+(z?'Edit · '+z.r.toFixed(1)+' m':'Set center and radius')+'</button>')
 $('zoneEdit').onclick=()=>{
  const a=z||{p:view.getCenter(),r:250}
  modal('Manual safe zone','<div class="row">'+field('X','zx',a.p[0],'number')+field('Z','zz',a.p[1],'number')+'</div>'+field('Radius (m)','zr',a.r,'number'),()=>{
   visible.Zone=true;change(s=>s.zone={p:clamp([+$('zx').value,+$('zz').value]),r:Math.min(3000,Math.max(1,+$('zr').value))})
  })
 }
 if(z)panel.append(button('Trash2','Remove zone',()=>change(s=>s.zone=null)))
 add('<h3>Map objects · '+plan().items.length+'</h3>')
 plan().items.forEach((o,i)=>{
  add('<div class="row"><button class="item" style="border-left:3px solid '+o.color+'">'+esc(o.name)+(o.type==='Route'?' · '+length(o.pts).toFixed(0)+' m':'')+'</button></div>')
  const row=panel.lastChild
  row.firstChild.onclick=()=>{
   tool('Pan');selected=i;visible[category(o.type)]=true
   if(o.pts.length===1)go(o.pts[0])
   else {const xs=o.pts.map(p=>p[0]),ys=o.pts.map(p=>p[1]);view.fit([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)],{padding:[90,60,100,60],duration:300,maxZoom:9});if(mobile())fold(true)}
   analyze(o)
  }
  if(o.type==='Route'&&o.pts.length<500)row.append(button('Plus','Append waypoint',()=>{tool('Pan');appendIndex=i;$('hint').textContent='Click the next waypoint'},'small'))
  row.append(button('Pencil','Edit '+o.type,()=>editObject(i),'small'),button('Trash2','Remove '+o.type,()=>{tool('Pan');change(s=>s.items.splice(i,1))},'small'))
 })
}
renderers.Objects=objects
import {profile,relief} from './surface.js'
let eye=1.7,job=0
function terrainDraw(r){
 if(visible.Elevation)relief(ctx)
 if(visible.Grid){
  let step=[5,10,25,50,100,250,500,1000].find(n=>n/r>58)||1000
  const [w,h]=dim(),[x,y]=pixel([0,0]);ctx.strokeStyle='#ffffff55';ctx.lineWidth=1;ctx.beginPath()
  for(let i=x%(step/r);i<w;i+=step/r){ctx.moveTo(i,0);ctx.lineTo(i,h)}
  for(let j=y%(step/r);j<h;j+=step/r){ctx.moveTo(0,j);ctx.lineTo(w,j)}
  ctx.stroke()
 }
}
async function analyze(o){
 if(!o||!['Sight','Profile'].includes(o.type))return
 const id=++job,p=$('plot');p.hidden=false;p.innerHTML='Sampling…'
 let html=await profile(o.pts,o.type==='Sight'?eye:0)
 if(job!==id||p.hidden)return
 p.innerHTML='<button class="x">×</button>'+html
 p.firstChild.onclick=()=>p.hidden=true
}
function toggle(k){
 add('<label><input id="toggle'+k+'" type="checkbox" '+(visible[k]?'checked':'')+'>'+k+'</label>')
 $('toggle'+k).onchange=e=>{visible[k]=e.target.checked;if(k==='Quality')masks.forEach(m=>m.setVisible(!scene.active()&&visible[k]));map.render()}
}
renderers.Layers=()=>{
 Object.keys(visible).forEach(toggle)
 add('<p>Quality · pink uncertain, orange enlarged, blue overview, cyan 4K fallback.</p><p>Elevation · blue low ground to orange high ground. Grid spacing adapts to zoom.</p>')
}
renderers.Terrain=()=>{
 add('<button id="switch3D" class="gold full">'+(scene.active()?'Return to 2D':'Explore in 3D')+'</button><p>T switches views. Right drag or use Orbit to rotate and tilt. Scroll or pinch to zoom. Relief starts at true scale (1×).</p><p>First hits can include roofs, trees and props. The mesh interpolates between samples. Gaps use coarse heights or a flat reference. Overlays remain visible through hills. Use Sight for estimates.</p>')
 $('switch3D').onclick=()=>{scene.switchTo(!scene.active());if(mobile())fold(true);refresh()}
 toggle('Elevation')
 add('<div style="height:8px;background:linear-gradient(90deg,#00afdc,#ff6900)"></div><p>0 m to 90 m · 4 m overview samples</p><hr>'+field('Eye height at both ends (m)','eye',eye,'number')+'<div class="row"><button id="prof">Profile</button><button id="los">Sight</button></div><p>Select two points to sample the first visible surface at half-metre intervals. Buildings and colliders can distort heights. A clear estimate cannot guarantee in-game visibility.</p>')
 $('eye').onchange=e=>eye=Math.max(.1,Math.min(100,+e.target.value))
 $('prof').onclick=()=>tool('Profile');$('los').onclick=()=>tool('Sight')
}
function choose(i){
 tool('Pan');book.select(i);refresh()
 if(meeting)showBar()
}
function backup(){
 const a=document.createElement('a')
 a.download=plan().name.replace(/[^a-z0-9_-]+/gi,'-')+'.json'
 a.href=URL.createObjectURL(new Blob([JSON.stringify(plan(),null,2)],{type:'application/json'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
$('file').onchange=async e=>{
 try{
  const f=e.target.files[0];if(!f)return
  if(f.size>4000000)throw Error('File exceeds 4 MB')
  book.add(validate(JSON.parse(await f.text())));choose(book.idx);toast('Imported as a separate plan')
 }catch{toast('Import failed · check Phase 5 JSON and file size')}
 finally{e.target.value=''}
}
renderers.Strategies=()=>{
 add('<select id="plans">'+book.all.map((s,i)=>'<option value="'+i+'" '+(i===book.idx?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select><div class="row"><button id="newPlan">New</button><button id="clone">Duplicate</button></div>'+field('Strategy name','name',plan().name)+'<label>Coach notes<textarea id="notes" maxlength="10000">'+esc(plan().notes)+'</textarea></label><button id="save" class="gold full">Save locally</button><hr><div class="row"><button id="import">Import</button><button id="export">Export JSON</button></div><p>Plans autosave in this browser. Export a backup before moving this folder or clearing browser data.</p>')
 $('plans').onchange=e=>choose(+e.target.value)
 $('newPlan').onclick=()=>{book.add(fresh('Plan '+(book.all.length+1)));choose(book.idx)}
 $('clone').onclick=()=>{book.add({...plan(),name:plan().name.slice(0,54)+' copy'});choose(book.idx)}
 $('save').onclick=()=>{book.save();refresh();toast(book.failed?'Storage unavailable · export JSON':'Saved locally')}
 for(const [id,k] of [['name','name'],['notes','notes']]){
  $(id).onchange=e=>{
   const v=e.target.value
   if(k==='name'&&!v.trim()){e.target.value=plan().name;return}
   book.edit(s=>s[k]=v)
   $('strategy').innerHTML=esc(plan().name)+icon('ChevronDown')
   $('plans').selectedOptions[0].textContent=plan().name
   $('undo').disabled=false;$('redo').disabled=true
   $('saved').textContent=book.failed?'Export to save':'Local draft'
  }
 }
 $('import').onclick=()=>$('file').click();$('export').onclick=backup
}
function showBar(){
 $('show').innerHTML='<button id="prev" aria-label="Previous plan">‹</button><strong>'+esc(plan().name)+'</strong><button id="next" aria-label="Next plan">›</button><button id="brief">Notes</button><button id="exit">Exit</button>'
 $('prev').onclick=()=>choose((book.idx+book.all.length-1)%book.all.length)
 $('next').onclick=()=>choose((book.idx+1)%book.all.length)
 $('brief').onclick=()=>modal('Coach notes','<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(plan().notes||'No notes yet.')+'</p>')
 $('exit').onclick=present
}
function present(){
 tool('Pan');meeting=!meeting;document.body.classList.toggle('meeting',meeting)
 $('show').hidden=!meeting;if(meeting)showBar()
 requestAnimationFrame(()=>map.updateSize())
}
$('present').onclick=present
$('help').onclick=()=>modal('Command guide','<p>Drag to pan. Scroll or pinch to zoom. In Pan mode drag squad markers and object handles. Select a route or polygon and press Finish after placing points.</p><p>1–4 place squad members · V pan · N name · R route · A arrow · L line · G polygon · C circle · D danger · Z zone · E elevation profile · S sight.</p><p>Enter finishes a route or polygon. Esc cancels. F fits the island. B toggles the panel. P presents. Use ← and → to move through plans.</p><p>Ctrl / Cmd + Z undoes, Shift + Z with the same modifier redoes. Ctrl / Cmd + S saves locally. Export for permanent backups.</p><a href="licenses.txt" target="_blank">Licenses</a>')
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return
 const k=e.key.toLowerCase()
 if(meeting){
  if(k==='escape'||k==='p')present()
  if(k==='arrowright'||k==='arrowleft'){e.preventDefault();$(k==='arrowright'?'next':'prev').click()}
  return
 }
 if(e.metaKey||e.ctrlKey){
  if(['z','s','y'].includes(k)){e.preventDefault();if(k==='s'){book.save();toast(book.failed?'Export to save':'Saved locally')}else history(e.shiftKey||k==='y')}
  return
 }
 if(e.altKey||e.repeat)return
 const modes={v:'Pan',n:'Location',r:'Route',a:'Arrow',l:'Line',g:'Polygon',c:'Circle',d:'Danger',z:'Zone',e:'Profile',s:'Sight',escape:'Pan'}
 if(modes[k])tool(modes[k])
 else if(k==='enter'&&['Route','Polygon'].includes(mode)){e.preventDefault();finish()}
 else if(k==='p')present()
 else if(k==='b')$('menu').click()
 else if(k==='f')fit()
 else if(k==='?')$('help').click()
 else if(/^[1-4]$/.test(k)){tool('Pan');visible.Squad=true;player=+k-1;$('hint').textContent='Place '+plan().squad[player].name}
})
sources.forEach(s=>s.on('tileloaderror',()=>toast('Tile unavailable · verify extracted files')))
let first=true
map.on('rendercomplete',()=>{if(first){first=false;performance.mark('atlas-ready')}})
scene=terrainControls({visible,draw,toast,drop,position,refreshTerrain:()=>{if(tab==='Terrain')refresh()},cancel(){drag=null},
 hit(p){if(!meeting&&mode==='Pan'&&player<0&&appendIndex<0)return drag=hit(p)},
 drag(q){if(drag){drag.p=q;scene.repaint()}},
 click:clickWorld,hover(p){position(p);if(draft.length)scene.repaint()}
})
start()
visible.Viewpoints=true
street=connectStreet({plan,change,scene,modal,toast,cancel:()=>tool('Pan')})
map.render()
if(location.hash==='#diagnostics')window.testAtlas={scene,street,view,plan,visible,go,fit,change,tool,refresh,map}


