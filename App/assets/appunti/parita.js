/* ============================================================================
   appunti/parita.js — l'oracolo della parità Markdown di APPUNTI
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AppuntiParita = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
/**
 * L'oracolo della parità Markdown di APPUNTI: quali pezzi del dialetto ZAINO
 * contiene un testo, e quali di quei pezzi un giro parse → serialize ha perso.
 *
 * ⚠️ Perché un oracolo a TOKEN e non un diff. La byte-identità a zero modifiche
 * è il requisito (§4.3 del piano), ma quando manca un diff dice «è cambiato
 * qualcosa alla riga 12» e non «hai perso il rimando alla pagina 7». Chi decide
 * se si può salvare (§8.6: un token perso BLOCCA il salvataggio di quel
 * documento) ha bisogno della seconda risposta. Qui le due stanno insieme:
 * `confronta` dà l'identità, la prima differenza e l'elenco dei token persi.
 *
 * ⚠️ Funzione PURA, e si fa passare quello che non può leggere: la grammatica
 * dei rimandi arriva come `leggiRimando` (in produzione è
 * `RimandiSintassi.leggi`, invariante 7 — una grammatica sola). Così si prova
 * in Node senza DOM, senza vault e senza motore d'editor.
 *
 * ⚠️ «Conservato» vuol dire: il testo ESATTO del token compare nell'uscita
 * almeno tante volte quante nell'ingresso. È una regola severa di proposito —
 * un callout riscritto `> \[!nota]` non è «quasi conservato», è un riquadro che
 * alla riapertura non c'è più. Per i token che vivono di contesto (righe vuote,
 * a capo, riga insecabile) il testo include i vicini: «tre righe vuote» da sole
 * si troverebbero ovunque.
 *
 * Nato fra le prove del Ticket 0A (test/parita/token.js); dal Ticket 1 è un modulo
 * dell'app, perché il codec (appunti/codec.js) lo usa per rifiutare un salvataggio
 * che perderebbe qualcosa (§8.6 del piano APPUNTI visuale).
 */

const ID_FIGURA = /^<!-- zaino-figura (.*) -->$/;
const CALLOUT = /^>\s*\[!([A-Za-zàèéìòù-]+)\]\s*(.*)$/;
const RECINTO = /^\s*(`{3,}|~{3,})(.*)$/;
const VOCE = /^(\s*)([-*+]|\d+[.)])\s+(\[[ xX]\]\s+)?/;
const IMMAGINE = /!\[((?:[^\[\]]|\[[^\]]*\])*)\]\(([^)\s]+)\)/g;
const LINK = /(^|[^!])\[((?:[^\[\]]|\\\[|\\\]|\[[^\]]*\])*)\]\(([^)\s]+)\)/g;
const SEP_TABELLA = /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/;

function vuota(l) { return !String(l).replace(/[ \t\r]+/g, '').length; }
function contesto(s, n, coda) { s = String(s); return coda ? s.slice(-n) : s.slice(0, n); }

/**
 * I token di un testo Markdown ZAINO, nell'ordine in cui compaiono.
 * @param {string} md        il CORPO dell'appunto (o il file intero, se si vuole
 *                           vedere che cosa succede al frontmatter)
 * @param {{leggiRimando?: (url:string)=>({tipo:string}|null)}} [dip]
 * @returns {{tipo:string, testo:string, riga:number}[]}
 */
function estrai(md, dip) {
  const leggiRimando = (dip && dip.leggiRimando) || (() => null);
  const righe = String(md == null ? '' : md).split('\n'), out = [];
  const metti = (tipo, testo, riga) => out.push({ tipo, testo, riga: riga + 1 });
  let i = 0;
  // Il frontmatter c'è solo in testa al file: altrove `---` è una linea.
  if (righe[0] === '---') {
    const fine = righe.indexOf('---', 1);
    if (fine > 0) { metti('frontmatter', righe.slice(0, fine + 1).join('\n'), 0); i = fine + 1; }
  }
  let precedentePiena = -1;
  while (i < righe.length) {
    const r = righe[i];
    /* I recinti per primi: dentro un blocco di codice niente è sintassi, e
       contarci un «link» vorrebbe dire accusare il motore di perdere ciò che
       non era un link. */
    const rec = RECINTO.exec(r);
    if (rec) {
      const segno = rec[1], chiude = new RegExp('^\\s*' + segno[0] + '{' + segno.length + ',}\\s*$');
      let j = i + 1; while (j < righe.length && !chiude.test(righe[j])) j++;
      const blocco = righe.slice(i, Math.min(j, righe.length - 1) + 1).join('\n');
      metti(rec[2].trim() === 'zaino-tabella' ? 'zaino-tabella' : 'codice-blocco', blocco, i);
      precedentePiena = Math.min(j, righe.length - 1); i = precedentePiena + 1; continue;
    }
    if (r.trim() === '$$') {
      let j = i + 1; while (j < righe.length && righe[j].trim() !== '$$') j++;
      metti('formula-blocco', righe.slice(i, Math.min(j, righe.length - 1) + 1).join('\n'), i);
      precedentePiena = Math.min(j, righe.length - 1); i = precedentePiena + 1; continue;
    }
    if (vuota(r)) {
      /* Le righe vuote SI CONTANO (renderNoteMd le rende una per una): una
         corsa di due o più fra due righe piene è bianco voluto. */
      let j = i; while (j < righe.length && vuota(righe[j])) j++;
      const n = j - i;
      if (n >= 2 && precedentePiena >= 0 && j < righe.length) {
        metti('vuote', contesto(righe[precedentePiena], 12, true) + '\n'.repeat(n + 1) + contesto(righe[j], 12), i);
      }
      i = j; continue;
    }
    // Riga fatta solo di bianco, con almeno un insecabile: il «bianco visibile».
    if (/ /.test(r) && !r.replace(/[\s ]/g, '').length) {
      metti('nbsp', [righe[i - 1] ?? '', r, righe[i + 1] ?? ''].join('\n'), i);
      precedentePiena = i; i++; continue;
    }
    const c = CALLOUT.exec(r);
    if (c) {
      metti('callout', r, i);
      // Due riquadri attaccati restano DUE solo se la riga di prima resta lì.
      if (i > 0 && /^>/.test(righe[i - 1])) metti('callout-contigui', righe[i - 1] + '\n' + r, i);
    }
    if (/^#{1,6}\s/.test(r)) metti('titolo', r, i);
    if (r.trim() === '---' || r.trim() === '***') metti('linea', [righe[i - 1] ?? '', r, righe[i + 1] ?? ''].join('\n'), i);
    const v = VOCE.exec(r);
    if (v) {
      metti(v[3] ? 'compito' : 'elenco', r, i);
      if (v[1].length >= 2) metti('elenco-annidato', r, i);
    }
    if (r.includes('|') && SEP_TABELLA.test(righe[i + 1] || '')) {
      let j = i + 1; while (j + 1 < righe.length && righe[j + 1].includes('|') && righe[j + 1].trim()) j++;
      metti('tabella-gfm', righe.slice(i, j + 1).join('\n'), i);
      precedentePiena = j; i = j + 1; continue;
    }
    // A capo: forzato (due spazi o barra inversa) o semplice (vale a capo negli appunti).
    const dopo = righe[i + 1];
    if (dopo != null && !vuota(dopo)) {
      if (/( {2,}|\\)$/.test(r)) metti('a-capo-forzato', r + '\n' + dopo, i);
      else if (!/^(>|\s*([-*+]|\d+[.)])\s|#|\||<!--)/.test(r) && !/^(>|\s*([-*+]|\d+[.)])\s|#|\||<!--|:::|\[\^)/.test(dopo) && !CALLOUT.test(dopo)) metti('a-capo-semplice', r + '\n' + dopo, i);
    }
    // Commenti HTML: quello della figura appartiene all'immagine sopra di lui.
    for (const m of r.matchAll(/<!--[\s\S]*?-->/g)) {
      if (ID_FIGURA.test(r.trim())) metti('figura-zaino', (righe[i - 1] || '') + '\n' + r, i);
      else metti('commento-html', m[0], i);
    }
    for (const m of r.matchAll(IMMAGINE)) {
      const tipo = (leggiRimando(m[2]) || {}).tipo;
      metti(tipo === 'album' ? 'album' : tipo === 'fig' ? 'figura-capitolo' : 'immagine', m[0], i);
    }
    for (const m of r.matchAll(LINK)) {
      const testo = m[0].slice(m[1].length), url = m[3], ref = leggiRimando(url);
      if (ref && ref.tipo === 'ev') metti('evidenza', testo, i);
      else if (ref) metti('rimando-' + ref.tipo, testo, i);
      else metti('link', testo, i);
    }
    for (const m of r.matchAll(/<(https?:[^>\s]+)>/g)) metti('link-automatico', m[0], i);
    for (const m of r.matchAll(/\[\[[^\]\n]+\]\]/g)) metti('wikilink', m[0], i);
    for (const m of r.matchAll(/\[\^[^\]\s]+\]:?/g)) metti('ignota-nota', m[0], i);
    if (/%%.*%%/.test(r) || /^:::/.test(r) || /\s\^[a-z0-9-]+$/.test(r)) metti('ignota', r, i);
    for (const m of r.replace(/`[^`]*`/g, '').matchAll(/(^|[^$\\])\$([^$\n]+)\$(?!\$)/g)) metti('formula', '$' + m[2] + '$', i);
    for (const m of r.matchAll(/`[^`\n]+`/g)) metti('codice', m[0], i);
    if (/\\[\\`*_[\]#!|>]/.test(r)) metti('escape', r, i);
    if (/\S {2,}\S/.test(r)) metti('spazi', r, i);
    precedentePiena = i; i++;
  }
  return out;
}

function occorrenze(testo, pezzo) {
  if (!pezzo) return 0;
  let n = 0, k = 0;
  while ((k = testo.indexOf(pezzo, k)) >= 0) { n++; k += pezzo.length; }
  return n;
}

/** Dove due testi cominciano a divergere: riga e colonna 1-based, con un pezzo di contesto. */
function primaDifferenza(a, b) {
  a = String(a); b = String(b);
  if (a === b) return null;
  let k = 0; while (k < a.length && k < b.length && a[k] === b[k]) k++;
  const prima = a.slice(0, k), riga = prima.split('\n').length, colonna = k - prima.lastIndexOf('\n');
  return { indice: k, riga, colonna, atteso: JSON.stringify(a.slice(k, k + 40)), ottenuto: JSON.stringify(b.slice(k, k + 40)) };
}

/**
 * Il confronto fra ciò che è entrato e ciò che è uscito da un giro del motore.
 * @returns {{identico:boolean, differenza:object|null, token:object[], persi:object[]}}
 */
function confronta(ingresso, uscita, dip) {
  const token = estrai(ingresso, dip), visti = new Map();
  for (const t of token) {
    const chiave = t.tipo + '\u0000' + t.testo;
    if (!visti.has(chiave)) visti.set(chiave, { ...t, attese: occorrenze(ingresso, t.testo), trovate: occorrenze(uscita, t.testo) });
  }
  const tutti = [...visti.values()].map(t => ({ ...t, conservato: t.trovate >= t.attese }));
  return { identico: ingresso === uscita, differenza: primaDifferenza(ingresso, uscita), token: tutti, persi: tutti.filter(t => !t.conservato) };
}

/** La chiave con cui una perdita si dichiara nelle attese: tipo e testo esatto. */
function chiave(t) { return t.tipo + ' · ' + t.testo; }

/**
 * Le perdite osservate contro quelle DICHIARATE. Verde solo se coincidono:
 * una perdita non dichiarata è un guasto nuovo, una dichiarata che non avviene
 * più è un'attesa scaduta — e lasciarla nel file vorrebbe dire che la prossima
 * volta che ricompare nessuno se ne accorge.
 */
function verdetto(osservato, attese) {
  const persi = new Set(osservato.persi.map(chiave)), dichiarati = new Set((attese && attese.perdite) || []);
  const inattese = [...persi].filter(k => !dichiarati.has(k)), scadute = [...dichiarati].filter(k => !persi.has(k));
  const identitaOk = !attese || attese.identico === undefined || attese.identico === osservato.identico;
  return { ok: !inattese.length && !scadute.length && identitaOk, inattese, scadute, identitaOk };
}

  return { estrai, confronta, verdetto, chiave, primaDifferenza, occorrenze };
}));
