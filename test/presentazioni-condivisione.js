'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {EventEmitter}=require('node:events'),{pathToFileURL}=require('node:url');
const P=require('../lib/presentazioni');

async function prova(){
 const radice=fs.mkdtempSync(path.join(os.tmpdir(),'presenta-impronta-'));
 try{
  const v=path.join(radice,'vault'),dest=path.join(radice,'html'),z='scienze';
  fs.mkdirSync(dest);require('../lib/zaini').crea(v,'Scienze');
  const doc=await P.crea(v,z,'Contenuto aperto'),aperto=await P.apri(v,z,doc.id);
  const altro={...doc,title:'Contenuto diverso'},file=P.file(v,z,doc.id);
  const sostituisci=d=>fs.writeFileSync(file,JSON.stringify(d));
  const finestre=[],appDir=path.resolve(__dirname,'../App'),win=new EventEmitter(),screen=new EventEmitter();
  const schermo={id:1};screen.getAllDisplays=()=>[schermo];screen.getDisplayMatching=()=>schermo;
  let gestore,dialoghi=0,alDialogo=()=>{},alCaricamento=()=>{};
  win.isDestroyed=()=>false;win.getBounds=()=>({});
  win.webContents=Object.assign(new EventEmitter(),{mainFrame:{url:pathToFileURL(path.join(appDir,'StudIA.html')).href},
   ipc:{handle:(_k,fn)=>{gestore=fn;}},send(){}});
  class Finestra extends EventEmitter{
   constructor(){
    super();finestre.push(this);this.visite=0;this.chiusa=false;
    this.webContents=Object.assign(new EventEmitter(),{ipc:{handle(){}},setWindowOpenHandler(){},
     session:{protocol:{handle(){}},setPermissionRequestHandler(){},setPermissionCheckHandler(){},webRequest:{onBeforeRequest(){}}}});
   }
   async loadFile(){alCaricamento();}
   getBounds(){return {};}
   show(){this.visite++;}
   focus(){}
   close(){this.chiusa=true;this.emit('closed');}
   isDestroyed(){return this.chiusa;}
   setFullScreen(){}
  }
  require('../lib/presentazioni-ipc').installa({win,screen,BrowserWindow:Finestra,appDir,vaultDir:()=>v,
   dialog:{async showOpenDialog(){dialoghi++;alDialogo();return {canceled:false,filePaths:[dest]};}}});
  const invoca=(azione,campi={})=>gestore({sender:win.webContents,senderFrame:win.webContents.mainFrame},
   {azione,corso:z,id:doc.id,baseRevision:doc.revision,baseImpronta:aperto.impronta,...campi});
  const rifiutata=async promessa=>{const r=await promessa;assert.equal(r.ok,false);assert.match(r.error,/presentazione è cambiata/);};
  sostituisci(altro);
  for(const azione of ['esporta','presenta'])await rifiutata(invoca(azione));
  sostituisci(doc);
  for(const azione of ['esporta','presenta']){
   await rifiutata(invoca(azione,{baseImpronta:undefined}));
   await rifiutata(invoca(azione,{baseRevision:doc.revision+1}));
  }
  assert.equal(dialoghi,0);assert.equal(finestre.length,0);
  alDialogo=()=>sostituisci(altro);await rifiutata(invoca('esporta'));
  assert.equal(dialoghi,1);assert.deepEqual(fs.readdirSync(dest),[]);

  sostituisci(doc);alCaricamento=()=>sostituisci(altro);
  await rifiutata(invoca('presenta'));assert.equal(finestre[0].visite,0);assert(finestre[0].chiusa);
  sostituisci(doc);alCaricamento=()=>{};
  const avvio=await invoca('presenta');assert(avvio.ok,avvio.error);
  const sessionId=avvio.regia.stato.sessionId,pubblica=finestre[1];
  const riuso=await invoca('presenta');assert(riuso.ok,riuso.error);
  assert.equal(riuso.regia.stato.sessionId,sessionId);assert.equal(pubblica.visite,2);
  sostituisci(altro);await rifiutata(invoca('presenta'));
  assert.equal(finestre.length,2);assert.equal(pubblica.visite,2);assert.equal(pubblica.chiusa,false);
  const riaperto=await P.apri(v,z,doc.id);
  const nuova=await invoca('presenta',{baseImpronta:riaperto.impronta});assert(nuova.ok,nuova.error);
  assert.notEqual(nuova.regia.stato.sessionId,sessionId);assert(pubblica.chiusa);
  alDialogo=()=>{};
  const esportato=await invoca('esporta',{baseImpronta:riaperto.impronta});assert(esportato.ok,esportato.error);
  assert(fs.readFileSync(path.join(esportato.cartella,'index.html'),'utf8').includes('<title>Contenuto diverso</title>'));
 }finally{fs.rmSync(radice,{recursive:true,force:true});}
}
module.exports=prova;
if(require.main===module)prova().then(()=>console.log('✓ Impronta del documento aperto verificata in HTML e proiezione.')).catch(e=>{console.error(e);process.exitCode=1;});
