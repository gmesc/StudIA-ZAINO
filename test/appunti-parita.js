'use strict';
/**
 * Sonda di parità Markdown di APPUNTI (Ticket 0A del piano APPUNTI visuale).
 *
 *   node test/appunti-parita.js                  la parte pura (sempre) + il motore, se c'è
 *   node test/appunti-parita.js --rapporto       in più, la tabella token per token
 *   STUDIA_TIPTAP_DIR=<cartella> node test/appunti-parita.js
 *                                                dove cercare Tiptap installato
 *   node test/appunti-parita.js --aggiorna-attese
 *                                                riscrive le perdite DICHIARATE (gesto esplicito)
 *
 * Che cosa prova, in tre parti:
 *
 *  1. **Il corpus è quello che dice di essere.** Ogni gruppo del §7.1 ha i suoi
 *     token; ogni rimando del corpus lo riconosce `RimandiSintassi` (la
 *     grammatica unica), ogni tabella `AppuntiTabelle`, ogni figura
 *     `AppuntiFigure`. Un corpus che sbaglia la sintassi proverebbe la parità su
 *     un dialetto che l'app non scrive.
 *  2. **L'oracolo sa diventare rosso.** A zero modifiche nessuna perdita; con un
 *     «motore» finto che fa i guasti misurati il 4 novembre (escape dei
 *     wikilink, callout fusi, bianco compresso, commenti tolti) ogni guasto
 *     viene nominato; e `verdetto` boccia una perdita non dichiarata e
 *     un'attesa scaduta. ⚠️ Una prova non si crede finché non la si sa far
 *     diventare rossa: questi controlli SONO quel rosso, tenuto nella prova.
 *  3. **Il motore vero, se c'è.** Tiptap 3.32.2 nella configurazione
 *     dell'esperimento (`docs/esperimenti/tiptap-appunti/verifica.cjs`, protocolli
 *     ZAINO abilitati): corpo → parse → serialize, byte per byte e token per
 *     token, e un secondo giro per vedere se il risultato si ferma. Le perdite
 *     si confrontano con quelle DICHIARATE in `attese-tiptap-3.32.2.json`:
 *     verde solo se coincidono, in tutti e due i versi.
 *
 * ⚠️ Perché la parte 3 può mancare. Tiptap NON è una dipendenza dell'app (e non
 * deve diventarlo prima del gate): vive nella cartella dell'esperimento, che si
 * installa a parte (`npm ci --ignore-scripts` lì dentro, vedi
 * VERIFICA-TIPTAP-APPUNTI.md). Senza, la prova lo DICE e verifica solo le parti
 * 1 e 2 — che è il motivo per cui può stare nella catena `npm test`: è verde per
 * costruzione, non perché nasconde le perdite.
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const T = require('../App/assets/appunti/parita.js');
const R = require('../App/assets/rimandi/sintassi.js');
const Tabelle = require('../App/assets/appunti/tabelle.js');
const Figure = require('../App/assets/appunti/figure.js');
const Appunti = require('../lib/appunti.js');

const DIR = path.join(__dirname, 'fixtures', 'appunti-parita');
const INDICE = JSON.parse(fs.readFileSync(path.join(DIR, 'indice.json'), 'utf8'));
const VERSIONE = '3.32.2';
const ATTESE = path.join(DIR, 'attese-tiptap-' + VERSIONE + '.json');
const dip = { leggiRimando: R.leggi };
const args = new Set(process.argv.slice(2));

let ok = 0, ko = 0;
function check(nome, cond, dettaglio) {
  if (cond) { ok++; return; }
  ko++; console.error('  ✗ ' + nome + (dettaglio ? '\n      ' + dettaglio : ''));
}

const fixture = fs.readdirSync(DIR).filter(f => f.endsWith('.md')).sort();
const testo = Object.fromEntries(fixture.map(f => [f, fs.readFileSync(path.join(DIR, f), 'utf8')]));
/* Ciò che l'editor riceve è il CORPO come lo dà `lib/appunti.parse` — lo stesso
   che `noteOpen` passa a `noteCaricaCorpo`. Il frontmatter non entra mai. */
const corpo = Object.fromEntries(fixture.map(f => [f, Appunti.parse(testo[f]).body]));

/* ---- 1. Il corpus ---------------------------------------------------------- */
for (const [g, def] of Object.entries(INDICE.gruppi)) {
  const tipi = new Set(def.file.flatMap(f => T.estrai(testo[f], dip).map(t => t.tipo)));
  for (const tipo of def.tipi) check('gruppo ' + g + ' (' + def.nome + '): contiene «' + tipo + '»', tipi.has(tipo));
}
for (const f of fixture) {
  const righe = testo[f].split('\n');
  for (const t of T.estrai(testo[f], dip)) {
    // Un link che sembra un rimando nostro ma la grammatica non riconosce è un corpus sbagliato.
    if (t.tipo === 'link') check(f + ': ogni rimando ZAINO è valido per RimandiSintassi', !/\]\((pdf|video|cap|fig|ev|album|zaino-pdf):/.test(t.testo), t.testo);
    if (t.tipo === 'zaino-tabella') check(f + ': la zaino-tabella è valida', (() => { try { return !!Tabelle.leggi(righe, t.riga - 1); } catch (e) { return false; } })());
    if (t.tipo === 'tabella-gfm') check(f + ': la tabella standard è valida', (() => { try { return !!Tabelle.leggi(righe, t.riga - 1); } catch (e) { return false; } })());
    if (t.tipo === 'figura-zaino') check(f + ': la figura e il suo commento sono validi', (() => { try { const v = Figure.leggi(righe, t.riga - 2); return !!v && v.fine === t.riga - 1; } catch (e) { return false; } })());
  }
}
check('03-frontmatter.md: il corpo esclude il frontmatter', !corpo['03-frontmatter.md'].startsWith('---\ntitle'));

/* ---- 2. L'oracolo sa diventare rosso ---------------------------------------- */
for (const f of fixture) {
  const c = T.confronta(corpo[f], corpo[f], dip);
  check(f + ': a zero modifiche identico e nessuna perdita', c.identico && !c.persi.length && c.differenza === null);
}
/* Le quattro forme di guasto misurate dalla verifica del 4 novembre, rifatte a
   mano: se l'oracolo non le nominasse, la sonda sul motore vero sarebbe cieca. */
const GUASTI = [
  ['wikilink con escape', '05-rimandi.md', s => s.replace(/\[\[/g, '\\[\\['), 'wikilink'],
  ['callout fusi e marcatore con escape', '01-callout-elenchi.md', s => s.replace(/^> \[!/gm, '> \\[!'), 'callout-contigui'],
  ['bianco compresso', '02-bianchi-sintassi.md', s => s.replace(/\n{3,}/g, '\n\n'), 'vuote'],
  ['commenti HTML tolti', '02-bianchi-sintassi.md', s => s.replace(/<!--[\s\S]*?-->/g, ''), 'commento-html'],
  ['figura senza il suo commento', '06-album-figure.md', s => s.replace(/\n<!-- zaino-figura .* -->/g, ''), 'figura-zaino'],
  ['a capo forzato riscritto', '05-rimandi.md', s => s.replace(/ {2}\n/g, '\\\n'), 'a-capo-forzato'],
  ['parametro di selezione perso', '05-rimandi.md', s => s.replace(/&q=[^&)]+&o=\d+/g, ''), 'rimando-pdf-zaino'],
  ['evidenza ridotta a highlight', '04-evidenze.md', s => s.replace(/\[(==[^\]]+==)\]\(ev:[0-9a-f]+\)/g, '$1'), 'evidenza'],
];
for (const [nome, f, guasta, tipo] of GUASTI) {
  const c = T.confronta(corpo[f], guasta(corpo[f]), dip);
  check('rosso apposta · ' + nome + ': il token «' + tipo + '» risulta perso', c.persi.some(t => t.tipo === tipo), JSON.stringify(c.persi.map(t => t.tipo)));
  check('rosso apposta · ' + nome + ': e il testo non è più identico', !c.identico && c.differenza);
}
{
  const c = T.confronta(corpo['05-rimandi.md'], GUASTI[0][2](corpo['05-rimandi.md']), dip);
  const senza = T.verdetto(c, { identico: false, perdite: [] });
  check('verdetto: una perdita non dichiarata boccia', !senza.ok && senza.inattese.length === c.persi.length);
  const tutte = T.verdetto(c, { identico: false, perdite: c.persi.map(T.chiave) });
  check('verdetto: le perdite dichiarate tutte e sole passano', tutte.ok);
  const scaduta = T.verdetto(c, { identico: false, perdite: [...c.persi.map(T.chiave), 'callout · > [!nota] inventato'] });
  check('verdetto: un\'attesa che non avviene più boccia (attesa scaduta)', !scaduta.ok && scaduta.scadute.length === 1);
  check('verdetto: l\'identità dichiarata sbagliata boccia', !T.verdetto(c, { identico: true, perdite: c.persi.map(T.chiave) }).ok);
}

/* ---- 3. Il motore vero ------------------------------------------------------ */
function trovaTiptap() {
  const candidati = [process.env.STUDIA_TIPTAP_DIR, path.join(__dirname, '..', 'docs', 'esperimenti', 'tiptap-appunti')].filter(Boolean);
  for (const d of candidati) {
    const pkg = path.join(d, 'node_modules', '@tiptap', 'core', 'package.json');
    if (fs.existsSync(pkg)) return { dir: d, versione: JSON.parse(fs.readFileSync(pkg, 'utf8')).version };
  }
  return null;
}

/* La configurazione è quella di `verifica.cjs` con `crea(true)`: StarterKit coi
   protocolli ZAINO abilitati, Markdown con gfm e breaks, tabelle, immagini,
   highlight multicolore, stili di testo, formule. È la migliore che
   l'esperimento abbia provato — misurare una configurazione peggiore
   accuserebbe il motore di limiti che non ha. */
function motoreTiptap(dir) {
  const req = require('module').createRequire(path.join(dir, 'package.json'));
  const { JSDOM } = req('jsdom');
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'https://zaino.invalid' });
  for (const k of ['window', 'document', 'navigator', 'Node', 'HTMLElement', 'Element', 'MutationObserver', 'DOMParser', 'getComputedStyle']) {
    Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true });
  }
  const { Editor } = req('@tiptap/core'), { Markdown } = req('@tiptap/markdown'), { StarterKit } = req('@tiptap/starter-kit');
  const { TableKit } = req('@tiptap/extension-table'), { Image } = req('@tiptap/extension-image');
  const { Highlight } = req('@tiptap/extension-highlight'), { TextStyleKit } = req('@tiptap/extension-text-style');
  const { Mathematics } = req('@tiptap/extension-mathematics');
  const ed = new Editor({
    extensions: [
      StarterKit.configure({ link: { protocols: ['pdf', 'video', 'cap', 'fig', 'ev', 'album', 'zaino-pdf'], openOnClick: false } }),
      Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
      TableKit, Image, Highlight.configure({ multicolor: true }), TextStyleKit, Mathematics,
    ], content: '',
  });
  return {
    giro(md) { ed.commands.setContent(md, { contentType: 'markdown', emitUpdate: false }); return ed.getMarkdown(); },
    chiudi() { ed.destroy(); dom.window.close(); },
  };
}

const tiptap = trovaTiptap();
let osservato = null;
if (!tiptap) {
  console.log('  · motore Tiptap non installato: sonda sul motore SALTATA (dichiarato). Per eseguirla:');
  console.log('    STUDIA_TIPTAP_DIR=<cartella con node_modules di docs/esperimenti/tiptap-appunti> node test/appunti-parita.js');
} else if (tiptap.versione !== VERSIONE) {
  check('il motore installato è quello delle attese (' + VERSIONE + ')', false, 'trovato ' + tiptap.versione + ' in ' + tiptap.dir + ': le perdite dichiarate valgono per una versione sola');
} else {
  const m = motoreTiptap(tiptap.dir);
  osservato = {};
  try {
    for (const f of fixture) {
      const uscita = m.giro(corpo[f]), seconda = m.giro(uscita);
      const c = T.confronta(corpo[f], uscita, dip);
      // Il file come finirebbe sul disco, se il corpo riserializzato venisse salvato.
      const p = Appunti.parse(testo[f]), disco = Appunti.serialize(p.meta, uscita);
      osservato[f] = { c, uscita, stabile: seconda === uscita, discoIdentico: disco === Appunti.serialize(p.meta, corpo[f]) };
    }
    // Il frontmatter passato per sbaglio al parser: controllo negativo, come nell'esperimento.
    const grezzo = m.giro(testo['03-frontmatter.md']);
    osservato['(file intero) 03-frontmatter.md'] = { c: T.confronta(testo['03-frontmatter.md'], grezzo, dip), uscita: grezzo, stabile: m.giro(grezzo) === grezzo, discoIdentico: false };
  } finally { m.chiudi(); }

  if (args.has('--aggiorna-attese')) {
    const attese = { motore: '@tiptap/core ' + VERSIONE, configurazione: 'verifica.cjs crea(true): StarterKit+protocolli ZAINO, Markdown gfm+breaks, TableKit, Image, Highlight multicolor, TextStyleKit, Mathematics',
      nota: 'Perdite DICHIARATE: la sonda è verde solo se quelle osservate coincidono con queste. Si riscrive solo con --aggiorna-attese, dopo averle lette.', file: {} };
    for (const [f, o] of Object.entries(osservato)) attese.file[f] = { identico: o.c.identico, stabile: o.stabile, perdite: o.c.persi.map(T.chiave) };
    fs.writeFileSync(ATTESE, JSON.stringify(attese, null, 2) + '\n');
    console.log('  · attese riscritte in ' + path.relative(process.cwd(), ATTESE));
  }
  const attese = fs.existsSync(ATTESE) ? JSON.parse(fs.readFileSync(ATTESE, 'utf8')) : { file: {} };
  for (const [f, o] of Object.entries(osservato)) {
    const a = attese.file[f];
    if (!a) { check(f + ': ha perdite dichiarate', false, 'nessuna voce in ' + path.basename(ATTESE)); continue; }
    const v = T.verdetto(o.c, a);
    check(f + ': perdite osservate = perdite dichiarate', v.ok,
      [v.identitaOk ? '' : 'identità: dichiarata ' + a.identico + ', osservata ' + o.c.identico,
        ...v.inattese.map(k => 'NON DICHIARATA: ' + JSON.stringify(k)), ...v.scadute.map(k => 'SCADUTA: ' + JSON.stringify(k))].filter(Boolean).join('\n      '));
    check(f + ': stabilità al secondo giro come dichiarata', a.stabile === o.stabile, 'dichiarata ' + a.stabile + ', osservata ' + o.stabile);
  }
}

/* 4. Il codec ZAINO (App/assets/appunti/codec.js) come secondo motore, sempre: non
   dipende da Tiptap. Le sue attese sono VUOTE — corpo identico, nessuna perdita —
   ed è il criterio del Ticket 1. Lo stesso verdetto del motore vero: una perdita che
   comparisse andrebbe dichiarata, e non si dichiara. ⚠️ Il giro codec → Tiptap →
   codec (che lo schema prodotto il motore lo accetti) richiede le estensioni ZAINO
   del laboratorio, che vivono nel browser: si verifica là, non qui. */
{
  const Codec = require('../App/assets/appunti/codec.js');
  const dipCodec = { leggiRimando: R.leggi, leggiFigura: Figure.leggi, inizioFigura: Figure.inizio, scriviFigura: Figure.scrivi, leggiTabella: Tabelle.leggi, scriviTabella: Tabelle.scrivi };
  for (const f of fixture) {
    const st = Codec.leggi(corpo[f], dipCodec), uscita = Codec.scrivi(st.doc, st, dipCodec).testo;
    const v = T.verdetto(T.confronta(corpo[f], uscita, dip), { identico: true, perdite: [] });
    check(f + ': il codec ZAINO conserva tutto (attese vuote)', v.ok, JSON.stringify({ identita: v.identitaOk, inattese: v.inattese }));
    const seconda = Codec.leggi(uscita, dipCodec);
    check(f + ': il codec ZAINO è stabile al secondo giro', Codec.scrivi(seconda.doc, seconda, dipCodec).testo === uscita);
  }
}

if (args.has('--rapporto') && osservato) {
  console.log('\n## Tiptap ' + VERSIONE + ' — token per token\n');
  console.log('| fixture | corpo byte-identico | file su disco identico | stabile al 2° giro | token | conservati | persi |');
  console.log('| --- | :---: | :---: | :---: | ---: | ---: | ---: |');
  for (const [f, o] of Object.entries(osservato)) console.log('| `' + f + '` | ' + (o.c.identico ? 'sì' : 'no') + ' | ' + (o.discoIdentico ? 'sì' : 'no') + ' | ' + (o.stabile ? 'sì' : 'no') + ' | ' + o.c.token.length + ' | ' + (o.c.token.length - o.c.persi.length) + ' | ' + o.c.persi.length + ' |');
  const perTipo = {};
  for (const o of Object.values(osservato)) for (const t of o.c.token) { const x = perTipo[t.tipo] ||= { n: 0, persi: 0 }; x.n++; if (!t.conservato) x.persi++; }
  console.log('\n| tipo di token | presenti | persi |\n| --- | ---: | ---: |');
  for (const [k, x] of Object.entries(perTipo).sort((a, b) => b[1].persi - a[1].persi || a[0].localeCompare(b[0]))) console.log('| ' + k + ' | ' + x.n + ' | ' + x.persi + ' |');
  for (const [f, o] of Object.entries(osservato)) {
    console.log('\n### ' + f + '\n');
    if (o.c.differenza) console.log('Prima differenza: riga ' + o.c.differenza.riga + ', colonna ' + o.c.differenza.colonna + ' — atteso ' + o.c.differenza.atteso + ', ottenuto ' + o.c.differenza.ottenuto + '\n');
    for (const t of o.c.persi) console.log('- PERSO `' + t.tipo + '` (riga ' + t.riga + '): ' + JSON.stringify(t.testo));
    console.log('\n```text\n' + o.uscita + '\n```');
  }
}

console.log((ko ? '✗' : '✓') + ' Parità APPUNTI: ' + ok + ' controlli verdi, ' + ko + ' rossi; corpus di ' + fixture.length + ' fixture' +
  (osservato ? ', motore Tiptap ' + VERSIONE + ' misurato' : ', motore non installato (saltato)') + '; codec ZAINO senza perdite');
if (ko) process.exitCode = 1;
