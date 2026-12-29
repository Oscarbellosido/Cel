"use strict";
{
const A=Astronomy,$=i=>document.getElementById(i),G=$("dib").getContext("2d");
const esc=s=>String(s).replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const lim=(x,a,b)=>Math.max(a,Math.min(b,x)),mod=(x,n)=>((x%n)+n)%n;
const quiet=matchMedia("(prefers-reduced-motion:reduce)");
const num=(x,d=0)=>x.toLocaleString("ca",{maximumFractionDigits:d,minimumFractionDigits:d});
const vec=(ra,dec)=>{const a=ra*DEG,d=dec*DEG;return[Math.cos(d)*Math.cos(a),Math.cos(d)*Math.sin(a),Math.sin(d)];};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const MIN=6e4,HORA=36e5;

// ---------- Dades ----------
const EST=DADES.estrelles.trim().split("\n").map(l=>{const [h,ra,dec,m,bv,c,n,d]=l.split("|");return{tipus:"estrella",hip:+h,v:vec(+ra,+dec),m:+m,bv:+bv,c,nom:ESTRELLA_CA[h]||n,orig:n,des:d};});
const HIP=new Map(EST.map(e=>[e.hip,e]));
const DSO=PROFUND.map(([id,nom,ra,dec,m,cl,nota])=>({tipus:"dso",id,nom,v:vec(ra,dec),m,cl,nota}));
const CON=DADES.constellacions.map(([id,la,ra,dec])=>({tipus:"con",id,nom:CONST_CA[id],la,v:vec(ra,dec)}));
const LIN=DADES.linies.map(([id,ls])=>({id,ls:ls.map(l=>l.map(p=>vec(...p)))}));
const COS=[{tipus:"cos",id:"Sun",nom:"Sol",col:"#fff3d6",r:11},{tipus:"cos",id:"Moon",nom:"Lluna",r:13},...Object.entries(PLANETA).map(([id,p])=>({tipus:"cos",id,...p}))];
const cos=id=>COS.find(c=>c.id===id);

// ---------- Estat ----------
const desa=(k,v)=>{try{localStorage.setItem("cel."+k,JSON.stringify(v))}catch{}};
const llegeix=(k,d)=>{try{return JSON.parse(localStorage.getItem("cel."+k))??d}catch{return d}};
const CAPES=[["linies","Figures de les constel·lacions",1],["noms","Noms",1],["via","Via Làctia",1],["profund","Cúmuls, nebuloses i galàxies",1],["aire","Atmosfera i crepuscle",1],["graella","Graella d’altura i azimut",0],["ecl","Eclíptica i equador celeste",0],["vermell","Llum vermella, per no enlluernar-te",0]];
const capa={...Object.fromEntries(CAPES.map(c=>[c[0],!!c[2]])),...llegeix("capes",{})};
let qual=llegeix("qual",6.3),lloc=llegeix("lloc",null);
if(!lloc||!isFinite(lloc.lat)||!isFinite(lloc.lon))lloc={nom:"Barcelona",lat:41.39,lon:2.17,tz:"Europe/Madrid"};
let obs,T=Date.now(),viu=true,ritme=1,nit,brut=true,sel=null,mode="inici",visita=null,amagat=false;
const vista={az:180,alt:28,fov:80};let anim=null,W=1,H=1,ins={l:0,b:0,t:0},cx=0,cy=0;
let est={};
const sensor=new Sensor();const FOVCAM=/iPhone|iPad/.test(navigator.userAgent)?74:91,cam={net:false,on:false,flux:null,llum:false,gel:null,guia:null,fov:llegeix("camfov",FOVCAM)}; // càmera de fons; fov = angle del costat llarg
let quadrant=null; // mode «Apunta al cel» i astre amb què es quadra

// ---------- Temps i zones ----------
const fmt={};const F=(k,o)=>fmt[k+lloc.tz]??=new Intl.DateTimeFormat(k==="sv"?"sv-SE":"ca",{timeZone:lloc.tz,...o});
const hm=t=>F("hm",{hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(t);
const dataLl=t=>F("dl",{day:"numeric",month:"long"}).format(t);
const local=t=>F("sv",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(t).replace(" ","T");
const aLes=(t,p="a")=>{const s=hm(t);return(s.startsWith("01")?`${p} la `:`${p} les `)+s.replace(/^0/,"");};
const deLocal=s=>{const g=Date.parse(s+"Z");let t=g;for(let i=0;i<2;i++)t=g-(Date.parse(local(t)+"Z")-t);return t;};
const AT=t=>A.MakeTime(new Date(t));

// ---------- Mecànica celeste ----------
const rot=t=>{const r=A.Rotation_EQJ_HOR(AT(t),obs).rot;return[...r[0],...r[1],...r[2]];};
const hor=(M,v)=>[M[0]*v[0]+M[3]*v[1]+M[6]*v[2],M[1]*v[0]+M[4]*v[1]+M[7]*v[2],M[2]*v[0]+M[5]*v[1]+M[8]*v[2]];
const altaz=h=>({alt:Math.asin(lim(h[2],-1,1))/DEG,az:mod(Math.atan2(-h[1],h[0])/DEG,360)});
// L’aire aixeca els astres baixos fins a mig grau (fórmula de Sæmundsson)
const refracta=h=>{const a=Math.asin(lim(h[2],-1,1))/DEG;if(a<-1.5||a>40)return h;const n=(a+1.02/60/Math.tan((a+10.3/(a+5.11))*DEG)*lim((a+1.5)*2,0,1))*DEG,q=Math.cos(n)/Math.hypot(h[0],h[1]);return[h[0]*q,h[1]*q,Math.sin(n)];};
const vCos=(id,t)=>{const e=A.Equator(id,AT(t),obs,false,true),l=Math.hypot(e.vec.x,e.vec.y,e.vec.z);return{v:[e.vec.x/l,e.vec.y/l,e.vec.z/l],dist:e.dist};};
const vObj=(o,t)=>o.tipus==="cos"?vCos(o.id,t).v:o.v;
const on=(o,t)=>altaz(hor(rot(t),vObj(o,t)));
const altSol=t=>on(cos("Sun"),t).alt;
const surtPon=(id,dir,t,dies)=>{const r=A.SearchRiseSet(id,obs,dir,AT(t),dies);return r?+r.date:null;};

function calculaNit(t){
  const fosc=altSol(t)<-.83;
  let a=fosc?surtPon("Sun",-1,t,-1.1):surtPon("Sun",-1,t,1.1);
  let b=a&&surtPon("Sun",1,a+MIN,1.1);
  const ok=a&&b&&b-a>HORA;
  if(!ok){const g=deLocal(local(t-(+local(t).slice(11,13)<12?864e5:0)).slice(0,10)+"T20:00");a=g;b=g+10*HORA;}
  const n={posta:a,sortida:b,ok,a:a-HORA,b:b+HORA,passos:[]};
  for(let s=n.a;s<=n.b;s+=10*MIN){const M=rot(s);n.passos.push({t:s,M,sol:altaz(hor(M,vCos("Sun",s).v)).alt});}
  let f=n.passos.filter(p=>p.sol<-12);if(f.length<6)f=n.passos.filter(p=>p.sol<-6);
  n.fosc=f.length?[f[0].t,f.at(-1).t]:null;
  n.astres=["Moon","Venus","Jupiter","Mars","Saturn","Mercury"].map(id=>{
    const o=cos(id),mig=(a+b)/2,mag=A.Illumination(id,AT(mig)).mag,sostre=id==="Moon"?0:id==="Venus"||id==="Jupiter"?-4:-6;
    if(mag>2.2)return null;
    // La posició varia prou poc: es calcula cada hora
    let v,k=0;const sr=[];for(const p of n.passos){if(k++%6===0)v=vCos(id,p.t).v;const h=altaz(hor(p.M,v));if(p.sol<sostre&&h.alt>5&&h.alt>alturaHoritzo(h.az))sr.push({t:p.t,...h});}
    if(sr.length<2)return null;
    return{o,mag,sr,de:sr[0].t,fins:sr.at(-1).t,max:sr.reduce((m,p)=>p.alt>m.alt?p:m)};
  }).filter(Boolean);
  n.il=A.Illumination("Moon",AT((a+b)/2)).phase_fraction;n.fase=A.MoonPhase(AT((a+b)/2));
  n.nomFase=FASES.find(f=>n.fase<=f[0])[1];
  return n;
}

function calcula(){
  const M=rot(T);est.M=M;est.t=T;
  for(const c of COS){const p=vCos(c.id,T);c.v=p.v;c.dist=p.dist;c.h=hor(M,p.v);}
  const s=cos("Sun"),l=cos("Moon");est.sol=altaz(s.h).alt;for(const c of COS)c.h=refracta(c.h);est.dSol=s.h;est.dLlu=l.h;
  est.il=A.Illumination("Moon",AT(T)).phase_fraction;
  // Eclipsis: radis reals i ombra de la Terra, per dibuixar-los a escala dels discos
  const UA=149597870.7,rs=Math.asin(695700/(s.dist*UA)),rl=Math.asin(1737.4/(l.dist*UA));est.rs=rs;est.rl=rl;
  est.solar=Math.acos(lim(dot(s.h,l.h),-1,1))<rs+rl;est.ull=est.solar?.12:1;est.ombra=null;
  if(est.il>.995){const g=A.GeoVector("Moon",AT(T),false),q=A.GeoVector("Sun",AT(T),false),lg=g.Length(),lq=q.Length(),m=hor(M,[g.x/lg,g.y/lg,g.z/lg]),o=hor(M,[-q.x/lq,-q.y/lq,-q.z/lq]),
    ru=1.02*(Math.asin(6378.14/(lg*UA))+Math.asin(6378.14/(lq*UA))-Math.asin(695700/(lq*UA)));const se=Math.acos(lim(dot(m,o),-1,1));if(se<ru+rl)est.ombra={d:[0,1,2].map(i=>o[i]-m[i]),ru,part:lim((ru+rl-se)/(2*rl),0,1)};}
  const al=altaz(l.h).alt;est.llu=lim((al+2)/14,0,1)*Math.pow(est.il,2.2)*(1-lim((est.sol+10)/8,0,1))*(1-.93*(est.ombra?.part||0));
  for(const c of COS)if(PLANETA[c.id]&&(!c.magT||Math.abs(c.magT-T)>6*HORA)){c.m=A.Illumination(c.id,AT(T)).mag;c.magT=T;}
  const sol=capa.aire?est.sol:-30;
  est.lim=qual-.8*est.llu-Math.max(0,sol+13)*.5;
  est.via=capa.via?lim((qual-3.6)/2.7,0,1)*(1-.88*est.llu)*lim((-9-sol)/7,0,1):0;
}

// ---------- Projecció estereogràfica ----------
function camera(){
  const a=vista.az*DEG,h=vista.alt*DEG,ca=Math.cos(a),sa=Math.sin(a),ch=Math.cos(h),sh=Math.sin(h);
  est.F=[ch*ca,-ch*sa,sh];est.R=[-sa,-ca,0];est.U=[-sh*ca,sh*sa,ch];
  if(sensor.on&&sensor.cur?.R){est.F=sensor.cur.F;est.R=sensor.cur.R;est.U=sensor.cur.U;}
  const w=W-ins.l,b=H-ins.b-ins.t;est.k=Math.min(w,b*1.25)/(4*Math.tan(vista.fov*DEG/4));est.cx=cx;est.cy=cy;if(cam.on)encaixaCam();
}
const pro=h=>{const d=dot(h,est.F);if(cam.on){if(d<.12)return null;const q=est.k/d;return[est.cx+q*dot(h,est.R),est.cy-q*dot(h,est.U)];}if(d<-.75)return null;const q=2*est.k/(1+d);return[est.cx+q*dot(h,est.R),est.cy-q*dot(h,est.U)];};
const despro=(x,y)=>{const a=(x-est.cx)/(2*est.k),b=-(y-est.cy)/(2*est.k),r=a*a+b*b,p=[2*a/(1+r),2*b/(1+r),(1-r)/(1+r)];return[0,1,2].map(i=>p[0]*est.R[i]+p[1]*est.U[i]+p[2]*est.F[i]);};
const visible=h=>{if(h[2]>.22)return true;const p=altaz(h);return p.alt>alturaHoritzo(p.az);};

// ---------- Dibuix 2D ----------
let etiq=[];
function text(s,x,y,o={}){
  G.font=`${o.pes||400} ${o.mida||15}px "Alegreya Sans",sans-serif`;
  const w=G.measureText(s).width,al=o.al||"left",x0=al==="center"?x-w/2:x,c=[x0-3,y-10,x0+w+3,y+10];
  if(!o.sempre&&(etiq.some(e=>e[0]<c[2]&&e[2]>c[0]&&e[1]<c[3]&&e[3]>c[1])))return false;
  etiq.push(c);G.textBaseline="middle";G.textAlign="left";G.lineWidth=3;G.strokeStyle="rgba(5,8,16,.7)";G.lineJoin="round";G.strokeText(s,x0,y);G.fillStyle=o.col||"#c9d1de";G.fillText(s,x0,y);return true;
}
// Línia per arcs curts, tallada darrere de les muntanyes
function traca(pts,horit){
  G.beginPath();let obert=false;
  for(let i=0;i<pts.length-1;i++){
    const a=pts[i],b=pts[i+1],n=Math.max(1,Math.ceil(Math.acos(lim(dot(a,b),-1,1))/DEG/2.5));
    for(let j=i?1:0;j<=n;j++){
      const t=j/n,v=[0,1,2].map(q=>a[q]+(b[q]-a[q])*t),l=Math.hypot(...v),h=horit?v.map(q=>q/l):hor(est.M,v.map(q=>q/l));
      const p=visible(h)&&pro(h);
      if(!p||Math.abs(p[0])>1e4||Math.abs(p[1])>1e4){obert=false;continue;}
      obert?G.lineTo(...p):G.moveTo(...p);obert=true;
    }
  }
  G.stroke();
}
function disc(x,y,r,c){G.beginPath();G.arc(x,y,r,0,7);G.fillStyle=c;G.fill();}
function lluna(x,y,r){
  const l=cos("Moon"),s=cos("Sun"),d=dot(l.h,s.h);let q=s.h.map((c,i)=>l.h[i]+(c-l.h[i]*d)*.02);const n=Math.hypot(...q);q=pro(q.map(c=>c/n));
  const an=q?Math.atan2(q[1]-y,q[0]-x):0;
  const g=G.createRadialGradient(x,y,r,x,y,r*4);g.addColorStop(0,`rgba(225,232,240,${.28*est.il*(1-.85*(est.ombra?.part||0))})`);g.addColorStop(1,"rgba(225,232,240,0)");disc(x,y,r*4,g);
  disc(x,y,r,est.sol>-6?"rgba(120,140,170,.25)":"#1b2230");
  G.save();G.translate(x,y);G.rotate(an);
  G.beginPath();G.arc(0,0,r,-Math.PI/2,Math.PI/2);const e=(1-2*est.il)*r;G.ellipse(0,0,Math.abs(e),r,0,Math.PI/2,-Math.PI/2,e>0);G.closePath();G.fillStyle="#f3f1e6";G.fill();G.clip();
  const nP=pro(hor(est.M,(v=>{const w=[v[0],v[1],v[2]+.02],m=Math.hypot(...w);return w.map(c=>c/m);})(l.v)));
  G.rotate(-an+(nP?Math.atan2(nP[1]-y,nP[0]-x)+Math.PI/2:0));
  for(const [a,b,c,d] of [[-.3,-.42,.32,.24],[.22,-.38,.2,.17],[.42,-.12,.24,.2],[.72,-.28,.11,.14],[-.55,.05,.3,.42],[-.18,.34,.24,.16],[.62,.12,.16,.2]]){G.beginPath();G.ellipse(a*r,b*r,c*r,d*r,.2,0,7);G.fillStyle="rgba(120,126,140,.42)";G.fill();}
  G.restore();
  if(est.ombra){const e=r/est.rl,d=est.ombra.d,ox=x+dot(d,est.R)*e,oy=y-dot(d,est.U)*e,ro=est.ombra.ru*e;G.save();G.beginPath();G.arc(x,y,r+.5,0,7);G.clip();
    const g=G.createRadialGradient(ox,oy,ro*.35,ox,oy,ro*1.04);g.addColorStop(0,"rgba(88,22,12,.8)");g.addColorStop(.85,"rgba(122,40,20,.8)");g.addColorStop(.95,"rgba(70,30,26,.8)");g.addColorStop(1,"rgba(40,24,30,0)");disc(ox,oy,ro*1.04,g);G.restore();}
}
// Sol amb el tros que en tapa la Lluna
function solEclipsat(x,y,r){
  const l=cos("Moon"),s=cos("Sun"),e=r/est.rs,d=[0,1,2].map(i=>l.h[i]-s.h[i]);
  const z=altaz(s.h).az,u=alturaHoritzo(z)*DEG,q=pro([Math.cos(u)*Math.cos(z*DEG),-Math.cos(u)*Math.sin(z*DEG),Math.sin(u)]),baix=q?Math.min(q[1],y+r*4):y+r*4; // el que ja s’ha post no es veu
  G.save();G.beginPath();G.rect(x-r*4,y-r*4,r*8,Math.max(0,baix-y+r*4));G.arc(x+dot(d,est.R)*e,y-dot(d,est.U)*e,est.rl*e,0,7);G.clip("evenodd");G.beginPath();G.rect(x-r*4,y-r*4,r*8,Math.max(0,baix-y+r*4));G.clip();disc(x,y,r,"#fff7dc");G.restore();
}
// Mida exagerada, però mai més petita que la real
const mida=o=>Math.max(o.r*lim(Math.pow(70/vista.fov,.45),.8,2.4),(o.id==="Sun"?est.rs:o.id==="Moon"?est.rl:0)*est.k||0);
const nomEst=e=>e.nom||(e.des?`${e.des} ${CONST_CA[e.c]?deConst(e.c).replace(/^(del |de la |de l’|dels |de |d’)/,""):""}`.trim():`HIP ${e.hip}`);

function dibuixa(){
  const D=Math.min(devicePixelRatio||1,2),c=$("dib");if(c.width!==Math.round(W*D)||c.height!==Math.round(H*D)){c.width=Math.round(W*D);c.height=Math.round(H*D);}
  G.setTransform(D,0,0,D,0,0);G.clearRect(0,0,W,H);etiq=[];
  if(!pintaGL&&!cam.on)fons2D();
  const par=visita?.parades[visita.i],actius=par?.con||(sel?.tipus==="con"?[sel.id]:[]),nit=cam.on?1:lim((-4-(capa.aire?est.sol:-30))/8,0,1);
  if(cam.on)est.lim=Math.max(est.lim,4);
  // Mapa amagat: només la imatge, els punts marcats i l’astre triat
  if(cam.on&&cam.net){
    if(cam.gel)marques();else if(sel?.v){const p=pro(hor(est.M,sel.tipus==="cos"?cos(sel.id).v:sel.v));if(p){G.beginPath();G.arc(...p,16,0,7);G.lineWidth=2;G.strokeStyle="#ff8169";G.stroke();}}
    return;
  }
  if(capa.graella){G.lineWidth=1;G.strokeStyle="rgba(120,160,190,.28)";
    for(let a=15;a<90;a+=15)traca([...Array(37)].map((_,i)=>{const z=i*10*DEG,h=a*DEG;return[Math.cos(h)*Math.cos(z),-Math.cos(h)*Math.sin(z),Math.sin(h)];}),true);
    for(let z=0;z<360;z+=30)traca([0,15,30,45,60,75,89].map(a=>[Math.cos(a*DEG)*Math.cos(z*DEG),-Math.cos(a*DEG)*Math.sin(z*DEG),Math.sin(a*DEG)]),true);
    for(let a=15;a<90;a+=15){const p=pro([Math.cos(a*DEG)*Math.cos(vista.az*DEG),-Math.cos(a*DEG)*Math.sin(vista.az*DEG),Math.sin(a*DEG)]);if(p)text(a+"°",p[0],p[1],{al:"center",mida:13,col:"#8fb0c4"});}}
  if(capa.ecl){const cer=(e)=>[...Array(73)].map((_,i)=>{const l=i*5*DEG;return[Math.cos(l),Math.sin(l)*Math.cos(e),Math.sin(l)*Math.sin(e)];});
    G.lineWidth=1.3;G.strokeStyle="rgba(255,190,150,.6)";traca(cer(23.44*DEG));G.strokeStyle="rgba(130,200,210,.5)";traca(cer(0));
    const et=(e,s,col)=>{let m=null;for(const v of cer(e)){const h=hor(est.M,v),p=visible(h)&&pro(h);if(p&&p[0]>ins.l+40&&p[0]<W-90&&p[1]>90&&p[1]<H-ins.b-40){const d=Math.abs(p[0]-est.cx-90);if(!m||d<m[2])m=[...p,d];}}if(m)text(s,m[0],m[1]-13,{al:"center",mida:14,col});};
    et(23.44*DEG,"Eclíptica","#ffbe96");et(0,"Equador celeste","#8fd0d8");}
  if(nit>0){
    G.globalAlpha=nit;
    for(const l of LIN){const act=actius.includes(l.id);if(!act&&!capa.linies)continue;
      G.lineWidth=act?2:1;G.strokeStyle=act?"rgba(214,230,246,.9)":`rgba(140,175,215,${actius.length||par?.lin.length?.16:.34})`;for(const s of l.ls)traca(s);}
    if(par?.lin.length){G.lineWidth=2.6;G.strokeStyle="#ff8169";G.setLineDash([9,5]);for(const s of par.lin)traca(s.map(h=>HIP.get(h).v));G.setLineDash([]);}
    G.globalAlpha=1;
  }
  // Amb la càmera, cercles buits: a dins s’hi ha de veure l’estrella real
  if(cam.on){G.lineWidth=1.4;for(const e of EST){if(e.m>3.3)break;const h=hor(est.M,e.v),p=visible(h)&&pro(h);if(p){G.beginPath();G.arc(...p,5+(3.3-e.m)*1.5,0,7);G.strokeStyle=e.bv>1.2?"rgba(255,205,165,.9)":"rgba(225,236,255,.9)";G.stroke();}}}
  // Punts cardinals i vents
  const VENTS=[["N","Tramuntana"],["NE","Gregal"],["E","Llevant"],["SE","Xaloc"],["S","Migjorn"],["SO","Garbí"],["O","Ponent"],["NO","Mestral"]];
  VENTS.forEach(([s,v],i)=>{const z=i*45*DEG,e=-1.6*DEG,p=pro([Math.cos(e)*Math.cos(z),-Math.cos(e)*Math.sin(z),Math.sin(e)]);
    if(p&&p[0]>-40&&p[0]<W+40&&p[1]<H){text(s,p[0],p[1]+4,{al:"center",mida:i%2?16:21,pes:700,col:"#eef0ea",sempre:1});text(v,p[0],p[1]+22,{al:"center",mida:14,col:"#a9b3c4",sempre:1});}});
  // Cossos del sistema solar
  for(const c of [...COS].reverse()){if(c===cos("Mercury")&&c.m>3)continue;const p=visible(c.h)&&pro(c.h);if(!p||p[0]<-60||p[0]>W+60)continue;
    const r=mida(c);if(PLANETA[c.id]&&c.m>est.lim+1.5)continue;
    if(cam.on){G.beginPath();G.arc(...p,PLANETA[c.id]?11:Math.max(12,(c.id==="Sun"?est.rs:est.rl)*est.k+4),0,7);G.lineWidth=2;G.strokeStyle=c.col||"#f3f1e6";G.stroke();}
    else if(est.solar&&c.id==="Moon")continue;
    else if(est.solar&&c.id==="Sun")solEclipsat(...p,r);
    else if(c.id==="Moon")lluna(...p,r);
    else{const g=G.createRadialGradient(...p,r*.6,...p,r*(c.id==="Sun"?6:3.4));g.addColorStop(0,c.col+"99");g.addColorStop(1,c.col+"00");disc(...p,r*(c.id==="Sun"?6:3.4),g);disc(...p,r,c.col);
      if(c.id==="Saturn"){G.beginPath();G.ellipse(...p,r*2.1,r*.6,-.35,0,7);G.strokeStyle="#f3dfae";G.lineWidth=1.3;G.stroke();}}
    if(capa.noms){const o={mida:17,pes:700,col:"#fff"};text(c.nom,p[0]+r+7,p[1],o)||text(c.nom,p[0],p[1]+r+16,{...o,al:"center"})||text(c.nom,p[0],p[1]-r-16,{...o,al:"center"});}else etiq.push([p[0]-r,p[1]-r,p[0]+r,p[1]+r]);}
  if(par?.radiant&&visible(hor(est.M,par.v))){const p=pro(hor(est.M,par.v));if(p){G.lineWidth=1.6;for(let i=0;i<11;i++){const a=i*.571+.2,r1=38+i%3*16,r2=r1+34+i%4*16,g=G.createLinearGradient(p[0]+r1*Math.cos(a),p[1]+r1*Math.sin(a),p[0]+r2*Math.cos(a),p[1]+r2*Math.sin(a));g.addColorStop(0,"rgba(255,255,255,0)");g.addColorStop(1,"rgba(255,255,255,.85)");G.strokeStyle=g;G.beginPath();G.moveTo(p[0]+r1*Math.cos(a),p[1]+r1*Math.sin(a));G.lineTo(p[0]+r2*Math.cos(a),p[1]+r2*Math.sin(a));G.stroke();}}}
  if(capa.profund&&nit>.4)for(const d of DSO){if(d.m>est.lim+(vista.fov<45?3:.6))continue;const h=hor(est.M,d.v),p=visible(h)&&pro(h);if(!p)continue;
    if(d.cl!=="Cúmul obert"){const r=(d.id==="LMC"?46:d.id==="M31"?22:d.id==="SMC"?26:11)*Math.pow(60/vista.fov,.7);G.save();G.translate(...p);
      if(d.id==="M31"){const q=pro(hor(est.M,vec(12.5,42.9)));if(q)G.rotate(Math.atan2(q[1]-p[1],q[0]-p[0]));G.scale(1,.34);}
      const g=G.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,d.cl==="Nebulosa"?"rgba(240,190,205,.6)":"rgba(225,230,240,.6)");g.addColorStop(.3,"rgba(200,210,230,.24)");g.addColorStop(1,"rgba(200,210,230,0)");disc(0,0,r,g);G.restore();if(par?.on?.dso===d.id){if(capa.noms)text(d.nom,p[0]+24,p[1]-18,{mida:15,pes:700,col:"#a5dada"});continue;}}
    G.beginPath();G.arc(...p,6,0,7);G.setLineDash([2,3]);G.lineWidth=1.2;G.strokeStyle="rgba(150,215,215,.8)";G.stroke();G.setLineDash([]);
    if(capa.noms&&(vista.fov<65||par?.on?.dso===d.id))text(d.nom,p[0]+11,p[1],{mida:14,col:"#a5dada"});}
  if(capa.noms){
    const lm=Math.min(est.lim-.4,vista.fov>100?.9:vista.fov>60?1.7:vista.fov>35?2.6:4.2);
    for(const e of EST){if(e.m>lm)break;if(!e.nom)continue;const h=hor(est.M,e.v),p=visible(h)&&pro(h);if(p&&p[0]>0&&p[0]<W)text(e.nom,p[0]+9,p[1]+2,{mida:15,col:"#c9d1de"});}
    if(nit>.3)for(const c of CON){const act=actius.includes(c.id);if(!act&&(vista.fov>105||!capa.linies))continue;const h=hor(est.M,c.v),p=visible(h)&&pro(h);if(p)text(c.nom,p[0],p[1],{al:"center",mida:act?18:15,pes:act?700:500,col:act?"#eaf2fb":"rgba(150,178,212,.85)"});}
  }
  const ob=par?.dia?null:quadrant||(par?.cos?cos(par.cos):par?.v?par:sel);
  if(ob&&ob.tipus!=="con"){const h=hor(est.M,ob.tipus==="cos"?cos(ob.id).v:ob.v),p=pro(h);if(p){const r=ob.r?mida(ob)+9:16;G.strokeStyle="#ff8169";G.lineWidth=2;G.globalAlpha=visible(h)?1:.45;for(let i=0;i<4;i++){G.beginPath();G.arc(...p,r,i*Math.PI/2+.35,i*Math.PI/2+1.22);G.stroke();}G.globalAlpha=1;}}
  if(cam.gel)marques();else if(sensor.on)guia(ob||(cam.on&&!sensor.quadrat&&mode==="apunta"?cam.guia:null));
}
function fons2D(){ // Sense WebGL2: cel pla, estrelles i horitzó
  G.fillStyle=est.sol>-4?"#5f8fc0":est.sol>-12?"#1d2a4a":"#070b18";G.fillRect(0,0,W,H);
  for(const e of EST){if(e.m>est.lim)break;const h=hor(est.M,e.v),p=h[2]>0&&pro(h);if(p)disc(...p,Math.max(.5,(6.5-e.m)*.42),e.bv>1.2?"#ffd2a8":e.bv<.1?"#cfe0ff":"#fff");}
  G.beginPath();let pr=null;for(let i=-160;i<=160;i++){const a=(vista.az+i)*DEG,h=alturaHoritzo(vista.az+i)*DEG,p=pro([Math.cos(h)*Math.cos(a),-Math.cos(h)*Math.sin(a),Math.sin(h)]);if(p){pr?G.lineTo(...p):G.moveTo(...p);pr=p;}}
  G.lineTo(W*3,H*4);G.lineTo(-W*2,H*4);G.fillStyle="#04070d";G.fill();
}

// ---------- Vista ----------
let pintaGL=null;
try{pintaGL=creaGL($("gl"),EST,DADES.viaLactia,()=>brut=true);}catch(e){console.error(e);}
$("gl").addEventListener("webglcontextlost",e=>{e.preventDefault();pintaGL=null;brut=true;});
$("gl").addEventListener("webglcontextrestored",()=>{pintaGL=creaGL($("gl"),EST,DADES.viaLactia,()=>brut=true);brut=true;});

function mides(salta){
  W=innerWidth;H=innerHeight;const r=$("panell").getBoundingClientRect(),est=W<760;
  ins={l:est?0:r.right,b:est?H-r.top:82,t:60};mides.x=ins.l+(W-ins.l)/2;mides.y=ins.t+(H-ins.b-ins.t)/2;
  if(salta||quiet.matches){cx=mides.x;cy=mides.y;}brut=true;
}
function vola(az,alt,fov,t=T,dur=2600){
  alt=lim(alt,-10,89);if(sensor.on){az=vista.az;alt=vista.alt;}
  if(quiet.matches){Object.assign(vista,{az,alt,fov});T=t;brut=true;ui();return;}
  anim={i:performance.now(),dur,a:{...vista,T},b:{az:vista.az+mod(az-vista.az+180,360)-180,alt,fov,T:t}};
}
function miraA(o,fov=vista.fov,t=T){const p=on(o,t);vola(p.az,Math.max(p.alt,Math.min(fov*.3,28)),fov,t);}

let ult=0,ultD=0,ultUI=0;
function quadre(ara){
  requestAnimationFrame(quadre);
  const dt=Math.min(ara-ult,100);ult=ara;
  if(anim){const u=lim((ara-anim.i)/anim.dur,0,1),e=u<.5?4*u**3:1-(-2*u+2)**3/2;for(const k of ["az","alt","fov"])vista[k]=anim.a[k]+(anim.b[k]-anim.a[k])*e;
    vista.fov+=Math.sin(Math.PI*u)*lim(Math.abs(anim.b.az-anim.a.az)*.12,0,22);if(anim.b.T!==anim.a.T)T=anim.a.T+(anim.b.T-anim.a.T)*e;if(u===1){vista.az=mod(vista.az,360);anim=null;ui();}brut=true;}
  else if(ritme>1){T+=dt*ritme;if(T>=nit.b){T=nit.b;atura();}brut=true;}
  else if(viu&&!cam.gel&&Math.abs(Date.now()-T)>2000){T=Date.now();if(T>nit.b)nit=calculaNit(T),liniaNit();brut=true;}
  // En un esdeveniment, la vista segueix l’astre mentre es mou l’hora
  if(visita?.ev&&!anim&&!visita.lliure&&visita.parades[0].cos&&visita.t!==T){visita.t=T;const p=on(cos(visita.parades[0].cos),T);vista.az=p.az;vista.alt=lim(Math.max(p.alt,Math.min(vista.fov*.3,28)),-10,89);brut=true;}
  const rl=cam.on?0:visita?.baix?.03:1;if(rl!==relleu){relleu=rl;brut=true;}
  if(cam.gel&&Math.abs(T-cam.gel.t)>1000){descongela();panellCam();}
  if(sensor.on){if(sensor.pas(dt,ara)){const p=altaz(sensor.cur.F);vista.az=p.az;vista.alt=p.alt;brut=true;}avisos();}
  if(Math.abs(cx-mides.x)+Math.abs(cy-mides.y)>.3){const q=1-Math.exp(-dt/130);cx+=(mides.x-cx)*q;cy+=(mides.y-cy)*q;brut=true;}
  if(visita?.auto&&!anim&&!parla.actiu&&ara>visita.fi)visita.i<visita.parades.length-1?parada(visita.i+1):autoVisita(false);
  if(document.hidden)return;
  if(brut){if(est.t!==T||brut==="tot")calcula();camera();dibuixa();}
  if(pintaGL&&!cam.on&&(brut||(!quiet.matches&&ara-ultD>45))){ultD=ara;pintaGL({...est,W,H,aire:capa.aire?1:0,sol:capa.aire?est.sol:-30,temps:quiet.matches?0:ara/1000%1000+.01,creix:lim(Math.pow(75/vista.fov,.35),.85,1.7)*lim(Math.min(W,H)/800,.8,1.15)});}
  if(brut&&ara-ultUI>120){ultUI=ara;ui();}
  brut=false;
}
const tot=()=>brut="tot";

// ---------- Interfície ----------
const RUMB=["al nord","al nord-est","a l’est","al sud-est","al sud","al sud-oest","a l’oest","al nord-oest"];
const rumb=az=>RUMB[Math.round(mod(az,360)/45)%8];
function comTrobar(p){
  if(p.alt>75)return"Mira <b>gairebé dalt de tot</b>, al zenit.";
  const n=Math.max(1,Math.round(p.alt/10));
  return`Mira <b>${rumb(p.az)}</b>, a uns ${Math.round(p.alt)}° d’altura: ${n===1?"un puny":n+" punys"} amb el braç estirat des de l’horitzó.`;
}
function ui(){
  $("tLloc").textContent=lloc.nom;$("tData").textContent=`${viu?"Ara":"Simulat"}: ${dataLl(T)}, ${hm(T)}`;$("tData").classList.toggle("sim",!viu);
  if($("rellotge")){$("rellotge").hidden=viu;$("rTxt").innerHTML=`Ara són ${hm(Date.now()).startsWith("01")?"la":"les"} <b>${hm(Date.now()).replace(/^0/,"")}</b>. Al mapa veus el cel ${aLes(T,"de")} del ${dataLl(T)}.`;}
  $("hora").value=(T-nit.a)/(nit.b-nit.a)*1000;$("hora").setAttribute("aria-valuetext",hm(T));
  $("bAra").classList.toggle("viu",viu);$("bAra").disabled=viu;
  if(document.activeElement!==$("quan"))$("quan").value=local(T);
  if(mode==="info"&&sel&&!anim)dades();
}
function liniaNit(){
  const C=[[6,"#7fa9cf"],[0,"#d98f72"],[-6,"#6d5470"],[-12,"#263257"],[-18,"#0b1124"]],hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
  const col=s=>{if(s>=6)return C[0][1];if(s<=-18)return C[4][1];const i=C.findIndex(c=>s>=c[0]),[a,x]=C[i-1],[b,y]=C[i],t=(a-s)/(a-b),p=hex(x),q=hex(y);return`rgb(${p.map((v,j)=>Math.round(v+(q[j]-v)*t))})`;};
  const n=nit.passos.length-1;$("linia").style.setProperty("--nit",`linear-gradient(90deg,${nit.passos.map((p,i)=>`${col(p.sol)} ${(i/n*100).toFixed(1)}%`).join()})`);
  const cada=innerWidth<760?3:nit.b-nit.a>13*HORA?2:1,o=[];for(let t=Math.ceil(nit.a/HORA)*HORA;t<nit.b;t+=HORA){const h=+hm(t).slice(0,2),p=(t-nit.a)/(nit.b-nit.a)*100;if(h%cada===0&&p>2&&p<98)o.push(`<span style="left:${p}%">${h} h</span>`);}
  $("hores").innerHTML=o.join("");
}
const pct=t=>(t-nit.posta)/(nit.sortida-nit.posta)*100;
function quanEsVeu(a){const ini=a.de-nit.posta<75*MIN,fi=nit.sortida-a.fins<75*MIN;return ini&&fi?"tota la nit":ini?`fins ${aLes(a.fins)}`:fi?`des ${aLes(a.de,"de")}`:`${hm(a.de)}–${hm(a.fins)}`;}
const llista=x=>x.length<2?x.join(""):x.slice(0,-1).join(", ")+(/^i/i.test(x.at(-1))?" i ":" i ")+x.at(-1);
function inici(){
  if(nit.esp){nit=calculaNit(T);liniaNit();}
  mode="inici";visita=null;sel=null;quadrant=null;parla.para();
  if(sensor.on)return panellApunta();
  const mateixa=Date.now()<nit.b&&Date.now()>nit.posta-20*HORA,pl=nit.astres.filter(a=>a.o.id!=="Moon"),llu=nit.astres.find(a=>a.o.id==="Moon"),pj=pluja();
  const d1=dataLl(nit.posta),frase=[];
  frase.push(nit.ok?`El Sol es pon ${aLes(nit.posta)} i surt ${aLes(nit.sortida)}.`:"En aquesta data i latitud el Sol no fa un cicle normal de dia i nit.");
  frase.push(pl.length?`${pl.length>1?"Es veuen":"Es veu"} a ull nu ${llista(pl.map(a=>a.o.nom))}.`:"Cap planeta no es veu bé a ull nu.");
  if(nit.il>.6&&llu)frase.push("La Lluna farà molta llum i amagarà les estrelles més febles.");else if(nit.il<.25)frase.push("Amb tan poca Lluna, és una bona nit per buscar la Via Làctia.");
  if(pj)frase.push(`També hi ha estels fugaços: els ${pj[0]}.`);
  if(!nit.fosc)frase.push("No s’arriba a fer prou fosc per fer la visita: prova una altra data.");
  const ara=viu&&est.sol<-8;
  $("panell").innerHTML=`<h1>${mateixa?"El cel d’aquesta nit":"El cel del "+esc(d1)}</h1><p>${frase.join(" ")}</p>
  <div class="fila"><button class="pri" id="tNit"${nit.fosc?"":" disabled"}>Comença la visita guiada</button>${ara?'<button id="tAra">Només el que es veu ara</button>':""}<button id="tAgenda">Agenda</button></div><div class="com" id="rellotge" hidden><p id="rTxt"></p><button id="rAra">Veure el cel d’ara</button></div><p class="com" id="proper" hidden></p>
  ${nit.astres.length?`<ul class="astres">${nit.astres.map((a,i)=>`<li><button data-i="${i}"><b>${a.o.id==="Moon"?esc(nit.nomFase)+`, ${Math.round(nit.il*100)}%`:a.o.nom}</b><span>${quanEsVeu(a)}</span><i><s style="left:${lim(pct(a.de),0,100)}%;right:${lim(100-pct(a.fins),0,100)}%"></s></i></button></li>`).join("")}</ul>`:""}`;
  $("tAgenda").onclick=()=>obreAgenda();properEsd();$("rAra").onclick=()=>$("bAra").click();
  $("tNit").onclick=()=>comenca(false);if(ara)$("tAra").onclick=()=>comenca(true);
  $("panell").querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{const a=nit.astres[b.dataset.i],h=altaz(cos(a.o.id).h);if(est.sol<-4&&h.alt>5)tria(a.o,true);else{manual();tria(a.o,true,Math.round(a.max.t));salt=true;}});
  ui();$("panell").scrollTop=0;mides();
}
let salt=false; // cert si s’ha canviat l’hora només per ensenyar un planeta
function tria(o,vola_,t=T){
  sel=o;visita=null;quadrant=null;parla.para();mode="info";tria.t=null;
  $("panell").innerHTML=`<div class="cap"><span>${{estrella:"Estrella",con:"Constel·lació",dso:esc(o.cl||""),cos:o.id==="Sun"?"Estrella":o.id==="Moon"?"Satèl·lit de la Terra":"Planeta"}[o.tipus]}</span><button id="tanca">Tanca</button></div><h2>${esc(o.tipus==="estrella"?nomEst(o):o.nom)}</h2><div id="dades"></div><button id="centra">Centra’l a la vista</button>`;
  salt=false;$("centra").hidden=sensor.on;$("tanca").onclick=()=>salt?(salt=false,avui()):inici();$("centra").onclick=()=>miraA(o);
  T===t?0:tria.t=t;dades(t);mides();$("panell").scrollTop=0;
  if(vola_)miraA(o,o.tipus==="con"?Math.min(vista.fov,58):Math.min(vista.fov,48),t);brut=true;
}
function dades(t=T){
  const o=sel,k=Math.floor(t/MIN);if(dades.k===k&&dades.o===o&&$("dades").innerHTML)return;dades.k=k;dades.o=o;
  const p=on(o,t),f=[],amagat=p.alt<=alturaHoritzo(p.az);let nota=o.nota||CURIOSITAT[o.hip]||"";
  f.push(["Posició ara",p.alt<0?"sota l’horitzó":`${Math.round(p.alt)}° d’altura, ${rumb(p.az)}`]);
  if(o.tipus==="estrella"){if(o.des)f.push(["Designació",`${o.des} ${o.c}`]);if(CONST_CA[o.c])f.push(["Constel·lació",CONST_CA[o.c]]);if(DIST[o.hip])f.push(["Distància",`uns ${num(DIST[o.hip],DIST[o.hip]%1?1:0)} anys llum`]);}
  if(o.tipus==="con"){f.push(["Nom llatí",o.la.replace(/ Ca(put|uda)$/,"")]);const b=EST.find(e=>e.c===o.id);if(b)f.push(["Més brillant",nomEst(b)]);}
  if(o.tipus==="dso")f.push(["Catàleg",o.id==="Hyades"?"Mel 25":o.id]);
  if(o.tipus==="cos"){const v=vCos(o.id,t);if(o.id!=="Sun"){const e=A.Equator(o.id,AT(t),obs,false,true),c=A.Constellation(e.ra,e.dec).symbol;f.push(["Constel·lació",CONST_CA[c]]);}
    f.push(["Distància",o.id==="Moon"?`${num(v.dist*149597870.7/1000)} milers de km`:`${num(v.dist*149.5978707)} milions de km`]);
    if(o.id==="Moon"){const i=A.Illumination("Moon",AT(t)).phase_fraction,fa=A.MoonPhase(AT(t));f.push(["Fase",FASES.find(x=>fa<=x[0])[1]],["Part il·luminada",Math.round(i*100)+"%"]);}else if(o.id!=="Sun")f.push(["Magnitud",num(A.Illumination(o.id,AT(t)).mag,1)]);
    if(o.txt)nota=o.txt;if(o.id==="Sun")nota="No miris mai el Sol directament, i encara menys amb prismàtics o telescopi.";}
  else if(o.m!=null)f.push(["Magnitud",num(o.m,1)]);
  // Sortida, pas pel meridià i posta de les properes 24 h
  if(o.tipus!=="con"){let s=null,q=null,mx=null,ant=null;const z0=o.id==="Sun"||o.id==="Moon"?-.83:-.57;for(let i=0;i<=144;i++){const u=t+i*10*MIN,a=(o.tipus==="cos"&&i%12===0||!dades.v?dades.v=vObj(o,u):dades.v,altaz(hor(rot(u),dades.v)).alt);if(ant!=null){const z=u-10*MIN*(a-z0)/(a-ant);if(ant<z0&&a>=z0&&!s)s=z;if(ant>=z0&&a<z0&&!q)q=z;}if(!mx||a>mx[0])mx=[a,u];ant=a;}dades.v=null;
    if(!s&&!q)f.push(["Avui",mx[0]>0?"no es pon mai":"no surt en aquesta latitud"]);else{if(s)f.push(["Surt",hm(s)]);f.push(["Punt més alt",`${hm(mx[1])}, ${Math.round(mx[0])}°`]);if(q)f.push(["Es pon",hm(q)]);}}
  $("dades").innerHTML=`<dl>${f.map(([a,b])=>`<dt>${a}</dt><dd>${esc(b)}</dd>`).join("")}</dl>${nota?`<p>${esc(nota)}</p>`:""}${p.alt>=0&&!amagat?`<p class="com">${comTrobar(p)}</p>`:""}`;
}

// ---------- Visita guiada ----------
function pluja(){const mig=(nit.posta+nit.sortida)/2,any=+local(mig).slice(0,4);
  for(const p of PLUGES)for(const y of [any-1,any,any+1]){const d=(mig-Date.UTC(y,p[1]-1,p[2]+1))/864e5;if(d>=-p[3]-.5&&d<=p[4]+.5)return[...p,Math.round(d)];}return null;}
function resol(on_){return on_.hip?HIP.get(on_.hip):on_.dso?DSO.find(d=>d.id===on_.dso):{v:vec(on_.ra,on_.dec)};}
function munta(nomes){
  const [a,b]=nomes?[T,T]:nit.fosc,mostres=nomes?[{t:T,M:rot(T)}]:nit.passos.filter(p=>p.t>=a&&p.t<=b),pr=[],durada=Math.max(b-a,1);
  // L’hora de cada parada: la primera en què l’astre ja és prou amunt
  const millor=(v,min)=>{let m=null;for(const p of mostres){const h=altaz(hor(p.M,v)),pt=Math.min(h.alt,42);if(h.alt>=Math.max(min,alturaHoritzo(h.az)+3)&&(!m||pt>m.pt+.5))m={t:p.t,pt,alt:h.alt};}return m;};
  for(const x of nit.astres){
    let m=null;if(nomes){const h=altaz(cos(x.o.id).h);if(h.alt>6)m={t:T};}
    else{const f=x.sr.filter(p=>p.t>=a&&p.t<=b);for(const p of f.length?f:x.sr){const pt=Math.min(p.alt,38);if(!m||pt>m.pt+.5)m={t:p.t,pt};}}
    if(!m)continue;
    if(x.o.id==="Moon"){const cr=nit.fase<180;pr.push({tit:nit.nomFase==="Lluna plena"?"La Lluna plena":`La Lluna, ${nit.nomFase.replace("Lluna ","").toLowerCase()}`,cos:"Moon",t:m.t,con:[],lin:[],camp:40,
      txt:(nit.il>.96?"Il·luminada gairebé del tot, la Lluna mostra bé els «mars», planes fosques de lava solidificada. ":`Té el ${Math.round(nit.il*100)}% de la cara il·luminat, i nit rere nit ${cr?"en veurem més":"en veurem menys"}. Al límit entre la llum i l’ombra hi ressalten els cràters: mira-la amb prismàtics. `)+(nit.il>.6?"Fa tanta llum que tapa les estrelles més febles i la Via Làctia.":"La claror tènue de la part fosca és llum del Sol reflectida per la Terra.")});}
    else{const e=A.Equator(x.o.id,AT(m.t),obs,false,true),c=A.Constellation(e.ra,e.dec).symbol,mi=Math.round(e.dist*499.005/60);
      pr.push({tit:x.o.nom,cos:x.o.id,t:m.t,con:[c],lin:[],camp:48,txt:`${x.o.txt} Aquesta nit és a la constel·lació ${deConst(c)} i la seva llum triga ${mi} minuts a arribar-nos.`});}
  }
  const pj=pluja();if(pj){const v=vec(pj[5],pj[6]);let m=null;for(const p of mostres){const h=altaz(hor(p.M,v)).alt;if(h>15&&(!m||h>m.h))m={t:p.t,h};}
    if(m)pr.push({tit:`Els ${pj[0]}, estels fugaços`,v,radiant:1,t:m.t,con:[],lin:[],camp:70,txt:`Tots semblen sortir d’aquest punt, el radiant, però poden aparèixer arreu del cel. ${pj[8]} ${pj[9]===0?"Aquesta nit és a prop del màxim":pj[9]<0?`El màxim arriba d’aquí a ${-pj[9]===1?"un dia":-pj[9]+" dies"}`:`El màxim va ser fa ${pj[9]===1?"un dia":pj[9]+" dies"}`}: en condicions ideals, uns ${pj[7]} per hora en el màxim, a la pràctica força menys.${nit.il>.6?" Aquesta nit la Lluna hi juga en contra.":""}`});}
  const can=PARADES.map(p=>{const o=resol(p.on),m=millor(o.v,p.min);return m&&{...p,v:o.v,t:m.t,nota:p.p+m.alt/200-(m.t-a)/HORA*.05};}).filter(Boolean).sort((x,y)=>y.nota-x.nota).slice(0,nomes?6:7);
  pr.push(...can);
  // A igual hora, primer el que es pondrà abans
  const despres=p=>p.dp??=on(p.cos?cos(p.cos):p,p.t+2.5*HORA).alt;
  pr.sort((x,y)=>x.t-y.t||despres(x)-despres(y));
  // Repartim les coincidències perquè el cel avanci a poc a poc
  if(!nomes)for(let i=1;i<pr.length;i++)if(pr[i].t<pr[i-1].t+15*MIN){const t=pr[i-1].t+15*MIN,o=pr[i].cos?cos(pr[i].cos):pr[i];if(t<b&&on(o,t).alt>Math.max(12,pr[i].min||0))pr[i].t=t;}
  pr.sort((x,y)=>x.t-y.t);
  const nord=lloc.lat>=0,n=pr.length;
  pr.unshift({tit:nomes?"Què es veu ara mateix":"Comencem quan es fa fosc",t:nomes?T:Math.min(a,pr[0]?.t??a),con:[],lin:[],camp:95,gir:nord?180:0,intro:1,
    txt:`Farem ${n} ${n===1?"parada":"parades"}${nomes?" sense moure el rellotge":" i el temps avançarà del vespre a l’alba"}. Ara mires cap al ${nord?"sud":"nord"}: l’est, on els astres surten, és a ${nord?"l’esquerra":"la dreta"}, i l’oest, on es ponen, a ${nord?"la dreta":"l’esquerra"}. Si surts a fora, dona vint minuts als ulls perquè s’acostumin a la foscor.`});
  pr.push({tit:"Ara et toca a tu",t:pr.at(-1).t,con:[],lin:[],camp:105,gir:nord?180:0,intro:1,txt:"Arrossega el cel per mirar al voltant, toca qualsevol astre per saber què és i mou la barra de baix per veure com gira la nit. A fora, la llum vermella de «Capes» t’ajudarà a conservar la visió nocturna."});
  return pr;
}
function manual(){viu=false;atura();}
function comenca(nomes){tancaPops();if(!nomes)tancaApunta();quadrant=null;visita={parades:munta(nomes),i:0,auto:false,fi:0,nomes};nomes?atura():manual();sel=null;mode="visita";parada(0);}
function parada(i){
  const v=visita,p=v.parades[i],t=v.nomes&&viu?T:p.t;v.i=i;parla.para();
  const o=p.cos?cos(p.cos):p;
  $("panell").innerHTML=`<div class="cap"><span>${i+1} de ${v.parades.length}, ${aLes(t)}</span><button id="surt">Surt de la visita</button></div>
  <div class="punts">${v.parades.map((q,j)=>`<button data-j="${j}" aria-label="${esc(q.tit)}" title="${esc(q.tit)}"${j===i?' aria-current="step"':j<i?' class="fet"':""}></button>`).join("")}</div>
  <h2>${esc(p.tit)}</h2><p>${esc(p.txt)}</p>${p.intro?"":`<p class="com">${comTrobar(on(o,t))}</p>`}
  <div class="fila"><button id="ant"${i?"":" disabled"}>Enrere</button><button id="auto" aria-pressed="${v.auto}">${v.auto?"Pausa":"Automàtic"}</button>${parla.veu?`<button id="veu" aria-pressed="${parla.on}">Veu</button>`:""}<button class="pri" id="seg">${i<v.parades.length-1?"Següent":"Acaba"}</button></div>`;
  $("surt").onclick=inici;$("ant").onclick=()=>parada(i-1);$("seg").onclick=segueix;$("auto").onclick=()=>autoVisita(!v.auto);
  if($("veu"))$("veu").onclick=()=>{parla.on=!parla.on;$("veu").setAttribute("aria-pressed",parla.on);parla.on?parla.digues(p):parla.para();};
  $("panell").querySelectorAll("[data-j]").forEach(b=>b.onclick=()=>parada(+b.dataset.j));
  $("panell").scrollTop=0;mides();v.fi=performance.now()+4000+p.txt.length*62;
  if(p.intro)vola(p.gir,30,p.camp,t);else miraA(o,p.camp,t);
  if(parla.on)parla.digues(p);
}
function segueix(){if(visita.ev)return;visita.i<visita.parades.length-1?parada(visita.i+1):inici();}
function autoVisita(x){visita.auto=x;visita.fi=performance.now()+(x?3500:0);const b=$("auto");b.textContent=x?"Pausa":"Automàtic";b.setAttribute("aria-pressed",x);}
// Lectura en veu alta, només si el navegador té una veu catalana
const parla={veu:null,on:false,actiu:false,
  para(){this.actiu=false;try{speechSynthesis.cancel()}catch{}},
  digues(p){this.para();const u=new SpeechSynthesisUtterance(p.tit+". "+p.txt);u.voice=this.veu;u.lang="ca-ES";u.rate=.96;this.actiu=true;u.onend=u.onerror=()=>{if(this.u===u){this.actiu=false;if(visita)visita.fi=performance.now()+1500;}};this.u=u;speechSynthesis.speak(u);},
  busca(){try{this.veu=speechSynthesis.getVoices().find(v=>/^ca\b/i.test(v.lang))||null}catch{}}};
parla.busca();try{speechSynthesis.addEventListener("voiceschanged",()=>parla.busca())}catch{}

// ---------- Agenda ----------
let agenda={clau:"",ev:null,fil:null},filtre="dest";
const clauAg=()=>`${lloc.lat},${lloc.lon},${Math.floor(Date.now()/HORA/6)}`;
function ambAgenda(fes){
  const k=clauAg();if(agenda.clau===k){agenda.ev?fes(agenda.ev):agenda.espera.push(fes);return;}
  agenda.fil?.terminate();const a=agenda={clau:k,ev:null,fil:null,espera:[fes]};
  const fet=ev=>{if(agenda!==a)return;a.ev=ev;a.fil?.terminate();a.fil=null;a.espera.forEach(f=>f(ev));};
  const aqui=()=>setTimeout(()=>{if(agenda===a&&!a.ev)fet(calculaAgenda(obs,Date.now()));},60);
  // Obert com a fitxer local, el navegador no deixa crear el fil: es calcula aquí mateix
  try{if(location.protocol==="file:")throw 0;const f=a.fil=new Worker("js/agenda-fil.js");f.onmessage=e=>fet(e.data);f.onerror=()=>{a.fil=null;aqui();};f.postMessage({lat:lloc.lat,lon:lloc.lon,ara:Date.now()});}catch{a.fil=null;aqui();}
}
const diaS=t=>F("ds",{weekday:"short"}).format(t).replace(".",""),diaN=t=>F("dn",{day:"numeric"}).format(t),mesA=t=>F("ma",{month:"long",year:"numeric"}).format(t),dataTot=t=>F("dt",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(t);
function falten(t){const d=Math.round((Date.parse(local(t).slice(0,10))-Date.parse(local(Date.now()).slice(0,10)))/864e5);return d<=0?"avui":d===1?"demà":d<60?`d’aquí a ${d} dies`:d<700?`d’aquí a ${Math.round(d/30.4)} mesos`:`d’aquí a ${Math.round(d/365)} anys`;}
function properEsd(){ambAgenda(ev=>{const e=ev.find(x=>x.dest&&(x.exacte||x.t)>Date.now()),p=$("proper");if(!e||!p||mode!=="inici")return;p.hidden=false;p.innerHTML=`Pròxim a l’agenda: <b>${esc(e.tit)}</b>, ${falten(e.exacte||e.t)}.`;});}
const FILTRES=[["dest","Destacats"],["eclipsi","Eclipsis"],["planetes","Planetes"],["pluges","Estels fugaços"],["lluna","Lluna"]];
function obreAgenda(pos=0){
  tancaPops();tancaApunta();mode="agenda";sel=visita=quadrant=null;parla.para();brut=true;
  $("panell").innerHTML=`<div class="cap"><span>Des de ${esc(lloc.nom)}</span><button id="surt">Surt</button></div><h2>Agenda del cel</h2>
  <div class="filtres" role="group" aria-label="Filtra">${FILTRES.map(([k,n])=>`<button data-f="${k}" aria-pressed="${k===filtre}">${n}</button>`).join("")}</div><div id="llista"><p class="suau">Calculant…</p></div>`;
  $("surt").onclick=()=>obreAgenda.lluny?(obreAgenda.lluny=false,avui()):inici();
  $("panell").querySelectorAll("[data-f]").forEach(b=>b.onclick=()=>{filtre=b.dataset.f;obreAgenda();});
  mides();ambAgenda(ev=>{if(mode!=="agenda"||!$("llista"))return;let mes="";
    const l=ev.filter(e=>filtre==="dest"?e.dest:e.tp===filtre);
    $("llista").innerHTML=l.map(e=>{const t=e.exacte||e.t,m=mesA(t),c=m!==mes?`${mes?"</ul>":""}<h3>${m[0].toUpperCase()+m.slice(1)}</h3><ul class="agenda">`:"";mes=m;
      return`${c}<li><button data-e="${ev.indexOf(e)}"${e.tp==="eclipsi"?' class="gran"':""}><i>${diaN(t)}<small>${diaS(t)}</small></i><span><b>${esc(e.tit)}</b>${[hm(t),e.nota].filter(Boolean).map(esc).join(" · ")}</span></button></li>`;}).join("")+(l.length?"</ul>":"<p>No n’hi ha cap de visible en els pròxims mesos.</p>")+`<p class="suau">Només hi surt el que es veu des d’aquí. Els eclipsis, a quatre anys vista; la resta, a tretze mesos.</p>`;
    $("llista").querySelectorAll("[data-e]").forEach(b=>b.onclick=()=>esdeveniment(ev[+b.dataset.e],$("panell").scrollTop));
    mides();$("panell").scrollTop=pos;});
}
// Torna al moment d’obrir l’aplicació: ara, o aquesta nit si encara és de dia
function avui(){atura();anim=null;T=Date.now();viu=true;nit=calculaNit(T);
  if(altSol(T)>-8&&nit.fosc){viu=false;T=T>nit.fosc[1]?T:nit.fosc[0]+45*MIN;}
  liniaNit();calcula();inici();tot();ui();}
function esdeveniment(e,pos){
  obreAgenda.lluny=true;manual();anim=null;mode="event";sel=null;
  T=Math.round(e.t);nit=calculaNit(T);
  if(e.rang||T<nit.a||T>nit.b){const [a,b]=e.rang||[T-6*HORA,T+6*HORA],n=nit;nit={...n,a,b,esp:true,passos:[]};for(let i=0;i<=60;i++){const t=a+(b-a)*i/60;nit.passos.push({t,sol:altSol(t)});}}
  liniaNit();calcula();
  const o=e.cos?cos(e.cos):e.v?e:null,p={...e,v:e.v,con:[],lin:[]};const q=o&&on(o,T),t=e.exacte||e.t,baix=!!q&&!e.radiant&&q.alt<9;visita={parades:[p],i:0,auto:false,ev:true,baix};
  $("panell").innerHTML=`<div class="cap"><span>${esc(dataTot(t))}</span><button id="surt">Agenda</button></div><h2>${esc(e.tit)}</h2><p><b>${hm(t)}</b>, ${falten(t)}${e.nota?`. ${esc(e.nota)}`:""}</p><p>${esc(e.txt)}</p>
  ${e.fases?`<div class="fila fases">${e.fases.map(([n,u])=>`<button data-t="${u}"${Math.abs(u-T)<MIN?' aria-pressed="true"':""}>${n}<small>${hm(u)}</small></button>`).join("")}</div>`:""}
  ${q&&q.alt>0&&e.tp!=="estacions"?`<p class="com">${e.exacte&&Math.abs(e.exacte-T)>20*MIN?`A la pantalla, ${aLes(T)}. `:""}${comTrobar(q)}</p>`:""}${baix?'<p class="suau">A la pantalla l’horitzó és pla perquè es vegi bé. A fora, busca un lloc obert.</p>':""}<button id="ics">Afegeix-ho al calendari</button>`;
  $("surt").onclick=()=>obreAgenda(pos);
  $("panell").querySelectorAll("[data-t]").forEach(b=>b.onclick=()=>{$("panell").querySelectorAll("[data-t]").forEach(x=>x.setAttribute("aria-pressed",x===b));atura();visita.lliure=false;T=+b.dataset.t;tot();miraA(o,e.camp,T);});
  $("ics").onclick=()=>{const u=URL.createObjectURL(new Blob([fitxaCalendari(e,lloc.nom)],{type:"text/calendar"})),a=document.createElement("a");a.href=u;a.download="cel-"+local(t).slice(0,10)+".ics";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2e4);};
  $("panell").scrollTop=0;mides();tot();ui();
  if(o)miraA(o,e.camp,T);else vola(lloc.lat>=0?180:0,35,e.camp,T);
}

// ---------- Mode «Apunta al cel» ----------
function guia(o){
  const x=est.cx,y=est.cy;G.lineWidth=1.6;G.strokeStyle="rgba(238,240,234,.9)";G.beginPath();
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){G.moveTo(x+a*7,y+b*7);G.lineTo(x+a*19,y+b*19);}G.stroke();
  if(!o?.v)return;
  const h=hor(est.M,o.tipus==="cos"?cos(o.id).v:o.v),d=Math.acos(lim(dot(h,est.F),-1,1))/DEG,nom=o.nom||(o.tipus==="estrella"?nomEst(o):"");
  const r=Math.min(W-ins.l,H-ins.b-ins.t)/2-34,p=pro(h),dins=p&&Math.hypot(p[0]-x,p[1]-y)<r-10;
  if(dins){if(d<4&&!quadrant)text("Hi ets",x,y+38,{al:"center",mida:18,pes:700,col:"#ff8169",sempre:1});return;}
  const a=Math.atan2(-dot(h,est.U),dot(h,est.R)),c=Math.cos(a),s=Math.sin(a);
  G.save();G.translate(x+c*r,y+s*r);G.rotate(a);G.beginPath();G.moveTo(20,0);G.lineTo(-8,-15);G.lineTo(-2,0);G.lineTo(-8,15);G.closePath();G.fillStyle="#ff8169";G.fill();G.restore();
  const q=r-46;text(`${nom?nom+", ":""}${Math.round(d)}°`,lim(x+c*q,ins.l+80,W-80),y+s*q,{al:"center",mida:17,pes:700,col:"#fff",sempre:1});
}
let avisDit="";
function avisos(){
  const lluny=Math.abs(T-Date.now())>3*MIN&&!anim&&!cam.gel;
  const k=sensor.estat==="cap"?"cap":sensor.estat==="pla"?"pla":lluny?"hora":sensor.estat==="relatiu"&&mode!=="apunta"&&!quadrant?"rel":"";
  if(k===avisDit)return;avisDit=k;const a=$("avis");a.hidden=!k;
  a.innerHTML={cap:"Aquest aparell no dona dades d’orientació. <button>Surt</button>",pla:"Posa el mòbil pla un moment, amb la pantalla amunt, perquè la brúixola trobi el nord.",hora:"El rellotge no marca l’hora d’ara. <button>Torna a ara</button>",rel:"Sense brúixola: cal quadrar-lo amb un astre. <button>Quadra’l</button>"}[k]||"";
  const b=a.querySelector("button");if(b)b.onclick=k==="cap"?()=>{tancaApunta();inici();}:k==="hora"?()=>$("bAra").click():()=>triaAstre();
  if(mode==="apunta"&&!quadrant)panellApunta();
}
let bloqueig=null;
const desperta=async()=>{try{bloqueig=await navigator.wakeLock?.request("screen");if(!sensor.on)bloqueig?.release();}catch{}};
document.addEventListener("visibilitychange",()=>{if(sensor.on&&!document.hidden)desperta();});
async function obreApunta(){
  tancaPops();
  if(!await sensor.engega()){avisDit="";$("avis").hidden=false;$("avis").innerHTML="No hi ha permís per fer servir els sensors de moviment. Activa’ls als permisos del navegador per a aquesta web i recarrega la pàgina. <button>D’acord</button>";$("avis").querySelector("button").onclick=()=>$("avis").hidden=true;return;}
  $("bApunta").setAttribute("aria-pressed","true");desperta();
  atura();anim=null;viu=true;vista.fov=60;sel=visita=null;avisDit="";$("avis").hidden=true;posaT(Date.now());
}
function tancaApunta(){
  if(!sensor.on)return;tancaCam();sensor.para();quadrant=null;$("bApunta").setAttribute("aria-pressed","false");$("avis").hidden=true;avisDit="";
  try{bloqueig?.release();}catch{}bloqueig=null;vista.alt=lim(vista.alt,-12,89);brut=true;
}
$("bApunta").onclick=()=>{if(sensor.on){tancaApunta();if(mode==="apunta")inici();}else obreApunta();};
$("bApunta").hidden=!(self===top&&isSecureContext&&window.DeviceOrientationEvent&&matchMedia("(pointer:coarse)").matches);
// Col·loca el vídeo perquè el seu centre caigui a la creu, i dona la mateixa escala al mapa
function encaixaCam(){
  const v=$("cam"),w=v.videoWidth,h=v.videoHeight;if(!w)return;
  const baix=ins.l?H-ins.b:$("panell").getBoundingClientRect().top+12,s=Math.max(2*Math.max(cx-ins.l,W-cx)/w,2*Math.max(cy,baix-cy)/h);
  v.style.transform=`translate(${(cx-w*s/2).toFixed(1)}px,${(cy-h*s/2).toFixed(1)}px) scale(${s.toFixed(4)})`;
  est.half=Math.max(w,h)*s/2;est.k=est.half/Math.tan(cam.fov*DEG/2);vista.fov=lim(2*Math.atan((W-ins.l)/2/est.k)/DEG,8,150);
}
async function obreCam(){
  const v=$("cam");let f;
  try{f=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"},width:{ideal:1920},resizeMode:{ideal:"none"}}});}
  catch(e){if(sensor.on&&mode==="apunta")panellApunta(e.name==="NotAllowedError"?"No hi ha permís per fer servir la càmera. Activa’l als permisos del navegador per a aquesta web.":"No s’ha pogut obrir la càmera. Potser la fa servir una altra aplicació.");return;}
  if(!sensor.on){f.getTracks().forEach(t=>t.stop());return;}
  cam.flux?.getTracks().forEach(t=>t.stop());cam.flux=f;v.srcObject=f;try{await v.play();}catch{}
  if(cam.flux!==f)return;
  if(!cam.on)cam.abans=vista.fov;cam.on=true;v.hidden=false;$("gl").hidden=true;if(est.sol<-8)mesLlum(true);else tot();
  if(mode==="apunta"&&!quadrant)panellApunta();
}
function tancaCam(){
  cam.flux?.getTracks().forEach(t=>t.stop());cam.flux=null;if(!cam.on)return;
  cam.on=cam.net=false;cam.gel=cam.guia=null;sensor.gela(false);$("cam").srcObject=null;$("cam").hidden=true;$("gl").hidden=false;vista.fov=cam.abans||60;tot();
}
// De nit: exposició llarga si la càmera ho permet (Android) i imatge aclarida
function mesLlum(x){
  cam.llum=x;$("cam").classList.toggle("llum",x);tot();
  try{const t=cam.flux.getVideoTracks()[0],c=t.getCapabilities?.()||{};
    if(c.exposureMode?.includes("manual")&&c.exposureTime)t.applyConstraints({advanced:[x?{exposureMode:"manual",exposureTime:Math.min(c.exposureTime.max,1250),...(c.iso?{iso:Math.min(c.iso.max,3200)}:{})}:{exposureMode:"continuous"}]}).catch(()=>{});}catch{}
}
document.addEventListener("visibilitychange",()=>{if(!cam.on)return;if(document.hidden)cam.flux?.getTracks().forEach(t=>t.stop());else if(!cam.gel)obreCam();});
// L’astre més fàcil de trobar ara mateix i on és
function consell(){
  const o=candidats()[0];if(!o)return null;const p=altaz(hor(rot(T),o.v));
  return{o,txt:`${o.id==="Moon"?"la Lluna":o.nom}, ${rumb(p.az)}, ${p.alt<25?"baix":p.alt<50?"a mitja altura":"molt amunt"}`};
}
const botoNet=()=>`<button id="net">${cam.net?"Mostra":"Amaga"} el mapa</button>`;
function posaNet(){$("net").onclick=()=>{cam.net=!cam.net;$("net").textContent=`${cam.net?"Mostra":"Amaga"} el mapa`;brut=true;};}
function panellCam(missatge){
  if(cam.gel)return panellGel(missatge);
  const c=sensor.quadrat?null:consell();cam.guia=c?.o||null;
  const txt=missatge||(sensor.quadrat?"Toca un punt del cel per saber què és. Si els cercles es desvien, congela la imatge i torna-ho a quadrar.":`Aguanta el mòbil quiet i toca un punt blanc que vegis a la imatge: et diré què és.${c?` Ara el més fàcil és ${c.txt}.`:""}`);
  $("panell").innerHTML=`<div class="cap"><span>${esc(lloc.nom)}, càmera i mapa</span><button id="surt">Surt</button></div><p>${esc(txt)}</p>
  <div class="fila"><button class="pri" id="congela">Congela la imatge</button>${botoNet()}<button id="llum" aria-pressed="${cam.llum}">Més llum</button><button id="zero">Restableix</button><button id="senseCam">Sense càmera</button></div>`;
  $("surt").onclick=()=>{tancaApunta();inici();};$("congela").onclick=congela;posaNet();$("llum").onclick=()=>{mesLlum(!cam.llum);$("llum").setAttribute("aria-pressed",cam.llum);};
  $("zero").onclick=()=>{sensor.quadre=sensor.incl=0;sensor.quadrat=false;cam.fov=FOVCAM;desa("camfov",FOVCAM);desa("camfovOk",0);brut=true;panellCam();};
  $("senseCam").onclick=()=>{tancaCam();panellApunta();};$("panell").scrollTop=0;mides();brut=true;
}
// Imatge congelada: es toca un punt real i després l’astre que és. Els punts es desen en mitjos costats llargs
// de la imatge des del centre, així no depenen de la mida de la pantalla ni del panell.
function congela(){
  const v=$("cam"),w=v.videoWidth,h=v.videoHeight;if(!w||!sensor.cru)return;
  v.pause();sensor.gela(true);const s=Math.min(1,1500/Math.max(w,h)),c=document.createElement("canvas");c.width=Math.round(w*s);c.height=Math.round(h*s);
  let img=null;try{const x=c.getContext("2d",{willReadFrequently:true});if(cam.llum)x.filter="brightness(2.4) contrast(1.15)";x.drawImage(v,0,0,c.width,c.height);img=x.getImageData(0,0,c.width,c.height);}catch{}
  cam.gel={t:T,img,M:rot(T),punt:null,parells:[]};cam.guia=null;panellGel();
}
function descongela(){
  if(!cam.gel)return;cam.gel=null;sensor.gela(false);brut=true;
  if(cam.flux?.getVideoTracks()[0]?.readyState==="live")$("cam").play().catch(()=>{});else if(cam.on)obreCam();
}
const nomAstre=o=>o.nom||nomEst(o);
// Què pot ser el punt tocat: tots els astres que la càmera pot captar, del més probable al menys
function probables(){
  const g=cam.gel,cand=[];
  for(const o of [...COS.filter(c=>c.id==="Moon"||PLANETA[c.id]&&c.m<2.6),...EST.filter(e=>e.m<2.6&&e.nom)]){const h=hor(g.M,o.v);if(h[2]>.02)cand.push({o,h,m:o.id==="Moon"?-3:o.m});}
  if(!g.punts){const i=g.img;g.punts=[];if(i){const k=Math.max(i.width,i.height)/2;g.punts=puntsBrillants(i.data,i.width,i.height,.025*k).map(p=>({u:(p.x-i.width/2)/k,v:(i.height/2-p.y)/k,n:p.n}));}}
  return proposa({cru:sensor.gelat.cru,nord:sensor.gelat.nord,cand,punt:g.punt,punts:g.punt.clar?g.punts:[],parells:g.parells,ini:{quadre:sensor.quadre,incl:sensor.incl,fov:cam.fov,fovs:llegeix("camfovOk",0)||g.parells.length?null:[cam.fov,...[91,77,64].filter(f=>Math.abs(f-cam.fov)>6)]},quadrat:sensor.quadrat});
}
const ambArt=o=>o.id==="Moon"?"la Lluna":nomAstre(o);
// Diu el resultat amb la seguretat que té, i per què
function resposta(c){
  const g=cam.gel,[a,b]=c,p=a?.p||0,pre=g.punt.clar?"":"No hi veig cap punt clar, però pel lloc que has tocat: ";
  if(p<.3&&!g.punt.clar)return{t:"Aquí no hi veig cap punt",x:"Toca just a sobre d’un punt blanc. Si a ull nu el veus però a la foto no hi surt, torna-ho a provar amb el mòbil ben recolzat."};
  if(p<.3)return{t:"No ho tinc clar",x:`No encaixa prou amb cap astre brillant. Podria ser un avió, un satèl·lit, un llum o una estrella feble. Si es mou, no és una estrella.`};
  const s=a.suport.map(ambArt),gr=Math.round(Math.abs(a.dAz));
  let x=s.length?`A la imatge també ${s.length>1?"surten":"surt"} ${s.length>1?s.slice(0,-1).join(", ")+" i "+s.at(-1):s[0]}, just on toca.`:g.parells.length?`Encaixa amb ${g.parells.map(q=>ambArt(q.o)).join(" i ")}.`:a.o.m<-1||a.o.id==="Moon"?"És l’astre més brillant d’aquesta zona.":"És l’astre brillant que hi encaixa més bé.";
  if(!g.parells.length&&gr>=2)x+=` El seu cercle és a uns ${gr}° d’aquí: la brúixola es desvia una mica.`;
  if(p>=.8&&g.punt.clar)return{t:`Segurament és ${ambArt(a.o)}`,x};
  return{t:`Podria ser ${ambArt(a.o)}`,x:pre+(pre?x[0].toLowerCase()+x.slice(1):x)+(b&&b.p>.08?` Però també podria ser ${ambArt(b.o)}.`:"")+(g.parells.length?"":" Si no ho saps segur, prova-ho amb un altre punt.")};
}
function panellGel(missatge){
  const g=cam.gel,n=g.parells.length,tots=g.punt?probables():[],c=tots.filter((q,i)=>i<4&&(i===0?q.p>=.3:q.p>.01)).map(q=>q.o),r=g.punt&&!missatge?resposta(tots):null;
  const txt=missatge||(r?r.x
    :n===0?"Toca un punt blanc de la imatge i et diré què és. Ja pots abaixar el mòbil."
    :n===1?`Quadrat amb ${ambArt(g.parells[0].o)}. Toca un altre punt blanc per comprovar-ho i ajustar la mida.`
    :`Quadrat amb ${g.parells.map(p=>ambArt(p.o)).join(" i ")}.${g.error>1.2?` Hi queda un marge d’uns ${num(g.error,0)}°.`:""}`);
  $("panell").innerHTML=`<div class="cap"><span>Imatge congelada</span><button id="surt">Surt</button></div>${r?`<h2>${esc(r.t)}</h2>`:""}<p>${esc(txt)}</p>
  ${c.length?`<div class="fila si"><button class="pri" data-i="0">${esc(`Sí, és ${ambArt(c[0])}`)}</button></div>${c.length>1?`<p class="suau">O bé:</p><div class="fila si">${c.slice(1).map((o,i)=>`<button data-i="${i+1}">${esc(nomAstre(o))}</button>`).join("")}</div>`:""}`:""}
  <div class="fila">${g.punt?'<button id="altre">Toca un altre punt</button>':n?'<button class="pri" id="fet">Fet</button><button id="desfes">Desfés</button>':'<button id="fet">Torna a la càmera</button>'}${botoNet()}</div>`;posaNet();
  $("surt").onclick=()=>{tancaApunta();inici();};$("panell").querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>aparella(c[+b.dataset.i],tots.find(q=>q.o===c[+b.dataset.i]).fov));
  if($("altre"))$("altre").onclick=()=>{g.punt=null;if(g.viu&&!n){descongela();panellCam();}else panellGel();};
  if($("fet"))$("fet").onclick=()=>{cam.net=false;descongela();panellCam();};
  if($("desfes"))$("desfes").onclick=()=>{const p=g.parells.pop();Object.assign(sensor,p.abans.s);cam.fov=p.abans.fov;desa("camfov",cam.fov);g.error=0;panellGel();};
  $("panell").scrollTop=0;mides();brut=true;
}
function tocaGel(x,y,R){
  const g=cam.gel;
  if(!g.punt){
    let u=(x-est.cx)/est.half,v=(est.cy-y)/est.half,clar=false,gran=false;const i=g.img;
    if(i){const k=Math.max(i.width,i.height)/2,busca=r=>puntBrillant(i.data,i.width,i.height,i.width/2+u*k,i.height/2-v*k,R*1.3/est.half*k,r*k);let p=busca(.025);
      // La Lluna, sobreexposada, és una taca més grossa
      for(const r of [.05,.09])if(!p&&(p=busca(r))){if(p.c<40)p=null;else gran=true;}
      if(p){u=(p.x-i.width/2)/k;v=(i.height/2-p.y)/k;clar=true;g.n=p.c;}}
    const ja=g.parells.find(q=>Math.hypot(q.u-u,q.v-v)<.02);if(ja)return panellGel(`Aquest punt és ${ambArt(ja.o)}: ja l’has marcat.`);
    g.punt={u,v,n:clar?g.n:0,clar,gran};return panellGel();
  }
  let m=null;for(const o of [...COS.filter(c=>c.id!=="Sun"),...EST.filter(e=>e.m<=3.3)]){const h=hor(g.M,o.v),p=visible(h)&&pro(h);if(!p)continue;const d=Math.hypot(p[0]-x,p[1]-y)+(o.id==="Moon"?0:o.m*3);if(d<R*1.6&&(!m||d<m.d))m={d,o};}
  if(m)aparella(m.o);else panellGel("Aquí no hi ha cap cercle. Toca el cercle d’un astre o tria’l a la llista.");
}
function aparella(o,fov=cam.fov){
  const g=cam.gel,nou={o,h:hor(g.M,o.v),u:g.punt.u,v:g.punt.v,abans:{s:{quadre:sensor.quadre,incl:sensor.incl,quadrat:sensor.quadrat,estat:sensor.estat},fov:cam.fov}};
  const s=resolParells(sensor.gelat.cru,sensor.gelat.nord,[...g.parells,nou],{quadre:sensor.quadre,incl:sensor.incl,fov});
  g.punt=null;
  // Els sensors d’inclinació s’equivoquen poc: si cal alçar molt el mapa, o la mida surt absurda, no és aquell astre
  if(Math.abs(s.incl)>10||s.error>3||s.fov<33||s.fov>108)return panellGel(g.parells.length?`${nomAstre(o)} no encaixa amb ${nomAstre(g.parells[0].o)}. Una de les dues deu ser una altra: torna a marcar el punt o desfés l’anterior.`:`Aquest punt no pot ser ${nomAstre(o)}: hauria d’estar a una altra altura. Torna’l a marcar i tria un altre astre.`);
  g.parells.push(nou);g.error=s.error;sensor.quadre=s.quadre;sensor.incl=s.incl;sensor.quadrat=true;sensor.estat="ok";
  cam.fov=s.fov;desa("camfov",s.fov);if(g.parells.length>1)desa("camfovOk",1);panellGel();
}
function marques(){
  const g=cam.gel,m=(p,col)=>{const x=est.cx+p.u*est.half,y=est.cy-p.v*est.half;G.beginPath();for(const [a,b] of [[1,1],[1,-1],[-1,1],[-1,-1]]){G.moveTo(x+a*8,y+b*8);G.lineTo(x+a*17,y+b*17);}G.lineWidth=2.4;G.strokeStyle=col;G.stroke();};
  g.parells.forEach(p=>m(p,"#8fe3b0"));if(g.punt)m(g.punt,"#ff8169");
}
function panellApunta(missatge){
  if(cam.on){mode="apunta";quadrant=null;return panellCam(missatge);}
  mode="apunta";quadrant=null;
  const txt=missatge||(sensor.estat==="relatiu"?"Aquest mòbil no té brúixola. Quadra’l amb un astre perquè la pantalla coincideixi amb el cel.":sensor.quadrat?"Ja l’has quadrat. Si el cel es desvia, torna-hi.":"Mou el mòbil i la pantalla mostrarà el que té al darrere. La brúixola es pot desviar uns quants graus: quadra-la amb un astre que reconeguis. Toca una estrella per saber quina és.");
  $("panell").innerHTML=`<div class="cap"><span>${esc(lloc.nom)}, ara</span><button id="surt">Surt</button></div><h2>Apunta al cel</h2><p>${esc(txt)}</p>
  <div class="fila">${navigator.mediaDevices?.getUserMedia?'<button class="pri" id="ambCam">Obre la càmera</button>':""}<button id="quadra">${sensor.quadrat?"Comprova-ho amb un altre astre":"Quadra-ho amb un astre"}</button>${est.sol<-8?'<button id="tAra">Visita del que es veu ara</button>':""}</div>`;
  $("surt").onclick=()=>{tancaApunta();inici();};$("quadra").onclick=triaAstre;if($("ambCam"))$("ambCam").onclick=obreCam;if($("tAra"))$("tAra").onclick=()=>comenca(true);
  $("panell").scrollTop=0;mides();brut=true;
}
// Astres fàcils de reconèixer; mai el Sol, ni res massa a prop del zenit, on l’azimut no és precís
function candidats(){
  const M=rot(T),sol=est.sol,r=[];
  for(const o of [cos("Moon"),...COS.filter(c=>PLANETA[c.id]),...EST.filter(e=>e.m<1.4&&e.nom)]){
    const h=altaz(hor(M,o.v)),m=o.id==="Moon"?-12:o.m;
    if(h.alt<10||h.alt>65||h.alt<alturaHoritzo(h.az)||(o.id==="Moon"?est.il<.04:sol>(m<-1.5?-5:-9)||m>1.4))continue;r.push({o,m});}
  const grup=x=>x.o.tipus==="cos"?0:1;return r.sort((a,b)=>grup(a)-grup(b)||a.m-b.m).slice(0,6).map(x=>x.o);
}
function triaAstre(){
  mode="apunta";sel=visita=null;parla.para();quadrant=null;const c=candidats();
  $("panell").innerHTML=`<div class="cap"><span>Quadrar el cel</span><button id="surt">Enrere</button></div><h2>Quin d’aquests veus?</h2>${c.length?`<div class="tria">${c.map((o,i)=>`<button data-i="${i}">${esc(o.nom)}</button>`).join("")}</div><p class="suau">Tria’n un que reconeguis segur. La Lluna i els planetes són els més fàcils.</p>`:"<p>Ara mateix no hi ha cap astre prou brillant i ben situat. Torna-ho a provar quan sigui fosc.</p>"}`;
  $("surt").onclick=()=>panellApunta();$("panell").querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>quadraAmb(c[+b.dataset.i]));
  $("panell").scrollTop=0;mides();brut=true;
}
function quadraAmb(o,avis){
  quadrant=o;const n=o.id==="Moon"?"la Lluna":o.nom;
  $("panell").innerHTML=`<div class="cap"><span>Quadrar amb ${esc(n)}</span><button id="surt">Enrere</button></div>${avis?`<p class="com">${esc(avis)}</p>`:""}<p>${comTrobar(on(o,T))} Apunta-hi la part de darrere del mòbil fins que l’astre real quedi tapat just darrere la creu. No facis cas de la posició a la pantalla.</p><div class="fila"><button class="pri" id="aqui">Quadra-ho aquí</button></div>`;
  $("surt").onclick=triaAstre;
  $("aqui").onclick=()=>{
    const abans=sensor.quadrat,r=sensor.quadra(on(o,T),performance.now());
    if(!r)return quadraAmb(o,"Encara no arriben dades dels sensors. Espera un moment.");
    if(!r.ok){const g=Math.round(Math.abs(r.dAlt));return quadraAmb(o,`No quadra: ${n} és uns ${g}° més ${r.dAlt>0?"amunt":"avall"} d’on apuntes. Comprova que sigui aquest astre i aguanta el mòbil de cara.`);}
    const g=Math.round(Math.abs(r.dAz)),gr=g===1?"1 grau":g+" graus";
    panellApunta(!abans?`Fet, he corregit ${gr}. Per assegurar-te’n, comprova-ho amb un altre astre que quedi lluny d’aquest.`:g<=4?`Ben quadrat: amb ${n} només hi havia ${gr} de diferència.`:`Amb ${n} hi havia ${gr} de diferència i ho he corregit. Allunya’t de metalls i de fundes amb imant, i torna-ho a comprovar.`);
  };
  $("panell").scrollTop=0;mides();brut=true;
}

// ---------- Controls ----------
function atura(){ritme=1;$("bPlay").setAttribute("aria-pressed","false");$("bPlay").setAttribute("aria-label","Accelera el temps");}
$("bPlay").onclick=()=>{if(ritme>1){atura();ui();return;}if(visita?.auto)autoVisita(false);if(anim)T=anim.b.T,anim=null;viu=false;if(T>=nit.b-MIN||T<nit.a)T=nit.a;ritme=900;$("bPlay").setAttribute("aria-pressed","true");$("bPlay").setAttribute("aria-label","Atura el temps");ui();};
$("hora").oninput=e=>{salt=false;manual();anim=null;if(visita?.auto)autoVisita(false);$("panell").querySelectorAll("[data-t]").forEach(b=>b.setAttribute("aria-pressed",false));T=Math.round(nit.a+e.target.value/1000*(nit.b-nit.a));tot();ui();};
$("bAra").onclick=()=>{if(visita?.ev)visita=null;atura();anim=null;viu=true;posaT(Date.now());};
function posaT(t){T=t;nit=calculaNit(T);liniaNit();calcula();sel?(ui(),dades()):inici();tot();ui();}
const POPS=[["bLloc","pLloc"],["bCerca","pCerca"],["bCapes","pCapes"]];
function tancaPops(ex){for(const [b,p] of POPS)if(p!==ex){$(p).hidden=true;$(b).setAttribute("aria-expanded","false");}}
for(const [b,p] of POPS)$(b).onclick=()=>{tancaPops(p);const o=$(p).hidden;$(p).hidden=!o;$(b).setAttribute("aria-expanded",o);if(o&&p==="pCerca"){$("q").value="";cerca();$("q").focus();}};
$("lloc").innerHTML=LLOCS.map(l=>`<option>${l[0]}</option>`).join("")+'<option value="*">Altres coordenades</option>';
function posaLloc(l){lloc=l;desa("lloc",l);obs=new A.Observer(l.lat,l.lon,0);const c=LLOCS.some(x=>x[0]===l.nom);$("lloc").value=c?l.nom:"*";$("coords").hidden=c;$("lat").value=l.lat;$("lon").value=l.lon;}
const zona=()=>Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC";
const canvia=l=>{posaLloc(l);sel=visita=null;posaT(T);};
$("lloc").onchange=e=>{const l=LLOCS.find(x=>x[0]===e.target.value);l?canvia({nom:l[0],lat:l[1],lon:l[2],tz:l[3]||"Europe/Madrid"}):canvia({...lloc,nom:"Coordenades pròpies",tz:zona()});};
$("lat").onchange=$("lon").onchange=()=>{const a=parseFloat($("lat").value),b=parseFloat($("lon").value);if(isFinite(a)&&isFinite(b))canvia({nom:"Coordenades pròpies",lat:lim(a,-89.9,89.9),lon:lim(b,-180,180),tz:zona()});};
if(self===top&&navigator.geolocation&&isSecureContext){$("bGeo").hidden=false;$("bGeo").onclick=()=>{$("bGeo").textContent="Buscant…";navigator.geolocation.getCurrentPosition(p=>{$("bGeo").textContent="Fes servir la meva ubicació";canvia({nom:"La meva ubicació",lat:+p.coords.latitude.toFixed(2),lon:+p.coords.longitude.toFixed(2),tz:zona()});},()=>$("bGeo").textContent="No s’ha pogut obtenir la ubicació");};}
$("quan").onchange=e=>{const t=deLocal(e.target.value);if(isFinite(t)&&t>-6e12&&t<8e12){manual();anim=null;visita=null;posaT(t);}};
$("capes").innerHTML=CAPES.map(([k,n])=>`<label for="c-${k}"><input type="checkbox" id="c-${k}"${capa[k]?" checked":""}>${n}</label>`).join("");
const vermell=()=>$("vermell").hidden=!capa.vermell;vermell();
CAPES.forEach(([k])=>$("c-"+k).onchange=e=>{capa[k]=e.target.checked;desa("capes",capa);vermell();tot();});
$("qual").value=qual;$("qual").onchange=e=>{qual=+e.target.value;desa("qual",qual);tot();};
const pla=s=>s.normalize("NFD").replace(/[\u0300-\u036f·’']/g,"").toLowerCase();
const INDEX=[...COS,...CON.filter((c,i)=>CON.findIndex(d=>d.id===c.id)===i),...DSO,...EST.filter(e=>e.nom)].map(o=>({o,n:o.nom,k:[o.nom,o.orig,o.la,o.tipus==="dso"?o.id:""].filter(Boolean).map(pla)}));
function cerca(){
  const q=pla($("q").value.trim()),r=q?INDEX.map(x=>({x,s:Math.min(...x.k.map(k=>k.startsWith(q)?0:k.includes(" "+q)?1:k.includes(q)?2:9))})).filter(r=>r.s<9).sort((a,b)=>a.s-b.s).slice(0,8).map(r=>r.x):["Moon","Jupiter","Saturn"].map(i=>INDEX.find(x=>x.o.id===i));
  $("res").innerHTML=r.map((x,i)=>`<li><button data-i="${i}">${esc(x.n)}<span>${{cos:x.o.id==="Sun"||x.o.id==="Moon"?"":"planeta",con:"constel·lació",dso:"cel profund",estrella:"estrella"}[x.o.tipus]}</span></button></li>`).join("")||"<li>No hi ha cap astre amb aquest nom.</li>";
  $("res").querySelectorAll("button").forEach((b,i)=>b.onclick=()=>{tancaPops();tria(r[i].o,true);});
}
$("q").oninput=cerca;$("q").onkeydown=e=>{if(e.key==="Enter")$("res").querySelector("button")?.click();};

// Arrossegar, pessigar, roda i toc
const D=$("dib"),dits=new Map();let mogut=0,sep=0;
const zoom=(f,x,y)=>{if(cam.on){cam.fov=lim(cam.fov*f,30,110);desa("camfov",cam.fov);brut=true;return;}if(sensor.on)x=null;if(anim){T=anim.b.T;anim=null;}const v=lim(vista.fov*f,8,150);camera();const a=x!=null&&altaz(despro(x,y));vista.fov=v;if(a){camera();const b=altaz(despro(x,y));if(vista.alt<75){vista.az=mod(vista.az+mod(a.az-b.az+180,360)-180,360);vista.alt=lim(vista.alt+a.alt-b.alt,-12,89);}}brut=true;};
D.onpointerdown=e=>{tancaPops();D.setPointerCapture(e.pointerId);dits.set(e.pointerId,[e.clientX,e.clientY]);mogut=dits.size>1?99:0;sep=0;};
D.onpointermove=e=>{const a=dits.get(e.pointerId);if(!a)return;const b=[e.clientX,e.clientY];
  if(dits.size===2){dits.set(e.pointerId,b);const [p,q]=[...dits.values()],s=Math.hypot(p[0]-q[0],p[1]-q[1]);if(sep)zoom(sep/s,(p[0]+q[0])/2,(p[1]+q[1])/2);sep=s;return;}
  mogut+=Math.hypot(b[0]-a[0],b[1]-a[1]);if(cam.on&&mogut>=12&&!quadrant){dits.set(e.pointerId,b);const g=1/(est.k*DEG);sensor.arrossega((b[0]-a[0])*g,(b[1]-a[1])*g);brut=true;return;}
  if(mogut<5||sensor.on)return;if(anim){T=anim.b.T;anim=null;}
  if(visita?.ev)visita.lliure=true;
  dits.set(e.pointerId,b);const g=1/(est.k*DEG);vista.az=mod(vista.az-(b[0]-a[0])*g/Math.max(.18,Math.cos(vista.alt*DEG)),360);vista.alt=lim(vista.alt+(b[1]-a[1])*g,-12,89);brut=true;};
D.onpointerup=D.onpointercancel=e=>{if(!dits.delete(e.pointerId))return;sep=0;if(cam.on&&mogut>=12&&!dits.size&&mode==="apunta"&&!quadrant)panellCam();if(mogut<(cam.on?12:sensor.on?30:5)&&e.type==="pointerup"&&!dits.size)toca(e.clientX,e.clientY,e.pointerType==="touch"?26:16);};
D.addEventListener("wheel",e=>{e.preventDefault();zoom(Math.exp(lim(e.deltaY,-120,120)*.0016),e.clientX,e.clientY);},{passive:false});
function toca(x,y,R){
  if(quadrant)return; // un toc accidental no ha d’interrompre el calibratge
  if(cam.gel)return tocaGel(x,y,R);
  // Amb la càmera en marxa, tocar un punt blanc real congela la imatge i diu què és
  if(cam.on&&!sensor.quadrat&&mode==="apunta"){congela();if(cam.gel){cam.gel.viu=true;tocaGel(x,y,R);if(cam.gel.punt?.clar)return;descongela();return panellCam("Aquí no hi veig cap punt de llum. Toca just a sobre d’un punt blanc, o congela la imatge per mirar-la amb calma.");}}
  let m=null;const prova=(o,h,pes)=>{const p=visible(h)&&pro(h);if(!p)return;const d=Math.hypot(p[0]-x,p[1]-y)-pes;if(d<R&&(!m||d<m.d))m={d,o};};
  for(const c of COS)prova(c,c.h,R>20?26:14);if(capa.profund&&est.lim>2.5)for(const d of DSO)if(d.m<est.lim+(vista.fov<45?3:.6))prova(d,hor(est.M,d.v),5);
  for(const e of EST){if(e.m>est.lim)break;prova(e,hor(est.M,e.v),(5-e.m)*(R>20?5:1.8));}
  // Apuntant amb el mòbil: si el toc no encerta cap astre, val el que hi ha a la creu
  if(!m&&sensor.on&&(x!==est.cx||y!==est.cy))return toca(est.cx,est.cy,48);
  if(m)tria(m.o,false);else if(mode==="info")inici();
}
addEventListener("keydown",e=>{
  if(e.key==="Escape"){tancaPops();return;}
  if(/INPUT|SELECT/.test(e.target.tagName)||e.ctrlKey||e.metaKey||e.altKey)return;
  const d=vista.fov*.08;
  if(e.key==="+"||e.key==="=")zoom(.85);else if(e.key==="-")zoom(1.18);
  else if(visita&&e.key==="ArrowRight"&&e.target!==D){segueix();}
  else if(visita&&e.key==="ArrowLeft"&&e.target!==D){if(visita.i&&!visita.ev)parada(visita.i-1);}
  else if(e.key.startsWith("Arrow")&&(e.target===D||e.target===document.body)){anim=null;if(e.key==="ArrowLeft")vista.az=mod(vista.az-d,360);if(e.key==="ArrowRight")vista.az=mod(vista.az+d,360);if(e.key==="ArrowUp")vista.alt=lim(vista.alt+d,-12,89);if(e.key==="ArrowDown")vista.alt=lim(vista.alt-d,-12,89);brut=true;e.preventDefault();}
});
setInterval(()=>{if(!document.hidden&&!anim)ui();},15000);
addEventListener("resize",()=>{mides(true);liniaNit();});
const ro=new ResizeObserver(()=>mides());ro.observe($("panell"));
document.fonts?.ready.then(()=>brut=true);

// ---------- Arrencada ----------
posaLloc(lloc);nit=calculaNit(T);
// De dia, obrim el cel d’aquesta nit quan ja és fosc
if(altSol(T)>-8&&nit.fosc){viu=false;T=T>nit.fosc[1]?T:nit.fosc[0]+45*MIN;}
if(lloc.lat<0)vista.az=0;
{const m=nit.astres.map(a=>({a,h:on(a.o,T)})).filter(x=>x.h.alt>8&&x.h.alt<65&&x.a.o.id!=="Moon")[0];const o=on(HIP.get(26311),T);if(o.alt>15&&lloc.lat>0)vista.az=o.az,vista.alt=lim(o.alt*.65,22,30);else if(m)vista.az=m.h.az;}
liniaNit();calcula();inici();mides(true);ui();requestAnimationFrame(quadre);
}
