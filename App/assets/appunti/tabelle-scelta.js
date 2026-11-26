/* La SCELTA nel dialogo delle tabelle (APPUNTI e PRESENTA): che cosa è scelto, che cosa la cambia, su
 * quali celle, righe e colonne agiscono i comandi. Richieste dell'utente del 17 novembre 2026: un pallino
 * nell'angolo per tutta la tabella, il secondo clic su un pallino spegne la scelta, un clic su una cella la
 * sceglie e il DOPPIO clic la apre per scrivere (Esc o un clic fuori ne escono), il font segue la scelta;
 * poi (sera) la scelta di PIÙ celle col tasto della selezione multipla — ⌘ su macOS, Ctrl su Windows e
 * Linux — e le misure della scheda Tabella che seguono la scelta.
 *
 * La scelta è uno di:
 *   null                      niente di scelto: i comandi valgono per tutta la tabella
 *   {asse:'cella',i,j}        una cella
 *   {asse:'celle',celle}      più celle ([[i,j],…], almeno due, nell'ordine in cui sono state scelte)
 *   {asse:'riga',i}           una riga (il suo pallino)
 *   {asse:'colonna',i}        una colonna (il suo pallino)
 *   {asse:'tabella'}          tutta la tabella (il pallino dell'angolo)
 * «Nessuna scelta» e «tutta la tabella» agiscono allo stesso modo; la differenza è che la seconda si
 * vede: il pallino dell'angolo è acceso e la cornice gira intorno a tutte le celle.
 *
 * Il modulo non legge il DOM né la tabella intera: riceve le righe (`rows`) quando gli servono. */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.AppuntiTabelleScelta=f();}(typeof self!=='undefined'?self:this,function(){
 'use strict';
 const stessa=(a,b)=>!!a&&!!b&&a.asse===b.asse&&a.i===b.i&&a.j===b.j;
 /* Il clic su un pallino: lo sceglie; se era già lui, la scelta si spegne. */
 function pallino(scelta,asse,i){
  if(asse!=='riga'&&asse!=='colonna'&&asse!=='tabella')throw Error('Pallino sconosciuto: '+asse);
  const nuova=asse==='tabella'?{asse}:{asse,i};return stessa(scelta,nuova)?null:nuova;
 }
 const cella=(i,j)=>({asse:'cella',i,j});
 /* Il pallino acceso (aria-pressed). */
 const acceso=(scelta,asse,i)=>!!scelta&&scelta.asse===asse&&(asse==='tabella'||scelta.i===i);
 const tutta=scelta=>!scelta||scelta.asse==='tabella';
 /* Le celle scelte UNA PER UNA (una cella o più): quelle che hanno il contorno. */
 function scelte(scelta){if(!scelta)return [];if(scelta.asse==='cella')return [[scelta.i,scelta.j]];if(scelta.asse==='celle')return scelta.celle;return [];}
 const contiene=(scelta,i,j)=>scelte(scelta).some(([a,b])=>a===i&&b===j);
 /* I LATI del contorno di una cella scelta (richiesta dell'utente del 18 novembre 2026): più celle scelte hanno UN
    contorno solo, attorno alla zona, come in un foglio di calcolo. Un lato è bordo (true) se dall'altra parte non c'è
    una cella scelta; altrimenti sta dentro la zona e non si disegna. ⚠️ Prima ogni cella aveva il suo contorno intero,
    e dove due celle scelte si toccavano i due contorni si sovrapponevano sfalsati (una croce storta al centro). */
 const lati=(scelta,i,j)=>({alto:!contiene(scelta,i-1,j),destra:!contiene(scelta,i,j+1),basso:!contiene(scelta,i+1,j),sinistra:!contiene(scelta,i,j-1)});
 /* Il tasto della selezione multipla: ⌘ su macOS, Ctrl su Windows e Linux. Chi chiama passa se è su un Mac
    (TastiNomi.suMac): qui non si indovina la piattaforma. */
 const multiplo=(e,mac)=>!!(mac?e.metaKey:e.ctrlKey);
 /* Il clic col tasto della selezione multipla: la cella entra nella scelta, o ne esce se c'era già. Da una
    riga, una colonna o tutta la tabella si parte dalle loro celle. Una cella sola torna «cella», nessuna
    cella torna «niente». */
 function aggiungi(rows,scelta,i,j){
  let celle=scelta&&scelta.asse!=='cella'&&scelta.asse!=='celle'?posizioni(rows,scelta):scelte(scelta).slice();
  celle=contiene({asse:'celle',celle},i,j)?celle.filter(([a,b])=>a!==i||b!==j):[...celle,[i,j]];
  return celle.length>1?{asse:'celle',celle}:celle.length?cella(...celle[0]):null;
 }
 /* Maiuscolo e clic: il rettangolo dalla cella di partenza (l'ultima toccata) a quella toccata. */
 function intervallo([i0,j0],[i1,j1]){
  const celle=[];for(let i=Math.min(i0,i1);i<=Math.max(i0,i1);i++)for(let j=Math.min(j0,j1);j<=Math.max(j0,j1);j++)celle.push([i,j]);
  return celle.length>1?{asse:'celle',celle}:cella(i1,j1);
 }
 /* Le celle su cui agisce un comando. Tutta la tabella = tutte; chi può scrivere lo stile della tabella
    invece delle celle (il font, i colori) guarda prima `tutta`. */
 function posizioni(rows,scelta){
  if(!Array.isArray(rows)||!rows.length)throw Error('Tabella senza righe.');
  const m=rows[0].length;
  if(tutta(scelta))return rows.flatMap((_,i)=>Array.from({length:m},(_,j)=>[i,j]));
  if(scelta.asse==='cella'||scelta.asse==='celle')return scelte(scelta);
  if(scelta.asse==='riga')return Array.from({length:m},(_,j)=>[scelta.i,j]);
  if(scelta.asse==='colonna')return rows.map((_,i)=>[i,scelta.i]);
  throw Error('Scelta sconosciuta: '+scelta.asse);
 }
 /* Le RIGHE e le COLONNE che una scelta copre, in ordine e senza doppioni: l'altezza della scheda Tabella
    vale per le sue righe (una colonna le copre tutte), la larghezza per le sue colonne. */
 const unici=v=>[...new Set(v)].sort((a,b)=>a-b);
 const righeDi=(rows,scelta)=>unici(posizioni(rows,scelta).map(([i])=>i));
 const colonneDi=(rows,scelta)=>unici(posizioni(rows,scelta).map(([,j])=>j));
 /* Esc, dal più vicino al più lontano: chi scrive in una cella smette di scrivere (la cella resta scelta); poi Esc
    spegne la scelta di celle, righe o colonne (richiesta dell'utente del 18 novembre 2026). Il dialogo invece Esc NON
    lo chiude mai (17 novembre, tarda sera: un Esc di troppo lo chiudeva e si perdevano le modifiche): quando non c'è
    più niente da spegnere, Esc non fa niente. `consumato` è sempre vero: il tasto non passa al dialogo. */
 function esc({scelta=null,modifica=null}={}){if(modifica)return {scelta,modifica:null,consumato:true};return {scelta:null,modifica:null,consumato:true};}
 /* Una cella toccata (clic, Tab): la sceglie. Se un'altra era aperta per scrivere, si chiude. */
 function tocca(stato,i,j){const m=stato?.modifica;return {scelta:cella(i,j),modifica:m&&m.i===i&&m.j===j?m:null};}
 /* Il doppio clic (o Invio sulla cella scelta): la cella si apre per scrivere. */
 const apri=(i,j)=>({scelta:cella(i,j),modifica:{i,j}});
 const scrive=(stato,i,j)=>!!stato?.modifica&&stato.modifica.i===i&&stato.modifica.j===j;
 return {pallino,cella,acceso,tutta,scelte,contiene,lati,multiplo,aggiungi,intervallo,posizioni,righeDi,colonneDi,esc,tocca,apri,scrive};
}));
