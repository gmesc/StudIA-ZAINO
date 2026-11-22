'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createHash}=require('node:crypto');
const {fileURLToPath}=require('node:url');
const P=require('../lib/presentazioni'),Z=require('../lib/zaini'),M=require('../App/assets/presentazioni/modello');
const A=require('../App/assets/presentazioni/reveal-adapter'),{png}=require('./fixtures/presentazioni');

async function caso(daVault,alberoStorico,interrompi=false){
 const root=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'zaino-cestino-presenta-')));
 try{
  const v=path.join(root,'vault'),z='scienze';
  Z.crea(v,'Scienze');
  const d=M.crea(require('../lib/citazioni-zaini').identita(v,z,true),'Presentazione già migrata',require('node:crypto').randomUUID);
  const dir=path.join(P.directory(v,z),d.id),slideId=d.stacks[0].slides[0].id;
  let corrente=M.applica({...d,revision:1},{tipo:'inserisciBlocco',slideId,block:{type:'text',slot:'body',markdown:'Guida'}});
  const blockId=corrente.stacks[0].slides[0].blocks.find(b=>b.type==='text').id;
  corrente=M.applica(corrente,{tipo:'testoInLinea',slideId,blockId,richText:A.testoDaMarkdown('[guida](https://example.org "Titolo guida")')});
  const sha256=createHash('sha256').update(png).digest('hex'),assetId='a_'+sha256;
  const asset={kind:'image',path:'assets/'+sha256+'.png',mimeType:'image/png',sha256,size:png.length,source:{kind:'file',id:'immagine.png',title:'Immagine'}};
  corrente={...M.applica(corrente,{tipo:'inserisciBlocco',slideId,assetId,asset,
   block:{type:'image',slot:'media',assetId,alt:'Immagine'}}),revision:2};
  fs.mkdirSync(path.join(dir,'assets'),{recursive:true});
  fs.writeFileSync(path.join(dir,asset.path),png);
  const storico={...d,revision:1},bozza={...corrente,title:'Modifica da recuperare'};
  fs.writeFileSync(path.join(dir,'presentazione.json'),JSON.stringify(storico));
  fs.writeFileSync(path.join(dir,'_origine-presentazione.json'),JSON.stringify(P.impronta(storico)));
  const byte=Buffer.from(JSON.stringify(corrente));
  fs.writeFileSync(path.join(dir,P.FILE_CORRENTE),byte);
  fs.writeFileSync(path.join(dir,'_precedente-salvata.json'),JSON.stringify(storico));
  fs.writeFileSync(path.join(dir,'_bozza.json'),JSON.stringify({baseRevision:2,documento:bozza}));
  let verificaVista;
  if(!daVault){
   let rispondi;
   const session={protocol:{handle:(_schema,fn)=>{rispondi=fn;}}};
   const net={fetch:async url=>new Response(fs.readFileSync(fileURLToPath(url)))};
   const vista=require('../lib/presentazioni-vista').crea({session,net,v,z,id:d.id});
   const url=vista.compila(corrente).html.match(/presenta:\/\/[^"]+\/assets\/[^"]+/)[0];
   verificaVista=async()=>assert.deepEqual(Buffer.from(await (await rispondi({url})).arrayBuffer()),png);
   await verificaVista();
  }
  let duranteReplica=false;
  const copy=fs.promises.copyFile;
  fs.promises.copyFile=async(src,dest,flags)=>{
   if(!duranteReplica&&dest.includes('/.presenta-tmp-')){
    duranteReplica=true;
    await assert.rejects(fs.promises.rename(dir,path.join(root,'cestino-anticipato')),{code:'ENOENT'});
    assert.deepEqual(P.leggi(v,z,d.id),corrente);
    if(interrompi)throw Error('Disco pieno durante la replica');
   }
   return copy(src,dest,flags);
  };
  try{
   if(daVault)assert.deepEqual(await P.proteggiVault(v),[]);
   else assert.equal((await P.apri(v,z,d.id)).replicaStoricaIncompleta,interrompi);
  }finally{fs.promises.copyFile=copy;}
  assert(duranteReplica);
  if(interrompi){
   assert(!fs.existsSync(dir),'la replica incompleta non viene pubblicata');
   assert.deepEqual(P.leggi(v,z,d.id),corrente);
   assert.deepEqual(await P.proteggiVault(v),[]);
   assert(fs.existsSync(path.join(dir,P.FILE_STORICO)));
  }
  // L’editor storico conosce ancora la cartella originale, anche se ha già iniziato a cestinarla.
  const cestinoStorico=p=>fs.promises.rename(p,path.join(root,'cestino-storico'));
  if(alberoStorico)await require(path.join(alberoStorico,'lib/presentazioni')).elimina(v,z,d.id,cestinoStorico);
  else await cestinoStorico(dir);
  assert.deepEqual(P.leggi(v,z,d.id),corrente);
  assert.deepEqual(fs.readFileSync(P.file(v,z,d.id)),byte);
  assert.deepEqual(fs.readFileSync(path.join(P.directory(v,z,d.id),asset.path)),png);
  if(verificaVista)await verificaVista();
  assert.equal((await P.apri(v,z,d.id)).bozze[0]?.documento.title,bozza.title);
  assert.equal(P.precedente(v,z,d.id).title,storico.title);
  const attuale=P.directory(v,z,d.id),cestino=path.join(root,'cestino-attuale');
  await P.elimina(v,z,d.id,p=>fs.promises.rename(p,cestino));
  await fs.promises.rename(path.join(root,'cestino-storico'),dir);
  assert(fs.existsSync(path.join(dir,P.FILE_STORICO)));
  assert.deepEqual(P.elenco(v,z),[],'la copia storica non ricompare dopo la cestinazione aggiornata');
  assert.deepEqual(P.archivi(path.join(v,'Zaini',z)).correnti,[]);
  assert.throws(()=>P.leggi(v,z,d.id),/ENOENT/);
  await fs.promises.rename(cestino,attuale);
  assert.deepEqual(P.leggi(v,z,d.id),corrente);
  assert.deepEqual(fs.readFileSync(path.join(attuale,asset.path)),png);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
}
async function prova(alberoStorico){await caso(true,alberoStorico);await caso(false,alberoStorico);await caso(false,alberoStorico,true);}
if(require.main===module)prova(process.argv[2]).then(()=>console.log('✓ Il Cestino storico lascia documento, media, bozza e revisione precedente in PRESENTA.')).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={prova};
