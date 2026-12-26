// Beyond the Window • station 01. Loaded only for a visit.
// The room supplies its existing inhabitants, geometry helpers, and WebGL2 context.
// earth.jpg is a packed data texture. R: terrain and bathymetry, G: clouds, B: lights.
// Land mask: Natural Earth 1:10m via QGIS world_map.gpkg (countries merged).
// Relief, cloud motion, city lights and illumination are illustrative, not live data.
// still.jpg is a render of this same deck for contexts with no WebGL 2.
const screenVertex=`#version 300 es
out vec2 screen;
void main(){
 screen=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.;
 gl_Position=vec4(screen,1.,1.);
}`;
const frame=`
precision highp float;
uniform mat3 basis;
uniform vec2 lens;
uniform vec3 eye;
uniform float time,phase;`;
const spaceFragment='#version 300 es\n'+frame+`
in vec2 screen;
uniform sampler2D globe;
out vec4 color;
float rand(vec2 pos){
 vec3 p=fract(pos.xyx*vec3(.1031,.1030,.0973));
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float fog(vec2 q){
 vec2 a=floor(q),b=fract(q);b=b*b*(3.-2.*b);
 return mix(mix(rand(a),rand(a+vec2(1,0)),b.x),
            mix(rand(a+vec2(0,1)),rand(a+1.),b.x),b.y);
}
vec3 stars(vec2 p,float freq,float density,float size){
 vec2 cell=floor(p*freq);
 float n=rand(cell);
 vec2 dp=fract(p*freq)-.16-.68*vec2(fract(n*76.2),fract(n*391.3));
 float b=smoothstep(density,1.,n);
 float q=dot(dp,dp)/(size*size);
 float energy=(exp(-q)+.055*exp(-q*.075))*b;
 return mix(vec3(.55,.77,1.),vec3(1.,.86,.7),fract(n*41.33))*energy;
}
void main(){
 vec3 d=normalize(basis*vec3(screen*lens,1.));
 vec2 sky=vec2(atan(d.x,d.y),asin(d.z));
 vec2 p=sky+vec2(.00012*time,0.);
 float dust=fog(p*5.)*.54+fog(p*19.)*.28+fog(p*62.)*.13+fog(p*180.)*.05;
 float veil=exp(-abs(p.y-.44*p.x-.18+.26*(dust-.5))*6.);
 vec3 rgb=vec3(.009,.021,.059)+vec3(.029,.055,.105)*dust+
   mix(vec3(.05,.12,.22),vec3(.19,.105,.22),dust)*veil*dust;
 rgb+=stars(p,32.,.87,.046)+stars(p,87.,.84,.081)*.72+stars(p,183.,.85,.109)*.43;
 // Intersect the view ray with a sphere. Longitude advances independently of clouds.
 float az=-.315,el=-.67,alpha=.89;
 vec3 earth=vec3(sin(az)*cos(el),cos(az)*cos(el),sin(el));
 vec3 east=vec3(cos(az),-sin(az),0),north=cross(east,earth);
 float f=dot(d,earth),height=cos(alpha)-f;
 float h=max(0.,height);
 float sunX=-.505+.31*smoothstep(.18,.67,eye.x)*(1.-smoothstep(-.35,.75,eye.y));
 vec2 glare=sky-vec2(sunX,.215);
 float sun=length(glare);
 float exposure=1.-smoothstep(.22,.67,abs(phase));
 float daylight=clamp(.76-(sky.x+.16)*.74+phase*.65,0.,1.);
 vec3 rim=mix(vec3(.075,.29,.60),vec3(.23,.66,1.),daylight);
 if(height<=0.){
  vec3 N=(d*(f-sqrt(max(0.,f*f-cos(alpha)*cos(alpha))))-earth)/sin(alpha);
  vec3 n=normalize(vec3(dot(N,east),dot(N,north),-dot(N,earth)));
  float lat=.184;
  vec3 geo=vec3(n.x,n.y*cos(lat)+n.z*sin(lat),n.z*cos(lat)-n.y*sin(lat));
  vec2 uv=vec2(.822+atan(geo.x,geo.z)*.15915494+time*.000245,.5-asin(clamp(geo.y,-1.,1.))*.31830989);
  vec3 data=texture(globe,uv).rgb;
  vec2 wind=uv-vec2(.00085+time*.00005,.00045);
  float clouds=texture(globe,wind).g;
  vec2 tuft=wind*vec2(2300.,1150.);
  float grain=.46*fog(tuft)+.29*fog(tuft*2.3)+.25*fog(tuft*5.3);
  clouds=clamp(clouds+(grain-.5)*min(.91,clouds*2.)+.16*(clouds-texture(globe,wind+.002).g),0.,1.);
  float shadow=texture(globe,wind+vec2(.00085,.00078)).g;
  float a=data.r;
  float ground=smoothstep(.264,.345,a);
  vec3 sea=mix(vec3(.012,.16,.35),vec3(.09,.57,.68),smoothstep(.086,.31,a));
  vec3 terrain=mix(vec3(.085,.246,.216),vec3(.67,.522,.34),smoothstep(.42,.83,a));
  terrain=mix(terrain,vec3(.87,.92,.96),smoothstep(.82,1.,a));
  vec3 albedo=mix(sea,terrain,ground);
  vec3 light=normalize(vec3(-.88,.38,-.088+phase));
  float lit=dot(n,light),day=smoothstep(-.18,.18,lit);
  float falloff=clamp(.12+lit*1.4,.0,1.);
  float view=max(.0,-dot(d,N));
  vec3 cloudColor=vec3(.96,.982,1.)*(.89+.46*(clouds-shadow));
  albedo*=1.-shadow*.59;
  albedo=mix(albedo,cloudColor,smoothstep(.02,.75,clouds));
  vec3 night=vec3(.014,.046,.11)+vec3(.02,.05,.11)*clouds+vec3(.016,.019,.035)*ground;
  float detail=fog(uv*vec2(3510.,1755.))*.6+fog(uv*vec2(8760.,4380.))*.4;
  float lamps=smoothstep(.061,.95,data.b)*(.075+1.04*smoothstep(.48,.8,detail));
  lamps+=smoothstep(.5,.88,data.b)*.13;
  lamps*=ground;
  night+=mix(vec3(1.,.48,.14),vec3(1.,.85,.57),lamps*.86)*lamps*1.41*(1.-clouds*.88);
  rgb=mix(night,albedo*sqrt(falloff)*vec3(.9,1.05,1.14)+vec3(.014,.066,.14),day);
  rgb+=vec3(.59,.24,.095)*exp(-abs(lit)*12.)*(.25+clouds*.75);
  float haze=pow(1.-clamp(view,0.,1.),2.);
  rgb=mix(rgb,rim,(.16+.45*day)*haze);
  rgb+=vec3(.065,.21,.45)*day*(1.-view);
  rgb+=rim*exp(height*154.)*.65;
 }else{
  rgb+=rim*(exp(-h*106.)*.9+exp(-h*23.)*.24)*(.34+.66*daylight);
 }
 rgb+=vec3(.94,.64,.35)*exp(-abs(height)*135.)*exp(-sun*7.)*exposure;
 float halo=.009/(sun+.00065)+.35*exp(-sun*12.)+.47*exp(-abs(glare.y)*440.-abs(glare.x)*4.);
 rgb+=exposure*(vec3(1.,.64,.36)*halo+vec3(.98,.98,.87)*(1.-smoothstep(.009,.013,sun)));
 rgb+=.008*(rand(gl_FragCoord.xy)-.5);
 color=vec4(rgb,1.);
}`;

const hullVertex='#version 300 es\n'+frame+`
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 pigment;
out vec3 P,N,A;
void main(){
 vec3 q=(point-eye)*basis;
 gl_Position=vec4(q.xy/lens,1.004*q.z-.042,q.z);
 N=normalize(normal);P=point;A=pigment;
}`;
const hullFragment='#version 300 es\n'+frame+`
in vec3 P,N,A;
out vec4 color;
uniform bool actor;
uniform float cabin;
void main(){
 vec3 n=normalize(N),v=normalize(eye-P);
 if(dot(n,v)<0.)n=-n;
 vec3 key=normalize(vec3(-1.6,2.6,1.6)-P);
 float s=max(dot(n,key),0.);
 float spec=pow(max(0.,dot(n,normalize(key+v))),45.);
 float rim=pow(1.-max(dot(n,v),0.),3.);
 float trim=1.-smoothstep(.0,.2,abs(P.z-.807));
 vec3 base=pow(max(A,vec3(.0)),vec3(.45455));
 float border=length(P.xz-vec2(-1.48,2.27));
 vec3 ambient=vec3(.22,.36,.54)*(.56+.44*max(0.,n.z));
 float strip=exp(-12.*abs(P.y-2.32));
 vec3 fill=vec3(.085,.47,.82)*strip+vec3(.045,.15,.21)*trim;
 vec3 k=vec3(1.,.69,.43)*exp(-.72*border)*1.6+vec3(.38,.66,1.)*.53;
 vec3 c=base*(ambient*cabin+k*s+fill);
 c+=k*spec*.6+vec3(.09,.19,.26)*rim;
 if(actor){
   c=base*(vec3(.24,.34,.47)+vec3(.39,.35,.3)*cabin+vec3(.61,.51,.42)*s);
   c+=rim*(vec3(.23,.49,.77)+vec3(.84,.57,.29)*max(0.,s+.3))+.36*spec;
   c*=.63+.37*smoothstep(.81,.93,P.z);
 }else{
   vec2 uv=vec2(P.x,P.y);
   float ao=exp(-dot((uv-vec2(.55,1.75))*vec2(4.,5.),(uv-vec2(.55,1.75))*vec2(4.,5.)));
   vec2 cat=(uv-vec2(1.01,1.67))*vec2(6.,4.);
   c*=1.-.87*trim*max(ao,exp(-dot(cat,cat)));
   c+=.08*strip*vec3(.23,.7,1.);
   if(A.r>1.5)c=A-vec3(2.,0.,0.);
 }
 color=vec4(c,1.);
}`;

// Rounded pressure frame. Each four-point strip spans a pair of concentric
// contours; successive rings taper in depth so the rim has real parallax.
function buildDeck(){
 const dark=0x142133,carbon=0x23344a,alloy=0x658097,pearl=0xa9b9c4,steel=0x455a74;
 const ice='orbitIce',warm='orbitAmber',cyan='orbitCyan',muted='orbitMuted';
 Object.assign(hues,{orbitIce:[2.81,1,1.22],orbitAmber:[3.21,.55,.14],orbitCyan:[2.2,.81,1.14],orbitMuted:[2.09,.34,.56]});
 M=identity;at=0;parts=new Float32Array(850000);
 const sp=v=>Math.sign(v)*Math.pow(Math.abs(v),.69);
 const corner=(u,r,y)=>[(2.48+r)*sp(cos(u)),y,1.64+(1.27+r)*sp(sin(u))];
 function band(a,b,material,split=0){
  const color=hues[material]||[16,8,0].map(k=>(((material>>k)&255)/255)**2.2);
  const segments=144;
  for(let i=0;i<segments;i++){
   const start=i*TAU/segments+(i%12===0?split:0),end=(i+1)*TAU/segments-(i%12===11?split:0);
   const q=[corner(start,...a),corner(end,...a),corner(end,...b),corner(start,...b)];
   const [x,y,z]=q[1].map((p,i)=>p-q[0][i]),[j,k,l]=q[3].map((p,i)=>p-q[0][i]);
   for(const v of [0,1,2,0,2,3]){
    parts.set([...q[v],y*l-z*k,z*j-x*l,x*k-y*j,...color],at);at+=9
   }
  }
 }
 let prev=[0,2.69];
 for(const [r,d,c,gap] of [
  [.5,2.69,dark],[.5,2.67,steel],[.02,2.67,carbon],[0,2.62,alloy],[0,2.55,dark],
  [.014,2.54,muted],[.02,2.52,steel],[.027,2.46,dark],[.041,2.45,alloy],
  [.075,2.38,steel],[.09,2.36,carbon],[.102,2.37,cyan,.016],[.122,2.35,dark],
  [.17,2.29,alloy,.003],[.185,2.275,pearl,.003],[.223,2.275,steel,.003],
  [.237,2.25,carbon],[.26,2.25,dark],[.283,2.28,carbon],[.32,2.23,steel],
  [.44,2.09,alloy,.006],[.456,2.07,carbon],[.51,2.07,dark],[.56,2.06,steel],
  [.61,1.98,alloy],[.8,1.86,carbon],[3.8,1.86,dark]
 ]){
  band(prev,[r,d],c,gap);prev=[r,d]
 }
 for(let j=0;j<12;j++){
  const u=j*TAU/12;
  for(const s of [-1,1]) {
   const [x,y,z]=corner(u+s*.033,.202,2.271);
   rod([x,y,z],[x,y-.007,z],.015,dark);
   rod([x,y-.007,z],[x,y-.008,z],.007,alloy)
  }
 }
 // Forward sill, padded bench, service channels and two sets of guardrails.
 cube(0,1.91,.38,5.9,1.22,.74,carbon);
 cube(0,1.88,.758,5.9,1.18,.046,steel);
 cube(0,2.376,.794,5.1,.04,.028,cyan);
 for(let i=-4;i<=4;i++){
  cube(i*.61,1.844,.786,.604,.99,.018,alloy);
  cube(i*.61,1.79,.803,.594,.88,.02,steel);
  cube(i*.61,1.317,.737,.595,.058,.13,dark);
  cube(i*.61,1.281,.776,.586,.026,.02,alloy);
  cube(i*.61,1.282,.683,.588,.028,.008,muted);
  for(const s of [-1,1]){
   cube(i*.61+.25*s,1.414,.817,.02,.055,.004,carbon);
   cube(i*.61+.16*s,1.33,.788,.025,.026,.012,pearl)
  }
 }
 for(let s of [-1,1]){
  cube(1.89*s,1.83,.828,1.22,.8,.041,carbon);
  for(let b=0;b<13;b++)cube((1.435+b*.055)*s,1.71,.852,.021,.39,.009,dark);
  for(let b=0;b<5;b++)cube((1.43+b*.081)*s,2.1,.854,.056,.04,.007,b===3?warm:cyan);
  rod([1.58*s,2.26,.85],[2.7*s,2.26,.85],.034,pearl);
  for(let b of [1.58,2.37])rod([b*s,2.26,.81],[b*s,2.26,.85],.065,steel);
  for(let b of [0,1]){
   const x=(2.36-b*.055)*s;
   rod([x,2.17,1.02],[x,2.17,2.17],.024,b?steel:pearl);
   for(let z of [1.12,1.38,2.05])rod([x,2.17,z],[x,2.17,z+.047],.038,carbon)
  }
  cube(2.49*s,2.28,1.67,.23,.2,.49,steel);
  cube(2.48*s,2.17,1.72,.19,.025,.32,dark);
  for(let b=0;b<6;b++)cube(2.48*s,2.149,1.6+.042*b,.084,.02,.009,b===0?warm:muted);
  cube(2.49*s,2.13,1.38,.12,.03,.036,ice);
  // Recessed service consoles on either side of the crew.
  M=orient(1.29*s,1.024,.63,.15*s,.44);
  cube(0,0,0,.83,.52,.125,steel);
  cube(0,0,.068,.79,.48,.031,dark);
  cube(-.118*s,0,.088,.467,.401,.013,0x0e243d);
  for(let b=0;b<23;b++){
   const length=.03+.078*(1+sin(b*.49))+.062*cos(b*1.37)**2;
   cube((-.315+b*.018)*s,length*.5-.147,.099,.008,length,.006,b%6?muted:cyan)
  }
  cube(-.117*s,.143,.099,.408,.011,.005,ice);
  for(let b=0;b<4;b++)for(let j=0;j<3;j++){
   const x=(.157+.083*j)*s,y=.135-.091*b;
   cube(x,y,.108,.064,.068,.032,steel);
   cube(x,y,.125,.032,.012,.004,j===0&&b<2?warm:muted)
  }
  M=identity
 }
 // Ceiling light troughs, central shutter with inset illuminated scale.
 cube(0,1.88,3.322,6.8,1.38,.33,carbon);
 cube(0,2.089,3.145,1.8,.53,.145,steel);
 cube(0,2.077,3.031,1.19,.52,.086,dark);
 for(let i=-16;i<=16;i++)cube(i*.03,1.81,3.032,.008,.024,i%4?.019:.049,i===0?warm:muted);
 for(let i of [-1,1])cube(i*.897,2.01,3.048,.354,.045,.034,ice);
 const mesh=parts.slice(0,at);
 parts=liveArray;M=identity;
 return mesh
}

function compile(g,vs,fs){
 const p=g.createProgram();
 try{
  for(const [type,source] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
   const sh=g.createShader(type);
   g.attachShader(p,sh);g.deleteShader(sh);g.shaderSource(sh,source);g.compileShader(sh);
   if(!g.getShaderParameter(sh,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(sh))
  }
  g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p))
 }catch(err){g.deleteProgram(p);throw err}
 const u={};
 for(let key of ['basis','lens','eye','time','phase','globe','actor','cabin'])u[key]=g.getUniformLocation(p,key);
 return {p,u}
}

function renderer(g,canvas,map,signal){
 const resources=[];
 function own(obj,method){resources.push(()=>g[method](obj));return obj}
 signal.addEventListener('abort',()=>{
  g.bindVertexArray(null);g.bindBuffer(g.ARRAY_BUFFER,null);g.useProgram(null);
  for(const release of resources)release();
  g.enable(g.DEPTH_TEST);g.depthFunc(g.LESS);g.clearColor(0,0,0,0)
 },{once:true});
 const sky=compile(g,screenVertex,spaceFragment);own(sky.p,'deleteProgram');
 const hull=compile(g,hullVertex,hullFragment);own(hull.p,'deleteProgram');
 const tex=own(g.createTexture(),'deleteTexture');
 g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,tex);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);
 g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);
 g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,map);
 g.generateMipmap(g.TEXTURE_2D);
 function batch(vertices){
  const vao=own(g.createVertexArray(),'deleteVertexArray'),buf=own(g.createBuffer(),'deleteBuffer');
  g.bindVertexArray(vao);g.bindBuffer(g.ARRAY_BUFFER,buf);
  for(let i=0;i<3;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,3,g.FLOAT,false,36,i*12)}
  if(vertices)g.bufferData(g.ARRAY_BUFFER,vertices,g.STATIC_DRAW);
  return {vao,buf,length:vertices?.length/9}
 }
 const deck=batch(buildDeck()),crew=batch();
 return ({basis,lens,eye,time,phase,cabin,look})=>{
  function use({p,u}){
   g.useProgram(p);g.uniformMatrix3fv(u.basis,false,basis);g.uniform3fv(u.eye,eye);
   g.uniform2fv(u.lens,lens);g.uniform1f(u.time,time);g.uniform1f(u.phase,phase)
  }
  g.viewport(0,0,canvas.width,canvas.height);
  g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);g.bindVertexArray(null);
  g.disable(g.DEPTH_TEST);use(sky);g.uniform1i(sky.u.globe,0);g.drawArrays(g.TRIANGLES,0,3);
  g.enable(g.DEPTH_TEST);use(hull);g.uniform1f(hull.u.cabin,cabin);
  g.uniform1i(hull.u.actor,0);g.bindVertexArray(deck.vao);g.drawArrays(g.TRIANGLES,0,deck.length);
  const t=time,turn=look*1.78;
  const poses={
   dragon:scaled(orient(.55,1.75,.821,-1.12),.69),
   head:orient(0,0,.572+.007*sin(t*2.5),-.21+.16*sin(.84*t)-turn,.14+.078*sin(1.1*t)-look*.15,.04*sin(t)),
   cat:scaled(orient(1.01,1.67,.815,-.58),.92),turn:-turn
  };
  const vertices=inhabitants(t,poses);
  g.bindVertexArray(crew.vao);g.bindBuffer(g.ARRAY_BUFFER,crew.buf);
  g.bufferData(g.ARRAY_BUFFER,vertices,g.DYNAMIC_DRAW);
  g.uniform1i(hull.u.actor,1);g.drawArrays(g.TRIANGLES,0,vertices.length/9)
 }
}

function view(eye,a,b,tan,aspect){
 const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
 return {eye,lens:[tan*aspect,tan],basis:[ca,-sa,0,-sa*sb,-ca*sb,cb,sa*cb,ca*cb,sb]}
}
const chrome=`
<style>
#portal{outline:none;border-radius:0;--gap:clamp(16px,2.65vw,44px);--x:max(var(--gap),env(safe-area-inset-left));--r:max(var(--gap),env(safe-area-inset-right));--t:max(min(3.2vh,32px),env(safe-area-inset-top));--b:max(min(4vh,38px),env(safe-area-inset-bottom));font:14px system-ui,sans-serif}
#portal .ui{position:absolute;inset:0;background:linear-gradient(180deg,#000b1c5c,transparent 18%,transparent 80%,#040913a1);pointer-events:none;transition:opacity .26s}
#portal.quiet .ui{opacity:0;visibility:hidden}
#portal button{min-height:42px;outline-offset:3px;color:inherit;justify-content:center;background:none;pointer-events:auto;-webkit-tap-highlight-color:transparent}
#portal :is(.haze,.choice){border-radius:30px;border:1px solid #c3e5ff42;background:#081522a3;box-shadow:inset 0 1px #fff1,0 5px 20px #0002;backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px)}
#portal .ui button:hover{background-color:#dcefff29}
#portal .ui .circle{width:43px;height:43px;border-radius:50%}
#portal .icon{height:20px;width:20px}
#portal .left,#portal .right,#portal .lower,#portal .readings,#portal .choice{display:flex;align-items:center;gap:10px;position:absolute}
#portal .left,#portal .right{top:var(--t)}
#portal .left{left:var(--x);gap:14px;text-shadow:0 1px 8px #051129}
#portal .left b{display:block;font-size:17px;letter-spacing:.16em;font-weight:550}
#portal small{display:block;font:10px/1.7 ui-monospace,monospace;letter-spacing:.18em;color:#bee4ff}
#portal .right,#portal .lower{right:var(--r)}
#portal .lower,#portal .choice,#portal .readings{bottom:var(--b)}
#portal .choice{left:50%;transform:translateX(-50%);padding:4px;gap:2px;white-space:nowrap}
#portal .choice button{padding:0 20px;border-radius:24px;letter-spacing:.08em;gap:8px}
#portal .ui button[aria-pressed=true]{background:#d9f2ff;color:#102337}
#portal .readings{left:var(--x);height:50px;gap:12px;color:#def1ff;font:14px ui-monospace,monospace;font-variant-numeric:tabular-nums;letter-spacing:.1em;text-shadow:0 2px 6px #050917}
#portal .readings svg{height:38px;width:38px;color:#bfeaff}
#portal .note{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(var(--b) + 66px);max-width:calc(100vw - 28px);width:max-content;text-align:center;pointer-events:none;padding:9px 16px;border-radius:22px;background:#011226ad;font-size:13px;letter-spacing:.05em;color:white;transition:opacity .35s}
#portal .config{position:absolute;pointer-events:auto;top:calc(var(--t) + 58px);right:var(--r);max-height:calc(100% - var(--t) - 74px);overflow:auto;width:min(320px,calc(100% - 32px));padding:16px 19px;border-radius:22px;background:#09172deb;touch-action:pan-y}
#portal .config div{display:flex;align-items:center;gap:4px;padding:5px 0}
#portal .config span{margin-right:auto;color:#bdd5ea}
#portal .config button{padding:0 12px;font-size:13px;min-height:36px;border-radius:20px}
#portal .config p{font-size:12px;color:#bfdbf1;line-height:1.8;margin:12px 0 0;border-top:1px solid #bad9ff30;padding-top:12px}
#portal .still{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:66% center;pointer-events:none}
@media(max-width:780px){
 #portal .readings{display:none}#portal .choice button{padding:0 16px}
}
@media(max-width:600px){
 #portal .left{gap:10px}#portal .left b{font-size:15px}
 #portal .right{gap:5px}#portal .lower{flex-direction:column;gap:7px}
 #portal .choice{left:var(--x);transform:none}
 #portal .choice button{font-size:13px;padding:0 17px;flex-direction:column;gap:3px;min-height:49px}
 #portal .choice .icon{width:17px;height:17px}
 #portal .ui .circle{width:40px;height:40px;min-height:40px}
 #portal .note{bottom:calc(var(--b) + 110px)}
}
@media(max-width:370px){#portal .choice button{padding:0 12px}#portal .left small{letter-spacing:.08em}#portal .left b{font-size:14px}}
@media(max-height:475px){
 #portal{--t:max(10px,env(safe-area-inset-top));--b:max(10px,env(safe-area-inset-bottom))}
 #portal .choice button{min-height:34px;padding:0 13px}
 #portal .config{padding:10px 15px}#portal .config div{padding:2px 0}
}
</style>`;
const glyph=path=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
const button=(id,label,svg)=>'<button id="'+id+'" class="circle haze" title="'+label+'" aria-label="'+label+'">'+svg+'</button>';
const badge=glyph('M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM4 10C-4 17 2 22 14 15S26 3 17 6');
const ui=`
<div class="ui">
 <div class="left">${button('land','返回小屋',glyph('M20 12H4m6-7-7 7 7 7'))}<div><b>星际观测站</b><small>ORBITAL · 01</small></div></div>
 <div class="right">${button('tune','观测设置',icon('sliders'))}${button('wide','全屏',icon('expand'))}</div>
 <div class="readings">${badge}<div><small>UTC</small><time></time></div></div>
 <div class="choice" role="group" aria-label="观测视角">
  <button>${icon('pane')}全景</button><button>${badge}俯瞰</button><button>${glyph('M15 21v-2a6 6 0 0 0-12 0v2m6-11a4 4 0 1 1 0-8 4 4 0 1 1 0 8Zm6-5 2 2 1-2 1 2 2-2v4a3 3 0 0 1-6 0ZM17 14q5 1 5 7')}陪伴</button>
 </div>
 <div class="lower">${button('center','复位视角',icon('focus'))}${button('quiet','隐藏界面',icon('eye'))}</div>
 <div class="config haze" hidden>
  <div><span>光照</span><button>晨昏</button><button>白昼</button><button>夜色</button></div>
  <div><span>画质</span><button>自动</button><button>省电</button><button>高清</button></div>
  <div><span>舱灯</span><button>柔光</button><button>微光</button></div>
  <div><span>时间</span><button>流动</button><button>暂停</button></div>
  <p>拖动环顾，滚轮或双指缩放。轻点空白处隐藏或显示界面，点一下伙伴让它们回头。地球光照与城市灯光为艺术模拟。</p>
 </div>
 <div class="note" role="status"></div>
</div>`;

function target(index,r){
 // Same cabin, offset point of view on narrow screens to keep both friends in frame.
 const portrait=clamp((1.31-r)/.76,0,1);
 if(index===1)return [-.16,1.93,1.61,-.26,-.043,Math.max(.24,Math.min(.46,.58/r))];
 if(index===2)return [.76,.43-portrait*.91,1.28,-.015,-.13,Math.max(.32,Math.min(.62,.50/r))];
 return [.69*portrait,-.7-.33*portrait,1.55-.05*portrait,-.041*portrait,0,Math.min(.59+.09*portrait,1.12/r)]
}

async function texture(url,signal){
 const response=await fetch(new URL(url,import.meta.url),{signal});
 if(!response.ok)throw Error('Failed to load '+url);
 const blob=await response.blob();
 if(signal.aborted)throw signal.reason;
 const image=new Image();
 image.src=URL.createObjectURL(blob);
 try{await image.decode();return image}finally{URL.revokeObjectURL(image.src)}
}

export async function visit({portal,canvas,gl,signal,back,motion}){
 const find=s=>portal.querySelector(s);
 if(!gl){
  const image=await texture('still.jpg',signal);
  if(signal.aborted)return;
  portal.innerHTML=chrome+ui;
  image.className='still';image.alt='观测站全景';portal.prepend(image);
  for(const k of ['.choice','.lower','.right','.readings'])find(k).hidden=true;
  find('.note').textContent='此设备未开启 WebGL 2，显示静态全景';
  find('#land').onclick=back;
  return
 }
 let render;
 const timeout=setTimeout(()=>{back();tell('观测站连接超时，已回到小屋')},20000);
 signal.addEventListener('abort',()=>clearTimeout(timeout),{once:true});
 try{
  const image=await texture('earth.jpg',signal);
  if(signal.aborted)return;
  if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<image.width){
   const reduced=flat(1536,768);
   reduced.getContext('2d').drawImage(image,0,0,1536,768);
   render=renderer(gl,canvas,reduced,signal)
  }else render=renderer(gl,canvas,image,signal)
 }finally{clearTimeout(timeout)}
 portal.innerHTML=chrome+ui;
 const listen=(el,key,handler,opts={})=>el.addEventListener(key,handler,{...opts,signal});
 const config=find('.config'),note=find('.note'),tune=find('#tune'),clock=find('time');
 const cameras=[...portal.querySelectorAll('.choice button')];
 let noteTimer,raf,previous=0,time=0,lastClock='',sample=0,cost=0;
 let ratio=innerWidth/innerHeight,index=0,cam=target(0,ratio),tween=null;
 let wantsLook=-50,manualLook=false,dirty=true;
 let low=matchMedia('(pointer:coarse)').matches,phase=0,cabin=1;
 const settings=[0,0,0,motion?0:1];
 const pointers=new Map();
 function say(line){
  note.textContent=line;note.style.opacity=1;clearTimeout(noteTimer);
  noteTimer=setTimeout(()=>note.style.opacity=0,3100)
 }
 function panel(open){
  config.hidden=!open;tune.setAttribute('aria-expanded',String(open));
  if(open)note.style.opacity=0
 }
 function quiet(hide){
  panel(false);portal.classList.toggle('quiet',hide);
  find('.ui').inert=hide;
  if(hide){note.style.opacity=0;portal.focus()}
 }
 function resize(){
  const tier=settings[1]|| (low?1:2);
  const scale=Math.min(devicePixelRatio,tier===1?1.18:2,Math.sqrt((tier===1?680000:2250000)/(innerWidth*innerHeight)));
  const w=Math.max(1,Math.round(innerWidth*scale)),h=Math.max(1,Math.round(innerHeight*scale));
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  dirty=true
 }
 function choose(i,immediate=false){
  panel(false);index=i;
  cameras.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
  const goal=target(i,ratio);
  tween=null;
  if(immediate||!motion)cam=goal;
  else tween={from:cam.slice(),goal,start:performance.now()};
  if(i===2)greet();else if(settings[3]){manualLook=false;wantsLook=-50}
  dirty=true
 }
 function greet(){
  wantsLook=time;manualLook=true;dirty=true
 }
 function frameAt(now){
  if(signal.aborted)return;
  raf=requestAnimationFrame(frameAt);
  if(document.hidden)return;
  const dt=now-previous,slow=settings[1]===1||(!settings[1]&&low);
  if(!dirty&&!tween&&dt<(slow?48:31))return;
  const utc=new Date().toISOString().slice(11,19);
  if(utc!==lastClock){clock.textContent=lastClock=utc}
  if(settings[3]&&!dirty&&!tween){previous=now;return}
  if(!settings[3])time+=Math.min(.1,dt/1000);
  if(tween){
   const p=ease((now-tween.start)/1000);
   cam=tween.from.map((x,j)=>mix(x,tween.goal[j],p));
   // Clear the seat when travelling between the left pane and the crew.
   cam[2]+=.18*sin(p*PI);cam[1]-=.26*sin(p*PI);
   if(p>=1)tween=null
  }
  const span=time-wantsLook;
  const look=manualLook&&settings[3]?1:Math.max(ease(span/.64)*(1-ease((span-3.2)/.8)),ease((sin(.29*time-2)-.92)*13));
  if(span>4)manualLook=false;
  const blend=motion&&!settings[3]?1-Math.exp(-dt/330):1;
  phase=mix(phase,[0,1.03,-.98][settings[0]],blend);
  cabin=mix(cabin,settings[2]?.14:1,blend);
  const [x,y,z,a,b,fov]=cam;
  render({...view([x,y,z],a,b,fov,ratio),time,phase,cabin,look});
  dirty=false;
  if(previous&&dt<500&&!low&&!settings[1]&&++sample<=32){
   cost+=dt;
   if(sample===32&&cost/sample>53){low=true;resize()}
  }
  previous=now
 }
 function zoomBy(factor){
  tween=null;cam[5]=clamp(cam[5]*factor,.13,Math.min(.87,1.45/ratio));dirty=true
 }
 function turnBy(x,y){
  tween=null;
  cam[3]=clamp(cam[3]-x,-.88,.88);cam[4]=clamp(cam[4]+y,-.48,.48);dirty=true
 }
 function spacing(){
  const [p,q]=pointers.values();return q?Math.hypot(q.x-p.x,q.y-p.y):0
 }
 function tapAt(x,y){
  if(!config.hidden)return panel(false);
  if(portal.classList.contains('quiet'))return quiet(false);
  const [u,v,w,a,b,f]=cam;
  const {basis}=view([u,v,w],a,b,f,ratio);
  for(const [px,py,pz] of [[.55,1.75,1.14],[1.01,1.67,1.02]]){
   const d=i=>(px-u)*basis[i]+(py-v)*basis[i+1]+(pz-w)*basis[i+2],depth=d(6);
   if(depth<=.1)continue;
   const k=innerHeight/(2*f*depth);
   if(Math.hypot(x-innerWidth/2-k*d(0),y-innerHeight/2+k*d(3))<Math.max(29,k*.285)){
    greet();say(px<1?'Cyber　·　过来坐，给你留了位置。':'喵。');return
   }
  }
  quiet(true)
 }
 listen(portal,'pointerdown',e=>{
  if(e.target!==portal||e.button!==0)return;
  if(pointers.size)for(const p of pointers.values())p.tap=false;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY,tap:!pointers.size});
  portal.setPointerCapture(e.pointerId)
 });
 listen(portal,'pointermove',e=>{
  const p=pointers.get(e.pointerId);if(!p)return;
  const distance=spacing(),dx=e.clientX-p.x,dy=e.clientY-p.y;
  p.x=e.clientX;p.y=e.clientY;
  if(Math.hypot(p.ox-p.x,p.oy-p.y)>6)p.tap=false;
  if(pointers.size===1){const k=cam[5]*2/innerHeight;turnBy(dx*k,dy*k)}
  else if(distance>3&&spacing()>3)zoomBy(distance/spacing())
 });
 listen(portal,'pointerup',e=>{
  const p=pointers.get(e.pointerId);pointers.delete(e.pointerId);
  if(p?.tap)tapAt(p.x,p.y)
 });
 for(const k of ['pointercancel','lostpointercapture'])listen(portal,k,e=>pointers.delete(e.pointerId));
 listen(portal,'wheel',e=>{if(!config.contains(e.target)){e.preventDefault();zoomBy(Math.exp(e.deltaY*.001))}},{passive:false});
 listen(portal,'keydown',e=>{
  const k=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  if(k==='escape'&&(!config.hidden||portal.classList.contains('quiet'))){e.preventDefault();quiet(false)}
  else if(k==='h')quiet(!portal.classList.contains('quiet'));
  else if(['1','2','3'].includes(k))choose(+k-1);
  else if(k==='+'||k==='=')zoomBy(.88);
  else if(k==='-')zoomBy(1.14);
  else if(k.startsWith('arrow')){
   e.preventDefault();turnBy(k==='arrowleft'?.08:k==='arrowright'?-.08:0,k==='arrowup'?.06:k==='arrowdown'?-.06:0)
  }
 });
 listen(window,'resize',()=>{ratio=innerWidth/innerHeight;resize();choose(index,true)});
 listen(document,'visibilitychange',()=>{previous=0;dirty=true;pointers.clear()});
 find('#land').onclick=back;
 find('#quiet').onclick=()=>quiet(true);
 find('#center').onclick=()=>choose(index);
 tune.onclick=()=>panel(config.hidden);
 const full=find('#wide');
 full.hidden=!document.fullscreenEnabled;
 function fsState(){
  const label=document.fullscreenElement?'退出全屏':'全屏';
  full.title=label;full.setAttribute('aria-label',label)
 }
 full.onclick=async()=>{
  try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}
  catch{say('当前浏览器无法切换全屏')}
 };
 listen(document,'fullscreenchange',fsState);fsState();
 cameras.forEach((b,i)=>b.onclick=()=>choose(i));
 [...config.querySelectorAll('div')].forEach((row,i)=>{
  const options=[...row.querySelectorAll('button')];
  function mark(){
   options.forEach((b,j)=>b.setAttribute('aria-pressed',String(settings[i]===j)))
  }
  options.forEach((b,j)=>b.onclick=()=>{
   settings[i]=j;mark();dirty=true;
   if(i===1)resize()
  });mark()
 });
 signal.addEventListener('abort',()=>{cancelAnimationFrame(raf);clearTimeout(noteTimer)},{once:true});
 choose(0,true);resize();frameAt(performance.now());
 say('拖动环顾 · 轻点空白处隐藏界面');
 portal.focus({preventScroll:true})
}
