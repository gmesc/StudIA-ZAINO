'use strict';
const path=require('node:path'),{createHash,randomUUID}=require('node:crypto');
const D=require('./permessi-disco'),fs=D.fs,F=require('./fonti-ai'),A=require('./appunti');
const M=require('../App/assets/presentazioni/modello'),V=require('./validate');
const CARTELLA='PRESENTAZIONI',MAX=8*1024*1024,ID=/^[a-f0-9-]{36}$/;
const FILE_STORICO='presentazione.json',FILE_CORRENTE='presentazione-salvata.json',ORIGINE='_origine-presentazione.json';
const PRECEDENTE='_precedente-salvata.json';
const BOZZA_STORICA='_bozza.json',NOME_BOZZA=/^_bozza-(?:[a-f0-9-]{36}|storica-[a-f0-9]{64})\.json$/;
const coda=require('./appunti-coda').crea();
const lucchetto=require('./presentazioni-lucchetto');
function directoryLucchetti(v){return D.percorso(v,path.join(v,'.presenta-salvataggi'));}
function directory(v,z,id){F.verifica(v,z);const parti=[...F.parti(z),CARTELLA];if(id!==undefined){if(!ID.test(id))throw Error('Presentazione non valida.');parti.push(id);}return D.percorso(v,path.join(v,...parti));}
function file(v,z,id,nome){
 const dir=directory(v,z,id);
 if(nome!==undefined)return D.percorso(v,path.join(dir,nome));
 const corrente=D.percorso(v,path.join(dir,FILE_CORRENTE));
 return fs.existsSync(corrente)?corrente:D.percorso(v,path.join(dir,FILE_STORICO));
}
function impronta(documento){return createHash('sha256').update(JSON.stringify(documento)).digest('hex');}
function correnti(zaino){
 const dir=D.percorso(zaino,path.join(zaino,CARTELLA));
 if(!fs.existsSync(dir))return [];
 const correnti=[];
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(!e.isDirectory()||!ID.test(e.name))continue;
  const p=D.percorso(zaino,path.join(dir,e.name,FILE_CORRENTE));
  if(!fs.existsSync(p))continue;
  if(!fs.statSync(p).isFile())throw Error('Un documento corrente di PRESENTA non è un file.');
  correnti.push(e.name);
 }
 return correnti;
}
function verifica(d,z,id){
 const r=V.validatePresentazione(d);if(!r.ok)throw Error('Presentazione non valida: '+r.errors.join('; '));
 if(d.zainoId!==z||d.id!==id)throw Error('La presentazione appartiene a un altro contesto.');
 if(Buffer.byteLength(JSON.stringify(d))>MAX)throw Error('Presentazione troppo grande (massimo 8 MiB di testo).');return d;
}
function leggiJson(p){const st=fs.statSync(p);if(st.size>MAX)throw Error('Documento troppo grande.');return JSON.parse(fs.readFileSync(p,'utf8'));}
function leggi(v,z,id){return verifica(leggiJson(file(v,z,id)),require('./citazioni-zaini').identita(v,z),id);}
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
 for(const e of fs.readdirSync(dir,{withFileTypes:true})){
  if(e.name.startsWith('.'))continue;
  if(e.isSymbolicLink()){no(e.name,'collegamento');continue;}
  if(!e.isDirectory()||!ID.test(e.name)){no(e.name,'nonPresentazione');continue;}
  let grezzo;try{grezzo=leggiJson(file(v,z,e.name));}catch(_){no(e.name,'illeggibile');continue;}
  const titolo=typeof grezzo?.title==='string'&&grezzo.title.trim()?grezzo.title.trim().slice(0,140):undefined;
  if(typeof grezzo?.schemaVersion==='number'&&grezzo.schemaVersion>Math.max(...M.VERSIONI)){no(e.name,'piuNuova',titolo);continue;}
  try{const d=verifica(grezzo,identita,e.name);elenco.push({id:d.id,title:d.title,revision:d.revision,slides:M.posizioni(d).length});}
  catch(err){no(e.name,/altro contesto/.test(err.message)?'altroZaino':'nonValida',titolo);}
 }
 elenco.sort((a,b)=>a.title.localeCompare(b.title,'it'));nonApribili.sort((a,b)=>a.nome.localeCompare(b.nome,'it'));
 return {elenco,nonApribili};
}
function elenco(v,z){return elencoCompleto(v,z).elenco;}
function accoda(v,z,id,fn){const dir=directory(v,z,id);const identita=F.identita(v,z);return coda.esegui(dir,id,()=>{F.verificaIdentita(v,z,identita);return fn();});}
function scriviInEsclusiva(v,z,id,fn){
 return accoda(v,z,id,()=>{
  const zainoId=require('./citazioni-zaini').identita(v,z);
  // La chiave segue l'identità dello zaino anche se la sua cartella viene rinominata.
  return lucchetto.esegui(directoryLucchetti(v),zainoId+'-'+id,fn);
 });
}
async function crea(v,z,title){
 const zainoId=require('./citazioni-zaini').identita(v,z,true),d=M.crea(zainoId,title,randomUUID);verifica(d,zainoId,d.id);
 return accoda(v,z,d.id,async()=>{
  const dir=directory(v,z,d.id);await fs.promises.mkdir(path.dirname(dir),{recursive:true});await fs.promises.mkdir(dir);
  try{d.revision=1;await A.writeAtomicAsync(file(v,z,d.id,FILE_CORRENTE),JSON.stringify(d,null,2)+'\n');return d;}
  catch(err){try{await fs.promises.rmdir(dir);}catch(_){}throw err;}
 });
}
function verificaRisorse(v,z,d){
 for(const id of M.risorseUsate(d)){const a=d.assets[id],p=D.percorso(v,path.join(directory(v,z,d.id),a.path)),st=fs.statSync(p);if(!st.isFile()||st.size!==a.size)throw Error('Risorsa mancante o cambiata: '+id);}
}
async function salva(v,z,documento,baseRevision,baseImpronta){
 const d=M.copia(documento);verifica(d,require('./citazioni-zaini').identita(v,z),d.id);
 if(!Number.isSafeInteger(baseRevision)||baseRevision<1||d.revision!==baseRevision)throw Error('Revisione di partenza non valida.');
 return scriviInEsclusiva(v,z,d.id,async()=>{
  const precedente=leggi(v,z,d.id),improntaPrecedente=impronta(precedente),corrente=file(v,z,d.id,FILE_CORRENTE);
  const primoSalvataggio=!fs.existsSync(corrente);
  const conflitto=()=>Error('La presentazione è cambiata: conserva la bozza e riapri l’ultima revisione.');
  if(precedente.revision!==baseRevision||baseImpronta!==undefined&&baseImpronta!==improntaPrecedente)throw conflitto();
  if(baseImpronta===undefined&&!primoSalvataggio){
   const storico=file(v,z,d.id,FILE_STORICO);
   if(fs.existsSync(storico)){
    // Per i chiamanti precedenti che inviano solo un numero, un ramo omonimo è ambiguo.
    let copia;try{copia=leggiJson(storico);}catch(_){throw conflitto();}
    if(copia.revision===baseRevision&&impronta(copia)!==improntaPrecedente)throw conflitto();
   }
  }
  verificaRisorse(v,z,d);if(baseRevision===Number.MAX_SAFE_INTEGER)throw Error('Revisione esaurita.');d.revision=baseRevision+1;
  // Gli editor precedenti ignorano il lucchetto. Il loro file rimane disponibile come recupero.
  if(primoSalvataggio)await A.writeAtomicAsync(file(v,z,d.id,ORIGINE),JSON.stringify(improntaPrecedente)+'\n');
  // Anche l'ultima copia valida resta recuperabile; un errore non altera il documento corrente.
  await A.writeAtomicAsync(file(v,z,d.id,PRECEDENTE),JSON.stringify(precedente,null,2)+'\n');
  await A.writeAtomicAsync(corrente,JSON.stringify(d,null,2)+'\n');return d;
 });
}
async function bozza(v,z,documento,baseRevision,sessione=randomUUID()){
 if(typeof sessione!=='string'||!ID.test(sessione))throw Error('Sessione di recupero non valida.');
 const d=M.copia(documento);verifica(d,require('./citazioni-zaini').identita(v,z),d.id);
 if(!Number.isSafeInteger(baseRevision)||d.revision!==baseRevision)throw Error('Revisione della bozza non valida.');
 // Gli editor precedenti scrivono tutti in _bozza.json. Ogni nuova sessione usa un file proprio.
 return accoda(v,z,d.id,async()=>{
  leggi(v,z,d.id);verificaRisorse(v,z,d);
  await A.writeAtomicAsync(file(v,z,d.id,'_bozza-'+sessione+'.json'),JSON.stringify({baseRevision,documento:d})+'\n');
  return {baseRevision};
 });
}
function leggiBozza(p,zainoId,id){
 const stat=fs.statSync(p);
 if(!stat.isFile()||stat.size>MAX+128)throw Error('File di recupero non valido.');
 const byte=fs.readFileSync(p),b=JSON.parse(byte);
 verifica(b.documento,zainoId,id);
 if(b.baseRevision!==b.documento.revision)throw Error('Bozza non valida.');
 return {byte,bozza:{baseRevision:b.baseRevision,documento:b.documento,data:stat.mtimeMs}};
}
function leggiBozze(v,z,id){
 const dir=directory(v,z,id),bozze=[],bozzeIlleggibili=new Set();let storica;
 if(!fs.existsSync(dir))return {bozze,bozzeIlleggibili};
 const zainoId=require('./citazioni-zaini').identita(v,z);
 for(const nome of fs.readdirSync(dir)){
  if(nome!==BOZZA_STORICA&&!NOME_BOZZA.test(nome))continue;
  try{
   const lettura=leggiBozza(file(v,z,id,nome),zainoId,id);
   if(nome===BOZZA_STORICA)storica=lettura;
   bozze.push(lettura.bozza);
  }catch(_){bozzeIlleggibili.add(nome);}
 }
 bozze.sort((a,b)=>b.data-a.data);
 return {bozze,bozzeIlleggibili,storica};
}
function aggiungiSalvataggioStorico(v,z,id,bozze,bozzeIlleggibili){
 if(!fs.existsSync(file(v,z,id,FILE_CORRENTE)))return;
 try{
  const storico=file(v,z,id,FILE_STORICO);
  if(!fs.existsSync(storico))return;
  const documento=verifica(leggiJson(storico),require('./citazioni-zaini').identita(v,z),id);
  let origine;
  try{
   const traccia=file(v,z,id,ORIGINE);
   if(fs.existsSync(traccia))origine=leggiJson(traccia);
  }catch(_){bozzeIlleggibili.add(ORIGINE);}
  if(origine===impronta(documento))return;
  bozze.push({baseRevision:documento.revision,documento,data:fs.statSync(storico).mtimeMs,daEditorPrecedente:true});
  bozze.sort((a,b)=>b.data-a.data);
 }catch(_){bozzeIlleggibili.add(FILE_STORICO);}
}
async function apri(v,z,id){
 return accoda(v,z,id,async()=>{
  const documento=leggi(v,z,id);
  const {bozze,bozzeIlleggibili,storica}=leggiBozze(v,z,id);
  aggiungiSalvataggioStorico(v,z,id,bozze,bozzeIlleggibili);
  let protezioneBozzaFallita=false;
  // Prima della separazione dei file, anche l'editor che scriveva in formato 3 usava _bozza.json.
  if(storica?.bozza.documento.schemaVersion>=3){
   try{
    const impronta=createHash('sha256').update(storica.byte).digest('hex');
    const nomeCopia='_bozza-storica-'+impronta+'.json',copia=file(v,z,id,nomeCopia);
    const intatta=fs.existsSync(copia)&&fs.statSync(copia).size===storica.byte.length&&fs.readFileSync(copia).equals(storica.byte);
    if(!intatta){
     await A.writeAtomicAsync(copia,storica.byte);
     bozzeIlleggibili.delete(nomeCopia);
    }
   }catch(_){protezioneBozzaFallita=true;}
  }
  return {documento,impronta:impronta(documento),bozze,bozzeIlleggibili:bozzeIlleggibili.size,protezioneBozzaFallita};
 });
}
function recupera(v,z,id){
 const {bozze,bozzeIlleggibili}=leggiBozze(v,z,id);
 aggiungiSalvataggioStorico(v,z,id,bozze,bozzeIlleggibili);
 const b=bozze[0];
 if(!b&&bozzeIlleggibili.size)throw Error('La bozza della presentazione non è leggibile.');
 return b?{baseRevision:b.baseRevision,documento:b.documento}:null;
}
function precedente(v,z,id){
 const p=file(v,z,id,PRECEDENTE);
 return verifica(leggiJson(fs.existsSync(p)?p:file(v,z,id,'_precedente.json')),require('./citazioni-zaini').identita(v,z),id);
}
function elimina(v,z,id,cestina){
 if(typeof cestina!=='function')throw Error('Cestino di sistema non disponibile.');
 const dir=directory(v,z,id);
 return scriviInEsclusiva(v,z,id,async()=>{leggi(v,z,id);D.verifica(dir,'scrittura');await cestina(dir);return {id};});
}
module.exports={elencoCompleto,CARTELLA,FILE_CORRENTE,FILE_STORICO,MAX,directory,directoryLucchetti,file,impronta,correnti,verifica,leggi,elenco,accoda,crea,apri,salva,bozza,recupera,precedente,elimina,verificaRisorse};
