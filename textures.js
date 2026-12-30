// Each script contains up to four unchanged atlas images. No fetch or local server.
export function textures(gpu,refresh,error){
 const active=new Set(),loading=new Set(),bad=new Set()
 let wanted=new Set(),running=true
 window.BermudaImages=pack=>{
  for(const [key,b64] of Object.entries(pack)){
   if(!running||gpu.textures.has(key)||loading.has(key)||!wanted.has(key))continue
   loading.add(key)
   const img=new Image()
   img.src='data:image/'+(key[0]==='q'?'png':'webp')+';base64,'+b64
   img.decode().then(()=>{if(running&&wanted.has(key))gpu.upload(key,img)})
    .catch(()=>{bad.add(key);error('Failed to decode '+key)})
    .finally(()=>{loading.delete(key);refresh()})
  }
 }
 function stream(keys){
  wanted=keys
  for(const k of keys){
   if(gpu.textures.has(k)){
    const t=gpu.textures.get(k);gpu.textures.delete(k);gpu.textures.set(k,t)
    continue
   }
   if(active.size>=6||loading.size>=18||bad.has(k)||loading.has(k))continue
   const [z,x,y]=k.split('/'),group=z+'/'+(x>>1)+'/'+(y>>1)
   if(active.has(group)||bad.has(group))continue
   active.add(group)
   const node=document.createElement('script')
   node.src='data/gpu/'+group+'.js'
   node.onload=node.onerror=e=>{
    if(e.type==='error'){bad.add(group);error('Missing texture pack '+group)}
    active.delete(group);node.remove();refresh()
   }
   document.head.append(node)
  }
  const limit=innerWidth<850?128:320
  for(const k of gpu.textures.keys()){
   if(gpu.textures.size<=limit)break
   if(!keys.has(k))gpu.drop(k)
  }
 }
 return {stream,stop(){running=false;wanted.clear();gpu.clear()},start(){running=true},
 get busy(){return active.size+loading.size},get errors(){return bad.size}}
}
