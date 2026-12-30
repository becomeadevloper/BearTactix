// Shared local X/Z (metres). Positive Z points up on the unrotated map.
export const clip=(n,min,max)=>Math.min(max,Math.max(min,n))
export const rad=Math.PI/180
export function camera(x,z,y,res,width,height,yaw,tilt,gain){
 const c=Math.cos(yaw*rad),s=Math.sin(yaw*rad),t=Math.sin(tilt*rad),b=Math.cos(tilt*rad)
 function project(X,Z,Y){
  const u=X-x,v=Z-z
  return [width/2+(u*c-v*s)/res,height/2-((u*s+v*c)*b+(Y-y)*gain*t)/res]
 }
 function inverse(px,py,Y){
  const u=(px-width/2)*res,v=((height/2-py)*res-(Y-y)*gain*t)/b
  return [x+c*u+s*v,z-s*u+c*v]
 }
 return {x,z,y,res,width,height,c,s,t,b,gain,project,inverse}
}
// The surface is continuous inside each triangle. Retain no-data separately.
export function field(overview,cache){
 const coarse=(i,j)=>overview[clip(j,0,511)*512+clip(i,0,511)]
 // Fill gaps in the display mesh only. Never let no-data draw a raised wall at Y=0.
 const gaps=new Map()
 function fallback(i,j){
  const key=j*514+i
  if(gaps.has(key))return gaps.get(key)
  let sum=0,total=0
  for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]]){
   for(let d=1;d<=12;d++){
    const h=coarse(i+u*d,j+v*d)
    if(h!==-32768){sum+=h/d;total+=1/d;break}
   }
  }
  const answer=total?sum/total/100:0
  gaps.set(key,answer);return answer
 }
 function fine(i,j){
  i=clip(i,0,4095);j=clip(j,0,4095)
  return cache.get((i>>8)+'-'+(j>>8))?.[(j&255)*256+(i&255)]??-32768
 }
 function sample(x,z,detail){
  const u=x+512,v=1088-z
  const scale=detail?2:.25,read=detail?fine:coarse
  const a=u*scale-.5,b=v*scale-.5,i=Math.floor(a),j=Math.floor(b),f=a-i,g=b-j
  const p=read(i,j),q=read(i+1,j),r=read(i,j+1),w=read(i+1,j+1)
  if(Math.min(p,q,r,w)===-32768){
   if(detail)return sample(x,z,false)
   const h=coarse(Math.round(a),Math.round(b))
   return h===-32768?fallback(Math.round(a),Math.round(b)):h/100
  }
  return ((1-g)*(p+f*(q-p))+g*(r+f*(w-r)))/100
 }
 return {sample,fine,coarse}
}
export function grid(tile,n,sample){
 const data=new Float32Array((n+1)**2*3)
 for(let j=0,k=0;j<=n;j++)for(let i=0;i<=n;i++){
  data[k++]=i/n;data[k++]=j/n
  data[k++]=sample(tile.x+i/n*tile.size,tile.z-j/n*tile.size)
 }
 return data
}
export function triangle(data,n,u,v){
 const a=clip(u*n,0,n),b=clip(v*n,0,n),i=Math.min(n-1,Math.floor(a)),j=Math.min(n-1,Math.floor(b))
 const k=3*(j*(n+1)+i)+2,r=3*(n+1)
 const f=a-i,g=b-j
 return f+g<=1?data[k]*(1-f-g)+data[k+3]*f+data[k+r]*g:
   data[k+r+3]*(f+g-1)+data[k+3]*(1-g)+data[k+r]*(1-f)
}
export function indices(n){
 const data=new Uint16Array(n*n*6)
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
  const a=j*(n+1)+i,b=a+n+1
  data[k++]=a;data[k++]=b;data[k++]=a+1;data[k++]=a+1;data[k++]=b;data[k++]=b+1
 }
 return data
}
