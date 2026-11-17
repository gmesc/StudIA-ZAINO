'use strict';
/*
 * Nessuna variabile CSS usata senza riserva e mai definita.
 *
 * Perché: `var(--x)` senza riserva, con `--x` indefinita, rende la dichiarazione «non valida al
 * momento del calcolo» e il browser la scarta in silenzio. Così il menu del font segnava la voce
 * scelta con `var(--teal-light)`, che non esiste: nessun fondo, nessun errore, nessuna prova rossa.
 *
 * Usi: i fogli e gli <style> dell'app (non le librerie di terzi). Definizioni: ogni `--x:` in CSS,
 * HTML e JS, ogni `setProperty('--x'` e i prefissi composti a codice (`'--icon-'+nome`).
 * `var(--x, riserva)` è una scelta voluta (parametri dei temi di PRESENTA) e non si conta.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '..', 'App');
// Librerie di terzi: le loro variabili sono affare loro.
const TERZI = /(^|\/)(pdfjs|vendor)(\/|$)|\.min\.css$/;
/* Usi indefiniti noti, fuori dal ramo del font: aspettano una scelta di token, non una riparazione
   a caso (manca un rosso nel tema, e una famiglia monospaziata). Si tolgono da qui quando la scelta
   è fatta; una voce nuova fa diventare rossa la prova. */
const NOTI = new Set([
  '--accent assets/interfaccia/tuning.css',
  '--accent assets/interfaccia/tuning-ambiente.css',
  '--danger assets/fonti/annotazioni.css',
  '--font-mono StudIA.html',
]);

function file(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' ? [] : file(p);
    return /\.(css|html|js)$/.test(e.name) ? [p] : [];
  });
}

const definite = new Set();
const prefissi = [];
const usi = [];
for (const p of file(APP)) {
  const rel = path.relative(APP, p).split(path.sep).join('/');
  const testo = fs.readFileSync(p, 'utf8');
  for (const m of testo.matchAll(/(--[\w-]+)\s*:/g)) definite.add(m[1]);
  for (const m of testo.matchAll(/['"`](--[\w-]+)['"`]/g)) definite.add(m[1]);
  for (const m of testo.matchAll(/['"`](--[\w-]+-)['"`]\s*\+/g)) prefissi.push(m[1]);
  if (p.endsWith('.js') || TERZI.test(rel)) continue;
  for (const m of testo.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)) {
    usi.push({ nome: m[1], dove: rel, riga: testo.slice(0, m.index).split('\n').length });
  }
}
const indefinite = usi.filter((u) => !definite.has(u.nome) && !prefissi.some((x) => u.nome.startsWith(x)));
const nuove = indefinite.filter((u) => !NOTI.has(u.nome + ' ' + u.dove));
assert.deepEqual(nuove.map((u) => `${u.nome} ${u.dove}:${u.riga}`), [], 'variabili CSS usate senza riserva e mai definite');
// Un noto riparato si toglie dall'elenco: l'elenco non deve ricordare difetti che non ci sono più.
const restano = new Set(indefinite.map((u) => u.nome + ' ' + u.dove));
assert.deepEqual([...NOTI].filter((n) => !restano.has(n)), [], 'usi noti già riparati: toglierli da NOTI');
console.log(`✓ CSS: ${usi.length} usi di var() senza riserva, nessuno indefinito fuori dai ${NOTI.size} noti`);
