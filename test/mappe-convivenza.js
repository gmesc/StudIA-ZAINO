'use strict';
const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const { createHash } = require('node:crypto');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const M = require('../lib/mappe'), Z = require('../lib/zaini'), gruppi = require('../lib/gruppi-fonti');
const G = require('../App/assets/fonti/gruppi');
const corso = 'scienze';
const impronta = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// npm può girare da un archivio privo di Git. Nel cancelletto si carica anche
// l’intero modulo di main in un processo distinto, con le sue dipendenze storiche.
function editorStorico() {
  if (process.env.ZAINO_MAPPE_LETTORE_15) return require(process.env.ZAINO_MAPPE_LETTORE_15);
  return {
    apri(v,id,file) { return {mappa:JSON.parse(fs.readFileSync(path.join(M.dir(v,id),file),'utf8'))}; },
    salva(v,id,file,mappa) {
      const doc = {...mappa}; delete doc.file;
      require('../lib/appunti').writeAtomic(path.join(M.dir(v,id),file), JSON.stringify(doc,null,2)+'\n');
      return {file,mappa:{...doc,file}};
    }
  };
}

function processo(tipo,vault,file) {
  const api = tipo==='storico' ? editorStorico() : M;
  const lib=tipo==='storico' && process.env.ZAINO_MAPPE_LETTORE_15
    ? path.dirname(process.env.ZAINO_MAPPE_LETTORE_15) : path.resolve(__dirname,'../lib');
  const sicurezza=require(path.join(lib,'sicurezza-app')), disco=require(path.join(lib,'permessi-disco'));
  function comando(canale,fn) {
    const regole=sicurezza.privilegi(canale,{corso},{vault,userData:vault,temporanei:vault,appDir:path.join(lib,'../App')});
    return disco.esegui(regole,fn);
  }
  const apri = f => comando('mappe:apri',()=>api.apri(vault,corso,f));
  const aperta = apri(file);
  assert(aperta.mappa,aperta.error);
  const dir = M.dir(vault,corso), origine = path.join(dir,file);
  function sosta(pronto,via) {
    fs.writeFileSync(path.join(vault,pronto),'');
    const attesa = new Int32Array(new SharedArrayBuffer(4)), scade = Date.now()+15000;
    while (!fs.existsSync(path.join(vault,via))) {
      if (Date.now()>scade) throw Error('Attesa del banco scaduta');
      Atomics.wait(attesa,0,0,5);
    }
  }
  if (tipo!=='storico') {
    // La versione storica salva nell’ultimo istante, anche dopo una eventuale rilettura.
    for (const nome of ['unlinkSync','renameSync']) {
      const originale = fs[nome];
      fs[nome] = (p,...resto) => {
        if (p!==origine) return originale(p,...resto);
        if (tipo==='interrotto') { originale(p,...resto); process.exit(23); }
        sosta('sta-ritirando','continua');
        return originale(p,...resto);
      };
    }
    if (tipo==='rioccupato' || tipo==='sostituito') {
      const copia=fs.copyFileSync;
      fs.copyFileSync=(da,a,flags)=>{
        if(a===origine && tipo==='rioccupato') sosta('sta-ripristinando','continua-ripristino');
        const r=copia(da,a,flags);
        if(a===origine && tipo==='sostituito') sosta('sta-ripristinando','continua-ripristino');
        return r;
      };
    }
  }
  process.on('message',msg => {
    if (msg==='chiudi') return process.disconnect();
    if (msg.apri) return process.send(apri(msg.apri));
    const storico=msg==='secondo'?'Altra conferma dalla 1.5':'Lezione dalla 1.5';
    aperta.mappa.nodi[0].testo = tipo==='storico' ? storico : 'Lezione dalla nuova ZAINO';
    if (tipo!=='storico') aperta.mappa.vista.aspetto.pesoNodo=800;
    const r=comando('mappe:salva',()=>api.salva(vault,corso,file,aperta.mappa,undefined,aperta.impronta));
    process.send({...r,byte:r.file && impronta(path.join(dir,r.file))});
  });
  process.send('aperta');
}
function messaggio(p) { return once(p,'message',{signal:AbortSignal.timeout(18000)}).then(([r])=>r); }
function richiesta(p,m) { const risposta=messaggio(p);p.send(m);return risposta; }
function creaMappa(vault,titolo) {
  const r=M.salva(vault,corso,null,{titolo,nodi:[{id:'n1',testo:'Base '+titolo}]});
  assert(!r.error,r.error);return r;
}
function assegnaGruppo(vault,file) {
  const prima=gruppi.leggi(vault,corso,'mappe').stato;
  const stato=G.sposta(G.crea(prima,'lezione','Lezione'),file,'lezione');
  assert.equal(gruppi.salva(vault,corso,stato,'mappe').error,'');
}
function membri(vault,id=corso) { return gruppi.leggi(vault,id,'mappe').stato.gruppi[0].files; }
async function salvataggi(vault,tipo) {
  const iniziale=creaMappa(vault,'Stagioni');assegnaGruppo(vault,iniziale.file);
  const figli=[];
  async function avvia(tipo) {
    const p=fork(__filename,[tipo,vault,iniziale.file],{stdio:['ignore','ignore','inherit','ipc']});
    figli.push({p,uscita:once(p,'exit')});assert.equal(await messaggio(p),'aperta');return p;
  }
  try {
    const a=await avvia(tipo);
    if (tipo==='interrotto') {
      a.send('salva');assert.equal((await figli[0].uscita)[0],23);
      const v2=M.elenco(vault,corso).mappe.find(x=>x.file==='Stagioni..v2.json');
      assert(v2);
      assert(membri(vault).includes(v2.file),'La mappa spostata ha perso il gruppo dopo l’interruzione.');
      return;
    }
    const b=await avvia('storico');
    const moderno=richiesta(a,'salva');
    const scadenza=Date.now()+12000;
    while (!fs.existsSync(path.join(vault,'sta-ritirando'))) {
      assert(Date.now()<scadenza,'La conversione non ha raggiunto il ritiro del nome v1.');
      await new Promise(r=>setTimeout(r,10));
    }
    const storico=await richiesta(b,'salva');assert(!storico.error,storico.error);
    fs.writeFileSync(path.join(vault,'continua'),'');
    let ultima=storico;
    const doppiaConferma=tipo==='rioccupato' || tipo==='sostituito';
    if(doppiaConferma){
      let finito=false;
      moderno.then(()=>{finito=true;},()=>{finito=true;});
      while(!finito && !fs.existsSync(path.join(vault,'sta-ripristinando'))){
        assert(Date.now()<scadenza,'Il recupero non ha raggiunto il vecchio nome.');
        await new Promise(r=>setTimeout(r,5));
      }
      assert(!finito,'La prima conferma storica non è stata recuperata.');
      ultima=await richiesta(b,'secondo');assert(!ultima.error,ultima.error);
      fs.writeFileSync(path.join(vault,'continua-ripristino'),'');
    }
    const nuovo=await moderno;assert(!nuovo.error,nuovo.error);
    const vecchia=await richiesta(b,{apri:storico.file});
    assert(vecchia.mappa,'La 1.5 ha confermato «'+storico.file+'», che non si riapre: '+vecchia.error);
    const attuale=await richiesta(a,{apri:nuovo.file});
    assert.equal(vecchia.mappa.nodi[0].testo,ultima.mappa.nodi[0].testo);
    assert.equal(attuale.mappa.nodi[0].testo,'Lezione dalla nuova ZAINO');
    assert.equal(attuale.mappa.vista.aspetto.pesoNodo,800);
    for (const r of [ultima,nuovo]) assert.equal(impronta(path.join(M.dir(vault,corso),r.file)),r.byte);
    const attesi=[storico.file,nuovo.file];
    if(doppiaConferma){
      const recupero=M.elenco(vault,corso).mappe.find(m=>!attesi.includes(m.file));
      assert(recupero);assert(nuovo.avviso.includes(recupero.file));attesi.push(recupero.file);
      assert.equal(impronta(path.join(M.dir(vault,corso),recupero.file)),storico.byte);
      assert.equal((await richiesta(a,{apri:recupero.file})).mappa.nodi[0].testo,'Lezione dalla 1.5');
    }
    assert.deepEqual(new Set(membri(vault)),new Set(attesi));
    console.log('✓ PID '+b.pid+' (1.5) e '+a.pid+' (nuova) hanno riaperto '+storico.file+' e '+nuovo.file+' con gli esatti byte confermati e il gruppo atteso.');
  } finally {
    fs.writeFileSync(path.join(vault,'continua'),'');
    fs.writeFileSync(path.join(vault,'continua-ripristino'),'');
    for (const {p} of figli) if (p.connected) p.send('chiudi');
    await Promise.all(figli.map(f=>f.uscita));
  }
}

async function rinominaEditor(vault,fase) {
  const a=creaMappa(vault,'A'),b=creaMappa(vault,'B');
  const modello = r=>({file:r.file,titolo:r.mappa.titolo,doc:r.mappa,grafo:r.mappa,baseImpronta:r.impronta,corso,rev:0});
  const MAPPA={mia:modello(a)}, attesa=Promise.withResolvers(), raggiunta=Promise.withResolvers(), chiamate=[];
  const ctx=vm.createContext({MAPPA,mappaMie:()=>true,mappeApi:()=>({
    async rinomina(id,file,titolo,base) {
      chiamate.push(file);
      if(fase==='risposta'){raggiunta.resolve();await attesa.promise;}
      return M.rinomina(vault,id,file,titolo,base);
    }}),modoAttivo:()=> 'corso',corsoAttivo:()=>corso,mappaFlush:async()=>{},
    async askText(){if(fase==='dialogo'){raggiunta.resolve();await attesa.promise;}return 'Titolo nuovo';},
    mappaCaricaElenco:async()=>{},mappaSincronizzaComandi(){},mappaAmbiti(){},mappaSegna(){},toast(){},console});
  const html=fs.readFileSync(path.join(__dirname,'../App/StudIA.html'),'utf8');
  const inizio=html.indexOf('function mappaRinominaMappa(');assert(inizio>=0);
  vm.runInContext(html.slice(inizio,html.indexOf('\n}',inizio)+2),ctx);
  const conclusa=ctx.mappaRinominaMappa();
  await raggiunta.promise;
  MAPPA.mia=modello(b);
  attesa.resolve();await conclusa;await new Promise(r=>setImmediate(r));
  assert.equal(MAPPA.mia.file,b.file,'La rinomina di A è entrata nell’editor di B ('+fase+').');
  assert(!chiamate.includes(b.file),'Il comando per A ha rinominato B.');
  MAPPA.mia.grafo.nodi[0].testo='Modifica di B';
  const esito=M.salva(vault,corso,MAPPA.mia.file,MAPPA.mia.grafo,undefined,MAPPA.mia.baseImpronta);
  assert(!esito.error,esito.error);
  assert.equal(M.apri(vault,corso,b.file).mappa.nodi[0].testo,'Modifica di B');
  const nomeA=chiamate.includes(a.file)?'Titolo nuovo.json':a.file;
  assert.equal(M.apri(vault,corso,nomeA).mappa.nodi[0].testo,'Base A');
}
async function rinominaZaino(vault) {
  const m=creaMappa(vault,'Luce'),altra=creaMappa(vault,'Brutta copia');
  assegnaGruppo(vault,m.file);
  const operazione=Promise.withResolvers();
  const inCorso=M.rimuovi(vault,corso,altra.file,{cestina:async p=>{await operazione.promise;fs.unlinkSync(p);}});
  let r=Z.rinomina(vault,corso,'Fisica');
  operazione.resolve();
  const cestinata=await inCorso;
  if (r.error) r=Z.rinomina(vault,corso,'Fisica');
  assert(!r.error,r.error);
  const aperta=M.apri(vault,r.id,m.file);
  assert(aperta.mappa,aperta.error);
  const dopo=M.salva(vault,r.id,m.file,aperta.mappa,undefined,aperta.impronta);
  assert(!dopo.error,'Lo zaino rinominato è rimasto bloccato: '+dopo.error);
  assert(cestinata,'Lo spostamento ha interrotto il Cestino.');
  assert.deepEqual(membri(vault,r.id),[m.file]);
}
async function spostamentoStorico(vault) {
  const m=creaMappa(vault,'Materia'),altra=creaMappa(vault,'Da cestinare');
  assegnaGruppo(vault,m.file);
  const attesa=Promise.withResolvers();
  const inCorso=M.rimuovi(vault,corso,altra.file,{cestina:async p=>{await attesa.promise;fs.unlinkSync(p);}});
  const nuovo='fisica';
  if (process.env.ZAINO_MAPPE_LETTORE_15) {
    const storica=require(path.join(path.dirname(process.env.ZAINO_MAPPE_LETTORE_15),'zaini.js'));
    assert.equal(storica.rinomina(vault,corso,'Fisica').id,nuovo);
  } else fs.renameSync(Z.cartella(vault,corso),Z.cartella(vault,nuovo));
  attesa.resolve();assert.equal(await inCorso,false);
  const aperta=M.apri(vault,nuovo,m.file);
  const dopo=M.salva(vault,nuovo,m.file,aperta.mappa,undefined,aperta.impronta);
  assert(!dopo.error,'Il lucchetto spostato dal vecchio programma blocca il nuovo zaino: '+dopo.error);
  assert(M.apri(vault,nuovo,altra.file).mappa);
  assert.deepEqual(membri(vault,nuovo),[m.file]);
}
async function prove() {
  let rossi=0;
  for (const [nome,fn] of [['convivenza',v=>salvataggi(v,'nuovo')],['nome rioccupato dalla 1.5',v=>salvataggi(v,'rioccupato')],
    ['altra revisione durante il ripristino',v=>salvataggi(v,'sostituito')],['gruppo dopo arresto',v=>salvataggi(v,'interrotto')],
    ['rinomina durante il dialogo',v=>rinominaEditor(v,'dialogo')],['rinomina durante la risposta',v=>rinominaEditor(v,'risposta')],
    ['rinomina zaino',rinominaZaino],['zaino spostato dalla 1.5',spostamentoStorico]]) {
    const vault=fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'mappe-convivenza-')));
    try { assert.equal(Z.crea(vault,'Scienze').id,corso);await fn(vault);console.log('✓ '+nome); }
    catch(e){rossi++;console.error('✗ '+nome+' — '+e.message);}
    finally{fs.rmSync(vault,{recursive:true,force:true});}
  }
  assert.equal(rossi,0,'Controlli falliti');
}
if(process.send) processo(...process.argv.slice(2)); else prove().catch(e=>{console.error(e);process.exitCode=1;});
