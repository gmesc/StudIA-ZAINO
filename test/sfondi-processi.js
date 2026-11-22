'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const esegui = require('node:util').promisify(require('node:child_process').execFile);
const pausa = require('node:timers/promises').setTimeout;
const disco = require('../lib/permessi-disco');
const sicurezza = require('../lib/sicurezza-app');
const archivio = require('../lib/sfondi-archivio');

// Due PNG 1×1 con pixel diversi, generati per la prova.
const immagini = {
  rosso: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC',
  blu: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYPgPAAEDAQAIicLsAAAAAElFTkSuQmCC'
};
const dati = colore => 'data:image/png;base64,' + immagini[colore];

async function attendiFile(file) {
  const fine = Date.now() + 12000;
  while (!fs.existsSync(file)) {
    if (Date.now() >= fine) throw Error('Scaduta la barriera ' + path.basename(file));
    await pausa(10);
  }
}

async function figlio(radice, ruolo, colore, nomeRichiesto) {
  const vault = path.join(radice, 'vault');
  const ctx = { vault, appDir: path.resolve(__dirname, '..'), userData: path.join(radice, 'profilo-' + ruolo), temporanei: radice };
  const canale = (nome, fn) => disco.esegui(sicurezza.privilegi('sfondi:' + nome, {}, ctx), fn);
  if (ruolo === 'lettore') {
    const nomi = canale('elenco', () => archivio.elenco(vault));
    return Object.fromEntries(nomi.map(nome => [nome, canale('leggi', () => archivio.leggi(vault, nome))]));
  }

  const raccolta = path.join(vault, 'SFONDI');
  const primoPronto = path.join(radice, 'primo-pronto'), secondoPronto = path.join(radice, 'secondo-pronto');
  // Ferma il primo processo dopo la scelta del nome e prima della pubblicazione.
  // Il secondo lo sblocca quando ha incontrato il lucchetto o ha già concluso il salvataggio.
  function primaDiPubblicare(file) {
    if (path.dirname(file) !== raccolta || !file.endsWith('.png')) return;
    if (ruolo === 'interrotto') process.exit(21);
    if (ruolo !== 'primo') return;
    fs.writeFileSync(primoPronto, '');
    const fine = Date.now() + 12000, segnale = new Int32Array(new SharedArrayBuffer(4));
    while (!fs.existsSync(secondoPronto)) {
      if (Date.now() >= fine) throw Error('Il secondo processo non ha raggiunto la barriera');
      Atomics.wait(segnale, 0, 0, 10);
    }
  }
  const renameSync = fs.renameSync, rename = fs.promises.rename;
  fs.renameSync = (da, a) => { primaDiPubblicare(a); return renameSync(da, a); };
  fs.promises.rename = async (da, a) => {
    primaDiPubblicare(a);
    try { return await rename(da, a); }
    catch (e) {
      if (ruolo === 'secondo' && ['EEXIST', 'ENOTEMPTY', 'EPERM'].includes(e.code) &&
          path.dirname(a) === raccolta && path.basename(a).startsWith('.')) {
        fs.writeFileSync(secondoPronto, '');
      }
      throw e;
    }
  };
  const sfondo = { nome: nomeRichiesto, dati: dati(colore), larghezza: 1, altezza: 1, modo: 'immagine', adatta: 'cover', passo: 128 };
  const nome = await canale('salva', () => archivio.salva(vault, sfondo));
  if (ruolo === 'secondo') fs.writeFileSync(secondoPronto, '');
  return { nome, pid: process.pid };
}

async function avvia(radice, ruolo, colore = '', nome = 'Carta') {
  const { stdout } = await esegui(process.execPath, [__filename, radice, ruolo, colore, nome], {timeout: 20000});
  return JSON.parse(stdout);
}

async function concorrenza(radice, altroColore, nome = 'Carta', baseAttesa = 'Carta') {
  fs.mkdirSync(radice);
  const [a, b] = await Promise.all([
    avvia(radice, 'primo', 'rosso', nome),
    attendiFile(path.join(radice, 'primo-pronto')).then(() => avvia(radice, 'secondo', altroColore, nome))
  ]);
  assert.notEqual(a.pid, b.pid);
  const riaperti = await avvia(radice, 'lettore');
  assert.equal(riaperti[a.nome], dati('rosso'), 'Il nome confermato al primo processo deve riaprire il suo PNG');
  assert.equal(riaperti[b.nome], dati(altroColore), 'Il nome confermato al secondo processo deve riaprire il suo PNG');
  const nomi = altroColore === 'rosso' ? [baseAttesa + '.png'] : [baseAttesa + ' (2).png', baseAttesa + '.png'];
  assert.deepEqual(Object.keys(riaperti).sort(), nomi);
  console.log('✓ PID %d, rosso → %s. PID %d, %s → %s. Un nuovo lettore ha verificato entrambi i PNG.', a.pid, a.nome, b.pid, altroColore, b.nome);
}

async function prova() {
  const radice = fs.mkdtempSync(path.join(os.tmpdir(), 'zaino-sfondi-processi-'));
  try {
    await concorrenza(path.join(radice, 'diversi'), 'blu');
    await concorrenza(path.join(radice, 'uguali'), 'rosso');
    await concorrenza(path.join(radice, 'punti'), 'blu', '. .Copertina.png', 'Copertina');
    const interrotto = path.join(radice, 'interruzione');
    fs.mkdirSync(interrotto);
    await assert.rejects(avvia(interrotto, 'interrotto', 'rosso'), {code: 21});
    assert.deepEqual(await avvia(interrotto, 'lettore'), {});
    const ripresa = await avvia(interrotto, 'ripresa', 'blu');
    assert.equal(ripresa.nome, 'Carta.png');
    assert.deepEqual(await avvia(interrotto, 'lettore'), {'Carta.png': dati('blu')});
    console.log('✓ Importazione interrotta prima della pubblicazione, raccolta riaperta e nome recuperato.');
  } finally { fs.rmSync(radice, {recursive: true, force: true}); }
}

const lavoro = process.argv.length > 2 ? figlio(...process.argv.slice(2)).then(v => console.log(JSON.stringify(v))) : prova();
lavoro.catch(e => { console.error(e); process.exitCode = 1; });
