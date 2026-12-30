export function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
export function total(pts){return pts.slice(1).reduce((sum,p,i)=>sum+distance(p,pts[i]),0)}
export function category(type){
 if(['Location','Building','Compound'].includes(type))return 'Locations'
 return type==='Route'?'Routes':type==='Zone'?'Zone':'Drawings'
}
export function paint(ctx,pixel,res,label,o,handles=false,preview=false){
 const pts=o.pts.map(pixel),[a,b]=pts,k=o.type,c=o.color
 if(!a)return
 ctx.save();ctx.strokeStyle=c;ctx.fillStyle=c+'33';ctx.lineWidth=3;ctx.lineJoin='round';ctx.lineCap='round'
 if(preview||k==='Route'||k==='Zone')ctx.setLineDash([9,6])
 ctx.beginPath();ctx.moveTo(...a)
 if(['Circle','Danger','Zone'].includes(k)&&b){
  const radius=distance(...o.pts)
  ctx.beginPath()
  let top=[a[0],a[1]-distance(a,b)]
  if(pixel.terrain){
   top=a
   for(let i=0;i<=180;i++){
    const t=i*Math.PI/90,q=pixel([o.pts[0][0]+radius*Math.cos(t),o.pts[0][1]+radius*Math.sin(t)])
    if(q[1]<top[1])top=q
    ctx.lineTo(...q)
   }
   ctx.closePath()
  }else ctx.arc(...a,distance(a,b),0,Math.PI*2)
  ctx.fill();ctx.stroke();ctx.beginPath()
  label(k+' · '+Math.round(radius)+' m',...top,c)
 }else{
  for(let i=1;i<pts.length+(pixel.terrain&&k==='Polygon'?1:0);i++){
   const p=o.pts[i-1],q=o.pts[i%pts.length]
   if(pixel.terrain){
    const steps=Math.min(160,Math.ceil(distance(p,q)/Math.max(.5,res*5)))
    for(let j=1;j<steps;j++)ctx.lineTo(...pixel([p[0]+(q[0]-p[0])*j/steps,p[1]+(q[1]-p[1])*j/steps]))
   }
   ctx.lineTo(...pts[i%pts.length])
  }
  if(k==='Polygon'){ctx.closePath();ctx.fill()}
 }
 ctx.stroke();ctx.setLineDash([])
 if(k==='Arrow'&&b){
  let t=Math.atan2(b[1]-a[1],b[0]-a[0])
  ctx.beginPath();ctx.moveTo(...b)
  for(let i of [-.48,.48])ctx.lineTo(b[0]-17*Math.cos(t+i),b[1]-17*Math.sin(t+i))
  ctx.fillStyle=c;ctx.fill()
 }
 if(k==='Route'||k==='Line'||k==='Sight'||k==='Profile'){
  let last=pts.at(-1);label(o.name+' · '+total(o.pts).toFixed(1)+' m',last[0],last[1]-25,c)
 }else if(category(k)==='Locations'||(o.name!==k&&k!=='Zone'))label(o.name,a[0],a[1]-24,c)
 if(handles||preview||['Locations','Routes','Zone'].includes(category(k)))pts.forEach(([x,y],i)=>{
  if(k==='Zone'&&i===1)return
  ctx.beginPath();ctx.arc(x,y,k==='Route'?10:6,0,2*Math.PI);ctx.fillStyle=c;ctx.fill();ctx.strokeStyle='#101418';ctx.lineWidth=2;ctx.stroke()
  if(k==='Route'){ctx.fillStyle='#111';ctx.font='bold 11px Mono';ctx.textBaseline='middle';ctx.textAlign='center';ctx.fillText(i+1,x,y)}
 })
 ctx.restore()
}
