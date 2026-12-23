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
  reinicia(){this.cru=null;this.cur=null;this.nord=null;this.quadre=0;this.incl=0;this.quadrat=false;this.estat="espera";this.hist=[];}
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
  // Suavitza el tremolor. Torna true si la vista ha canviat.
  pas(dt,ara){
    if(!this.cru)return false;
    const g=(this.nord||0)+this.quadre,[F,U]=inclina(giraAz(this.cru.F,g),giraAz(this.cru.U,g),this.incl),c=this.cur;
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
