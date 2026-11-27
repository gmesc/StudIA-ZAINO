'use strict';
// Il lettore v2 intermedio riscrive l'aspetto ma conserva la data di creazione
// della mappa e delle memorie. Il complemento contiene solo le tre leve nuove.
const path = require('node:path');
const {createHash} = require('node:crypto');
const fs = require('./permessi-disco').fs;
const {writeAtomic} = require('./appunti');
const campi = ['pesoLink', 'spessoreLink', 'testoLink'];
const hash = s => createHash('sha256').update(s).digest('hex');
const chiaveNome = nome => hash(nome.normalize('NFC').toLowerCase());
const cartella = '_stili-nessi';

function stile(vista) {
  const a = vista?.aspetto || {};
  return Object.fromEntries(campi.filter(k => Object.hasOwn(a,k)).map(k => [k,a[k]]));
}
function identitaMemoria(m, indice) {
  return hash(JSON.stringify([indice, m.creato]));
}
function estrai(mappa) {
  const vista = stile(mappa?.vista);
  const memorie = {};
  for (const [i,m] of (Array.isArray(mappa?.memorie) ? mappa.memorie : []).entries()) {
    if (!m) continue;
    const s = stile(m.vista);
    if (Object.keys(s).length) memorie[identitaMemoria(m,i)] = s;
  }
  return Object.keys(vista).length || Object.keys(memorie).length ? {vista,memorie} : null;
}

function oggetto(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
function stileValido(v) {
  if (!oggetto(v)) return false;
  return Object.entries(v).every(([k,x]) => {
    if (k === 'pesoLink') return [100,200,300,400,500,600,700,800,900].includes(x);
    if (k === 'spessoreLink') return Number.isFinite(x) && x >= .5 && x <= 4;
    return k === 'testoLink' && typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x);
  });
}
function dizionario(valore, valida) {
  return oggetto(valore) && Object.entries(valore).every(([k,v]) => /^[0-9a-f]{64}$/.test(k) && valida(v));
}
function apriRegistro(dir,creato) {
  const file = path.join(dir,cartella,hash(creato)+'.json');
  try {
    const dati = JSON.parse(fs.readFileSync(file,'utf8'));
    if (dati?.versione !== 1 || !dizionario(dati.voci, voce => voce === null ||
      (oggetto(voce) && stileValido(voce.vista) && dizionario(voce.memorie,stileValido))))
      throw Error('Registro degli stili dei nessi non valido.');
    return {file,voci:dati.voci};
  } catch (e) {
    if (e.code === 'ENOENT') return {file,voci:{}};
    throw e;
  }
}

function associa(dir,nome,voci) {
  const chiave = chiaveNome(nome);
  if (Object.hasOwn(voci,chiave)) return chiave;
  // Una rinomina fatta dal vecchio lettore sposta solo il documento. Due
  // copie con lo stesso istante di creazione mantengono scelte indipendenti.
  const chiavi = Object.keys(voci);
  if (!chiavi.length) return null;
  const presenti = new Set(fs.readdirSync(dir).map(chiaveNome));
  const orfane = chiavi.filter(k => !presenti.has(k));
  if (orfane.length > 1) throw Error('Più stili dei nessi corrispondono a questa mappa rinominata. I dati sono conservati.');
  return orfane[0] || null;
}

function integra(dir,nome,doc) {
  if (!doc || doc.stileNessi === 1 || estrai(doc) || typeof doc.creato !== 'string' || !doc.creato) return doc;
  const {voci} = apriRegistro(dir,doc.creato);
  const chiave = associa(dir,nome,voci);
  if (!chiave || !voci[chiave]) return doc;
  const {vista,memorie} = voci[chiave];
  const integraVista = (v,s) => ({...v,aspetto:{...v?.aspetto,...stile({aspetto:s})}});
  return {...doc,vista:integraVista(doc.vista,vista),memorie:(Array.isArray(doc.memorie) ? doc.memorie : []).map((m,i) =>
    m && {...m,vista:integraVista(m.vista,memorie[identitaMemoria(m,i)])})};
}

// Sotto il lucchetto condiviso con il lettore v2. Il JSON della mappa resta
// autonomo. Un salvataggio è confermato solo dopo le due scritture atomiche.
function aggiornamento(dir,nome,doc,adottaRinomina = false) {
  const dati = estrai(doc);
  const {file,voci} = apriRegistro(dir,doc.creato);
  const chiave = chiaveNome(nome);
  if (!dati && !Object.keys(voci).length) return;
  const origine = adottaRinomina ? associa(dir,nome,voci) : chiave;
  if (origine === chiave && JSON.stringify(voci[chiave]) === JSON.stringify(dati)) return;
  if (origine && origine !== chiave) delete voci[origine];
  voci[chiave] = dati;
  return {file,voci};
}

function pubblica(modifica) {
  if (!modifica) return;
  const {file,voci} = modifica;
  fs.mkdirSync(path.dirname(file),{recursive:true});
  writeAtomic(file,JSON.stringify({versione:1,voci}));
}

function ritira(dir,nome,creato) {
  if (!creato) return;
  const {file,voci} = apriRegistro(dir,creato);
  const chiave = chiaveNome(nome);
  if (!Object.hasOwn(voci,chiave)) return;
  delete voci[chiave];
  if (Object.keys(voci).length) pubblica({file,voci});
  else fs.unlinkSync(file);
}
module.exports = {estrai, integra, aggiornamento, pubblica, ritira};
