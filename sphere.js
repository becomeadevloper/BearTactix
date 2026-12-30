// True spherical sampling. Forward +Z, clockwise yaw from north and pitch positive up.
export const deg=Math.PI/180
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export function basis({yaw,pitch,fov},w,h){
 const a=yaw*deg,b=pitch*deg,c=Math.cos(a),s=Math.sin(a),t=Math.sin(b),r=Math.cos(b)
 const front=[s*r,t,c*r],right=[c,0,-s],up=[-s*t,r,-c*t]
 const f=w/(2*Math.tan(fov*deg/2))
 function look(x,y){
  const v=front.map((v,i)=>v*f+right[i]*(x-w/2)+up[i]*(h/2-y))
  return {yaw:(Math.atan2(v[0],v[2])/deg+360)%360,pitch:Math.atan2(v[1],Math.hypot(v[0],v[2]))/deg}
 }
 function screen(q){
  const a=q.yaw*deg,b=q.pitch*deg
  const dot=u=>Math.cos(b)*(Math.sin(a)*u[0]+Math.cos(a)*u[2])+Math.sin(b)*u[1]
  const z=dot(front)
  if(z<=0)return null
  return [w/2+f*dot(right)/z,h/2-f*dot(up)/z]
 }
 return {front,right,up,f,look,screen}
}
export function sphere(canvas){
 const g=canvas.getContext('webgl2',{alpha:false,powerPreference:'high-performance'})
 if(!g)throw Error('WebGL 2 is unavailable')
 const program=g.createProgram()
 for(const [type,src] of [[g.VERTEX_SHADER,`#version 300 es
 void main(){
 vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
 gl_Position=vec4(p,0.,1.);
 }`],[g.FRAGMENT_SHADER,`#version 300 es
 precision highp float;
 uniform sampler2D photo;
 uniform vec3 forwardDir,rightDir,upDir,frame;
 out vec4 result;
 void main(){
 vec2 p=gl_FragCoord.xy-frame.xy*.5;
 vec3 v=normalize(frame.z*forwardDir+p.x*rightDir+p.y*upDir);
 vec2 uv=vec2(0.5+atan(v.x,v.z)*0.159154943,0.5-asin(clamp(v.y,-1.,1.))*0.318309886);
 result=texture(photo,uv);
 }`]]){
  const sh=g.createShader(type);g.shaderSource(sh,src);g.compileShader(sh)
  if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh))
  g.attachShader(program,sh);g.deleteShader(sh)
 }
 g.linkProgram(program);if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
 g.useProgram(program)
 const u=Object.fromEntries(['frame','forwardDir','rightDir','upDir'].map(k=>[k,g.getUniformLocation(program,k)]))
 let tex
 function dispose(){if(tex)g.deleteTexture(tex);tex=null}
 function upload(img){
  dispose()
  const max=Math.min(g.getParameter(g.MAX_TEXTURE_SIZE),innerWidth<740?3072:6144)
  if(img.width>max){
   const c=document.createElement('canvas');c.width=max;c.height=max/2
   c.getContext('2d').drawImage(img,0,0,c.width,c.height);img=c
  }
  tex=g.createTexture();g.bindTexture(g.TEXTURE_2D,tex)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.REPEAT)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img)
  if(g.getError()!==g.NO_ERROR)throw Error('Texture upload failed')
  return img.width
 }
 function draw(camera){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h||!tex)return
  const b=basis(camera,w,h),d=Math.min(1.5,devicePixelRatio,Math.sqrt(3200000/(w*h)))
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)}
  g.viewport(0,0,canvas.width,canvas.height)
  g.uniform3fv(u.forwardDir,b.front);g.uniform3fv(u.rightDir,b.right);g.uniform3fv(u.upDir,b.up)
  g.uniform3f(u.frame,canvas.width,canvas.height,b.f*canvas.width/w)
  g.drawArrays(g.TRIANGLES,0,3);return b
 }
 return {draw,dispose,upload,g}
}
