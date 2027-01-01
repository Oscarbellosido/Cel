# Cel

Planetari interactiu en català, amb una visita guiada pel cel d’aquesta nit.

Obre `index.html` al navegador. No cal instal·lar ni compilar res. Per publicar-lo n’hi ha prou de servir la carpeta, per exemple amb GitHub Pages.

## Què fa

- **Visita guiada**: tria les parades segons el lloc i la data (Lluna, planetes, constel·lacions, pluges d’estels) i avança del vespre a l’alba. També hi ha la versió «Només el que es veu ara».
- **Cel navegable**: arrossega, fes zoom, toca un astre per veure’n la fitxa, busca’l pel nom i mou l’hora amb la barra inferior.
- **Apunta al cel** (mòbils): la pantalla segueix el mòbil, una fletxa guia fins a l’astre i es pot corregir la brúixola amb la Lluna, un planeta o una estrella.
- **Càmera** (dins d’«Apunta al cel»): reconeix els astres **en directe**. Aguantant el mòbil quiet, en un parell de segons els noms surten sols sobre la imatge i després segueixen el cel encara que el mòbil es mogui; si no n’està segura, hi posa un interrogant. Tocant un nom se n’obre la fitxa. «Mostra el mapa» hi afegeix les figures, i «Atura el directe» estalvia bateria.
- **Fes una foto** (o toca un punt que no tingui nom): l’app suma una dotzena d’imatges seguides per veure-hi més estrelles, hi busca els punts de llum i hi escriu els noms amb calma; de passada, quadra el mapa i ajusta l’angle de la càmera. Si no ho té prou clar, pregunta, i si no en reconeix cap es pot tocar un punt i triar entre les propostes. També diu quan un punt no és cap astre conegut. O bé s’arrossega i es pessiga el mapa a mà. La imatge no surt mai del mòbil.
- **Agenda**: eclipsis, planetes, pluges d’estels i fases de la Lluna visibles des del lloc triat; cada esdeveniment porta al seu moment i es pot desar al calendari.
- **Lloc i data**: ciutats dels Països Catalans i del món, o coordenades pròpies.
- **Capes**: figures, noms, Via Làctia, graella, eclíptica, foscor del cel i llum vermella per a l’exterior.

## Instal·lar-lo com a aplicació

A la versió publicada, obre **Capes → Instal·la l’aplicació**. A l’iPhone i l’iPad, fes-ho des del menú de compartir, amb «Afegir a la pantalla d’inici». Un cop oberta una vegada, funciona sense connexió.

Si afegeixes fitxers que calen per funcionar, posa’ls també a la llista de `sw.js`.

## Fitxers

| Fitxer | Contingut |
| --- | --- |
| `js/textos.js` | Noms en català, textos de les parades, pluges d’estels i llocs |
| `js/planetari.js` | Càlculs, dibuix, visita i controls |
| `js/cel-gl.js` | Atmosfera, estrelles i muntanyes (WebGL2) |
| `js/agenda.js`, `js/agenda-fil.js` | Càlcul dels esdeveniments |
| `js/orienta.js` | Sensors d’orientació i calibratge |
| `js/foto.js` | Imatges de la càmera: suma, punts de llum i reconeixement dels astres |
| `js/foto-fil.js` | Fil de càlcul del reconeixement en directe |
| `js/instal.js`, `sw.js`, `manifest.webmanifest` | Instal·lació i mode sense connexió |
| `js/dades.js` | Catàleg generat amb `eines/genera_dades.py` |

Per afegir una parada, afegeix un element a `PARADES` a `js/textos.js`.

## Precisió

Les posicions surten d’Astronomy Engine. La refracció de l’aire es dibuixa per al Sol, la Lluna i els planetes, no per a les estrelles; les altures dels textos no la inclouen. La mida de la Lluna, el Sol i els planetes és exagerada, i el perfil de muntanyes és imaginari. Les distàncies de les estrelles són aproximades.

El reconeixement compara totes les solucions possibles i en calcula la probabilitat; només escriu els noms si la millor passa del 95 % (o del 98 % amb la Lluna i un sol astre més) i pregunta si passa del 60 % (del 90 % si només hi ha la Lluna). Necessita, normalment, tres astres a la vista. En directe, com que ho prova cada pocs segons, és més exigent: escriu els noms quan un resultat amb més del 99 % es repeteix, o quan passa del 99,9 % amb cinc astres o més; mentrestant, posa interrogants. Els llums dels edificis són la font d’error principal: es descarten els que són entre finestres o a sota, però algun s’hi pot colar.

## Crèdits

Vegeu `LLICENCIES.md`.
