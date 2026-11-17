/* La SCELTA nel dialogo delle tabelle (APPUNTI e PRESENTA): che cosa è scelto, che cosa la cambia, su
 * quali celle agiscono i comandi, e l'icona di «Applica a». Richiesta dell'utente del 17 novembre 2026:
 * un pallino nell'angolo per tutta la tabella, il secondo clic su un pallino spegne la scelta, un clic
 * su una cella la sceglie e il DOPPIO clic la apre per scrivere (Esc o un clic fuori ne escono), e il
 * font segue la scelta fatta coi pallini o con una cella.
 *
 * La scelta è uno di:
 *   null                      niente di scelto: i comandi valgono per tutta la tabella
 *   {asse:'cella',i,j}        una cella
 *   {asse:'riga',i}           una riga (il suo pallino)
 *   {asse:'colonna',i}        una colonna (il suo pallino)
 *   {asse:'tabella'}          tutta la tabella (il pallino dell'angolo)
 * «Nessuna scelta» e «tutta la tabella» agiscono allo stesso modo; la differenza è che la seconda si
 * vede: il pallino dell'angolo è acceso e la cornice gira intorno a tutte le celle.
 *
 * Il modulo non legge il DOM né la tabella intera: riceve le righe (`rows`) quando gli servono. */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.AppuntiTabelleScelta=f();}(typeof self!=='undefined'?self:this,function(){
 'use strict';
 const AMBITI=Object.freeze(['cella','riga','colonna','tabella']);
 const NOMI=Object.freeze({cella:'Cella',riga:'Riga',colonna:'Colonna',tabella:'Tutta la tabella'});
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
 /* L'ambito che «Applica a» mostra: senza scelta è tutta la tabella. */
 const ambito=scelta=>scelta?scelta.asse:'tabella';
 /* «Applica a» → la scelta, a partire dalla cella attiva (r, c): l'ultima toccata. */
 function daAmbito(a,r,c){
  if(a==='cella')return cella(r,c);if(a==='riga')return {asse:'riga',i:r};if(a==='colonna')return {asse:'colonna',i:c};if(a==='tabella')return {asse:'tabella'};
  throw Error('Ambito sconosciuto: '+a);
 }
 /* Le celle su cui agisce un comando. Tutta la tabella = tutte; chi può scrivere lo stile della tabella
    invece delle celle (il font, gli allineamenti) guarda prima `tutta`. */
 function posizioni(rows,scelta){
  if(!Array.isArray(rows)||!rows.length)throw Error('Tabella senza righe.');
  const m=rows[0].length;
  if(tutta(scelta))return rows.flatMap((_,i)=>Array.from({length:m},(_,j)=>[i,j]));
  if(scelta.asse==='cella')return [[scelta.i,scelta.j]];
  if(scelta.asse==='riga')return Array.from({length:m},(_,j)=>[scelta.i,j]);
  if(scelta.asse==='colonna')return rows.map((_,i)=>[i,scelta.i]);
  throw Error('Scelta sconosciuta: '+scelta.asse);
 }
 /* Esc, dal più vicino al più lontano: chi scrive in una cella smette di scrivere (la cella resta
    scelta); poi la scelta si spegne; solo quando non c'è niente da togliere Esc chiude il dialogo
    (`consumato:false`). */
 function esc({scelta=null,modifica=null}={}){
  if(modifica)return {scelta,modifica:null,consumato:true};
  if(scelta)return {scelta:null,modifica:null,consumato:true};
  return {scelta:null,modifica:null,consumato:false};
 }
 /* Una cella toccata (clic, Tab): la sceglie. Se un'altra era aperta per scrivere, si chiude. */
 function tocca(stato,i,j){const m=stato?.modifica;return {scelta:cella(i,j),modifica:m&&m.i===i&&m.j===j?m:null};}
 /* Il doppio clic (o Invio sulla cella scelta): la cella si apre per scrivere. */
 const apri=(i,j)=>({scelta:cella(i,j),modifica:{i,j}});
 const scrive=(stato,i,j)=>!!stato?.modifica&&stato.modifica.i===i&&stato.modifica.j===j;
 /* ---- L'icona di «Applica a»: un quadrato in quattro quarti ------------------------------------
    Cella = il quarto in alto a sinistra; riga = i due in alto; colonna = i due a sinistra; tabella =
    tutti. Sulla griglia delle icone di UiIcone (24, tratto 1,75), come le icone degli allineamenti di
    ZainoTipografia. Fra due quarti pieni vicini la mediana è CHIARA (il fondo del pannello), così i
    quarti restano leggibili; fra un quarto pieno e uno vuoto, o fra due vuoti, è del colore del segno. */
 const QUARTI=Object.freeze({cella:[1,0,0,0],riga:[1,1,0,0],colonna:[1,0,1,0],tabella:[1,1,1,1]});
 function quarti(a){const q=QUARTI[a];if(!q)throw Error('Ambito sconosciuto: '+a);return q.map(Boolean);}
 /* Le quattro mezze mediane, ognuna fra due quarti: [alto-sinistra, alto-destra, basso-sinistra, basso-destra]. */
 function mediane(a){const [as,ad,bs,bd]=quarti(a);return {alto:as&&ad,basso:bs&&bd,sinistra:as&&bs,destra:ad&&bd};}
 const FORME=['M3 12V5a2 2 0 0 1 2-2h7v9z','M12 3h7a2 2 0 0 1 2 2v7h-9z','M3 12h9v9H5a2 2 0 0 1-2-2z','M12 12h9v7a2 2 0 0 1-2 2h-7z'];
 // Le chiare si fermano prima del bordo (non lo intaccano); le scure si disegnano dopo e vincono al centro.
 const SEGMENTI={alto:['M12 3.9V12','M12 3v9'],basso:['M12 12v8.1','M12 12v9'],sinistra:['M3.9 12H12','M3 12h9'],destra:['M12 12h8.1','M12 12h9']};
 function icona(a){
  const q=quarti(a),m=mediane(a),chiare=[],scure=[];
  for(const k of Object.keys(SEGMENTI))(m[k]?chiare:scure).push(SEGMENTI[k][m[k]?0:1]);
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" data-ambito="'+a+'">'
   +'<path d="'+FORME.filter((_,k)=>q[k]).join('')+'" fill="currentColor" stroke="none"/>'
   +(chiare.length?'<path d="'+chiare.join('')+'" stroke="var(--panel,#fff)" stroke-linecap="butt" data-mediana="chiara"/>':'')
   +(scure.length?'<path d="'+scure.join('')+'" data-mediana="scura"/>':'')
   +'<rect x="3" y="3" width="18" height="18" rx="2"/></svg>';
 }
 return {AMBITI,NOMI,pallino,cella,acceso,tutta,ambito,daAmbito,posizioni,esc,tocca,apri,scrive,quarti,mediane,icona};
}));
