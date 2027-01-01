// Fil de càlcul del reconeixement en directe, perquè la pantalla no s’encalli. Suma els fotogrames que li arriben i, quan
// toca, hi busca els astres. Respon cada missatge amb un altre; els astres hi van pel número que tenen a la llista cand.
"use strict";
importScripts("orienta.js","foto.js");
let suma=null;
onmessage=({data:{d,w,h,f,cru,nova,mira}})=>{
  try{
    if(nova||suma?.w!==w||suma.h!==h)suma=new Foto.Suma(w,h,f,true);
    suma.afegeix(d,cru);if(!mira)return postMessage({});
    const ref=suma.orientacio(),g=f*2/Math.max(w,h),{F,U}=ref,an=Foto.analitza(suma.imatge(),[g*(F[0]*U[1]-F[1]*U[0]),g*U[2],F[2]]),s=Foto.reconeix({...mira,cru:ref,an}),net=l=>l.map(({o,u,v})=>({o,u,v}));
    postMessage({ref,n:suma.n,mx:w/2/an.k,my:h/2/an.k,punts:an.punts.filter(p=>p.cel).slice(0,40).map(({u,v,s})=>({u,v,s})),
      sol:s&&{quadre:s.quadre,incl:s.incl,fov:s.fov,p:s.p,n:s.n,par:net(s.par),mes:net(s.p>.6?Foto.mesAstres(an,s,mira.cand):[])}});
  }catch(e){postMessage({error:String(e?.stack||e)});}
};
