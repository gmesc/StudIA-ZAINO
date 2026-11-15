'use strict';
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const disco = require('./permessi-disco');
const {writeAtomic} = require('./appunti');

function archivio(userData, ora = Date.now) {
  const file = path.join(userData, 'promemoria.json');
  function accedi(fn) {
    return disco.esegui({radice:userData, lettura:[file], scrittura:[file]}, fn);
  }
  function leggi() {
    let dati;
    try { dati = JSON.parse(disco.fs.readFileSync(file, 'utf8')); }
    catch (e) { if (e.code === 'ENOENT') return []; throw e; }
    if (!Array.isArray(dati)) throw Error('Archivio dei promemoria non leggibile.');
    return dati.sort((a, b) => a.quando - b.quando);
  }
  function scrivi(elenco) {
    writeAtomic(file, JSON.stringify(elenco));
  }
  function elenco() {
    return accedi(leggi);
  }
  function salva({id, titolo, quando} = {}) {
    titolo = typeof titolo === 'string' ? titolo.trim() : '';
    if (!titolo || titolo.length > 160) throw Error('Scrivi un titolo di massimo 160 caratteri.');
    if (!Number.isInteger(quando) || quando <= ora() || quando >= Date.UTC(10000, 0, 1)) {
      throw Error('Scegli una data e un’ora future.');
    }
    return accedi(() => {
      const tutti = leggi();
      if (id != null && !tutti.some(p => p.id === id)) throw Error('Questo promemoria non esiste più.');
      if (id == null && tutti.length >= 200) throw Error('Rimuovi un promemoria prima di aggiungerne un altro.');
      const voce = {id:id ?? randomUUID(), titolo, quando, avvisato:false};
      scrivi(tutti.filter(p => p.id !== id).concat(voce));
      return voce;
    });
  }
  function elimina(id) {
    return accedi(() => {
      const tutti = leggi();
      const rimasti = tutti.filter(p => p.id !== id);
      if (rimasti.length !== tutti.length) scrivi(rimasti);
    });
  }
  function aggiornaScadenze() {
    return accedi(() => {
      const tutti = leggi();
      const adesso = ora();
      const scaduti = tutti.filter(p => !p.avvisato && p.quando <= adesso);
      if (scaduti.length) {
        for (const p of scaduti) p.avvisato = true;
        scrivi(tutti);
      }
      return {scaduti, prossima:tutti.find(p => !p.avvisato)?.quando};
    });
  }
  return {elenco, salva, elimina, aggiornaScadenze};
}

module.exports = {archivio};
