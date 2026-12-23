// Fil de càlcul de l’agenda, perquè la pantalla no s’encalli.
"use strict";
importScripts("astronomy.browser.min.js","textos.js","agenda.js");
onmessage=e=>{const {lat,lon,ara}=e.data;postMessage(calculaAgenda(new Astronomy.Observer(lat,lon,0),ara));};
