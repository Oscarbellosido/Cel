// Fotos de la càmera: suma uns quants fotogrames alineats per reduir el soroll, hi busca els punts de llum i
// aclareix la imatge. Tot es fa al mateix aparell. Les posicions (u, v) van en mitjos costats llargs de la
// imatge, des del centre, cap a la dreta i cap amunt.
"use strict";
const Foto=(()=>{
const LIN=Float32Array.from({length:256},(_,i)=>Math.pow(i/255,2.2)),lin=x=>x<=0?0:x>=255?1:LIN[x|0]+(LIN[(x|0)+1]-LIN[x|0])*(x-(x|0));
const mediana=(a,n=a.length)=>{const s=n===a.length?a:a.subarray(0,n);s.sort();return s[n>>1]||0;};

// ---------- Suma de fotogrames ----------
// Imatge en gris: sencera o amb blocs de 4×4 píxels
function gris(d,w,h){const n=w*h,o=new Float32Array(n);for(let i=0,k=0;i<n;i++,k+=4)o[i]=d[k]*.3+d[k+1]*.59+d[k+2]*.11;return{I:o,w,h};}
function redueix({I,w,h}){
  const W=w>>2,H=h>>2,o=new Float32Array(W*H);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0;for(let j=0,k=4*(y*w+x);j<4;j++,k+=w)s+=I[k]+I[k+1]+I[k+2]+I[k+3];o[y*W+x]=s/16;}
  return{I:o,w:W,h:H};
}
// Mostra suavitzada (centre i quatre veïns) d’una imatge en gris; NaN a fora
function mostra(I,w,h,x,y){
  const a=x|0,b=y|0;if(!(x>=1&&y>=1&&a<w-2&&b<h-2))return NaN;
  const s=x-a,t=y-b,i=b*w+a,j=i+w,p=(1-s)*(1-t),q=s*(1-t),r=(1-s)*t,u=s*t;
  return((I[i]*2+I[i-1]+I[i+1]+I[i-w]+I[j])*p+(I[i+1]*2+I[i]+I[i+2]+I[i+1-w]+I[j+1])*q+(I[j]*2+I[j-1]+I[j+1]+I[i]+I[j+w])*r+(I[j+1]*2+I[j]+I[j+2]+I[i+1]+I[j+1+w])*u)/6;
}
// Píxels amb més contrast de cada zona de la imatge, amb la derivada respecte de girar la càmera (tres eixos)
function trets({I,w,h},f,per){
  const nx=9,ny=Math.max(5,Math.round(nx*h/w)),n=w*h,G=new Float32Array(n),q=(x,y)=>mostra(I,w,h,x,y);
  for(let y=3;y<h-3;y++)for(let x=3,i=y*w+3;x<w-3;x++,i++)G[i]=Math.abs(I[i+2]-I[i-2])+Math.abs(I[i+2*w]-I[i-2*w]);
  const m=new Float32Array(Math.ceil(n/7));for(let i=0,j=0;i<n;i+=7)m[j++]=G[i];
  const sol=Math.max(1.5,3.2*mediana(m)),out=[],val=new Float32Array(Math.ceil(w/nx+2)*Math.ceil(h/ny+2));
  for(let b=0;b<ny;b++)for(let a=0;a<nx;a++){
    const x0=Math.max(3,Math.floor(a*w/nx)),y0=Math.max(3,Math.floor(b*h/ny)),x1=Math.min(w-3,Math.floor((a+1)*w/nx)),y1=Math.min(h-3,Math.floor((b+1)*h/ny));
    let c=0;for(let y=y0;y<y1;y++)for(let i=y*w+x0;i<y*w+x1;i++)if(G[i]>sol)val[c++]=G[i];if(!c)continue;
    const tall=c>per?val.subarray(0,c).sort()[c-per]:sol;c=0;
    for(let y=y0;y<y1&&c<per;y++)for(let x=x0;x<x1&&c<per;x++){const g=G[y*w+x];if(!(g>=tall&&g>sol))continue;c++;
      const gx=(q(x+1,y)-q(x-1,y))/2,gy=(q(x,y+1)-q(x,y-1))/2,X=(x-w/2)/f,Y=(h/2-y)/f,v=q(x,y);if(!(gx*gx+gy*gy>0))continue;
      out.push({X,Y,v,g,j:[f*(gx*-X*Y+gy*(1+Y*Y)),f*(gx*(1+X*X)-gy*X*Y),f*(-gx*Y-gy*X)]});}
  }
  return out;
}
// Matriu que diu on cau, després de girar la càmera o (vector de gir, radiants), cada direcció (X, Y, 1)
function matriu(o){
  const a=Math.hypot(...o),s=a<1e-7?1:Math.sin(a)/a,c=a<1e-7?.5:(1-Math.cos(a))/a/a,[p,q,r]=o;
  return[1-c*(q*q+r*r),c*p*q-s*r,c*p*r+s*q,c*p*q+s*r,1-c*(p*p+r*r),c*q*r-s*p,c*p*r-s*q,c*q*r+s*p,1-c*(p*p+q*q)];
}
// Diferència mitjana entre els trets de la referència i el fotograma girat o
function encert(tr,{I,w,h},f,o,k){
  const m=matriu(o);let s=0,n=0;
  for(const t of tr){const z=m[6]*t.X+m[7]*t.Y+m[8],v=mostra(I,w,h,w/2+f*(m[0]*t.X+m[1]*t.Y+m[2])/z,h/2-f*(m[3]*t.X+m[4]*t.Y+m[5])/z);if(v===v){s+=Math.min(30,Math.abs(v*k-t.v));n++;}}
  return n<Math.max(12,tr.length*.4)?1e9:s/n;
}
// Afina el gir o fins que els trets de la referència coincideixin amb el fotograma. Torna {o, cost}
function afina(tr,im,f,o,k,voltes){
  const {I,w,h}=im,R=new Float32Array(tr.length);o=o.slice();let esc=12;
  for(let v=0;v<voltes;v++){
    const M=[[0,0,0,0],[0,0,0,0],[0,0,0,0]],m=matriu(o);let n=0;
    for(const t of tr){
      const z=m[6]*t.X+m[7]*t.Y+m[8],s=mostra(I,w,h,w/2+f*(m[0]*t.X+m[1]*t.Y+m[2])/z,h/2-f*(m[3]*t.X+m[4]*t.Y+m[5])/z);if(s!==s)continue;
      const r=s*k-t.v,p=1/(1+(r/esc)**2)**2;R[n++]=Math.abs(r);
      for(let a=0;a<3;a++){const u=t.j[a]*p;for(let b=a;b<3;b++)M[a][b]+=u*t.j[b];M[a][3]-=u*r;}}
    if(n<12)return{o,cost:1e9};
    esc=Math.max(2,2.5*mediana(R.slice(0,n)));
    M[1][0]=M[0][1];M[2][0]=M[0][2];M[2][1]=M[1][2];for(let i=0;i<3;i++)M[i][i]*=1.001;
    for(let i=0;i<3;i++){const p=M[i][i]||1e-9;for(let j=i;j<4;j++)M[i][j]/=p;for(let t=0;t<3;t++)if(t!==i){const q=M[t][i];for(let j=i;j<4;j++)M[t][j]-=q*M[i][j];}}
    for(let i=0;i<3;i++)o[i]+=M[i][3];
    if(Math.hypot(M[0][3],M[1][3],M[2][3])*f<.03)break;
  }
  return{o,cost:encert(tr,im,f,o,k)};
}
// Gir de la càmera entre dues lectures dels sensors, en els eixos de la imatge
function girEntre(a,b){
  const P=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2],X=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],Ra=X(a.F,a.U),Rb=X(b.F,b.U);
  return[(P(b.F,a.U)-P(b.U,a.F))/2,(P(Rb,a.F)-P(b.F,Ra))/2,(P(b.U,Ra)-P(Rb,a.U))/2];
}
class Suma{
  // f: distància focal en píxels de la imatge de treball. Amb clar, només en guarda la claror: és més ràpid, i per buscar
  // astres no cal el color
  constructor(w,h,f,clar=false){Object.assign(this,{w,h,f,clar,n:0,vistos:0,sum:new Float32Array(w*h*(clar?1:3)),pes:new Uint8Array(w*h),o:[0,0,0],costos:[],petits:[],F:[0,0,0],U:[0,0,0]});}
  // Afegeix un fotograma RGBA, amb la lectura dels sensors d’aquell moment si n’hi ha.
  // El primer fa de referència; els que no hi encaixen es descarten
  afegeix(d,cru){
    const {w,h,f}=this,g=gris(d,w,h),p=redueix(g);let mitj=0;for(const x of p.I)mitj+=x;mitj/=p.I.length;this.vistos++;
    if(!this.n){this.mitj=mitj;this.cru=cru;this.petit=trets(p,f/4,25);this.gran=trets(g,f,16);this.forts=this.petit.slice().sort((a,b)=>b.g-a.g).slice(0,160);this.acumula(d,g.I,this.o,1);this.apunta(cru,this.o);return true;}
    const k=Math.max(.5,Math.min(2,(this.mitj+1)/(mitj+1))),ini=[this.o,[0,0,0]];if(cru&&this.cru)ini.push(girEntre(this.cru,cru));
    // Primer, des d’on era i des d’on diuen els sensors. La cerca ampla només si això no va bé i si millora molt:
    // les fileres de finestres s’assemblen entre elles i enganyen
    let m=null;const prova=(o,q=1)=>{const r=afina(this.petit,p,f/4,o,k,8);if(!m||r.cost*q<m.cost)m=r;};ini.forEach(o=>prova(o));
    if(m.cost<1e8&&m.cost>1.35*(this.petits.length?mediana(Float32Array.from(this.petits)):0)+.8){
      let q=null;const base=m.o,pas=8/f;for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){const o=[base[0]+i*pas,base[1]+j*pas,base[2]],c=encert(this.forts,p,f/4,o,k);if(!q||c<q.c)q={o,c};}
      prova(q.o,1.4);}
    const r=afina(this.gran,g,f,m.o,k,5),ref=this.costos.length?mediana(Float32Array.from(this.costos)):0;
    // Sense prou detalls per comparar (només cel), val el que diuen els sensors
    const o=r.cost<1e8?r.o:ini.at(-1);if(Math.hypot(...o)*f>.25*w||r.cost<1e8&&ref&&r.cost>1.6*ref+1)return false;
    if(r.cost<1e8)this.costos.push(r.cost);if(m.cost<1e8)this.petits.push(m.cost);this.o=o;this.acumula(d,g.I,o,k);this.apunta(cru,o);return true;
  }
  acumula(d,g,o,k){
    const {w,h,f,sum,clar,pes}=this,m=matriu(o);this.n++;
    if(!o[0]&&!o[1]&&!o[2]){for(let i=0,j=0,q=0;i<pes.length;i++,q+=4){if(clar)sum[i]+=g[i]*k;else{sum[j++]+=d[q]*k;sum[j++]+=d[q+1]*k;sum[j++]+=d[q+2]*k;}pes[i]++;}return;}
    for(let y=0,n=0,c=0;y<h;y++){const Y=(h/2-y)/f;let A=m[0]*(-w/2/f)+m[1]*Y+m[2],B=m[3]*(-w/2/f)+m[4]*Y+m[5],Z=m[6]*(-w/2/f)+m[7]*Y+m[8];
      for(let x=0;x<w;x++,n++,c+=3,A+=m[0]/f,B+=m[3]/f,Z+=m[6]/f){
        const a=w/2+f*A/Z,b=h/2-f*B/Z;if(!(a>=0&&b>=0&&a<w-1&&b<h-1))continue;
        const i=a|0,j=b|0,s=a-i,t=(b-j)*k,q=k-t,p0=(1-s)*q,p1=s*q,p2=(1-s)*t,p3=s*t,l=j*w+i;pes[n]++;
        if(clar){sum[n]+=g[l]*p0+g[l+1]*p1+g[l+w]*p2+g[l+w+1]*p3;continue;}
        const e=4*l,z=e+4*w;sum[c]+=d[e]*p0+d[e+4]*p1+d[z]*p2+d[z+4]*p3;sum[c+1]+=d[e+1]*p0+d[e+5]*p1+d[z+1]*p2+d[z+5]*p3;sum[c+2]+=d[e+2]*p0+d[e+6]*p1+d[z+2]*p2+d[z+6]*p3;}}
  }
  // Cap on mirava la càmera a la primera imatge, segons els sensors de cada fotograma. Fent-ne la mitjana, el tremolor
  // de la mà i el retard entre la imatge i els sensors queden compensats
  apunta(cru,o){
    if(!cru)return;const m=matriu(o),R=creu(cru.F,cru.U);
    for(let i=0;i<3;i++){this.F[i]+=R[i]*m[2]+cru.U[i]*m[5]+cru.F[i]*m[8];this.U[i]+=R[i]*m[1]+cru.U[i]*m[4]+cru.F[i]*m[7];}
  }
  orientacio(){const u=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l);},F=u(this.F),d=prod(F,this.U);return{F,U:u(this.U.map((x,i)=>x-d*F[i]))};}
  // Mitjana de tot el que s’ha sumat: {w, h, n} i rgb o, si només és la claror, g
  imatge(){
    const {w,h,sum,pes,n,clar}=this,o=new Float32Array(sum.length);
    for(let i=0,j=0;i<pes.length;i++){const p=1/(pes[i]||1);if(clar)o[i]=sum[i]*p;else{o[j]=sum[j++]*p;o[j]=sum[j++]*p;o[j]=sum[j++]*p;}}
    return clar?{w,h,n,g:o}:{w,h,n,rgb:o};
  }
}

// ---------- Punts de llum ----------
// Mesura fons i soroll per rajoles i busca-hi els punts. Els camps de cada punt: u, v; n, contrast; s, contrast en
// sorolls; f, llum total; d, diàmetre; cel, si el voltant és llis com el cel; gran, si és una taca com la Lluna.
// zen: on cau el zenit, per saber cap on és amunt a cada lloc de la imatge
function analitza({w,h,rgb,g},zen=[0,1,0]){
  const N=w*h,k=Math.max(w,h)/2,b=new Float32Array(N),tmp=new Float32Array(N);
  if(!g){g=new Float32Array(N);for(let i=0,j=0;i<N;i++,j+=3)g[i]=rgb[j]*.3+rgb[j+1]*.59+rgb[j+2]*.11;}
  for(let y=0;y<h;y++)for(let x=1,i=y*w+1;x<w-1;x++,i++)tmp[i]=(g[i-1]+g[i]+g[i+1])/3;
  for(let i=w;i<N-w;i++)b[i]=(tmp[i-w]+tmp[i]+tmp[i+w])/3;
  const t=Math.max(12,Math.round(k*.032)),nx=Math.floor(w/t),ny=Math.floor(h/t),fons=new Float32Array(nx*ny),soroll=new Float32Array(nx*ny),va=new Float32Array(t*t),di=new Float32Array(2*t*t);
  for(let q=0;q<nx*ny;q++){let n=0,m=0;const x0=(q%nx)*t,y0=(q/nx|0)*t;
    for(let y=y0;y<y0+t;y+=2)for(let x=x0;x<x0+t;x+=2){if(x<1||y<1||x>w-6||y>h-6)continue;const i=y*w+x;va[n++]=b[i];di[m++]=Math.abs(b[i+4]-b[i]);di[m++]=Math.abs(b[i+4*w]-b[i]);}
    fons[q]=mediana(va,n);soroll[q]=mediana(di,m)/.954;}
  const ord=Float32Array.from(soroll).sort(),base=Math.max(.2,ord[ord.length*.2|0]),llis=Uint8Array.from(soroll,s=>s<2.6*base+.5?1:0),zona=new Int16Array(nx*ny),vora=new Uint8Array(nx*ny);
  // Una rajola amb un esglaó de claror és una vora: una teulada, una façana…
  const m2=t>>1;for(let q=0;q<nx*ny;q++){if(!llis[q])continue;let lo=1e9,hi=-1e9;
    for(let c=0;c<4;c++){let n=0;const x0=(q%nx)*t+(c&1)*m2,y0=(q/nx|0)*t+(c>>1)*m2;for(let y=y0;y<y0+m2;y+=2)for(let x=x0;x<x0+m2;x+=2)va[n++]=b[Math.min(h-2,y)*w+Math.min(w-2,x)];const v=mediana(va,n);lo=Math.min(lo,v);hi=Math.max(hi,v);}
    vora[q]=hi-lo>2+2*base+.06*fons[q]?1:0;}
  const an={w,h,k,g,b,rgb,t,nx,ny,fons,soroll,base,llis,zona};
  an.sor=(x,y)=>Math.max(.3,base*.8,soroll[Math.min(ny-1,y/t|0)*nx+Math.min(nx-1,x/t|0)]);
  // Cel: la rajola i gairebé totes les del voltant són llises
  an.celA=(x,y)=>{const a=Math.min(nx-1,x/t|0),c=Math.min(ny-1,y/t|0);if(!llis[c*nx+a])return false;let s=0,m=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(a+i>=0&&a+i<nx&&c+j>=0&&c+j<ny){m++;s+=llis[(c+j)*nx+a+i];}return s>=m-2;};
  // Al voltant d’una taca grossa cal mirar més enllà del seu halo
  an.volta=(x,y)=>{const a=x/t|0,c=y/t|0;let s=0,m=0;for(let j=-5;j<6;j++)for(let i=-5;i<6;i++)if(Math.max(Math.abs(i),Math.abs(j))>2&&a+i>=0&&a+i<nx&&c+j>=0&&c+j<ny){m++;s+=llis[(c+j)*nx+a+i];}return m?s/m:0;};
  an.anells=[.0125,.025].map(r=>anell(w,r*k));
  an.punts=busca(an);for(const p of an.punts)p.volta=an.volta(w/2+p.u*k,h/2-p.v*k); // abans de treure’n els edificis
  // Mida d’un punt en aquesta foto: els més petits que s’hi veuen
  const ds=Float32Array.from(an.punts.filter(p=>!p.gran&&p.s>7),p=>p.d).sort();an.psf=Math.max(.004,Math.min(.0073,ds.length?ds[ds.length*.2|0]:.005));
  // Una façana fosca també és llisa, però té finestres, i a sota d’una finestra no hi pot haver cel. Una finestra és un
  // llum ample amb uns quants més a la vora i algun que no li quedi a sota: així la Lluna damunt d’una teulada no ho sembla
  const amples=llumsAmples(an),rel=(q,u,v)=>{let x=zen[0]-q.u*zen[2],y=zen[1]-q.v*zen[2];const l=Math.hypot(x,y)||1,a=u-q.u,b=v-q.v;x/=l;y/=l;return[Math.abs(a*y-b*x),a*x+b*y];}; // [de costat, amunt]
  const fin=amples.filter(p=>{let n=0,c=0;for(const q of amples)if(q!==p){const [s,m]=rel(p,q.u,q.v),d=Math.hypot(s,m);if(d<.15){n++;if(m>-.35*d)c++;}}return n>2&&c>0;});
  // Les de la filera de dalt sovint són petites: ho és tot llum més ample que un punt que toqui dues finestres segures
  for(let v=0;v<3;v++){const nous=an.punts.filter(p=>p.d>1.4*an.psf&&p.s>20&&!fin.some(q=>Math.hypot(q.u-p.u,q.v-p.v)<.006)&&fin.filter(q=>{const [s,m]=rel(q,p.u,p.v);return s<.09&&m>-.02&&m<.05;}).length>1);if(!nous.length)break;fin.push(...nous);}
  const casa=(u,v)=>fin.some(q=>{const [s,m]=rel(q,u,v);return m<.03&&s<Math.min(.12,.035+Math.max(0,-m)*.35);});an.amples=amples;
  for(let c=0;c<ny;c++)for(let a=0;a<nx;a++)if(casa(((a+.5)*t-w/2)/k,(h/2-(c+.5)*t)/k))llis[c*nx+a]=0;
  for(const p of an.punts)p.cel=p.cel&&!casa(p.u,p.v)&&(p.gran||an.celA(w/2+p.u*k,h/2-p.v*k));
  an.punts.sort((a,c)=>c.cel-a.cel||c.gran-a.gran||c.s-a.s);
  // Trossos de cel connectats: rajoles llises de costat, sense cap vora i de claror semblant
  let z=0;for(let i0=0;i0<nx*ny;i0++){if(zona[i0]||!llis[i0]||vora[i0])continue;const pila=[i0];zona[i0]=++z;
    while(pila.length){const i=pila.pop(),x=i%nx;for(const j of [x?i-1:-1,x<nx-1?i+1:-1,i-nx,i+nx])if(j>=0&&j<nx*ny&&llis[j]&&!vora[j]&&!zona[j]&&Math.abs(fons[i]-fons[j])<3+2*base+.08*fons[i]){zona[j]=z;pila.push(j);}}}
  // Número del tros de cel d’una posició, o 0 si no és cel
  an.cel=(u,v)=>{const x=w/2+u*k,y=h/2-v*k;if(!(x>=0&&y>=0&&x<w&&y<h)||!an.celA(x,y))return 0;const a=Math.min(nx-1,x/t|0),c=Math.min(ny-1,y/t|0);if(zona[c*nx+a])return zona[c*nx+a];
    for(let j=-1;j<2;j++)for(let i=-1;i<2;i++)if(a+i>=0&&a+i<nx&&c+j>=0&&c+j<ny&&zona[(c+j)*nx+a+i])return zona[(c+j)*nx+a+i];return 0;};
  return an;
}
const anell=(w,r)=>{const o=[];for(let i=0;i<12;i++)o.push(Math.round(r*Math.sin(i*Math.PI/6))*w+Math.round(r*Math.cos(i*Math.PI/6)));o.r=Math.ceil(r)+2;return o;};
// Contrast d’un píxel respecte dels anells del voltant, o null si no és un punt aïllat
function contrast(an,i,sg,min){
  const c=an.b[i],v=[];
  for(const a of an.anells){v.length=0;for(const q of a)v.push(an.b[i+q]);v.sort((x,y)=>x-y);
    const fo=(v[5]+v[6])/2,n=c-fo;if(n>min*sg&&c-v[11]>.4*n&&v[11]-v[0]<.8*n+3*sg)return{n,fo};}
  return null;
}
function mesura(an,x,y,q,sg){
  const {w,h,k,g,b}=an,r=Math.max(4,Math.round(.0085*k)),mig=q.fo+q.n/2;let s=0,sx=0,sy=0,f=0,m=0;const l0=lin(q.fo);
  for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){if(i*i+j*j>r*r)continue;const p=(y+j)*w+x+i,e=b[p]-q.fo;if(b[p]>mig)m++;f+=lin(g[p])-l0;if(e>q.n*.3){s+=e;sx+=e*i;sy+=e*j;}}
  const X=x+(s?sx/s:0),Y=y+(s?sy/s:0);
  return{u:(X-w/2)/k,v:(h/2-Y)/k,n:q.n,s:q.n/sg,f:Math.max(f,1e-6),d:2*Math.sqrt(m/Math.PI)/k,pic:q.fo+q.n,cel:an.celA(X,Y),gran:false};
}
function busca(an){
  const {w,h,k,b}=an,m=an.anells[1].r,out=[],taques=busquesTaques(an);
  for(let y=m;y<h-m;y++)for(let x=m,i=y*w+m;x<w-m;x++,i++){
    const c=b[i];if(c<b[i-1]||c<b[i+1]||c<b[i-w]||c<b[i+w]||c-b[i+an.anells[1][0]]<1||c-b[i+an.anells[1][6]]<1)continue;
    const sg=an.sor(x,y),q=contrast(an,i,sg,5);if(!q)continue;
    let cim=true;for(let j=-3;cim&&j<=3;j++)for(let a=-3;a<=3;a++)if(b[i+j*w+a]>c){cim=false;break;}
    if(cim)out.push(mesura(an,x,y,q,sg));}
  const bons=[...taques];for(const p of out.sort((a,c)=>(c.cel-a.cel)||c.s-a.s))if(!bons.some(q=>Math.hypot(q.u-p.u,q.v-p.v)<Math.max(.012,q.d)))bons.push(p);
  return bons;
}
// Llums més amples que un punt, encara que estiguin junts o no siguin rodons: finestres, rètols i fanals
function llumsAmples(an){
  const {w,h,k,b,t,nx,ny,fons,base,soroll}=an,q=4,W=Math.floor(w/q),H=Math.floor(h/q),p=new Float32Array(W*H),vist=new Uint8Array(W*H),out=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const X=x*q+2,Y=y*q+2,i=Math.min(ny-1,Y/t|0)*nx+Math.min(nx-1,X/t|0);p[y*W+x]=b[Y*w+X]-fons[i]-Math.max(10,8*Math.max(base,soroll[i]));}
  for(let i0=0;i0<W*H;i0++){if(vist[i0]||p[i0]<=0)continue;const pila=[i0],l=[];vist[i0]=1;let mx=0;
    while(pila.length){const i=pila.pop(),x=i%W;l.push(i);mx=Math.max(mx,p[i]);for(const j of [x?i-1:-1,x<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<W*H&&!vist[j]&&p[j]>0){vist[j]=1;pila.push(j);}}
    let n=0,sx=0,sy=0;for(const i of l)if(p[i]>mx*.4){n++;sx+=i%W;sy+=i/W|0;}
    if(n>2&&2*Math.sqrt(n/Math.PI)*q/k>1.7*an.psf)out.push({u:((sx/n+.5)*q-w/2)/k,v:(h/2-(sy/n+.5)*q)/k});}
  return out;
}
// Taques rodones més clares que tot el seu voltant: la Lluna, que surt sobreexposada, o un fanal
function busquesTaques(an){
  const {w,h,k,b}=an,q=4,W=Math.floor(w/q),H=Math.floor(h/q),p=new Float32Array(W*H),vist=new Uint8Array(W*H),out=[],v=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++)p[y*W+x]=b[(y*q+2)*w+x*q+2];
  for(const R of [.03,.06,.1]){
    const r=R*k/q,m=Math.ceil(r)+1,an12=[...Array(16)].map((_,i)=>Math.round(r*Math.sin(i*Math.PI/8))*W+Math.round(r*Math.cos(i*Math.PI/8)));
    for(let y=m;y<H-m;y++)for(let x=m,i0=y*W+m;x<W-m;x++,i0++){
      const c=p[i0];if(vist[i0]||c-p[i0+an12[0]]<14||c-p[i0+an12[8]]<14||c<p[i0-1]||c<p[i0+1]||c<p[i0-W]||c<p[i0+W])continue;
      v.length=0;for(const j of an12)v.push(p[i0+j]);v.sort((a,b)=>a-b);const fo=v[8],n=c-fo;if(c-v[15]<.55*n||v[15]-v[0]>.5*n+4)continue;
      // Taca a mitja altura: ha de ser compacta i rodona
      const sol=fo+n/2,pila=[i0],fets=[i0];vist[i0]=1;let N=0,sx=0,sy=0,s=0,xa=W,xb=0,ya=H,yb=0;
      while(pila.length&&N<4*r*r){const i=pila.pop(),X=i%W,Y=i/W|0,e=p[i]-fo;N++;s+=e;sx+=e*X;sy+=e*Y;xa=Math.min(xa,X);xb=Math.max(xb,X);ya=Math.min(ya,Y);yb=Math.max(yb,Y);
        for(const j of [X?i-1:-1,X<W-1?i+1:-1,i-W,i+W])if(j>=0&&j<W*H&&!vist[j]&&p[j]>=sol){vist[j]=1;pila.push(j);fets.push(j);}}
      const A=xb-xa+1,B=yb-ya+1,D=Math.max(A,B),X=(sx/s)*q+2,Y=(sy/s)*q+2;let d=2*Math.sqrt(N/Math.PI)*q/k;
      // Amb pocs blocs, la mida no és prou fina: es torna a mesurar píxel a píxel
      if(N<20){const z=Math.ceil(D*q*.8)+4,x0=Math.max(0,Math.round(X)-z),x1=Math.min(w-1,Math.round(X)+z),y0=Math.max(0,Math.round(Y)-z),y1=Math.min(h-1,Math.round(Y)+z);let mx=0,m=0;
        for(let y=y0;y<=y1;y++)for(let i=y*w+x0;i<=y*w+x1;i++)mx=Math.max(mx,b[i]);for(let y=y0;y<=y1;y++)for(let i=y*w+x0;i<=y*w+x1;i++)if(b[i]>(fo+mx)/2)m++;d=2*Math.sqrt(m/Math.PI)/k;}
      if(D>1.3*r||N<2||Math.min(A,B)<D*.55||N<.55*A*B||d<.0085){for(const j of fets)vist[j]=0;vist[i0]=1;continue;}
      out.push({u:(X-w/2)/k,v:(h/2-Y)/k,n,s:99,f:N*q*q*lin(c),d,pic:c,cel:an.volta(X,Y)>=.55,gran:true});}}
  return out;
}
// El punt més clar a prop d’on s’ha tocat; amb menys exigència que a la cerca general
function puntA(an,u,v,R){
  let m=null;for(const p of an.punts){const d=Math.hypot(p.u-u,p.v-v);if(d<R){const n=Math.log(1+p.s)*(1-.5*d/R)+(p.gran?1:0);if(!m||n>m.n)m={n,p};}}
  if(m)return m.p;
  const {w,h,k,b}=an,x0=w/2+u*k,y0=h/2-v*k,r=R*k,M=an.anells[1].r;let t=null;
  for(let y=Math.max(M,Math.round(y0-r));y<=Math.min(h-M-1,y0+r);y++)for(let x=Math.max(M,Math.round(x0-r));x<=Math.min(w-M-1,x0+r);x++){
    const d=Math.hypot(x-x0,y-y0);if(d>r)continue;const i=y*w+x;if(b[i]<b[i-1]||b[i]<b[i+1]||b[i]<b[i-w]||b[i]<b[i+w])continue;
    const sg=an.sor(x,y),q=contrast(an,i,sg,3.6);if(q&&(!t||q.n*(1-.5*d/r)>t.p))t={p:q.n*(1-.5*d/r),x,y,q,sg};}
  if(!t)return null;const p=mesura(an,t.x,t.y,t.q,t.sg);an.punts.push(p);return p;
}
// ---------- Imatge per ensenyar ----------
// Aclareix els tons foscos amb una corba suau: no torna negre res ni crema els llums. Al cel, a més, dobla el
// contrast del que sobresurt del fons, que són les estrelles. Torna els píxels RGBA
function aclareix(an,fort=true){
  const {w,h,rgb,b,t,nx,ny,fons,soroll,llis,base}=an,o=new Uint8ClampedArray(w*h*4),cel=Float32Array.from(fons.filter((_,i)=>llis[i])),y=Math.max(.5,mediana(cel.length?cel:fons.slice()))/255;
  // El cel ha de quedar cap a 46 de 255, però sense que el soroll es faci massa visible
  const g=fort?Math.max(1,Math.min(12,3.5/base,.18*(1-y)/(y*.82))):1,C=new Uint8ClampedArray(1024);for(let i=0;i<1024;i++){const v=i/1023;C[i]=255*v*g/(1+(g-1)*v);}
  const corba=v=>C[v<=0?0:v>=255?1023:v*4.0117+.5|0];
  for(let Y=0,i=0,j=0,q=0;Y<h;Y++){
    const c=Math.max(0,Math.min(ny-1.001,Y/t-.5)),c0=c|0,cf=c-c0,c1=Math.min(ny-1,c0+1);
    for(let X=0;X<w;X++,i++,j+=3,q+=4){
      const a=Math.max(0,Math.min(nx-1.001,X/t-.5)),a0=a|0,af=a-a0,a1=Math.min(nx-1,a0+1),k0=c0*nx+a0,k1=c0*nx+a1,k2=c1*nx+a0,k3=c1*nx+a1;let r=rgb[j],v=rgb[j+1],z=rgb[j+2];
      if(fort&&llis[k0]&&llis[k1]&&llis[k2]&&llis[k3]){
        const f=(fons[k0]*(1-af)+fons[k1]*af)*(1-cf)+(fons[k2]*(1-af)+fons[k3]*af)*cf,d=b[i]-f,s=Math.max(base,soroll[k0]);
        if(d>2.5*s){const p=Math.min(1,(d/s-2.5)/3);r+=(r-f)*p;v+=(v-f)*p;z+=(z-f)*p;}}
      const l=r*.3+v*.59+z*.11;if(g>1.5&&l<20){const c=.3+.035*l;r=l+(r-l)*c;v=l+(v-l)*c;z=l+(z-l)*c;} // al soroll de les zones fosques, menys color
      o[q]=corba(r);o[q+1]=corba(v);o[q+2]=corba(z);o[q+3]=255;}}
  return o;
}

// ---------- Reconeixement ----------
// Quins astres són els punts del cel de la foto? Fa coincidir cada punt amb cada astre possible, hi encaixa la resta
// i compara totes les solucions per probabilitats: quant s’hauria d’haver equivocat la brúixola, amb quina precisió
// cauen els punts al seu lloc, quins astres brillants s’haurien de veure i no hi són, i la casualitat.
const rad=Math.PI/180,prod=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],creu=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const PREC=.0035; // precisió esperada de les posicions
const TOC=3.8; // un punt que algú toca té més números de ser un astre que un llum qualsevol; ajustat amb tocs simulats
// Cap on mira la càmera amb les correccions p = [gir, inclinació, tombat (graus), logaritme del focus]
function mira(cru,nord,p){
  const q=nord+p[0],[F,V]=inclina(giraAz(cru.F,q),giraAz(cru.U,q),p[1]),S=creu(F,V),c=Math.cos(p[2]*rad),s=Math.sin(p[2]*rad);
  return{F,U:V.map((x,i)=>x*c+S[i]*s),R:S.map((x,i)=>x*c-V[i]*s),f:Math.exp(p[3])};
}
const veu=(m,h)=>{const d=prod(h,m.F);return d<.2?null:[m.f*prod(h,m.R)/d,m.f*prod(h,m.U)/d];};
// Gir i inclinació que porten l’astre h al punt q
function ancora(cru,nord,q,h,lf){
  const f=Math.exp(lf),R=creu(cru.F,cru.U),l=Math.hypot(cru.F[0],cru.F[1])||1e-9;let w=cru.F.map((x,i)=>x*f+R[i]*q.u+cru.U[i]*q.v);const n=Math.hypot(...w);w=w.map(x=>x/n);
  let i=0;if(l>.02){const a=(w[0]*cru.F[0]+w[1]*cru.F[1])/l,s=h[2]/Math.hypot(a,w[2]);if(Math.abs(s)>1)return null;
    const e=Math.atan2(w[2],a),x=[Math.asin(s)-e,Math.PI-Math.asin(s)-e].map(t=>difAz(t/rad,0));i=Math.abs(x[0])<Math.abs(x[1])?x[0]:x[1];w=inclina(cru.F,w,i)[1];}
  return[difAz(difAz(azDe(h),azDe(w)),nord),i,0,lf];
}
// Mínims quadrats: ajusta p perquè els astres caiguin als seus punts, sense allunyar-se gaire del que diuen els sensors (ini ± sg)
function encaixa(cru,nord,par,p,ini,sg,voltes=3){
  const n=4,pas=[.02,.02,.02,.0005];let det=0;p=p.slice();
  for(let t=0;t<voltes;t++){
    const M=[0,1,2,3].map(i=>[0,1,2,3,4].map(j=>j===i?1/sg[i]**2:0)),m0=mira(cru,nord,p),ms=pas.map((s,j)=>{const z=p.slice();z[j]+=s;return mira(cru,nord,z);});
    for(let i=0;i<n;i++)M[i][4]=-(i?p[i]-ini[i]:difAz(p[0],ini[0]))/sg[i]**2;
    for(const q of par){const a=veu(m0,q.h);if(!a)continue;const d=ms.map((m,j)=>{const b=veu(m,q.h)||a;return[(b[0]-a[0])/pas[j]/PREC,(b[1]-a[1])/pas[j]/PREC];}),r=[(a[0]-q.u)/PREC,(a[1]-q.v)/PREC];
      for(let i=0;i<n;i++){for(let j=0;j<n;j++)M[i][j]+=d[i][0]*d[j][0]+d[i][1]*d[j][1];M[i][4]-=d[i][0]*r[0]+d[i][1]*r[1];}}
    det=0;for(let i=0;i<n;i++){const v=M[i][i];det+=Math.log(v);for(let j=i;j<=n;j++)M[i][j]/=v;for(let k=0;k<n;k++)if(k!==i){const w=M[k][i];for(let j=i;j<=n;j++)M[k][j]-=w*M[i][j];}}
    for(let i=0;i<n;i++)p[i]+=M[i][4];
  }
  return{p,det};
}
const student=(z,s,v)=>-(v+1)/2*Math.log(1+z*z/s/s/v)-Math.log(s*2.4);
const gauss=(z,s)=>-.5*(z/s)**2-Math.log(s*2.507);
// Magnitud aparent un cop l’atmosfera s’ha menjat part de la llum
const abaix=c=>{const a=Math.asin(Math.min(1,c.h[2]))/rad;return c.m+.25*(1/(c.h[2]+.50572*Math.pow(Math.max(a,0)+6.08,-1.6364))-1);};
const LIMS=[-4,-3,-2,-1.2,-.5,.1,.7,1.3,1.9,2.5,3.1,3.7,4.3];
// cand: [{o, h, m, lluna}]; ini: {quadre, incl, fov}; fovs: angles per provar si no se sap; fix: [{o, u, v}], punts ja
// confirmats; dia: el cel és clar. Torna la millor solució, amb els astres aparellats i la seva probabilitat, o null.
// Amb sobre, un punt d’an.punts, torna en canvi què pot ser aquell punt: [{o, p, dAz, fov, suport:[o…]}], del més probable al menys
function reconeix({cru,nord,cand,an,ini,fovs,quadrat,fix=[],dia,sobre}){
  const mx=an.w/2/an.k,my=an.h/2/an.k,lfDe=v=>-Math.log(Math.tan(v*rad/2)),sg=[quadrat?3:13,1.8,.6,fovs?.035:.012];
  const C=cand.map(c=>({...c,me:c.lluna?c.m:abaix(c)})).filter(c=>c.me<4.6&&prod(c.h,cru.F)>-.3).sort((a,b)=>a.me-b.me),cels=an.punts.filter(p=>p.cel),punts=[...cels.filter(p=>p.gran).slice(0,8),...cels.filter(p=>!p.gran).slice(0,90)],psf=an.psf;if(sobre&&!punts.includes(sobre))punts.push(sobre);
  for(const p of punts)p.dens=p.gran?.3+punts.filter(q=>q.gran).length/2.25:(punts.filter(q=>Math.hypot(q.u-p.u,q.v-p.v)<.2).length+.5)/(Math.PI*.04);
  const sols=[],pot=(c,p)=>c.lluna?(p.gran||p.d>.0065&&p.s>40)&&(dia||p.pic>120):p.d<psf*(c.me<1?2.6:1.9)&&(!p.gran||c.me<-1.5);
  const fixos=fix.map(q=>{const c=C.find(c=>c.o===q.o)||{...cand.find(c=>c.o===q.o),me:3};return{c,h:c.h,u:q.u,v:q.v,p:punts.find(p=>Math.hypot(p.u-q.u,p.v-q.v)<.012)||q};}).filter(q=>q.h);
  const us=new Int32Array(punts.length);let torn=0;
  // De l’astre més brillant al més feble, el punt lliure que li queda més a prop
  const casa=(m,L,a,t0,t1)=>{
    const par=fixos.slice();torn++;for(const q of fixos){const i=punts.indexOf(q.p);if(i>=0)us[i]=torn;}
    for(const c of L){if(fixos.some(q=>q.c===c))continue;const w=veu(m,c.h);if(!w||Math.abs(w[0])>mx+.05||Math.abs(w[1])>my+.05)continue;
      const r=t0+t1*Math.hypot(w[0]-a.u,w[1]-a.v);let e=r*r,b=-1;
      for(let i=0;i<punts.length;i++){const p=punts[i],x=p.u-w[0],y=p.v-w[1],d=x*x+y*y;if(d<e&&us[i]!==torn&&pot(c,p)){e=d;b=i;}}
      if(b>=0){us[b]=torn;par.push({c,h:c.h,u:punts[b].u,v:punts[b].v,p:punts[b]});}}
    return par;};
  const nota=(m,L,p,det,par,i0,pf)=>{
    let s=student(difAz(p[0],i0[0]),sg[0],quadrat?2:4)+student(p[1]-i0[1],sg[1],5)+gauss(p[2],sg[2])+gauss(p[3]-i0[3],sg[3])+pf+2*Math.log(2*Math.PI)-.5*det;
    for(const q of par){const w=veu(m,q.h),e=w?Math.hypot(w[0]-q.u,w[1]-q.v):1;s+=-.5*(e/PREC)**2-Math.log(2*Math.PI*PREC*PREC)-Math.log(q.p.dens||20);}
    // Astres que s’haurien de veure al mateix tros de cel i no hi són
    const falta=[],zs=par.map(q=>an.cel(q.u,q.v));for(const c of L){if(par.some(q=>q.c===c))continue;const w=veu(m,c.h),z=w&&Math.abs(w[0])<mx-.03&&Math.abs(w[1])<my-.03&&an.cel(w[0],w[1]);if(z&&zs.includes(z))falta.push(c.me);}
    let z=0;for(const l of LIMS){let t=0;const pd=me=>.88/(1+Math.exp((me-l)/.35))+.002;for(const q of par)t+=Math.log(pd(q.c.me));for(const me of falta){if(me>l+2.5)break;t+=Math.log(1-pd(me));}z+=Math.exp(t);}
    s+=Math.log(z/LIMS.length+1e-30);
    const ll=par.filter(q=>!q.c.lluna&&q.p.f).map(q=>-2.5*Math.log10(q.p.f)-1.25*q.c.me),mi=ll.reduce((a,b)=>a+b,0)/(ll.length||1);
    return s+Math.max(0,ll.length-1)*.5-ll.reduce((a,x)=>a+Math.min(4,.5*((x-mi)/.9)**2),0);};
  // Punts de partida: els més brillants i, si n’hi ha molts, els més aïllats, perquè les finestres solen anar juntes
  const claus=[...punts.slice(0,22),...punts.slice(22).sort((a,b)=>a.dens-b.dens).slice(0,22)];
  for(const [k,fov] of (fovs||[ini.fov]).entries()){
    const i0=[ini.quadre,ini.incl,0,lfDe(fov)],pf=fovs?Math.log(k?.4/(fovs.length-1):.6):0,camp=Math.cos(Math.min(1.45,Math.atan(Math.hypot(mx,my)*Math.tan(fov*rad/2))+.1));
    for(const a of fixos.length?fixos:sobre?[sobre]:claus)for(const c of fixos.length?[a.c]:C){
      if(!fixos.length&&(c.me>3.4||!pot(c,a)))continue;
      let p=ancora(cru,nord,a,c.h,i0[3]);if(!p||Math.abs(p[1]-i0[1])>7||Math.abs(difAz(p[0],i0[0]))>(quadrat?40:60))continue;
      let m=mira(cru,nord,p),det=0;const L=C.filter(q=>prod(q.h,m.F)>camp);let par=casa(m,L,a,.012,fovs?.07:.025);
      if(par.length<2){par=[{c,h:c.h,u:a.u,v:a.v,p:a.p||a}];({p,det}=encaixa(cru,nord,par,p,i0,sg,1));m=mira(cru,nord,p);}
      else for(const [t0,t1] of [[.015,.01],[.01,0],[.01,0]]){({p,det}=encaixa(cru,nord,par,p,i0,sg,2));m=mira(cru,nord,p);par=casa(m,L,a,t0,t1);if(!par.length)break;}
      if(!par.length||Math.abs(p[1])>12)continue;
      if(par.length>1){({p,det}=encaixa(cru,nord,par,p,i0,sg,2));m=mira(cru,nord,p);}
      sols.push({p,m,par,L,l:nota(m,L,p,det,par,i0,pf),i0,pf});}
  }
  sols.sort((a,b)=>b.l-a.l);const dif=[],vistes=[];
  // Poda: treu els punts que hi encaixen pitjor que la casualitat. Un llum d’edifici que caigui per atzar a prop d’un
  // astre pot enfonsar la solució bona, i per això es fa a totes les que miren a un lloc diferent, no només a les primeres
  for(const s of sols){if(s.l<sols[0].l-40||vistes.length>=60)break;if(s.par.length<2||vistes.some(q=>Math.abs(difAz(q[0],s.p[0]))<.4&&Math.abs(q[1]-s.p[1])<.4&&Math.abs(q[3]-s.p[3])<.02))continue;vistes.push(s.p);
    for(let v=0;v<4&&s.par.length>1;v++){let b=null;
      for(const q of s.par.filter(q=>!fixos.includes(q)&&q.p!==sobre).map(q=>{const z=veu(s.m,q.h);return{q,e:z?Math.hypot(z[0]-q.u,z[1]-q.v):9};}).sort((x,y)=>y.e-x.e).slice(0,8).map(x=>x.q)){const par=s.par.filter(x=>x!==q),{p,det}=encaixa(cru,nord,par,s.p,s.i0,sg,2),m=mira(cru,nord,p),l=nota(m,s.L,p,det,par,s.i0,s.pf);if(l>(b||s).l)b={p,m,par,l};}
      if(!b)break;Object.assign(s,b);}}
  sols.sort((a,b)=>b.l-a.l);
  if(sobre){const l=[];for(const s of sols){const q=s.par.find(q=>q.p===sobre);if(q&&!l.some(x=>x.o===q.c.o))l.push({o:q.c.o,e:Math.exp(Math.min(50,s.l+TOC)),dAz:difAz(s.p[0],ini.quadre),fov:2*Math.atan(Math.exp(-s.p[3]))/rad,suport:s.par.filter(x=>x!==q&&x.c.o.nom).sort((a,b)=>a.c.me-b.c.me).slice(0,3).map(x=>x.c.o)});}
    const z=l.reduce((t,x)=>t+x.e,1);return l.map(x=>({...x,p:x.e/z}));}
  for(const s of sols)if(!dif.some(q=>Math.abs(difAz(q.p[0],s.p[0]))<1&&Math.abs(q.p[1]-s.p[1])<1&&Math.abs(q.p[3]-s.p[3])<.05))dif.push(s);
  if(!dif.length)return null;
  // Amb punts confirmats, la pregunta és si els altres hi encaixen de debò; sense, si no serà tot casualitat
  const b=dif[0];let z0=0;if(fixos.length){const {p,det}=encaixa(cru,nord,fixos,b.p,b.i0,sg,3);z0=nota(mira(cru,nord,p),b.L,p,det,fixos,b.i0,b.pf);}
  const P=1/(Math.exp(z0-b.l)*(b.par.length>fixos.length||!fixos.length?1:0)+dif.reduce((t,s)=>t+Math.exp(s.l-b.l),0));
  // Solució final sense tombat, que és el que fa servir el mapa
  const r=encaixa(cru,nord,b.par,b.p,b.i0,[sg[0],sg[1],1e-4,sg[3]],4);
  return{quadre:difAz(r.p[0],0),incl:r.p[1],fov:2*Math.atan(Math.exp(-r.p[3]))/rad,m:b.m,par:b.par.map(q=>({o:q.c.o,c:q.c,h:q.h,u:q.u,v:q.v,p:q.p})),p:P,l:b.l,n:b.par.length};
}
// Relació entre la llum mesurada a la foto i la magnitud, segons els astres reconeguts; null si no se sap
const zero=par=>{const l=par.filter(q=>!q.c.lluna&&q.p.f).map(q=>-2.5*Math.log10(q.p.f)-1.25*q.c.me);return l.length?l.reduce((a,x)=>a+x,0)/l.length:null;};
// Un cop situada la foto, busca els altres astres just on han de ser: al lloc exacte n’hi ha prou amb un punt ben feble
function mesAstres(an,r,cand){
  const {w,h,k,b}=an,mx=w/2/k,my=h/2/k,R=.0065*k,M=an.anells[1].r,out=[],zp=zero(r.par);
  if(zp==null)return out;const ocup=r.par.map(q=>[q.u,q.v]);
  // Els més brillants es veuen tant que n’hi ha prou que siguin al seu lloc, encara que tinguin teulades o una grua a tocar
  for(const c of cand.map(c=>({...c,me:c.lluna?-11:abaix(c)})).filter(c=>c.me<1.5&&!r.par.some(q=>q.o===c.o)).sort((a,b)=>a.me-b.me)){
    const q=veu(r.m,c.h);if(!q)continue;const d=p=>Math.hypot(p.u-q[0],p.v-q[1]),bo=p=>c.lluna?p.gran&&p.pic>120&&d(p)<.025:p.s>25&&p.d<.0135&&d(p)<.01;
    const p=an.punts.filter(p=>bo(p)&&!ocup.some(o=>Math.hypot(o[0]-p.u,o[1]-p.v)<.004)&&p.volta>=.5).sort((a,b)=>d(a)-d(b))[0];
    if(p){ocup.push([p.u,p.v]);out.push({o:c.o,c,h:c.h,u:p.u,v:p.v,p});}}
  for(const c of cand.filter(c=>!c.lluna&&![...r.par,...out].some(q=>q.o===c.o)).map(c=>({...c,me:abaix(c)})).sort((a,b)=>a.me-b.me)){
    if(c.me>5.5)break;const q=veu(r.m,c.h);if(!q||Math.abs(q[0])>mx-.03||Math.abs(q[1])>my-.03||!an.cel(q[0],q[1])||ocup.some(o=>Math.hypot(o[0]-q[0],o[1]-q[1])<.012))continue;
    const x0=w/2+q[0]*k,y0=h/2-q[1]*k;let t=null;
    for(let y=Math.max(M,Math.ceil(y0-R));y<=Math.min(h-M-1,y0+R);y++)for(let x=Math.max(M,Math.ceil(x0-R));x<=Math.min(w-M-1,x0+R);x++){
      const i=y*w+x;if(Math.hypot(x-x0,y-y0)>R||b[i]<b[i-1]||b[i]<b[i+1]||b[i]<b[i-w]||b[i]<b[i+w])continue;
      const sg=an.sor(x,y),e=contrast(an,i,sg,4.2);if(e&&(!t||e.n>t.e.n))t={e,x,y,sg};}
    if(!t)continue;const p=mesura(an,t.x,t.y,t.e,t.sg);if(Math.abs(-2.5*Math.log10(p.f)-1.25*c.me-zp)>2.2)continue;
    ocup.push([p.u,p.v]);out.push({o:c.o,c,h:c.h,u:p.u,v:p.v,p,feble:true});}
  return out;
}
// ---------- En directe ----------
// Decideix què se’n pot dir de cada resultat quan n’arriba un cada pocs segons. Tantes repeticions donen més oportunitats
// a la casualitat: per posar els noms cal més seguretat que amb una foto, o que el resultat es repeteixi. Un cop posats,
// n’hi ha prou que hi encaixi; i per moure’ls gaire de lloc també s’ha de repetir, o ser del tot clar.
class Seguidor{
  constructor(){this.neteja();}
  neteja(){this.ult=[];this.segur=false;this.fora=0;}
  // s: solució de reconeix, o null; ara: {quadre, incl} del mapa; ca: cosinus de l’altura on es mira; hiSon: quants dels
  // astres amb nom que s’haurien de veure (de) són on diu el mapa. Torna "si", "potser" o ""
  jutja(s,ara,ca,hiSon=0,de=0){
    const lluny=(a,b)=>Math.hypot(difAz(a.quadre,b.quadre)*ca,a.incl-b.incl),ll=s?.par.some(q=>q.c.lluna),va=()=>{
      if(!s)return"";
      const igual=this.ult.some(q=>q&&q.p>.9&&lluny(s,q)<1.5),bo=s.p>.95&&s.n>2||s.p>.98&&ll&&s.n>1,d=this.segur?lluny(s,ara):99;
      if(d<3.5&&(s.p>.9&&(s.n>1||ll)||s.p>.6&&s.n>2)||d<9&&bo||s.p>.999&&s.n>4||igual&&s.p>.99&&(s.n>2||ll&&s.n>1))return"si";
      return!this.segur&&(bo||(s.p>.6&&s.n>1||ll&&s.p>.9)&&this.ult.some(q=>q&&lluny(s,q)<1.5))?"potser":"";
    },r=va();
    this.ult=[s&&s.p>.6?{quadre:s.quadre,incl:s.incl,p:s.p}:null,...this.ult.slice(0,3)];
    if(r==="si"){this.segur=true;this.fora=0;}
    else if(this.segur&&de){this.fora=2*hiSon>=de?0:this.fora+(hiSon||de<2?1:2);if(this.fora>3){this.segur=false;this.fora=0;}}
    return r;
  }
}
return{Suma,analitza,aclareix,puntA,reconeix,mesAstres,zero,veu,mira,Seguidor};
})();
