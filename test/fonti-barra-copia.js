'use strict';
/* La copia di una barra delle Fonti non deve dipendere da dove il banco ha messo
   «Documenti ▾» nel momento in cui si copia (fonti/barra-copia.js spiega la gara).
   Il DOM qui è finto e minuscolo: ha solo ciò che la funzione tocca. */
const A = require('node:assert/strict');
const B = require('../App/assets/fonti/barra-copia.js');

class Nodo {
  constructor(tipo, id, classi) {
    this.tipo = tipo; this.id = id || ''; this.classi = new Set(classi || []);
    this.childNodes = []; this.parentNode = null;
    const io = this;
    this.classList = { remove(c) { io.classi.delete(c); }, contains(c) { return io.classi.has(c); } };
  }
  stacca() { const p = this.parentNode; if (p) { p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; } return this; }
  append(...figli) { for (const f of figli) { f.stacca(); f.parentNode = this; this.childNodes.push(f); } return this; }
  before(x) { const p = this.parentNode; x.stacca(); p.childNodes.splice(p.childNodes.indexOf(this), 0, x); x.parentNode = p; }
  replaceWith(x) { const p = this.parentNode; x.stacca(); p.childNodes[p.childNodes.indexOf(this)] = x; x.parentNode = p; this.parentNode = null; }
  contains(x) { for (let n = x; n; n = n.parentNode) if (n === this) return true; return false; }
  cloneNode() { const c = new Nodo(this.tipo, this.id, [...this.classi]); for (const f of this.childNodes) c.append(f.cloneNode(true)); return c; }
  querySelectorAll() { const out = []; (function giro(n) { for (const f of n.childNodes) { if (f.id) out.push(f); giro(f); } })(this); return out; }
  ids() { return this.querySelectorAll().map(e => e.id); }
}
const el = (id, classi) => new Nodo('elemento', id, classi);

/* La barra della Fonte com'è nel monolite, in piccolo: «Documenti ▾» è il primo comando. */
function barra() {
  const b = el('', ['pdfbar']);
  const doc = el('pdfDoc', ['tbtn']);
  const pagine = el('', ['pdfpag']).append(el('pdfPrev'), el('pdfPagN'), el('pdfPagIn'), el('pdfNext'));
  b.append(doc, pagine, el('pdfZoomLvl'), el('pdfEvid'));
  return { b, doc };
}
/* Ciò che fa `bancoAggiornaDocumenti`: un commento al posto del selettore, e il selettore nella testata. */
function portaInTestata(selettore) {
  const posto = new Nodo('commento');
  selettore.before(posto); selettore._bancoPosto = posto; selettore.classi.add('bselettore');
  const testata = el('', ['bdoc']).append(selettore);
  return { posto, testata };
}
const due = id => id.replace(/^pdf/, 'pdf2');
let n = 0;
const ok = (che, fn) => { fn(); n++; };

ok('selettore ancora nella barra: la copia è la barra, con gli id rinominati', () => {
  const { b, doc } = barra();
  const c = B.copia(b, doc, due);
  A.deepEqual(c.ids(), ['pdf2Doc', 'pdf2Prev', 'pdf2PagN', 'pdf2PagIn', 'pdf2Next', 'pdf2ZoomLvl', 'pdf2Evid']);
  A.deepEqual(b.ids(), ['pdfDoc', 'pdfPrev', 'pdfPagN', 'pdfPagIn', 'pdfNext', 'pdfZoomLvl', 'pdfEvid'], 'il modello non si tocca');
});

ok('⚠️ il banco ha già portato il selettore nella testata: la copia lo ha lo stesso, al suo posto', () => {
  const { b, doc } = barra();
  const { posto, testata } = portaInTestata(doc);
  A.equal(b.contains(doc), false, 'premessa: nel modello il selettore non c’è più');
  const c = B.copia(b, doc, due);
  A.deepEqual(c.ids(), ['pdf2Doc', 'pdf2Prev', 'pdf2PagN', 'pdf2PagIn', 'pdf2Next', 'pdf2ZoomLvl', 'pdf2Evid'], 'stesso ordine di quando il selettore era nella barra');
  const copiato = c.childNodes[0];
  A.equal(copiato.id, 'pdf2Doc');
  A.equal(copiato.classList.contains('bselettore'), false, 'la copia non si dichiara «in testata»');
  A.equal(copiato.classList.contains('tbtn'), true, 'le altre classi restano');
  // L’originale resta dov’era, e il suo segnaposto pure: il banco deve poterlo riportare indietro.
  A.equal(doc.parentNode, testata); A.equal(doc.id, 'pdfDoc'); A.equal(doc.classList.contains('bselettore'), true);
  A.equal(posto.parentNode, b); A.equal(b.childNodes[0], posto);
});

ok('il segnaposto può stare annidato: conta la strada, non il primo commento che si trova', () => {
  const b = el('', ['pdfbar']);
  const altroCommento = new Nodo('commento');
  const gruppo = el('', ['gruppo']);
  const doc = el('pdf2Doc');
  b.append(altroCommento, el('pdf2Prev'), gruppo.append(el('pdf2Tinta'), doc), el('pdf2Evid'));
  portaInTestata(doc);
  const c = B.copia(b, doc, id => id.replace(/^pdf2/, 'pdf7'));
  A.deepEqual(c.ids(), ['pdf7Prev', 'pdf7Tinta', 'pdf7Doc', 'pdf7Evid']);
  A.equal(c.childNodes[0].tipo, 'commento', 'il commento estraneo resta un commento');
  A.equal(c.childNodes[2].childNodes[1].id, 'pdf7Doc');
});

ok('un selettore fuori posto senza segnaposto è un errore dichiarato, non una barra monca', () => {
  const { b, doc } = barra();
  doc.stacca(); el('', ['bdoc']).append(doc);
  A.throws(() => B.copia(b, doc, due), /selettore del documento/);
  // …e anche se il segnaposto esiste ma sta in un’altra barra.
  const altra = barra(); portaInTestata(altra.doc); doc._bancoPosto = altra.doc._bancoPosto;
  A.throws(() => B.copia(b, doc, due), /selettore del documento/);
});

ok('nessun selettore da riportare: copia semplice', () => {
  const { b } = barra();
  A.equal(B.copia(b, null, due).ids().length, 7);
});

ok('percorso e segui si corrispondono', () => {
  const { b } = barra();
  const dentro = b.childNodes[1].childNodes[2];
  A.deepEqual(B.percorso(b, dentro), [1, 2]);
  A.equal(B.segui(b, [1, 2]), dentro);
  A.equal(B.percorso(b, el('fuori')), null);
  A.equal(B.segui(b, [9, 9]), null);
});

console.log('✓ Copia della barra delle Fonti: selettore in barra, in testata, annidato, senza posto, assente (' + n + ' casi)');
