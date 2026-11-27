'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {leggi}=require('../lib/stili-community'),S=require('../App/assets/interfaccia/stili'),M=require('../App/assets/presentazioni/modello');
const dir=path.join(__dirname,'../App/guida-zaino/download/stili');
const esempio=(nome,tipo)=>leggi(fs.readFileSync(path.join(dir,nome+'.zaino-stile.json'),'utf8'),tipo);
const bosco=esempio('bosco','mappa'),ardesia=esempio('ardesia','slide'),sentiero=esempio('sentiero','navbar');
for(const [p,t]of [[bosco,'mappa'],[ardesia,'slide'],[sentiero,'navbar']]){
 const round=leggi(JSON.stringify(p),t);assert.deepEqual(round,p);
 for(const err of [{...p,versione:2},{...p,stile:{...p.stile,script:'alert(1)'}},{...p,titoloDocumento:'segreto'}])assert.throws(()=>leggi(JSON.stringify(err),t));
}
for(const [p,c]of [[bosco,{raggio:25}],[bosco,{font:'../../font'}],[bosco,{nodo:'url(https://esempio.it)'}],[ardesia,{testo:'40'}],[sentiero,{grafica:{line:{width:100}}}],[sentiero,{grafica:{activeBackground:{url:'file:///a'}}}]])assert.throws(()=>leggi(JSON.stringify({...p,stile:{...p.stile,...c}}),p.tipo));
assert.throws(()=>leggi(JSON.stringify(ardesia),'mappa'));assert.throws(()=>leggi('x'.repeat(3*1024*1024+1),'mappa'));assert.throws(()=>leggi('{}oops','slide'));
// Ogni pacchetto creato dal modello deve riaprirsi anche attraverso lo schema distribuito.
const validaPacchetto=new (require('ajv'))({strict:false}).compile(require('../App/guida-zaino/download/stili/stile.schema.json'));
for(const [p,patch,versione] of [
 [bosco,{font:'barlow'},3],[bosco,{pesoNodo:100},3],[bosco,{pesoLink:100},3],
 [ardesia,{font:'cormorant-garamond'},2],[ardesia,{stileTitolo:{fontWeight:100}},2],[ardesia,{stileTesto:{fontFamily:'barlow'}},2],
 [sentiero,{fontFamily:'barlow'},4],[sentiero,{fontWeight:100},4]
]){
 const stile={...p.stile,...patch},nuovo={...p,stile,versione};
 assert.equal(S.versione(p.tipo,stile),versione);
 assert(validaPacchetto(nuovo),JSON.stringify(validaPacchetto.errors));
 assert.deepEqual(leggi(JSON.stringify(nuovo),p.tipo),nuovo);
 const storico={...nuovo,versione:S.versione(p.tipo,stile,false)};
 assert(!validaPacchetto(storico));
 assert.deepEqual(leggi(JSON.stringify(storico),p.tipo),nuovo);
}
const v=S.vista({zoom:{k:3},chiusi:['privato']},bosco.stile);
assert.deepEqual(v.zoom,{k:3});assert.equal(v.aspetto.preset,'personale');assert.equal(v.fsRel,12);
assert.deepEqual(S.vista(v,S.mappa(v)),v);assert(!JSON.stringify(S.mappa(v)).includes('privato'));leggi(JSON.stringify({...bosco,stile:S.mappa(v)}),'mappa');
let d=M.crea(crypto.randomUUID(),'Lezione privata'),sid=d.stacks[0].slides[0].id;
const op=o=>{d=M.applica(d,{slideId:sid,...o});};
op({tipo:'inserisciComune',type:'navbar'});op({tipo:'aggiungiSlide',direzione:'destra'});op({tipo:'sfondoPattern',pattern:'cotone'});op({tipo:'sfondoTutte'});
const n=d.stacks[0].slides[0].blocks[0],patch=S.bloccoNavbar({...n,scope:'main'},sentiero.stile);assert.deepEqual(n.style.box,patch.style.box);assert.equal(patch.id,n.id);assert.equal(patch.scope,'main');
op({tipo:'blocco',blockId:n.id,block:patch});assert(M.posizioni(d).every(p=>p.slide.blocks[0].style.navbar.markerSize===36));
const nav=S.navbar(patch);leggi(JSON.stringify({...sentiero,stile:nav}),'navbar');assert.deepEqual(S.bloccoNavbar(patch,nav),patch);
// La prima tinta esplicita separa i canali conservando le tinte storiche già visibili.
const storico={color:'#113355',navbar:{activeTextColor:'#557799'}};
const separati=M.separaColoriNavbar(storico);
for(const k of ['line','border','background','separator'])assert.equal(separati[k].color,storico.color);
assert.equal(separati.activeGraphicColor,'#557799');
assert.equal(separati.activeBackground.color,'#557799');
assert.deepEqual(M.separaColoriNavbar({color:'#ff0000',navbar:separati}),separati);
const automatici=M.separaColoriNavbar({});
for(const contrasto of ['#16181d','#fbfbfa']){
 const css=M.graficaNavbarCSS({...automatici,activeTextColor:'#2244ff'},'#cc0011',contrasto);
 for(const parte of ['border-color','bg-color','active-graphic','active-bg-color','line-color','separator-color'])
  assert(css.includes('--nav-'+parte+':'+contrasto+';'),parte+' conserva il contrasto della slide');
 assert(css.includes('--nav-active-text:#2244ff;'));
}
const modificato={...nav,grafica:separati},vColori=S.versione('navbar',modificato);
assert.equal(vColori,3);
assert.deepEqual(leggi(JSON.stringify({...sentiero,versione:vColori,stile:modificato}),'navbar').stile,modificato);
const dColori=M.applica(d,{tipo:'blocco',slideId:sid,blockId:patch.id,block:S.bloccoNavbar(patch,modificato)});
assert.equal(dColori.schemaVersion,6);
assert(require('../lib/validate').validatePresentazione(dColori).ok);
op({tipo:'stilePresentazione',community:true,tema:{...ardesia.stile,nome:ardesia.nome}});
assert.equal(M.sfondoSlide(d,d.stacks[0].slides[0]).background,ardesia.stile.sfondo);assert.equal(M.sfondoSlide(d,d.stacks[1].slides[0]).backgroundPattern,'cotone');
op({tipo:'stilePresentazione',community:true,tutte:true,tema:{...ardesia.stile,nome:ardesia.nome}});
assert(M.posizioni(d).every(p=>M.sfondoSlide(d,p.slide).background===ardesia.stile.sfondo&&!M.sfondoSlide(d,p.slide).backgroundPattern));assert.deepEqual(S.navbar(d.stacks[0].slides[0].blocks[0]),nav);
assert.deepEqual(S.slide(d,d.stacks[0].slides[0]),ardesia.stile,'la slide vuota conserva il tema per la riesportazione');
op({tipo:'titoloSlide',title:'Titolo privato'});op({tipo:'inserisciBlocco',block:{type:'text',slot:'body',markdown:'Testo privato'}});
const blocchi=d.stacks[0].slides[0].blocks;
assert.equal(blocchi.find(b=>b.type==='title').style.fontSize,58);assert.equal(blocchi.find(b=>b.type==='text').style.color,'#FFFFFF');
assert.deepEqual(S.slide(d,d.stacks[0].slides[0]),ardesia.stile);
const validazione=require('../lib/validate').validatePresentazione(d);assert(validazione.ok,validazione.errors.join('; '));
console.log('✓ Stili: tre esempi, validazione, confini dei dati, navbar comune e sfondo condiviso.');
