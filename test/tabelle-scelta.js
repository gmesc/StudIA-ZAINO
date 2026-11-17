'use strict';
// La scelta nel dialogo delle tabelle e l'icona di «Applica a» (App/assets/appunti/tabelle-scelta.js),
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
A.deepEqual(S.esc({scelta:{asse:'riga',i:2},modifica:null}),{scelta:null,modifica:null,consumato:true},'Esc con una scelta: la scelta si spegne');
A.deepEqual(S.esc({scelta:null,modifica:null}),{scelta:null,modifica:null,consumato:false},'Esc senza niente: tocca al dialogo (si chiude)');

// ---- Le celle su cui agiscono i comandi ------------------------------------------------------------
const rows=[['a','b','c'],['d','e','f']];
A.deepEqual(S.posizioni(rows,{asse:'cella',i:1,j:2}),[[1,2]]);
A.deepEqual(S.posizioni(rows,{asse:'riga',i:1}),[[1,0],[1,1],[1,2]]);
A.deepEqual(S.posizioni(rows,{asse:'colonna',i:2}),[[0,2],[1,2]]);
A.deepEqual(S.posizioni(rows,{asse:'tabella'}),[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]]);
A.deepEqual(S.posizioni(rows,null),S.posizioni(rows,{asse:'tabella'}),'senza scelta: tutta la tabella');
A.equal(S.tutta(null),true);A.equal(S.tutta({asse:'tabella'}),true);A.equal(S.tutta({asse:'riga',i:0}),false);

// ---- «Applica a»: l'ambito e ritorno ----------------------------------------------------------------
A.deepEqual(S.AMBITI,['cella','riga','colonna','tabella']);
A.equal(S.ambito(null),'tabella');A.equal(S.ambito({asse:'colonna',i:0}),'colonna');A.equal(S.ambito({asse:'cella',i:0,j:0}),'cella');
A.deepEqual(S.daAmbito('cella',1,2),{asse:'cella',i:1,j:2});A.deepEqual(S.daAmbito('riga',1,2),{asse:'riga',i:1});
A.deepEqual(S.daAmbito('colonna',1,2),{asse:'colonna',i:2});A.deepEqual(S.daAmbito('tabella',1,2),{asse:'tabella'});
for(const a of S.AMBITI)A.equal(S.ambito(S.daAmbito(a,1,2)),a,'andata e ritorno: '+a);

// ---- L'icona: quarti pieni e mediane chiare ---------------------------------------------------------
A.deepEqual(S.quarti('cella'),[true,false,false,false],'cella: il quarto in alto a sinistra');
A.deepEqual(S.quarti('riga'),[true,true,false,false],'riga: i due in alto');
A.deepEqual(S.quarti('colonna'),[true,false,true,false],'colonna: i due a sinistra');
A.deepEqual(S.quarti('tabella'),[true,true,true,true],'tabella: tutti e quattro');
A.deepEqual(S.mediane('cella'),{alto:false,basso:false,sinistra:false,destra:false},'un quarto solo: nessuna mediana chiara');
A.deepEqual(S.mediane('riga'),{alto:true,basso:false,sinistra:false,destra:false},'riga: chiara solo fra i due quarti in alto');
A.deepEqual(S.mediane('colonna'),{alto:false,basso:false,sinistra:true,destra:false},'colonna: chiara solo fra i due quarti a sinistra');
A.deepEqual(S.mediane('tabella'),{alto:true,basso:true,sinistra:true,destra:true},'tabella: tutte chiare');
for(const a of S.AMBITI){const svg=S.icona(a),pieni=(svg.match(/fill="currentColor"[^>]*/)?[1]:[]).length;
 A.match(svg,/^<svg class="ui-icon" viewBox="0 0 24 24"[^>]*stroke-width="1.75"/,'la griglia e il tratto di UiIcone: '+a);
 A.equal((svg.match(/<path d="([^"]*)" fill="currentColor"/)[1].match(/M/g)||[]).length,S.quarti(a).filter(Boolean).length,'tanti quarti pieni quanti dice l’ambito: '+a);
 const chiare=svg.match(/<path d="([^"]*)" stroke="var\(--panel,#fff\)"/),scure=svg.match(/<path d="([^"]*)" data-mediana="scura"/);
 A.equal(chiare?chiare[1].match(/M/g).length:0,Object.values(S.mediane(a)).filter(Boolean).length,'mediane chiare: '+a);
 A.equal(scure?scure[1].match(/M/g).length:0,Object.values(S.mediane(a)).filter(x=>!x).length,'mediane scure: '+a);
 A(svg.indexOf('data-mediana="chiara"')<0||svg.indexOf('data-mediana="scura"')<0||svg.indexOf('data-mediana="chiara"')<svg.indexOf('data-mediana="scura"'),'le scure dopo le chiare: al centro vincono');
 A(pieni>=0);}
A.throws(()=>S.icona('diagonale'),/Ambito sconosciuto/);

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
console.log('tabelle-scelta: pallini che si spengono, clic e doppio clic, Esc a strati, Applica a in quattro quarti, font e colori della scelta OK');
