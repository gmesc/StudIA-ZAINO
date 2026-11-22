'use strict';
const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const { createHash } = require('node:crypto');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const M = require('../lib/mappe'), Z = require('../lib/zaini'), gruppi = require('../lib/gruppi-fonti');
const G = require('../App/assets/fonti/gruppi');
const corso = 'scienze';
const fotoProva = '1a2b3c4d5e';
const impronta = file => createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// npm può girare da un archivio privo di Git. Nel cancelletto si carica anche
// l’intero modulo di main in un processo distinto, con le sue dipendenze storiche.
function editorStorico() {
  if (process.env.ZAINO_MAPPE_LETTORE_15) return require(process.env.ZAINO_MAPPE_LETTORE_15);
  return {
    apri(v,id,file) { return {mappa:JSON.parse(fs.readFileSync(path.join(M.dir(v,id),file),'utf8'))}; },
    salva(v,id,file,mappa) {
      const doc = {...mappa,formato:1}; delete doc.file;
      const dir=M.dir(v,id);
      fs.mkdirSync(dir,{recursive:true});
      file=file || doc.titolo+'.json';
      require('../lib/appunti').writeAtomic(path.join(dir,file), JSON.stringify(doc,null,2)+'\n');
      return {file,mappa:{...doc,file}};
    }
  };
}

function processo(tipo,vault,file) {
  const vecchia=tipo==='storico' || tipo==='crea-storica', crea=tipo.startsWith('crea-');
  const api = vecchia ? editorStorico() : M;
  const lib=vecchia && process.env.ZAINO_MAPPE_LETTORE_15
    ? path.dirname(process.env.ZAINO_MAPPE_LETTORE_15) : path.resolve(__dirname,'../lib');
  const sicurezza=require(path.join(lib,'sicurezza-app')), disco=require(path.join(lib,'permessi-disco'));
  function comando(canale,fn) {
    const regole=sicurezza.privilegi(canale,{corso},{vault,userData:vault,temporanei:vault,appDir:path.join(lib,'../App')});
    return disco.esegui(regole,fn);
  }
  const apri = f => comando('mappe:apri',()=>api.apri(vault,corso,f));
  const dir = M.dir(vault,corso), origine = path.join(dir,file);
  function sosta(pronto,via) {
    fs.writeFileSync(path.join(vault,pronto),'');
    const attesa = new Int32Array(new SharedArrayBuffer(4)), scade = Date.now()+15000;
    while (!fs.existsSync(path.join(vault,via))) {
      if (Date.now()>scade) throw Error('Attesa del banco scaduta');
      Atomics.wait(attesa,0,0,5);
    }
  }
  if(tipo==='arresto-ricevuta' || tipo==='arresto-copia'){
    const rename=fs.renameSync;
    fs.renameSync=(da,a,...args)=>{
      const r=rename(da,a,...args);
      const punto=tipo==='arresto-ricevuta' ? path.basename(a).startsWith('migrazione-v2-') : a===path.join(dir,'Luce..v2.json');
      if(punto)process.exit(67);
      return r;
    };
    const r=apri(file);
    throw Error('La migrazione non ha raggiunto il punto di arresto. '+r.error);
  }
  if(tipo==='migrazione'){
    process.on('message',azione=>{
      if(azione==='chiudi')return process.disconnect();
      const leggi=fs.readFileSync;
      fs.readFileSync=(p,...args)=>{
        const bytes=leggi(p,...args);
        if(p===origine){fs.readFileSync=leggi;sosta('v2-letta','continua');}
        return bytes;
      };
      try{
        const r=azione==='vault' ? {errori:require('../lib/migrazione-mappe').proteggiVault(vault)} : apri(file);
        process.send(r);
      }finally{fs.readFileSync=leggi;}
    });
    process.send('aperta');
    return;
  }
  const aperta = crea ? {mappa:{titolo:'Luce',nodi:[{id:'n1',testo:''}]}} : apri(file);
  assert(aperta.mappa,aperta.error);
  if(tipo==='crea-storica'){
    const rename=fs.renameSync;
    fs.renameSync=(da,a)=>{if(a===origine)sosta('base-letta','continua');return rename(da,a);};
  } else if(tipo==='v1-arresto'){
    const rename=fs.renameSync;
    fs.renameSync=(da,a)=>{const r=rename(da,a);if(da===origine || a===origine)process.exit(23);return r;};
  } else if (tipo==='v1-durante') {
    // La 1.5 pubblica dopo che il nuovo editor ha letto i byte della sua base.
    const leggi=fs.readFileSync;
    fs.readFileSync=(p,...args)=>{
      const bytes=leggi(p,...args);
      if(p===origine){fs.readFileSync=leggi;sosta('base-letta','continua');}
      return bytes;
    };
  } else if (tipo==='v1-ritiro' || tipo==='v1-pubblicazione') {
    // Anche l'ultima rilettura è già avvenuta: il vecchio nome può essere
    // sostituito mentre viene ritirato, oppure rioccupato prima della pubblicazione.
    for(const metodo of ['renameSync','linkSync']){
      const originale=fs[metodo];
      fs[metodo]=(da,a,...args)=>{
        const sposta=tipo==='v1-ritiro' && metodo==='renameSync' && da===origine;
        if(sposta || a===origine){
          fs[metodo]=originale;sosta('base-letta','continua');
        }
        return originale(da,a,...args);
      };
    }
  } else if (!crea && !vecchia && tipo!=='v1-dopo') {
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
    aperta.mappa.nodi[0].testo = vecchia ? storico : 'Lezione dalla nuova ZAINO';
    if(tipo.startsWith('v1-'))aperta.mappa.nodi[0].album=fotoProva;
    if (!crea && !vecchia && !tipo.startsWith('v1-')) aperta.mappa.vista.aspetto.pesoNodo=800;
    const r=comando('mappe:salva',()=>api.salva(vault,corso,crea?null:file,aperta.mappa,undefined,aperta.impronta));
    process.send({...r,byte:r.file && impronta(path.join(dir,r.fileVersione || r.file))});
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

async function migrazioneConcorrente(vault,ingresso,omonima) {
  const file='Luce.json', dir=M.dir(vault,corso), p=path.join(dir,file);
  editorStorico().salva(vault,corso,file,{titolo:'Luce',nodi:[{id:'n1',testo:'Prima della v2'}]});
  assegnaGruppo(vault,file);
  const v2={formato:2,titolo:'Luce',nodi:[{id:'n1',testo:'Testo della v2 già letta'}],vista:{aspetto:{pesoNodo:800}},
    creato:'2026-01-01',aggiornato:'2026-01-02',campoConservato:'deve restare nei byte originali'};
  const bytes=Buffer.from(JSON.stringify(v2,null,1)+'\n');
  const protetto=omonima?'Luce 2..v2.json':'Luce..v2.json';
  const altra=omonima==='identica' ? bytes : Buffer.from('{"formato":2,"titolo":"Altra mappa"}');
  const figli=[];
  async function avvia(tipo,nome=file){
    const p=fork(__filename,[tipo,vault,nome],{stdio:['ignore','ignore','inherit','ipc']});
    figli.push({p,uscita:once(p,'exit')});
    assert.equal(await messaggio(p),'aperta');return p;
  }
  try{
    const storica=await avvia('storico');
    fs.writeFileSync(p,bytes);
    if(omonima)fs.writeFileSync(path.join(dir,'Luce..v2.json'),altra);
    const moderna=await avvia('migrazione');
    const esito=richiesta(moderna,ingresso);
    const scadenza=Date.now()+12000;
    while(!fs.existsSync(path.join(vault,'v2-letta'))){
      assert(Date.now()<scadenza,'La nuova app non ha letto la v2.');
      await new Promise(r=>setTimeout(r,5));
    }
    const salvata=await richiesta(storica,'salva');
    assert.equal(salvata.file,file,salvata.error);
    fs.writeFileSync(path.join(vault,'continua'),'');
    const r=await esito;
    for(const {p} of figli)p.send('chiudi');
    await Promise.all(figli.map(f=>f.uscita));
    assert(M.elenco(vault,corso).mappe.some(m=>m.file===protetto),'La v2 già letta è sparita dopo il salvataggio della 1.5.');
    if(ingresso==='vault')assert.deepEqual(r.errori,[]);
    else {
      assert.equal(r.mappa?.file,protetto,r.error);
      assert.equal(r.impronta,impronta(path.join(dir,protetto)));
      assert(r.avviso?.includes(file),'Il nome che conserva il salvataggio della 1.5 va segnalato.');
    }
    const leggeNuova=await avvia('v1-dopo',protetto), legge15=await avvia('storico');
    const a=await richiesta(leggeNuova,{apri:protetto}), b=await richiesta(legge15,{apri:file});
    assert.equal(a.mappa.formato,2);
    assert.equal(a.mappa.nodi[0].testo,v2.nodi[0].testo);
    assert.equal(a.mappa.vista.aspetto.pesoNodo,800);
    assert.deepEqual(fs.readFileSync(path.join(dir,protetto)),bytes);
    assert.equal(b.mappa.formato,1);
    assert.equal(b.mappa.nodi[0].testo,'Lezione dalla 1.5');
    assert.equal(impronta(p),salvata.byte);
    assert.deepEqual(membri(vault),[file,protetto]);
    assert.deepEqual(require('../lib/migrazione-mappe').proteggiVault(vault),[]);
    const attesi=omonima?[file,'Luce..v2.json',protetto]:[file,protetto];
    assert.deepEqual(new Set(M.elenco(vault,corso).mappe.map(m=>m.file)),new Set(attesi));
    if(omonima)assert.deepEqual(fs.readFileSync(path.join(dir,'Luce..v2.json')),altra);
    console.log('✓ Migrazione '+ingresso+', processi '+moderna.pid+' e '+storica.pid+', riaperture '+leggeNuova.pid+' e '+legge15.pid+
      '. V2 '+protetto+' '+a.impronta+', v1 '+file+' '+salvata.byte+'.');
  }finally{
    fs.writeFileSync(path.join(vault,'continua'),'');
    for(const {p} of figli)if(p.connected)p.send('chiudi');
    await Promise.all(figli.map(f=>f.uscita));
  }
}

async function riapriPacchetto(vault,attesi,appunti) {
  const pk=require('../lib/pacchetto'), esegui=require('node:child_process').execFileSync;
  const zaino=Z.cartella(vault,corso), radice=path.dirname(zaino);
  fs.writeFileSync(path.join(zaino,'_corso.md'),'# Lezione inventata');
  const estratto=path.join(vault,'ricevuto-'+appunti), zip=path.join(vault,'lezione-'+appunti+'.zip');
  const r=await require('../lib/pacchetto-scrittura').scrivi(radice,corso,zip,appunti);
  const destinazione=path.join(estratto,'Zaini');
  fs.mkdirSync(destinazione,{recursive:true});
  const estrai=pk.comandoEstrai(zip,destinazione);esegui(estrai.cmd,estrai.args);
  assert.deepEqual(new Set(M.elenco(estratto,corso).mappe.map(m=>m.file)),new Set(attesi),
    'Dallo ZIP si devono riaprire tutte le mappe confermate.');
  assert.equal(r.info.mappe,attesi.length);
  const dir=M.dir(estratto,corso);
  for(const f of attesi){
    assert(M.apri(estratto,corso,f).mappa);
    assert.equal(impronta(path.join(dir,f)),impronta(path.join(M.dir(vault,corso),f)));
  }
  assert.deepEqual(new Set(membri(estratto)),new Set(attesi));
  assert.deepEqual(fs.readdirSync(dir).filter(f=>f.startsWith('.')),attesi.filter(f=>f.startsWith('.')));
  assert(editorStorico().apri(estratto,corso,attesi[0]).mappa);
}

async function ripresaMigrazione(vault,ostacolo) {
  const dir=M.dir(vault,corso), file='Ottica.json';
  fs.mkdirSync(dir,{recursive:true});
  const bytes=Buffer.from('{"formato":2,"titolo":"Ottica","vista":{"aspetto":{"pesoNodo":800}}}');
  fs.writeFileSync(path.join(dir,file),bytes);
  assegnaGruppo(vault,file);
  const temporaneo=path.join(dir,gruppi.FILE+'.tmp-'+process.pid);
  const attesa=Promise.withResolvers();
  let operazione;
  if(ostacolo==='lucchetto')operazione=require('../lib/mappe-scrittura').esegui(dir,()=>attesa.promise);
  else fs.writeFileSync(temporaneo,'Gruppi in corso');
  let protetto;
  try{
    const aperta=M.apri(vault,corso,file);
    assert(aperta.avviso,aperta.error);
    protetto=aperta.mappa.file;
    assert(protetto.endsWith('..v2.json') && protetto!==file);
    assert.deepEqual(fs.readFileSync(path.join(dir,protetto)),bytes);
    assert.equal(M.apri(vault,corso,file).mappa.file,protetto,'Un ritentativo deve riusare la copia già conservata.');
    assert.deepEqual(new Set(M.elenco(vault,corso).mappe.map(m=>m.file)),new Set([file,protetto]));
    assert(require('../lib/migrazione-mappe').proteggiVault(vault).some(e=>e.includes(protetto)));
  }finally{
    if(operazione){attesa.resolve();await operazione;}
    else fs.unlinkSync(temporaneo);
  }
  assert.deepEqual(require('../lib/migrazione-mappe').proteggiVault(vault),[]);
  assert.deepEqual(membri(vault),[protetto]);
  assert.deepEqual(M.elenco(vault,corso).mappe.map(m=>m.file),[protetto]);
  assert.deepEqual(fs.readFileSync(path.join(dir,protetto)),bytes);
}

async function identitaDopoMigrazione(vault,modo) {
  const dir=M.dir(vault,corso), file='Luce.json', protetto='Luce..v2.json';
  const origine=path.join(dir,file), destinazione=path.join(dir,protetto);
  const bytes=Buffer.from('{"formato":2,"titolo":"Luce","vista":{"aspetto":{"pesoNodo":800}}}');
  fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(origine,bytes);
  if(modo==='completata'){
    assert.equal(M.apri(vault,corso,file).mappa.file,protetto);
    fs.writeFileSync(origine,bytes,{flag:'wx'});
  }else{
    const tipo=modo==='sostituita'?'arresto-copia':'arresto-ricevuta';
    const p=fork(__filename,[tipo,vault,file],{stdio:['ignore','ignore','inherit','ipc']});
    assert.equal((await once(p,'exit'))[0],67);
    if(modo==='v1'){
      editorStorico().salva(vault,corso,file,{titolo:'Luce',nodi:[{id:'n1',testo:'Conferma 1.5 dopo arresto'}]});
      const storica=fs.readFileSync(origine);
      assert.deepEqual(require('../lib/migrazione-mappe').proteggiVault(vault),[]);
      assert.deepEqual(new Set(M.elenco(vault,corso).mappe.map(m=>m.file)),new Set([file,protetto]));
      assert.deepEqual(fs.readFileSync(destinazione),bytes);
      assert.deepEqual(fs.readFileSync(origine),storica);
      return;
    }
    const altra=path.join(dir,'indipendente-in-arrivo');
    fs.writeFileSync(altra,bytes);fs.renameSync(altra,destinazione);
  }
  let stato=gruppi.leggi(vault,corso,'mappe').stato;
  stato=G.sposta(G.crea(stato,'prima','Prima'),file,'prima');
  stato=G.sposta(G.crea(stato,'seconda','Seconda'),protetto,'seconda');
  assert.equal(gruppi.salva(vault,corso,stato,'mappe').error,'');
  const r=M.apri(vault,corso,file);
  assert.notEqual(r.mappa?.file,protetto,'Due documenti con identico contenuto sono stati fusi.');
  assert.equal(r.mappa?.file,'Luce 2..v2.json',r.error);
  assert.deepEqual(require('../lib/migrazione-mappe').proteggiVault(vault),[]);
  assert.deepEqual(new Set(M.elenco(vault,corso).mappe.map(m=>m.file)),new Set([protetto,r.mappa.file]));
  assert.deepEqual(gruppi.leggi(vault,corso,'mappe').stato.gruppi.map(g=>[g.id,g.files]),[
    ['prima',[r.mappa.file]],['seconda',[protetto]]]);
  for(const nome of [r.mappa.file,protetto])assert.deepEqual(fs.readFileSync(path.join(dir,nome)),bytes);
}

async function salvataggiV1(vault,ordine) {
  const primaCreazione=ordine==='creazione';
  const originale=primaCreazione ? {file:'Luce.json'} : creaMappa(vault,'Luce');
  if(!primaCreazione)assegnaGruppo(vault,originale.file);
  const figli=[];
  async function avvia(tipo) {
    const p=fork(__filename,[tipo,vault,originale.file],{stdio:['ignore','ignore','inherit','ipc']});
    figli.push({p,uscita:once(p,'exit')});assert.equal(await messaggio(p),'aperta');return p;
  }
  try {
    const moderna=await avvia(primaCreazione?'crea-moderna':'v1-'+ordine),storica=await avvia(primaCreazione?'crea-storica':'storico');
    const salvataggio=richiesta(primaCreazione?storica:moderna,'salva');
    let nuova;
    if(ordine!=='dopo'){
      const limite=Date.now()+12000;
      while(!fs.existsSync(path.join(vault,'base-letta'))){
        assert(Date.now()<limite,'Il processo moderno non ha letto la base v1.');
        await new Promise(r=>setTimeout(r,5));
      }
    } else nuova=await salvataggio;
    let vecchia;
    if(primaCreazione){
      nuova=await richiesta(moderna,'salva');
      assegnaGruppo(vault,originale.file);
    }else vecchia=await richiesta(storica,'salva');
    fs.writeFileSync(path.join(vault,'continua'),'');
    if(primaCreazione)vecchia=await salvataggio;
    else nuova=nuova || await salvataggio;
    assert(!vecchia.error,vecchia.error);assert(!nuova.error,nuova.error);
    for(const {p} of figli)p.send('chiudi');
    await Promise.all(figli.map(f=>f.uscita));
    const legge15=await avvia('storico'),leggeNuova=await avvia('v1-dopo');
    for(const [p,r,testo] of [[legge15,vecchia,'Lezione dalla 1.5'],[leggeNuova,nuova,'Lezione dalla nuova ZAINO']]){
      const file=r.fileVersione || r.file;
      const riaperta=await richiesta(p,{apri:file});
      assert.equal(riaperta.mappa?.formato,1,riaperta.error);
      assert.equal(riaperta.mappa.nodi[0].testo,testo,'La versione v1 confermata da '+p.pid+' deve riaprirsi');
      assert.equal(impronta(path.join(M.dir(vault,corso),file)),r.byte);
    }
    const attesi=[vecchia.file,nuova.fileVersione || nuova.file];
    assert.notEqual(...attesi);
    const elenco=M.elenco(vault,corso).mappe;
    assert.deepEqual(new Set(elenco.map(m=>m.file)),new Set(attesi));
    assert(elenco.some(m=>m.titolo==='Luce (versione conservata)'));
    const html=fs.readFileSync(path.join(__dirname,'../App/StudIA.html'),'utf8');
    const inizio=html.indexOf('function mappaSegnoOra()');
    assert(inizio>=0);
    const segno=vm.runInNewContext(html.slice(inizio,html.indexOf('\n}',inizio)+2)+'\nmappaSegnoOra()',
      {MAPPA:{mia:nuova},mappaMie:()=>true});
    assert.equal(segno,'mie:'+attesi[1]);
    assert(elenco.some(m=>m.file===segno.slice(4)));
    assert.deepEqual(new Set(membri(vault)),new Set(attesi));
    if(ordine==='dopo'){
      await riapriPacchetto(vault,attesi,true);
      await riapriPacchetto(vault,attesi,false);
      assert.deepEqual(require('../lib/album').usi(vault,corso,fotoProva).mappe,[attesi[1]]);
    }
    console.log('✓ v1, scrittori '+storica.pid+' e '+moderna.pid+' su '+originale.file+', nuovi lettori '+legge15.pid+' e '+leggeNuova.pid+'. Riaperti '+attesi.join(' e ')+' con i rispettivi byte e gruppo.');
  } finally {
    fs.writeFileSync(path.join(vault,'continua'),'');
    for(const {p} of figli)if(p.connected)p.send('chiudi');
    await Promise.all(figli.map(f=>f.uscita));
  }
}
async function arrestoV1(vault){
  const m=creaMappa(vault,'Scena');
  const p=fork(__filename,['v1-arresto',vault,m.file],{stdio:['ignore','ignore','inherit','ipc']});
  const uscita=once(p,'exit');
  try{
    assert.equal(await messaggio(p),'aperta');p.send('salva');
    assert.equal((await uscita)[0],23);
    assert.deepEqual(require('../lib/migrazione-mappe').proteggiVault(vault),[]);
    const quante=M.elenco(vault,corso).mappe;
    assert.equal(quante.length,2);
    assert.equal(editorStorico().apri(vault,corso,m.file).mappa.nodi[0].testo,'Base Scena');
    const altra=quante.find(item=>item.file!==m.file);
    assert.equal(M.apri(vault,corso,altra.file).mappa.nodi[0].testo,'Lezione dalla nuova ZAINO');
  }finally{if(p.connected)p.send('chiudi');await uscita;}
}

async function v1Singola(vault) {
  const originale=creaMappa(vault,'Prisma [A]');
  assegnaGruppo(vault,originale.file);
  let m=originale;
  for(const testo of ['Prima revisione','Seconda revisione']){
    m.mappa.nodi[0].testo=testo;
    m=M.salva(vault,corso,m.file,m.mappa,undefined,m.impronta);
    assert.equal(m.file,originale.file);
    const storica=editorStorico();
    assert.equal(storica.apri(vault,corso,m.file).mappa.nodi[0].testo,testo);
    if(storica.elenco)assert.deepEqual(storica.elenco(vault,corso).mappe.map(e=>e.file),[m.file]);
    const elenco=M.elenco(vault,corso).mappe;
    assert.deepEqual(elenco.map(e=>e.file),[m.file]);
    assert.equal(elenco[0].fileVersione,m.fileVersione);
    if(m.fileVersione){
      const riaperta=M.apri(vault,corso,m.fileVersione);
      assert.equal(riaperta.mappa.file,m.file);
      assert.equal(riaperta.mappa.nodi[0].testo,testo);
    }
    assert.deepEqual(membri(vault),[m.file]);
  }
  const zip=path.join(vault,'scienze.studia.zip'),radice=path.dirname(Z.cartella(vault,corso));
  const cmd=require('../lib/pacchetto').comandoEsporta(corso,zip,{appunti:true});
  const esegui=require('node:child_process').execFileSync;
  esegui(cmd.cmd,cmd.args,{cwd:radice});
  const voci=esegui('unzip',['-Z1',zip],{encoding:'utf8'}).split('\n');
  assert(voci.includes(corso+'/MAPPE/'+m.file));
  assert(!voci.some(f=>f.startsWith(corso+'/MAPPE/.')),'La copia privata è entrata nello ZIP.');
  await riapriPacchetto(vault,[m.file],false);
  const rinominata=M.rinomina(vault,corso,m.file,'Luce nel prisma',m.impronta);
  assert(!rinominata.error,rinominata.error);
  assert.deepEqual(M.elenco(vault,corso).mappe.map(e=>e.file),[rinominata.file]);
  rinominata.mappa.nodi[0].testo='Ultima revisione';
  const ultima=M.salva(vault,corso,rinominata.file,rinominata.mappa,undefined,rinominata.impronta);
  assert(M.rimuovi(vault,corso,ultima.file,{baseImpronta:ultima.impronta}));
  assert.deepEqual(M.elenco(vault,corso).mappe,[],'Una mappa cestinata non ricompare come copia');
}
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
  for (const [nome,fn] of [
    ...['apri','vault'].flatMap(ingresso=>[false,true].map(omonima=>[
      'Migrazione v2 da '+ingresso+(omonima?' con omonima protetta':' con destinazione libera'), v=>migrazioneConcorrente(v,ingresso,omonima)])),
    ['una v2 omonima preesistente con gli stessi byte resta una mappa distinta',v=>migrazioneConcorrente(v,'apri','identica')],
    ['ripresa dopo un errore di scrittura dei gruppi',v=>ripresaMigrazione(v,'gruppi')],
    ['ripresa dopo un lucchetto occupato',v=>ripresaMigrazione(v,'lucchetto')],
    ...['arresto','sostituita','completata','v1'].map(modo=>['Identità dei documenti dopo migrazione — '+modo,v=>identitaDopoMigrazione(v,modo)]),
    ['salvataggio v1 durante la scrittura',v=>salvataggiV1(v,'durante')],
    ['salvataggio v1 mentre viene ritirata la base',v=>salvataggiV1(v,'ritiro')],
    ['la 1.5 rioccupa il nome prima della pubblicazione v1',v=>salvataggiV1(v,'pubblicazione')],
    ['salvataggio v1 dopo la conferma',v=>salvataggiV1(v,'dopo')],
    ['due prime creazioni v1 hanno già scelto lo stesso nome',v=>salvataggiV1(v,'creazione')],
    ['v1 singola leggibile da entrambe, rinomina e cestino',v1Singola],
    ['arresto v1 dopo il ritiro e ripresa del vault',arrestoV1],
    ['convivenza',v=>salvataggi(v,'nuovo')],['nome rioccupato dalla 1.5',v=>salvataggi(v,'rioccupato')],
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
