# Cel

Planetari interactiu en català, amb una visita guiada pel cel d’aquesta nit.

Obre `index.html` al navegador. No cal instal·lar ni compilar res. Per publicar-lo n’hi ha prou de servir la carpeta, per exemple amb GitHub Pages.

## Què fa

- **Visita guiada**: tria les parades segons el lloc i la data (Lluna, planetes, constel·lacions, pluges d’estels) i avança del vespre a l’alba. També hi ha la versió «Només el que es veu ara».
- **Cel navegable**: arrossega, fes zoom, toca un astre per veure’n la fitxa, busca’l pel nom i mou l’hora amb la barra inferior.
- **Apunta al cel** (mòbils): la pantalla segueix el mòbil, una fletxa guia fins a l’astre i es pot corregir la brúixola amb la Lluna, un planeta o una estrella.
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
| `js/orienta.js` | Sensors d’orientació i calibratge |
| `js/instal.js`, `sw.js`, `manifest.webmanifest` | Instal·lació i mode sense connexió |
| `js/dades.js` | Catàleg generat amb `eines/genera_dades.py` |

Per afegir una parada, afegeix un element a `PARADES` a `js/textos.js`.

## Precisió

Les posicions surten d’Astronomy Engine. L’altura no inclou la refracció atmosfèrica. La mida de la Lluna, el Sol i els planetes és exagerada, i el perfil de muntanyes és imaginari. Les distàncies de les estrelles són aproximades.

## Crèdits

Vegeu `LLICENCIES.md`.
