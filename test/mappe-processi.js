'use strict';
const assert = require('node:assert/strict');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const mappe = require('../lib/mappe');
const gruppi = require('../lib/gruppi-fonti');
const G = require('../App/assets/fonti/gruppi');
const disco = require('../lib/permessi-disco');
const sicurezza = require('../lib/sicurezza-app');
const corso = 'scienze';

function comando(vault, canale, fn) {
  const regole = sicurezza.privilegi(canale, { corso, sezione:'mappe' },
    { vault, appDir:path.resolve(__dirname, '../App'), userData:vault, temporanei:vault });
  return disco.esegui(regole, fn);
}

function editor(vault, nome, testo, pausa) {
  const { mappa, impronta } = comando(vault, 'mappe:apri', () => mappe.apri(vault, corso, nome));
  assert(mappa);
  mappa.nodi[0].testo = testo;
  mappa.vista.aspetto.pesoNodo = 800;
  if (pausa) {
    // Il nome di destinazione è già scelto. Qui lasciamo salvare l’altro processo.
    const appunti = require('../lib/appunti'), scrivi = appunti.writeAtomic;
    appunti.writeAtomic = (dest, dati) => {
      if (dest.endsWith('..v2.json')) {
        fs.writeFileSync(path.join(vault, 'in-scrittura'), '');
        const scadenza = Date.now() + 15000, attesa = new Int32Array(new SharedArrayBuffer(4));
        while (!fs.existsSync(path.join(vault, 'continua'))) {
          if (Date.now() >= scadenza) throw Error('Il banco non ha liberato il primo salvataggio.');
          Atomics.wait(attesa, 0, 0, 10);
        }
      }
      return scrivi(dest, dati);
    };
  }
  process.on('message', azione => {
    if (azione === 'chiudi') return process.disconnect();
    if (azione === 'interrompi') {
      const dir = path.join(vault,'Zaini',corso,'MAPPE');
      return comando(vault,'mappe:salva',() => require('../lib/mappe-scrittura').esegui(dir,() => process.exit(0)));
    }
    const esito = comando(vault, 'mappe:salva', () => mappe.salva(vault, corso, nome, mappa, undefined, impronta));
    process.send(esito);
  });
  process.send('aperta');
}

function interfaccia(vault, iniziale) {
  const html = fs.readFileSync(path.join(__dirname, '../App/StudIA.html'), 'utf8');
  const doc = structuredClone(iniziale.mappa);
  const mia = { doc, corso, file:doc.file, titolo:doc.titolo, baseImpronta:iniziale.impronta,
    grafo:{ nodi:[{id:'n1',testo:'Appunti locali'}], archi:[] }, sporca:true, rev:1, seq:0 };
  const avvisi = [], aperture = [];
  const ponte = {
    async apri(id, file) { aperture.push(file); return comando(vault, 'mappe:apri', () => mappe.apri(vault,id,file)); },
    async salva(id, file, m, base) { return comando(vault, 'mappe:salva', () => mappe.salva(vault,id,file,m,undefined,base)); }
  };
  const contesto = vm.createContext({ MAPPA:{mia}, mappeApi:() => ponte, mappaMie:() => true,
    corsoAttivo:() => corso, mappaVistaVersoFile:() => doc.vista, mappaCaricaElenco:async () => {},
    mappaSegna(){}, mappaSegnoSporco(){}, mappaAmbiti(){}, toast:msg => avvisi.push(msg),
    setTimeout:fn => fn, clearTimeout(){}, console:{error(){}} });
  for (const nome of ['mappaApriMia','mappaDaSalvare','mappaFlush','mappaSalva']) {
    const inizio = html.search(new RegExp('^(?:async )?function '+nome+'\\(', 'm'));
    assert.notEqual(inizio,-1,nome);
    vm.runInContext(html.slice(inizio,html.indexOf('\n}',inizio)+2),contesto);
  }
  return { mia, avvisi, aperture, apri:contesto.mappaApriMia, salva:contesto.mappaFlush };
}

async function prova() {
  const vault = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'zaino-mappe-processi-')));
  const figli = [];
  function avvia(nome, testo, pausa) {
    const f = fork(__filename, [vault, nome, testo, pausa ? 'pausa' : ''], { stdio:['ignore','ignore','inherit','ipc'] });
    const uscita = once(f, 'exit');
    figli.push({ f, uscita });
    return f;
  }
  function messaggio(f) { return once(f, 'message', { signal:AbortSignal.timeout(15000) }).then(([m]) => m); }
  async function salva(f) { const risposta = messaggio(f); f.send('salva'); return risposta; }
  try {
    require('../lib/zaini').crea(vault, 'Scienze');
    const iniziale = mappe.salva(vault, corso, null, { titolo:'Stagioni', nodi:[{id:'n1',testo:'Base'}] });
    assert(!iniziale.error, iniziale.error);
    const gruppo = G.sposta(G.crea(gruppi.leggi(vault,corso,'mappe').stato,'lezione','Lezione'),iniziale.file,'lezione');
    assert.equal(gruppi.salva(vault,corso,gruppo,'mappe').error,'');
    const riordina = () => comando(vault,'zaino:gruppi-salva',() => gruppi.salva(vault,corso,G.toggle(gruppo,'lezione'),'mappe',gruppo));
    const a = avvia(iniziale.file, 'Prima stesura', true), b = avvia(iniziale.file, 'Seconda stesura', false);
    assert.notEqual(a.pid,b.pid);
    assert.deepEqual(await Promise.all([messaggio(a), messaggio(b)]), ['aperta','aperta']);
    const primo = salva(a);
    const scadenza = Date.now() + 12000;
    while (!fs.existsSync(path.join(vault, 'in-scrittura'))) {
      if (Date.now() >= scadenza) throw Error('Il primo editor non ha raggiunto la scrittura.');
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    let secondo, riordinoOccupato, ui, erroreInterfaccia;
    try {
      secondo = await salva(b);
      riordinoOccupato = riordina();
      try { ui = interfaccia(vault,iniziale); await ui.apri('Altra.json'); }
      catch (e) { erroreInterfaccia=e; }
    }
    finally { fs.writeFileSync(path.join(vault, 'continua'), ''); }
    const concluso = await primo;
    const copie = [concluso, secondo].filter(r => r.file);
    assert.equal(copie.length, 1, 'un solo salvataggio confermato');
    const riapri = () => comando(vault,'mappe:apri',() => mappe.apri(vault,corso,copie[0].file));
    const riaperta = riapri();
    assert(riaperta.mappa, 'La copia confermata deve restare apribile: '+riaperta.error);
    assert.equal(riaperta.mappa.nodi[0].testo, copie[0].mappa.nodi[0].testo);
    assert.equal(riaperta.mappa.vista.aspetto.pesoNodo, 800);
    assert.equal(riaperta.mappa.nodi[0].testo, 'Prima stesura');
    assert.match(secondo.error, /altro salvataggio|altro editor|in corso/i);
    const tardivo = await salva(b);
    assert.match(tardivo.error, /cambiata|spostata/);
    assert.deepEqual(mappe.elenco(vault,corso).mappe.map(m => m.file), [copie[0].file]);
    assert.deepEqual(gruppi.leggi(vault,corso,'mappe').stato.gruppi[0].files, [copie[0].file]);
    assert.deepEqual(riapri().mappa, riaperta.mappa);
    if (erroreInterfaccia) throw erroreInterfaccia;
    assert.match(riordinoOccupato.error,/in corso/);
    assert.match(riordina().error,/gruppi delle mappe sono cambiati/);
    assert.equal(ui.mia.file,iniziale.file);
    assert.equal(ui.mia.sporca,true);
    assert.deepEqual(ui.aperture,[]);
    assert(ui.avvisi.some(t => t.includes('modifiche sono ancora aperte')));
    await ui.salva();
    assert.equal(ui.mia.sporca,false);
    assert.match(ui.mia.titolo,/copia in conflitto/);
    assert(ui.avvisi.some(t => t.includes(ui.mia.file)));
    assert.equal(mappe.apri(vault,corso,ui.mia.file).mappa.nodi[0].testo,'Appunti locali');
    assert.deepEqual(riapri(),riaperta);
    // Due revisioni possono avere la stessa data; conta il contenuto letto all'apertura.
    const nuova = structuredClone(riaperta.mappa);
    nuova.nodi[0].testo = 'Modifica successiva';
    const aggiornata = mappe.salva(vault,corso,nuova.file,nuova,nuova.aggiornato,riaperta.impronta);
    assert(!aggiornata.error,aggiornata.error);
    assert.notEqual(aggiornata.impronta,riaperta.impronta);
    assert(mappe.salva(vault,corso,nuova.file,riaperta.mappa,nuova.aggiornato,riaperta.impronta).erroreConflitto);
    assert.equal(mappe.rimuovi(vault,corso,nuova.file,{baseImpronta:riaperta.impronta}),false);
    assert.equal(riapri().mappa.nodi[0].testo,'Modifica successiva');
    const esce = once(b,'exit');
    b.send('interrompi');
    assert.equal((await esce)[0],0);
    const recuperata = mappe.salva(vault,corso,nuova.file,nuova,undefined,aggiornata.impronta);
    assert(!recuperata.error,recuperata.error);
    assert.equal(riapri().impronta,recuperata.impronta);
    console.log('✓ Due processi '+a.pid+' e '+b.pid+' sulla stessa mappa. Copia confermata riaperta, modifiche e gruppo conservati, concorrente e ritentativo obsoleto segnalati.');
    console.log('✓ Il cambio mappa attende. Il secondo editor conserva il proprio testo in una copia distinta. Riordino, riscrittura e cancellazione obsoleti respinti.');
    console.log('✓ La scrittura riprende dopo la chiusura improvvisa del processo titolare del lucchetto.');
  } finally {
    for (const { f } of figli) if (f.connected) f.send('chiudi');
    await Promise.all(figli.map(({uscita}) => uscita));
    fs.rmSync(vault, {recursive:true,force:true});
  }
}
if (process.send) editor(...process.argv.slice(2,5),process.argv[5]==='pausa');
else prova().catch(e => { console.error(e); process.exitCode=1; });
