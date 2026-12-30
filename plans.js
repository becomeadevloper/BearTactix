import stations from './stops.js'
export const colors=['#f8c15b','#55ddce','#ff8078','#b69aff']
export const types=['Route','Arrow','Line','Polygon','Circle','Danger','Building','Compound','Location','Sight','Profile']
export const clamp=([x,z])=>[Math.max(-512,Math.min(x,1536)),Math.max(-960,Math.min(z,1088))]
export function formation(name,p,gap){
 const pattern={'2:2':[[-1,-.65],[-1,.65],[1,-.65],[1,.65]],'3:1':[[-1,-1],[-1,0],[-1,1],[1,0]],Square:[[-1,-1],[1,-1],[1,1],[-1,1]]}[name]
 const x=Math.max(-512+gap,Math.min(1536-gap,p[0])),z=Math.max(-960+gap,Math.min(1088-gap,p[1]))
 return pattern.map(([a,b])=>[x+gap*a,z+gap*b])
}
export function fresh(name='Bermuda opener'){
 let slots=formation('2:2',[512,64],140)
 return {version:5,name,notes:'',squad:['Atlas','Echo','Rook','Vega'].map((name,i)=>({name,role:['IGL','Scout','Support','Fragger'][i],color:colors[i],p:slots[i]})),items:[],zone:null}
}
export function validate(s){
 const str=v=>typeof v==='string'&&v.length<10001
 const color=v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)
 const point=p=>Array.isArray(p)&&p.length===2&&p.every((v,i)=>Number.isFinite(v)&&v===clamp(p)[i])
 if(!s||s.version!==5||!str(s.name)||!s.name.trim()||!str(s.notes)||!Array.isArray(s.squad)||s.squad.length!==4||!s.squad.every(a=>str(a.name)&&str(a.role)&&color(a.color)&&point(a.p))||!Array.isArray(s.items)||s.items.length>500||!s.items.every(o=>types.includes(o.type)&&str(o.name)&&color(o.color)&&Array.isArray(o.pts)&&o.pts.every(point)&&o.pts.length<=500&&o.pts.length>=(['Location','Building','Compound'].includes(o.type)?1:o.type==='Polygon'?3:2))||!(s.zone===null||(point(s.zone.p)&&Number.isFinite(s.zone.r)&&s.zone.r>0&&s.zone.r<=3000)))throw Error('Invalid Phase 5 strategy')
 if(s.street!==undefined&&(!Array.isArray(s.street)||s.street.length>400||s.street.some(n=>!n||!Object.hasOwn(stations,n.id)||!['Callout','Cover','Entry','Danger'].includes(n.type)||!str(n.text)||!n.text.trim()||n.text.length>56||!Number.isFinite(n.yaw)||!Number.isFinite(n.pitch)||Math.abs(n.pitch)>90||n.yaw<0||n.yaw>=360)))throw Error('Invalid street callouts')
 return s
}
export class Book{
 constructor(){
  this.key='grizzly-bermuda-v5'
  this.all=[fresh()];this.idx=0;this.back=[];this.next=[]
  try{const v=JSON.parse(localStorage.getItem(this.key));if(v?.plans?.length&&v.plans[v.index]){this.all=v.plans.map(validate);this.idx=v.index}}catch{this.failed=true}
 }
 get plan(){return this.all[this.idx]}
 save(){try{localStorage.setItem(this.key,JSON.stringify({plans:this.all,index:this.idx}));this.failed=false}catch{this.failed=true}}
 edit(fn){
  const draft=structuredClone(this.plan);fn(draft);validate(draft)
  this.back.push(this.plan);if(this.back.length>60)this.back.shift()
  this.next=[];this.all[this.idx]=draft;this.save()
 }
 undo(forward=false){const [a,b]=forward?[this.next,this.back]:[this.back,this.next];if(a.length){b.push(this.plan);this.all[this.idx]=a.pop();this.save()}}
 select(i){this.idx=i;this.next=[];this.back=[];this.save()}
 add(s){this.all.push(validate(structuredClone(s)));this.select(this.all.length-1)}
}

