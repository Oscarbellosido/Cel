// Instal·lació com a aplicació i funcionament sense connexió.
"use strict";
{
const boto=document.getElementById("bInstal"),ajuda=document.getElementById("ajudaInstal");
const instalada=matchMedia("(display-mode:standalone)").matches||navigator.standalone;
const iOS=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
let peticio=null;
if(self===top&&/^https?:$/.test(location.protocol)){
  navigator.serviceWorker?.register("sw.js").catch(e=>console.warn("Sense mode fora de línia:",e));
  if(!instalada){
    addEventListener("beforeinstallprompt",e=>{e.preventDefault();peticio=e;boto.hidden=false;});
    addEventListener("appinstalled",()=>{boto.hidden=ajuda.hidden=true;});
    if(iOS)boto.hidden=false;
    boto.onclick=async()=>{
      if(!peticio){ajuda.hidden=!ajuda.hidden;return;}
      const p=peticio;peticio=null;boto.hidden=true;await p.prompt();
    };
  }
}
}
