'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),Mappe=require('../lib/mappe'),Stile=require('../App/assets/mappa/aspetto'),Svg=require('../App/assets/appunti/svg'),Figure=require('../App/assets/appunti/figure'),Disegna=require('../App/assets/mappa/disegna'),Layouts=require('../App/assets/mappa/layouts');
const originale={nodi:[{id:'a',testo:'Radice',origine:'utente'},{id:'b',testo:'Foglia',origine:'utente'}],archi:[{da:'a',a:'b'}],vista:{zoom:{k:1.7,x:2,y:3},chiusi:['b'],gapNodo:32}};
const v=Stile.applica(originale.vista,'leggibile');A.equal(v.font,undefined);A.equal(v.aspetto.font,'atkinson');A.equal(v.fsNodo,16);A.deepEqual(v.zoom,originale.vista.zoom);A.deepEqual(v.chiusi,['b']);A.equal(originale.vista.aspetto,undefined);
A.equal(Stile.normalizza({fusione:'multiply'}).fusione,'multiply');A.equal(Stile.normalizza({fusione:'url(x)'}).fusione,'normal');
v.aspetto.fusione='multiply';
const fuso=Disegna.svg(Layouts.run(originale,{}),{aspetto:v.aspetto}).markup;
A(fuso.indexOf('class="msfondo"') < fuso.indexOf('mix-blend-mode:multiply'));
for (const linee of ['dritto','orto','curva']) {
 const nodi=[{id:'a',x:0,y:0},{id:'b',x:300,y:200}];
 const res=Layouts.run({nodi,archi:[{da:'a',a:'b',rel:'comprende',bidir:true}]},{linee});
 const arco=res.archi[0],inizio=arco.punti[0],fine=arco.punti.at(-1);
 if(linee==='dritto') A.deepEqual(arco.meta,{x:(inizio.x+fine.x)/2,y:(inizio.y+fine.y)/2});
 for(const sfondo of [true,false]){
  const mk=Disegna.svg(res,{aspetto:{...v.aspetto,nodo:'#ffaabb',spessoreLink:4,freccia:20},sfondo}).markup;
  const strati=mk.split('<g style="mix-blend-mode:multiply">');
  A.equal(strati.length,3);A(strati[1].includes('</g></g><text'));A(strati[1].includes('fill="#ffffff" stroke="#ffffff"'));
  const corpi=[...mk.matchAll(/<path d="([^"]+)" fill="none" stroke="[^"]+" stroke-width="4" stroke-linecap="butt"/g)];
  A.equal(corpi.length,1);A(!corpi[0][1].endsWith(fine.x+','+fine.y));
  const punte=[...mk.matchAll(/<polygon points="([^"]+)"/g)].map(m=>m[1].split(' ').map(s=>s.split(',').map(Number)));
  A.equal(punte.length,2);A.deepEqual(punte[0][0],[fine.x,fine.y]);
  if(linee==='curva')A.equal(punte[0][1][1],punte[0][2][1],'base parallela al bordo di arrivo');
 }
}
const cartella=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-aspetto-'));
try{require('../lib/zaini').crea(cartella,'Biologia');const r=Mappe.salva(cartella,'biologia',null,{...originale,titolo:'Stili',vista:v});const riaperta=Mappe.apri(cartella,'biologia',r.file);A.deepEqual(riaperta.mappa.vista.aspetto,v.aspetto);}finally{fs.rmSync(cartella,{recursive:true,force:true});}
const res=Layouts.run(originale,{}),mk=Disegna.svg(res,{aspetto:v.aspetto,fsNodo:v.fsNodo}).markup;A(mk.includes('Atkinson Hyperlegible'));A(mk.includes('rx="8"'));A(mk.includes('fill="#fffbed"'));A(mk.includes('stroke="#475569"'));A(mk.includes('<pattern'));
for(const tipo of ['pieno','linee','punti']){const s=Disegna.svg(res,{aspetto:{...v.aspetto,sfondo:tipo}}).markup;A.equal(s.includes('<pattern'),tipo!=='pieno');}
A.equal(Stile.normalizza({font:'url(x)',carta:'red" onclick="x',spessore:999}).carta,'');A.equal(Stile.normalizza({spessore:999}).spessore,4);
// Carta persistente e bordi colorati: le regressioni segnalate sulle mappe.
for(const tipo of ['cotone','naturale','chiara']){
 const a=Stile.normalizza({...v.aspetto,sfondo:'carta-'+tipo});A.equal(a.sfondo,'carta-'+tipo);
 const css=Stile.cartaCSS(a,{});A(css.backgroundImage.includes('/carte/'+tipo+'.png'));A.equal(css.backgroundSize,'cover');A.equal(css.backgroundRepeat,'no-repeat');
 const svg=Disegna.svg(res,{aspetto:a}).markup;A(svg.includes('href="assets/presentazioni/carte/'+tipo+'.png"'));A(!svg.includes('<pattern'));
}
A.equal(Stile.normalizza({sfondo:'carta-../../x'}).sfondo,'punti');
for(const orient of ['td','lr']){
 const svg=Disegna.svg(Layouts.run(originale,{orient}),{aspetto:v.aspetto}).markup;
 A(!svg.includes('mbarra'),'nessuna barra di colore in orientamento '+orient);A(svg.includes('stroke="#9ca3af"'),'il bordo neutro conserva la forma del nodo');
}
const senza=Stile.normalizza({...v.aspetto,nodo:'none',bordo:'none',legame:''});
A.equal(senza.nodo,'none');A.equal(senza.bordo,'none');A.notEqual(Stile.normalizza({testo:'none'}).testo,'none');
const libero=Disegna.svg(res,{aspetto:senza,sfondo:false}).markup,nodoLibero=libero.match(/<g class="mnodo"[^]*?<\/g>/)[0];
A(/fill="none"[^>]*stroke="none"/.test(nodoLibero));A(nodoLibero.includes('pointer-events="all"'));
A(!libero.match(/<g class="marco"[^]*?<\/g>/)[0].includes('stroke="none"'),'Senza bordo non nasconde i collegamenti');
A(!Disegna.svg(res,{aspetto:senza,sfondo:false,evidenzia:'a'}).markup.match(/<g class="mnodo" data-id="a"[^]*?<\/g>/)[0].includes('stroke="none"'),'La selezione rimane visibile');
const vettore={drawing:{viewBox:'0 0 120 80',scene:[],nodes:[{tag:'rect',attrs:{width:'120',height:'80',fill:'#ff9900'},children:[]}]},fonts:[]};
A(Svg.html(vettore).includes('width="120" height="80"'));A.throws(()=>Svg.html({...vettore,fonts:[{family:'Arial',data:'https://evil.example/font'}]}));A.throws(()=>Svg.html({...vettore,drawing:{...vettore.drawing,nodes:[{tag:'script',attrs:{},children:[]}]}}));
A(Figure.leggi(['![Schema](_disegni/12345678-1234-1234-1234-123456789abc.svg)'],0));
(async()=>{const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1cAAAAASUVORK5CYII=',b=await require('../lib/appunti-docx').crea({titolo:'Vettoriale',albero:{tag:'root',figli:[{tag:'img',figli:[],dati:png,vettore,larghezza:120,altezza:80}]}}),z=require('fflate'),zip=z.unzipSync(b);A(Object.keys(zip).some(k=>k.endsWith('.svg')));A(Object.keys(zip).some(k=>k.endsWith('.png')));A(z.strFromU8(zip['word/document.xml']).includes('asvg:svgBlip'));A(Object.keys(zip).some(k=>/footer.*xml$/.test(k)));console.log('✓ Aspetto: preset, persistenza, SVG condiviso con stampa, validazione e DOCX vettoriale con fallback');})().catch(e=>{console.error(e);process.exitCode=1;});
