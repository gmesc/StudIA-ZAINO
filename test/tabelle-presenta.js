'use strict';
/* L'editor delle tabelle è UNO, per APPUNTI e per PRESENTA (tabelle-ui.js): qui si prova il ponte
   puro con cui PRESENTA gli passa il suo blocco e se lo riprende (AppuntiTabelle.daBlocco, aBlocco,
   nonConservato) e l'elenco di ciò che una slide sa conservare (SUPPORTO_PRESENTA).
   Tre promesse: una presentazione che esiste passa dall'editor e torna IDENTICA; ogni comando che
   l'editor mostra in PRESENTA cambia davvero l'HTML della slide; ciò che PRESENTA non conserva non
   ha dove essere scritto (lo schema lo rifiuta) e, se arrivasse, si dichiara invece di perdersi. */
const A=require('node:assert/strict'),T=require('../App/assets/appunti/tabelle'),M=require('../App/assets/presentazioni/modello'),C=require('../App/assets/presentazioni/reveal-adapter'),V=require('../lib/validate').validatePresentazione;
const copia=x=>JSON.parse(JSON.stringify(x)),ID='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
function documento(blocco){const d=M.crea('11111111-2222-3333-4444-555555555555');d.stacks[0].slides[0].blocks.push({id:ID,type:'table',slot:'body',...blocco});A.deepEqual(V(d),{ok:true,errors:[]});return d;}
const html=d=>{const h=C.compila(d).html,i=h.indexOf('data-block-id="'+ID+'"');return h.slice(i,h.indexOf('</table>',i));};

// ---- Il caso peggiore di oggi passa dall'editor e torna identico --------------------------------
{
 /* Celle con Markdown e a capo, e uno stile con TUTTO ciò che un blocco può avere: anche ciò che
    l'editor non tocca (riquadro, aspetto, posizione) e i «false» scritti, che per la slide non sono
    lo stesso di «non scritto» (italic:false mette font-style:normal). */
 const blocco={table:[['**Organismo**','_Regno_','`cod`'],['Quercia\nfarnia','Piante','[link](https://example.org)'],['','','']],
  style:{box:{x:7,y:20,width:86,height:50},verticalAlign:'center',fontFamily:'atkinson-next',fontSize:36,fontWeight:300,bold:false,italic:false,underline:true,lineHeight:1.15,align:'right',color:'#0f766e'}};
 const d=documento(blocco),b=d.stacks[0].slides[0].blocks.at(-1),prima=copia(b);
 const t=T.daBlocco(b,M.CARATTERI);
 A.deepEqual(t.rows,blocco.table);A.notEqual(t.rows[0],b.table[0],'l’editor lavora su una copia');A.equal(t.header,true);
 A.deepEqual(t.style,{font:M.CARATTERI['atkinson-next'].css,size:36,weight:300,underline:true,lineHeight:1.15,align:'right',color:'#0f766e'});
 A.deepEqual(T.nonConservato(t),[]);
 const patch=T.aBlocco(t,b,M.CARATTERI);
 A.deepEqual({...b,...patch},prima,'aperta e applicata senza toccare niente: il blocco è identico');
 A.deepEqual(b,prima,'e il blocco di partenza non è stato toccato');
 // Passa anche dal modello di PRESENTA come un passo solo, e la slide resta la stessa.
 const dopo=M.applica(d,{tipo:'blocco',slideId:d.stacks[0].slides[0].id,blockId:ID,block:{...b,...patch}});A.equal(html(dopo),html(d));
 // Un blocco senza stile resta senza stile: non nasce una chiave vuota.
 const nudo=documento({table:[['a','b'],['c','d']]}).stacks[0].slides[0].blocks.at(-1);
 A.deepEqual(T.aBlocco(T.daBlocco(nudo,M.CARATTERI),nudo,M.CARATTERI),{table:[['a','b'],['c','d']]});
}

// ---- Ogni comando mostrato in PRESENTA cambia davvero la slide ----------------------------------
{
 const d=documento({table:[['a','b'],['c','d']],style:{box:{x:7,y:20,width:86,height:50}}}),b=d.stacks[0].slides[0].blocks.at(-1),base=html(d);
 const con=cambia=>{const t=T.daBlocco(b,M.CARATTERI);cambia(t);const patch=T.aBlocco(t,b,M.CARATTERI),d2=M.applica(d,{tipo:'blocco',slideId:d.stacks[0].slides[0].id,blockId:ID,block:{...b,...patch}});A.deepEqual(V(d2),{ok:true,errors:[]});A.deepEqual(patch.style.box,b.style.box,'il riquadro non passa dall’editor e resta');return {patch,html:html(d2)};};
 const prove=[['font',t=>t.style.font=M.CARATTERI.georgia.css,/font-family:Georgia/,{fontFamily:'georgia'}],['dimensione',t=>t.style.size=48,/font-size:48px/,{fontSize:48}],
  ['peso',t=>{t.style.weight=800;t.style.bold=true;},/--peso-testo:800/,{fontWeight:800,bold:true}],['grassetto',t=>t.style.bold=true,/--peso-testo:700/,{bold:true}],
  ['corsivo',t=>t.style.italic=true,/font-style:italic/,{italic:true}],['sottolineato',t=>t.style.underline=true,/--sottolineato-testo:underline/,{underline:true}],
  ['interlinea',t=>t.style.lineHeight=1.6,/--interlinea:1\.6/,{lineHeight:1.6}],['allineamento',t=>t.style.align='center',/text-align:center/,{align:'center'}],['colore del testo',t=>t.style.color='#b91c1c',/color:#b91c1c/,{color:'#b91c1c'}]];
 for(const [nome,cambia,atteso,stile] of prove){const r=con(cambia);A.notEqual(r.html,base,nome+': la slide cambia');A.match(r.html,atteso,nome);A.deepEqual(r.patch.style,{...b.style,...stile},nome+': nello stile del blocco');}
 // Le celle e la forma: righe e colonne aggiunte, tolte, spostate con le stesse funzioni degli appunti.
 const forma=con(t=>{Object.assign(t,T.inserisciRiga(t,1));t.rows[1][0]='nuova';Object.assign(t,T.spostaColonna(t,0,1));});
 A.deepEqual(forma.patch.table,[['b','a'],['','nuova'],['d','c']]);A.match(forma.html,/<th>b<\/th><th>a<\/th>/,'la prima riga resta l’intestazione');
 // Togliere una voce che c'era: spenta, non dimenticata (un «false» scritto ferma l'eredità dal tema).
 const acceso=documento({table:[['a']],style:{italic:true,fontSize:40}}).stacks[0].slides[0].blocks.at(-1),t=T.daBlocco(acceso,M.CARATTERI);t.style.italic=false;delete t.style.size;
 A.deepEqual(T.aBlocco(t,acceso,M.CARATTERI).style,{italic:false});
 // Grassetto acceso e rispento su un blocco che non lo diceva: resta non detto.
 const t2=T.daBlocco(b,M.CARATTERI);t2.style.bold=true;t2.style.bold=false;A.deepEqual(T.aBlocco(t2,b,M.CARATTERI).style,b.style);
 A.throws(()=>{const x=T.daBlocco(b,M.CARATTERI);x.style.font='Comic Sans MS';T.aBlocco(x,b,M.CARATTERI);},/Carattere non disponibile/);
}

// ---- Ciò che PRESENTA non conserva: l'elenco è misurato, e niente si perde in silenzio ----------
{
 const S=T.SUPPORTO_PRESENTA;
 A.deepEqual(Object.keys(S).filter(k=>S[k]===false).sort(),['allineamentoCelle','bordi','codice','coloreCelle','intestazione','misure','stile','unioni','verticale']);
 A.equal(S.coloreTesto,true);A.deepEqual(T.LIMITI_PRESENTA,{righe:20,colonne:10,cella:2000,dove:'in PRESENTA'});
 // I limiti sono quelli che il modello di PRESENTA applica, non un numero ricordato.
 const righe=n=>documento({table:Array.from({length:n},()=>['x'])}),colonne=n=>documento({table:[Array.from({length:n},()=>'x')]});
 righe(20);colonne(10);A.throws(()=>righe(21));A.throws(()=>colonne(11));
 A.equal(M.valida(documento({table:[['x'.repeat(2000)]]})).ok,true);const lunga=documento({table:[['x']]});lunga.stacks[0].slides[0].blocks.at(-1).table[0][0]='x'.repeat(2001);A.equal(M.valida(lunga).ok,false);
 // Un blocco non ha dove scrivere larghezze, celle colorate, unioni: lo schema rifiuta le chiavi in più.
 for(const k of ['widths','heights','cells','merge','aligns','header']){const d=documento({table:[['a','b']]});d.stacks[0].slides[0].blocks.at(-1)[k]=k==='header'?false:[];A.equal(V(d).ok,false,k+' non è un campo del blocco');}
 // E il disegno della slide ha una sola forma di bordo e nessuno sfondo di cella: niente da regolare.
 const css=require('node:fs').readFileSync(require('node:path').join(__dirname,'../App/assets/presentazioni/deck.css'),'utf8');
 A.match(css,/\.presenta-slide td,\.presenta-slide th\{border-bottom:1px solid var\(--muted\);padding:8px\}/);
 // Se una tabella degli appunti arrivasse con ciò che PRESENTA non tiene, si dice che cosa.
 const b=documento({table:[['a','b'],['c','d']]}).stacks[0].slides[0].blocks.at(-1),base=()=>T.daBlocco(b,M.CARATTERI);
 const casi=[[t=>t.widths=[30,70],/larghezze delle colonne/],[t=>t.heights=[10,null],/altezze delle righe/],[t=>t.merge=[[0,0,1,2]],/celle unite/],[t=>t.cells=[[{background:'#ff0000'},null],[null,null]],/singole celle/],
  [t=>t.aligns=['right',null],/allineamenti delle colonne/],[t=>t.header=false,/senza intestazione/],[t=>t.style.background='#000000',/sfondi/],[t=>t.style.borderMode='grid',/bordi/],[t=>t.style.code=true,/spaziatura fissa/],[t=>t.style.verticalAlign='middle',/posizione nella cella/]];
 for(const [cambia,atteso] of casi){const t=base();cambia(t);A.match(T.nonConservato(t).join(', '),atteso);A.throws(()=>T.aBlocco(t,b,M.CARATTERI),/PRESENTA non conserva/);}
 A.deepEqual(T.nonConservato({...base(),aligns:[null,null],cells:[[null,null],[null,null]]}),[],'elenchi vuoti di eccezioni non sono una perdita');
 A.throws(()=>T.daBlocco({type:'text'},M.CARATTERI),/non è una tabella/);
}
console.log('✓ Tabelle in PRESENTA: il blocco passa dall’editor e torna identico, nove comandi che cambiano la slide, dieci cose non conservate e dichiarate');
