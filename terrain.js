import {camera,field,clip,triangle} from './relief.js'
import {renderer} from './renderer.js'
import {textures} from './textures.js'
import {ydata,view,dim,inside,extent} from './atlas.js'
import {request} from './surface.js'
const fineSite=(x,y)=>x>=144&&x<152&&y>=120&&y<128||x>=52&&x<60&&y>=124&&y<132
function visible(cam,x,z,size,min=-40,max=160){
 // Project the bounding prism onto horizontal, vertical and ground-axis planes.
 const [a,b]=cam.project(x+size/2,z-size/2,cam.y)
 const pad=size*(Math.abs(cam.s)+Math.abs(cam.c))*.5/cam.res+1
 return a+pad>=0&&a-pad<=cam.width&&b+pad*cam.b+(cam.y-min)*cam.gain*cam.t/cam.res>=0
  &&b-pad*cam.b-(max-cam.y)*cam.gain*cam.t/cam.res<=cam.height
}
function cover(cam,level){
 const list=[]
 function visit(l,i,j){
  const size=2048/2**l,x=i*size-512,z=1088-j*size
  if(!visible(cam,x,z,size))return
  if(l===level){
   list.push({x,z,size,i,j,id:l+'/'+i+'/'+j,d:Math.hypot(x+size/2-cam.x,z-size/2-cam.z)})
  }else for(let a=0;a<2;a++)for(let b=0;b<2;b++)visit(l+1,i*2+a,j*2+b)
 }
 visit(0,0,0)
 return list.sort((a,b)=>a.d-b.d)
}
export function scene(canvas,refresh,error){
 const gpu=renderer(canvas,refresh),stream=textures(gpu,refresh,error)
 let heights=new Map(),h=field(ydata,heights),cam,level=-1,tiles=[],signature='',epoch=0,waiting=false,active=false
 const orbit={yaw:0,tilt:46,gain:1}
 const ranges=new Map()
 function inFrame(t){
  // Conservative bounds of all vertices on the current half-metre mesh.
  if(!ranges.has(t.id)){
   let lo=Infinity,hi=-Infinity
   for(let a=0;a<=t.size*2;a++)for(let b=0;b<=t.size*2;b++){
    const y=sample(t.x+a*.5,t.z-b*.5)
    lo=Math.min(lo,y);hi=Math.max(hi,y)
   }
   if(ranges.size>5000)ranges.clear()
   ranges.set(t.id,[lo-1,hi+1])
  }
  return visible(cam,t.x,t.z,t.size,...ranges.get(t.id))
 }
 function grids(cam){
  // A stable working set follows the pivot. Rotation alone never rebuilds grids.
  const ids=[],i=clip(Math.floor((cam.x+512)/128),0,15),j=clip(Math.floor((1088-cam.z)/128),0,15)
  const radius=cam.res<.09&&cam.gain<=1.25&&cam.b>.65?1:2
  if(cam.res<=.56){
   for(let u=Math.max(0,i-radius);u<=Math.min(15,i+radius);u++)for(let v=Math.max(0,j-radius);v<=Math.min(15,j+radius);v++)
    ids.push(u+'-'+v)
  }
  const sig=ids.sort().join(',')
  if(signature===sig)return
  signature=sig;const ticket=++epoch
  waiting=true
  Promise.all(ids.map(async id=>[id,heights.get(id)||await request(id)])).then(pairs=>{
   if(ticket!==epoch)return
   waiting=false;heights=new Map(pairs.filter(x=>x[1]));h=field(ydata,heights)
   ranges.clear();gpu.prune();refresh()
  })
 }
 const sample=(x,z)=>h.sample(x,z,heights.size>0)
 function height(x,z){
  const size=2048/2**level,i=clip(Math.floor((x+512)/size),0,2**level-1),j=clip(Math.floor((1088-z)/size),0,2**level-1)
  const mesh=gpu.meshes.get(level+'/'+i+'/'+j)
  return mesh?triangle(mesh.data,mesh.n,(x+512)/size-i,(1088-z)/size-j):sample(x,z)
 }
 const pixel=([x,z])=>cam.project(x,z,height(x,z))
 function pick(a,b){
  // Trace from the viewer towards the furthest surface. Refine the first crossing.
  if(!cam)return null
  if(!cam.t){const p=cam.inverse(a,b,0);return inside(p,extent)?p:null}
  let last=null
  const step=Math.min(2,Math.max(.065,.24*cam.b/(cam.t*cam.gain)))
  for(let y=160;y>=-40;y-=step){
   const p=cam.inverse(a,b,y)
   if(!inside(p,extent)){last=null;continue}
   if(y>=height(...p)){last=y;continue}
   if(last==null)continue
   let low=y,high=last
   for(let k=0;k<16;k++){
    const mid=(low+high)/2,q=cam.inverse(a,b,mid)
    if(mid<height(...q))low=mid;else high=mid
   }
   return cam.inverse(a,b,(low+high)/2)
  }
  return null
 }
 function render(options){
  const [x,z]=view.getCenter(),r=view.getResolution(),[w,d]=dim()
  if(!w||!d)return
  const make=y=>camera(x,z,y,r,w,d,orbit.yaw,orbit.tilt,orbit.gain)
  cam=make(sample(x,z));grids(cam)
  let l=clip(Math.ceil(Math.log2(8/r)-.12),0,8)
  if(l===8&&!cover(cam,8).some(t=>fineSite(t.i,t.j)))l=7
  const limit=(innerWidth<850?85:210)/(options.Quality?2:1)
  const subdivisions=[128,128,128,64,64,128,64,32,16]
  // Use exactly the same diagonal and vertex spacing for the orbit pivot.
  do{
   const step=2048/2**l/subdivisions[l],a=(x+512)/step,b=(1088-z)/step
   const u=Math.floor(a)*step-512,v=1088-Math.floor(b)*step
   const f=a-Math.floor(a),g=b-Math.floor(b)
   cam=make(f+g<=1?sample(u,v)*(1-f-g)+sample(u+step,v)*f+sample(u,v-step)*g:
    sample(u+step,v-step)*(f+g-1)+sample(u+step,v)*(1-g)+sample(u,v-step)*(1-f))
   tiles=cover(cam,l)
   if(l>=6)tiles=tiles.filter(inFrame)
   if(tiles.length<=limit||l===0)break
   l--
  }while(true)
  if(l!==level){gpu.prune();level=l}
  const n=subdivisions[level]
  const keep=new Set(tiles.map(t=>t.id))
  gpu.prune(keep)
  const keys=new Set(['0/0/0'])
  function ref(t,z){
   const size=2**(level-z),i=Math.floor(t.i/size),j=Math.floor(t.j/size)
   return {id:z+'/'+i+'/'+j,crop:[(t.i%size)/size,(t.j%size)/size,1/size]}
  }
  for(const t of tiles){
   const wanted=level===8&&!fineSite(t.i,t.j)?7:level
   t.main=ref(t,wanted);t.low=ref(t,Math.max(0,wanted-2))
   keys.add(t.low.id)
  }
  for(const t of tiles){keys.add(t.main.id);if(options.Quality)keys.add('q'+t.main.id)}
  stream.stream(keys)
  gpu.begin(cam,n,options)
  for(const t of tiles){
   const tex=[t.main,t.low].find(v=>gpu.textures.has(v.id))||ref(t,0)
   gpu.draw(t,n,sample,tex.id,tex.crop,options.Quality?'q'+t.main.id:null)
  }
 }
 function reading([x,z]){
  const q=h.fine(Math.floor((x+512)*2),Math.floor((1088-z)*2))
  if(q!==-32768)return (q/100).toFixed(1)+' · 0.5m'
  const a=h.coarse(Math.floor((x+512)/4),Math.floor((1088-z)/4))
  return a===-32768?'— · gap':(a/100).toFixed(1)+' · 4m'
 }
 function stats(){
  return {level,tiles:tiles.length,ready:tiles.filter(t=>gpu.textures.has(t.main.id)).length,
   textures:gpu.textures.size,grids:heights.size,busy:stream.busy+Number(waiting),errors:stream.errors,
   triangles:[...gpu.meshes.values()].reduce((a,m)=>a+m.n*m.n*2,0)}
 }
 function release(){
  active=false;epoch++;signature='';waiting=false;stream.stop();heights.clear();ranges.clear();tiles=[];cam=null
 }
 return {orbit,render,pixel,pick,height,reading,stats,gpu,release,get cam(){return cam},
  get active(){return active},start(){active=true;stream.start()}}
}
