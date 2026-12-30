import stops from './stops.js'
const $=id=>document.getElementById(id)
export function catalogue({plan,visit,focus}){
 const dialog=$('library'),search=$('find'),category=$('kindFilter'),area=$('areaFilter'),grid=$('cards')
 const all=Object.entries(stops)
 for(const [select,field] of [[category,'category'],[area,'area']]){
  for(const v of [...new Set(all.map(([,s])=>s[field]))].sort())select.add(new Option(v,v))
 }
 function update(){
  const terms=search.value.toLowerCase().trim().split(/\s+/)
  grid.replaceChildren()
  const notes=plan().street||[]
  for(const [k,s] of all){
   if(category.value&&category.value!==s.category||area.value&&area.value!==s.area)continue
   const here=notes.filter(n=>n.id===k)
   const content=[k,s.area,s.name,s.design,s.category,s.detail,...here.map(n=>n.type+' '+n.text)].join(' ').toLowerCase()
   if(!terms.every(t=>content.includes(t)))continue
   const card=document.createElement('div');card.className='card'
   const preview=document.createElement('button');preview.className='preview';preview.title='Open '+s.name
   const photo=new Image();photo.loading='lazy';photo.src='cards/'+k+'.jpg';photo.alt=s.design
   preview.append(photo)
   const badge=document.createElement('span');badge.textContent=k+'  /  '+s.category;preview.append(badge)
   const name=document.createElement('strong');name.textContent=s.design
   const site=document.createElement('small');site.textContent=s.area+' · '+s.name
   const detail=document.createElement('p');detail.textContent=s.detail
   const actions=document.createElement('div');actions.className='row'
   function button(text,fn){
    const b=document.createElement('button');b.textContent=text;b.onclick=()=>{dialog.close();fn()};actions.append(b);return b
   }
   const go=button('Street ↗',()=>visit(k));go.className='gold';preview.onclick=go.onclick
   button('2D',()=>focus(k,false));button('3D',()=>focus(k,true))
   card.append(preview,site,name,detail,actions)
   for(const note of here){
    const n=document.createElement('button');n.className='jumpNote';n.textContent=note.type+' · '+note.text
    n.onclick=()=>{dialog.close();visit(k,note)};card.append(n)
   }
   grid.append(card)
  }
  $('matchCount').textContent=grid.childElementCount+' / '+all.length+' viewpoints'
  if(!grid.childElementCount)grid.textContent='No matching viewpoints. Try fewer words or clear the filters.'
  grid.scrollTop=0
 }
 $('browse').onclick=()=>{update();dialog.showModal();if(innerWidth>760)search.focus()}
 $('clearFilters').onclick=()=>{category.value=area.value=search.value='';update()}
 $('hideLibrary').onclick=()=>dialog.close()
 search.oninput=category.onchange=area.onchange=update
}
