// Noms en català i guió de la visita guiada.
const CONST_CA={And:"Andròmeda",Ant:"Màquina Pneumàtica",Aps:"Ocell del Paradís",Aqr:"Aquari",Aql:"Àguila",Ara:"Altar",Ari:"Àries",Aur:"Cotxer",Boo:"Bover",Cae:"Burí",Cam:"Girafa",Cnc:"Cranc",CVn:"Llebrers",CMa:"Ca Major",CMi:"Ca Menor",Cap:"Capricorn",Car:"Carena",Cas:"Cassiopea",Cen:"Centaure",Cep:"Cefeu",Cet:"Balena",Cha:"Camaleó",Cir:"Compàs",Col:"Colom",Com:"Cabellera de Berenice",CrA:"Corona Austral",CrB:"Corona Boreal",Crv:"Corb",Crt:"Copa",Cru:"Creu del Sud",Cyg:"Cigne",Del:"Dofí",Dor:"Orada",Dra:"Drac",Equ:"Cavall Petit",Eri:"Eridà",For:"Forn",Gem:"Bessons",Gru:"Grua",Her:"Hèrcules",Hor:"Rellotge",Hya:"Hidra",Hyi:"Hidra Austral",Ind:"Indi",Lac:"Llangardaix",Leo:"Lleó",LMi:"Lleó Menor",Lep:"Llebre",Lib:"Balança",Lup:"Llop",Lyn:"Linx",Lyr:"Lira",Men:"Taula",Mic:"Microscopi",Mon:"Unicorn",Mus:"Mosca",Nor:"Escaire",Oct:"Octant",Oph:"Serpentari",Ori:"Orió",Pav:"Paó",Peg:"Pegàs",Per:"Perseu",Phe:"Fènix",Pic:"Pintor",Psc:"Peixos",PsA:"Peix Austral",Pup:"Popa",Pyx:"Brúixola",Ret:"Reticle",Sge:"Sageta",Sgr:"Sagitari",Sco:"Escorpí",Scl:"Escultor",Sct:"Escut",Ser:"Serpent",Sex:"Sextant",Tau:"Taure",Tel:"Telescopi",Tri:"Triangle",TrA:"Triangle Austral",Tuc:"Tucà",UMa:"Óssa Major",UMi:"Óssa Menor",Vel:"Vela",Vir:"Verge",Vol:"Peix Volador",Vul:"Guineu"};
// "a la constel·lació …"
const DE_CONST={Leo:"del Lleó",Vir:"de la Verge",Psc:"dels Peixos",Gem:"dels Bessons",Cnc:"del Cranc",Lib:"de la Balança",Sco:"de l’Escorpí",Oph:"del Serpentari",Cet:"de la Balena",Sex:"del Sextant",Aur:"del Cotxer",Crv:"del Corb",Sct:"de l’Escut"};
const deConst=c=>DE_CONST[c]||(/^[aeiouàèéíòóúh]/i.test(CONST_CA[c])?"d’":"de ")+CONST_CA[c];

const ESTRELLA_CA={11767:"Estrella Polar",24608:"Capella",37826:"Pòl·lux",36850:"Càstor",24436:"Rígel",37279:"Proció",49669:"Règulus",65474:"Espiga",27989:"Betelgeuse",80763:"Antares",69673:"Artur",71683:"Alfa del Centaure",7588:"Aquernar"};
// Distàncies aproximades en anys llum
const DIST={32349:8.6,30438:310,69673:37,91262:25,24608:43,24436:860,37279:11.5,27989:550,21421:65,97649:17,65474:250,80763:550,37826:34,36850:51,113368:25,102098:2600,49669:79,11767:430,14576:90,71683:4.4,65378:83,7588:139,60718:320,25336:250};
const CURIOSITAT={32349:"L’estrella més brillant del cel nocturn. L’acompanya una nana blanca, Sirius B.",27989:"Supergegant vermella: si ocupés el lloc del Sol, arribaria més enllà de l’òrbita de Mart.",24436:"Supergegant blava, desenes de milers de vegades més lluminosa que el Sol.",11767:"Assenyala el nord: es troba a menys d’un grau del pol celeste.",91262:"D’aquí a uns 12.000 anys tornarà a ser l’estrella més propera al pol nord celeste.",14576:"Estrella variable: cada 2,87 dies una companya l’eclipsa i perd brillantor durant unes hores.",80763:"El seu nom vol dir «rival d’Ares», per la semblança de color amb Mart.",71683:"El sistema estel·lar més proper al Sol.",65378:"Amb bona vista s’hi veu al costat una companya feble, Alcor.",21421:"Gegant taronja. Sembla de les Híades, però és a menys de la meitat de camí.",69673:"Gegant taronja, la més brillant de l’hemisferi nord celeste.",102098:"Una de les estrelles més lluminoses que es veuen a ull nu. La distància és incerta.",30438:"La segona estrella més brillant de la nit. Des de Catalunya no surt, o frega l’horitzó sud."};

// Cel profund: [id, nom, AR, dec, magnitud, tipus, nota]
const PROFUND=[
["M45","Plèiades",56.75,24.12,1.6,"Cúmul obert","A ull nu se’n compten unes sis; amb prismàtics, desenes. A uns 440 anys llum."],
["Hyades","Híades",66.75,15.87,.5,"Cúmul obert","La V que dibuixa el cap del Taure, a uns 150 anys llum."],
["M31","Galàxia d’Andròmeda",10.68,41.27,3.4,"Galàxia","L’objecte més llunyà que es veu fàcilment a ull nu: 2,5 milions d’anys llum."],
["M42","Nebulosa d’Orió",83.82,-5.39,4,"Nebulosa","Una maternitat d’estrelles a uns 1.350 anys llum."],
["M44","Pessebre",130.1,19.67,3.1,"Cúmul obert","Una taqueta borrosa a ull nu, un eixam d’estrelles amb prismàtics."],
["M13","Cúmul d’Hèrcules",250.42,36.46,5.8,"Cúmul globular","Centenars de milers d’estrelles a uns 22.000 anys llum."],
["NGC 869","Doble cúmul de Perseu",35.2,57.14,3.8,"Cúmuls oberts","Dos cúmuls veïns, magnífics amb prismàtics."],
["M8","Nebulosa de la Llacuna",270.9,-24.38,5,"Nebulosa","Núvol de gas en plena Via Làctia."],
["M7","Cúmul de Ptolemeu",268.46,-34.79,3.3,"Cúmul obert","Vora el fibló de l’Escorpí."],
["M22","M22",279.1,-23.9,5.1,"Cúmul globular","Un dels cúmuls globulars més brillants."],
["M11","Cúmul de l’Ànec Salvatge",282.77,-6.27,5.8,"Cúmul obert","Molt dens, a la constel·lació de l’Escut."],
["M3","M3",205.55,28.38,6.2,"Cúmul globular","Mig milió d’estrelles, entre Artur i els Llebrers."],
["M27","Nebulosa Dumbbell",299.9,22.72,7.4,"Nebulosa planetària","Les capes que ha expulsat una estrella moribunda."],
["M57","Nebulosa de l’Anell",283.4,33.03,8.8,"Nebulosa planetària","Cal telescopi per veure’n l’anell."],
["M51","Galàxia del Remolí",202.47,47.2,8.4,"Galàxia","Espiral vista de cara, a uns 30 milions d’anys llum."],
["M81","Galàxia de Bode",148.89,69.07,6.9,"Galàxia","A uns 12 milions d’anys llum."],
["M35","M35",92.25,24.33,5.3,"Cúmul obert","Als peus dels Bessons."],
["M41","M41",101.5,-20.72,4.5,"Cúmul obert","Uns quatre graus al sud de Sirius."],
["LMC","Gran Núvol de Magalhães",80.9,-69.76,.9,"Galàxia","Galàxia satèl·lit de la nostra, a uns 160.000 anys llum."],
["SMC","Petit Núvol de Magalhães",13.19,-72.83,2.7,"Galàxia","Galàxia satèl·lit de la nostra, a uns 200.000 anys llum."],
["NGC 5139","Omega del Centaure",201.7,-47.48,3.9,"Cúmul globular","El cúmul globular més gran de la Via Làctia."],
["NGC 3372","Nebulosa de la Carena",161.26,-59.87,1,"Nebulosa","Envolta Eta Carinae, una estrella a punt d’esclatar en termes astronòmics."],
["47 Tuc","47 Tucanae",6.02,-72.08,4.1,"Cúmul globular","Al costat del Petit Núvol de Magalhães."]
];

// Pluges d’estels: [nom, mes, dia del màxim, dies abans, dies després, AR, dec, ZHR, nota]
const PLUGES=[
["Quadràntids",1,3,4,6,230,49,110,"El màxim és intens però dura poques hores."],
["Lírids",4,22,5,3,271,34,18,"Provenen del cometa Thatcher."],
["Eta Aquàrids",5,6,7,10,338,-1,50,"Restes del cometa Halley; millor just abans de l’alba."],
["Perseids",8,12,14,8,48,58,100,"Les populars llàgrimes de sant Llorenç."],
["Oriònids",10,21,8,8,95,16,20,"També són restes del cometa Halley."],
["Leònids",11,17,5,5,152,22,15,"Molt ràpids; vénen del cometa Tempel-Tuttle."],
["Gemínids",12,14,6,3,112,33,150,"La pluja més rica de l’any, filla de l’asteroide Faetont."],
["Úrsids",12,22,5,3,217,76,10,"Una pluja discreta, filla del cometa Tuttle, que ve de prop de l’Óssa Menor."]
];

const ASTERISME={
 polar:[[54061,53910,11767]],
 carro:[[67301,65378,62956,59774,54061,53910,58001,59774]],
 cinturo:[[25930,26311,26727,32349]],
 hexagon:[[24436,21421,24608,37826,37279,32349,24436]],
 triangle:[[91262,102098,97649,91262]],
 quadrat:[[113963,113881,677,1067,113963]],
 arc:[[67301,69673,65474]]
};
// Parades de constel·lacions. on: hip | con | dso. p: prioritat (0-1). camp: graus.
const PARADES=[
{id:"nord",tit:"L’Estrella Polar i el Carro",on:{hip:11767},con:["UMi","UMa"],lin:[...ASTERISME.polar,...ASTERISME.carro],camp:75,p:1,min:15,
 txt:"Busca el Carro, les set estrelles brillants de l’Óssa Major. Allarga cinc vegades la línia que uneix les dues del davant i trobaràs l’Estrella Polar. Tot el cel sembla girar al seu voltant, i ella marca el nord."},
{id:"orio",tit:"Orió, el caçador",on:{hip:26311},con:["Ori"],lin:[],camp:42,p:1,min:18,
 txt:"Tres estrelles en fila fan el cinturó. A dalt, Betelgeuse és ataronjada; a baix, Rígel és blanc-blavosa. El color delata la temperatura: Betelgeuse és força més freda que el Sol, i Rígel, el doble de calenta. Sota el cinturó, la taqueta borrosa és la Nebulosa d’Orió, on ara mateix neixen estrelles."},
{id:"sirius",tit:"Sirius, la més brillant",on:{hip:32349},con:["CMa"],lin:ASTERISME.cinturo,camp:52,p:.8,min:12,
 txt:"Segueix el cinturó d’Orió cap avall i toparàs amb Sirius, l’estrella més brillant de la nit. Ho és sobretot perquè és a prop: la seva llum ha trigat només 8,6 anys a arribar. Quan és baixa, l’aire la fa espurnejar de tots colors."},
{id:"taure",tit:"El Taure i les Plèiades",on:{dso:"M45"},con:["Tau"],lin:[],camp:38,p:.95,min:20,
 txt:"Aldebaran és l’ull vermellós del Taure, al mig de la V de les Híades. Una mica més enllà hi ha les Plèiades, un grapat d’estrelles joves i blaves que van néixer juntes. Quantes en comptes a ull nu? Amb prismàtics en veuràs desenes."},
{id:"hexagon",tit:"L’Hexàgon d’Hivern",on:{hip:27989},con:[],lin:ASTERISME.hexagon,camp:88,p:.55,min:28,
 txt:"Obre la mirada: Rígel, Aldebaran, Capella, Pòl·lux, Proció i Sirius formen un hexàgon enorme, amb Betelgeuse a dins. És la zona del cel amb més estrelles brillants que veuràs en tot l’any."},
{id:"cas",tit:"Cassiopea, la reina",on:{hip:4427},con:["Cas","Cep"],lin:[],camp:48,p:.6,min:25,
 txt:"Cinc estrelles dibuixen una W, o una M, segons l’hora. És a l’altra banda de la Polar respecte del Carro: quan l’un és baix, l’altra és alta. Per aquí hi passa la Via Làctia, amb el Doble cúmul de Perseu ben a la vora."},
{id:"andromeda",tit:"Una altra galàxia a ull nu",on:{dso:"M31"},con:["And","Peg"],lin:ASTERISME.quadrat,camp:52,p:.85,min:22,
 txt:"Parteix del gran quadrat de Pegàs i segueix la filera d’Andròmeda. La taca allargada i tènue que hi ha a prop és una galàxia sencera, més gran que la nostra. La llum que en veus va sortir fa 2,5 milions d’anys. Cal un cel fosc, o uns prismàtics."},
{id:"algol",tit:"Algol, l’estrella que fa l’ullet",on:{hip:14576},con:["Per"],lin:[],camp:38,p:.45,min:25,
 txt:"Algol és el cap de la Medusa que Perseu porta a la mà. Cada 2,87 dies una companya més fosca li passa pel davant i, durant unes hores, l’estrella perd dos terços de la llum. Compara-la amb les veïnes unes quantes nits seguides."},
{id:"bessons",tit:"Càstor i Pòl·lux",on:{hip:37826},con:["Gem"],lin:[],camp:38,p:.5,min:25,
 txt:"Els caps dels Bessons semblen iguals, però no ho són. Pòl·lux és una gegant ataronjada. Càstor, que a ull nu és un sol punt, és en realitat un sistema de sis estrelles."},
{id:"triangle",tit:"El Triangle d’Estiu",on:{hip:91262},con:["Lyr","Cyg","Aql"],lin:ASTERISME.triangle,camp:68,p:.95,min:28,
 txt:"Vega, Deneb i Altair formen un triangle immens travessat per la Via Làctia. Vega i Altair són veïnes, a 25 i 17 anys llum. Deneb brilla gairebé igual tot i ser a més de mil: és una de les estrelles més lluminoses que podem veure."},
{id:"escorpi",tit:"L’Escorpí i Antares",on:{hip:80763},con:["Sco"],lin:[],camp:42,p:.9,min:12,
 txt:"Poques constel·lacions s’assemblen tant al seu nom. Al cor de l’Escorpí hi ha Antares, una supergegant vermella centenars de vegades més gran que el Sol. Segueix la cua, cargolada arran d’horitzó, fins al fibló."},
{id:"centre",tit:"El centre de la galàxia",on:{ra:266.42,dec:-29.01},con:["Sgr"],lin:[],camp:48,p:.8,min:10,
 txt:"Mira vora el broc de la «tetera» de Sagitari. En aquesta direcció, a uns 26.000 anys llum, hi ha el centre de la Via Làctia i el seu forat negre. No el podem veure perquè la pols el tapa, però aquí la franja lletosa és més ampla i brillant."},
{id:"lleo",tit:"El Lleó",on:{hip:50583},con:["Leo"],lin:[],camp:42,p:.7,min:22,
 txt:"Un interrogant del revés fa el cap i la crinera del Lleó, i Règulus n’és el punt. El triangle de l’altra banda és la gropa, amb Denèbola a la cua. Quan el Lleó domina el vespre, la primavera és aquí."},
{id:"arc",tit:"L’arc cap a Artur i Espiga",on:{hip:69673},con:["Boo","Vir"],lin:[...ASTERISME.arc,...ASTERISME.carro],camp:88,p:.75,min:22,
 txt:"Segueix la corba del timó del Carro i arribaràs a Artur, gegant i ataronjada. Continua el mateix arc i trobaràs Espiga, blava, a la Verge. És el camí més fàcil per orientar-se en el cel de primavera."},
{id:"corona",tit:"La Corona Boreal",on:{hip:76267},con:["CrB","Her"],lin:[],camp:45,p:.4,min:28,
 txt:"Un semicercle petit i perfecte entre el Bover i Hèrcules. T Coronae Borealis, una estrella normalment invisible a ull nu, hi va esclatar el 1866 i el 1946, i els astrònoms n’esperen una nova explosió."},
{id:"creu",tit:"La Creu del Sud",on:{hip:62434},con:["Cru","Cen"],lin:[[71683,68702]],camp:42,p:1,min:15,
 txt:"La constel·lació més petita és també la més famosa del sud. Allarga l’eix llarg de la creu unes quatre vegades i mitja i seràs a prop del pol sud celeste. Al costat, Alfa i Beta del Centaure n’assenyalen el camí."},
{id:"nuvols",tit:"Els Núvols de Magalhães",on:{dso:"LMC"},con:[],lin:[],camp:50,p:.95,min:18,
 txt:"Semblen dos trossos despresos de la Via Làctia, però són galàxies petites que l’acompanyen. Al Gran Núvol, el 1987, s’hi va veure a ull nu l’explosió d’una supernova."},
{id:"canopus",tit:"Canopus",on:{hip:30438},con:["Car"],lin:[],camp:50,p:.6,min:15,
 txt:"La segona estrella més brillant de la nit, a uns 310 anys llum. Les sondes espacials la fan servir per orientar-se. Des de Catalunya queda sempre sota l’horitzó o fregant-lo."}
];

const PLANETA={
 Mercury:{nom:"Mercuri",de:"de Mercuri",col:"#d9cbb8",r:3.2,txt:"El més esquiu dels planetes a ull nu: no s’allunya mai gaire del Sol i només es deixa veure una estona a la claror del crepuscle. Necessites un horitzó ben net."},
 Venus:{nom:"Venus",de:"de Venus",col:"#fff6df",r:4.6,txt:"Cap estrella no brilla tant. Els núvols d’àcid sulfúric reflecteixen gairebé tota la llum del Sol. Amb un telescopi petit hi veuràs fases, com les de la Lluna."},
 Mars:{nom:"Mart",de:"de Mart",col:"#ff9a6b",r:3.8,txt:"El color ataronjat ve de l’òxid de ferro de la pols que el cobreix. La brillantor canvia molt al llarg dels mesos, segons si la Terra se li acosta o se n’allunya."},
 Jupiter:{nom:"Júpiter",de:"de Júpiter",col:"#ffe9c7",r:4.6,txt:"El gegant del sistema solar: hi cabrien més de mil Terres. Amb uns prismàtics ben quiets veuràs al costat fins a quatre punts en fila, les llunes que Galileu va descobrir el 1610."},
 Saturn:{nom:"Saturn",de:"de Saturn",col:"#f3dfae",r:3.9,txt:"Fa una llum groguenca i tranquil·la, sense espurnejar. Amb un telescopi petit, a partir d’uns 30 augments, ja se n’endevinen els anells: són de gel, i s’hi veuen més o menys inclinats segons l’any."}
};
const FASES=[[7,"Lluna nova"],[83,"Lluna creixent"],[97,"Quart creixent"],[172,"Gibosa creixent"],[188,"Lluna plena"],[263,"Gibosa minvant"],[277,"Quart minvant"],[353,"Lluna minvant"],[361,"Lluna nova"]];
const LLOCS=[["Barcelona",41.39,2.17],["Girona",41.98,2.82],["Lleida",41.62,.62],["Tarragona",41.12,1.25],["Tortosa",40.81,.52],["Manresa",41.73,1.83],["Vic",41.93,2.25],["La Seu d’Urgell",42.36,1.46],["Vielha",42.70,.80],["Àger (Montsec)",42.0,.76],["Andorra la Vella",42.51,1.52,"Europe/Andorra"],["Perpinyà",42.70,2.90,"Europe/Paris"],["València",39.47,-.38],["Castelló de la Plana",39.99,-.04],["Alacant",38.35,-.48],["Palma",39.57,2.65],["Maó",39.89,4.26],["Eivissa",38.91,1.43],["L’Alguer",40.56,8.32,"Europe/Rome"],["Reykjavík",64.15,-21.94,"Atlantic/Reykjavik"],["Nova York",40.71,-74.01,"America/New_York"],["Quito",-.18,-78.47,"America/Guayaquil"],["Santiago de Xile",-33.45,-70.67,"America/Santiago"],["Ciutat del Cap",-33.92,18.42,"Africa/Johannesburg"],["Tòquio",35.68,139.69,"Asia/Tokyo"],["Sydney",-33.87,151.21,"Australia/Sydney"]];
