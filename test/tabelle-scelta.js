'use strict';
// La scelta nel dialogo delle tabelle (App/assets/appunti/tabelle-scelta.js),
// più il font della scelta nel modello (AppuntiTabelle.fontCelle). Richiesta dell'utente del 17 novembre 2026.
const A=require('node:assert/strict'),S=require('../App/assets/appunti/tabelle-scelta.js'),T=require('../App/assets/appunti/tabelle.js');

// ---- I pallini: il primo clic sceglie, il secondo spegne -------------------------------------------
A.deepEqual(S.pallino(null,'riga',1),{asse:'riga',i:1});
A.equal(S.pallino({asse:'riga',i:1},'riga',1),null,'secondo clic sulla stessa riga: la scelta si spegne');
A.deepEqual(S.pallino({asse:'riga',i:1},'riga',2),{asse:'riga',i:2},'un altro pallino passa a lui');
A.deepEqual(S.pallino({asse:'riga',i:1},'colonna',1),{asse:'colonna',i:1},'riga 2 e colonna 2 non sono lo stesso pallino');
A.deepEqual(S.pallino(null,'tabella'),{asse:'tabella'},'il pallino dell’angolo sceglie tutta la tabella');
A.equal(S.pallino({asse:'tabella'},'tabella'),null,'e al secondo clic la spegne');
A.deepEqual(S.pallino({asse:'cella',i:0,j:0},'tabella'),{asse:'tabella'});
A.throws(()=>S.pallino(null,'diagonale',0),/Pallino sconosciuto/);
A.equal(S.acceso({asse:'riga',i:1},'riga',1),true);A.equal(S.acceso({asse:'riga',i:1},'colonna',1),false);
A.equal(S.acceso({asse:'tabella'},'tabella'),true);A.equal(S.acceso(null,'tabella'),false,'senza scelta il pallino dell’angolo è spento');

// ---- Clic, doppio clic, Esc ---------------------------------------------------------------------
A.deepEqual(S.tocca(null,1,0),{scelta:{asse:'cella',i:1,j:0},modifica:null},'un clic sceglie la cella, non la apre');
A.deepEqual(S.apri(1,0),{scelta:{asse:'cella',i:1,j:0},modifica:{i:1,j:0}},'il doppio clic la apre per scrivere');
A.deepEqual(S.tocca(S.apri(1,0),2,1),{scelta:{asse:'cella',i:2,j:1},modifica:null},'toccare un’altra cella chiude quella aperta');
A.deepEqual(S.tocca(S.apri(1,0),1,0),S.apri(1,0),'toccare la cella aperta la lascia aperta');
A.equal(S.scrive(S.apri(1,0),1,0),true);A.equal(S.scrive(S.apri(1,0),0,0),false);A.equal(S.scrive({scelta:null,modifica:null},1,0),false);
A.deepEqual(S.esc(S.apri(1,0)),{scelta:{asse:'cella',i:1,j:0},modifica:null,consumato:true},'Esc mentre si scrive: si smette di scrivere, la cella resta scelta');
A.deepEqual(S.esc({scelta:{asse:'riga',i:2},modifica:null}),{scelta:null,modifica:null,consumato:true},'Esc con una scelta: la scelta si spegne (18 novembre)');
A.deepEqual(S.esc({scelta:null,modifica:null}),{scelta:null,modifica:null,consumato:true},'Esc senza niente: il dialogo NON si chiude');

// ---- Le celle su cui agiscono i comandi ------------------------------------------------------------
const rows=[['a','b','c'],['d','e','f']];
A.deepEqual(S.posizioni(rows,{asse:'cella',i:1,j:2}),[[1,2]]);
A.deepEqual(S.posizioni(rows,{asse:'riga',i:1}),[[1,0],[1,1],[1,2]]);
A.deepEqual(S.posizioni(rows,{asse:'colonna',i:2}),[[0,2],[1,2]]);
A.deepEqual(S.posizioni(rows,{asse:'tabella'}),[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]]);
A.deepEqual(S.posizioni(rows,null),S.posizioni(rows,{asse:'tabella'}),'senza scelta: tutta la tabella');
A.equal(S.tutta(null),true);A.equal(S.tutta({asse:'tabella'}),true);A.equal(S.tutta({asse:'riga',i:0}),false);

// ---- Più celle: il tasto della selezione multipla e Maiuscolo ---------------------------------------------
A.equal(S.multiplo({metaKey:true,ctrlKey:false},true),true,'su macOS: ⌘');A.equal(S.multiplo({metaKey:false,ctrlKey:true},true),false,'su macOS Ctrl non conta (è il clic destro)');
A.equal(S.multiplo({metaKey:false,ctrlKey:true},false),true,'su Windows e Linux: Ctrl');A.equal(S.multiplo({metaKey:true,ctrlKey:false},false),false);
let m=S.aggiungi(rows,S.cella(0,0),1,2);A.deepEqual(m,{asse:'celle',celle:[[0,0],[1,2]]},'una seconda cella: la scelta diventa di più celle');
A.deepEqual(S.posizioni(rows,m),[[0,0],[1,2]]);A.equal(S.contiene(m,1,2),true);A.equal(S.contiene(m,0,1),false);
m=S.aggiungi(rows,m,0,1);A.deepEqual(S.scelte(m),[[0,0],[1,2],[0,1]]);
m=S.aggiungi(rows,m,1,2);A.deepEqual(S.scelte(m),[[0,0],[0,1]],'di nuovo la stessa cella: esce dalla scelta');
m=S.aggiungi(rows,S.aggiungi(rows,m,0,1),0,0);A.equal(m,null,'tolta l’ultima: niente scelto');
A.deepEqual(S.aggiungi(rows,null,1,1),S.cella(1,1),'dal niente: una cella');
A.deepEqual(S.aggiungi(rows,S.aggiungi(rows,S.cella(1,1),0,0),1,1),S.cella(0,0),'tolta una delle due: resta una cella sola');
A.deepEqual(S.scelte(S.aggiungi(rows,{asse:'riga',i:1},0,0)),[[1,0],[1,1],[1,2],[0,0]],'da una riga: le sue celle, più quella nuova');
A.deepEqual(S.scelte(S.aggiungi(rows,{asse:'riga',i:1},1,1)),[[1,0],[1,2]],'una cella della riga scelta: esce');
A.deepEqual(S.intervallo([0,0],[1,1]),{asse:'celle',celle:[[0,0],[0,1],[1,0],[1,1]]},'Maiuscolo: il rettangolo');
A.deepEqual(S.intervallo([1,2],[0,1]),{asse:'celle',celle:[[0,1],[0,2],[1,1],[1,2]]},'anche all’indietro');
A.deepEqual(S.intervallo([1,1],[1,1]),S.cella(1,1),'il rettangolo di una cella è una cella');
A.equal(S.acceso(m,'riga',0),false);A.equal(S.tutta({asse:'celle',celle:[[0,0],[1,1]]}),false);
A.deepEqual(S.esc({scelta:{asse:'celle',celle:[[0,0],[1,1]]},modifica:null}),{scelta:null,modifica:null,consumato:true},'Esc spegne anche più celle');
A.deepEqual(S.esc({scelta:{asse:'tabella'},modifica:null}),{scelta:null,modifica:null,consumato:true},'e tutta la tabella');

// ---- I lati del contorno: un contorno solo attorno alle celle scelte (18 novembre 2026) ------------------------
const elle={asse:'celle',celle:[[0,0],[0,1],[1,0]]};// tre celle di una 2×2: una L
A.deepEqual(S.lati(elle,0,0),{alto:true,destra:false,basso:false,sinistra:true},'in alto a sinistra: bordo sopra e a sinistra, dentro verso le altre due');
A.deepEqual(S.lati(elle,0,1),{alto:true,destra:true,basso:true,sinistra:false},'in alto a destra: sotto c’è la cella non scelta, quindi bordo');
A.deepEqual(S.lati(elle,1,0),{alto:false,destra:true,basso:true,sinistra:true},'in basso a sinistra: bordo a destra, verso la non scelta');
A.deepEqual(S.lati(S.cella(1,1),1,1),{alto:true,destra:true,basso:true,sinistra:true},'una cella sola: quattro lati');
A.deepEqual(S.lati(S.intervallo([0,0],[1,2]),0,1),{alto:true,destra:false,basso:false,sinistra:false},'dentro un rettangolo: solo il lato sul bordo');

// ---- Le righe e le colonne che una scelta copre (le misure della scheda Tabella) ---------------------------
A.deepEqual([S.righeDi(rows,S.cella(1,2)),S.colonneDi(rows,S.cella(1,2))],[[1],[2]],'una cella: la sua riga e la sua colonna');
A.deepEqual([S.righeDi(rows,{asse:'colonna',i:1}),S.colonneDi(rows,{asse:'colonna',i:1})],[[0,1],[1]],'una colonna copre TUTTE le righe: l’altezza va a tutta la tabella');
A.deepEqual([S.righeDi(rows,{asse:'riga',i:0}),S.colonneDi(rows,{asse:'riga',i:0})],[[0],[0,1,2]],'una riga copre tutte le colonne: la larghezza non si sceglie');
A.deepEqual([S.righeDi(rows,null),S.colonneDi(rows,{asse:'tabella'})],[[0,1],[0,1,2]]);
A.deepEqual([S.righeDi(rows,{asse:'celle',celle:[[1,2],[0,2],[1,0]]}),S.colonneDi(rows,{asse:'celle',celle:[[1,2],[0,2]]})],[[0,1],[2]],'più celle: le loro righe e colonne, in ordine e senza doppioni');

// ---- Il font della scelta (AppuntiTabelle.fontCelle) ------------------------------------------------
const base={version:1,rows:[['A','B'],['1','2']],header:true,style:{font:'Georgia, serif'}};
const unaCella=T.fontCelle(base,[[1,0]],'Arial, sans-serif');
A.equal(unaCella.cells[1][0].font,'Arial, sans-serif','una cella prende il suo font');A.equal(unaCella.style.font,'Georgia, serif','la tabella tiene il suo');
const riga=T.fontCelle(base,S.posizioni(base.rows,{asse:'riga',i:0}),'Arial, sans-serif');
A.deepEqual(riga.cells[0].map(x=>x.font),['Arial, sans-serif','Arial, sans-serif']);A.equal(riga.cells[1][0],null);
const tutta=T.fontCelle(unaCella,null,'Verdana, sans-serif');
A.equal(tutta.style.font,'Verdana, sans-serif','tutta la tabella: il font va nello stile');
A.equal(tutta.cells,undefined,'e le celle perdono il loro, che lo coprirebbe');A.equal(tutta.version,1,'una tabella tutta di un font resta versione 1');
A.equal(T.fontCelle(base,null,null).style.font,undefined,'senza font: quello di chi la ospita (l’appunto, la slide)');
A.equal(T.fontVisto(unaCella,1,0).font,'Arial, sans-serif');A.equal(T.fontVisto(tutta,1,0).font,'Verdana, sans-serif');

// ---- I colori della scelta (AppuntiTabelle.coloraZona) ---------------------------------------------------
const t3={version:1,rows:[['A','B'],['1','2'],['3','4']],header:true,style:{headerBackground:'#0f766e',headerColor:'#ffffff'}};
const tutti=T.coloraZona(t3,'tutta',null,'background','#fde047');
A.equal(tutti.version,1,'tutta la tabella di un colore resta versione 1');A.equal(tutti.cells,undefined,'nessuna copia nelle celle');
A.deepEqual([tutti.style.background,tutti.style.headerBackground,tutti.style.headerColor],['#fde047',undefined,'#171717'],'lo sfondo di tutta la tabella copre anche l’intestazione, e il suo testo bianco, che sul giallo non si leggerebbe, diventa quasi nero nello stile dell’intestazione');
A.deepEqual(T.coloriVisti(tutti,0,0).background,'#fde047');
const scuro=T.coloraZona({version:1,rows:[['A'],['1']],header:false,style:{}},'tutta',null,'background','#000000');
A.deepEqual([scuro.style.background,scuro.style.color,scuro.cells],['#000000','#ffffff',undefined],'sul nero il testo bianco va nello stile, non in ogni cella');
const testa=T.coloraZona(t3,'intestazione',null,'background','#e0f2fe');
A.deepEqual([testa.style.headerBackground,testa.style.background,testa.cells],['#e0f2fe',undefined,undefined],'la riga d’intestazione: il colore va nello stile dell’intestazione');
A.equal(T.coloraZona(t3,'intestazione',null,'color','#0c4a6e').style.headerColor,'#0c4a6e');
const senza=T.coloraZona(tutti,'tutta',null,'background',null);A.deepEqual([senza.style.background,senza.style.headerBackground],[undefined,undefined],'«Senza colore» su tutta la tabella toglie lo sfondo dallo stile');
const sparse=T.coloraZona(t3,null,[[1,1]],'background','#fde047');A.deepEqual(sparse.cells[1][1],{background:'#fde047'});A.equal(sparse.style.background,undefined,'su una cella sola il colore resta nella cella');
const rigaCorpo=T.coloraZona(t3,null,S.posizioni(t3.rows,{asse:'riga',i:2}),'color','#1e3a8a');A.deepEqual(rigaCorpo.cells[2],[{color:'#1e3a8a'},{color:'#1e3a8a'}],'una riga del corpo: nelle sue celle');
A.throws(()=>T.coloraZona({...t3,header:false},'intestazione',null,'color','#000000'),/intestazione/);
A.throws(()=>T.coloraZona(t3,'tutta',null,'font','x'),/Colore sconosciuto/);
// ---- Uno stile delle tabelle di TUNING (AppuntiTabelle.applicaStile) -------------------------------------------
const conTesto={version:1,rows:[['A','B'],['1','2']],header:true,style:{font:'Georgia, serif',size:20,bold:true,align:'center',color:'#123456',borderMode:'grid',borderColor:'#ff0000',headerBackground:'#000000',code:true}};
const stilizzata=T.applicaStile(conTesto,{borderMode:'rows',borderStyle:'dashed',borderWidth:1,borderColor:'#64748b'});
A.deepEqual(stilizzata.style,{font:'Georgia, serif',size:20,bold:true,align:'center',color:'#123456',borderMode:'rows',borderStyle:'dashed',borderWidth:1,borderColor:'#64748b'},'le chiavi del testo restano; quelle della tabella sono quelle dello stile, e le altre (intestazione, codice) si tolgono');
A.equal(stilizzata.rows[1][1],'2','il contenuto non si tocca');
A.throws(()=>T.applicaStile(conTesto,{font:'Arial'}),/non fa parte dello stile di una tabella/,'uno stile non porta il font: è del testo');
A.throws(()=>T.applicaStile(conTesto,{borderWidth:99}),/./,'un valore che una tabella rifiuterebbe, lo stile lo rifiuta');
// L'allineamento orizzontale negli stili di TUNING (18 novembre 2026): vale per tutta la tabella e toglie quelli di colonne e celle; senza, resta quello che c'è.
const allineata=T.coloraCelle(T.allineaColonna(conTesto,1,'right'),[[1,0]],{align:'left'});
const conAlign=T.applicaStile(allineata,{borderMode:'rows',align:'center'});
A.deepEqual([conAlign.style.align,conAlign.aligns,conAlign.cells?.[1]?.[0]?.align],['center',undefined,undefined],'«align» dello stile: tutta la tabella al centro, senza gli allineamenti propri di colonne e celle');
A.equal(T.applicaStile(conTesto,{borderMode:'rows'}).style.align,'center','uno stile senza «align» lascia l’allineamento della tabella');
A.throws(()=>T.applicaStile(conTesto,{align:'diagonale'}),/./,'un allineamento che una tabella rifiuterebbe, lo stile lo rifiuta');
console.log('tabelle-scelta: pallini che si spengono, clic e doppio clic, Esc che spegne la scelta e non chiude, più celle (⌘/Ctrl e Maiuscolo), righe e colonne coperte, font e colori della scelta, stile di TUNING OK');
