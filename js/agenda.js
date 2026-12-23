// Agenda del cel: calcula els esdeveniments visibles des d’un lloc. Tot es fa al mateix aparell.
"use strict";
const DIA=864e5;
function calculaAgenda(obs,ara){
  const A=Astronomy,H=36e5,M=6e4,fi=ara+400*DIA,ev=[],at=t=>A.MakeTime(new Date(t)),nord=obs.latitude>=0;
  const n1=(x,d=1)=>x.toLocaleString("ca",{maximumFractionDigits:d});
  const nomP=id=>id==="Moon"?"la Lluna":PLANETA[id].nom,maj=s=>s[0].toUpperCase()+s.slice(1);
  const pas=(t,f)=>{const p=A.Equator(f,at(t),obs,true,true);return p;};
  const alt=(t,id)=>{const q=pas(t,id);return A.Horizon(at(t),obs,q.ra,q.dec).altitude;};
  const altFix=(t,ra,dec)=>{const r=A.Rotation_EQJ_HOR(at(t),obs).rot,v=vecJ(ra,dec);return Math.asin(r[0][2]*v[0]+r[1][2]*v[1]+r[2][2]*v[2])*180/Math.PI;};
  const vecJ=(ra,dec)=>{const k=Math.PI/180;return[Math.cos(dec*k)*Math.cos(ra*k),Math.cos(dec*k)*Math.sin(ra*k),Math.sin(dec*k)];};
  const sep=(a,b)=>Math.acos(Math.max(-1,Math.min(1,(a.x*b.x+a.y*b.y+a.z*b.z)/Math.hypot(a.x,a.y,a.z)/Math.hypot(b.x,b.y,b.z))))*180/Math.PI;
  // Moment, dins de ±marge, en què l’astre es veu més amunt amb el Sol prou baix
  const millorAlt=(id,t0,marge,sol,min=6)=>{let m=null;for(let t=Math.ceil((t0-marge)/6e5)*6e5;t<=t0+marge;t+=10*M){if(alt(t,"Sun")>sol)continue;const h=alt(t,id);if(h>min&&(!m||h>m.h))m={t,h};}return m;};
  const lluna=t=>A.Illumination("Moon",at(t)).phase_fraction;

  // Eclipsis: quatre anys vista, perquè són escassos
  for(let e=A.SearchLocalSolarEclipse(at(ara-3*H),obs),i=0;i<6&&+e.peak.time.date<ara+4*365*DIA;i++,e=A.NextLocalSolarEclipse(e.peak.time,obs)){
    const a=+e.partial_begin.time.date,z=+e.partial_end.time.date;let t=+e.peak.time.date,pic=e.peak.altitude>-.8;
    if(!pic){t=null;for(let u=a;u<=z;u+=2*M)if(alt(u,"Sun")>.5&&(t===null||Math.abs(u-e.peak.time.date)<Math.abs(t-e.peak.time.date)))t=u;if(t===null)continue;}
    const pc=Math.round(e.obscuration*100),k={partial:"parcial",annular:"anular",total:"total"}[e.kind];
    ev.push({tp:"eclipsi",dest:1,t,tit:`Eclipsi ${k} de Sol`,nota:pic?`${pc}% del Sol tapat`:"Es veurà en part",cos:"Sun",camp:11,dia:1,rang:[a-20*M,z+20*M],
      fases:[["Comença",a],["Màxim",+e.peak.time.date],["Acaba",z]].filter(f=>alt(f[1],"Sun")>-.9),
      txt:`${pic?`En el màxim, la Lluna taparà el ${pc}% del disc del Sol.`:"El màxim serà amb el Sol sota l’horitzó, però se’n veurà una part."}${e.kind==="annular"?" Al centre de la franja es veu un anell de Sol al voltant de la Lluna.":""}${pic&&e.peak.altitude<6?" El Sol serà arran d’horitzó: cal un lloc ben obert, sense muntanyes ni edificis.":""} Només s’hi pot mirar amb ulleres d’eclipsi homologades (ISO 12312‑2); les de sol no serveixen.`});
  }
  for(let e=A.SearchLunarEclipse(at(ara-3*H)),i=0;i<14&&+e.peak.date<ara+4*365*DIA;i++,e=A.NextLunarEclipse(e.peak)){
    if(e.kind==="penumbral")continue;
    const p=+e.peak.date,a=p-e.sd_partial*M,z=p+e.sd_partial*M;let t=null,h=0;for(let u=a;u<=z;u+=5*M)if(alt(u,"Moon")>2&&alt(u,"Sun")<0&&(t===null||Math.abs(u-p)<Math.abs(t-p)))t=u;
    if(t===null)continue;
    const pc=Math.round(e.obscuration*100);
    ev.push({tp:"eclipsi",dest:1,t:alt(p,"Moon")>2?p:t,tit:`Eclipsi ${e.kind==="total"?"total":"parcial"} de Lluna`,nota:e.kind==="total"?"La Lluna es tornarà vermellosa":`${pc<1?"Menys de l’1":pc}% dins de l’ombra`,cos:"Moon",camp:11,rang:[a-30*M,z+30*M],
      fases:[["Comença",a],...(e.kind==="total"?[["Total",p-e.sd_total*M]]:[]),["Màxim",p],["Acaba",z]].filter(f=>alt(f[1],"Moon")>0),
      txt:`${e.kind==="total"?`La Lluna travessarà sencera l’ombra de la Terra i estarà ${Math.round(e.sd_total*2)} minuts de color vermellós, il·luminada només per la llum que filtra la nostra atmosfera.`:`L’ombra de la Terra cobrirà ${pc<1?"menys de l’1":"el "+pc}% del disc de la Lluna.`} Es pot mirar a ull nu sense cap perill.`});
  }

  // Trobades: mínims de separació, i després el moment en què realment es veuen
  const IDS=["Mercury","Venus","Mars","Jupiter","Saturn"],N=402,geo={};
  for(const id of IDS)geo[id]=[...Array(N)].map((_,i)=>A.GeoVector(id,at(ara+(i-1)*DIA),false));
  const trobada=(a,b,t0,marge,step,max)=>{
    let m=null;const fix=marge<DIA?pas(t0,b):null;
    // Hores rodones i pas curt: la trobada pot ser visible només uns minuts, i no ha de dependre de quan s’obre l’agenda
    for(let t=Math.ceil((t0-marge)/step)*step;t<=t0+marge;t+=step){if(t<ara-6*H||alt(t,"Sun")>-5)continue;const q=fix||pas(t,b),hb=A.Horizon(at(t),obs,q.ra,q.dec).altitude;if(hb<7)continue;const p=pas(t,a);if(A.Horizon(at(t),obs,p.ra,p.dec).altitude<7)continue;
      const s=sep(p.vec,q.vec);if(!m||s<m.s)m={t,s};}
    return m&&m.s<max?m:null;};
  const quant=s=>s<.35?"gairebé es tocaran":`els separaran uns ${n1(s)}°, ${s<.8?"més o menys l’amplada de la Lluna plena":`unes ${Math.round(s/.52)} Llunes plenes de costat`}`;
  for(let i=0;i<5;i++)for(let j=i+1;j<5;j++){const a=IDS[i],b=IDS[j],s=geo[a].map((v,k)=>sep(v,geo[b][k]));
    for(let k=1;k<N-1;k++)if(s[k]<=s[k-1]&&s[k]<s[k+1]&&s[k]<3){const m=trobada(a,b,ara+(k-1)*DIA,3*DIA,10*M,3);
      if(m&&A.Illumination(a,at(m.t)).mag<1.2)ev.push({tp:"planetes",dest:1,t:m.t,tit:`${nomP(a)} i ${nomP(b)}, de costat`,nota:`A ${n1(m.s)}° l’un de l’altre`,cos:b,camp:Math.max(12,m.s*8),txt:`Dos planetes que semblaran veïns: ${quant(m.s)}. És només un efecte de perspectiva, perquè en realitat són molt lluny l’un de l’altre. Amb uns prismàtics caben al mateix camp de visió.`});}}
  {const L=[],P=6*H;for(let t=ara-DIA/2;t<fi;t+=P)L.push([t,A.GeoVector("Moon",at(t),false)]);
    for(const b of IDS){const s=L.map(([t,v])=>sep(v,geo[b][Math.min(N-1,Math.max(0,Math.round((t-ara)/DIA)+1))]));
      for(let k=1;k<L.length-1;k++)if(s[k]<=s[k-1]&&s[k]<s[k+1]&&s[k]<7){const m=trobada("Moon",b,L[k][0],14*H,15*M,5);
        if(m&&(b!=="Mercury"||A.Illumination(b,at(m.t)).mag<.8))ev.push({tp:"planetes",dest:m.s<1.6&&b!=="Mercury"?1:0,t:m.t,tit:`La Lluna a prop de ${nomP(b)}`,nota:`A ${n1(m.s)}°`,cos:b,camp:Math.max(18,m.s*7),txt:`Fixa’t en l’astre brillant que hi ha a tocar de la Lluna: és ${nomP(b)}. Aquella nit ${quant(m.s)}. És la manera més fàcil de reconèixer un planeta.`});}}}
  for(const id of ["Mars","Jupiter","Saturn"])for(let t=A.SearchRelativeLongitude(id,0,at(ara));+t.date<fi;t=A.SearchRelativeLongitude(id,0,t.AddDays(20))){
    const m=millorAlt(id,+t.date,12*H,-8);if(m)ev.push({tp:"planetes",dest:1,t:m.t,tit:`${nomP(id)} en oposició`,nota:"El millor moment de l’any",cos:id,camp:45,txt:`La Terra passarà entre el Sol i ${nomP(id)}. Per això és quan el planeta es veu més gran i brillant, i es deixa veure tota la nit. Els dies d’abans i de després també són bons.`});}
  for(const id of ["Venus","Mercury"])for(let e=A.SearchMaxElongation(id,at(ara)),i=0;i<9&&+e.time.date<fi;i++,e=A.SearchMaxElongation(id,e.time.AddDays(5))){
    const m=millorAlt(id,+e.time.date,12*H,id==="Venus"?-6:-5,7);if(!m)continue;const mati=e.visibility==="morning";
    ev.push({tp:"planetes",dest:id==="Venus"?1:0,t:m.t,tit:`${nomP(id)}, bona època ${mati?"a l’alba":"al vespre"}`,nota:`A ${Math.round(e.elongation)}° del Sol`,cos:id,camp:45,txt:`${nomP(id)} serà al punt més separat del Sol, a ${Math.round(e.elongation)}°. Busca’l ${mati?"abans que surti el Sol, cap a l’est":"després de la posta, cap a l’oest"}.${id==="Mercury"?" Només es veu durant una estona curta i cal un horitzó net.":" Amb un telescopi petit s’hi veu mitja fase, com un quart de Lluna."}`});}

  // Pluges d’estels: hora de la nit del màxim en què el radiant és més amunt
  for(const p of PLUGES){const any=new Date(ara).getUTCFullYear();
    for(const y of [any,any+1]){const mig=Date.UTC(y,p[1]-1,p[2]+1)-obs.longitude*4*M;if(mig<ara-12*H||mig>fi)continue;
      let m=null;for(let t=mig-9*H;t<=mig+9*H;t+=20*M){if(alt(t,"Sun")>-11)continue;const h=altFix(t,p[5],p[6]);if(h>12&&(!m||h>m.h))m={t,h};}
      if(m){const il=lluna(m.t),molesta=il>.35&&alt(m.t,"Moon")>5;
        ev.push({tp:"pluges",dest:p[7]>=18?1:0,t:m.t,nit:mig,tit:`Màxim dels ${p[0]}`,nota:`Fins a ${p[7]} per hora${molesta?", amb Lluna":""}`,v:vecJ(p[5],p[6]),radiant:1,camp:75,
          txt:`${p[8]} En condicions ideals en caurien uns ${p[7]} per hora; a la pràctica se’n veuen força menys. ${molesta?`La Lluna, il·luminada al ${Math.round(il*100)}%, amagarà els més febles: mira cap a la part del cel on no hi sigui.`:"La Lluna no molestarà."} Estira’t, mira ben amunt i dona temps als ulls.`});}
      break;}}

  // Fases de la Lluna
  const FA=["Lluna nova","Quart creixent","Lluna plena","Quart minvant"];
  for(let q=A.SearchMoonQuarter(at(ara));+q.time.date<fi;q=A.NextMoonQuarter(q)){const t=+q.time.date,x=q.quarter,km=A.GeoVector("Moon",q.time,false).Length()*149597870.7;
    const m=x===0?null:millorAlt("Moon",t,12*H,-3),prop=x===2&&km<360500;
    let u=t;if(x===0){let b=null;for(let s=t-12*H;s<=t+12*H;s+=30*M){const h=alt(s,"Sun");if(b===null||h<b.h)b={s,h};}u=b.s;}
    ev.push({tp:"lluna",dest:prop?1:0,t:m?m.t:u,exacte:t,tit:FA[x]+(prop?", més a prop":""),nota:prop?`A ${Math.round(km/1000)}.000 km: superlluna`:"",cos:m?"Moon":null,camp:m?45:95,
      txt:[`No hi haurà Lluna en tota la nit. Són els millors dies per buscar la Via Làctia, nebuloses i galàxies en un lloc fosc.`,`Mitja Lluna al vespre. És el millor moment per mirar-ne els cràters amb prismàtics, a la línia que separa la llum de l’ombra.`,prop?`La Lluna plena coincideix amb el pas a prop de la Terra. Es veu una mica més gran i brillant de l’habitual, tot i que a ull nu costa de notar.`:`Surt quan es pon el Sol i il·lumina tota la nit. És espectacular just quan surt per l’horitzó.`,`Mitja Lluna de matinada. El vespre queda fosc, ideal per mirar estrelles abans que surti.`][x]});}

  // Estacions
  for(const y of [0,1]){const s=A.Seasons(new Date(ara).getUTCFullYear()+y);
    for(const [k,n,sud] of [["mar_equinox","Equinocci de primavera","Equinocci de tardor"],["jun_solstice","Solstici d’estiu","Solstici d’hivern"],["sep_equinox","Equinocci de tardor","Equinocci de primavera"],["dec_solstice","Solstici d’hivern","Solstici d’estiu"]]){
      const t=+s[k].date;if(t<ara||t>fi)continue;let m=null;for(let u=t-12*H;u<=t+12*H;u+=10*M){const h=alt(u,"Sun");if(!m||h>m.h)m={u,h};}
      const nom=nord?n:sud,eq=/equinox/.test(k);
      ev.push({tp:"estacions",dest:1,t:m.u,exacte:t,tit:nom,nota:eq?"Dia i nit, gairebé iguals":nom.includes("estiu")?"El dia més llarg":"La nit més llarga",cos:"Sun",camp:75,dia:1,txt:`${eq?"El Sol travessa l’equador celeste: surt per l’est i es pon per l’oest, i el dia i la nit duren gairebé el mateix.":nom.includes("estiu")?"El Sol arriba al punt més alt de l’any i el dia és el més llarg.":"El Sol fa el camí més baix de l’any i la nit és la més llarga."} Al migdia solar serà a ${Math.round(m.h)}° d’altura. Compara-ho amb l’ombra que fas tu mateix.`});}}
  return ev.filter(e=>(e.rang?e.rang[1]:e.t)>ara-H).sort((a,b)=>a.t-b.t);
}
// Fitxer .ics per a qualsevol calendari
function fitxaCalendari(e,lloc){
  const d=t=>new Date(t).toISOString().replace(/[-:]|\.\d+/g,""),n=s=>s.replace(/[\\;,]/g,"\\$&").replace(/\n/g,"\\n"),a=e.rang?e.rang[0]+12e5:e.t,z=e.rang?e.rang[1]-12e5:e.t+36e5;
  // Les línies de més de 75 octets s’han de plegar
  const plega=l=>{let o="",c=0;for(const x of l){const b=new TextEncoder().encode(x).length;if(c+b>73){o+="\r\n ";c=1;}o+=x;c+=b;}return o;};
  return["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Cel//Agenda//CA","BEGIN:VEVENT",`UID:${e.tp}-${Math.round(e.t/6e5)}@cel`,`DTSTAMP:${d(Date.now())}`,`DTSTART:${d(a)}`,`DTEND:${d(z)}`,`SUMMARY:${n(e.tit)}`,`LOCATION:${n(lloc)}`,`DESCRIPTION:${n(e.txt)}`,"BEGIN:VALARM","ACTION:DISPLAY","TRIGGER:-PT1H",`DESCRIPTION:${n(e.tit)}`,"END:VALARM","END:VEVENT","END:VCALENDAR",""].map(plega).join("\r\n");
}
