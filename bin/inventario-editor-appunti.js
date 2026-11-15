#!/usr/bin/env node
'use strict';
/**
 * Inventario dei punti in cui APPUNTI tocca il motore dell'editor (EasyMDE +
 * CodeMirror 5) — la parte CONTATA della matrice di Ticket 0A.
 *
 *   node bin/inventario-editor-appunti.js            → Markdown su stdout
 *   node bin/inventario-editor-appunti.js --json     → gli stessi dati in JSON
 *
 * ⚠️ Perché è un programma e non una tabella scritta a mano. `App/StudIA.html`
 * si muove sotto i piedi (23 mila righe, tre commit in due giorni sull'area
 * APPUNTI): i confini delle funzioni e i numeri di riga si CALCOLANO al momento
 * dalle sentinelle, mai da un grep di ieri. La tabella in
 * `docs/appunti-visuale/inventario-editor.md` è l'uscita di questo file: se il
 * codice cambia, la si rigenera invece di ritoccarla.
 *
 * ⚠️ È un'analisi LESSICALE, e lo dichiara: riconosce le primitive per nome
 * (`replaceRange`, `isPreviewActive`, `.CodeMirror`…), salta le righe che
 * cominciano come un commento e attribuisce ogni occorrenza alla funzione
 * dichiarata più vicina sopra di lei. Basta per contare i contratti e trovare
 * i chiamanti; non sostituisce la lettura del codice, che la matrice del
 * rapporto fa voce per voce.
 */
const fs = require('fs');
const path = require('path');

const RADICE = path.join(__dirname, '..');
const MONOLITE = 'App/StudIA.html';
// I moduli del renderer. Fuori: le librerie vendorizzate (EasyMDE stessa, pdf.js,
// KaTeX…), i dati generati e i fogli minificati, che non sono codice di ZAINO.
const ESCLUSI = /(^|\/)(vendor|easymde|pdfjs|dati|presentazioni\/vendor)(\/|$)|\.min\.js$/;

/* Le famiglie di contratto. L'ordine conta: una riga può cadere in più famiglie
   e la conta è per occorrenza, non per riga. */
const FAMIGLIE = [
  { chiave: 'istanza', nome: 'Istanza EasyMDE (s.mde)', re: /\.mde\b(?!\.)/g },
  { chiave: 'easymde', nome: 'API EasyMDE', re: /\.mde\??\.(value|isPreviewActive|togglePreview|toggleSideBySide|isSideBySideActive|codemirror)\b/g },
  { chiave: 'cm-documento', nome: 'CodeMirror · testo e coordinate', re: /\.(getValue|setValue|getRange|replaceRange|replaceSelection|getLine|lastLine|lineCount|posFromIndex|indexFromPos|getTokenTypeAt)\(/g },
  { chiave: 'cm-selezione', nome: 'CodeMirror · cursore e selezione', re: /(?<!window|document|ownerDocument)\.(getCursor|setCursor|setSelection|setSelections|listSelections|getSelection|somethingSelected)\(/g },
  { chiave: 'cm-storia', nome: 'CodeMirror · cronologia', re: /\.(getHistory|setHistory|clearHistory|historySize|changeGeneration)\(|\b(?:cm|codemirror)\[(?:az)\]\(|\b(?:cm|codemirror)\.(?:undo|redo)\(/g },
  { chiave: 'cm-vista', nome: 'CodeMirror · scorrimento e geometria', re: /\.(getScrollInfo|lineAtHeight|coordsChar|cursorCoords)\(|\b(?:cm|codemirror)\.(?:scrollTo|scrollIntoView|refresh)\(/g },
  { chiave: 'cm-eventi', nome: 'CodeMirror · eventi e opzioni', re: /\b(?:cm|codemirror|editor)\.(?:on|off)\(\s*['"]\w+['"]|\.(getOption|setOption)\(/g },
  { chiave: 'cm-fuoco', nome: 'CodeMirror · fuoco', re: /\b(?:cm|codemirror)\.focus\(/g },
  { chiave: 'dom', nome: 'DOM del motore (classi EasyMDE/CodeMirror)', re: /\.CodeMirror\b|CodeMirror-[\w-]+|editor-preview[\w-]*|editor-toolbar|EasyMDEContainer|sided--no-fullscreen/g },
  { chiave: 'mappa', nome: 'Mappa dei blocchi .mdb', re: /\bmdb-edit\b|\.mdb\b|'mdb'|"mdb"|data-da\b|dataset\.da\b|data-edit\b/g },
];

/* Le funzioni-ponte della matrice: per ognuna si contano i CHIAMANTI (righe che
   la invocano, esclusa la dichiarazione) e le prove che la nominano. */
const PONTI = ['ensureMde', 'renderNoteMd', 'noteCaricaCorpo', 'noteSave', 'noteFlushStato', 'noteInserisci',
  'noteScriviAlCursore', 'noteTrasferisci', 'noteOpen', 'noteRicorda', 'noteCronologia', 'noteCronologiaComandi',
  'noteAnteprimaRidisegna', 'noteAlternaAnteprima', 'noteAlternaVista', 'mdbChiudi', 'mdbApri', 'mdbVicino',
  'mdbPuntoCliccato', 'noteComandoRapido', 'noteDataOdierna', 'noteVaiAlPunto', 'rigaVaiAlSegno', 'rigaSegna',
  'noteSalvaRispostaAI', 'insertEmoji', 'noteCollegaCallout', 'fotoSostituisciInserimento', 'noteInvito', 'noteSvuota'];
/* Il nome globale e il file: una prova Node fa `require('../App/assets/appunti/scrivibile.js')`
   e non nomina mai `AppuntiScrivibile`, quindi si cercano tutti e due. */
const FILE_MODULO = { AppuntiSalvataggio: 'appunti/salvataggio', RimandiSintassi: 'rimandi/sintassi', AppuntiA4: 'appunti/a4',
  AppuntiScrivibile: 'appunti/scrivibile', AppuntiFigure: 'appunti/figure', AppuntiFigureUI: 'appunti/figure-ui',
  AppuntiTabelle: 'appunti/tabelle', AppuntiTabelleUI: 'appunti/tabelle-ui', AppuntiSegno: 'appunti/segno',
  AppuntiStrumenti: 'appunti/strumenti-ui', AppuntiAnnotaUI: 'appunti/annotazioni-ui', AppuntiCitazione: 'appunti/citazione',
  EvidenzeAppunti: 'evidenze/appunti-ui', AppuntiImporta: 'appunti/importa', AppuntiDocumento: 'appunti/documento', AppuntiExportDOM: 'appunti/export-dom', AppuntiRiquadri: 'appunti/riquadri', AppuntiElenco: 'appunti/elenco', UiToolbar: 'interfaccia/toolbar' };
const MODULI = ['AppuntiSalvataggio', 'RimandiSintassi', 'AppuntiA4', 'AppuntiScrivibile', 'AppuntiFigure',
  'AppuntiFigureUI', 'AppuntiTabelle', 'AppuntiTabelleUI', 'AppuntiSegno', 'AppuntiStrumenti', 'AppuntiAnnotaUI',
  'AppuntiCitazione', 'EvidenzeAppunti', 'AppuntiImporta', 'AppuntiDocumento', 'AppuntiExportDOM', 'AppuntiRiquadri', 'AppuntiElenco', 'UiToolbar'];

function leggi(rel) { return fs.readFileSync(path.join(RADICE, rel), 'utf8'); }
function elenca(dir) {
  const out = [];
  for (const e of fs.readdirSync(path.join(RADICE, dir), { withFileTypes: true })) {
    const rel = dir + '/' + e.name;
    if (ESCLUSI.test(rel)) continue;
    if (e.isDirectory()) out.push(...elenca(rel));
    else if (/\.js$/.test(e.name)) out.push(rel);
  }
  return out.sort();
}
function commento(riga) { return /^\s*(\*|\/\/|\/\*|<!--)/.test(riga); }

/* Le zone del monolite: <style>, <script>, markup. Un `.CodeMirror` dentro un
   foglio di stile è un contratto anche lui (il nuovo motore non lo avrà), ma di
   natura diversa da una chiamata: si contano a parte. */
function zone(righe) {
  const z = new Array(righe.length); let zona = 'markup';
  for (let i = 0; i < righe.length; i++) {
    const r = righe[i];
    if (/<style[\s>]/.test(r)) zona = 'css';
    else if (/<script[\s>]/.test(r) && !/<\/script>/.test(r)) zona = 'js';
    z[i] = zona;
    if (/<\/style>/.test(r) || /<\/script>/.test(r)) zona = 'markup';
  }
  return z;
}

/* La funzione dichiarata più vicina SOPRA l'occorrenza (o prima di lei sulla
   stessa riga, per i moduli scritti a righe lunghe). Nel monolite si guardano
   solo le dichiarazioni a inizio riga: è la sentinella con cui il file è scritto. */
// Solo a colonna zero: le funzioni annidate (`altriStato` dentro `ensureMde`,
// `concludi` dentro `noteSave`) sono parte di chi le contiene, non contratti a sé.
const DICH_MONO = /^(?:async\s+)?function\s+([\w$]+)\s*\(/;
/* Le sentinelle di sezione del monolite: `/* ===== TITOLO`. */
const SEZIONE = /^\/\*\s*=+\s*(.*?)\s*=*\s*$/;
/* ⚠️ La mappa concettuale usa ANCHE lei `data-da`/`data-a` (gli archi vanno «da»
   un nodo «a» un altro) e la lavagna PDF ha un suo `data-edit`: stessi nomi,
   altro significato. Senza questo filtro l'inventario attribuiva ad APPUNTI
   quattro funzioni della mappa e una dei gesti PDF. Si escludono per sezione,
   per prefisso di funzione e per cartella, e il numero escluso si stampa. */
const FUORI_AMBITO = { sezione: /\bL[1-4]\b|MAPP|archi/i, funzione: /^mappa/, file: /^App\/assets\/(mappa|fonti\/gesti\.js)/ };
const DICH_MOD = /(?:function\s+([\w$]+)\s*\(|(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)|([\w$]+)\s*:\s*(?:async\s*)?function\b)/g;
function contenitore(righe, i, col, monolite) {
  if (monolite) {
    for (let k = i; k >= 0; k--) { const m = DICH_MONO.exec(righe[k]); if (m) return { nome: m[1], riga: k + 1 }; }
    return { nome: '(fuori da funzione)', riga: 0 };
  }
  for (let k = i; k >= 0; k--) {
    const testo = k === i ? righe[k].slice(0, col) : righe[k];
    let ultimo = null, m; DICH_MOD.lastIndex = 0;
    while ((m = DICH_MOD.exec(testo))) ultimo = m[1] || m[2] || m[3];
    if (ultimo) return { nome: ultimo, riga: k + 1 };
  }
  return { nome: '(modulo)', riga: 0 };
}

function sezioni(righe) {
  const out = new Array(righe.length); let cur = '';
  righe.forEach((r, i) => { const m = SEZIONE.exec(r); if (m && /=====/.test(r)) cur = m[1]; out[i] = cur; });
  return out;
}
function analizza(rel) {
  const testo = leggi(rel), righe = testo.split('\n'), monolite = rel === MONOLITE;
  const z = monolite ? zone(righe) : null, sez = monolite ? sezioni(righe) : null, occ = [];
  let saltate = 0, fuori = 0;
  righe.forEach((r, i) => {
    const zona = monolite ? z[i] : 'js';
    if (commento(r)) { if (FAMIGLIE.some(f => new RegExp(f.re.source).test(r))) saltate++; return; }
    for (const f of FAMIGLIE) {
      f.re.lastIndex = 0; let m;
      while ((m = f.re.exec(r))) {
        const c = zona === 'js' ? contenitore(righe, i, m.index, monolite) : { nome: '(' + zona + ')', riga: 0 };
        const sezione = sez ? sez[i] : '';
        if ((f.chiave === 'mappa' || f.chiave === 'dom') && (FUORI_AMBITO.file.test(rel) || FUORI_AMBITO.funzione.test(c.nome) || (sezione && FUORI_AMBITO.sezione.test(sezione)) && !/\.mdb\b|mdb-edit|note-/.test(r))) { fuori++; continue; }
        occ.push({ file: rel, riga: i + 1, zona, sezione, famiglia: f.chiave, primitiva: m[0].replace(/^\./, '').replace(/\($/, ''), funzione: c.nome, rigaFunzione: c.riga });
      }
    }
  });
  return { occ, saltate, fuori, righe: righe.length };
}

function chiamanti(file, testo, nome) {
  const re = new RegExp('(^|[^\\w$.])' + nome.replace(/\$/g, '\\$') + '\\s*\\(', 'g'), out = [];
  testo.split('\n').forEach((r, i) => {
    if (commento(r) || new RegExp('function\\s+' + nome + '\\s*\\(').test(r)) return;
    re.lastIndex = 0; let n = 0; while (re.exec(r)) n++;
    // Anche il riferimento senza parentesi (window.noteSave, root.noteSave(...)) è un chiamante.
    const rif = new RegExp('(?:window|root)\\??\\.' + nome + '\\b').test(r) ? 1 : 0;
    if (n || rif) out.push({ file, riga: i + 1, volte: Math.max(n, rif) });
  });
  return out;
}

function proveChe(nome) {
  const dirs = ['test', 'test/cdp'], out = [], file = FILE_MODULO[nome];
  for (const d of dirs) for (const f of fs.readdirSync(path.join(RADICE, d))) {
    if (!/\.js$/.test(f) || f === 'cdp.js') continue;
    const t = leggi(d + '/' + f);
    if (new RegExp('\\b' + nome + '\\b').test(t) || (file && new RegExp('assets/' + file + '(\\.js)?[\x27"]').test(t))) out.push(d + '/' + f);
  }
  return out;
}

function inventario() {
  const file = [MONOLITE, ...elenca('App/assets')];
  const per = {}, tutte = [];
  for (const f of file) { const a = analizza(f); per[f] = a; tutte.push(...a.occ); }
  const testi = Object.fromEntries(file.map(f => [f, leggi(f)]));
  const ponti = PONTI.map(nome => {
    const decl = testi[MONOLITE].split('\n').findIndex(r => new RegExp('^\\s{0,2}(?:async\\s+)?function\\s+' + nome + '\\s*\\(').test(r));
    const ch = file.flatMap(f => chiamanti(f, testi[f], nome));
    return { nome, riga: decl + 1, chiamanti: ch, prove: proveChe(nome) };
  });
  const moduli = MODULI.map(nome => {
    const usi = file.flatMap(f => testi[f].split('\n').map((r, i) => ({ r, i })).filter(x => !commento(x.r) && new RegExp('\\b' + nome + '\\.\\w+').test(x.r)).map(x => ({ file: f, riga: x.i + 1, metodi: [...new Set([...x.r.matchAll(new RegExp('\\b' + nome + '\\.(\\w+)', 'g'))].map(m => m[1]))] })));
    return { nome, usi, prove: proveChe(nome) };
  });
  return { file: Object.keys(per).filter(f => per[f].occ.length), per, tutte, ponti, moduli };
}

function md(inv) {
  const L = [];
  const conta = (arr, k) => arr.reduce((o, x) => (o[x[k]] = (o[x[k]] || 0) + 1, o), {});
  L.push('# Inventario dei contatti fra APPUNTI e il motore dell’editor', '');
  L.push('> Generato da `node bin/inventario-editor-appunti.js`: non si ritocca a mano, si rigenera.');
  L.push('> Analisi lessicale (vedi la testata del programma): righe di commento escluse, ogni occorrenza');
  L.push('> attribuita alla funzione dichiarata più vicina sopra di lei.', '');
  const js = inv.tutte.filter(o => o.zona === 'js');
  L.push('## Totali', '');
  L.push('| famiglia | occorrenze nel codice JS | nel CSS del monolite |', '| --- | ---: | ---: |');
  for (const f of FAMIGLIE) {
    L.push('| ' + f.nome + ' | ' + js.filter(o => o.famiglia === f.chiave).length + ' | ' + inv.tutte.filter(o => o.zona === 'css' && o.famiglia === f.chiave).length + ' |');
  }
  L.push('| **totale** | **' + js.length + '** | **' + inv.tutte.filter(o => o.zona === 'css').length + '** |', '');
  const funz = new Set(js.map(o => o.file + '#' + o.funzione));
  L.push('Funzioni (o blocchi) che toccano il motore: **' + funz.size + '**, in **' + inv.file.length + '** file.', '');
  L.push('## Per file', '', '| file | occorrenze JS | CSS | funzioni |', '| --- | ---: | ---: | ---: |');
  for (const f of inv.file) {
    const o = inv.per[f].occ;
    L.push('| `' + f + '` | ' + o.filter(x => x.zona === 'js').length + ' | ' + o.filter(x => x.zona === 'css').length + ' | ' + new Set(o.filter(x => x.zona === 'js').map(x => x.funzione)).size + ' |');
  }
  L.push('', '## Per funzione', '', 'Primitive usate, con le righe. La riga della funzione è quella della sua dichiarazione.', '');
  L.push('| file | funzione (riga) | primitive | righe |', '| --- | --- | --- | --- |');
  const gruppi = {};
  for (const o of js) (gruppi[o.file + '#' + o.funzione + '#' + o.rigaFunzione] ||= []).push(o);
  for (const k of Object.keys(gruppi).sort((a, b) => { const [fa, , ra] = a.split('#'), [fb, , rb] = b.split('#'); return fa === fb ? ra - rb : (fa === MONOLITE ? -1 : fb === MONOLITE ? 1 : fa.localeCompare(fb)); })) {
    const o = gruppi[k], c = conta(o, 'primitiva');
    const prim = Object.keys(c).sort().map(p => p + (c[p] > 1 ? ' ×' + c[p] : '')).join(', ');
    const righe = [...new Set(o.map(x => x.riga))];
    L.push('| `' + o[0].file + '` | `' + o[0].funzione + '` (' + (o[0].rigaFunzione || '—') + ') | ' + prim + ' | ' + (righe.length > 8 ? righe.slice(0, 8).join(', ') + ' … (' + righe.length + ')' : righe.join(', ')) + ' |');
  }
  L.push('', '## Funzioni-ponte del monolite: chiamanti e prove', '');
  L.push('«Chiamanti» = righe che la invocano, dichiarazione esclusa; «prove» = file di `test/` e `test/cdp/` che la nominano (un indizio di copertura, non una garanzia).', '');
  L.push('| funzione | riga | chiamanti | dove | prove che la nominano |', '| --- | ---: | ---: | --- | --- |');
  for (const p of inv.ponti) {
    const dove = Object.entries(conta(p.chiamanti, 'file')).map(([f, n]) => '`' + f.replace('App/assets/', '') + '`×' + n).join(', ');
    L.push('| `' + p.nome + '` | ' + (p.riga || 'non trovata') + ' | ' + p.chiamanti.length + ' | ' + (dove || '—') + ' | ' + (p.prove.map(f => '`' + f.replace(/^test\//, '') + '`').join(', ') || '**nessuna**') + ' |');
  }
  L.push('', '## Moduli UMD toccati da APPUNTI', '', '| modulo | righe che lo usano | metodi usati | prove che lo nominano |', '| --- | ---: | --- | --- |');
  for (const m of inv.moduli) {
    const met = [...new Set(m.usi.flatMap(u => u.metodi))].sort().join(', ');
    L.push('| `' + m.nome + '` | ' + m.usi.length + ' | ' + met + ' | ' + (m.prove.map(f => '`' + f.replace(/^test\//, '') + '`').join(', ') || '**nessuna**') + ' |');
  }
  const salt = Object.values(inv.per).reduce((n, a) => n + a.saltate, 0), fuori = Object.values(inv.per).reduce((n, a) => n + a.fuori, 0);
  L.push('', 'Escluse dal conto: ' + salt + ' righe di commento che nominano una primitiva; ' + fuori + ' occorrenze di `data-da`/`data-edit`/classi omonime che appartengono alla mappa concettuale o ai gesti PDF.', '');
  return L.join('\n');
}

if (require.main === module) {
  const inv = inventario();
  if (process.argv.includes('--json')) process.stdout.write(JSON.stringify({ ponti: inv.ponti, moduli: inv.moduli, occorrenze: inv.tutte }, null, 1) + '\n');
  else process.stdout.write(md(inv));
}
module.exports = { inventario, md, FAMIGLIE };
