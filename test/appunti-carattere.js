'use strict';
/* Il font dell'appunto (prova a mano del 18 novembre): si salva nell'intestazione, un appunto senza
   scelta resta identico byte per byte, e il predefinito è Atkinson Hyperlegible, il font dell'app. */
const A=require('node:assert/strict'),L=require('../lib/appunti'),C=require('../App/assets/appunti/carattere');
const meta={title:'Fotosintesi',creato:'2026-11-18T10:00:00.000Z',modificato:'2026-11-18T10:00:00.000Z'};
const senza=L.serialize(meta,'Testo.');
A.equal(senza,'---\ntitle: "Fotosintesi"\ncreato: "2026-11-18T10:00:00.000Z"\nmodificato: "2026-11-18T10:00:00.000Z"\n---\n\nTesto.\n','senza scelta il file è quello di prima, byte per byte');
const con=L.serialize({...meta,font:'georgia'},'Testo.');
A(con.includes('\nfont: "georgia"\n'),'la scelta si scrive nell’intestazione');A.equal(L.parse(con).meta.font,'georgia','e si rilegge');
A.equal(L.serialize({...meta,font:C.daSalvare('atkinson')},'Testo.'),senza,'scegliere il predefinito toglie la chiave: il file torna com’era');
// Il predefinito, l'id sconosciuto e le famiglie per il CSS.
A.equal(C.PREDEFINITO,'atkinson');A.equal(C.id({}),'atkinson','senza scelta: Atkinson Hyperlegible');A.equal(C.id({font:'georgia'}),'georgia');
A.equal(C.id({font:'font-di-domani'}),'atkinson','un font sconosciuto si mostra col predefinito…');
A.equal(L.parse(L.serialize({...meta,font:'font-di-domani'},'x')).meta.font,'font-di-domani','…ma resta nel file com’era');
A.equal(C.id({font:'a"b'}),'atkinson');
for(const font of ['zaino','arial']){
 A.equal(C.id({font}),'atkinson');
 A.equal(L.parse(L.serialize({...meta,font},'Testo.')).meta.font,font,'la scelta storica resta leggibile');
}
A.equal(C.famiglie('atkinson'),'"Atkinson Hyperlegible"','famiglie senza la generica in coda (le emoji vengono prima)');
A.equal(C.famiglie('georgia'),'Georgia,"Times New Roman"');
A.deepEqual(C.catalogo().map(c=>c.id),Object.keys(require('../App/assets/presentazioni/modello').CARATTERI),'lo stesso catalogo di tabelle e PRESENTA');
for(const valore of ['1','1.15','1.4','1.6','2']){
 const riaperto=L.parse(L.serialize({...meta,interlinea:valore},'Prima riga.\nSeconda riga.')).meta;
 A.equal(C.interlinea(riaperto),Number(valore));
}
A.equal(C.interlinea(meta),null);
A.equal(C.interlinea({interlinea:'sconosciuta'}),null);
A.equal(L.serialize({...meta,interlinea:''},'Testo.'),senza);
console.log('✓ Font dell’appunto: nell’intestazione solo se scelto (senza, il file è identico), predefinito Atkinson Hyperlegible, id sconosciuto conservato');
