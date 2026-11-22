'use strict';
const path = require('node:path');
const fs = require('./permessi-disco').fs;
const proprietario = require('./proprietario-lucchetto');
const AREA = '_lavorazione/salvataggi-mappe';
const inCorso = new Set();

function rimuoviVuota(dir) {
  try { fs.rmdirSync(dir); }
  catch (e) { if (!['ENOENT','ENOTEMPTY','EEXIST'].includes(e.code)) throw e; }
}
function libera(dir, nome) {
  try { fs.unlinkSync(path.join(dir, nome)); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  rimuoviVuota(dir);
}
function recupera(dir) {
  let nomi;
  try { nomi = fs.readdirSync(dir); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  if (!nomi.length) rimuoviVuota(dir);
  else if (nomi.length === 1 && proprietario.terminato(nomi[0])) libera(dir, nomi[0]);
}

// Una raccolta ha un solo registro dei gruppi, anche quando si spostano mappe diverse.
function esegui(mappe, fn) {
  const area = path.join(path.dirname(mappe), AREA);
  fs.mkdirSync(area, {recursive:true, mode:0o700});
  const attiva = path.join(fs.realpathSync(area), 'in-corso');
  if (inCorso.has(attiva)) return fn(); // Il trasferimento aggiorna anche il registro nello stesso turno sincrono.
  const preparata = fs.mkdtempSync(path.join(area, '.prepara-')), nome = proprietario.nome();
  function prendi() {
    try { fs.renameSync(preparata, attiva); return true; }
    catch (e) {
      if (['ENOTEMPTY','EEXIST'].includes(e.code) || (e.code === 'EPERM' && fs.existsSync(attiva))) return false;
      throw e;
    }
  }
  try {
    fs.writeFileSync(path.join(preparata,nome), '', {flag:'wx',mode:0o600});
    if (!prendi()) {
      recupera(attiva);
      if (!prendi()) throw Error('Un altro salvataggio di mappe è in corso. Riprova.');
    }
  } catch (e) { fs.rmSync(preparata,{recursive:true,force:true}); throw e; }
  let risultato;
  inCorso.add(attiva);
  try { risultato = fn(); }
  catch (e) { libera(attiva,nome); throw e; }
  finally { inCorso.delete(attiva); }
  // Il Cestino del sistema completa lo spostamento in modo asincrono.
  if (risultato instanceof Promise) return risultato.finally(() => libera(attiva,nome));
  libera(attiva,nome);
  return risultato;
}
module.exports = { AREA, esegui };
