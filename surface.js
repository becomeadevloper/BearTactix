import {map,view,ydata,heightsCache} from './atlas.js'
const image=document.createElement('canvas')
image.width=image.height=512
const g=image.getContext('2d'),raster=g.createImageData(512,512)
for(let i=0;i<512**2;i++){
 const h=ydata[i]
 if(h===-32768)continue
 const t=Math.min(1,Math.max(0,h/9000))
 raster.data.set([255*t,175-70*t,220*(1-t),142],i*4)
}
g.putImageData(raster,0,0)
export function relief(ctx){
 const [x,y]=map.getPixelFromCoordinate([-512,1088]),width=2048/view.getResolution()
 ctx.drawImage(image,x,y,width,width)
}
const loading=new Map()
export function request(id){
 if(heightsCache.has(id))return Promise.resolve(heightsCache.get(id))
 if(!loading.has(id))loading.set(id,new Promise(resolve=>{
  const script=document.createElement('script')
  script.onload=script.onerror=()=>{resolve(heightsCache.get(id));script.remove();loading.delete(id)}
  script.src='data/heights/'+id+'.js';document.body.append(script)
 }))
 return loading.get(id)
}
export async function profile([a,b],eye){
 const meters=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.max(1,Math.ceil(meters*2))
 const points=Array.from({length:n+1},(_,i)=>{
  let x=Math.min(4095,Math.floor((a[0]+512+(b[0]-a[0])*i/n)*2)),z=Math.min(4095,Math.floor((1088-a[1]+(a[1]-b[1])*i/n)*2))
  return [Math.floor(x/256)+'-'+Math.floor(z/256),(z%256)*256+x%256]
 })
 const grids=new Map()
 await Promise.all([...new Set(points.map(x=>x[0]))].map(async id=>grids.set(id,await request(id))))
 const values=points.map(([id,i])=>{const v=grids.get(id)?.[i];return v==null||v===-32768?NaN:v/100})
 const real=values.filter(Number.isFinite)
 if(!real.length)return '<p>No measured surface on this line.</p>'
 const lo=Math.min(...real),hi=Math.max(...real),range=Math.max(1,hi+eye-lo)
 const y=h=>(92-84*(h-lo)/range).toFixed(2)
 let path='',pen=false,blocked=false
 values.forEach((h,i)=>{
  if(!Number.isFinite(h)){pen=false;return}
  path+=(pen?'L':'M')+(i*360/n).toFixed(2)+' '+y(h);pen=true
  if(h>values[0]+eye+(values[n]-values[0])*i/n)blocked=true
 })
 const missing=real.length!==values.length
 const sight=!eye?'':missing?'Unknown · missing heights':blocked?'Possible obstruction':'No sampled obstruction'
 return '<b>'+meters.toFixed(1)+' m · '+lo.toFixed(1)+' to '+hi.toFixed(1)+' m Y</b><svg viewBox="0 0 360 100"><path d="'+path+'" fill="none" stroke="#55ddce" stroke-width="2"/>'+(eye&&!missing?'<line x1="0" x2="360" y1="'+y(values[0]+eye)+'" y2="'+y(values[n]+eye)+'" stroke="#f7bd54" stroke-width="2"/>':'')+'</svg><strong>'+sight+'</strong><p>'+(missing?'Gaps in measured surface. ':'')+(eye?'Estimate at +'+eye+' m on both ends. ':'')+'First hits can include roofs or props. Thin walls, terrain between samples and foliage can be missed.</p>'
}
