'use strict';
/* L'ELENCO delle presentazioni di uno zaino non cade per UN file che non si legge (cancelletto del 18 novembre 2026).
   Prima un JSON rotto, una presentazione di una versione futura, un `note.txt` o una cartella dal nome non UUID messi
   dentro PRESENTAZIONI/ (anche da Obsidian: invariante 1) facevano fallire l'elenco di TUTTO lo zaino, e PRESENTA restava
   vuota. Ora tornano le presentazioni che si leggono e, a parte, quelle che no, ognuna col nome, il titolo se il JSON
   almeno si legge e il motivo; non si riscrive né si sposta niente; i collegamenti simbolici restano rifiutati, come voce. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const P=require('../lib/presentazioni'),M=require('../App/assets/presentazioni/modello');
(async()=>{
 const v=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-presenta-elenco-'));
 try{
  require('../lib/zaini').crea(v,'Scienze');
  const a=await P.crea(v,'scienze','Botanica'),b=await P.crea(v,'scienze','Anatomia');
  const dir=path.join(v,'Zaini/scienze/PRESENTAZIONI'),scrivi=(id,testo)=>{fs.mkdirSync(path.join(dir,id));fs.writeFileSync(path.join(dir,id,'presentazione.json'),testo);};
  const rotta='aaaaaaaa-0000-4000-8000-000000000001',futura='aaaaaaaa-0000-4000-8000-000000000002',altrove='aaaaaaaa-0000-4000-8000-000000000003',vuota='aaaaaaaa-0000-4000-8000-000000000004',link='aaaaaaaa-0000-4000-8000-000000000005';
  scrivi(rotta,'{"schemaVersion":1,"title":"Rot');
  scrivi(futura,JSON.stringify({...P.leggi(v,'scienze',a.id),id:futura,title:'Dal futuro',schemaVersion:Math.max(...M.VERSIONI)+1},null,2));
  scrivi(altrove,JSON.stringify({...P.leggi(v,'scienze',a.id),id:altrove,title:'Di un altro zaino',zainoId:'00000000-0000-4000-8000-0000000000ff'},null,2));
  fs.mkdirSync(path.join(dir,vuota));
  fs.writeFileSync(path.join(dir,'note.txt'),'appunti scritti in Obsidian');fs.mkdirSync(path.join(dir,'Archivio'));
  fs.symlinkSync(path.join(dir,a.id),path.join(dir,link));fs.writeFileSync(path.join(dir,'.DS_Store'),'');
  const fotografia=()=>Object.fromEntries(fs.readdirSync(dir,{recursive:true}).sort().map(f=>{const p=path.join(dir,f),st=fs.lstatSync(p);return [f,st.isFile()?fs.readFileSync(p,'utf8'):st.isSymbolicLink()?'→'+fs.readlinkSync(p):'cartella'];}));
  const prima=fotografia();

  // L'elenco di prima, per chi lo chiama così: le due buone, e nessun errore.
  assert.deepEqual(P.elenco(v,'scienze').map(d=>d.title),['Anatomia','Botanica'],'un file illeggibile non porta via le altre');
  // L'elenco completo: le buone e, a parte, quelle che non si aprono, col motivo.
  const r=P.elencoCompleto(v,'scienze');
  assert.deepEqual(r.elenco.map(d=>[d.id,d.title,d.slides]),[[b.id,'Anatomia',1],[a.id,'Botanica',1]]);
  assert.deepEqual(r.nonApribili.map(n=>[n.nome,n.motivo,n.titolo||null]),[
   [rotta,'illeggibile',null],
   [futura,'piuNuova','Dal futuro'],
   [altrove,'altroZaino','Di un altro zaino'],
   [vuota,'illeggibile',null],
   [link,'collegamento',null],
   ['Archivio','nonPresentazione',null],
   ['note.txt','nonPresentazione',null],
  ],'una voce per ciascuna, nell’ordine dei nomi; il titolo quando il JSON si legge; i file nascosti no');
  // La riga a schermo, la stessa frase nella barra laterale e nella tendina.
  assert.deepEqual(r.nonApribili.map(M.nonSiApre),[
   'Non si apre: '+rotta+' — file illeggibile',
   'Non si apre: “Dal futuro” — creata da una ZAINO più nuova',
   'Non si apre: “Di un altro zaino” — appartiene a un altro zaino',
   'Non si apre: '+vuota+' — file illeggibile',
   'Non si apre: '+link+' — è un collegamento simbolico, che per sicurezza non si segue',
   'Non è una presentazione: Archivio',
   'Non è una presentazione: note.txt',
  ]);
  // Non si riscrive né si sposta niente.
  assert.deepEqual(fotografia(),prima,'l’elenco non tocca i file che non si aprono');
  /* ⚠️ La VERSIONE si guarda PRIMA dello schema (ADMIN, 18 novembre 2026): una ZAINO davanti a una presentazione di una
     versione più nuova della sua deve dirlo — «creata da una ZAINO più nuova» nell'elenco, «Versione del documento non
     supportata» all'apertura —, non un errore tecnico dello schema («/schemaVersion must be equal to one of the allowed
     values»), che era quello che usciva. E non la riscrive. */
  const V=require('../lib/validate');
  for(const futuro of [{...P.leggi(v,'scienze',a.id),schemaVersion:Math.max(...M.VERSIONI)+1},{...P.leggi(v,'scienze',a.id),schemaVersion:Math.max(...M.VERSIONI)+1,campoNuovo:{x:1}},{...P.leggi(v,'scienze',a.id),schemaVersion:'3'}])
   assert.deepEqual(V.validatePresentazione(futuro).errors,['Versione del documento non supportata: nessuna riscrittura consentita.'],'la versione prima dello schema: '+JSON.stringify(futuro.schemaVersion));
  assert.throws(()=>P.leggi(v,'scienze',futura),/Versione del documento non supportata/,'aperta direttamente lo dice');
  await assert.rejects(P.salva(v,'scienze',{...JSON.parse(fs.readFileSync(path.join(dir,futura,'presentazione.json'),'utf8'))},1),/Versione del documento non supportata/,'e non si riscrive');
  // Le buone si aprono ancora; quella del collegamento no (anche aperta direttamente).
  assert.equal(P.leggi(v,'scienze',a.id).title,'Botanica');assert.throws(()=>P.leggi(v,'scienze',link));
  // Senza la cartella: niente, e la lettura non la crea.
  require('../lib/zaini').crea(v,'Storia');assert.deepEqual(P.elencoCompleto(v,'storia'),{elenco:[],nonApribili:[]});assert(!fs.existsSync(path.join(v,'Zaini/storia/PRESENTAZIONI')));
  console.log('presentazioni-elenco: le leggibili e, a parte, quelle che non si aprono col motivo; nessun file toccato OK');
 }finally{fs.rmSync(v,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
