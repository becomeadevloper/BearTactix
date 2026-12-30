import Map from 'ol/Map.js'
import View from 'ol/View.js'
import Overlay from 'ol/Overlay.js'
import TileLayer from 'ol/layer/Tile.js'


import XYZ from 'ol/source/XYZ.js'
import TileGrid from 'ol/tilegrid/TileGrid.js'
import Projection from 'ol/proj/Projection.js'
import {defaults} from 'ol/interaction/defaults.js'
import {Plane,MapPin,Layers,Minus,Plus,Scan,Maximize,TriangleAlert,Copy,Ruler,Grid2X2,Menu,CircleHelp,MousePointer2,LocateFixed} from 'lucide'
import heights from './height.js'
import {Mountain,Globe2} from 'lucide'
const el=id=>document.getElementById(id)
const ydata=new Int16Array(Uint8Array.from(atob(heights),s=>s.charCodeAt(0)).buffer)
const extent=[-512,-960,1536,1088], ridge=[512,-64,768,192], airport=[-100,-100,100,100], compound=[640,64,704,128],hangar=[-96,32,-32,96]
const inside=(p,e)=>p && p[0]>=e[0]&&p[1]>=e[1]&&p[0]<=e[2]&&p[1]<=e[3]
const heightsCache=new globalThis.Map(),pending=new Set(),absent=new Set()
window.BermudaGrid=(key,bytes)=>{
 heightsCache.set(key,new Int16Array(Uint8Array.from(atob(bytes),s=>s.charCodeAt(0)).buffer))
 if(heightsCache.size>40)heightsCache.delete(heightsCache.keys().next().value)
 document.dispatchEvent(new Event("heightready"))
}
let heightDelay,lastKey
function heightAt(p){
 const col=Math.min(15,Math.max(0,Math.floor((p[0]+512)/128))),row=Math.min(15,Math.max(0,Math.floor((1088-p[1])/128)))
 const id=col+'-'+row
 if(heightsCache.has(id)){
  const x=Math.min(255,Math.max(0,Math.floor((p[0]+512-col*128)*2))),z=Math.min(255,Math.max(0,Math.floor((1088-p[1]-row*128)*2)))
  const v=heightsCache.get(id)[z*256+x]
  if(v!==-32768)return v/100
 }
 if(!heightsCache.has(id)&&!pending.has(id)&&!absent.has(id)&&lastKey!==id){
  clearTimeout(heightDelay);lastKey=id
  heightDelay=setTimeout(()=>{
   pending.add(id)
   const script=document.createElement('script')
   script.src='data/heights/'+id+'.js'
   script.onload=()=>{pending.delete(id);script.remove()}
   script.onerror=()=>{absent.add(id);pending.delete(id);script.remove()}
   document.body.append(script);lastKey=null
  },100)
 }
 const [off,width,cell,box]=inside(p,ridge)?[512*512,512,.5,ridge]:inside(p,airport)?[2*512*512,400,.5,airport]:[0,512,4,extent]
 const i=Math.min(width-1,Math.floor((p[0]-box[0])/cell)),j=Math.min(width-1,Math.floor((box[3]-p[1])/cell))
 const val=ydata[off+width*j+i]
 return val===-32768||val===undefined?NaN:val/100
}
const region={landmarks:[{x:640,z:64,name:'Mountain sector',span:282},{x:672,z:96,name:'Hilltop compound',span:72},{x:0,z:0,name:'Airport',span:222},{x:-64,z:64,name:'Central Hangar',span:72}]}
const projection=new Projection({code:'LOCAL-MAP-1',units:'m',extent})
const dim=()=>[el('map').clientWidth,el('map').clientHeight]
const resolutions=Array.from({length:9},(_,i)=>8/2**i)
const sources=[]

function layer(bounds,start,end,qa=false){
 const grid=new TileGrid({extent:bounds,minZoom:start,origin:[-512,1088],tileSize:256,resolutions:resolutions.slice(0,end+1)})
 const source=new XYZ({projection,tileGrid:grid,wrapX:false,transition:qa?0:135,interpolate:!qa,url:qa?'data/quality/{z}/{x}/{y}.png':'data/tiles/{z}/{x}/{y}.webp'})
 sources.push(source)
 return new TileLayer({source,extent:bounds,visible:!qa,cacheSize:innerWidth<=820?96:256,preload:start||qa?0:1,maxResolution:start ? .05 : 16})
}
const layers=[extent,compound,hangar].map((e,n)=>layer(e,n?8:0,n?8:7))
const masks=[extent,compound,hangar].map((e,n)=>layer(e,n?8:0,n?8:7,true))

const view=new View({projection,extent,showFullExtent:true,smoothExtentConstraint:true,enableRotation:false,maxResolution:8,minResolution:1/64,center:[512,64],resolution:2048/Math.min(...dim())})
const map=new Map({target:'map',view,layers:[...layers,...masks],controls:[],interactions:defaults({altShiftDragRotate:false,pinchRotate:false,doubleClickZoom:false})})
export {map,view,extent,inside,heightAt,heightsCache,region,masks,sources,ydata,dim}
