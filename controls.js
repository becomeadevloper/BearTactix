import {scene} from './terrain.js'
import {view,map,masks,dim,extent,region} from './atlas.js'
import {clip} from './relief.js'
import {clamp} from './plans.js'
const $=id=>document.getElementById(id)
export function terrainControls(actions){
 const canvas=$('terrain'),pointer=new Map()
 let terrain=null,gesture,orbitDrag=false,frame=0
 const active=()=>!!terrain?.active
 function repaint(){
  if(active()&&!frame)frame=requestAnimationFrame(()=>{frame=0;if(active())actions.draw()})
 }
 function setOrbit(changes){
  if(!active())return
  const a=Object.assign(terrain.orbit,changes)
  a.yaw=((a.yaw%360)+360)%360;a.tilt=clip(a.tilt,0,70);a.gain=clip(a.gain,.5,3)
  $('needle').style.transform='rotate('+(-a.yaw)+'deg)'
  $('bearing').textContent=Math.round(a.yaw)%360+'°'
  $('pitch').value=a.tilt;$('pitchOut').textContent=Math.round(a.tilt)+'°'
  $('gain').value=a.gain;$('gainOut').textContent=a.gain.toFixed(1)+'×'
  repaint()
 }
 function switchTo(on){
  if(on===active())return
  if(on){
   try{terrain??=scene(canvas,repaint,actions.toast)}catch(e){actions.toast(e.message);return}
   terrain.start()
   setOrbit({})
  }else terrain.release()
  actions.cancel()
  pointer.clear();gesture=null
  canvas.hidden=!on;$('helm').hidden=!on;$('surfaceNote').hidden=!on
  document.body.classList.toggle('scene3',on)
  for(const [k,name] of [[true,'three'],[false,'two']]){
   $(name).classList.toggle('active',on===k);$(name).setAttribute('aria-pressed',String(on===k))
  }
  // Keep OpenLayers view state and size live but stop hidden texture requests.
  for(const layer of map.getLayers().getArray())layer.setVisible(!on&&(!masks.includes(layer)||actions.visible.Quality))
  map.updateSize();map.render();actions.position(view.getCenter());actions.refreshTerrain()
  if(on){actions.draw();canvas.focus({preventScroll:true})}
 }
 $('three').onclick=()=>switchTo(true);$('two').onclick=()=>switchTo(false)
 $('pitch').oninput=e=>setOrbit({tilt:+e.target.value})
 $('gain').oninput=e=>setOrbit({gain:+e.target.value})
 $('north').onclick=()=>setOrbit({yaw:0})
 $('defaultCam').onclick=()=>setOrbit({yaw:0,tilt:46,gain:1})
 $('orbitDrag').onclick=()=>{orbitDrag=!orbitDrag;$('orbitDrag').classList.toggle('active',orbitDrag);$('orbitDrag').setAttribute('aria-pressed',String(orbitDrag))}
 $('tools').addEventListener('click',()=>{if(orbitDrag)$('orbitDrag').click()})
 $('camDetails').onclick=()=>$('helm').classList.toggle('expanded')
 for(const sign of [-1,1])$('turn'+(sign<0?'L':'R')).onclick=()=>setOrbit({yaw:terrain.orbit.yaw+15*sign})
 const point=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]}
 const pinch=()=>{
  const [[x,y],[u,v]]=[...pointer.values()]
  return {d:Math.max(3,Math.hypot(x-u,y-v)),a:Math.atan2(y-v,x-u),y:(y+v)/2}
 }
 function zoom(r){view.cancelAnimations();view.setResolution(clip(r,1/64,8))}
 canvas.oncontextmenu=e=>e.preventDefault()
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(view.getResolution()*Math.exp(clip(e.deltaY*(e.deltaMode?16:1)*.0017,-.7,.7)))},{passive:false})
 canvas.onpointerdown=e=>{
  if(!terrain?.cam)return
  const p=point(e)
  pointer.set(e.pointerId,p);canvas.setPointerCapture(e.pointerId)
  view.cancelAnimations()
  if(pointer.size>1){
   actions.cancel()
   gesture={multi:pinch(),...terrain.orbit,r:view.getResolution()};return
  }
  const orbit=e.button===2||e.shiftKey||orbitDrag
  const handle=!orbit&&actions.hit(p)
  gesture={p,center:view.getCenter(),orbit,handle,...terrain.orbit,cam:terrain.cam}
 }
 canvas.onpointermove=e=>{
  if(!terrain?.cam)return
  const p=point(e)
  if(!gesture||!pointer.has(e.pointerId)){
   const q=terrain.pick(...p)
   if(q)actions.hover(q)
   return
  }
  pointer.set(e.pointerId,p)
  const m=gesture
  if(m.multi){
   if(pointer.size>=2){
    const n=pinch()
    setOrbit({yaw:m.yaw-(n.a-m.multi.a)*180/Math.PI,tilt:m.tilt+(n.y-m.multi.y)*.25})
    zoom(m.r*m.multi.d/n.d)
   }
   return
  }
  const dx=p[0]-m.p[0],dy=p[1]-m.p[1]
  if(Math.hypot(dx,dy)<3&&!m.moved)return
  m.moved=true
  if(m.handle){
   const q=terrain.pick(...p)
   if(q)actions.drag(q)
  }else if(m.orbit)setOrbit({yaw:m.yaw-dx*.32,tilt:m.tilt+dy*.25})
  else{
   const cam=m.cam
   const [x,z]=cam.inverse(cam.width/2-dx,cam.height/2-dy,cam.y)
   view.setCenter(clamp([x,z]))
  }
 }
 canvas.onpointerup=e=>{
  const m=gesture;pointer.delete(e.pointerId)
  if(!m)return
  if(!m.multi){
   if(m.handle)actions.drop()
   else if(!m.moved&&!m.orbit){const q=terrain.pick(...point(e));if(q)actions.click(q)}
  }
  if(!pointer.size)gesture=null
 }
 canvas.onpointercancel=()=>{actions.cancel();gesture=null;pointer.clear()}
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault();if(active())switchTo(false)
  terrain=null;actions.toast('Graphics context lost. Returned to 2D.')
 })
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||document.querySelector('dialog[open]')||e.target.matches('input,select,textarea'))return
  if(e.key.toLowerCase()==='t')switchTo(!active())
  if(active()&&['[',']'].includes(e.key))setOrbit({yaw:terrain.orbit.yaw+(e.key==='['?-15:15)})
 })
 return {active,repaint,switchTo,setOrbit,get terrain(){return terrain},
  render(){
   terrain.render(actions.visible)
   const stat=terrain.stats()
   if(!stat.busy&&$('lod').textContent.includes('/'))actions.position(view.getCenter())
   $('lod').textContent=stat.ready===stat.tiles?'L'+stat.level:'L'+stat.level+' · '+stat.ready+'/'+stat.tiles
   $('density').textContent=stat.grids?'Mixed 0.5 / 4 m':'4 m grid'
  }}
}
