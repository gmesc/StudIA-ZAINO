'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {fork,execFileSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {once}=require('node:events');
const {pathToFileURL}=require('node:url');
const radice=path.resolve(__dirname,'..'),corso='scienze';
const carica=(albero,nome)=>require(path.join(albero,nome));

function ponte(albero,vault,zaino=corso){
 let gestore;
 const appDir=path.join(albero,'App'),mainFrame={url:pathToFileURL(path.join(appDir,'StudIA.html')).href};
 const webContents={mainFrame,ipc:{handle:(_canale,fn)=>{gestore=fn;}},send(){}};
 const win={webContents,isDestroyed:()=>false};
 carica(albero,'lib/presentazioni-ipc').installa({win,appDir,vaultDir:()=>vault});
 return async richiesta=>{
  const esito=await gestore({sender:webContents,senderFrame:mainFrame},{corso:zaino,...richiesta});
  if(!esito.ok)throw Error(esito.error);
  return esito;
 };
}

async function editor(albero,vault,id,titolo,sospendi){
 const P=carica(albero,'lib/presentazioni'),A=carica(albero,'lib/appunti');
 const D=carica(albero,'App/assets/presentazioni/documento');
 const iniziale=P.leggi(vault,corso,id),baseImpronta=P.impronta?.(iniziale);
 const comando=ponte(albero,vault);
 const scrivi=A.writeAtomicAsync;
 if(sospendi==='attendi')A.writeAtomicAsync=async(destinazione,byte)=>{
  if(path.basename(destinazione)===(P.FILE_CORRENTE||'presentazione.json')){
   const riprendi=once(process,'message');process.send({stato:'sospeso'});await riprendi;
  }
  return scrivi(destinazione,byte);
 };
 const sessione=D.crea({
  salva:async(documento,baseRevision)=>(await comando({azione:'salva',documento,baseRevision,baseImpronta})).documento,
  bozza:(documento,baseRevision,sessione)=>comando({azione:'bozza',documento,baseRevision,sessione}),ritardo:60000
 });
 sessione.apri(iniziale);sessione.applica({tipo:'titolo',title:titolo});
 if(P.FILE_CORRENTE){
  const slide=iniziale.stacks[0].slides[0],blocco=slide.blocks.find(b=>b.type==='text');
  const C=carica(albero,'App/assets/presentazioni/reveal-adapter');
  sessione.applica({tipo:'testoInLinea',slideId:slide.id,blockId:blocco.id,
   richText:C.testoDaMarkdown('Consulta [guida](https://example.org "Titolo originale"). '+titolo)});
 }
 const via=once(process,'message');process.send({stato:'pronto'});await via;
 let errore;
 try{await sessione.flush();}catch(e){errore=e.message;}
 process.send({stato:'finito',errore},()=>process.disconnect());
}

async function prova(albero=radice,storici=[]){
 const P=carica(albero,'lib/presentazioni'),pacchetto=carica(albero,'lib/pacchetto');
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'zaino-presenta-processi-')));
 const figli=new Set();
 function avvia(cartella,vault,id,titolo,sospendi=false){
  const figlio=fork(__filename,['--editor',cartella,vault,id,titolo,sospendi?'attendi':'subito'],{stdio:['ignore','ignore','inherit','ipc']});
  figli.add(figlio);figlio.once('exit',()=>figli.delete(figlio));
  const arresto=once(figlio,'exit');
  async function ricevi(stato){
   const atteso=once(figlio,'message',{signal:AbortSignal.timeout(10000)}).then(([m])=>m);
   const m=await Promise.race([atteso,arresto.then(([code])=>{throw Error('Editor uscito prima di '+stato+' ('+code+')');})]);
   assert.equal(m.stato,stato);return m;
  }
  return {figlio,arresto,ricevi};
 }
 async function prepara(nome,cartella){
  const vault=path.join(root,nome);
  carica(cartella,'lib/zaini').crea(vault,'Scienze');
  const archivio=carica(cartella,'lib/presentazioni'),M=carica(cartella,'App/assets/presentazioni/modello');
  const d=await archivio.crea(vault,corso,'Base');
  const conTesto=M.applica(d,{tipo:'inserisciBlocco',slideId:d.stacks[0].slides[0].id,
   block:{type:'text',slot:'body',markdown:'Consulta [guida](https://example.org "Titolo originale").'}});
  return {vault,d:await archivio.salva(vault,corso,conTesto,d.revision)};
 }
 async function sovrapponi(vault,id,cartellaA,cartellaB){
  const a=avvia(cartellaA,vault,id,'Modifica A',true),b=avvia(cartellaB,vault,id,'Modifica B');
  await Promise.all([a.ricevi('pronto'),b.ricevi('pronto')]);assert.notEqual(a.figlio.pid,b.figlio.pid);
  let prossimo=a.ricevi('sospeso');a.figlio.send('salva');await prossimo;
  prossimo=b.ricevi('finito');b.figlio.send('salva');
  const due=await prossimo;
  prossimo=a.ricevi('finito');a.figlio.send('continua');
  return [await prossimo,due];
 }
 try{
  {
   const {vault,d}=await prepara('aggiornati',albero);
   const [a,b]=await sovrapponi(vault,d.id,albero,albero);
   assert.equal([a,b].filter(r=>r.errore===undefined).length,1,'una sola sessione può pubblicare la revisione');
   assert(!a.errore);assert.match(b.errore,/altro editor|cambiata/);
   const aperta=await P.apri(vault,corso,d.id);
   assert.equal(aperta.documento.title,'Modifica A');
   assert(aperta.bozze.some(b=>b.documento.title==='Modifica B'));
   assert.equal(P.precedente(vault,corso,d.id).title,'Base');
  }
  {
   const {vault,d}=await prepara('interrotto',albero);
   const a=avvia(albero,vault,d.id,'Interrotto',true);
   await a.ricevi('pronto');
   const sospeso=a.ricevi('sospeso');a.figlio.send('salva');await sospeso;
   a.figlio.kill('SIGKILL');await a.arresto;
   const comando=ponte(albero,vault),{documento:salvato}=await comando({azione:'salva',
    documento:{...d,title:'Dopo il riavvio'},baseRevision:d.revision,baseImpronta:P.impronta(d)});
   assert.equal(P.leggi(vault,corso,d.id).title,salvato.title);
   assert.deepEqual(fs.readdirSync(P.directoryLucchetti(vault)),[]);
   const directory=P.directory(vault,corso,d.id),cestino=path.join(root,'nel-cestino');
   await P.elimina(vault,corso,d.id,origine=>fs.promises.rename(origine,cestino));
   assert(!fs.readdirSync(cestino).some(n=>n.startsWith('.salvataggio')));
   await fs.promises.rename(cestino,directory);
   const ripristinata=await P.apri(vault,corso,d.id);
   await P.salva(vault,corso,{...ripristinata.documento,title:'Dopo il ripristino'},salvato.revision,ripristinata.impronta);
  }
  {
   const {vault,d}=await prepara('rinominato',albero);
   const a=avvia(albero,vault,d.id,'Mentre lo zaino cambia nome',true);
   await a.ricevi('pronto');
   const sospeso=a.ricevi('sospeso');a.figlio.send('salva');await sospeso;
   const zaini=carica(albero,'lib/zaini'),rinominato=zaini.rinomina(vault,corso,'Scienze naturali');
   assert(!rinominato.error,rinominato.error);
   const nuovoCorso='scienze-naturali',aperta=await P.apri(vault,nuovoCorso,d.id);
   const modifica={...aperta.documento,title:'Dopo la rinomina'};
   await assert.rejects(P.salva(vault,nuovoCorso,modifica,aperta.documento.revision,aperta.impronta),/altro editor/);
   const finito=a.ricevi('finito');a.figlio.send('continua');assert((await finito).errore);
   await P.salva(vault,nuovoCorso,modifica,aperta.documento.revision,aperta.impronta);
   assert.equal(P.leggi(vault,nuovoCorso,d.id).title,modifica.title);
   assert.deepEqual(fs.readdirSync(P.directoryLucchetti(vault)),[]);
   const percorso=P.file(vault,nuovoCorso,randomUUID(),P.FILE_CORRENTE);
   fs.mkdirSync(percorso,{recursive:true});
   assert.throws(()=>P.correnti(path.join(vault,'Zaini',nuovoCorso)),/non è un file/);
  }
  for(const [i,storico] of storici.entries()){
   for(const sospeso of ['storico','aggiornato']){
    const {vault,d}=await prepara(i+'-'+sospeso,storico);
    const cartelle=sospeso==='storico'?[storico,albero]:[albero,storico];
    const [a,b]=await sovrapponi(vault,d.id,...cartelle);
    assert(!a.errore&&!b.errore,JSON.stringify([a,b]));
    const aperta=await P.apri(vault,corso,d.id);
    const titoloAttuale=sospeso==='storico'?'Modifica B':'Modifica A';
    const titoloStorico=sospeso==='storico'?'Modifica A':'Modifica B';
    assert.equal(aperta.documento.title,titoloAttuale);
    assert.equal(aperta.documento.schemaVersion,3);
    assert(aperta.documento.stacks[0].slides[0].blocks.find(b=>b.type==='text').markdown.includes(titoloAttuale));
    const altro=aperta.bozze.find(b=>b.daEditorPrecedente);
    assert.equal(altro?.documento.title,titoloStorico);
    assert.equal(P.precedente(vault,corso,d.id).title,'Base');
    // Stessa revisione numerica, ma un editor aperto sul ramo storico non può sostituire il salvataggio aggiornato.
    assert.equal(altro.documento.revision,aperta.documento.revision);
    await assert.rejects(P.salva(vault,corso,altro.documento,altro.documento.revision,P.impronta(altro.documento)),/cambiata/);
    await assert.rejects(P.salva(vault,corso,altro.documento,altro.documento.revision),/cambiata/);
    const recuperata=await P.salva(vault,corso,{...altro.documento,revision:aperta.documento.revision},
     aperta.documento.revision,aperta.impronta);
    assert.equal(recuperata.title,titoloStorico);
    assert.equal(P.precedente(vault,corso,d.id).title,titoloAttuale);
    const zaini=path.join(vault,'Zaini'),zip=path.join(vault,'prova.zip');
    const {correnti:presentazioniCorrenti,separati:presentazioniSeparate,incompleti:presentazioniIncomplete}=P.archivi(path.join(zaini,corso));
    const opzioni={appunti:true,presentazioniCorrenti,presentazioniSeparate,presentazioniIncomplete};
    const cmd=pacchetto.comandoEsporta(corso,zip,opzioni);
    execFileSync(cmd.cmd,cmd.args,{cwd:zaini,stdio:'pipe'});
    const contenuto=execFileSync('unzip',['-Z1',zip],{encoding:'utf8'});
    assert.match(contenuto,/\/presentazione-salvata\.json\n/);
    assert.doesNotMatch(contenuto,/\/presentazione\.json\n|_precedente|_origine-presentazione|_bozza|\.salvataggio/);
    const voci=contenuto.split('\n'),vecchio=corso+'/PRESENTAZIONI/'+d.id+'/presentazione.json';
    assert(pacchetto.presentazioniCondivisibili(corso,voci,opzioni.presentazioniCorrenti));
    assert(!pacchetto.presentazioniCondivisibili(corso,[...voci,vecchio],[]));
    assert(!pacchetto.presentazioniCondivisibili(corso,[vecchio],opzioni.presentazioniCorrenti));
    const primaDelCestino=fs.readFileSync(P.file(vault,corso,d.id));
    await carica(storico,'lib/presentazioni').elimina(vault,corso,d.id,
     dir=>fs.promises.rename(dir,path.join(vault,'cestino-storico')));
    assert.deepEqual(fs.readFileSync(P.file(vault,corso,d.id)),primaDelCestino);
    assert(P.elenco(vault,corso).some(p=>p.id===d.id));
    const rimaste=(await P.apri(vault,corso,d.id)).bozze;
    assert(rimaste.some(b=>b.daEditorPrecedente&&b.documento.title===titoloStorico));
    console.log('✓ PRESENTA concorrente: '+path.basename(storico)+', sospeso '+sospeso+', entrambe le revisioni recuperate.');
   }
  }
 }finally{
  await Promise.all([...figli].map(f=>{const uscita=once(f,'exit');f.kill();return uscita;}));
  fs.rmSync(root,{recursive:true,force:true});
 }
}
if(require.main===module){
 const [comando,...argomenti]=process.argv.slice(2);
 const risultato=comando==='--editor'?editor(...argomenti):prova(comando,argomenti);
 risultato.catch(e=>{console.error(e);process.exitCode=1;if(process.connected)process.disconnect();});
}
module.exports={prova};
