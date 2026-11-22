'use strict';
const path=require('node:path');
const disco=require('./permessi-disco'),fs=disco.fs;
const sfondi=require('../App/assets/interfaccia/sfondi');
const lucchetto=require('./lucchetto-scrittura');
function cartella(vault){
 if(!vault)throw Error('Apri un vault per usare gli sfondi condivisi.');
 return disco.percorso(vault,path.join(vault,'SFONDI'));
}
function ammesso(nome){
 return typeof nome==='string'&&!nome.startsWith('.')&&!/[<>:"/\\|?*\x00-\x1f]/.test(nome)&&/\.(png|webp)$/i.test(nome);
}
function elenco(vault){
 const dir=cartella(vault);
 let voci;
 try{voci=fs.readdirSync(dir,{withFileTypes:true});}
 catch(e){if(e.code==='ENOENT')return [];throw e;}
 return voci.filter(e=>e.isFile()&&ammesso(e.name)).map(e=>e.name).sort((a,b)=>a.localeCompare(b,'it',{numeric:true}));
}
function leggi(vault,nome){
 if(!ammesso(nome))throw Error('Nome dello sfondo non valido.');
 const dir=cartella(vault),file=disco.percorso(dir,path.join(dir,nome));
 if(fs.statSync(file).size>sfondi.LIMITE)throw Error('Lo sfondo nella raccolta supera 2 MiB.');
 const mime=path.extname(nome).slice(1).toLowerCase(),bytes=fs.readFileSync(file);
 return sfondi.esigiDati('data:image/'+mime+';base64,'+bytes.toString('base64'));
}
async function salva(vault,s){
 sfondi.esigi(s);
 const dir=cartella(vault),[tipo,dati]=s.dati.split(','),estensione=tipo.includes('/png')?'.png':'.webp';
 const richiesta=s.nome.trim().replace(/\.(svg|png|jpe?g|webp)$/i,'').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-');
 const base=Array.from(richiesta.replace(/^[.\s]+|[.\s]+$/g,'')||'Sfondo').slice(0,45).join('');
 const bytes=Buffer.from(dati,'base64');
 // Scelta del nome e pubblicazione condividono lo stesso lucchetto per tutti i profili del vault.
 return lucchetto.esegui(dir,'.importazione',async()=>{
  for(let i=1;;i++){
   const nome=base+(i===1?'':' ('+i+')')+estensione,file=disco.percorso(dir,path.join(dir,nome));
   if(!fs.existsSync(file)){
    await require('./appunti').writeAtomicAsync(file,bytes);
    return nome;
   }
   const st=fs.statSync(file);
   if(st.isFile()&&st.size===bytes.length&&fs.readFileSync(file).equals(bytes))return nome;
  }
 },{attesaMs:10000,occupato:'La raccolta degli sfondi è occupata. Riprova.'});
}
module.exports={elenco,leggi,salva};
