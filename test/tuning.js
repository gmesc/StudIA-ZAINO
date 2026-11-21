'use strict';
const assert=require('node:assert/strict'),R=require('../App/assets/interfaccia/stili-raccolta'),V=require('../lib/stili-community');
const p={formato:'zaino-stile',versione:1,tipo:'slide',nome:'Dal portale',autore:'Community',stile:{font:'atkinson',sfondo:'#fffbed',colore:'#20242b',accento:'#0f766e',titolo:54,testo:32}};
const vecchio={'zaino.stili.community.v1.slide':JSON.stringify([p]),'studia.presenta.stili':JSON.stringify([{...p.stile,nome:'Personale'}])};
const s=R.iniziale(k=>vecchio[k]),prima=JSON.stringify(s);assert.equal(s.stili.length,18);
for(const tipo of ['mappa','slide','navbar'])assert.equal(s.stili.filter(r=>r.pacchetto.tipo===tipo&&r.id.includes('-squig-')).length,1,'un solo preset Squig per '+tipo);
assert.deepEqual(s.stili.filter(r=>r.id.includes('-drawably')).map(r=>r.pacchetto.tipo).sort(),['mappa','slide']);
{
 const storico=require('./fixtures/tuning-squig-v1.json'),copiato=JSON.parse(JSON.stringify(storico));
 const conservato=copiato.stili.find(r=>r.id==='slide-squig-plum');conservato.pacchetto.nome='Le mie slide';conservato.pacchetto.stile.testo=38;conservato.nascosto=true;
 const mappa=copiato.stili.find(r=>r.id==='mappa-squig-graphite');mappa.pacchetto.stile.raggio=18;mappa.pacchetto.stile.testo='#554433';
 copiato.stili.find(r=>r.id==='navbar-squig-internet-blue').nascosto=true;
 copiato.stili.push({id:'importato-personale',nascosto:false,pacchetto:{...p,nome:'Copia mia',stile:{...p.stile}}});
 const migrata=R.leggi(JSON.stringify(copiato));
 assert.equal(migrata.stili.filter(r=>r.id.includes('-squig-')&&R.preinstallato(r)).length,3);
 assert.equal(migrata.stili.filter(r=>r.id.includes('-squig-')&&!R.preinstallato(r)).length,2,'le sole varianti modificate diventano personali');
 const slide=migrata.stili.find(r=>r.pacchetto.nome==='Le mie slide');assert(slide&&!R.preinstallato(slide));assert.equal(slide.pacchetto.stile.testo,38);assert(slide.nascosto);
 const privata=migrata.stili.find(r=>!R.preinstallato(r)&&r.pacchetto.tipo==='mappa');assert.equal(privata.pacchetto.stile.raggio,18);assert.equal(privata.pacchetto.stile.testo,'#554433');
 assert(migrata.stili.find(r=>r.id==='navbar-squig-internet-blue').nascosto,'nascondere la variante conservata resta rispettato');
 assert(migrata.stili.find(r=>r.id==='importato-personale'),'copie e importazioni dell’utente restano');
 assert.equal(migrata.stili.find(r=>r.id==='mappa-squig-graphite').pacchetto.stile.bordo,'#9ca3af');
 assert.deepEqual(R.leggi(JSON.stringify(migrata)),migrata,'la migrazione non reintroduce le varianti ritirate');
 assert.equal(storico.stili.length,18,'la prova usa la raccolta reale precedente non mutata');
 const mappaSquig=migrata.stili.find(r=>r.id==='mappa-squig-graphite').pacchetto.stile;
 assert.equal(mappaSquig.testo,'#2D2A26');assert.equal(mappaSquig.legame,'#2D2A26');assert.equal(mappaSquig.bordiColorati,1);
}
for(const r of s.stili)V.leggi(JSON.stringify(r.pacchetto),r.pacchetto.tipo);
assert.equal(s.stili.find(r=>r.id==='slot-0').pacchetto.nome,'Personale');
let n=R.cambia(s,{tipo:'visibilita',id:'slide-essenziale',nascosto:true});assert(n.stili.find(r=>r.id==='slide-essenziale').nascosto);
// I preinstallati si clonano soltanto (18 novembre 2026): riscriverne uno identico va, cambiarlo no.
assert.throws(()=>R.cambia(n,{tipo:'salva',id:'slide-essenziale',pacchetto:p}),/non si modificano: clonalo/);
n=R.cambia(n,{tipo:'salva',id:'slide-essenziale',pacchetto:n.stili.find(r=>r.id==='slide-essenziale').pacchetto});
n=R.cambia(n,{tipo:'salva',id:'mia-slide',pacchetto:R.clona(n.stili,'slide-essenziale')});n=R.cambia(n,{tipo:'visibilita',id:'mia-slide',nascosto:true});
n=R.cambia(n,{tipo:'salva',id:'mia-slide',pacchetto:{...p,nome:'Mia slide'}});assert(n.stili.find(r=>r.id==='mia-slide').nascosto,'personalizzare non rende visibile uno stile nascosto');
n=R.cambia(n,{tipo:'visibilita',id:'slide-essenziale',nascosto:false});assert(!n.stili.find(r=>r.id==='slide-essenziale').nascosto);
assert.throws(()=>R.cambia(n,{tipo:'elimina',id:'slide-essenziale'}),/preinstallati/);
n=R.cambia(n,{tipo:'elimina',id:'importato-slide-0'});assert(!R.leggi(JSON.stringify(n)).stili.some(r=>r.id==='importato-slide-0'),'la cancellazione degli importati resta alla riapertura');
const vecchia={versione:1,stili:s.stili.filter(r=>r.id!=='slide-lavagna')},recuperata=R.leggi(JSON.stringify(vecchia));assert(recuperata.stili.find(r=>r.id==='slide-lavagna').nascosto,'un preset cancellato nella vecchia raccolta torna nascosto');
assert.equal(JSON.stringify(s),prima,'il nuovo stato non muta quello letto');
// Clona (menu «…» di mappe, slide e navbar): lo stesso pacchetto, un nome nuovo, la raccolta intatta.
{
 const righe=R.iniziale(()=>null).stili,base=righe.find(r=>r.id==='mappa-lavagna'),c1=R.clona(righe,'mappa-lavagna');
 assert.equal(c1.nome,base.pacchetto.nome+' (copia)');assert.deepEqual({...c1,nome:base.pacchetto.nome},base.pacchetto);assert.notEqual(c1.stile,base.pacchetto.stile,'una copia, non lo stesso oggetto');
 const con=[...righe,{id:'x1',nascosto:false,pacchetto:{...c1}}];
 assert.equal(R.clona(con,'mappa-lavagna').nome,base.pacchetto.nome+' (copia) 2','nome già usato: si numera');
 assert.equal(R.clona(con,'x1').nome,base.pacchetto.nome+' (copia) 2','la copia di una copia non è «(copia) (copia)»');
 const lungo={id:'l',nascosto:false,pacchetto:{...c1,nome:'N'.repeat(40)}},cl=R.clona([...righe,lungo],'l').nome;
 assert.equal(cl.length,40);assert(cl.endsWith(' (copia)'));
 assert.throws(()=>R.clona(righe,'non-esiste'),/non più disponibile/);
 R.leggi(JSON.stringify({...R.iniziale(()=>null),stili:[...righe,{id:'c',nascosto:false,pacchetto:c1}]}));
}
assert.throws(()=>R.cambia(s,{tipo:'salva',id:'mappa-originale',pacchetto:p}));
assert.throws(()=>R.iniziale(()=>'{'));
assert.throws(()=>R.leggi('{"versione":2,"stili":[]}'));
assert.throws(()=>R.leggi(JSON.stringify({...s,stili:[s.stili[0],s.stili[0]]})));
console.log('✓ TUNING: migrazione dei precedenti stili, modifica, visibilità, cancellazione persistente e dati corrotti.');

const D=require('../App/assets/interfaccia/tuning-demo'),M=require('../App/assets/presentazioni/modello'),S=require('../App/assets/interfaccia/stili');
const g=D.mappa();assert.equal(g.nodi.length,7);assert.equal(g.nodi.filter(n=>n.immagine).length,2);assert.equal(g.archi.filter(a=>a.rel).length,3);assert.equal(g.archi.filter(a=>!a.rel).length,3);
// La slide si prova su 3×3 slide; la navbar su un giro solo: una principale e due di approfondimento (18 novembre 2026).
for(const r of s.stili.filter(r=>r.pacchetto.tipo!=='mappa')){const d=D.presentazione(r.pacchetto);assert.equal(d.stacks.length,r.pacchetto.tipo==='navbar'?1:3,r.pacchetto.nome);assert(d.stacks.every(s=>s.slides.length===3));V.demo(d);V.leggi(JSON.stringify(D.estrai(r.pacchetto,d,d.stacks[0].slides[0])),r.pacchetto.tipo);}
let d=D.presentazione(p);d.stacks[0].slides[0].blocks[0].style.italic=true;const completo=D.estrai(p,d,d.stacks[0].slides[0]);V.leggi(JSON.stringify(completo),'slide');const altro=D.presentazione(completo);assert(altro.stacks[2].slides[2].blocks[0].style.italic,'il formato conserva le modifiche grafiche del vero editor');
let vuota=M.crea(crypto.randomUUID());const sid=vuota.stacks[0].slides[0].id;vuota=M.applica(vuota,{tipo:'stilePresentazione',slideId:sid,community:true,tema:{...completo.stile,nome:completo.nome}});vuota=M.applica(vuota,{tipo:'titoloSlide',slideId:sid,title:'Titolo nuovo'});assert(vuota.stacks[0].slides[0].blocks[0].style.italic,'anche un titolo aggiunto dopo eredita lo stile importato');assert(require('../lib/validate').validatePresentazione(vuota).ok);
for(const {slide} of M.posizioni(d)){
 const esempio=slide.blocks.find(b=>b.type==='text');
 assert(require('../App/assets/presentazioni/reveal-adapter').markdown(esempio.markdown).includes('<br>'),'il testo di esempio occupa almeno due righe anche con un font piccolo');
}
assert(d.stacks[0].slides[0].blocks.some(b=>b.type==='navbar'));
assert(!vuota.stacks[0].slides[0].blocks.some(b=>b.type==='navbar'),'D11: il formato corrente dello stile Slide non trasferisce la navbar della demo');
assert.throws(()=>V.demo({...d,assets:{externa:{}}}));
{ // Indietro e Avanti della navbar: in tondo, nell'ordine della presentazione.
 const nav=D.presentazione({...p,tipo:'navbar',stile:S.navbar(M.modelloComune('navbar'))}),ids=M.posizioni(nav).map(x=>x.slide.id);
 assert.equal(ids.length,3);assert.deepEqual(M.posizioni(nav).map(x=>x.v),[0,1,2],'una principale e due approfondimenti');
 assert.equal(D.vicina(nav,ids[0],1),ids[1]);assert.equal(D.vicina(nav,ids[2],1),ids[0],'dopo l’ultima si torna alla prima');assert.equal(D.vicina(nav,ids[0],-1),ids[2],'prima della prima c’è l’ultima');assert.equal(D.vicina(nav,'sparita',1),ids[0]);
 assert.throws(()=>D.vicina({...nav,stacks:[]},ids[0],1),/senza slide/);
 // Il ritaglio: la navbar più il margine sta tutta nell'area, centrata, e il taglio lascia vedere solo lei.
 const box={x:7,y:90,width:74,height:8},area={larghezza:1440,altezza:560},r=D.ritaglio(box,area);
 assert(Math.abs(r.altezza-r.larghezza*9/16)<.2,'la slide resta 16:9');
 const vista={x:r.sinistra+r.taglio.sinistra,y:r.sopra+r.taglio.alto,w:r.larghezza-r.taglio.sinistra-r.taglio.destra,h:r.altezza-r.taglio.alto-r.taglio.basso};
 assert(vista.x>=-.2&&vista.y>=-.2&&vista.x+vista.w<=area.larghezza+.2&&vista.y+vista.h<=area.altezza+.2,'il ritaglio sta nell’area: '+JSON.stringify(vista));
 assert(Math.abs(vista.x+vista.w/2-area.larghezza/2)<.5&&Math.abs(vista.y+vista.h/2-area.altezza/2)<.5,'ed è centrato');
 assert(Math.abs(vista.w-area.larghezza)<.5,'una navbar orizzontale riempie la larghezza');
 const nx=r.sinistra+box.x/100*r.larghezza,ny=r.sopra+box.y/100*r.altezza;assert(nx>=vista.x&&ny>=vista.y&&nx+box.width/100*r.larghezza<=vista.x+vista.w+.2&&ny+box.height/100*r.altezza<=vista.y+vista.h+.2,'la navbar intera è nel ritaglio');
 const v=D.ritaglio({x:2,y:10,width:8,height:80},area);assert(Math.abs(v.altezza-v.taglio.alto-v.taglio.basso-area.altezza)<.5,'una navbar verticale riempie l’altezza');
 assert(D.ritaglio({x:40,y:40,width:1,height:1},area).larghezza<=area.larghezza*3,'l’ingrandimento ha un tetto');
 const bordo=D.ritaglio({x:0,y:92,width:100,height:8},area);assert(bordo.taglio.sinistra>=0&&bordo.taglio.basso>=0,'il margine non esce dalla slide');
 assert.equal(D.ritaglio(box,{larghezza:0,altezza:300}),null,'area nascosta: niente ritaglio');
 assert.throws(()=>D.ritaglio({x:1,y:2,width:0,height:5},area),/non valido/);
 // Tutta la slide, margine 0: l'anteprima della slide adattata all'area (la più stretta delle due misure), centrata, senza tagli.
 const s=D.ritaglio({x:0,y:0,width:100,height:100},area,{margine:0});assert(Math.abs(s.altezza-area.altezza)<.2&&Math.abs(s.sinistra-(area.larghezza-s.larghezza)/2)<.2&&s.sopra===0,'slide adattata: '+JSON.stringify(s));assert.deepEqual(Object.values(s.taglio),[0,0,0,0]);
}
console.log('✓ Demo reali: 3×3 slide (navbar: un giro di 3, Indietro e Avanti in tondo, ritaglio della sola navbar), 7 nodi, 2 immagini, 3 legami etichettati; aspetti incorporati e anteprima senza risorse esterne.');
// Trasferire lo zaino deve bastare: nessuna raccolta del profilo sul computer ricevente.
(async()=>{
 const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),P=require('../lib/presentazioni'),Mappe=require('../lib/mappe');
 const radice=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-stili-trasporto-')),v=path.join(radice,'autore'),ricevente=path.join(radice,'ricevente');
 try{
  require('../lib/zaini').crea(v,'Scienze');const originale=await P.crea(v,'scienze','Stili da portare');
  let doc=D.presentazione(completo);doc={...doc,id:originale.id,zainoId:originale.zainoId,revision:originale.revision};
  const nav=s.stili.find(r=>r.id==='navbar-steps').pacchetto;nav.stile.grafica.markerSize=48;for(const pos of M.posizioni(doc))pos.slide.blocks=pos.slide.blocks.map(b=>b.type==='navbar'?S.bloccoNavbar(b,nav.stile):b);
  await P.salva(v,'scienze',doc,originale.revision);
  const mappa=Mappe.salva(v,'scienze',null,{titolo:'Demo trasferita',nodi:[{id:'a',testo:'Foresta'}],archi:[],vista:S.vista({}, {font:'testme',raggio:18,carta:'#dcefe7',pesoNodo:800,interlineaNodo:1.5,allineamentoNodo:'right'})});assert(!mappa.error,mappa.error);
  fs.cpSync(path.join(v,'Zaini'),path.join(ricevente,'Zaini'),{recursive:true});
  const riaperto=P.leggi(ricevente,'scienze',doc.id),slide=riaperto.stacks[0].slides[0];assert(slide.blocks.find(b=>b.type==='title').style.italic);assert.equal(slide.blocks.find(b=>b.type==='navbar').style.navbar.markerSize,48);
  const json=JSON.parse(fs.readFileSync(path.join(ricevente,'Zaini/scienze/MAPPE',mappa.file),'utf8'));assert.equal(json.formato,2);assert.equal(json.vista.aspetto.pesoNodo,800);assert.equal(json.vista.aspetto.interlineaNodo,1.5);assert.equal(json.vista.aspetto.allineamentoNodo,'right');
  assert.equal(Mappe.entroFormato({memorie:[{vista:json.vista}]}).formato,2);assert.equal(Mappe.entroFormato({vista:{aspetto:{raggio:18}}}).formato,1);
  assert.equal(json.vista.aspetto.raggio,18);assert.equal(json.vista.aspetto.carta,'#dcefe7');
  console.log('✓ Zaino trasferito: mappa, slide e navbar conservano gli stili nei file, senza la raccolta del profilo autore.');
 }finally{fs.rmSync(radice,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
// L’unica nuova sottopagina locale ammessa è l’ambiente demo interno, senza parametri.
{
 const handlers={},path=require('node:path'),url=require('node:url'),file=path.resolve('App/StudIA.html'),wc={session:{},on:(k,fn)=>handlers[k]=fn,setWindowOpenHandler:()=>{}};
 require('../lib/sicurezza-finestre').proteggiFinestra({webContents:wc},{file,shell:{}});
 for(const [href,atteso]of [[url.pathToFileURL(path.resolve('App/assets/interfaccia/tuning-ambiente.html')).href,false],[url.pathToFileURL(path.resolve('App/StudIA.html')).href,true],['https://esempio.it/',true],[url.pathToFileURL(path.resolve('App/assets/interfaccia/tuning-ambiente.html')).href+'?file=privato',true]]){let bloccato=false;handlers['will-frame-navigate']({url:href,isMainFrame:false,preventDefault:()=>bloccato=true});assert.equal(bloccato,atteso);}
}
