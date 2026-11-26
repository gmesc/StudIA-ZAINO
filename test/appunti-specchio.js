'use strict';
/**
 * Lo specchio fra la Scrittura visuale e il testo dell'appunto
 * (App/assets/appunti/specchio.js), senza Tiptap e senza DOM.
 *
 *   node test/appunti-specchio.js
 *
 * Le domande, nell'ordine:
 *  1. la differenza fra due testi è il tratto più corto che li rende uguali, e non
 *     taglia mai un'emoji a metà;
 *  2. a zero modifiche il corpo riscritto è identico, su tutto il corpus;
 *  3. ⚠️ dopo una rilettura (un inserimento fatto da fuori) l'annulla che rimette i
 *     blocchi della lettura di prima riscrive il file di prima BYTE PER BYTE — e il
 *     rosso: senza i sorgenti delle letture di prima le forme scritte a mano cambiano;
 *  4. due letture non danno mai la stessa identità a due blocchi;
 *  5. riga ↔ posizione: un punto del testo trova il blocco giusto nel documento, e il
 *     cursore del documento la riga dove un comando «al cursore» deve scrivere.
 */
const fs = require('fs');
const path = require('path');
const Sp = require('../App/assets/appunti/specchio.js');
const C = require('../App/assets/appunti/codec.js');
const R = require('../App/assets/rimandi/sintassi.js');
const F = require('../App/assets/appunti/figure.js');
const T = require('../App/assets/appunti/tabelle.js');
const Appunti = require('../lib/appunti.js');
const dip = { leggiRimando: R.leggi, leggiFigura: F.leggi, inizioFigura: F.inizio, scriviFigura: F.scrivi, leggiTabella: T.leggi, scriviTabella: T.scrivi };

const DIR = path.join(__dirname, 'fixtures', 'appunti-parita');
let ok = 0, ko = 0;
function check(nome, cond, dettaglio) { if (cond) ok++; else { ko++; console.error('  ✗ ' + nome + (dettaglio ? '\n      ' + dettaglio : '')); } }
const copia = x => JSON.parse(JSON.stringify(x));
const applica = (t, d) => (d ? t.slice(0, d.da) + d.testo + t.slice(d.a) : t);
const corpi = fs.readdirSync(DIR).filter(f => f.endsWith('.md')).map(f => [f, Appunti.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).body]);

// 1. La differenza
{
  check('differenza: testi uguali → nessuna', Sp.differenza('abc', 'abc') === null);
  const d = Sp.differenza('Il gatto nero', 'Il gatto molto nero');
  check('differenza: solo il tratto inserito', d && d.da === 9 && d.a === 9 && d.testo === 'molto ', JSON.stringify(d));
  const e = Sp.differenza('riga uno\nriga due\n', 'riga uno\n');
  check('differenza: un taglio in coda', e && e.da === 9 && e.a === 18 && e.testo === '', JSON.stringify(e));
  // Due emoji con la stessa metà alta: il tratto comune finirebbe a metà della coppia.
  const prima = 'Io 😀 qui', dopo = 'Io 😁 qui', f = Sp.differenza(prima, dopo);
  check('differenza: mai a metà di un\'emoji', f && f.testo === '😁' && applica(prima, f) === dopo, JSON.stringify(f));
  let tutte = true;
  for (const [a, b] of [['', 'x'], ['x', ''], ['aaa', 'aa'], ['aa', 'aaa'], ['abcabc', 'abc'], ['\n\n', '\n'], ['x😀', '😀']]) tutte = tutte && applica(a, Sp.differenza(a, b)) === b;
  check('differenza: applicata dà sempre il testo nuovo (casi limite)', tutte);
}

// 2. Zero modifiche
for (const [f, md] of corpi) {
  const s = Sp.crea(md, dip);
  check(f + ': a zero modifiche il corpo riscritto è identico', Sp.scrivi(s, s.stato.doc).testo === md);
}

// 3. L'annulla dopo una rilettura
{
  // Le forme che il serializer cambierebbe: le tiene in vita solo il sorgente conservato.
  const md1 = '# Ripasso\n\nUn _corsivo_ scritto a mano e una snake_case.\n\n* voce con l\'asterisco\n* altra voce\n\n> [!nota] Da ricordare\n> Vedi [p. 3](pdf:01#p=3).\n';
  check('il testo ha forme scritte a mano che il serializer cambia', C.scrivi(copia(C.leggi(md1, dip).doc), { originali: new Map(), coda: '' }, dip).testo !== md1);
  const s = Sp.crea(md1, dip);
  const prima = copia(s.stato.doc);
  // Un inserimento fatto da fuori (la chat accoda una citazione), poi la rilettura.
  // ⚠️ Senza a capo in fondo, come accoda noteInserisci: il bianco in coda cambia con la rilettura.
  const md2 = md1.replace(/\s*$/, '') + '\n\nAggiunto dalla chat: [p. 2](pdf:01#p=2)';
  const dopo = Sp.leggi(s, md2).doc;
  check('rilettura: il documento nuovo si riscrive identico al testo nuovo', Sp.scrivi(s, dopo).testo === md2);
  // L'annulla dell'editor rimette il documento di prima, con le identità di prima.
  const u = Sp.scrivi(s, prima);
  check('annulla dopo una rilettura: il file torna identico byte per byte', u.testo === md1, C.dimensione ? '' : '');
  const v = Sp.verifica(s, prima);
  check('annulla dopo una rilettura: il salvataggio non si rifiuta (il rimando tolto lo spiega l\'annulla)', v.ok, JSON.stringify(v.problemi));
  // ⚠️ Il rosso: con i soli sorgenti dell'ultima lettura, i blocchi di prima passano dal serializer.
  const soloUltima = { ...s.stato, originali: C.leggi(md2, dip, { prefisso: 'r2' }).originali };
  const rosso = C.scrivi(prima, soloUltima, dip).testo;
  check('annulla (rosso): senza i sorgenti di prima il file cambierebbe in punti non toccati', rosso !== md1);
}

// 4. Identità mai ripetute fra due letture
{
  const [, md] = corpi[0];
  const s = Sp.crea(md, dip), uno = [], due = [];
  const raccogli = (n, out) => { if (n.attrs && n.attrs.sid) out.push(n.attrs.sid); (n.content || []).forEach(x => raccogli(x, out)); };
  raccogli(s.stato.doc, uno); raccogli(Sp.leggi(s, md).doc, due);
  check('due letture: nessuna identità in comune', uno.length && due.length && !uno.some(x => due.includes(x)), uno.slice(0, 3) + ' / ' + due.slice(0, 3));
  check('due letture: i sorgenti di tutte e due restano', uno.concat(due).every(x => s.originali.has(x)));
}

// 5. Riga ↔ posizione
{
  const md = '# Titolo\n\nUn paragrafo\nsu due righe.\n\n- voce uno\n- voce due\n';
  const s = Sp.crea(md, dip), righe = md.split('\n'), m = s.mappa;
  const titolo = Sp.posizioneDiRiga(m, righe, 0, 4);
  check('riga → posizione: nel titolo, dopo il segno «# »', titolo && titolo.pos === 1 + 2, JSON.stringify(titolo));
  const par = Sp.posizioneDiRiga(m, righe, 3, 3);
  // Il paragrafo comincia dopo il titolo (2 + 6 caratteri = 8): dentro, «Un paragrafo» + a capo + 3.
  check('riga → posizione: seconda riga di un paragrafo', par && par.pos === 8 + 1 + 13 + 3, JSON.stringify(par));
  check('riga → posizione: una riga vuota va al blocco dopo', Sp.posizioneDiRiga(m, righe, 1, 0).blocco.tipo === 'paragraph');
  check('posizione → riga: il cursore nel paragrafo scrive in fondo al paragrafo', Sp.rigaDiPosizione(m, 12) === 3);
  check('posizione → riga: dentro l\'elenco, la sua ultima riga', Sp.rigaDiPosizione(m, m[m.length - 1].pos + 3) === 6);
  check('posizione → riga: oltre la fine, l\'ultimo blocco', Sp.rigaDiPosizione(m, 9999) === 6);
}

{
  const righe = ['## Un **titolo** [fonte](pdf:01#p=3) qui', '', '> Prima `a*b`,', '> quindi **qui**.'];
  const { mappa } = Sp.crea(righe.join('\n'), dip);
  const titolo = Sp.posizioneDiRiga(mappa, righe, 0, righe[0].lastIndexOf('qui') + 1);
  check('cursore dopo enfasi e rimando nel titolo', titolo?.pos === 1 + 'Un titolo fonte q'.length, JSON.stringify(titolo));
  const citazione = Sp.posizioneDiRiga(mappa, righe, 3, righe[3].lastIndexOf('qui') + 1);
  check('cursore dopo un a capo in una citazione', citazione?.pos === citazione?.blocco.pos + 1 + 'Prima a*b,\nquindi q'.length, JSON.stringify(citazione));
}

{
  const righe = ['1. genitore', '   1. **figlia**', '      seguito della voce', '2. ultima voce', '', '```js', 'let x = 2 * 3;', '```', ''];
  const { mappa } = Sp.crea(righe.join('\n'), dip);
  const figlia = Sp.posizioneDiRiga(mappa, righe, 2, righe[2].indexOf('seguito') + 3);
  check('cursore nella continuazione di una voce annidata', figlia?.pos === 15 + 'figlia\nseg'.length, JSON.stringify(figlia));
  const codice = Sp.posizioneDiRiga(mappa, righe, 6, 11);
  check('cursore nel codice senza contare il recinto', codice?.pos === codice?.blocco.pos + 1 + 11, JSON.stringify(codice));
  const ultimo = Sp.posizioneDiRiga(mappa, righe, 8, 0);
  check('cursore dalla riga vuota finale alla fine dell’ultimo blocco', ultimo?.pos === ultimo?.blocco.fine - 1, JSON.stringify(ultimo));
}

// 6. Il rifiuto detto a parole: il blocco per nome e per le sue prime parole, niente JSON.
{
  const md = 'Ciao.\n\n> [!nota] Nota\n> ddfdf **forte**\n';
  const s = Sp.crea(md, dip), doc = copia(s.stato.doc);
  const u = Sp.scrivi(s, doc), rotta = { ...u, testo: u.testo.replace('**forte**', 'forte') };
  const v = C.verifica(doc, s.stato, rotta, dip);
  const frase = Sp.inParole(v.problemi);
  check('rifiuto a parole: nomina il riquadro e le sue prime parole', !v.ok && /nel riquadro «Nota», che comincia con «ddfdf forte»/.test(frase), frase);
  check('rifiuto a parole: nessun JSON per chi scrive', !/[{}"]/.test(frase) && !/type|attrs/.test(frase), frase);
  const tok = Sp.inParole([{ tipo: 'token', token: { tipo: 'rimando-pdf', riga: 3, testo: '[p. 2](pdf:01#p=2)' } }]);
  check('rifiuto a parole: un rimando perso si dice rimando, con la riga', /si perderebbe un rimando alla riga 3/.test(tok), tok);
}

console.log((ko ? '✗' : '✓') + ' Specchio della Scrittura visuale: ' + ok + ' controlli verdi, ' + ko + ' rossi (differenza, zero modifiche, annulla dopo una rilettura, identità, riga ↔ posizione)');
if (ko) process.exitCode = 1;
