// Capa WebGL2: atmosfera, Via Làctia, estrelles i perfil de muntanyes.
"use strict";
const DEG=Math.PI/180, NAZ=4096;

// Perfil de l’horitzó en graus d’altura, per azimut. 0 = serra llunyana, 1 = primer terme.
const PERFIL=(()=>{
  let s=7; const rnd=()=>(s=(s*16807)%2147483647)/2147483647;
  const dades=new Float32Array(NAZ*2), va=[...Array(9)].map(()=>rnd()*6.28);
  const ona=(a,f,i)=>Math.sin(a*DEG*f+va[i]);
  // Agulles arrodonides, a la manera de Montserrat, cap al nord-oest
  const agulles=[...Array(34)].map((_,i)=>[288+i*1.75+rnd()*1.2,.8+rnd()*1.1,1.2+rnd()*2.6]);
  const pins=[...Array(330)].map(()=>[rnd()*360,.16+rnd()*.28,.5+rnd()*1.25]);
  const dif=(a,b)=>Math.abs((a-b+540)%360-180);
  for(let i=0;i<NAZ;i++){
    const a=i*360/NAZ;
    let l=2.3+.8*ona(a,3,0)+.55*ona(a,7,1)+.35*ona(a,17,2)+.16*ona(a,41,3)+.07*ona(a,97,4);
    const e=Math.max(0,1-Math.pow(dif(a,317)/32,2));
    if(e>0){let g=0;for(const [c,w,h] of agulles){const d=dif(a,c)/w;if(d<1)g=Math.max(g,h*Math.sqrt(1-d*d));}l+=e*3+g*Math.sqrt(e);}
    let p=.75+.45*ona(a,2,5)+.3*ona(a,5,6)+.12*ona(a,13,7);
    let arbre=0;for(const [c,w,h] of pins){const d=dif(a,c)/w;if(d<1)arbre=Math.max(arbre,h*(1-d)*(.86+.14*Math.cos(d*20)));}
    if(dif(a,205)<4.2)arbre=0;
    p+=arbre;
    // Ermita amb campanar
    const x=(a-205+540)%360-180;
    if(x>-1.6&&x<1.5)p=Math.max(p,1.75+.55*(1-Math.abs(x+.05)/1.55));
    if(x>1.5&&x<2.3)p=Math.max(p,3.1+.7*(1-Math.abs(x-1.9)/.4));
    dades[2*i]=l;dades[2*i+1]=p;
  }
  return dades;
})();
// 1 = muntanyes senceres; gairebé 0 = horitzó pla, per veure esdeveniments molt baixos
let relleu=1;
const alturaHoritzo=az=>{const i=Math.floor(((az%360)+360)%360*NAZ/360)%NAZ;return relleu*Math.max(PERFIL[2*i],PERFIL[2*i+1]);};

function creaGL(canvas,estrelles,imatge,avisa){
  const gl=canvas.getContext("webgl2",{alpha:false,antialias:false,powerPreference:"low-power"});
  if(!gl)return null;
  const CAP="#version 300 es\nprecision highp float;\n";
  const quad=`${CAP}in vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const COMU=`${CAP}
  uniform vec2 c;uniform float k,px;uniform vec3 F,R,U;uniform float sol;uniform vec3 dSol,dLlu;uniform float llu;out vec4 o;
  vec3 dir(){vec2 q=(gl_FragCoord.xy*px-c)/(2.*k);float r=dot(q,q);return normalize((2.*q.x*R+2.*q.y*U+(1.-r)*F)/(1.+r));}
  float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}`;
  const cel=COMU+`
  uniform mat3 M;uniform sampler2D via;uniform float fVia,aire,ull;
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
  void main(){
    vec3 d=dir();float h=max(d.z,0.);
    float dia=smoothstep(-10.,9.,sol);dia*=dia;
    vec3 nit=mix(vec3(.075,.112,.170),vec3(.012,.021,.052),pow(h,.42));
    vec3 clar=mix(vec3(.60,.75,.87),vec3(.13,.33,.66),pow(h,.55));
    vec3 col=mix(nit,clar,dia*aire);
    vec2 hs=normalize(dSol.xy+1e-5),hd=normalize(d.xy+1e-5);
    float cap=.5+.5*dot(hs,hd);
    float t=exp(-pow((sol+4.)/6.,2.))*aire;
    col+=t*pow(cap,2.5)*(exp(-h*7.)*vec3(.95,.36,.14)+exp(-h*2.6)*vec3(.22,.12,.16));
    col+=t*pow(1.-cap,2.)*exp(-pow((h-.16)/.1,2.))*vec3(.16,.07,.12);
    col+=exp(-acos(clamp(dot(d,dSol),-1.,1.))*9.)*smoothstep(-3.,2.,sol)*vec3(1.,.85,.6)*aire*ull;
    float al=acos(clamp(dot(d,dLlu),-1.,1.));
    col+=llu*(vec3(.018,.028,.045)+vec3(.30,.33,.36)*exp(-al*14.)+vec3(.05,.06,.075)*exp(-al*3.));
    if(fVia>.002){
      vec3 e=d*M;vec2 uv=vec2(fract(atan(e.y,e.x)/6.2831853),.5-asin(clamp(e.z,-1.,1.))/3.14159265);
      float v=textureLod(via,uv,0.).r;
      vec2 g=e.xy*9.+e.z*vec2(5.,-7.);
      float gra=.72+.35*n2(g*2.)+.25*n2(g*6.+3.);
      v=pow(v,1.15)*gra;
      col+=fVia*v*mix(vec3(.25,.29,.38),vec3(.46,.40,.36),smoothstep(.3,.95,v))*smoothstep(.0,.22,h);
    }
    col+=(h21(gl_FragCoord.xy)-.5)/255.;
    o=vec4(col,1.);
  }`;
  const terra=COMU+`
  uniform sampler2D perf;uniform float relleu;
  vec2 alt(float az){float x=fract(az/6.2831853)*${NAZ}.;int i=int(x);return mix(texelFetch(perf,ivec2(i,0),0).rg,texelFetch(perf,ivec2((i+1)%${NAZ},0),0).rg,fract(x));}
  void main(){
    vec3 d=dir();float az=atan(-d.y,d.x),a=degrees(asin(clamp(d.z,-1.,1.)));vec2 p=alt(az)*relleu;
    float w=degrees(px/k)*.7;
    float dia=smoothstep(-8.,10.,sol);
    float t=exp(-pow((sol+4.)/6.,2.));
    vec3 lluny=mix(vec3(.030,.046,.078),vec3(.30,.40,.50),dia)+llu*vec3(.018,.026,.038)+t*vec3(.06,.03,.04);
    lluny*=.8+.35*smoothstep(-1.,p.x,a);
    vec3 prop=mix(vec3(.006,.010,.017),vec3(.12,.16,.11),dia)+llu*vec3(.006,.010,.014);
    prop*=1.-.35*smoothstep(0.,-40.,a);
    float fl=smoothstep(w,-w,a-p.x),fp=smoothstep(w,-w,a-p.y);
    vec3 col=mix(lluny,prop,fp);
    float x=mod(degrees(az)-205.+540.,360.)-180.;
    float fin=step(abs(abs(x+.1)-.7),.13)*step(abs(a-1.45),.2)+step(abs(x-1.9),.12)*step(abs(a-2.75),.16);
    col=mix(col,vec3(1.,.72,.38),fin*(1.-dia)*step(a,p.y));
    float A=max(fl,fp);o=vec4(col*A,A);
  }`;
  const vs=`${CAP}
  in vec4 s;in vec3 t;uniform mat3 M;uniform vec2 c,mida;uniform float k,px,lim,temps,creix;uniform vec3 F,R,U;out vec3 v;out float f;
  void main(){
    vec3 h=M*s.xyz;float d=dot(h,F),q=2.*k/(1.+d);vec2 p=c+q*vec2(dot(h,R),dot(h,U));
    gl_Position=vec4(p/mida*2.-1.,0.,1.);if(d<-.8||h.z<-.02)gl_Position=vec4(9.);
    float ext=.28*(1./(max(h.z,0.)+.06)-.94);float m=s.w+min(ext,3.);
    f=clamp((lim-m)*.9+.12,0.,1.)*min(1.,.62+.14*(6.-s.w));
    float bl=(1.-h.z)*(1.-h.z);f*=1.-(.12+.38*bl)*(.5+.5*sin(temps*(4.+fract(s.x*917.)*5.)+s.y*999.))*step(.001,temps);
    v=mix(t,t*vec3(1.,.82,.62),bl*bl*bl*.6);
    gl_PointSize=(4.6+pow(max(6.6-m,0.),1.55)*1.5)*creix/px;if(f<=0.)gl_Position=vec4(9.);
  }`;
  const fs=`${CAP}in vec3 v;in float f;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
    float n=exp(-r*r*22.),a=exp(-r*5.)*(1.-r)*.55;o=vec4((mix(v,vec3(1.),n*.75)*n*1.25+v*a)*f,1.);}`;
  const prog=(a,b)=>{const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){const h=gl.createShader(t);gl.shaderSource(h,s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h);}
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n);}return{p,u};};
  let pCel,pTer,pEst;
  try{pCel=prog(quad,cel);pTer=prog(quad,terra);pEst=prog(vs,fs);}catch(e){console.error(e);return null;}
  const vao=(p,arr,attrs,pas)=>{const v=gl.createVertexArray();gl.bindVertexArray(v);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);
    for(const [n,m,o] of attrs){const l=gl.getAttribLocation(p.p,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,m,gl.FLOAT,false,pas,o);}return v;};
  const Q=new Float32Array([-1,-1,3,-1,-1,3]),vCel=vao(pCel,Q,[["a",2,0]],0),vTer=vao(pTer,Q,[["a",2,0]],0);
  const E=new Float32Array(estrelles.length*7);
  estrelles.forEach((e,i)=>{const b=Math.max(-.3,Math.min(1.8,e.bv)),q=(b+.3)/2.1;
    E.set([...e.v,e.m, Math.min(1,.62+q*.75),.76+.18*Math.sin(Math.min(q,.75)*2.4)-Math.max(0,q-.6)*.45,Math.max(.42,1.05-q*.72)],i*7);});
  const vEst=vao(pEst,E,[["s",4,0],["t",3,16]],28);
  const tex=(u,f)=>{const t=gl.createTexture();gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);f();return t;};
  tex(1,()=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.RG32F,NAZ,1,0,gl.RG,gl.FLOAT,PERFIL);for(const f of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,f,gl.NEAREST);});
  tex(0,()=>{gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([0]));});
  const im=new Image();im.onload=()=>{gl.activeTexture(gl.TEXTURE0);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);avisa();};im.src=imatge;
  return function pinta(e){
    const esc=Math.min(devicePixelRatio||1,1.5),w=Math.round(e.W*esc),h=Math.round(e.H*esc);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.disable(gl.BLEND);
    const posa=p=>{gl.useProgram(p.p);const u=p.u;gl.uniform2f(u.c,e.cx,e.H-e.cy);gl.uniform1f(u.k,e.k);gl.uniform1f(u.px,1/esc);gl.uniform3fv(u.F,e.F);gl.uniform3fv(u.R,e.R);gl.uniform3fv(u.U,e.U);
      if(u.M)gl.uniformMatrix3fv(u.M,false,e.M);if(u.sol){gl.uniform1f(u.sol,e.sol);gl.uniform1f(u.llu,e.llu);gl.uniform3fv(u.dSol,e.dSol);gl.uniform3fv(u.dLlu,e.dLlu);}return u;};
    let u=posa(pCel);gl.uniform1i(u.via,0);gl.uniform1f(u.fVia,e.via);gl.uniform1f(u.aire,e.aire);gl.uniform1f(u.ull,e.ull);gl.bindVertexArray(vCel);gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    u=posa(pEst);gl.uniform2f(u.mida,e.W,e.H);gl.uniform1f(u.lim,e.lim);gl.uniform1f(u.temps,e.temps);gl.uniform1f(u.creix,e.creix);gl.bindVertexArray(vEst);gl.drawArrays(gl.POINTS,0,estrelles.length);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    u=posa(pTer);gl.uniform1i(u.perf,1);gl.uniform1f(u.relleu,relleu);gl.bindVertexArray(vTer);gl.drawArrays(gl.TRIANGLES,0,3);
  };
}
