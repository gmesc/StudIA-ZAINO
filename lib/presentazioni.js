'use strict';
const path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const D=require('./permessi-disco'),fs=D.fs,F=require('./fonti-ai'),A=require('./appunti');
const M=require('../App/assets/presentazioni/modello'),V=require('./validate');
const CARTELLA='PRESENTAZIONI',MAX=8*1024*1024,ID=/^[a-f0-9-]{36}$/;
const FILE_STORICO='presentazione.json',FILE_CORRENTE='presentazione-salvata.json',ORIGINE='_origine-presentazione.json';
const PREFIX_PROTETTA='.corrente-',PREFIX_CESTINATA='.cestinata-',PREFIX_RECUPERI='.recuperi-',PREFIX_REPLICA='.replica-';
const ORIGINE_SALVATA='_origine-salvata.json';
const PRECEDENTE='_precedente-salvata.json';
const BOZZA_STORICA='_bozza.json',NOME_BOZZA=/^_bozza-(?:[a-f0-9-]{36}|storica-[a-f0-9]{64})\.json$/;
const coda=require('./appunti-coda').crea();
const lucchetto=require('./lucchetto-scrittura');
function directoryLucchetti(v){return D.percorso(v,path.join(v,'.presenta-salvataggi'));}
function sotto(v,z,id,prefisso=''){
 F.verifica(v,z);const parti=[...F.parti(z),CARTELLA];
 if(id!==undefined){if(!ID.test(id))throw Error('Presentazione non valida.');parti.push(prefisso+id);}
 return D.percorso(v,path.join(v,...parti));
}
function nel(v,dir,nome){return D.percorso(v,path.join(dir,nome));}
function protetta(v,z,id){return sotto(v,z,id,PREFIX_PROTETTA);}
function cestinata(v,z,id){return sotto(v,z,id,PREFIX_CESTINATA);}
function replicaPendente(v,z,id){return sotto(v,z,id,PREFIX_REPLICA);}
function directoryBozze(v,z,id){
 const dir=protetta(v,z,id);
 return fs.existsSync(nel(v,dir,FILE_CORRENTE))?dir:sotto(v,z,id,PREFIX_RECUPERI);
}
function directory(v,z,id){
 if(id===undefined)return sotto(v,z);
 const dir=protetta(v,z,id);
 return fs.existsSync(nel(v,dir,FILE_CORRENTE))||fs.existsSync(cestinata(v,z,id))?dir:sotto(v,z,id);
}
function file(v,z,id,nome){
 const dir=directory(v,z,id);
 if(nome!==undefined)return D.percorso(v,path.join(dir,nome));
 const corrente=D.percorso(v,path.join(dir,FILE_CORRENTE));
 return fs.existsSync(corrente)?corrente:D.percorso(v,path.join(dir,FILE_STORICO));
}
function impronta(documento){return createHash('sha256').update(JSON.stringify(documento)).digest('hex');}
function archivi(zaino){
 const dir=D.percorso(zaino,path.join(zaino,CARTELLA));
 const protette=[],storiche=[],separati=new Set(),incompleti=[];
 if(!fs.existsSync(dir))return {correnti:[],separati:[],incompleti};
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith(PREFIX_CESTINATA)&&ID.test(e.name.slice(PREFIX_CESTINATA.length))){
   separati.add(e.name.slice(PREFIX_CESTINATA.length));continue;
  }
  const separato=e.name.startsWith(PREFIX_PROTETTA),id=separato?e.name.slice(PREFIX_PROTETTA.length):e.name;
  if(!e.isDirectory()||!ID.test(id))continue;
  const p=nel(zaino,dir,path.join(e.name,FILE_CORRENTE));
  if(!fs.existsSync(p)){if(separato)incompleti.push(e.name);continue;}
  if(!fs.statSync(p).isFile())throw Error('Un documento corrente di PRESENTA non è un file.');
  if(separato){protette.push(id);separati.add(id);}
  else storiche.push(id);
 }
 return {correnti:[...protette,...storiche.filter(id=>!separati.has(id))],separati:[...separati],incompleti};
}
function correnti(zaino){return archivi(zaino).correnti;}
function verifica(d,z,id){
 const r=V.validatePresentazione(d);if(!r.ok)throw Error('Presentazione non valida: '+r.errors.join('; '));
 if(d.zainoId!==z||d.id!==id)throw Error('La presentazione appartiene a un altro contesto.');
 if(Buffer.byteLength(JSON.stringify(d))>MAX)throw Error('Presentazione troppo grande (massimo 8 MiB di testo).');return d;
}
function leggiJson(p){const st=fs.statSync(p);if(st.size>MAX)throw Error('Documento troppo grande.');return JSON.parse(fs.readFileSync(p,'utf8'));}
function leggi(v,z,id){return verifica(leggiJson(file(v,z,id)),require('./citazioni-zaini').identita(v,z),id);}
function leggiPerCondivisione(v,z,id,revisione,baseImpronta){
 const doc=leggi(v,z,id);
 if(doc.revision!==revisione||impronta(doc)!==baseImpronta)throw Error('La presentazione è cambiata. Riaprila prima di esportare o presentare.');
 return doc;
}
/* ⚠️ L'ELENCO NON CADE PER UN FILE SOLO (cancelletto del 18 novembre 2026). Prima UN file che non si leggeva — un JSON
   rotto, una presentazione di una versione futura, un note.txt o una cartella dal nome non UUID messi lì anche da Obsidian
   (invariante 1) — faceva fallire l'elenco di TUTTO lo zaino, e PRESENTA restava vuota. Ora tornano le presentazioni che
   si leggono e, a parte, quelle che no: il nome, il titolo se il JSON almeno si legge, il motivo (PresentaModello.MOTIVI,
   la frase a schermo è PresentaModello.nonSiApre). Non si riscrive né si sposta niente. I collegamenti simbolici restano
   rifiutati (sicurezza), ma come voce, non come errore dell'elenco. */
function elencoCompleto(v,z){
 const dir=directory(v,z);if(!fs.existsSync(dir))return {elenco:[],nonApribili:[]};
 const identita=require('./citazioni-zaini').identita(v,z),elenco=[],nonApribili=[];
 const no=(nome,motivo,titolo)=>nonApribili.push({nome,motivo,perche:M.MOTIVI[motivo],...(titolo?{titolo}:{})});
 const candidati=new Set();
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  const separata=e.name.startsWith(PREFIX_PROTETTA),id=separata?e.name.slice(PREFIX_PROTETTA.length):e.name;
  if(e.name.startsWith('.')&&!separata)continue;
  if(e.isSymbolicLink()){no(e.name,'collegamento');continue;}
  if(!e.isDirectory()||!ID.test(id)){no(e.name,'nonPresentazione');continue;}
  if(separata){
   try{if(!fs.existsSync(nel(v,dir,path.join(e.name,FILE_CORRENTE))))continue;}
   catch(_){/* l’errore resta circoscritto a questo documento */}
  }
  candidati.add(id);
 }
 for(const id of candidati){
  let grezzo;
  try{
   if(fs.existsSync(cestinata(v,z,id))&&!fs.existsSync(nel(v,protetta(v,z,id),FILE_CORRENTE)))continue;
   grezzo=leggiJson(file(v,z,id));
  }catch(_){no(id,'illeggibile');continue;}
  const titolo=typeof grezzo?.title==='string'&&grezzo.title.trim()?grezzo.title.trim().slice(0,140):undefined;
  if(typeof grezzo?.schemaVersion==='number'&&grezzo.schemaVersion>Math.max(...M.VERSIONI)){no(id,'piuNuova',titolo);continue;}
  try{const d=verifica(grezzo,identita,id);elenco.push({id:d.id,title:d.title,revision:d.revision,slides:M.posizioni(d).length});}
  catch(err){no(id,/altro contesto/.test(err.message)?'altroZaino':'nonValida',titolo);}
 }
 elenco.sort((a,b)=>a.title.localeCompare(b.title,'it'));nonApribili.sort((a,b)=>a.nome.localeCompare(b.nome,'it'));
 return {elenco,nonApribili};
}
function elenco(v,z){return elencoCompleto(v,z).elenco;}
function accoda(v,z,id,fn){const dir=directory(v,z);const identita=F.identita(v,z);return coda.esegui(dir,id,()=>{F.verificaIdentita(v,z,identita);return fn();});}
function scriviInEsclusiva(v,z,id,fn){
 return accoda(v,z,id,()=>{
  const zainoId=require('./citazioni-zaini').identita(v,z);
  // La chiave segue l'identità dello zaino anche se la sua cartella viene rinominata.
  return lucchetto.esegui(directoryLucchetti(v),zainoId+'-'+id,fn,{occupato:'Un altro editor sta salvando questa presentazione. Riprova o riapri l’ultima revisione.'});
 });
}
async function crea(v,z,title){
 const zainoId=require('./citazioni-zaini').identita(v,z,true),d=M.crea(zainoId,title,randomUUID);verifica(d,zainoId,d.id);
 return accoda(v,z,d.id,async()=>{
  const dir=protetta(v,z,d.id);await fs.promises.mkdir(path.dirname(dir),{recursive:true});await fs.promises.mkdir(dir);
  try{d.revision=1;await A.writeAtomicAsync(nel(v,dir,FILE_CORRENTE),JSON.stringify(d,null,2)+'\n');return d;}
  catch(err){try{await fs.promises.rmdir(dir);}catch(_){}throw err;}
 });
}
function verificaRisorse(v,z,d,dir=directory(v,z,d.id)){
 for(const id of M.risorseUsate(d)){const a=d.assets[id],p=nel(v,dir,a.path),st=fs.statSync(p);if(!st.isFile()||st.size!==a.size)throw Error('Risorsa mancante o cambiata: '+id);}
}
async function archiviaBozza(v,dir,byte){
 const hash=createHash('sha256').update(byte).digest('hex');
 const p=nel(v,dir,'_bozza-storica-'+hash+'.json');
 if(fs.existsSync(p)&&fs.statSync(p).size===byte.length&&fs.readFileSync(p).equals(byte))return path.basename(p);
 await A.writeAtomicAsync(p,byte);return path.basename(p);
}
async function copiaAsset(v,storica,nuova,nome){
 const p=nel(v,nuova,'assets/'+nome);
 if(fs.existsSync(p))return;
 const sorgente=nel(v,storica,'assets/'+nome);
 await fs.promises.mkdir(path.dirname(p),{recursive:true});
 const tmp=nel(v,path.dirname(p),'.'+nome+'.tmp-'+randomUUID());
 try{
  await fs.promises.copyFile(sorgente,tmp,fs.constants.COPYFILE_EXCL|fs.constants.COPYFILE_FICLONE);
  await fs.promises.rename(tmp,p);
 }finally{await fs.promises.rm(tmp,{force:true});}
}
async function preparaProtezione(v,storica,nuova,{replica=false}={}){
 const nomi=fs.readdirSync(storica,{withFileTypes:true});
 for(const e of nomi){
  if(!e.isFile())continue;
  const copia=[FILE_STORICO,'_precedente.json',PRECEDENTE,ORIGINE].includes(e.name)||replica&&e.name===FILE_CORRENTE;
  if(replica&&!copia)continue;
  if(!copia&&e.name!==BOZZA_STORICA&&!NOME_BOZZA.test(e.name))continue;
  const src=nel(v,storica,e.name);
  if(fs.statSync(src).size>MAX+128)continue;
  if(copia)await fs.promises.copyFile(src,nel(v,nuova,e.name),fs.constants.COPYFILE_EXCL);
  else await archiviaBozza(v,nuova,fs.readFileSync(src));
 }
 const assets=nel(v,storica,'assets');
 if(fs.existsSync(assets)){
  for(const e of fs.readdirSync(assets,{withFileTypes:true})){
   if(e.isFile()&&/^[a-f0-9]{64}\.[a-z0-9]{2,5}$/.test(e.name))await copiaAsset(v,storica,nuova,e.name);
  }
 }
}
function daProteggere(v,z,id){
 return directory(v,z,id)===sotto(v,z,id)&&fs.existsSync(nel(v,sotto(v,z,id),FILE_CORRENTE));
}
async function spostaProtezione(v,z,id,d){
 const storica=sotto(v,z,id),nuova=protetta(v,z,id);
 // Il marcatore sta fuori da entrambi gli alberi e permette di riprendere dopo un arresto.
 await A.writeAtomicAsync(replicaPendente(v,z,id),JSON.stringify(impronta(d))+'\n');
 // Prima di ricostruire la copia compatibile, sottrai atomicamente l’albero corrente al vecchio Cestino.
 await fs.promises.rename(storica,nuova);
 await completaReplica(v,z,id);
}
function daReplicare(v,z,id){
 return fs.existsSync(replicaPendente(v,z,id))&&fs.existsSync(nel(v,protetta(v,z,id),FILE_CORRENTE));
}
async function completaReplica(v,z,id){
 const storica=sotto(v,z,id),nuova=protetta(v,z,id),pendente=replicaPendente(v,z,id);
 const origine=nel(v,nuova,ORIGINE_SALVATA);
 if(!fs.existsSync(origine))await A.writeAtomicAsync(origine,JSON.stringify(leggiJson(pendente))+'\n');
 if(fs.existsSync(storica)){await fs.promises.unlink(pendente);return;}
 const replica=await fs.promises.mkdtemp(nel(v,directory(v,z),'.presenta-tmp-'));
 try{
  await preparaProtezione(v,nuova,replica,{replica:true});
  if(!fs.existsSync(storica)){
   const riprodotta=leggiJson(nel(v,replica,FILE_CORRENTE));
   await A.writeAtomicAsync(origine,JSON.stringify(impronta(riprodotta))+'\n');
   await fs.promises.rename(replica,storica);
  }
  await fs.promises.unlink(pendente);
 }finally{await fs.promises.rm(replica,{recursive:true,force:true});}
}
function proteggi(v,z,id){
 return scriviInEsclusiva(v,z,id,async()=>{
  if(daProteggere(v,z,id))await spostaProtezione(v,z,id,leggi(v,z,id));
  else if(daReplicare(v,z,id))await completaReplica(v,z,id);
 });
}
async function proteggiVault(v){
 const Z=require('./zaini'),radice=Z.radice(v);
 const voci=D.esegui({lettura:[v]},()=>fs.existsSync(radice)?fs.readdirSync(radice,{withFileTypes:true}):[]);
 const errori=[];
 for(const z of voci){
  if(!z.isDirectory()||!Z.nomeValido(z.name))continue;
  try{
   const zaino=D.percorso(v,Z.cartella(v,z.name)),area=nel(v,zaino,CARTELLA),lucchetti=directoryLucchetti(v);
   const schema=path.join(__dirname,'../schema/presentazione.schema.json');
   await D.esegui({metadati:[v],lettura:[zaino,lucchetti,schema],scrittura:[area,lucchetti]},async()=>{
    if(!Z.esiste(v,z.name)||!fs.existsSync(area))return;
    for(const voce of fs.readdirSync(area,{withFileTypes:true})){
     const id=voce.name.startsWith(PREFIX_PROTETTA)?voce.name.slice(PREFIX_PROTETTA.length):voce.name;
     if(!voce.isDirectory()||!ID.test(id))continue;
     try{if(daProteggere(v,z.name,id)||daReplicare(v,z.name,id))await proteggi(v,z.name,id);}
     catch(e){errori.push(z.name+' / '+voce.name+' — '+e.message);}
    }
   });
  }catch(e){errori.push(z.name+' — '+e.message);}
 }
 return errori;
}
async function salva(v,z,documento,baseRevision,baseImpronta){
 const d=M.copia(documento);verifica(d,require('./citazioni-zaini').identita(v,z),d.id);
 d.schemaVersion=M.versione(d);
 if(!Number.isSafeInteger(baseRevision)||baseRevision<1||d.revision!==baseRevision)throw Error('Revisione di partenza non valida.');
 return scriviInEsclusiva(v,z,d.id,async()=>{
  const dir=directory(v,z,d.id),nuova=protetta(v,z,d.id),corrente=nel(v,nuova,FILE_CORRENTE);
  const precedente=leggi(v,z,d.id),improntaPrecedente=impronta(precedente);
  const primoSalvataggio=!fs.existsSync(nel(v,dir,FILE_CORRENTE));
  const conflitto=()=>Error('La presentazione è cambiata: conserva la bozza e riapri l’ultima revisione.');
  if(precedente.revision!==baseRevision||baseImpronta!==undefined&&baseImpronta!==improntaPrecedente)throw conflitto();
  if(baseImpronta===undefined){
   for(const p of [nel(v,dir,FILE_STORICO),nel(v,sotto(v,z,d.id),FILE_STORICO),nel(v,sotto(v,z,d.id),FILE_CORRENTE)]){
    if(!fs.existsSync(p))continue;
    // Per i chiamanti precedenti che inviano solo un numero, un ramo omonimo è ambiguo.
    let copia;try{copia=leggiJson(p);}catch(_){throw conflitto();}
    if(copia.revision===baseRevision&&impronta(copia)!==improntaPrecedente)throw conflitto();
   }
  }
  verificaRisorse(v,z,d);if(baseRevision===Number.MAX_SAFE_INTEGER)throw Error('Revisione esaurita.');d.revision=baseRevision+1;
  if(dir!==nuova&&primoSalvataggio){
   const preparata=await fs.promises.mkdtemp(nel(v,directory(v,z),'.presenta-tmp-'));
   try{
    await preparaProtezione(v,dir,preparata);
    verificaRisorse(v,z,d,preparata);
    await A.writeAtomicAsync(nel(v,preparata,ORIGINE),JSON.stringify(improntaPrecedente)+'\n');
    await A.writeAtomicAsync(nel(v,preparata,PRECEDENTE),JSON.stringify(precedente,null,2)+'\n');
    await A.writeAtomicAsync(nel(v,preparata,FILE_CORRENTE),JSON.stringify(d,null,2)+'\n');
    await fs.promises.rename(preparata,nuova);
    return d;
   }finally{await fs.promises.rm(preparata,{recursive:true,force:true});}
  }
  if(dir!==nuova)await spostaProtezione(v,z,d.id,precedente);
  // Anche l'ultima copia valida resta recuperabile; un errore non altera il documento corrente.
  await A.writeAtomicAsync(nel(v,nuova,PRECEDENTE),JSON.stringify(precedente,null,2)+'\n');
  await A.writeAtomicAsync(corrente,JSON.stringify(d,null,2)+'\n');return d;
 });
}
async function bozza(v,z,documento,baseRevision,sessione=randomUUID()){
 if(typeof sessione!=='string'||!ID.test(sessione))throw Error('Sessione di recupero non valida.');
 const d=M.copia(documento);verifica(d,require('./citazioni-zaini').identita(v,z),d.id);
 d.schemaVersion=M.versione(d);
 if(!Number.isSafeInteger(baseRevision)||d.revision!==baseRevision)throw Error('Revisione della bozza non valida.');
 // Gli editor precedenti scrivono tutti in _bozza.json. Ogni nuova sessione usa un file proprio.
 return accoda(v,z,d.id,async()=>{
  const sorgente=directory(v,z,d.id);
  leggi(v,z,d.id);verificaRisorse(v,z,d,sorgente);
  const dir=directoryBozze(v,z,d.id);await fs.promises.mkdir(dir,{recursive:true});
  if(dir!==sorgente){
   for(const id of M.risorseUsate(d))await copiaAsset(v,sorgente,dir,path.basename(d.assets[id].path));
  }
  await A.writeAtomicAsync(nel(v,dir,'_bozza-'+sessione+'.json'),JSON.stringify({baseRevision,documento:d})+'\n');
  return {baseRevision};
 });
}
function leggiBozza(p,zainoId,id){
 const stat=fs.statSync(p);
 if(!stat.isFile()||stat.size>MAX+128)throw Error('File di recupero non valido.');
 const byte=fs.readFileSync(p),b=JSON.parse(byte);
 verifica(b.documento,zainoId,id);
 if(b.baseRevision!==b.documento.revision)throw Error('Bozza non valida.');
 return {byte,bozza:{baseRevision:b.baseRevision,documento:b.documento,data:stat.mtimeMs,
  ...(b.daEditorPrecedente===true?{daEditorPrecedente:true}:{})}};
}
function leggiBozze(v,z,id){
 const nuova=protetta(v,z,id),bozze=[],bozzeIlleggibili=new Set(),daArchiviare=[];
 const zainoId=require('./citazioni-zaini').identita(v,z);
 const storica=sotto(v,z,id),temporanea=sotto(v,z,id,PREFIX_RECUPERI),separata=fs.existsSync(nel(v,nuova,FILE_CORRENTE));
 for(const dir of [nuova,temporanea,storica]){
  let nomi;
  try{nomi=fs.readdirSync(dir);}
  catch(e){if(e.code==='ENOENT')continue;throw e;}
  for(const nome of nomi){
   if(nome!==BOZZA_STORICA&&!NOME_BOZZA.test(nome))continue;
   try{
    const lettura=leggiBozza(nel(v,dir,nome),zainoId,id);
    if(dir===storica||dir===temporanea&&separata||
     dir===nuova&&nome===BOZZA_STORICA&&lettura.bozza.documento.schemaVersion>=3)daArchiviare.push({...lettura,dir});
    bozze.push(lettura.bozza);
   }catch(_){bozzeIlleggibili.add(nome);}
  }
 }
 return {bozze,bozzeIlleggibili,daArchiviare};
}
function aggiungiSalvataggiStorici(v,z,id,{bozze,bozzeIlleggibili,daArchiviare}){
 const nuova=protetta(v,z,id),storica=sotto(v,z,id);
 if(!fs.existsSync(nel(v,nuova,FILE_CORRENTE)))return;
 for(const [dir,nome,traccia] of [[nuova,FILE_STORICO,ORIGINE],[storica,FILE_STORICO,ORIGINE],[storica,FILE_CORRENTE,ORIGINE_SALVATA]]){
  try{
   const p=nel(v,dir,nome);
   if(!fs.existsSync(p))continue;
   const documento=verifica(leggiJson(p),require('./citazioni-zaini').identita(v,z),id);
   let origine;
   try{const q=nel(v,nuova,traccia);if(fs.existsSync(q))origine=leggiJson(q);}
   catch(_){bozzeIlleggibili.add(traccia);}
   if(origine===impronta(documento))continue;
   const b={baseRevision:documento.revision,documento,daEditorPrecedente:true};
   bozze.push({...b,data:fs.statSync(p).mtimeMs});
   if(dir!==nuova)daArchiviare.push({bozza:b,byte:Buffer.from(JSON.stringify(b)+'\n'),dir});
  }catch(_){bozzeIlleggibili.add(nome);}
 }
}
function ordinaBozze(bozze){
 const viste=new Set();
 return bozze.sort((a,b)=>b.data-a.data).filter(b=>{
  const chiave=impronta(b.documento);
  if(viste.has(chiave))return false;
  viste.add(chiave);return true;
 });
}
async function apri(v,z,id){
 let replicaStoricaIncompleta=false;
 if(daProteggere(v,z,id)||daReplicare(v,z,id)){
  try{await proteggi(v,z,id);}
  catch(e){
   if(!fs.existsSync(nel(v,protetta(v,z,id),FILE_CORRENTE)))throw e;
   replicaStoricaIncompleta=true;
  }
 }
 return accoda(v,z,id,async()=>{
  const documento=leggi(v,z,id);
  const recuperi=leggiBozze(v,z,id),{bozze,bozzeIlleggibili,daArchiviare}=recuperi;
  aggiungiSalvataggiStorici(v,z,id,recuperi);
  let protezioneBozzaFallita=false;
  const nuova=directoryBozze(v,z,id);
  for(const {dir,byte,bozza} of daArchiviare){
   try{
    await fs.promises.mkdir(nuova,{recursive:true});
    if(dir!==nuova){
     for(const id of M.risorseUsate(bozza.documento)){
      await copiaAsset(v,dir,nuova,path.basename(bozza.documento.assets[id].path));
     }
    }
    bozzeIlleggibili.delete(await archiviaBozza(v,nuova,byte));
   }catch(_){protezioneBozzaFallita=true;}
  }
  return {documento,impronta:impronta(documento),bozze:ordinaBozze(bozze),bozzeIlleggibili:bozzeIlleggibili.size,
   protezioneBozzaFallita,replicaStoricaIncompleta};
 });
}
function recupera(v,z,id){
 const recuperi=leggiBozze(v,z,id),{bozze,bozzeIlleggibili}=recuperi;
 aggiungiSalvataggiStorici(v,z,id,recuperi);
 const b=ordinaBozze(bozze)[0];
 if(!b&&bozzeIlleggibili.size)throw Error('La bozza della presentazione non è leggibile.');
 return b?{baseRevision:b.baseRevision,documento:b.documento}:null;
}
function precedente(v,z,id){
 const p=file(v,z,id,PRECEDENTE);
 return verifica(leggiJson(fs.existsSync(p)?p:file(v,z,id,'_precedente.json')),require('./citazioni-zaini').identita(v,z),id);
}
function elimina(v,z,id,cestina){
 if(typeof cestina!=='function')throw Error('Cestino di sistema non disponibile.');
 return scriviInEsclusiva(v,z,id,async()=>{
  leggi(v,z,id);
  const dir=directory(v,z,id);
  if(dir===protetta(v,z,id)){
   await A.writeAtomicAsync(cestinata(v,z,id),'\n');
  }
  D.verifica(dir,'scrittura');await cestina(dir);return {id};
 });
}
module.exports={elencoCompleto,CARTELLA,FILE_CORRENTE,FILE_STORICO,PREFIX_PROTETTA,PREFIX_CESTINATA,PREFIX_RECUPERI,PREFIX_REPLICA,MAX,directory,directoryBozze,directoryLucchetti,
 file,impronta,archivi,correnti,proteggiVault,verifica,leggi,leggiPerCondivisione,elenco,accoda,crea,apri,salva,bozza,recupera,precedente,elimina,verificaRisorse};
