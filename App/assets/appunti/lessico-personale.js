/* Il dizionario personale appartiene al profilo, come la preferenza del correttore.
   Le prime versioni salvavano il solo valore "1" con la parola minuscola nella chiave. */
(function(){
 'use strict';
 const prefisso='zaino.appunti.dizionario-personale.';
 const forme=['singolare','plurale','maschile','femminile','infinito'];
 const normalizza=s=>s.trim().normalize('NFC').toLowerCase().replaceAll('’',"'");
 let indice;
 function elenco(){
  return Object.keys(localStorage).filter(k=>k.startsWith(prefisso)).map(k=>{
   const id=k.slice(prefisso.length),versione=localStorage.getItem(k);
   const campi=versione==='1'?{termine:id,lingua:''}:JSON.parse(versione);
   return {...campi,id,versione};
  });
 }
 function parolaPersonale(parola){
  if(!indice){
   indice=new Set();
   for(const voce of elenco()){
    for(const campo of ['termine',...forme])if(voce[campo])indice.add(normalizza(voce[campo]));
   }
  }
  return indice.size>0 && indice.has(normalizza(parola));
 }
 function aggiorna(){
  indice=null;
  window.dispatchEvent(new Event('zaino:dizionario-personale'));
  window.dispatchEvent(new Event('zaino:ortografia'));
 }
 function controlla(voce){
  if(voce && localStorage.getItem(prefisso+voce.id)!==voce.versione)
   throw Error('La voce è cambiata in un’altra finestra. Riaprila dal Dizionario.');
 }
 function salva(dati,precedente){
  controlla(precedente);
  const termine=dati.termine.trim().normalize('NFC'),lingua=dati.lingua||'';
  if(!termine)throw Error('Inserisci il termine.');
  const campi={termine,lingua};
  for(const campo of forme)if(dati[campo]?.trim())campi[campo]=dati[campo].trim().normalize('NFC');
  if(elenco().some(v=>v.id!==precedente?.id && normalizza(v.termine)===normalizza(termine) && v.lingua===lingua))
   throw Error('Questo termine è già presente per la lingua scelta.');
  const id=precedente?.id??crypto.randomUUID();
  localStorage.setItem(prefisso+id,JSON.stringify(campi));
  aggiorna();
 }
 function rimuovi(voce){
  controlla(voce);
  localStorage.removeItem(prefisso+voce.id);
  aggiorna();
 }
 window.addEventListener('storage',e=>{
  if(e.storageArea===localStorage && (e.key===null || e.key.startsWith(prefisso)))aggiorna();
 });
 window.LessicoPersonale={elenco,forme,parolaPersonale,salva,rimuovi};
})();
