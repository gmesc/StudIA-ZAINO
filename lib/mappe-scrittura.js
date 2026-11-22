'use strict';
const path = require('node:path');
const { createHash } = require('node:crypto');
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
function recupera(dir, raccolta) {
  let nomi;
  try { nomi = fs.readdirSync(dir); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  if (!nomi.length) rimuoviVuota(dir);
  else if (nomi.length === 1) {
    const nome = nomi[0], file = path.join(dir,nome);
    if (proprietario.terminato(nome)) return libera(dir,nome);
    // Anche la 1.5 e il Finder possono spostare la cartella. Il titolare lavora
    // ancora sul vecchio percorso e non può più liberare questo marcatore.
    let registrata;
    try {
      if (fs.lstatSync(file).size === raccolta.length) registrata = fs.readFileSync(file,'utf8');
    } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (/^raccolta-[0-9a-f]{64}$/.test(registrata) && registrata !== raccolta) libera(dir,nome);
  }
}

// Una raccolta ha un solo registro dei gruppi, anche quando si spostano mappe diverse.
function esegui(mappe, fn, cartellaSpostata) {
  const contenitore = path.dirname(mappe), area = path.join(contenitore, AREA);
  if (path.basename(path.dirname(contenitore)) === 'Zaini') {
    // Un’operazione accodata sul vecchio slug non deve ricreare lo zaino dopo una rinomina.
    for (const d of [path.dirname(area),area]) {
      try { fs.mkdirSync(d,{mode:0o700}); }
      catch (e) { if (e.code!=='EEXIST') throw e; }
    }
  } else fs.mkdirSync(area, {recursive:true, mode:0o700});
  const attiva = path.join(fs.realpathSync(area), 'in-corso');
  const raccolta = 'raccolta-'+createHash('sha256').update(path.basename(contenitore).normalize('NFC').toLowerCase()).digest('hex');
  if (inCorso.has(attiva)) {
    if (cartellaSpostata) throw Error('Un altro salvataggio di mappe è in corso. Riprova.');
    return fn(); // Il trasferimento aggiorna anche il registro nello stesso turno sincrono.
  }
  const preparata = fs.mkdtempSync(path.join(area, '.prepara-')), nome = proprietario.nome();
  function prendi() {
    try { fs.renameSync(preparata, attiva); return true; }
    catch (e) {
      if (['ENOTEMPTY','EEXIST'].includes(e.code) || (e.code === 'EPERM' && fs.existsSync(attiva))) return false;
      throw e;
    }
  }
  try {
    fs.writeFileSync(path.join(preparata,nome), raccolta, {flag:'wx',mode:0o600});
    if (!prendi()) {
      recupera(attiva,raccolta);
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
  libera(cartellaSpostata ? path.join(cartellaSpostata,AREA,'in-corso') : attiva,nome);
  return risultato;
}
function spostaZaino(prima, dopo) {
  return esegui(path.join(prima,'MAPPE'), () => fs.renameSync(prima,dopo), dopo);
}
module.exports = { AREA, esegui, spostaZaino };
