// Orientació del mòbil: converteix els sensors en la direcció cap on apunta la part de darrere.
// Eixos del cel: x = nord, y = oest, z = zenit (els mateixos que Astronomy Engine).
"use strict";
const azDe=v=>((Math.atan2(-v[1],v[0])*180/Math.PI)%360+360)%360;
const difAz=(a,b)=>((a-b+540)%360+360)%360-180;
// Gira un vector al voltant de la vertical perquè l’azimut augmenti g graus
const giraAz=(v,g)=>{const a=g*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return[v[0]*c+v[1]*s,-v[0]*s+v[1]*c,v[2]];};

// Alça la direcció F (i U amb ella) i graus, al voltant de l’eix horitzontal
function inclina(F,U,i){
  const l=Math.hypot(F[0],F[1]);if(!i||l<.02)return[F,U];
  const e=[F[1]/l,-F[0]/l,0],a=i*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return[F,U].map(v=>{const d=(e[0]*v[0]+e[1]*v[1])*(1-c),x=[e[1]*v[2],-e[0]*v[2],e[0]*v[1]-e[1]*v[0]];return v.map((q,j)=>q*c+x[j]*s+e[j]*d);});
}
// alpha, beta, gamma del W3C (R = Rz·Rx·Ry) i gir de la pantalla → davant, dreta i amunt
function baseSensor(al,be,ga,gir=0){
  const k=Math.PI/180,[a,b,g]=[al*k,be*k,ga*k],ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
  // Columnes: eixos x, y, z de l’aparell en est, nord, amunt
  const X=[ca*cg-sa*sb*sg,sa*cg+ca*sb*sg,-cb*sg],Y=[-sa*cb,ca*cb,sb],Z=[ca*sg+sa*sb*cg,sa*sg-ca*sb*cg,cb*cg];
  const cel=v=>[v[1],-v[0],v[2]],t=gir*k,c=Math.cos(t),s=Math.sin(t),mix=(p,q)=>X.map((x,i)=>x*p+Y[i]*q);
  return{F:cel(Z.map(z=>-z)),R:cel(mix(c,-s)),U:cel(mix(s,c)),dalt:cel(Y)};
}

// Llegeix els sensors. avisa(estat): "ok" | "pla" (cal posar-lo pla) | "relatiu" (sense brúixola) | "cap"
class Sensor{
  constructor(){this.on=false;this.reinicia();}
  reinicia(){this.cru=null;this.cur=null;this.nord=null;this.quadre=0;this.incl=0;this.gelat=null;this.quadrat=false;this.estat="espera";this.hist=[];}
  // S’ha de cridar des d’un clic: l’iPhone demana permís
  async engega(){
    const D=window.DeviceOrientationEvent;
    if(!D)return false;
    if(D.requestPermission){try{if(await D.requestPermission()!=="granted")return false;}catch{return false;}}
    this.reinicia();this.on=true;this.fn=e=>this.rep(e);
    this.tipus="ondeviceorientationabsolute" in window?"deviceorientationabsolute":"deviceorientation";
    addEventListener(this.tipus,this.fn);
    clearTimeout(this.t1);clearTimeout(this.t2);
    // Sense brúixola l’esdeveniment absolut no arriba mai: provem el relatiu
    this.t1=setTimeout(()=>{if(this.on&&!this.cru&&this.tipus!=="deviceorientation"){removeEventListener(this.tipus,this.fn);this.tipus="deviceorientation";addEventListener(this.tipus,this.fn);}},1500);
    this.t2=setTimeout(()=>{if(this.on&&!this.cru)this.estat="cap";},3500);
    return true;
  }
  para(){this.on=false;removeEventListener(this.tipus,this.fn);clearTimeout(this.t1);clearTimeout(this.t2);}
  rep(e){
    if(e.alpha==null||e.beta==null||e.gamma==null)return;
    const b=baseSensor(e.alpha,e.beta,e.gamma,screen.orientation?.angle??window.orientation??0);
    if(typeof e.webkitCompassHeading==="number"){
      // iPhone: alpha comença en una direcció qualsevol. La brúixola només és fiable amb el mòbil força pla;
      // un cop quadrat amb un astre ja no la tornem a fer servir.
      if(!this.quadrat&&e.beta>-20&&e.beta<50&&Math.abs(e.gamma)<35&&!(e.webkitCompassAccuracy<0)){
        const n=difAz(e.webkitCompassHeading,azDe(b.dalt));this.nord=this.nord==null?n:this.nord+difAz(n,this.nord)*.15;}
      this.estat=this.nord==null&&!this.quadrat?"pla":"ok";
    }else{this.nord=0;this.estat=this.tipus==="deviceorientationabsolute"||e.absolute||this.quadrat?"ok":"relatiu";}
    this.cru=b;
  }
  // Amb la imatge congelada, el mapa es queda amb l’orientació d’aquell instant
  gela(x){if(x&&this.cru)this.gelat={cru:this.cru,nord:this.nord||0};else{if(this.gelat&&this.quadrat)this.nord=this.gelat.nord;this.gelat=null;}this.hist=[];}
  // Suavitza el tremolor. Torna true si la vista ha canviat.
  pas(dt,ara){
    if(!this.cru)return false;
    const {cru,nord}=this.gelat||this,g=(nord||0)+this.quadre,[F,U]=inclina(giraAz(cru.F,g),giraAz(cru.U,g),this.incl),c=this.cur;
    if(!c)this.cur={F,U};
    else{const d=Math.hypot(...F.map((x,i)=>x-c.F[i]),...U.map((x,i)=>x-c.U[i]));if(d<2e-4)return this.desa(ara),false;
      const q=d>1?1:1-Math.exp(-dt/(d>.12?50:140));c.F=c.F.map((x,i)=>x+(F[i]-x)*q);c.U=c.U.map((x,i)=>x+(U[i]-x)*q);}
    const n=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},o=this.cur;
    o.F=n(o.F);const p=o.F.reduce((s,x,i)=>s+x*o.U[i],0);o.U=n(o.U.map((x,i)=>x-p*o.F[i]));
    const [a,b]=[o.F,o.U];o.R=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
    this.desa(ara);return true;
  }
  desa(ara){this.hist.push([ara,this.cur.F]);while(this.hist.length>1&&ara-this.hist[0][0]>900)this.hist.shift();}
  // Arrossega el cel (dx, dy en graus de pantalla) per fer-lo coincidir amb la càmera
  arrossega(dx,dy){
    if(!this.cur?.R)return;const {F,R,U}=this.cur,l=Math.max(.15,Math.hypot(F[0],F[1])),w=R.map((r,i)=>r*dx-U[i]*dy);
    this.quadre=difAz(this.quadre-(w[0]*F[1]-w[1]*F[0])/l/l,0);
    this.incl=Math.max(-20,Math.min(20,this.incl-(w[2]-F[2]*(w[0]*F[0]+w[1]*F[1]+w[2]*F[2]))/l));this.quadrat=true;this.estat="ok";this.hist=[];
  }
  // On apuntava just abans de tocar la pantalla, perquè el toc mou el mòbil
  apuntava(ara){
    let h=this.hist.filter(x=>ara-x[0]>200);if(!h.length)h=this.hist;if(!h.length)return null;
    const v=[0,1,2].map(i=>h.reduce((s,x)=>s+x[1][i],0)),l=Math.hypot(...v);
    return{az:azDe(v),alt:Math.asin(v[2]/l)*180/Math.PI};
  }
  // Quadra l’azimut amb un astre conegut. Torna els graus corregits i el desajust d’altura.
  quadra(obj,ara){
    const p=this.apuntava(ara);if(!p)return null;
    const dAlt=obj.alt-p.alt,dAz=difAz(obj.az,p.az);
    if(Math.abs(dAlt)>10)return{ok:false,dAlt};
    this.quadre=difAz(this.quadre+dAz,0);this.quadrat=true;this.estat="ok";this.hist=[];
    return{ok:true,dAz,dAlt};
  }
}

// Busca el punt lluminós petit més clar a prop de (x, y) en una imatge RGBA. Descarta vores i finestres:
// un punt ha de ser més clar que tot el que l’envolta a distància r. Torna null si no n’hi ha cap.
function puntBrillant(d,w,h,x,y,R,r){
  const lum=(a,b)=>{a=Math.round(a);b=Math.round(b);if(a<1||b<1||a>=w-1||b>=h-1)return -1;let s=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const k=4*((b+j)*w+a+i);s+=d[k]*.3+d[k+1]*.59+d[k+2]*.11;}return s/9;};
  let m=null;
  for(let b=Math.max(1,Math.round(y-R));b<=y+R;b++)for(let a=Math.max(1,Math.round(x-R));a<=x+R;a++){
    const q=Math.hypot(a-x,b-y);if(q>R)continue;const c=lum(a,b);let v=-1;
    for(let i=0;i<12&&c-v>6;i++)v=Math.max(v,lum(a+r*Math.cos(i*Math.PI/6),b+r*Math.sin(i*Math.PI/6)));
    const n=(c-v)*(1-.4*q/R);if(c-v>6&&(!m||n>m.n))m={n,x:a,y:b,c:c-v};}
  if(m){ // centre de la taca, no només el píxel més clar
    const t=lum(m.x,m.y)-m.c/2;let s=0,sx=0,sy=0;for(let b=Math.ceil(m.y-r);b<=m.y+r;b++)for(let a=Math.ceil(m.x-r);a<=m.x+r;a++)if(Math.hypot(a-m.x,b-m.y)<r&&lum(a,b)>t){s++;sx+=a;sy+=b;}
    if(s){m.x=sx/s;m.y=sy/s;}}
  return m;
}
// Troba el gir, la inclinació i, amb dos punts o més, l’angle de la càmera que fan coincidir els astres amb la imatge.
// parells: {h: direcció de l’astre, u, v: punt de la imatge en mitjos costats llargs, dreta i amunt}
function resolParells(cru,nord,parells,ini){
  const k=Math.PI/180,esc=parells.length>1,vista=p=>{const g=nord+p[0],[F,U]=inclina(giraAz(cru.F,g),giraAz(cru.U,g),p[1]);return{F,U,R:[F[1]*U[2]-F[2]*U[1],F[2]*U[0]-F[0]*U[2],F[0]*U[1]-F[1]*U[0]]};};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const res=p=>{const o=vista(p),f=1/Math.tan(p[2]*k/2),r=[];for(const q of parells){const d=Math.max(.05,dot(q.h,o.F));r.push((f*dot(q.h,o.R)/d-q.u)/f/k,(f*dot(q.h,o.U)/d-q.v)/f/k);}
    // Un punt sol no diu res de la mida; la brúixola i la inclinació ja donen una idea del resultat
    r.push(p[1]*.05,esc?(p[2]-ini.fov)*.01:0);return r;};
  const cost=r=>r.reduce((s,x)=>s+x*x,0);let millor=null;
  // Punt de partida: gira fins que el primer astre tingui l’azimut del punt tocat
  const o=vista([ini.quadre,ini.incl,ini.fov]),f=1/Math.tan(ini.fov*k/2),q0=parells[0],dir=o.F.map((x,i)=>x*f+o.R[i]*q0.u+o.U[i]*q0.v);
  for(const fov of esc?[ini.fov,55,75]:[ini.fov]){
    let p=[ini.quadre+difAz(azDe(q0.h),azDe(dir)),ini.incl,fov],l=.01,r=res(p),c=cost(r);const n=esc?3:2;
    for(let it=0;it<60;it++){
      const J=[];for(let j=0;j<n;j++){const z=p.slice();z[j]+=.01;J.push(res(z).map((x,i)=>(x-r[i])/.01));}
      const M=J.map((a,i)=>[...J.map((b,j)=>a.reduce((s,x,t)=>s+x*b[t],0)*(i===j?1+l:1)),-a.reduce((s,x,t)=>s+x*r[t],0)]);
      for(let i=0;i<n;i++){const v=M[i][i]||1e-9;for(let j=i;j<=n;j++)M[i][j]/=v;for(let t=0;t<n;t++)if(t!==i){const w=M[t][i];for(let j=i;j<=n;j++)M[t][j]-=w*M[i][j];}}
      const z=p.map((x,i)=>i<n?x+M[i][n]:x);z[1]=Math.max(-20,Math.min(20,z[1]));z[2]=Math.max(30,Math.min(110,z[2]));
      const rz=res(z),cz=cost(rz);if(cz<c){const fi=c-cz<1e-10;p=z;r=rz;c=cz;l/=4;if(fi)break;}else{l*=6;if(l>1e8)break;}
    }
    if(!millor||c<millor.c)millor={c,p,r};
  }
  const e=[];for(let i=0;i<parells.length;i++)e.push(Math.hypot(millor.r[2*i],millor.r[2*i+1]));
  return{quadre:difAz(millor.p[0],0),incl:millor.p[1],fov:millor.p[2],error:Math.max(...e)};
}

// Tots els punts petits i aïllats d’una imatge RGBA, de més clar a menys. r: distància a la qual ja ha de ser fosc
function puntsBrillants(d,w,h,r,max=30){
  const g=new Float32Array(w*h),b=new Float32Array(w*h),q=Math.max(2,Math.round(r/3)),out=[];
  for(let i=0,k=0;i<g.length;i++,k+=4)g[i]=d[k]*.3+d[k+1]*.59+d[k+2]*.11;
  for(let y=1;y<h-1;y++)for(let x=1,i=y*w+1;x<w-1;x++,i++)b[i]=(g[i-w-1]+g[i-w]+g[i-w+1]+g[i-1]+g[i]+g[i+1]+g[i+w-1]+g[i+w]+g[i+w+1])/9;
  const an=[];for(let i=0;i<12;i++)an.push(Math.round(r*Math.sin(i*Math.PI/6))*w+Math.round(r*Math.cos(i*Math.PI/6)));
  const m=Math.ceil(r)+1;
  for(let y=m;y<h-m;y++)for(let x=m,i=y*w+m;x<w-m;x++,i++){
    const c=b[i];if(c-b[i+an[0]]<7||c-b[i+an[6]]<7||c<b[i-1]||c<b[i+1]||c<b[i-w]||c<b[i+w])continue;
    let a=255,z=0;for(const k of an){const v=b[i+k];if(v<a)a=v;if(v>z)z=v;}
    if(c-z<7||z-a>(c-z)*.8+6)continue; // vores, finestres i façanes
    let cim=true;for(let j=-q;cim&&j<=q;j++)for(let k=-q;k<=q;k++)if(b[i+j*w+k]>c){cim=false;break;}
    if(cim&&!out.some(p=>Math.abs(p.x-x)<=q&&Math.abs(p.y-y)<=q))out.push({x,y,n:c-z});}
  return out.sort((a,b)=>b.n-a.n).slice(0,max);
}
// Quin astre és el punt tocat? Prova cada candidat i valora quant s’hauria de moure el mapa, la brillantor
// i si els altres punts de la imatge cauen on hi hauria d’haver altres astres.
// cand: {o, h, m}; punt i punts: {u, v, n} en mitjos costats llargs. Torna [{o, p, dAz, suport:[o…]}] amb p de 0 a 1.
// ini.fovs: angles de càmera per provar si encara no s’ha mesurat; el primer és el més probable.
function proposa(x){
  const m=new Map();(x.ini.fovs||[x.ini.fov]).forEach((fov,i)=>{for(const c of valora({...x,ini:{...x.ini,fov}})){c.nota-=i?.7:0;if(!m.has(c.o)||c.nota>m.get(c.o).nota)m.set(c.o,c);}});
  // També pot no ser cap d’aquests: un avió, un satèl·lit, un llum o una estrella més feble
  const r=[...m.values()],z=Math.exp(-3)+r.reduce((t,c)=>t+Math.exp(c.nota),0);
  return r.map(c=>({...c,p:Math.exp(c.nota)/z})).sort((a,b)=>b.p-a.p);
}
function valora({cru,nord,cand,punt,punts,parells,ini,quadrat}){
  const k=Math.PI/180,r=[],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const lluny=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v),altres=punts.filter(p=>lluny(p,punt)>.03&&!parells.some(q=>lluny(p,q)<.03)),dens=altres.length/2.2;
  for(const c of cand){
    if(parells.some(q=>q.o===c.o))continue;
    const s=resolParells(cru,nord,[...parells,{h:c.h,u:punt.u,v:punt.v}],ini),dAz=difAz(s.quadre,ini.quadre);if(Math.abs(s.incl)>10||s.error>3)continue;
    const base=parells.length?(s.error/.9)**2+((s.fov-ini.fov)/10)**2:(dAz/(quadrat?3:13))**2+((s.incl-ini.incl)/2.2)**2;
    let nota=-.5*base-.6*Math.max(-2.5,c.m)-(punt.gran&&c.m>-3?3:0);const suport=[];
    // Un planeta brillant no pot ser el punt feble del costat d’un altre de molt més clar
    if(c.m<0&&altres.some(p=>lluny(p,punt)<.15&&p.n>punt.n*1.8))nota-=2.5;
    const g=nord+s.quadre,[F,U]=inclina(giraAz(cru.F,g),giraAz(cru.U,g),s.incl),R=[F[1]*U[2]-F[2]*U[1],F[2]*U[0]-F[0]*U[2],F[0]*U[1]-F[1]*U[0]],f=1/Math.tan(s.fov*k/2),fets=new Set();
    for(const e of cand){if(e.o===c.o||parells.some(q=>q.o===e.o))continue;const d=dot(e.h,F);if(d<.3)continue;
      const u=f*dot(e.h,R)/d,v=f*dot(e.h,U)/d,L=Math.hypot(u-punt.u,v-punt.v),tol=.018+L*.1;let m=null;
      for(const p of altres){const q=Math.hypot(p.u-u,p.v-v);if(q<tol&&!fets.has(p)&&!(e.m<c.m-.8&&p.n<punt.n*.7)&&!(e.m>c.m+.8&&p.n>punt.n*1.4)&&(!m||q<m.q))m={q,p};}
      if(!m)continue;const guany=Math.log(.5*Math.exp(-2*(m.q/tol)**2)/(dens*Math.PI*tol*tol+.04));
      if(guany>.3){fets.add(m.p);suport.push({o:e.o,guany});}}
    suport.sort((a,b)=>b.guany-a.guany);nota+=suport.slice(0,3).reduce((t,x)=>t+Math.min(2.5,x.guany),0);
    r.push({o:c.o,nota,dAz,fov:s.fov,suport:suport.slice(0,3).map(x=>x.o)});}
  return r;
}
