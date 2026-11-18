/* Le DISPOSIZIONI delle slide di PRESENTA come dati (scheda «Disposizione», `PresentaModello.disponi`).
 *
 * Una disposizione dice dove vanno i contenuti di una slide: il riquadro del titolo, la zona delle
 * immagini (immagini, video, audio) e quella dei testi, in percentuali della slide, e lo spazio che
 * si toglie dalla zona per separare gli oggetti. Gli oggetti di una zona si impilano dall'alto: con n
 * oggetti ciascuno ha una fascia alta zona/n, e ne occupa (zona − spazio)/n. Senza zona delle immagini
 * le immagini stanno coi testi, nell'ordine della slide.
 * ⚠️ Prima erano tre formule scritte dentro `disponi`; ora sono queste righe, e `disponi` le legge.
 * test/disposizioni.js tiene la vecchia funzione come oracolo e confronta i riquadri, numero per
 * numero, su slide di ogni forma: le tre di sempre non si sono spostate di un millesimo.
 *
 * Le disposizioni dell'utente nascono in TUNING (interfaccia/preset-tuning.js) e arrivano qui come
 * oggetti: `scatole` accetta il nome di una di queste o un oggetto che `valida` approva. */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.PresentaDisposizioni=f();}(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const TITOLO={x:7,y:6,width:86,height:18},MEDIA=['image','video','audio'],LATI=['x','y','width','height'];
 const congela=d=>Object.freeze({...d,titolo:Object.freeze({...d.titolo}),immagini:d.immagini&&Object.freeze({...d.immagini}),testi:Object.freeze({...d.testi})});
 const PRESET=Object.freeze({
  'image-left':Object.freeze({nome:'Immagine a sinistra',valore:congela({titolo:TITOLO,immagini:{x:7,y:29,width:40,height:59},testi:{x:53,y:29,width:40,height:59},spazio:4})}),
  'text-left':Object.freeze({nome:'Testo a sinistra',valore:congela({titolo:TITOLO,immagini:{x:53,y:29,width:40,height:59},testi:{x:7,y:29,width:40,height:59},spazio:4})}),
  'image-top':Object.freeze({nome:'Immagine sopra',valore:congela({titolo:TITOLO,immagini:{x:7,y:27,width:86,height:30},testi:{x:7,y:62,width:86,height:30},spazio:3})}),
  /* Non è fra quelle offerte (né in PRESENTA né in TUNING): c'era in `disponi` e resta. ⚠️ Una sola
     differenza dalla formula di prima, su una slide SENZA titolo: prima divideva per «oggetti − 1». */
  'text-only':Object.freeze({nome:'Solo testo',valore:congela({titolo:TITOLO,immagini:null,testi:{x:7,y:28,width:86,height:60},spazio:4})})
 });
 // Quelle che PRESENTA mostra nella scheda «Disposizione» e TUNING come preinstallate, in quest'ordine.
 const OFFERTE=Object.freeze(['image-left','text-left','image-top']);
 const NOMI={titolo:'Titolo',immagini:'Immagini',testi:'Testi'};
 function zona(z,k){
  const n=NOMI[k];if(!z||typeof z!=='object'||Array.isArray(z))throw Error(n+': zona non valida.');
  const x=Object.keys(z).find(x=>!LATI.includes(x));if(x)throw Error(n+': campo «'+x+'» sconosciuto.');
  for(const l of LATI)if(typeof z[l]!=='number'||!Number.isFinite(z[l]))throw Error(n+': manca un numero ('+l+').');
  if(z.x<0||z.y<0||z.width<2||z.height<2||z.x+z.width>100||z.y+z.height>100)throw Error(n+': la zona esce dalla slide (posizione da 0, misure da 2, tutto entro il 100%).');
  return {x:z.x,y:z.y,width:z.width,height:z.height};
 }
 /* Una disposizione dell'utente. ⚠️ Un campo sconosciuto si RIFIUTA: una ZAINO di prima che lo
    ignorasse lo perderebbe in silenzio alla prima riscrittura del file dei preset. */
 function valida(d){
  if(!d||typeof d!=='object'||Array.isArray(d))throw Error('Disposizione non valida.');
  const k=Object.keys(d).find(k=>!['titolo','immagini','testi','spazio'].includes(k));if(k)throw Error('Campo «'+k+'» della disposizione sconosciuto: serve una ZAINO più recente.');
  const titolo=zona(d.titolo,'titolo'),immagini=d.immagini==null?null:zona(d.immagini,'immagini'),testi=zona(d.testi,'testi');
  if(typeof d.spazio!=='number'||!Number.isFinite(d.spazio)||d.spazio<0)throw Error('Lo spazio fra gli oggetti è un numero da 0 in su.');
  // Con un oggetto solo la zona gli lascia (altezza − spazio): sotto 2 non sarebbe più un riquadro.
  for(const [n,z]of [['Immagini',immagini],['Testi',testi]])if(z&&z.height-d.spazio<2)throw Error(n+': lo spazio fra gli oggetti è più alto della zona.');
  return {titolo,immagini,testi,spazio:d.spazio};
 }
 function scegli(modo){if(typeof modo==='string'){if(!Object.hasOwn(PRESET,modo))throw Error('Disposizione non disponibile.');return PRESET[modo].valore;}return valida(modo);}
 /* I riquadri dei blocchi di una slide SENZA oggetti comuni (navbar e numero di pagina li toglie e li
    rimette `disponi`, che proietta i contenuti nell'area che resta). */
 function scatole(blocks,modo){
  const d=scegli(modo),corpo=blocks.filter(b=>b.type!=='title'),media=corpo.filter(b=>MEDIA.includes(b.type)),testi=corpo.filter(b=>!MEDIA.includes(b.type));
  return blocks.map(b=>{
   if(b.type==='title')return {id:b.id,box:{...d.titolo}};
   const [gruppo,z]=!d.immagini?[corpo,d.testi]:MEDIA.includes(b.type)?[media,d.immagini]:[testi,d.testi],i=gruppo.indexOf(b),n=gruppo.length;
   return {id:b.id,box:{x:z.x,y:z.y+i*z.height/n,width:z.width,height:(z.height-d.spazio)/n}};
  });
 }
 /* Una slide d'esempio per le miniature (TUNING e la scheda «Disposizione»): titolo, un'immagine e due
    testi, così si vedono le due zone e lo spazio fra gli oggetti. */
 function esempio(modo){
  const blocks=[{id:'t',type:'title'},{id:'i',type:'image'},{id:'a',type:'text'},{id:'b',type:'text'}];
  return scatole(blocks,modo).map(v=>({...v,tipo:blocks.find(b=>b.id===v.id).type}));
 }
 return {PRESET,OFFERTE,valida,scatole,esempio};
}));
