'use strict';
const path=require('node:path'),os=require('node:os'),{createHash,randomUUID}=require('node:crypto');
const fs=require('./permessi-disco').fs;
const host=createHash('sha256').update(os.hostname()).digest('hex');
const MARCATORE=/^(\d+)-([a-f0-9]{64})-[a-f0-9-]{36}$/;

async function rimuoviVuota(cartella){
 try{await fs.promises.rmdir(cartella);}
 catch(e){if(!['ENOENT','ENOTEMPTY','EEXIST'].includes(e.code))throw e;}
}

async function libera(cartella,nome){
 // Il nome è esclusivo del proprietario. Non si rimuove il lucchetto di chi è subentrato.
 try{await fs.promises.unlink(path.join(cartella,nome));}
 catch(e){if(e.code!=='ENOENT')throw e;}
 await rimuoviVuota(cartella);
}

async function liberaAbbandonato(cartella){
 let nomi;
 try{nomi=await fs.promises.readdir(cartella);}
 catch(e){if(e.code==='ENOENT')return;throw e;}
 if(!nomi.length)return rimuoviVuota(cartella);
 const proprietario=nomi.length===1&&MARCATORE.exec(nomi[0]);
 if(!proprietario||proprietario[2]!==host)return;
 const pid=Number(proprietario[1]);
 if(!Number.isSafeInteger(pid)||pid<1||pid>0x7fffffff)return;
 try{process.kill(pid,0);}
 catch(e){if(e.code==='ESRCH')await libera(cartella,nomi[0]);}
}

async function esegui(presentazione,fn){
 // Il Cestino sposta la directory della presentazione, senza prendersi il lucchetto.
 const cartella=path.join(path.dirname(presentazione),'.salvataggio-'+path.basename(presentazione));
 const preparata=await fs.promises.mkdtemp(cartella+'-');
 const nome=process.pid+'-'+host+'-'+randomUUID();
 let acquisito=false;
 async function acquisisci(){
  try{await fs.promises.rename(preparata,cartella);return true;}
  catch(e){
   if(['EEXIST','ENOTEMPTY'].includes(e.code)||(e.code==='EPERM'&&fs.existsSync(cartella)))return false;
   throw e;
  }
 }
 try{
  await fs.promises.writeFile(path.join(preparata,nome),'',{flag:'wx',mode:0o600});
  // Una directory già popolata non può essere sostituita da un concorrente.
  acquisito=await acquisisci();
  if(!acquisito){await liberaAbbandonato(cartella);acquisito=await acquisisci();}
  if(!acquisito)throw Error('Un altro editor sta salvando questa presentazione. Riprova o riapri l’ultima revisione.');
  return await fn();
 }finally{
  if(acquisito)await libera(cartella,nome);
  else await fs.promises.rm(preparata,{recursive:true,force:true});
 }
}

module.exports={esegui};
