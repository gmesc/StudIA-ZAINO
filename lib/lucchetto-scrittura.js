'use strict';
const path=require('node:path'),proprietario=require('./proprietario-lucchetto');
const fs=require('./permessi-disco').fs;
const attendi=require('node:timers/promises').setTimeout;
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
 if(nomi.length===1&&proprietario.terminato(nomi[0]))await libera(cartella,nomi[0]);
}

async function esegui(radice,chiave,fn,{occupato,attesaMs=0}){
 await fs.promises.mkdir(radice,{recursive:true,mode:0o700});
 const cartella=path.join(radice,chiave);
 const preparata=await fs.promises.mkdtemp(path.join(radice,'.'+chiave+'-'));
 const nome=proprietario.nome();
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
  const scadenza=performance.now()+attesaMs;
  acquisito=await acquisisci();
  while(!acquisito){
   await liberaAbbandonato(cartella);
   acquisito=await acquisisci();
   if(acquisito)break;
   const residuo=scadenza-performance.now();
   if(residuo<=0)throw Error(occupato);
   await attendi(Math.min(40,residuo));
  }
  return await fn();
 }finally{
  if(acquisito)await libera(cartella,nome);
  else await fs.promises.rm(preparata,{recursive:true,force:true});
 }
}

module.exports={esegui};
