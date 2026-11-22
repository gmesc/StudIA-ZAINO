/* I PRESET di TUNING che non sono stili della community: gli stili delle tabelle e le disposizioni
 * delle slide di PRESENTA.
 *
 * Una raccolta per tipo, in un file suo nel profilo (userData/tuning/preset-<tipo>.json, scritto da
 * lib/stili-archivio.js). I preinstallati NON stanno nel file: nascono dal codice a ogni lettura, quindi
 * non si possono cancellare né modificare — solo clonare. Nel file ci sono soltanto le voci dell'utente.
 * Perché un file a sé e non la raccolta degli stili (stili-raccolta.js): quella ha tre tipi chiusi e
 * rifiuta per intero un tipo che non conosce, cioè una ZAINO di prima davanti a uno stile di tabella
 * avrebbe perso TUTTA la galleria di TUNING.
 *
 * Qui sta la parte che si sbaglia (validazione, clonazione, nomi unici, serializzazione), provata in
 * Node da test/preset-tuning.js. Il renderer chiama `ZainoPreset` e fa quello che dice; gli identificatori
 * nuovi glieli passa chi salva (crypto.randomUUID), così il modulo resta puro.
 *
 * Le disposizioni: `valore` è una disposizione di presentazioni/disposizioni.js (zone di titolo, immagini e
 * testi, spazio), che PresentaModello.disponi accetta così com'è; i preinstallati sono le tre della scheda
 * «Disposizione», con gli stessi nomi e gli stessi identificatori ('image-left'…).
 *
 * Per chi apre gli stili delle tabelle da un altro punto dell'app: `ZainoPreset.elenco('tabella')` dà
 * [{id, nome, valore, protetto}] (`valore` sono le chiavi di stile della tabella), l'evento
 * `zaino-preset-cambiati` (detail.tipo) dice quando la raccolta cambia, e `ZainoTuning.apri('tabella')`
 * apre la sezione di TUNING. */
(function(root,factory){
 const node=typeof module==='object'&&module.exports;
 const P=factory(node?require('../appunti/tabelle'):root.AppuntiTabelle,node?require('../presentazioni/disposizioni'):root.PresentaDisposizioni);
 if(node)module.exports=P;
 else{
  // Nel renderer: si rilegge dal disco a ogni domanda (un file piccolo, IPC sincrona come la raccolta
  // degli stili), così due finestre o due editor non lavorano mai su una copia vecchia.
  function api(){const a=root.vault?.stili;if(!a?.presetLeggi)throw Error('Archivio dei preset non disponibile.');return a;}
  function stato(tipo){const r=api().presetLeggi(tipo);if(r.error)throw Error(r.error);return r.testo==null?P.vuoto(tipo):P.leggi(tipo,r.testo);}
  function scrivi(tipo,s){const r=api().presetSalva(tipo,P.scrivi(s));if(!r?.ok)throw Error(r?.error||'Preset non salvati.');root.dispatchEvent(new CustomEvent('zaino-preset-cambiati',{detail:{tipo}}));return s;}
  root.ZainoPreset={TIPI:P.TIPI,CHIAVI_TABELLA:P.CHIAVI_TABELLA,valida:P.valida,protetto:P.protetto,
   spazioInPixel:P.spazioInPixel,percentualeDaPixel:P.percentualeDaPixel,
   elenco:tipo=>P.elenco(stato(tipo)),
   nuovo:tipo=>P.nuovo(stato(tipo)),
   clona:(tipo,id)=>P.clona(stato(tipo),id),
   salva:(tipo,voce)=>scrivi(tipo,P.salva(stato(tipo),voce)),
   elimina:(tipo,id)=>scrivi(tipo,P.elimina(stato(tipo),id))};
 }
})(globalThis,function(T,D){
 'use strict';
 const FORMATO='zaino-preset',VERSIONE=1,NOME_MAX=40,ID=/^[\w-]{1,64}$/;
 const copia=v=>JSON.parse(JSON.stringify(v));
 /* Le chiavi dello stile di una TABELLA: quelle che sono della tabella e basta (sfondi, intestazione,
    bordo, allineamento verticale, codice), più l'allineamento orizzontale (`align`), chiesto dall'utente
    il 18 novembre 2026 («Allineamento» prima di «Posizione nella cella»).
    ⚠️ `align` è anche una voce del TESTO: in PRESENTA veste il blocco (VOCI_PRESENTA di appunti/tabelle.js,
    ramo claude/ui-zaino-average-44188d), e la STILE_TABELLA di quel ramo non la elenca ancora. Per questo
    la lista è scritta QUI e non presa da là: un file di preset con «align» resta leggibile anche dopo la
    fusione. test/preset-tuning.js controlla che ogni chiave di STILE_TABELLA, se c'è, stia anche qui.
    I VALORI li giudica sempre `valida` delle tabelle: uno stile che una tabella rifiuterebbe, il preset
    lo rifiuta. */
 const CHIAVI_TABELLA=Object.freeze(['background','headerBackground','headerColor','borderMode','borderStyle','borderWidth','borderColor','borderGap','code','align','verticalAlign']);
 function stileTabella(v){
  if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Stile della tabella non valido.');
  const k=Object.keys(v).find(k=>!CHIAVI_TABELLA.includes(k));if(k)throw Error('La voce «'+k+'» non fa parte dello stile di una tabella.');
  const s=T.valida({version:2,rows:[['']],style:v}).style;
  // Ordine fisso e niente «false»: il file non cambia forma a ogni salvataggio, e spegnere «Codice» è come non averlo acceso.
  return Object.fromEntries(CHIAVI_TABELLA.filter(k=>s[k]!==undefined&&s[k]!==false).map(k=>[k,s[k]]));
 }
 /* I preinstallati: colori della palette Tailwind, la stessa del campo colore (interfaccia/palette.js).
    ⚠️ Nessuno ha uno SFONDO delle celle: lo stile di una tabella non porta il colore del testo (è del blocco in
    PRESENTA, dell'appunto negli appunti), e uno sfondo chiaro sotto il testo chiaro del tema scuro lo cancella —
    visto nelle foto del 18 novembre con un primo «Codice» su slate-50. L'intestazione sì: ha il suo colore. */
 const DEFINIZIONI={
  tabella:{nomeBase:'Tabella personale',valida:stileTabella,preset:[
   ['semplice','Semplice',{borderMode:'rows',borderStyle:'solid',borderWidth:1,borderColor:'#a3a3a3'}],
   ['griglia','Griglia',{borderMode:'grid',borderStyle:'solid',borderWidth:1,borderColor:'#94a3b8',headerBackground:'#f1f5f9',headerColor:'#0f172a'}],
   ['intestazione','Intestazione scura',{borderMode:'rows',borderStyle:'solid',borderWidth:1,borderColor:'#cbd5e1',headerBackground:'#0f766e',headerColor:'#ffffff'}],
   ['tratteggiata','Tratteggiata',{borderMode:'grid',borderStyle:'dashed',borderWidth:1,borderGap:4,borderColor:'#64748b'}],
   ['codice','Codice',{borderMode:'grid',borderStyle:'solid',borderWidth:1,borderColor:'#d4d4d8',headerBackground:'#e4e4e7',headerColor:'#18181b',verticalAlign:'middle',code:true}]
  ]},
  disposizione:{nomeBase:'Layout personale',valida:D.valida,preset:D.OFFERTE.map(id=>[id,D.PRESET[id].nome,D.PRESET[id].valore])}
 };
 const TIPI=Object.freeze(Object.keys(DEFINIZIONI));
 function def(tipo){if(!Object.hasOwn(DEFINIZIONI,tipo))throw Error('Tipo di preset non valido.');return DEFINIZIONI[tipo];}
 function valida(tipo,valore){return def(tipo).valida(valore);}
 function preset(tipo){return def(tipo).preset.map(([id,nome,valore])=>({id,nome,valore:valida(tipo,copia(valore)),protetto:true}));}
 function protetto(tipo,id){return def(tipo).preset.some(p=>p[0]===id);}
 const chiave=n=>n.trim().toLocaleLowerCase('it');
 function nome(n){if(typeof n!=='string'||!n.trim())throw Error('Dai un nome al preset.');n=n.trim();if(n.length>NOME_MAX)throw Error('Il nome ha al massimo '+NOME_MAX+' caratteri.');return n;}
 function vuoto(tipo){def(tipo);return {formato:FORMATO,versione:VERSIONE,tipo,voci:[]};}
 // La slide è alta 720 px. PRESENTA usa le percentuali anche quando il campo nell'editor è in pixel.
 const PX_PER_PERCENTO=7.2;
 const percentualeDaPixel=px=>px/PX_PER_PERCENTO;
 const spazioInPixel=voce=>voce.spazioPx??voce.valore.spazio*PX_PER_PERCENTO;
 function voceLayout(id,nome,valore,px){
  const voce={id,nome,valore:valida('disposizione',valore)};
  if(px!==undefined){
   if(!Number.isFinite(px)||px<0||percentualeDaPixel(px)!==voce.valore.spazio)throw Error('Spazio in pixel non valido.');
   // Due numeri in pixel diversi possono arrotondarsi alla stessa percentuale.
   if(spazioInPixel(voce)!==px)voce.spazioPx=px;
  }
  return voce;
 }
 /* Il file dell'utente. ⚠️ Un campo che questo codice non conosce si RIFIUTA, come nelle tabelle: una
    ZAINO di prima che lo ignorasse lo perderebbe in silenzio alla prima riscrittura. L'errore lascia il
    file com'è: chi legge non scrive (lib/stili-archivio.js rifiuta di salvare sopra un file illeggibile). */
 function leggi(tipo,raw){
  def(tipo);let s;try{s=JSON.parse(String(raw).replace(/^﻿/,''));}catch(_){throw Error('I preset di TUNING ('+tipo+') non sono leggibili. Il file è conservato.');}
  if(!s||typeof s!=='object'||s.formato!==FORMATO||s.tipo!==tipo||!Array.isArray(s.voci))throw Error('File dei preset non valido ('+tipo+'). Il file è conservato.');
  if(s.versione!==VERSIONE&&!(tipo==='disposizione'&&s.versione===2))throw Error('I preset di TUNING ('+tipo+') sono di una ZAINO più recente. Il file è conservato.');
  const k=Object.keys(s).find(k=>!['formato','versione','tipo','voci'].includes(k));if(k)throw Error('Campo «'+k+'» dei preset sconosciuto: serve una ZAINO più recente.');
  const ids=new Set(),nomi=new Set(),voci=s.voci.map(v=>{
   if(!v||typeof v!=='object')throw Error('Voce dei preset non valida ('+tipo+').');
   const k=Object.keys(v).find(k=>!['id','nome','valore'].includes(k));if(k)throw Error('Campo «'+k+'» di un preset sconosciuto: serve una ZAINO più recente.');
   if(typeof v.id!=='string'||!ID.test(v.id)||protetto(tipo,v.id)||ids.has(v.id))throw Error('Identificatore di un preset non valido ('+tipo+').');
   const n=nome(v.nome);if(nomi.has(chiave(n)))throw Error('Due preset si chiamano «'+n+'».');ids.add(v.id);nomi.add(chiave(n));
   try{
    if(tipo==='disposizione'){
     if(s.versione===2 && v.valore && Object.hasOwn(v.valore,'spazioPx')){
      const {spazioPx,...zone}=v.valore;
      if(Object.hasOwn(zone,'spazio')||!Number.isFinite(spazioPx))throw Error('Spazio in pixel non valido.');
      return voceLayout(v.id,n,{...zone,spazio:percentualeDaPixel(spazioPx)},spazioPx);
     }
     return voceLayout(v.id,n,v.valore);
    }
    return {id:v.id,nome:n,valore:valida(tipo,v.valore)};}catch(e){throw Error('Preset «'+n+'»: '+e.message);}
  });
  return {formato:FORMATO,versione:VERSIONE,tipo,voci};
 }
 // Una voce per riga di chiavi, nello stesso ordine: il file si legge in un diff.
 function scrivi(s){
  const disposizione=s.tipo==='disposizione';
  const voci=s.voci.map(({id,nome,valore,spazioPx})=>disposizione?voceLayout(id,nome,valore,spazioPx):{id,nome,valore});
  const versione=voci.some(v=>v.spazioPx!==undefined)?2:VERSIONE;
  const suDisco=versione===1?voci:voci.map(voce=>{
   const {id,nome,valore}=voce,{spazio,...zone}=valore,spazioPx=spazioInPixel(voce);
   // In una raccolta mista una percentuale storica può a sua volta perdere precisione in pixel.
   return {id,nome,valore:percentualeDaPixel(spazioPx)===spazio?{...zone,spazioPx}:valore};
  });
  const testo=JSON.stringify({formato:FORMATO,versione,tipo:s.tipo,voci:suDisco},null,1)+'\n';
  leggi(s.tipo,testo);return testo;
 }
 function elenco(s){return [...preset(s.tipo),...s.voci.map(v=>({...copia(v),protetto:false}))];}
 /* Un nome che nessun altro preset dello stesso tipo ha (preinstallati compresi, maiuscole a parte):
    «Griglia (copia)», poi «Griglia (copia) 2»… accorciando la base se il numero non ci sta. */
 function nomeUnico(s,base,escludi=null){
  const usati=new Set(elenco(s).filter(v=>v.id!==escludi).map(v=>chiave(v.nome)));base=nome(base);
  for(let n=1;;n++){const coda=n===1?'':' '+n,x=base.slice(0,NOME_MAX-coda.length).trimEnd()+coda;if(!usati.has(chiave(x)))return x;}
 }
 function trova(s,id){const v=elenco(s).find(v=>v.id===id);if(!v)throw Error('Preset non più disponibile.');return v;}
 // Nuovo e clona NON salvano: danno la bozza che l'editor apre; diventa un preset al primo «Salva».
 function nuovo(s){return {id:null,nome:nomeUnico(s,def(s.tipo).nomeBase),valore:preset(s.tipo)[0].valore};}
 // La copia di una copia è «Griglia (copia) 2», non «Griglia (copia) (copia)».
 function clona(s,id){
  const v=trova(s,id),base=v.nome.replace(/ \(copia\)(?: \d+)?$/,'');
  const bozza={id:null,nome:nomeUnico(s,base.slice(0,NOME_MAX-8).trimEnd()+' (copia)'),valore:copia(v.valore)};
  if(v.spazioPx!==undefined)bozza.spazioPx=v.spazioPx;
  return bozza;
 }
 function salva(s,v){
  if(protetto(s.tipo,v?.id))throw Error('I preset preinstallati non si modificano: clonalo e cambia la copia.');
  if(typeof v?.id!=='string'||!ID.test(v.id))throw Error('Identificatore del preset non valido.');
  const n=nome(v.nome);if(elenco(s).some(x=>x.id!==v.id&&chiave(x.nome)===chiave(n)))throw Error('Esiste già un preset che si chiama «'+n+'».');
  const voci=s.voci.map(copia),i=voci.findIndex(x=>x.id===v.id),prima=voci[i];
  const px=v.spazioPx===undefined && prima && prima.valore.spazio===v.valore?.spazio ? prima.spazioPx : v.spazioPx;
  const voce=s.tipo==='disposizione'?voceLayout(v.id,n,v.valore,px):{id:v.id,nome:n,valore:valida(s.tipo,v.valore)};
  if(i>=0)voci[i]=voce;else voci.push(voce);return {...s,voci};
 }
 function elimina(s,id){
  if(protetto(s.tipo,id))throw Error('I preset preinstallati non si eliminano.');
  if(!s.voci.some(v=>v.id===id))throw Error('Preset non più disponibile.');return {...s,voci:s.voci.filter(v=>v.id!==id).map(copia)};
 }
 return {FORMATO,TIPI,CHIAVI_TABELLA,valida,preset,protetto,vuoto,leggi,scrivi,elenco,nomeUnico,nuovo,clona,salva,elimina,spazioInPixel,percentualeDaPixel};
});
