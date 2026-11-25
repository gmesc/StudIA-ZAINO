'use strict';
// Esemplare di prova: i provider sono simulati prima di caricare il main.
// Nessuna variabile d'ambiente o opzione di produzione abilita questi adattatori.
const provider = require('../lib/chat-provider');
const fs = require('fs'), path = require('path');
const {app,dialog}=require('electron');
dialog.showSaveDialog=async()=>{
 try{return JSON.parse(fs.readFileSync(path.join(app.getPath('userData'),'dialogo-salvataggio.json'),'utf8'));}
 catch(_){return {canceled:true};}
};
app.on('web-contents-created',(_,contents)=>contents.once('did-finish-load',()=>{
 const p=contents.getLastWebPreferences();
 fs.appendFileSync(path.join(app.getPath('userData'),'finestre-sicurezza.jsonl'),JSON.stringify({sandbox:p.sandbox,contextIsolation:p.contextIsolation,nodeIntegration:p.nodeIntegration,preload:p.preload})+'\n');
}));
const registra = (nome, dati) => fs.appendFileSync(path.join(app.getPath('userData'), nome), JSON.stringify(dati) + '\n');
// Conta il lavoro reale solo durante la prova dell’autosalvataggio, senza cronometri fragili.
const fonti=require('../lib/fonti-ai'),sincronizza=fonti.sincronizza;
fonti.sincronizza=(...args)=>{if(fs.existsSync(path.join(app.getPath('userData'),'misura-scansioni')))registra('scansioni.jsonl',{zaino:args[1]});return sincronizza(...args);};
// Il disco rallentato è confinato al profilo sintetico del runner.
const appunti=require('../lib/appunti'),salvaReale=appunti.saveAsync;
appunti.saveAsync=async(...args)=>{
 const marker=path.join(app.getPath('userData'),'appunti-salvataggio-lento');
 const trattenuto=path.join(app.getPath('userData'),'appunti-salvataggio-trattenuto');
 const rallentato=fs.existsSync(marker);
 if(rallentato){
  registra('appunti-salvataggi.jsonl',{fase:'inizio',file:args[2]});
  // Il driver può tenere aperta la scrittura finché ha osservato input e fotogramma.
  if(fs.existsSync(trattenuto)){
   const scadenza=Date.now()+15000;
   while(fs.existsSync(trattenuto)){
    if(Date.now()>=scadenza)throw Error('La prova non ha rilasciato il salvataggio trattenuto.');
    await new Promise(r=>setTimeout(r,20));
   }
  }else await new Promise(r=>setTimeout(r,1000));
 }
 const r=await salvaReale(...args);
 if(rallentato)registra('appunti-salvataggi.jsonl',{fase:'fine',file:args[2]});
 return r;
};
const pianoSchede=require('../App/assets/chat/schede-piano'),tariffaReale=pianoSchede.tariffa;
pianoSchede.tariffa=(provider,model)=>model==='modello-locale-di-prova'?{input:.30,output:2.50,verifiedAt:'simulata nella prova'}:tariffaReale(provider,model);
provider.modelli = async () => [{id:'modello-locale-di-prova',nome:'Modello locale di prova'}];
provider.rispondi = async ({messages,signal,system}) => {
  const ultimo=messages.at(-1).content;
  registra('chat-requests.jsonl', { messages, system });
  let strutturata;try{strutturata=JSON.parse(messages[0].content);}catch(_){}
  if(strutturata?.candidati)return {text:JSON.stringify({groups:[]})};
  if(strutturata?.porzioni?.some(p=>p.text.includes('CONTENUTO_INTERO'))){
   await new Promise((resolve,reject)=>{const timer=setTimeout(resolve,250);const stop=()=>{clearTimeout(timer);reject(Error('Analisi interrotta nella prova'));};if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});});
   const n=system.match(/Questa è la parte (\d+)/)?.[1]||'1';
   return {text:JSON.stringify({items:[{title:'Parte didattica '+n,text:'Contenuto specifico della parte '+n,refs:[strutturata.porzioni.at(-1).chunkId]}]})};
  }
  if(strutturata?.porzioni)return {text:JSON.stringify({items:[{title:'Energia cellulare',text:'La fonte descrive energia e cellule.\n- Concetti: energia.\n- Prerequisiti: cellule.\nEsempi: ATP.',refs:[strutturata.porzioni[0].chunkId]}]})};
  if(strutturata?.proofs && strutturata.topic)return {text:JSON.stringify({question:'Quale processo converte la luce?',answer:'La fotosintesi.',rubric:['Nomina la fotosintesi.'],hint:'Pensa alle piante.',refs:[strutturata.proofs[0].chunkId]})};
  if(strutturata?.expected)return {text:JSON.stringify({correct:['Hai nominato la fotosintesi.'],missing:[],contradictory:[],summary:'Il tentativo è coerente con la fonte.',assessable:true})};
  if(ultimo.startsWith('Risposta lenta')) await new Promise((resolve,reject)=>{
    const timer=setTimeout(resolve,10000);
    const cancel=()=>{clearTimeout(timer);reject(new Error('Risposta interrotta.'));};
    if(signal.aborted)cancel();else signal.addEventListener('abort',cancel,{once:true});
  });
  if(ultimo.startsWith('Prova citazione')) return {text:'Il passaggio citato è `[MATERIALI/PDF/01 Botanica.pdf, p. 1]`. Seconda pagina `[MATERIALI/PDF/01 Botanica.pdf, p. 2]`. Alias inventato [S999].'};
  return {text:'La **fotosintesi** permette alle piante di trasformare la luce solare in energia chimica. La clorofilla assorbe energia luminosa.\n\nQuale parte di questo passaggio vuoi approfondire?'};
};
// Il click TTS attraversa il ponte reale; l'adattatore produce audio silenzioso
// e registra il testo, senza chiamare servizi vocali o suonare durante la prova.
const voce = require('../lib/voce');
voce.elenco = () => [{nome:'Alice',lingua:'it-IT'}];
voce.rendi = async (testo, nome, opts) => {
  registra('voce-requests.jsonl', { testo, nome });
  const wav = Buffer.alloc(16044);
  wav.write('RIFF'); wav.writeUInt32LE(wav.length-8,4); wav.write('WAVEfmt ',8);
  wav.writeUInt32LE(16,16); wav.writeUInt16LE(1,20); wav.writeUInt16LE(1,22);
  wav.writeUInt32LE(8000,24); wav.writeUInt32LE(16000,28); wav.writeUInt16LE(2,32); wav.writeUInt16LE(16,34);
  wav.write('data',36); wav.writeUInt32LE(wav.length-44,40); fs.writeFileSync(opts.file,wav);
  return {ok:true,file:opts.file};
};
// I clic dei download passano dall’IPC reale, con pesi simulati e nessuna rete.
require('../lib/rag-modello').installa=async(_dir,{modalita,signal,progress})=>{
  registra('rag-downloads.jsonl',{modalita});progress({phase:'download',bytes:1,total:10});
  await new Promise((resolve,reject)=>{
    const done=()=>{signal.removeEventListener('abort',stop);resolve();};
    const timer=setTimeout(done,1200);
    const stop=()=>{clearTimeout(timer);reject(Error('Download interrotto.'));};
    if(signal.aborted)stop();else signal.addEventListener('abort',stop,{once:true});
  });
  throw Error('Download simulato nella prova UI.');
};
const fetchReale=global.fetch;
// Solo il collaudo esplicito dei dizionari può leggere gli URL fissati nel catalogo.
global.fetch=async(url,opt)=>{
 if(process.env.STUDIA_DIZIONARI_RETE==='1'&&require('../lib/dizionari-catalogo.json').some(d=>d.files.some(f=>url==='https://raw.githubusercontent.com/wooorm/dictionaries/'+d.rev+'/dictionaries/'+d.id+'/'+f.nome)))return fetchReale(url,opt);
 throw new Error('Rete disabilitata nella prova UI.');
};
// Solo la prova dell’indice crea questo marcatore nel profilo temporaneo: il resto
// delle prove continua a usare lo stato reale del modello, compreso il download.
const runtime=require('../lib/rag-runtime'),creaRuntime=runtime.crea;
runtime.crea=dir=>{
 const real=creaRuntime(dir),finto=()=>fs.existsSync(path.join(app.getPath('userData'),'rag-runtime-finto'));
 return {...real,ready:()=>finto()||real.ready(),embed:async(text,opts)=>{
  if(!finto())return real.embed(text,opts);
  await new Promise(resolve=>setTimeout(resolve,100));if(opts.signal?.aborted)throw Error('Indicizzazione interrotta.');
  const indice=text.match(/^Parte didattica (\d+)/),vector=Array(768).fill(0);vector[indice?Number(indice[1])%768:0]=1;return {vector};
 }};
};
require('./sicurezza-adattatore');
require('../main');
