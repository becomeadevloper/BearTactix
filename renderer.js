import {indices,grid,triangle} from './relief.js'
const vertex=`#version 300 es
layout(location=0) in vec3 point;
uniform vec3 block,center;
uniform vec4 rot;
uniform vec2 span;
uniform float gain;
out vec2 uv;
out vec3 world;
void main(){
 uv=point.xy;
 world=vec3(block.xy+uv*vec2(block.z,-block.z),point.z);
 vec3 d=world-center;
 vec2 a=vec2(dot(d.xy,vec2(rot.x,-rot.y)),dot(d.xy,rot.yx));
 float up=a.y*rot.w+d.z*gain*rot.z;
 float depth=a.y*rot.z-d.z*gain*rot.w;
 gl_Position=vec4(vec2(a.x,up)*2./span,depth/5000.,1.);
}`
const fragment=`#version 300 es
precision highp float;
uniform sampler2D photo;
uniform sampler2D mask;
uniform int quality;
uniform vec3 crop;
uniform vec2 mode;
in vec2 uv;
in vec3 world;
out vec4 color;
void main(){
 vec3 N=normalize(cross(dFdx(world),dFdy(world)));
 if(N.z<0.) N=-N;
 vec3 c=texture(photo,uv*crop.z+crop.xy).rgb;
 float shade=clamp(.79+.36*dot(N,normalize(vec3(-.55,.49,.75))),.65,1.15);
 c*=shade;
 float f=clamp(world.z/90.,0.,1.);
 c=mix(c,mix(vec3(.0,.69,.86),vec3(1.,.41,0.),f),mode.x*.55);
 if(mode.y>0.){
  vec2 a=abs(fract(world.xy/mode.y+.5)-.5)*mode.y/max(fwidth(world.xy),vec2(.001));
  c=mix(c,vec3(1.),.33*(1.-smoothstep(.1,1.,min(a.x,a.y))));
 }
 if(quality==1){vec4 q=texture(mask,uv*crop.z+crop.xy);c=mix(c,q.rgb,q.a);}
 color=vec4(c,1.);
}`
export function renderer(canvas,refresh){
 const g=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'high-performance',premultipliedAlpha:true})
 if(!g)throw Error('WebGL 2 unavailable. Enable browser graphics acceleration.')
 const prog=g.createProgram()
 for(const [type,code] of [[g.VERTEX_SHADER,vertex],[g.FRAGMENT_SHADER,fragment]]){
  const sh=g.createShader(type);g.shaderSource(sh,code);g.compileShader(sh)
  if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh))
  g.attachShader(prog,sh);g.deleteShader(sh)
 }
 g.linkProgram(prog);if(!g.getProgramParameter(prog,g.LINK_STATUS))throw Error(g.getProgramInfoLog(prog))
 g.useProgram(prog);g.enable(g.DEPTH_TEST);g.enableVertexAttribArray(0)
 const U=Object.fromEntries(['block','center','span','rot','gain','crop','mode'].map(k=>[k,g.getUniformLocation(prog,k)]))
 const meshes=new Map(),textures=new Map(),elements=new Map()
 g.uniform1i(g.getUniformLocation(prog,'mask'),1)
 U.quality=g.getUniformLocation(prog,'quality')
 const blank=g.createTexture();g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,blank)
 g.texImage2D(g.TEXTURE_2D,0,g.RGBA,1,1,0,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));g.activeTexture(g.TEXTURE0)
 function upload(key,img){
  const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);g.generateMipmap(g.TEXTURE_2D)
  textures.set(key,t);refresh()
 }
 function begin(cam,n,options={}){
  const d=Math.min(devicePixelRatio,1.5,Math.sqrt(3100000/(cam.width*cam.height)))
  const w=Math.round(cam.width*d),h=Math.round(cam.height*d)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  g.viewport(0,0,w,h);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
  g.uniform3f(U.center,cam.x,cam.z,cam.y);g.uniform2f(U.span,cam.width*cam.res,cam.height*cam.res)
  g.uniform4f(U.rot,cam.c,cam.s,cam.t,cam.b);g.uniform1f(U.gain,cam.gain)
  g.uniform2f(U.mode,options.Elevation?1:0,options.Grid?([5,10,25,50,100,250,500,1000].find(v=>v/cam.res>58)||1000):0)
  if(!elements.has(n)){
   const e=g.createBuffer();elements.set(n,e)
   g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,e);g.bufferData(g.ELEMENT_ARRAY_BUFFER,indices(n),g.STATIC_DRAW)
  }
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,elements.get(n))
 }
 function draw(tile,n,sample,texKey,crop=[0,0,1],mask){
  let m=meshes.get(tile.id)
  if(!m){
   const data=grid(tile,n,sample),buf=g.createBuffer()
   g.bindBuffer(g.ARRAY_BUFFER,buf);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW)
   m={buf,data,n};meshes.set(tile.id,m)
  }
  if(!textures.has(texKey))return
  g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,textures.get(mask)||blank);g.uniform1i(U.quality,textures.has(mask)&&mask==='q'+texKey?1:0)
  g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,textures.get(texKey));g.uniform3fv(U.crop,crop)
  g.uniform3f(U.block,tile.x,tile.z,tile.size)
  g.bindBuffer(g.ARRAY_BUFFER,m.buf);g.vertexAttribPointer(0,3,g.FLOAT,false,0,0)
  g.drawElements(g.TRIANGLES,6*n*n,g.UNSIGNED_SHORT,0)
 }
 function prune(keep){
  for(const [key,m] of meshes)if(!keep?.has(key)){g.deleteBuffer(m.buf);meshes.delete(key)}
 }
 function drop(key){g.deleteTexture(textures.get(key));textures.delete(key)}
 function clear(){prune();for(const k of textures.keys())drop(k)}
 return {g,begin,draw,prune,clear,drop,upload,meshes,textures}
}
