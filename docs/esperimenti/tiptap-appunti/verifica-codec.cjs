/* Verifica del codec PROTOTIPO a segmenti sul corpus di parità.
 *
 *   node docs/esperimenti/tiptap-appunti/verifica-codec.cjs
 *
 * Niente Tiptap, niente DOM: il codec è puro e si prova da solo. Quattro domande:
 *  1. a zero modifiche il corpo esce identico, byte per byte, per tutti i campioni?
 *  2. una modifica a UN blocco riscrive quel blocco e lascia intatti gli altri?
 *  3. il serializer, usato su tutto (come se ogni blocco fosse stato toccato),
 *     conserva i token ZAINO e rilegge lo stesso documento?
 *  4. ⚠️ il rosso: senza i sorgenti conservati, l'identità della domanda 1 cade —
 *     cioè è il segmento a darla, non la fortuna del serializer.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const radice = path.join(__dirname, '..', '..', '..');
const C = require('./codec-prototipo.js');
const R = require(path.join(radice, 'App/assets/rimandi/sintassi.js'));
const F = require(path.join(radice, 'App/assets/appunti/figure.js'));
const T = require(path.join(radice, 'App/assets/appunti/tabelle.js'));
const A = require(path.join(radice, 'lib/appunti.js'));
const O = require(path.join(radice, 'App/assets/appunti/parita.js'));
const dip = { leggiRimando: R.leggi, leggiFigura: F.leggi, scriviFigura: F.scrivi, leggiTabella: T.leggi, scriviTabella: T.scrivi };

const DIR = path.join(radice, 'test/fixtures/appunti-parita');
let ok = 0, ko = 0;
function check(nome, cond, dettaglio) { if (cond) ok++; else { ko++; console.error('  ✗ ' + nome + (dettaglio ? '\n      ' + dettaglio : '')); } }

const corpi = fs.readdirSync(DIR).filter(f => f.endsWith('.md')).map(f => [f, A.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).body]);
const diversiSenzaSegmenti = [];
const trovaPrimo = (doc, tipo) => doc.content.find(n => n.type === tipo);

for (const [f, md] of corpi) {
  // 1. Zero modifiche.
  const st = C.leggi(md, dip), u = C.scrivi(st.doc, st, dip);
  check(f + ': a zero modifiche identico byte per byte', u.testo === md, JSON.stringify(O.primaDifferenza(md, u.testo)));
  check(f + ': a zero modifiche nessun blocco riscritto', u.riscritti === 0, 'riscritti ' + u.riscritti);

  // 3. Tutto riscritto dal serializer: i token ZAINO restano, e la rilettura dà lo stesso documento.
  const fresco = C.scrivi(st.doc, { originali: new Map(), coda: st.coda }, dip).testo;
  const persi = O.confronta(md, fresco, { leggiRimando: R.leggi }).persi.filter(t => !['vuote', 'a-capo-semplice', 'spazi', 'nbsp'].includes(t.tipo));
  check(f + ': riscritto tutto, nessun token ZAINO perso', !persi.length, persi.map(t => t.tipo + ': ' + JSON.stringify(t.testo)).join('\n      '));
  const st2 = C.leggi(fresco, dip);
  const forme = d => d.content.map(C.firma).join('\n');
  check(f + ': riscritto tutto, la rilettura dà lo stesso documento', forme(st2.doc) === forme(st.doc));

  if (fresco !== md) diversiSenzaSegmenti.push(f);
}
console.log('  · campioni che cambierebbero anche riscrivendo tutto: ' + (diversiSenzaSegmenti.join(', ') || 'nessuno'));
/* 4. Il rosso. Il corpus è scritto coi compositori di ZAINO, e il serializer lo
   rifà identico anche senza sorgenti conservati. Chi scrive a mano, o arriva da
   Obsidian, usa però forme EQUIVALENTI che un serializer non può indovinare:
   `_corsivo_`, `__forte__`, `* voce`, `snake_case` senza escape. Qui l'identità
   la dà solo il segmento conservato — e senza, cade. */
{
  const mano = 'Testo _corsivo_ e __forte__ in snake_case.\n\n* voce con asterisco\n* altra voce\n';
  const st = C.leggi(mano, dip);
  check('forme scritte a mano: con i segmenti identiche', C.scrivi(st.doc, st, dip).testo === mano);
  const fresco = C.scrivi(st.doc, { originali: new Map(), coda: st.coda }, dip).testo;
  check('forme scritte a mano: senza segmenti NON identiche (il rosso)', fresco !== mano, JSON.stringify(fresco));
  console.log('  · le stesse riscritte senza segmenti: ' + JSON.stringify(fresco));
}

// 2. Una modifica mirata: si cambia il testo di UN paragrafo di 05-rimandi.
{
  const md = corpi.find(([f]) => f === '05-rimandi.md')[1];
  const st = C.leggi(md, dip), doc = JSON.parse(JSON.stringify(st.doc));
  const p = trovaPrimo(doc, 'paragraph');
  const t = p.content.find(n => n.type === 'text');
  t.text = t.text.replace('Dispensa:', 'Dispensa di biologia:');
  const u = C.scrivi(doc, st, dip);
  const prima = md.split('\n'), dopo = u.testo.split('\n');
  const cambiate = prima.filter((r, i) => r !== dopo[i]).length;
  check('modifica mirata: un blocco riscritto, gli altri intatti', u.riscritti === 1 && u.intatti === doc.content.length - 1, u.riscritti + ' riscritti');
  check('modifica mirata: cambia una riga sola', cambiate === 1 && prima.length === dopo.length, cambiate + ' righe cambiate');
  check('modifica mirata: il rimando del paragrafo toccato resta intero', dopo[0].includes('[Dispensa, p. 7](pdf:03#p=7)') && dopo[0].includes('Dispensa di biologia:'), dopo[0]);
}

// Una cella cambiata: si riscrive solo la tabella, nel suo formato, e AppuntiTabelle la rilegge.
{
  const md = corpi.find(([f]) => f === '07-tabelle-formule-codice.md')[1];
  const st = C.leggi(md, dip), doc = JSON.parse(JSON.stringify(st.doc));
  const [gfm, zaino] = doc.content.filter(n => n.type === 'table');
  check('le due tabelle del corpus sono nodi modificabili', !!gfm && !!zaino && gfm.attrs.formato === 'gfm' && zaino.attrs.formato === 'zaino');
  gfm.content[1].content[1].content[0].content = [{ type: 'text', text: 'Energia' }];
  zaino.content[2].content[0].content[0].content = [{ type: 'text', text: 'Ciclo di Krebs' }, { type: 'hardBreak', attrs: { forma: '' } }, { type: 'text', text: 'in due righe' }];
  const u = C.scrivi(doc, st, dip), righe = u.testo.split('\n');
  check('celle cambiate: riscritte le due tabelle e nient\'altro', u.riscritti === 2, u.riscritti + ' riscritti');
  check('cella della tabella a barre: resta a barre, allineamenti compresi', u.testo.includes('| Mitocondrio | Energia | con \\| barra |') && u.testo.includes('| :--- | :---: | ---: |'));
  const iz = righe.indexOf('```zaino-tabella'), letta = T.leggi(righe, iz);
  check('tabella a barre con le colonne allineate diventata ZAINO: la perdita si dice', u.avvisi.length === 0);
  check('cella con a capo: la zaino-tabella la conserva e AppuntiTabelle la rilegge', letta.tabella.rows[2][0] === 'Ciclo di Krebs\nin due righe' && letta.tabella.style.headerBackground === '#2a7d6f');
}

{
  const md = corpi.find(([f]) => f === '07-tabelle-formule-codice.md')[1];
  const st = C.leggi(md, dip), doc = JSON.parse(JSON.stringify(st.doc));
  const gfm = doc.content.find(n => n.type === 'table');
  gfm.content[1].content[1].content[0].content = [{ type: 'text', text: 'ATP' }, { type: 'hardBreak', attrs: { forma: '' } }, { type: 'text', text: 'ed energia' }];
  const u = C.scrivi(doc, st, dip);
  const conv = T.leggi(u.testo.split('\n'), 0).tabella;
  check('tabella a barre con una cella su due righe: diventa ZAINO e CONSERVA gli allineamenti delle colonne', u.testo.startsWith('```zaino-tabella') && JSON.stringify(conv.aligns) === '["left","center","right"]' && !u.avvisi.length, JSON.stringify({ aligns: conv.aligns, avvisi: u.avvisi }));
}

// Versione 2: larghezze e colori per cella attraversano il codec, e una cella cambiata li conserva.
{
  const md = 'Prima.\n\n' + T.scrivi({ version: 2, header: true, rows: [['Organulo', 'Funzione'], ['Mitocondrio', 'ATP']], style: {}, widths: [35, 65], cells: [[null, null], [{ background: '#fde047' }, null]] }) + '\n\nDopo.\n';
  const st = C.leggi(md, dip);
  check('tabella v2: a zero modifiche identica', C.scrivi(st.doc, st, dip).testo === md);
  check('tabella v2: anche riscritta da capo è identica', C.scrivi(st.doc, { originali: new Map(), coda: st.coda }, dip).testo === md);
  const doc = JSON.parse(JSON.stringify(st.doc)), tab = doc.content.find(n => n.type === 'table');
  check('tabella v2: larghezze sulla tabella, colore sulla cella', JSON.stringify(tab.attrs.larghezze) === '[35,65]' && tab.content[1].content[0].attrs.fondo === '#fde047');
  tab.content[1].content[1].content[0].content = [{ type: 'text', text: 'Energia' }];
  const u = C.scrivi(doc, st, dip), letta = T.leggi(u.testo.split('\n'), 2).tabella;
  check('tabella v2: una cella cambiata conserva larghezze e colori', letta.version === 2 && letta.rows[1][1] === 'Energia' && letta.widths[0] === 35 && letta.cells[1][0].background === '#fde047');
  tab.content[1].content[0].attrs = {}; tab.attrs.larghezze = null;
  const giu = T.leggi(C.scrivi(doc, st, dip).testo.split('\n'), 2).tabella;
  check('tabella v2: tolti colori e larghezze torna versione 1', giu.version === 1 && !giu.widths && !giu.cells);
}

// Una figura spostata dietro al testo: si riscrive col commento, mai senza.
{
  const md = corpi.find(([f]) => f === '06-album-figure.md')[1];
  const st = C.leggi(md, dip), doc = JSON.parse(JSON.stringify(st.doc));
  const fig = doc.content.find(n => n.type === 'zainoFigura' && n.attrs.commento);
  fig.attrs.stile = { ...fig.attrs.stile, layer: 'back' };
  const u = C.scrivi(doc, st, dip).testo;
  check('figura modificata: il commento zaino-figura c\'è e porta il livello nuovo', /<!-- zaino-figura \{[^}]*"layer":"back"[^]*"a4":\{"pagina":2/.test(u));
  check('figura modificata: AppuntiFigure la rilegge', !!F.leggi(u.split('\n'), u.split('\n').findIndex(r => r.includes('Disegno|60%'))));
}

console.log((ko ? '✗' : '✓') + ' Codec prototipo: ' + ok + ' controlli verdi, ' + ko + ' rossi su ' + corpi.length + ' campioni');
if (ko) process.exitCode = 1;
