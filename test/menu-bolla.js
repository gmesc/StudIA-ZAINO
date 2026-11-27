'use strict';
/* Il menu a bolla, la parte che si sbaglia: quali voci esistono, quale è scelta, dove va il fuoco
   con frecce / Inizio / Fine / lettera digitata, dove si posa la bolla, e che cosa succede a un
   valore scelto che non è più disponibile. Al cablaggio (un ascoltatore sul documento) resta la
   prova sull'app viva: test/cdp/prova-menu-bolla.js. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),M=require('../App/assets/interfaccia/menu-bolla'),T=require('../App/assets/presentazioni/testo'),P=require('../App/assets/presentazioni/modello');
const testi=r=>r.voci.map(v=>v.testo);

// ---- Quali voci esistono, e quale è scelta ------------------------------------------------------
{
 const r=M.elenco([{valore:'rows',testo:'Righe'},{valore:'grid',testo:'Griglia',scelta:true},{valore:'none',testo:'Nessuno'}]);
 A.deepEqual(testi(r),['Righe','Griglia','Nessuno']);A.equal(r.scelta,1);A.deepEqual(r.voci.map(v=>v.indice),[0,1,2]);
 // Ciò che non è disponibile non si mostra, e gli indici restano quelli del select.
 const n=M.elenco([{valore:'a',testo:'A',nascosta:true},{valore:'b',testo:'B'},{valore:'c',testo:'C',scelta:true}]);
 A.deepEqual(testi(n),['B','C']);A.equal(n.scelta,1);A.equal(n.voci[1].indice,2,'la scelta si scrive con la posizione nel select, non con quella nella bolla');
 // Una voce spenta si vede e non si sceglie; il gruppo e lo stile dell'opzione arrivano alla voce.
 const s=M.elenco([{valore:'a',testo:'A',spenta:true,gruppo:'Uno',stile:'font-weight:700'},{valore:'b',testo:'B',scelta:true,gruppo:'Uno'}]);
 A.equal(s.voci[0].spenta,true);A.equal(s.voci[0].gruppo,'Uno');A.equal(s.voci[0].stile,'font-weight:700');A.equal(s.voci[1].spenta,false);
 // Nessuna scelta (select vuoto di valore): -1, non la prima per finta.
 A.equal(M.elenco([{valore:'a',testo:'A'}]).scelta,-1);A.deepEqual(M.elenco([]),{voci:[],scelta:-1});
 // Due voci con lo stesso valore restano due, e la scelta è quella segnata.
 const d=M.elenco([{valore:'x',testo:'Prima'},{valore:'x',testo:'Seconda',scelta:true}]);A.equal(d.scelta,1);
}

// ---- Il valore scelto non è più disponibile: si dice, non sparisce ------------------------------
{
 /* ⚠️ La voce IN USO nascosta dall'app resta in elenco, spenta e marcata: toglierla direbbe che non
    c'è niente di scelto, ed è il modo in cui una scelta si perde in silenzio. */
 const r=M.elenco([{valore:'a',testo:'A'},{valore:'b',testo:'B',nascosta:true,scelta:true}]);
 A.deepEqual(testi(r),['A','B · non disponibile']);A.equal(r.scelta,1);A.equal(r.voci[1].spenta,true);
 // I pesi di un font: quello in uso che il font non disegna sta al suo posto nella scala, spento.
 const nomi={400:'Regular',700:'Bold',800:'ExtraBold'},n=v=>nomi[v];
 A.deepEqual(M.opzioni([400,700],800,n),[{valore:400,testo:'Regular'},{valore:700,testo:'Bold'},{valore:800,testo:'ExtraBold · non disponibile',spenta:true,persa:true}]);
 A.deepEqual(M.opzioni([400],700,n).map(o=>o.testo),['Regular','Bold · non disponibile']);
 A.deepEqual(M.opzioni([400,800],700,n).map(o=>o.valore),[400,700,800],'fra numeri la voce persa sta in ordine');
 // Se è disponibile, o se non c'è niente di scelto, l'elenco è quello dei disponibili e basta.
 A.deepEqual(M.opzioni([400,700],700,n),[{valore:400,testo:'Regular'},{valore:700,testo:'Bold'}]);
 for(const nessuno of [null,undefined,''])A.equal(M.opzioni([400,700],nessuno,n).length,2);
 A.equal(M.opzioni([400,700],'700',n).length,2,'il valore si confronta come testo: «700» e 700 sono lo stesso');
 // Fra parole la voce persa va in testa. E non si marca due volte quando torna dal select.
 A.deepEqual(M.opzioni(['a','b'],'z').map(o=>o.testo),['z · non disponibile','a','b']);
 A.deepEqual(testi(M.elenco([{valore:'z',testo:'z · non disponibile',nascosta:true,scelta:true}])),['z · non disponibile']);
}

// ---- Il fuoco: frecce col giro, Inizio e Fine, le spente si saltano -----------------------------
{
 const v=[{testo:'A'},{testo:'B',spenta:true},{testo:'C'},{testo:'D'}];
 A.equal(M.passo(v,0,'ArrowDown'),2,'la voce spenta si salta');A.equal(M.passo(v,2,'ArrowUp'),0);
 A.equal(M.passo(v,3,'ArrowDown'),0,'dall’ultima si torna alla prima');A.equal(M.passo(v,0,'ArrowUp'),3,'dalla prima all’ultima');
 A.equal(M.passo(v,2,'Home'),0);A.equal(M.passo(v,0,'End'),3);A.equal(M.passo(v,2,'PageUp'),0);A.equal(M.passo(v,0,'PageDown'),3);
 A.equal(M.passo(v,-1,'ArrowDown'),0,'da nessuna voce: la prima');A.equal(M.passo(v,-1,'ArrowUp'),3,'da nessuna voce: l’ultima');
 A.equal(M.passo(v,1,'ArrowDown'),2,'dal fuoco su una voce spenta: la prima viva dopo');A.equal(M.passo(v,1,'ArrowUp'),0);
 A.equal(M.passo(v,0,'a'),null,'un tasto che non muove');A.equal(M.passo(v,0,'Enter'),null);
 A.equal(M.passo([{testo:'A',spenta:true}],0,'ArrowDown'),null,'tutte spente: il fuoco non si muove');
 A.equal(M.passo([{testo:'A'}],0,'ArrowDown'),0);
}

// ---- La lettera digitata ------------------------------------------------------------------------
{
 const v=['Compatta','Stretta','Normale','Ampia','Doppia','Scura','Èlite'].map(testo=>({testo}));
 let r=M.digita(v,0,null,'s',1000);A.equal(r.i,1,'la prima che comincia per S');
 r=M.digita(v,r.i,r.stato,'s',1200);A.equal(r.i,5,'la stessa lettera ripetuta: la successiva');
 r=M.digita(v,r.i,r.stato,'s',1400);A.equal(r.i,1,'e poi di nuovo la prima');
 // Lettere diverse battute di seguito fanno una parola; dopo la pausa si ricomincia.
 r=M.digita(v,0,null,'s',1000);r=M.digita(v,r.i,r.stato,'c',1100);A.equal(r.i,5,'«sc» → Scura');
 r=M.digita(v,r.i,r.stato,'u',1200);A.equal(r.i,5,'la parola che cresce resta sulla voce se combacia ancora');
 r=M.digita(v,r.i,r.stato,'a',1200+M.PAUSA+1);A.equal(r.i,3,'dopo la pausa una lettera nuova: Ampia');
 // Maiuscole e accenti non contano; ciò che non combacia non muove il fuoco.
 A.equal(M.digita(v,0,null,'E',0).i,6);A.equal(M.digita(v,0,null,'è',0).i,6);A.equal(M.digita(v,0,null,'N',0).i,2);
 A.equal(M.digita(v,4,null,'z',0).i,4,'nessuna voce comincia così: il fuoco resta');
 A.equal(M.digita(v,-1,null,'c',0).i,0,'da nessuna voce si parte dalla prima');
 // Una voce spenta non si raggiunge nemmeno scrivendola.
 A.equal(M.digita([{testo:'Bold · non disponibile',spenta:true},{testo:'Black'}],-1,null,'b',0).i,1);
 A.deepEqual(M.digita(v,2,null,' ',0),{i:2,stato:null},'lo spazio non è una lettera');
}

// ---- Dove si posa la bolla ----------------------------------------------------------------------
{
 const F={width:1000,height:700},ancora={left:100,top:100,right:260,bottom:134,width:160,height:34};
 A.deepEqual(M.posto(ancora,{width:220,height:200},F),{left:100,top:138,maxHeight:554,sopra:false},'sotto il campo, a 4 px, allineata a sinistra');
 // In fondo alla finestra non ci sta: sopra, col bordo basso a 4 px dal campo.
 const giu={left:100,top:600,right:260,bottom:634,width:160,height:34};
 A.deepEqual(M.posto(giu,{width:220,height:200},F),{left:100,top:396,maxHeight:588,sopra:true});
 // Un elenco più alto di tutti e due gli spazi: dalla parte più larga, e scorre.
 const p=M.posto({left:100,top:300,right:260,bottom:334,width:160,height:34},{width:220,height:2000},F);
 A.equal(p.sopra,false);A.equal(p.maxHeight,354);A.equal(p.top,338);
 const s=M.posto({left:100,top:500,right:260,bottom:534,width:160,height:34},{width:220,height:2000},F);
 A.equal(s.sopra,true);A.equal(s.maxHeight,488);A.equal(s.top,8,'in alto si ferma al margine della finestra');
 // Vicino al bordo destro rientra; una bolla più larga della finestra parte dal margine.
 A.equal(M.posto({left:900,top:100,right:990,bottom:134,width:90,height:34},{width:220,height:100},F).left,772);
 A.equal(M.posto(ancora,{width:5000,height:100},F).left,8);
 A.equal(M.posto({left:-50,top:100,right:60,bottom:134,width:110,height:34},{width:220,height:100},F).left,8);
}

// ---- I pesi che un font disegna DAVVERO (i contenuti dinamici, esempio dell'utente) -------------
{
 /* Il catalogo dei pesi si confronta coi disegni dichiarati in caratteri.css: un peso che il file
    del font non contiene il sistema lo «ingrossa», e offrirlo nel menu è dire una cosa non vera.
    I font di sistema (Verdana, Georgia, Courier) hanno regolare e nero di loro. */
 const css=fs.readFileSync(path.join(__dirname,'../App/assets/presentazioni/caratteri.css'),'utf8'),dichiarati={};
 for(const m of css.matchAll(/@font-face\{([^}]*)\}/g)){
  const fam=/font-family:"([^"]+)"/.exec(m[1])[1],peso=/font-weight:(\d+)(?: (\d+))?/.exec(m[1]),stile=/font-style:(\w+)/.exec(m[1])[1];if(stile!=='normal')continue;
  const da=+peso[1],a=+(peso[2]||peso[1]);(dichiarati[fam]??=new Set());for(let w=da;w<=a;w+=100)dichiarati[fam].add(w);
 }
 A(Object.keys(dichiarati).length>=5,'la prova ha davvero letto i font: '+Object.keys(dichiarati));
 for(const [id,f] of Object.entries(P.CARATTERI)){
  const fam=/^"([^"]+)"/.exec(f.css)?.[1],attesi=dichiarati[fam]?[...dichiarati[fam]].sort((a,b)=>a-b):[400,700];
  A.deepEqual(T.pesi(id),attesi,'pesi di «'+f.nome+'»: quelli dei suoi disegni');
 }
 A.equal(Object.keys(P.CARATTERI)[0],P.FONT_PREDEFINITO);
 for(const id of ['zaino','arial']){
  A(!Object.keys(P.CARATTERI).includes(id),'il font ritirato non compare nelle scelte');
  A.equal(P.fontVisibile(id),P.FONT_PREDEFINITO);
  A.equal(P.CARATTERI[id].css,P.CARATTERI[P.FONT_PREDEFINITO].css);
 }
 A.deepEqual(T.pesi('patrick-hand'),[400],'Patrick Hand ha un disegno solo');
 A.deepEqual(T.pesi('font-che-non-esiste'),[400,700]);
}
console.log('✓ Menu a bolla: voci, scelta, valore non più disponibile, fuoco, lettera digitata, posizione, pesi dei font');
