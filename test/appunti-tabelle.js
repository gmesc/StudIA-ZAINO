'use strict';
const A=require('node:assert/strict'),T=require('../App/assets/appunti/tabelle');
const t={version:1,header:true,rows:[['Pianeta','Massa'],['**Terra**','1 | unità'],['Marte','0.1\n(seconda riga)']],style:{color:'#123456',background:'#ffffff',size:24,font:'Arial',bold:false,italic:true,underline:true,align:'center',borderColor:'#aabbcc'}};
A.deepEqual(T.leggi(T.scrivi(t).split('\n')).tabella,t);
A.match(T.html(t),/font-family:&quot;Atkinson Hyperlegible&quot;,sans-serif/);
A.match(T.html(T.fontCelle(t,[[0,0]],'"Helvetica Neue",Helvetica,Arial,sans-serif')),/<th[^>]*font-family:&quot;Atkinson Hyperlegible&quot;,sans-serif/);
A(T.html(t).includes('border-bottom:1px solid #aabbcc'));
A(T.html({...t,rows:[['<img src=x onerror=alert(1)>']]}).includes('&lt;img'));
A.throws(()=>T.valida({...t,style:{font:'Arial;position:fixed'}}));
A.throws(()=>T.valida({...t,rows:[['uno'],['due','tre']]}));
A.throws(()=>T.valida({...t,style:{color:'red;background:url(x)'}}));
A.equal(T.leggi(['```zaino-tabella','{}']),null,'recinto incompleto non riscritto');
A.deepEqual(T.leggi(['| A | B |','| --- | --- |','| 1 | 2 |']).tabella.rows,[['A','B'],['1','2']]);
const p=T.daPresenta({table:[['A','B'],['C','D']],style:{fontSize:28,color:'#ffffff',align:'right',fontWeight:700,italic:true}}, {},'#0f172a','Georgia');
A.equal(p.style.bold,true);A.equal(p.style.size,28);A.equal(p.style.align,'right');A.equal(p.style.font,'Georgia');
console.log('✓ Tabelle: roundtrip senza perdita, righe/celle, Markdown semplice, stili PRESENTA e contenuto non eseguibile');
const M=require('../App/assets/presentazioni/modello');
for(const tema of Object.values(M.STILI)){const d=T.daTema(t,tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento));A.deepEqual(d.rows,t.rows);A.equal(d.style.font,M.CARATTERI[tema.font].css);A.equal(d.style.headerColor,M.contrasto(tema.accento));A.deepEqual(T.leggi(T.scrivi(d).split('\n')).tabella,d);}
A(T.html({...t,style:{borderMode:'grid',borderWidth:2,borderStyle:'dashed',verticalAlign:'middle',lineHeight:1.6,weight:500,headerColor:'#ffffff'}}).includes('border:2px dashed'));
A(!T.html({...t,style:{borderMode:'none'}}).includes('border-bottom:'));
A.throws(()=>T.valida({...t,style:{borderWidth:-1}}));A.throws(()=>T.valida({...t,style:{lineHeight:100}}));
/* La distanza fra i tratti (prova a mano del 18 novembre): un bordo CSS tratteggiato non la sa,
   la decide il browser. Con `borderGap` la linea è uno sfondo che si ripete — tratto, poi vuoto —
   e il bordo CSS sparisce; `data-tratto` dice al DOCX che bordo era. */
const g=T.html({...t,style:{borderMode:'rows',borderWidth:1,borderStyle:'dashed',borderGap:6,borderColor:'#aabbcc'}});
A(g.includes('repeating-linear-gradient(90deg,#aabbcc 0 3px,transparent 3px 9px)'),'tratto di 3px, poi 6px di vuoto');
A(!/border(-bottom)?:1px/.test(g),'nessun bordo CSS sotto lo sfondo');A(g.includes('data-tratto="dashed 1 #aabbcc bottom"'));
const gg=T.html({...t,style:{borderMode:'grid',borderWidth:2,borderStyle:'dotted',borderGap:4}}),lati=[...gg.matchAll(/data-tratto="dotted 2 #999999 ([a-z ]+)"/g)].map(m=>m[1]);
A.deepEqual(lati.slice(0,3),['right bottom top left','right bottom top','right bottom left'],'griglia: destra e sotto, più sopra la prima riga e a sinistra la prima colonna — nessun lato due volte');
A(gg.includes('radial-gradient(circle closest-side,#999999 96%,transparent) left bottom/6px 2px repeat-x'),'puntini tondi, passo puntino + distanza');
A(T.html({...t,style:{borderStyle:'solid',borderGap:6}}).includes('border-bottom:1px solid'),'il continuo non ha distanza');
A.throws(()=>T.valida({...t,style:{borderGap:0}}));A.throws(()=>T.valida({...t,style:{borderGap:30}}));
A(T.linea({borderStyle:'dashed',borderGap:6,borderWidth:1,borderColor:'#aabbcc'}).includes('repeating-linear-gradient'),'l’anteprima del menu usa lo stesso disegno');
// Il codice per tutta la tabella: carattere a spaziatura fissa, e torna com'era togliendolo.
A(T.html({...t,style:{font:'Arial',code:true}}).includes('font-family:'+T.MONO));A(!T.html({...t,style:{font:'Arial'}}).includes('monospace'));
/* ⚠️ Ciò che si scrive come versione 1 lo legge una ZAINO di prima (1.5.0, b69c5e1): là lo stile
   conosce SOLO queste chiavi, e davanti a un'altra dice «Stile della tabella non supportato».
   Una chiave nuova di stile porta la tabella in versione 2, e il numero torna a dire «serve una
   ZAINO nuova» (ADMIN, 18 novembre: `code` e `borderGap` uscivano in versione 1). */
const STILE_V1=['color','background','borderColor','headerBackground','headerColor','font','size','weight','lineHeight','borderWidth','borderMode','borderStyle','verticalAlign','align','bold','italic','underline'];
for(const [k,v] of [['code',true],['borderGap',2]]){const scritta=JSON.parse(T.scrivi({...t,style:{[k]:v}}).split('\n')[1]);A.equal(scritta.version,2,k+' non esiste nella versione 1: la tabella si scrive versione 2');A.equal(T.leggi(T.scrivi(scritta).split('\n')).tabella.style[k],v);}
const tutteV1={...t,style:{color:'#111111',background:'#ffffff',borderColor:'#999999',headerBackground:'#0f766e',headerColor:'#ffffff',font:'Arial',size:17,weight:500,lineHeight:1.4,borderWidth:1,borderMode:'grid',borderStyle:'dashed',verticalAlign:'middle',align:'center',bold:false,italic:true,underline:true}};
A.equal(T.valida(tutteV1).version,1,'con le sole chiavi di prima resta versione 1');A.deepEqual(Object.keys(T.valida(tutteV1).style).filter(k=>!STILE_V1.includes(k)),[]);
A.equal(T.valida(T.allineaTutta(t,'verticalAlign','bottom')).version,1,'allineare tutta la tabella non cambia versione');
A.deepEqual(T.leggi(T.scrivi({...t,style:{...t.style,code:true,borderGap:5,borderStyle:'dotted'}}).split('\n')).tabella.style.borderGap,5);
console.log('✓ Preset PRESENTA, bordi, interlinea e peso si conservano senza cambiare le celle');

/* ---- Versione 2: larghezze delle colonne e colori di singole celle ---------------
   ⚠️ La promessa che regge tutto: una tabella che NON usa le novità resta versione 1,
   byte per byte com'era — lo dice la zaino-tabella del corpus di parità, scritta
   prima che la versione 2 esistesse. */
{
  const fs=require('node:fs'),path=require('node:path');
  const corpo=fs.readFileSync(path.join(__dirname,'fixtures/appunti-parita/07-tabelle-formule-codice.md'),'utf8').split('\n');
  const i=corpo.indexOf('```zaino-tabella'),originale=corpo.slice(i,corpo.indexOf('```',i+1)+1).join('\n');
  A.equal(T.scrivi(T.leggi(corpo,i).tabella),originale,'una tabella senza novità resta versione 1, identica');
  const base={version:1,header:true,rows:[['Organulo','Funzione'],['Mitocondrio','ATP'],['Cloroplasto','Fotosintesi']],style:{}};
  const v2={...base,version:2,widths:[30,70],cells:[[null,null],[{background:'#FDE047'},null],[null,{background:'#0f766e',color:'#ffffff'}]]};
  const letta=T.leggi(T.scrivi(v2).split('\n')).tabella;
  A.equal(letta.version,2);A.deepEqual(letta.widths,[30,70]);
  A.deepEqual(letta.cells[1][0],{background:'#fde047'},'i colori si normalizzano in minuscolo');
  A.deepEqual(T.leggi(T.scrivi(letta).split('\n')).tabella,letta,'la versione 2 rilegge sé stessa');
  A.deepEqual(Object.keys(letta),['version','rows','header','style','widths','cells'],'ordine stabile delle chiavi: un diff leggibile');
  // Versione 2 senza novità: torna versione 1. Celle tutte vuote: il campo sparisce.
  A.equal(T.valida({...base,version:2}).version,1);
  A.equal(T.valida({...base,version:2,cells:[[null,null],[{},null],[null,null]]}).version,1);
  A.equal(T.valida({...base,version:2,widths:[50,50]}).version,2,'anche solo le larghezze fanno versione 2');
  // Una versione 1 con le novità è ambigua: si rifiuta invece di indovinare.
  A.throws(()=>T.valida({...base,widths:[50,50]}),/versione 2/);
  A.throws(()=>T.valida({...base,cells:[[null,null],[null,null],[null,null]]}),/versione 2/);
  // Larghezze: una per colonna, fra 5 e 95, somma 100 (con lo scarto di un arrotondamento).
  A.throws(()=>T.valida({...v2,widths:[30]}),/una per colonna/);
  A.throws(()=>T.valida({...v2,widths:[2,98]}),/fra 5% e 95%/);
  A.throws(()=>T.valida({...v2,widths:[40,40]}),/sommare 100/);
  A.deepEqual(T.valida({...v2,widths:[33.33,66.67]}).widths,[33.3,66.7]);
  const tre=T.valida({version:2,header:true,rows:[['a','b','c']],style:{},widths:[33.3,33.3,33.3]}).widths;
  A.equal(Math.round(tre.reduce((a,b)=>a+b,0)*10)/10,100,'tre terzi arrotondati tornano a sommare 100');
  // Colori: solo fondo e testo, solo #rrggbb, nella forma della tabella.
  A.throws(()=>T.valida({...v2,cells:[[null,null]]}),/forma della tabella/);
  A.throws(()=>T.valida({...v2,cells:[[null,null],[{background:'red'},null],[null,null]]}),/#rrggbb/);
  A.throws(()=>T.valida({...v2,cells:[[null,null],[{border:'#000000'},null],[null,null]]}),/«border» di una cella sconosciuto/);
  // La resa: colgroup in percentuale, colore della cella dopo quello dell'intestazione.
  const h=T.html(v2);
  A(h.includes('<colgroup><col style="width:30%"><col style="width:70%"></colgroup>')&&h.includes('table-layout:fixed'));
  A(h.includes('background-color:#fde047;')&&h.includes('background-color:#0f766e;color:#ffffff;'));
  A(!T.html(base).includes('colgroup'),'una tabella versione 1 si disegna come prima');
  const intest=T.html({...v2,style:{headerBackground:'#2a7d6f'},cells:[[{background:'#fde047'},null],[null,null],[null,null]]});
  A(/background-color:#2a7d6f;[^"]*background-color:#fde047;/.test(intest),'il colore della cella vince su quello dell’intestazione');
  // Le operazioni di forma tengono insieme righe, colori e larghezze.
  let x=T.inserisciRiga(v2,1);A.equal(x.rows.length,4);A.deepEqual(x.cells[1],[null,null]);A.deepEqual(x.cells[2][0],{background:'#fde047'});
  x=T.eliminaRiga(v2,1);A.deepEqual(x.cells[1][1],{background:'#0f766e',color:'#ffffff'});
  x=T.inserisciColonna(v2,1);A.equal(x.rows[0].length,3);A.equal(x.widths.length,3);A.equal(Math.round(x.widths.reduce((a,b)=>a+b,0)),100);A.equal(x.cells[2][2].background,'#0f766e');
  x=T.eliminaColonna(v2,0);A.equal(x.rows[0].length,1);A.equal(x.widths,undefined,'una colonna sola non ha larghezze da ricordare');A.deepEqual(x.cells[2][0],{background:'#0f766e',color:'#ffffff'});
  x=T.eliminaRiga(T.eliminaRiga(v2,2),1);A.equal(x.cells,undefined,'tolte le celle colorate il campo sparisce');A.equal(x.version,2,'restano le larghezze');
  A.throws(()=>T.eliminaRiga({...base,rows:[['solo']]},0),/almeno una riga/);
  // daTema e lo stile cambiano l'aspetto, non le novità.
  const M=require('../App/assets/presentazioni/modello'),tema=Object.values(M.STILI)[0];
  A.deepEqual(T.daTema(v2,tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento)).widths,[30,70]);
  console.log('✓ Tabelle v2: larghezze e colori per cella, versione 1 identica quando non servono, operazioni di forma coerenti');
  // Le funzioni che il dialogo chiama per colori e larghezze.
  let c=T.coloraCelle(base,[[1,0]],{background:'#FDE047'});
  A.equal(c.version,2);A.deepEqual(c.cells[1][0],{background:'#fde047'});A.equal(c.cells[0][0],null);
  c=T.coloraCelle(c,[[1,0]],{color:'#16181d'});A.deepEqual(c.cells[1][0],{background:'#fde047',color:'#16181d'},'il testo si aggiunge senza togliere il fondo');
  c=T.coloraCelle(c,[[2,0],[2,1]],{background:'#dbeafe'});A.equal(c.cells[2][1].background,'#dbeafe','una riga intera in un colpo');
  c=T.coloraCelle(c,[[1,0],[2,0],[2,1]],{background:null,color:null});A.equal(c.version,1,'tolti tutti i colori torna versione 1');A.equal(c.cells,undefined);
  A.throws(()=>T.coloraCelle(base,[[9,0]],{background:'#ffffff'}),/fuori dalla tabella/);
  A.throws(()=>T.coloraCelle(base,[[1,0]],{background:'giallo'}),/#rrggbb/);
  const trecol={version:1,header:true,style:{},rows:[['a','b','c'],['1','2','3']]};
  let w=T.impostaLarghezza(trecol,0,50).widths;A.deepEqual(w,[50,25,25],'le altre si dividono il resto in proporzione');
  w=T.impostaLarghezza({...trecol,version:2,widths:[20,30,50]},0,60).widths;A.deepEqual(w,[60,15,25],'in proporzione a com’erano');
  w=T.impostaLarghezza(trecol,1,99).widths;A.deepEqual(w,[5,90,5],'ognuna resta almeno al 5%');
  w=T.impostaLarghezza({...trecol,version:2,widths:[10,10,80]},2,88).widths;A(w.every(x=>x>=5)&&Math.round(w.reduce((a,b)=>a+b,0))===100,'il minimo regge anche quando la proporzione lo sfonderebbe: '+w);
  w=T.impostaLarghezza({...trecol,version:2,widths:[6,44,50]},1,85).widths;A.deepEqual(w,[5,85,10],'la colonna stretta si ferma al 5%, la differenza la cede la più larga');
  A.throws(()=>T.impostaLarghezza({version:1,header:true,style:{},rows:[['solo']]},0,50),/una colonna sola/);
  A.equal(T.colonneUguali({...trecol,version:2,widths:[50,25,25]}).version,1,'colonne uguali: le larghezze spariscono');
  console.log('✓ Tabelle v2: colori di celle, righe e colonne; larghezza di una colonna con le altre in proporzione; colonne uguali');
  // Allineamenti: colonna e cella (versione 2). Precedenza: cella, colonna, tabella.
  let al=T.allineaColonna(trecol,2,'right');A.equal(al.version,2);A.deepEqual(al.aligns,[null,null,'right']);
  al=T.coloraCelle(al,[[1,2]],{align:'center',verticalAlign:'middle'});A.deepEqual(al.cells[1][2],{align:'center',verticalAlign:'middle'});
  const ha=T.html({...al,style:{align:'left',verticalAlign:'bottom'}});
  A((ha.match(/text-align:right/g)||[]).length===1,'la colonna 3 a destra (cella d’intestazione)');
  A(/vertical-align:middle;text-align:center/.test(ha),'la cella vince sulla colonna e sulla tabella');
  A.equal(T.allineaColonna(al,2,null).aligns,undefined,'tolto l’ultimo allineamento di colonna il campo sparisce');
  A.equal(T.coloraCelle(T.allineaColonna(al,2,null),[[1,2]],{align:null,verticalAlign:null}).version,1,'e senza altro torna versione 1');
  A.throws(()=>T.valida({...trecol,aligns:[null,null,'right']}),/versione 2/);
  A.throws(()=>T.valida({...trecol,version:2,aligns:['left','middle',null]}),/Allineamenti/);
  A.throws(()=>T.valida({...trecol,version:2,cells:[[{align:'justify'},null,null],[null,null,null]]}),/Allineamento di una cella/);
  // Le operazioni di forma portano con sé gli allineamenti di colonna.
  al=T.inserisciColonna(T.allineaColonna(trecol,2,'right'),0);A.deepEqual(al.aligns,[null,null,null,'right']);
  al=T.eliminaColonna(al,3);A.equal(al.aligns,undefined);
  // ⚠️ La tabella a barre allineata: prima l’allineamento si perdeva passando al formato ZAINO.
  const gfm=T.leggi(['| A | B | C |','| :--- | :---: | ---: |','| 1 | 2 | 3 |']).tabella;
  A.deepEqual(gfm.aligns,['left','center','right'],'i due punti della riga di separazione diventano allineamenti');
  const zaino=T.leggi(T.scrivi(gfm).split('\n')).tabella;A.deepEqual(zaino.aligns,['left','center','right'],'e sopravvivono alla scrittura come tabella ZAINO');
  A.equal(T.leggi(['| A | B |','| --- | --- |','| 1 | 2 |']).tabella.version,1,'una tabella a barre senza allineamenti resta versione 1');
  console.log('✓ Tabelle v2: allineamento per colonna e per cella, precedenze, forma e tabelle a barre allineate');
  {
  /* Le correzioni chieste provando il dialogo (17 novembre): un comando per ogni cosa, e il
     comando di riga, colonna o tabella parte sempre dalla cella attiva. */
  const tre={version:1,header:true,style:{},rows:[['A','B','C'],['1','2','3'],['4','5','6']]};
  // «Uguale a tutta la riga / colonna»: la cella attiva si copia, e ciò che non ha si toglie alle altre.
  let e=T.coloraCelle(tre,[[1,1]],{background:'#fde047',align:'center',verticalAlign:'bottom'});
  e=T.coloraCelle(e,[[1,0]],{color:'#dc2626'});
  let r1=T.estendiCella(e,1,1,'riga',['background','color']);
  A.deepEqual(r1.cells[1].map(x=>x&&x.background),['#fde047','#fde047','#fde047'],'il fondo va a tutta la riga');
  A.equal(r1.cells[1][0].color,undefined,'il testo rosso che la cella attiva non ha si toglie');
  A.equal(r1.cells[1][1].align,'center','copiando i colori gli allineamenti restano dove sono');
  let c1=T.estendiCella(e,1,1,'colonna',['align','verticalAlign']);
  A.deepEqual(c1.cells.map(r=>r[1]&&r[1].align),['center','center','center'],'l’allineamento va a tutta la colonna, intestazione compresa');
  A.deepEqual(c1.cells.map(r=>r[1]&&r[1].verticalAlign),['bottom','bottom','bottom']);
  A.equal(c1.cells[0][1].background,undefined,'copiando gli allineamenti i colori non viaggiano');
  A.throws(()=>T.estendiCella(e,1,1,'diagonale',['align']),/riga o colonna/);
  A.throws(()=>T.estendiCella(e,9,1,'riga',['align']),/fuori dalla tabella/);
  // I colori che una cella MOSTRA: i suoi, o quelli della tabella (l'intestazione ha i suoi, se ci sono).
  const st={...tre,style:{color:'#111111',background:'#f1f5f9',headerBackground:'#0f766e'}};
  A.deepEqual(T.coloriVisti(st,1,0),{background:'#f1f5f9',color:'#111111'});
  A.deepEqual(T.coloriVisti(st,0,0),{background:'#0f766e',color:'#111111'},'l’intestazione senza testo proprio ha quello della tabella');
  A.deepEqual(T.coloriVisti(T.coloraCelle(st,[[1,0]],{background:'#fde047'}),1,0),{background:'#fde047',color:'#111111'},'la cella vince');
  A.deepEqual(T.coloriVisti(tre,1,0),{background:null,color:null},'senza colori, niente');
  // «Uguale a tutta la tabella»: i colori della cella diventano quelli della tabella e le celle della sua zona li perdono.
  let tt=T.coloraCelle(tre,[[1,0]],{background:'#dbeafe',color:'#1d4ed8'});tt=T.coloraCelle(tt,[[2,2]],{background:'#fde047'});tt=T.coloraCelle(tt,[[0,1]],{background:'#000000'});
  let tutta=T.coloriATutta(tt,1,0);
  A.deepEqual([tutta.style.background,tutta.style.color],['#dbeafe','#1d4ed8'],'diventano i colori della tabella');
  A.equal(tutta.cells[0][1].background,'#000000','l’intestazione non è la stessa zona: resta com’era');
  A(tutta.cells.slice(1).every(r=>r.every(x=>!x)),'le celle del corpo perdono i colori propri');
  A.equal(T.coloriATutta(T.coloraCelle(tre,[[1,0]],{background:'#dbeafe'}),1,0).version,1,'una tabella tutta di un colore resta versione 1');
  let ti=T.coloriATutta(tt,0,1);
  A.deepEqual([ti.style.headerBackground,ti.style.headerColor],['#000000',undefined],'nell’intestazione diventano i colori dell’intestazione');
  A.equal(ti.style.background,undefined,'e quelli del corpo non si toccano');
  A.deepEqual(ti.cells[1][0],{background:'#dbeafe',color:'#1d4ed8'},'né le celle del corpo');
  A.equal(T.coloriATutta({...st},1,0).style.background,'#f1f5f9','senza colori propri la tabella resta com’è');
  let senza=T.coloriATutta(T.coloraCelle(st,[[2,0]],{background:null}),2,0);A.equal(senza.style.background,'#f1f5f9');
  // Il campione «senza colore» della tavolozza toglie il colore, non ne scrive uno.
  A.equal(T.coloreScelto('none'),null);A.equal(T.coloreScelto(null),null);A.equal(T.coloreScelto('#FDE047'),'#fde047');
  A.throws(()=>T.coloreScelto('giallo'),/#rrggbb/);
  A.equal(T.coloraCelle(T.coloraCelle(tre,[[1,1]],{background:'#fde047'}),[[1,1]],{background:T.coloreScelto('none')}).version,1,'senza colore la cella torna a niente');
  // «Allinea colonna» vale per TUTTA la colonna: le celle che avevano un allineamento proprio lo lasciano.
  let ac=T.coloraCelle(tre,[[1,2]],{align:'center',verticalAlign:'middle'});ac=T.allineaColonna(ac,2,'right');
  A.deepEqual(ac.aligns,[null,null,'right']);A.deepEqual(ac.cells[1][2],{verticalAlign:'middle'},'l’orizzontale della cella cede alla colonna, il verticale resta');
  A(/text-align:right/.test(T.html(ac).split('<tr>')[2].split('</td>')[2]),'e la cella si vede a destra');
  /* ⚠️ L'allineamento di tutta la tabella toglie quelli di colonne e celle (prova a mano del 17
     novembre: la tabella diceva «al centro» e una colonna allineata prima restava a destra). */
  let tu=T.allineaTutta(ac,'align','center');
  A.equal(tu.style.align,"center");A.equal(tu.aligns,undefined,'niente più allineamento di colonna');A.deepEqual(tu.cells[1][2],{verticalAlign:'middle'},'il verticale della cella resta');
  A.deepEqual(T.allineamentoVisto(tu,1,2),{align:"center",verticalAlign:"middle"},'la cella si vede al centro');
  tu=T.allineaTutta(tu,"verticalAlign","bottom");A.equal(tu.style.verticalAlign,"bottom");A.equal(tu.cells,undefined,'tolto l’ultimo allineamento proprio, niente celle');
  A.deepEqual(T.allineamentoVisto(tu,1,2),{align:"center",verticalAlign:"bottom"});
  A(/vertical-align:bottom;text-align:center/.test(T.html(tu).split('<tr>')[2]),'e la resa li mostra');
  A.throws(()=>T.allineaTutta(tre,'align','middle'),/non valido/);A.throws(()=>T.allineaTutta(tre,'colore','left'),/non valido/);
  A.deepEqual(T.allineamentoVisto(T.allineaColonna(tre,2,'right'),1,2).align,'right','senza una sua, la cella mostra quello della colonna');
  console.log('✓ Tabelle, correzioni del dialogo: riga e colonna dalla cella attiva, colori a tutta la tabella o all’intestazione, senza colore, allinea colonna');
  }
  /* ⚠️ Il bianco automatico non resta appiccicato (visto da ADMIN nello screenshot del dialogo:
     Sfondo amber-50, Testo white). La regola: dopo ogni cambio di sfondo il testo della cella deve
     reggere il contrasto 4,5:1 con lo sfondo che la cella mostra; se il testo proprio non lo regge
     si toglie, e se nemmeno quello ereditato lo regge si scrive bianco o quasi nero. */
  {
  const base={version:1,header:true,style:{},rows:[['A','B'],['1','2'],['3','4']]};
  let s=T.sfondoCelle(base,[[1,0]],'#000000');
  A.deepEqual(s.cells[1][0],{background:'#000000',color:'#ffffff'},'su un fondo scuro il testo diventa bianco da solo');
  s=T.sfondoCelle(s,[[1,0]],'#fffbeb');
  A.deepEqual(s.cells[1][0],{background:'#fffbeb'},'su un fondo chiaro il bianco automatico se ne va: torna il testo ereditato');
  s=T.sfondoCelle(T.sfondoCelle(base,[[1,0]],'#000000'),[[1,0]],null);
  A.equal(s.version,1,'«Senza colore» toglie anche il bianco: la cella torna a niente');
  // Il testo scelto dall'utente resta, se si legge ancora.
  let r=T.coloraCelle(base,[[1,0]],{color:'#dc2626'});r=T.sfondoCelle(r,[[1,0]],'#fffbeb');
  A.equal(r.cells[1][0].color,'#dc2626','un testo rosso su un fondo chiaro resta');
  r=T.sfondoCelle(r,[[1,0]],'#7f1d1d');A.equal(r.cells[1][0].color,'#ffffff','rosso su rosso scuro non si legge: diventa bianco');
  // L'ereditato conta: una tabella col testo bianco su un fondo chiaro di cella prende il quasi nero.
  const chiara={...base,style:{color:'#ffffff',background:'#0f766e'}};
  A.deepEqual(T.sfondoCelle(chiara,[[1,1]],'#fef9c3').cells[1][1],{background:'#fef9c3',color:'#171717'},'testo ereditato bianco su fondo chiaro: quasi nero');
  A.deepEqual(T.sfondoCelle(chiara,[[1,1]],'#115e59').cells[1][1],{background:'#115e59'},'testo ereditato bianco su fondo scuro: si legge, nessun testo proprio');
    // Anche le estensioni portano una coppia leggibile: la cella attiva l'ha già.
  let e=T.sfondoCelle(base,[[1,0]],'#000000');e=T.sfondoCelle(e,[[1,0]],'#fffbeb');
  const riga=T.estendiCella(e,1,0,'riga',['background','color']);A(riga.cells[1].every(x=>x.background==='#fffbeb'&&!x.color),'uguale a tutta la riga: niente bianco su chiaro');
  const tutta=T.coloriATutta(e,1,0);A.equal(tutta.style.color,undefined,'uguale a tutta la tabella: niente bianco su chiaro');
  A.ok(T.contrasto('#ffffff','#000000')>20&&Math.abs(T.contrasto('#777777','#ffffff')-4.48)<0.02,'il contrasto è quello del WCAG');
  console.log('✓ Tabelle: il testo automatico segue lo sfondo — bianco sul fondo scuro, via sul fondo chiaro o senza colore; il testo scelto resta se si legge');
  }
  /* Il menu «Tabella» (seconda tornata, 17 novembre): righe e colonne si spostano coi loro dati,
     e le righe hanno un'altezza (minima, in mm). Una tabella senza altezze resta com'era. */
  {
  const base={version:1,header:true,style:{},rows:[['A','B','C'],['1','2','3'],['4','5','6']]};
  let v=T.coloraCelle(base,[[1,0]],{background:'#fde047'});v=T.allineaColonna(v,2,'right');v=T.impostaLarghezza(v,0,50);v=T.altezzaRiga(v,1,12);
  // Altezze: per riga, null = automatica; tutte automatiche = il campo sparisce.
  A.deepEqual(v.heights,[null,12,null],'l’altezza è della riga');
  A.equal(T.altezzaRiga(T.altezzaRiga(base,1,12),1,null).version,1,'tolta l’ultima altezza la tabella torna versione 1');
  A.equal(T.scrivi(T.altezzaRiga(T.altezzaRiga(base,1,12),1,null)),T.scrivi(base),'e si scrive identica, byte per byte');
  A.deepEqual(T.altezzaRighe(base,10).heights,[10,10,10],'uguale per tutte');
  A.equal(T.altezzaRighe(T.altezzaRighe(base,10),null).heights,undefined,'tutte automatiche');
  /* Il mezzo millimetro è del CAMPO degli appunti (la misura che l'editor riceve), non più del formato:
     il formato conserva al centesimo, perché in una slide la stessa altezza si scrive in pixel. */
  A.equal(T.MISURA_MM.conserva(9.26),9.5,'negli appunti: mezzo millimetro di precisione');A.equal(T.altezzaRiga(base,0,T.MISURA_MM.conserva(9.26)).heights[0],9.5);
  A.equal(T.altezzaRiga(base,0,9.26).heights[0],9.26,'il formato conserva al centesimo');A.equal(T.altezzaRiga(base,0,9.2649).heights[0],9.26);
  /* ⚠️ L'altezza minima (prova a mano del 18 novembre): una riga di testo — dimensione × interlinea —
     più 1 mm sopra e 1 sotto, perché il filo della griglia non tocchi le lettere. Prima il limite
     era 5 mm fisso, e sotto i 10 mm l'anteprima non cambiava: la cella teneva 8 px sopra e sotto. */
  A.equal(T.altezzaMinima(base),8.5,'17 px con interlinea 1,4: 6,3 mm di testo più 2 mm, al mezzo millimetro');
  A.equal(T.altezzaMinima({...base,style:{size:17,lineHeight:1}}),6.5,'con interlinea 1 è proprio il font più 2 mm');
  A.throws(()=>T.altezzaRiga(base,0,8),/almeno 8,5 mm/,'chi scrive meno lo sa');A.throws(()=>T.altezzaRighe(base,6),/almeno 8,5 mm/);
  // Un font più grande dopo: le righe troppo basse si alzano, e si sa quali.
  const bassa=T.altezzaRiga(base,1,9),{tabella:grande,alzate}=T.alzaAltezze({...bassa,style:{...bassa.style,size:40}});
  A.deepEqual(alzate,[1]);A.equal(grande.heights[1],T.altezzaMinima(grande));A.deepEqual(T.alzaAltezze(bassa).alzate,[],'se il testo ci sta non si tocca');
  // Una riga con l'altezza tiene 1 mm sopra e sotto il testo, non 8 px; le altre restano com'erano.
  A(/<tr style="height:12mm"><td[^>]*padding:1mm 8px;/.test(T.html(v)),'la riga alta 12 mm ha 1 mm sopra e sotto');A(!/padding:1mm/.test(T.html(base)));
  A.equal(T.valida({...base,version:2,heights:[6,null,null]}).heights[0],6,'un file di prima, sotto il minimo, si legge ancora');
  A.throws(()=>T.altezzaRiga(base,0,2),/5 e 150/);A.throws(()=>T.altezzaRiga(base,0,500),/5 e 150/);A.throws(()=>T.altezzaRiga(base,9,10),/fuori/);
  A.throws(()=>T.valida({...base,heights:[10,10,10]}),/versione 2/);
  A.throws(()=>T.valida({...base,version:2,heights:[10,10]}),/una per riga/);
  A(/<tr style="height:12mm">/.test(T.html(v)),'l’anteprima, l’A4 e il PDF la ricevono come altezza della riga');
  A(!/height:/.test(T.html(base).replace(/line-height/g,'')),'senza altezze nessuna riga ne scrive una');
  // Le operazioni di forma portano le altezze con sé.
  A.deepEqual(T.inserisciRiga(v,1).heights,[null,null,12,null]);A.deepEqual(T.eliminaRiga(v,0).heights,[12,null]);
  // Spostare: la riga porta testo, colori e altezza; la colonna testo, colori, larghezza, allineamento.
  const r=T.spostaRiga(v,1,2);
  A.deepEqual(r.rows.map(x=>x[0]),['A','4','1'],'la riga 1 va in fondo');A.deepEqual(r.heights,[null,null,12]);A.equal(r.cells[2][0].background,'#fde047');
  A.equal(r.header,true,'l’intestazione è la prima POSIZIONE: resta in cima');
  const c=T.spostaColonna(v,2,0);
  A.deepEqual(c.rows[0],['C','A','B'],'la colonna 3 va in testa');A.deepEqual(c.aligns,['right',null,null]);A.equal(c.widths[1],50,'la larghezza viaggia con la colonna');A.equal(c.cells[1][1].background,'#fde047');
  A.equal(T.scrivi(T.spostaRiga(T.spostaRiga(v,0,2),2,0)),T.scrivi(v),'andata e ritorno: la stessa tabella');
  A.equal(T.scrivi(T.spostaRiga(v,1,1)),T.scrivi(v),'sul posto non cambia niente');A.throws(()=>T.spostaColonna(v,0,3),/fuori/);
  // Dove si posa una riga trascinata: l'indice della fascia sotto il puntatore.
  const fasce=[[0,20],[20,40],[40,60]];
  A.deepEqual([-5,10,25,59,99].map(x=>T.posa(fasce,x)),[0,0,1,2,2],'sopra la prima → prima, sotto l’ultima → ultima');
  console.log('✓ Tabelle, menu «Tabella»: altezze delle righe (minime, in mm), spostare righe e colonne coi loro dati, dove si posa un trascinamento');
  }
  /* Celle unite (17 novembre, terza prova a mano): «Fondi» e «Separa». Il testo delle celle
     coperte non si perde, va nella cella che resta; una tabella senza unioni resta com'era. */
  {
  const base={version:1,header:true,style:{},rows:[['A','B','C'],['1','2','3'],['4','5','6']]};
  let u=T.unisci(base,1,0,1,2);
  A.deepEqual(u.merge,[[1,0,1,3]],'la riga 2 fusa in una cella');A.equal(u.rows[1][0],'1\n2\n3','il testo delle celle coperte va nella cella che resta');A.deepEqual(u.rows[1].slice(1),['',''],'le coperte restano vuote');
  A(/<td colspan="3"/.test(T.html(u))&&(T.html(u).match(/<td/g)||[]).length===6-2+0,'la resa salta le coperte: '+(T.html(u).match(/<td/g)||[]).length);
  A.equal(T.separa(u,1,1).merge,undefined,'separa, anche da una cella coperta');A.equal(T.separa(u,1,1).version,1,'senza unioni torna versione 1');
  let v=T.unisci(base,0,2,2,2);A.deepEqual(v.merge,[[0,2,3,1]],'una colonna intera');A.equal(v.rows[0][2],'C\n3\n6');
  A.throws(()=>T.unisci(T.unisci(base,0,0,1,1),1,1,2,2),/a metà/,'un’unione non taglia un’altra a metà');
  A.deepEqual(T.unisci(T.unisci(base,1,0,1,1),0,0,2,2).merge,[[0,0,3,3]],'un’unione più grande ingloba quelle dentro');
  A.throws(()=>T.valida({...base,merge:[[0,0,1,1]]}),/versione 2/);
  A.throws(()=>T.valida({...base,version:2,merge:[[0,0,1,2],[0,1,2,1]]}),/sovrappong/);
  A.throws(()=>T.valida({...base,version:2,merge:[[2,2,2,1]]}),/fuori/);
  // Le operazioni di forma: la riga nuova dentro un'unione la allunga; tolta, la accorcia.
  let w=T.unisci(base,0,0,2,0);A.deepEqual(T.inserisciRiga(w,1).merge,[[0,0,4,1]]);A.deepEqual(T.inserisciRiga(w,0).merge,[[1,0,3,1]]);
  A.deepEqual(T.eliminaRiga(w,1).merge,[[0,0,2,1]]);A.equal(T.eliminaRiga(T.unisci(base,0,0,1,0),1).merge,undefined,'una cella sola non è un’unione');
  A.equal(T.eliminaRiga(w,0).rows[0][0],'A\n1\n4','tolta la riga dell’ancora, il testo resta nella cella che la sostituisce');A.deepEqual(T.eliminaRiga(w,0).merge,[[0,0,2,1]]);
  A.deepEqual(T.inserisciColonna(T.unisci(base,1,0,1,2),1).merge,[[1,0,1,4]]);
  A.throws(()=>T.spostaRiga(w,2,0),/Separa/,'spostare dentro un’unione si rifiuta, a parole');
  A.equal(T.scrivi(T.leggi(T.scrivi(u).split('\n')).tabella),T.scrivi(u),'si scrive e si rilegge uguale');
  console.log('✓ Tabelle: celle unite e separate, testo conservato, forma coerente');
  }
}

/* ---- Un campo sconosciuto si RIFIUTA, non si perde (ADMIN, 18 novembre) --------------------------
   ⚠️ Una tabella scritta da una ZAINO più recente (per esempio con le altezze delle righe, `heights`)
   si leggeva senza errore e alla prima riscrittura perdeva il campo che questo codice non conosce:
   perdere in silenzio è l'unica cosa peggiore di perdere. Ora «Tabella non leggibile», col
   sorgente a vista, e il messaggio dice quale campo e che serve una ZAINO più recente. */
{
  const recinto=o=>['```zaino-tabella',JSON.stringify(o),'```'];
  const base={version:2,rows:[['A','B'],['1','2']],header:true,style:{},widths:[40,60]};
  // ⚠️ Sul ramo del menu `heights` e `merge` sono note: l'esempio è un campo che nessuna ZAINO ha ancora.
  A.throws(()=>T.leggi(recinto({...base,rotazione:90})),/«rotazione».*ZAINO più recente/,'un campo di una ZAINO più nuova non si butta via in silenzio');
  A.throws(()=>T.leggi(recinto({...base,commenti:[]})),/«commenti».*ZAINO più recente/);
  A.deepEqual(T.leggi(recinto({...base,heights:[null,12],merge:[[0,0,1,2]]})).tabella.heights,[null,12],'altezze e celle unite, che questo codice conosce, passano');
  A.throws(()=>T.valida({version:1,rows:[['A']],style:{},qualcosa:1}),/«qualcosa»/,'anche nella versione 1');
  A.throws(()=>T.valida({...base,cells:[[null,{background:'#ffffff',rowspan:2}],[null,null]]}),/«rowspan».*ZAINO più recente/,'e dentro una cella');
  // Ciò che il codice scrive lo rilegge: nessun campo suo viene rifiutato.
  A.deepEqual(T.leggi(T.scrivi(base).split('\n')).tabella,T.valida(base));
  // Tutte le tabelle del corpus di parità passano ancora.
  const fs=require('node:fs'),path=require('node:path'),dir=path.join(__dirname,'fixtures/appunti-parita');let viste=0;
  for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.md'))){const righe=fs.readFileSync(path.join(dir,f),'utf8').split('\n');righe.forEach((l,i)=>{if(l==='```zaino-tabella'){A.ok(T.leggi(righe,i),f+':'+(i+1));viste++;}});}
  A.ok(viste>0,'il corpus ha tabelle zaino-tabella');
  console.log('✓ Tabelle: un campo sconosciuto (in cima o in una cella) si rifiuta col suo nome, non si perde riscrivendo; il corpus di parità passa ('+viste+' tabelle)');
}

// ---- Il font di singole celle (richiesta dell'utente, 17 novembre 2026) -------------------------
{
 const G='Georgia,"Times New Roman",serif',base={version:1,rows:[['a','b'],['c','d']],header:true,style:{font:'Arial,Helvetica,sans-serif'}};
 const t=T.coloraCelle(base,[[1,1]],{font:G});
 A.equal(t.version,2,'un font di cella porta la tabella in versione 2');A.deepEqual(t.cells,[[null,null],[null,{font:G}]]);
 // Scritta nell'appunto e riletta, torna uguale; e l'anteprima disegna il font su quella cella sola.
 const letta=T.leggi(T.scrivi(t).split('\n')).tabella;A.deepEqual(letta,t);
 const h=T.html(t);A.equal((h.match(/font-family/g)||[]).length,2,'il font della tabella e quello della cella');A.match(h,/<td style="[^"]*font-family:Georgia,&quot;Times New Roman&quot;,serif;">d<\/td>/);
 A.deepEqual(T.fontVisto(t,1,1),{font:G,suo:true});A.deepEqual(T.fontVisto(t,0,1),{font:'Arial,Helvetica,sans-serif',suo:false});
 // A tutta la colonna; tolto, la tabella torna versione 1 e scritta come prima.
 A.deepEqual(T.estendiCella(t,1,1,'colonna',['font']).cells,[[null,{font:G}],[null,{font:G}]]);
 const tolto=T.coloraCelle(t,[[1,1]],{font:null});A.equal(tolto.version,1);A.equal(T.scrivi(tolto),T.scrivi(T.valida(base)));
 // Segue la sua cella quando righe e colonne si spostano; non si accetta ciò che non è un nome di font.
 A.deepEqual(T.spostaRiga(t,1,0).cells,[[null,{font:G}],[null,null]]);A.deepEqual(T.inserisciColonna(t,0).cells[1],[null,null,{font:G}]);
 A.throws(()=>T.coloraCelle(base,[[0,0]],{font:'x;background:url(a)'}),/Font di una cella non valido/);A.throws(()=>T.valida({...base,version:2,cells:[[{font:7},null],[null,null]]}),/Font di una cella non valido/);
 console.log('✓ Tabelle: font di singole celle — versione 2, scrittura e rilettura, anteprima, riga e colonna, tolto torna com’era');
}
