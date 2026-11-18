'use strict';
/* I righelli esterni di TUNING e le linee guida dello stile di slide (richiesta dell'utente del 18 novembre 2026):
   interfaccia/righelli.js (unità, origine, tacche, aggancio), PresentaModello.guide e l'operazione «guide»,
   ZainoStili.slideCompleta, e la demo della navbar al centro (tuning-demo.js). */
const assert=require('assert/strict');
const R=require('../App/assets/interfaccia/righelli.js'),M=require('../App/assets/presentazioni/modello.js'),S=require('../App/assets/interfaccia/stili.js'),D=require('../App/assets/interfaccia/tuning-demo.js');

// Stato: misura 1920×1080 e passo 10 di partenza; valori fuori elenco tornano al default.
let st=R.stato();assert.deepEqual(st,{risoluzione:[1920,1080],passo:10,origine:{modo:'angolo'}});
assert.deepEqual(R.stato({risoluzione:[1000,500],passo:7,origine:{modo:'libera',x:NaN}}),st);
assert.deepEqual(R.stato({risoluzione:[3840,2160],passo:50}).risoluzione,[3840,2160]);

// Origine in basso a sinistra: y cresce verso l'alto; i riquadri hanno y dall'alto.
assert.equal(R.valore('x',50,st),960);assert.equal(R.valore('y',100,st),0);assert.equal(R.valore('y',0,st),1080);
assert.equal(R.percentuale('y',270,st),75);assert.equal(R.percentuale('x',R.valore('x',33.3,st),st),33.3);
// Clic: al centro e di nuovo all'angolo; doppio clic: sempre 0,0.
const centro=R.alterna(st);assert.deepEqual(centro.origine,{modo:'centro'});assert.equal(R.valore('x',0,centro),-960);assert.equal(R.valore('y',50,centro),0);
assert.deepEqual(R.alterna(centro).origine,{modo:'angolo'});assert.deepEqual(R.azzera(centro).origine,{modo:'angolo'});
// Trascinata: un punto qualunque; sull'angolo o sul centro riprende il nome. Resta nel punto se cambia la misura.
const libera=R.sposta(st,{x:25,y:75});assert.deepEqual(libera.origine,{modo:'libera',x:25,y:75});assert.equal(R.valore('x',25,libera),0);assert.equal(R.valore('y',75,libera),0);
assert.equal(R.valore('x',50,R.stato({...libera,risoluzione:[1280,720]})),320);
assert.deepEqual(R.sposta(st,{x:0,y:100}).origine,{modo:'angolo'});assert.deepEqual(R.sposta(st,{x:50,y:50}).origine,{modo:'centro'});
assert.deepEqual(R.alterna(libera).origine,{modo:'centro'});assert.throws(()=>R.sposta(st,{x:1}),/Origine non valida/);

// Tacche: sui multipli del passo, le fini ad almeno 6 px, le grandi (col numero) ad almeno 64 px e anche fini.
const t=R.tacche({asse:'x',inizio:20,lunghezza:960,estensione:1000,st});
assert(t.every(x=>x.valore%st.passo===0));const passi=t.slice(1).map((x,i)=>x.pos-t[i].pos);assert(Math.min(...passi)>=6-1e-9);
const grandi=t.filter(x=>x.maggiore);assert(grandi.slice(1).every((x,i)=>x.pos-grandi[i].pos>=64-1e-9));assert(grandi.some(x=>x.valore===0&&Math.abs(x.pos-20)<1e-9));
assert(t[0].valore<0,'il righello continua fuori dalla slide');
// L'asse y: in alto i valori grandi, in basso lo zero.
const ty=R.tacche({asse:'y',inizio:0,lunghezza:540,estensione:560,st});assert(ty[0].pos>ty[ty.length-1].pos,"i valori crescono verso l’alto");assert(ty.some(x=>x.valore===0&&Math.abs(x.pos-540)<1e-9));
// Col passo 50 le tacche cadono sui 50 anche ingrandendo molto.
assert(R.tacche({asse:'x',inizio:0,lunghezza:9600,estensione:2000,st:R.stato({passo:50})}).every(x=>x.valore%50===0));
assert.deepEqual(R.tacche({asse:'x',inizio:0,lunghezza:0,estensione:100,st}),[]);
assert.equal(R.etichetta(-40),'−40');assert.equal(R.etichetta(1919.6),'1920');

// Aggancio: bordi e centri degli oggetti e della slide entro la soglia, altrimenti il passo.
const rif=R.riferimenti([{x:10,y:20,width:30,height:10}]);assert.deepEqual(rif,{x:[10,25,40],y:[20,25,30]});
assert.deepEqual(R.aggancia('x',24.8,st,{riferimenti:rif.x,soglia:.5}),{perc:25,agganciato:true});
assert.deepEqual(R.aggancia('x',33.3,st,{riferimenti:rif.x,soglia:.5}),{perc:33.33,agganciato:false});
assert.deepEqual(R.aggancia('y',99.8,st,{soglia:.5}),{perc:100,agganciato:true});
assert.deepEqual(R.misure({x:10,y:20,width:30,height:10},st),{x:[192,768],y:[756,864]});

// Guide dopo un gesto: aggiunta, spostata, tolta; fuori dalla slide si toglie.
const g0={x:[10],y:[]};assert.deepEqual(R.conGuida(g0,'y',33.333),{x:[10],y:[33.33]});assert.deepEqual(R.conGuida(g0,'x',20,0),{x:[20],y:[]});
assert.deepEqual(R.conGuida(g0,'x',NaN,0),{x:[],y:[]});assert.deepEqual(R.conGuida(g0,'x',120),g0);assert.deepEqual(g0,{x:[10],y:[]},'le guide di partenza non cambiano');

// Il modello: guide normalizzate, nello stile (temaTesto), copiate dallo stile alla slide e ritorno.
assert.deepEqual(M.guide({x:[50,10.126,50]}),{x:[10.13,50],y:[]});
for(const male of [[1],{z:[]},{x:[101]},{x:['5']},{x:Array(41).fill(1).map((_,i)=>i)}])assert.throws(()=>M.guide(male),/Linee guida non valide/);
const tema={nome:'Righe',font:'atkinson-next',sfondo:'#ffffff',colore:'#111111',accento:'#0f766e',titolo:48,testo:28};
assert.deepEqual(M.temaPersonale({...tema,guide:{x:[50],y:[10]}}).guide,{x:[50],y:[10]});
assert.equal(M.temaPersonale({...tema,guide:{x:[]}}).guide,undefined,'guide vuote: niente campo');
assert.equal(M.temaPersonale({...tema,guide:{x:[200]}}),null);
let d=M.crea('00000000-0000-4000-8000-000000000009','Prova');const s0=M.posizioni(d)[0].slide;
assert.throws(()=>M.applica(d,{tipo:'guide',slideId:s0.id,guide:{x:[50]}}),/applica prima uno stile/);
d=M.applica(d,{tipo:'stilePresentazione',slideId:s0.id,tema:{...tema,guide:{x:[30,70],y:[50]}},community:true,tutte:true});
const s1=M.posizioni(d)[0].slide;assert.deepEqual(s1.temaTesto.guide,{x:[30,70],y:[50]});assert.deepEqual(S.slideCompleta(d,s1).guide,{x:[30,70],y:[50]});
d=M.applica(d,{tipo:'guide',slideId:s1.id,guide:{x:[30],y:[]},tutte:true});assert.deepEqual(M.posizioni(d)[0].slide.temaTesto.guide,{x:[30],y:[]});
d=M.applica(d,{tipo:'guide',slideId:s1.id,guide:{x:[],y:[]},tutte:true});assert.equal(M.posizioni(d)[0].slide.temaTesto.guide,undefined);assert.equal(S.slideCompleta(d,M.posizioni(d)[0].slide).guide,undefined);
assert.deepEqual(M.valida(M.applica(d,{tipo:'guide',slideId:s1.id,guide:{x:[12.5]}})).errors||[],[]);
// ⚠️ Anche lo schema JSON del documento (schema/presentazione.schema.json, controllato da lib/validate.js prima di
// salvare e di disegnare) deve accettarle: senza, la slide mostrava «temaTesto must NOT have additional properties».
assert.deepEqual(require('../lib/validate.js').schemaErrors('presentazione',M.applica(d,{tipo:'guide',slideId:s1.id,guide:{x:[12.5],y:[40]},tutte:true})),[]);

// La navbar della demo: al centro, larga se orizzontale, alta se verticale; la slide copre l'area.
for(const o of ['horizontal','vertical']){const b=D.boxNavbar(o);assert(Math.abs(b.x+b.width/2-50)<1e-9&&Math.abs(b.y+b.height/2-50)<1e-9);}
assert(D.boxNavbar('horizontal').width>D.boxNavbar('vertical').width);
const dn=D.presentazione({tipo:'navbar',nome:'N',stile:{orientation:'vertical'}});assert(M.posizioni(dn).every(p=>JSON.stringify(p.slide.blocks.find(b=>b.type==='navbar').style.box)===JSON.stringify(D.boxNavbar('vertical'))));
assert.deepEqual(D.copertura({larghezza:1440,altezza:560}),{larghezza:1440,altezza:810,sinistra:0,sopra:-125});
assert.deepEqual(D.copertura({larghezza:800,altezza:900}),{larghezza:1600,altezza:900,sinistra:-400,sopra:0});
assert.equal(D.copertura({larghezza:0,altezza:10}),null);
console.log('✓ Righelli esterni (unità, origine, tacche, aggancio), linee guida nello stile, navbar della demo al centro');
