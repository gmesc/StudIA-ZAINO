'use strict';
/* L'intestazione di un appunto che ZAINO non conosce si CONSERVA (ADMIN, 18 novembre).
   Il vault si apre anche in Obsidian: chi mette `tags`, `aliases` o una chiave sua nell'intestazione
   la ritrovava cancellata al primo salvataggio di ZAINO, senza un avviso — e così una chiave di una
   ZAINO più recente (il font dell'appunto). Ora: le chiavi conosciute si scrivono come prima, quelle
   sconosciute restano così come sono scritte (valore, ordine fra loro, forma YAML: liste, apici,
   blocchi su più righe, valore vuoto), dopo le conosciute. Un'intestazione che non si legge per
   intero non si riscrive monca: il salvataggio si rifiuta, e lo dice. Un appunto senza chiavi
   estranee si scrive identico, byte per byte. Gira su una cartella temporanea: il vault vero no. */
const A=require('node:assert/strict'),fs=require('fs'),os=require('os'),path=require('path'),L=require('../lib/appunti');
const VAULT=fs.mkdtempSync(path.join(os.tmpdir(),'studia-intestazione-')),CORSO='TD74-DSA',DIR=L.dir(VAULT,CORSO);
const T0='2026-11-18T09:00:00.000Z',T1='2026-11-18T10:00:00.000Z',T2='2026-11-18T11:00:00.000Z';
const leggi=f=>fs.readFileSync(path.join(DIR,f),'utf8');
// Come le scriverebbe chi apre il file in Obsidian: liste, apici, un blocco, un valore vuoto, una chiave futura.
const ESTRANEE=['tags: [biologia, esame]','aliases: ["Appunto mio"]','copertina: "x"','riassunto: |','  Una riga.','  Due righe.','vuota:','elenco:','  - uno','  - due'].join('\n');
function aggiungi(file,righe){const p=path.join(DIR,file);fs.writeFileSync(p,leggi(file).replace(/\n---\n\n/,'\n'+righe+'\n---\n\n'));}
(async()=>{
 try{
  // 1. Il caso misurato da ADMIN: salvare con una riga in più nel corpo.
  const s=L.save(VAULT,CORSO,null,{title:'Fotosintesi'},'Testo.',T0);aggiungi(s.file,ESTRANEE);
  L.save(VAULT,CORSO,s.file,{title:'Fotosintesi',creato:T0},'Testo.\nUna riga in più.',T1);
  A(leggi(s.file).includes('\n'+ESTRANEE+'\n---\n\nTesto.\nUna riga in più.\n'),'save: tags, aliases, la chiave futura, il blocco, la chiave vuota e la lista restano com’erano');
  A(leggi(s.file).startsWith('---\ntitle: "Fotosintesi"\ncreato: "'+T0+'"\nmodificato: "'+T1+'"\n'),'e le chiavi conosciute si scrivono come prima, in testa');
  // 2. Il percorso dell'app: renderer → note:salva → saveAsync.
  const r=await L.saveAsync(VAULT,CORSO,s.file,{title:'Fotosintesi',creato:T0},'Testo.\nUna riga in più.\nE un’altra.',T2);
  A(!r.error,r.error);A(leggi(s.file).includes('\n'+ESTRANEE+'\n---\n\n'),'saveAsync (il salvataggio dell’app) le conserva');
  // 3. La versione messa da parte quando il testo si accorcia: la copia è il file intero.
  L.save(VAULT,CORSO,s.file,{title:'Fotosintesi',creato:T0},'Corto.',T2);
  A(leggi(s.file).includes('\n'+ESTRANEE+'\n---\n\nCorto.\n'));
  const v=L.versioni(VAULT,CORSO,s.file);A(v.length>=1,'una versione in _versioni');A(fs.readFileSync(path.join(L.dirVersioni(VAULT,CORSO),v[0]),'utf8').includes(ESTRANEE),'e la versione ha l’intestazione intera');
  // 4. Rinominare scrive un file NUOVO: l'intestazione viene con lui.
  const n=L.rinomina(VAULT,CORSO,s.file,'Fotosintesi clorofilliana',T2);A(!n.error,n.error);
  A(leggi(n.file).includes('\n'+ESTRANEE+'\n---\n\n'),'rinomina: l’intestazione passa al file nuovo');A(leggi(n.file).includes('title: "Fotosintesi clorofilliana"'));
  // 5. Fra le estranee resta l'ordine relativo, anche se stavano prima delle conosciute.
  const o=L.save(VAULT,CORSO,null,{title:'Ordine'},'Testo.',T0),po=path.join(DIR,o.file);
  fs.writeFileSync(po,'---\nzeta: 1\ntitle: "Ordine"\nalfa: 2\ncreato: "'+T0+'"\nmodificato: "'+T0+'"\n---\n\nTesto.\n');
  L.save(VAULT,CORSO,o.file,{title:'Ordine',creato:T0},'Testo!',T1);A(leggi(o.file).includes('modificato: "'+T1+'"\nzeta: 1\nalfa: 2\n---'),'zeta prima di alfa, come nel file');
  // 6. Senza chiavi estranee: byte per byte quello di prima.
  const b=L.save(VAULT,CORSO,null,{title:'Pulito',lezione:'L1'},'Testo.',T0),grezzo=leggi(b.file);
  A.equal(L.serialize({title:'Pulito',lezione:'L1',creato:T0,modificato:T0},'Testo.',grezzo),grezzo,'nessuna chiave estranea: identico');
  for(const f of fs.readdirSync(path.join(__dirname,'fixtures/appunti-parita')).filter(f=>f.endsWith('.md'))){const raw=fs.readFileSync(path.join(__dirname,'fixtures/appunti-parita',f),'utf8'),p=L.parse(raw);
   A.equal(L.serialize(p.meta,p.body,raw),L.serialize(p.meta,p.body),f+': il corpus di parità si scrive come prima');}
  // 7. Un'intestazione che non si legge per intero NON si riscrive monca: si rifiuta, e si dice.
  for(const [nome,intestazione] of [['una chiave nota su più righe','title: >\n  Un titolo\n  lungo'],['una riga che non è YAML','title: "X"\nquesta riga non è una chiave'],['una chiave nota due volte','title: "X"\ntitle: "Y"']]){
   const z=L.save(VAULT,CORSO,null,{title:'Rotto '+nome.length},'Testo.',T0),pz=path.join(DIR,z.file),rotto='---\n'+intestazione+'\ncreato: "'+T0+'"\n---\n\nTesto.\n';fs.writeFileSync(pz,rotto);
   A.throws(()=>L.save(VAULT,CORSO,z.file,{title:'X',creato:T0},'Testo nuovo.',T1),/intestazione/,nome+': save si rifiuta');A.equal(leggi(z.file),rotto,nome+': il file non si tocca');
   await A.rejects(L.saveAsync(VAULT,CORSO,z.file,{title:'X',creato:T0},'Testo nuovo.',T1),/intestazione/,nome+': anche saveAsync');A.equal(leggi(z.file),rotto);}
  console.log('✓ Intestazione degli appunti: le chiavi che ZAINO non conosce restano com’erano (save, saveAsync, versioni, rinomina), senza estranee il file è identico; un’intestazione illeggibile non si riscrive');
 }finally{fs.rmSync(VAULT,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
