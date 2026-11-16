/* ============================================================================
   Laboratorio «APPUNTI con Tiptap» — come sarebbe l'editor integrato
   ============================================================================
   Una pagina sola, staccata dall'app: due banchi, la barra degli strumenti di
   APPUNTI, il dialetto ZAINO disegnato com'è (riquadri, evidenze, rimandi,
   figure, tabelle, formule), il codec a segmenti che riscrive identico ciò che
   non si tocca, la vista Markdown e un'Anteprima A4 a colonne.

   ⚠️ È un PROTOTIPO per guardare, non il codice dell'app: nessun vault, nessun
   salvataggio, dati sintetici. Ciò che deciderebbe davvero (grammatica dei
   rimandi, figure, tabelle) è preso dai moduli VERI di `App/assets/`, non
   ricopiato: così il laboratorio non può raccontare un dialetto diverso da
   quello che l'app scrive.
   ============================================================================ */
import { Editor, Node, Mark, Extension, mergeAttributes } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { Mathematics } from '@tiptap/extension-mathematics';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { undoDepth, redoDepth, closeHistory } from '@tiptap/pm/history';
import { EditorState, TextSelection, Plugin } from '@tiptap/pm/state';
import { DOMSerializer } from '@tiptap/pm/model';
/* Il codec è quello dell'APP (Ticket 1), non più un prototipo del laboratorio: quello che si
   vede qui è ciò che l'app scriverebbe. */
import Codec from '../../../App/assets/appunti/codec.js';
import Rimandi from '../../../App/assets/rimandi/sintassi.js';
import Figure from '../../../App/assets/appunti/figure.js';
import Tabelle from '../../../App/assets/appunti/tabelle.js';
import Misura from '../../../App/assets/lettura/misura.js';
import Modello from '../../../App/assets/presentazioni/modello.js';
import Icone from '../../../App/assets/interfaccia/icone.js';
import './tavolozza-globali.js';
import '../../../App/assets/interfaccia/palette.js';
import Oracolo from '../../../App/assets/appunti/parita.js';
import c01 from '../../../test/fixtures/appunti-parita/01-callout-elenchi.md';
import c02 from '../../../test/fixtures/appunti-parita/02-bianchi-sintassi.md';
import c03 from '../../../test/fixtures/appunti-parita/03-frontmatter.md';
import c04 from '../../../test/fixtures/appunti-parita/04-evidenze.md';
import c05 from '../../../test/fixtures/appunti-parita/05-rimandi.md';
import c06 from '../../../test/fixtures/appunti-parita/06-album-figure.md';
import c07 from '../../../test/fixtures/appunti-parita/07-tabelle-formule-codice.md';

const dip = { leggiRimando: Rimandi.leggi, leggiFigura: Figure.leggi, inizioFigura: Figure.inizio, scriviFigura: Figure.scrivi, leggiTabella: Tabelle.leggi, scriviTabella: Tabelle.scrivi };
const $ = (s, r = document) => r.querySelector(s);
const E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const icona = (n, t) => Icone.svg(n, t);
// Come `lib/appunti.parse`: il frontmatter non entra mai nel corpo dell'editor.
const corpo = raw => String(raw).replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/^\n+/, '');

/* ---------------------------------------------------------------------------
   I dati sintetici: un appunto «bello» e i sette campioni del corpus di parità
   --------------------------------------------------------------------------- */
const Z = '0a1b2c3d-1111-4222-8333-944455566677', FON = '5e6f7a8b-aaaa-4bbb-8ccc-ddddeeeeffff', REV = 'ab'.repeat(32);
const biologia = [
  '# La cellula eucariote', '',
  'La [==membrana plasmatica==](ev:a1b2c3d4e5f6) separa la cellula dall’ambiente: lo spiega la [dispensa a p. 7](pdf:03#p=7) e il [video al minuto 2:40](video:01#t=160).', '',
  '> [!nota] Da ricordare',
  '> Il [==mitocondrio==](ev:0c4d2e9a71b3) produce **ATP** con la respirazione cellulare.',
  '> [!attenzione] Errore frequente',
  '> Non confondere *mitocondrio* e *cloroplasto*: solo il secondo fa la fotosintesi.', '',
  '## Gli organuli', '',
  '- Nucleo',
  '  - contiene il DNA',
  '  - è circondato dalla membrana nucleare',
  '- Ribosomi',
  '- Apparato di Golgi', '',
  '![Schema della cellula|70%](album:abcdef123456)', '',
  '```zaino-tabella',
  JSON.stringify({ version: 2, rows: [['Organulo', 'Funzione'], ['Mitocondrio', 'Energia (ATP)'], ['Cloroplasto', 'Fotosintesi'], ['Ribosoma', 'Sintesi proteica']], header: true, style: { headerBackground: '#2a7d6f', headerColor: '#ffffff', borderMode: 'rows', borderWidth: 1 }, widths: [35, 65], cells: [[null, null], [{ background: '#fde047' }, null], [null, null], [null, null]] }),
  '```', '',
  'L’energia libera segue $\\Delta G = \\Delta H - T\\Delta S$.', '',
  '![Disegno del mitocondrio|50%](_disegni/1f2e3d4c-5b6a-4789-8abc-def012345678.svg)',
  '<!-- zaino-figura {"align":"right","layer":"front","x":45,"y":0,"a4":{"pagina":1,"x":76.5,"y":120,"larghezza":85}} -->', '',
  '> *La cellula produce ATP nei mitocondri.*  ',
  '> Biologia cellulare.pdf; p. 7  ',
  `> [Biologia › Biologia cellulare.pdf · p. 7](zaino-pdf:${Z}/${FON}#p=7&r=${REV})`, '',
  'Collegato: [[02-respirazione|Respirazione cellulare]] · [Capitolo](cap:01-fondamenti-c03).', '',
  '- [ ] Ripassare il ciclo di Krebs',
  '- [x] Disegnare il mitocondrio', '',
  '%%nota privata: chiedere al docente della membrana nucleare%%', ''].join('\n');

const glossario = [
  '# Da trasformare in tabella', '',
  'Seleziona le righe di un gruppo e scegli «Trasforma in tabella».', '',
  'Mitocondrio: produce **ATP** con la respirazione cellulare',
  'Cloroplasto: fa la fotosintesi, ma solo nelle cellule vegetali',
  'Ribosoma: costruisce le proteine',
  '[Dispensa: capitolo 2](pdf:03#p=12): il rimando contiene i due punti e non si spezza', '',
  '- Glicolisi – citoplasma',
  '- Ciclo di Krebs – mitocondrio',
  '- Catena di trasporto – membrana interna', '',
  'Fase; Luogo; Prodotto',
  'Glicolisi; citoplasma; 2 ATP',
  'Krebs; mitocondrio; 2 ATP', ''].join('\n');

const APPUNTI = [
  ['biologia', 'Biologia — La cellula', biologia], ['glossario', 'Da trasformare in tabella', glossario],
  ['c01', 'Campione 01 · callout ed elenchi', c01], ['c02', 'Campione 02 · bianco e sintassi', c02],
  ['c03', 'Campione 03 · frontmatter', corpo(c03)], ['c04', 'Campione 04 · evidenze', c04],
  ['c05', 'Campione 05 · rimandi', c05], ['c06', 'Campione 06 · album e figure', c06],
  ['c07', 'Campione 07 · tabelle, formule, codice', c07],
].map(([id, titolo, md]) => ({ id, titolo, md }));

/* Il registro delle evidenze: l'aspetto vive QUI, e il testo lo cita per id (`ev:`).
   Ricolorare una parola chiave ricolora ogni appunto che la cita senza toccarne il Markdown. */
const COLORI = ['#fde047', '#86efac', '#93c5fd', '#f9a8d4', '#fdba74'];
const EVIDENZE = new Map([
  ['a1b2c3d4e5f6', { testo: 'membrana plasmatica', colore: 0 }], ['0c4d2e9a71b3', { testo: 'mitocondrio', colore: 1, appunto: 'altro appunto' }],
  ['9f2c1a4b7e01', { testo: 'fotosintesi clorofilliana', colore: 2 }], ['5a5a5a5a5a5a', { testo: 'una frase evidenziata più lunga di tre parole', colore: 3 }],
  ['77aa88bb99cc', { testo: 'ciclo di Krebs', colore: 4 }], ['1234abcd5678', { testo: 'ATP', colore: 0 }],
]);
function stileEvidenze() {
  let css = '';
  for (const [id, e] of EVIDENZE) css += 'mark.zev[data-ev="' + id + '"]{--ev:' + COLORI[e.colore] + '}\n';
  $('#stileEvidenze').textContent = css;
  disegnaParole();
}

/* Immagini sintetiche: ALBUM e disegni di Annota sono file del vault, qui non c'è un vault. */
const svgUri = s => 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 220">' + s + '</svg>');
function immagine(src) {
  if (/^album:/.test(src)) return svgUri('<rect width="400" height="220" fill="#ecfeff"/><ellipse cx="200" cy="110" rx="170" ry="90" fill="#ccfbf1" stroke="#0f766e" stroke-width="4"/><circle cx="185" cy="105" r="34" fill="#a78bfa" stroke="#5b21b6" stroke-width="3"/><ellipse cx="290" cy="80" rx="34" ry="16" fill="#fdba74" stroke="#c2410c" stroke-width="3"/><ellipse cx="110" cy="140" rx="28" ry="13" fill="#86efac" stroke="#15803d" stroke-width="3"/><text x="200" y="210" font-family="Arial" font-size="14" text-anchor="middle" fill="#0f766e">immagine ALBUM (sintetica)</text>');
  if (/^_disegni\//.test(src)) return svgUri('<ellipse cx="200" cy="110" rx="160" ry="70" fill="none" stroke="#c2410c" stroke-width="5"/><path d="M60 110 C110 40 150 180 200 110 S290 40 340 110" fill="none" stroke="#c2410c" stroke-width="4"/><text x="200" y="210" font-family="Arial" font-size="14" text-anchor="middle" fill="#c2410c">disegno di Annota (sintetico)</text>');
  return svgUri('<rect width="400" height="220" fill="#f1f5f9"/><polyline points="30,190 110,120 190,150 270,60 370,90" fill="none" stroke="#1d4ed8" stroke-width="5"/><text x="200" y="210" font-family="Arial" font-size="14" text-anchor="middle" fill="#1d4ed8">figura di un capitolo (sintetica)</text>');
}

/* Che cosa aprirebbe un rimando: lo dice la grammatica unica, non una regex nuova. */
function descriviRimando(href) {
  const r = Rimandi.leggi(href);
  if (!r) return 'Rimando non riconosciuto: ' + href;
  switch (r.tipo) {
    case 'pdf': return 'Aprirebbe il PDF n. ' + r.numero + (/#p=/.test(href) ? ', pagina ' + r.pagina : '') + (r.selezione ? ', con il passaggio «' + r.selezione.testo + '» selezionato' : '') + ' in FONTI';
    case 'video': return 'Aprirebbe il video n. ' + r.numero + ' al minuto ' + Math.floor(r.t / 60) + ':' + String(r.t % 60).padStart(2, '0');
    case 'cap': return 'Aprirebbe il capitolo «' + r.capitoloId + '»';
    case 'fig': return 'Aprirebbe la figura del PDF n. ' + r.numero + ' a pagina ' + r.pagina;
    case 'pdf-zaino': return 'Aprirebbe in anteprima il PDF di un altro zaino' + (r.intero ? '' : ', pagina ' + r.pagina) + ' (identità e revisione verificate)';
    case 'esterno': return 'Aprirebbe il sito ' + r.url + ' nel browser';
    default: return 'Rimando ' + r.tipo;
  }
}
const ICONA_RIMANDO = { pdf: 'file-text', 'pdf-zaino': 'file-text', video: 'video', cap: 'book-open', fig: 'image', esterno: 'external-link', altro: 'link' };

/* ---------------------------------------------------------------------------
   Lo schema ZAINO dentro Tiptap
   --------------------------------------------------------------------------- */
const BLOCCHI = ['paragraph', 'heading', 'blockquote', 'codeBlock', 'bulletList', 'orderedList', 'taskList', 'horizontalRule', 'zainoCallout', 'zainoFigura', 'table', 'zainoOpaco', 'blockMath'];
/* Gli attributi di servizio del codec. ⚠️ `keepOnSplit:false`: un paragrafo spezzato
   con Invio NON eredita l'identità del sorgente, o il codec scriverebbe due volte
   lo stesso blocco originale. */
const Servizio = Extension.create({
  name: 'zainoServizio',
  addGlobalAttributes() {
    return [
      { types: BLOCCHI, attributes: {
        sid: { default: null, keepOnSplit: false, renderHTML: () => ({}) },
        sep: { default: null, keepOnSplit: false, renderHTML: a => { const n = (String(a.sep || '').match(/\n/g) || []).length - 2; return n > 0 ? { 'data-vuote': n, style: '--vuote:' + n } : {}; } },
      } },
      { types: ['bulletList', 'orderedList', 'taskList'], attributes: { segno: { default: null, renderHTML: () => ({}) } } },
      { types: ['codeBlock'], attributes: { recinto: { default: null, renderHTML: () => ({}) } } },
      { types: ['hardBreak'], attributes: { forma: { default: null, renderHTML: () => ({}) } } },
    ];
  },
});

const TIPI = [['nota', 'Nota', '📝'], ['importante', 'Importante', '⭐'], ['definizione', 'Definizione', '📖'], ['esempio', 'Esempio', '🧩'], ['dubbio', 'Dubbio', '❓'], ['attenzione', 'Attenzione', '⚠️'], ['dafare', 'Da fare', '✅']];
const tipoDi = k => TIPI.find(t => t[0] === String(k).toLowerCase().replace(/[^a-z]/g, '')) || TIPI[0];

const Callout = Node.create({
  name: 'zainoCallout', group: 'block', content: 'block+', defining: true,
  addAttributes() { return { tipo: { default: 'nota' }, titolo: { default: '' } }; },
  parseHTML() { return [{ tag: 'div[data-zaino-callout]', getAttrs: el => ({ tipo: el.dataset.tipo, titolo: el.dataset.titolo || '' }), contentElement: '.uc-body' }]; },
  renderHTML({ node }) { return ['div', { 'data-zaino-callout': '', 'data-tipo': node.attrs.tipo, 'data-titolo': node.attrs.titolo, class: 'ucallout uc-' + tipoDi(node.attrs.tipo)[0] }, ['div', { class: 'uc-body' }, 0]]; },
  addNodeView() {
    return ({ node, getPos, editor }) => {
      const dom = E('div', 'ucallout'), testa = E('div', 'uc-head'), emoji = E('span', 'uc-emoji'), titolo = E('input', 'uc-titolo'), tipo = E('select', 'uc-tipo'), body = E('div', 'uc-body');
      TIPI.forEach(([k, l]) => { const o = E('option', null, l); o.value = k; tipo.append(o); });
      titolo.setAttribute('aria-label', 'Titolo del riquadro'); tipo.setAttribute('aria-label', 'Tipo del riquadro');
      testa.contentEditable = 'false'; testa.append(emoji, titolo, tipo); dom.append(testa, body);
      const imposta = attrs => editor.view.dispatch(editor.view.state.tr.setNodeMarkup(getPos(), undefined, { ...cur.attrs, ...attrs }));
      let cur = node;
      function aggiorna(n) {
        cur = n; const t = tipoDi(n.attrs.tipo);
        dom.className = 'ucallout uc-' + t[0]; emoji.textContent = t[2];
        if (document.activeElement !== titolo) titolo.value = n.attrs.titolo; titolo.placeholder = t[1];
        tipo.value = t[0]; dom.dataset.vuote = n.attrs.sep ? Math.max(0, (n.attrs.sep.match(/\n/g) || []).length - 2) : 0;
        dom.style.setProperty('--vuote', dom.dataset.vuote);
      }
      titolo.addEventListener('change', () => imposta({ titolo: titolo.value.trim() }));
      titolo.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); titolo.blur(); editor.commands.focus(); } });
      tipo.addEventListener('change', () => imposta({ tipo: tipo.value }));
      aggiorna(node);
      return {
        dom, contentDOM: body,
        update(n) { if (n.type.name !== 'zainoCallout') return false; aggiorna(n); return true; },
        stopEvent: e => testa.contains(e.target),
        ignoreMutation: m => testa.contains(m.target),
      };
    };
  },
});

const Evidenza = Mark.create({
  name: 'zainoEvidenza', inclusive: false, excludes: 'zainoLink',
  addAttributes() { return { id: { default: null } }; },
  parseHTML() { return [{ tag: 'mark[data-ev]', getAttrs: el => ({ id: el.dataset.ev }) }]; },
  renderHTML({ mark }) {
    const e = EVIDENZE.get(mark.attrs.id);
    return ['mark', { class: 'zev' + (e ? '' : ' zev-persa'), 'data-ev': mark.attrs.id, title: e ? 'Parola chiave' + (e.appunto ? ' nata in un ' + e.appunto : '') + ' · colore dal registro delle evidenze' : 'Evidenza non risolvibile: l’originale non esiste più' }, 0];
  },
});
const Rimando = Mark.create({
  name: 'zainoLink', inclusive: false,
  addAttributes() { return { href: { default: null }, tipo: { default: 'altro' } }; },
  parseHTML() { return [{ tag: 'a[data-zref]', getAttrs: el => ({ href: el.getAttribute('data-zref'), tipo: el.dataset.tipo }) }]; },
  renderHTML({ mark }) { return ['a', { class: 'zref', 'data-zref': mark.attrs.href, 'data-tipo': mark.attrs.tipo, title: descriviRimando(mark.attrs.href) + ' · ⌘+clic per aprire' }, 0]; },
});
const Wiki = Node.create({
  name: 'zainoWiki', group: 'inline', inline: true, atom: true,
  addAttributes() { return { destinazione: { default: '' }, etichetta: { default: null } }; },
  parseHTML() { return [{ tag: 'span[data-wiki]', getAttrs: el => ({ destinazione: el.dataset.wiki, etichetta: el.dataset.etichetta || null }) }]; },
  renderHTML({ node }) { return ['span', { class: 'zwiki', 'data-wiki': node.attrs.destinazione, 'data-etichetta': node.attrs.etichetta || '', title: 'Collegamento a «' + node.attrs.destinazione + '» · ⌘+clic per aprire' }, node.attrs.etichetta || node.attrs.destinazione]; },
});
const OpacoInline = Node.create({
  name: 'zainoOpacoInline', group: 'inline', inline: true, atom: true,
  addAttributes() { return { sorgente: { default: '' } }; },
  parseHTML() { return [{ tag: 'code[data-opaco]', getAttrs: el => ({ sorgente: el.dataset.opaco }) }]; },
  renderHTML({ node }) { return ['code', { class: 'zopaco-in', 'data-opaco': node.attrs.sorgente, title: 'Sintassi conservata così com’è' }, node.attrs.sorgente]; },
});

/* I nodi atomici: si vedono resi, si modificano con un dialogo — mai riscritti dal motore. */
function atomo(nome, { dom, aggiorna, modifica }) {
  return Node.create({
    name: nome, group: 'block', atom: true, draggable: true, selectable: true,
    addAttributes() { return nome === 'zainoFigura'
      ? { src: { default: '' }, didascalia: { default: '' }, percento: { default: 0 }, stile: { default: {} }, commento: { default: false }, alt: { default: '' } }
      : { sorgente: { default: '' } }; },
    parseHTML() { return [{ tag: 'div[data-' + nome + ']', getAttrs: el => JSON.parse(el.getAttribute('data-' + nome) || '{}') }]; },
    renderHTML({ node }) { const { sid, sep, ...a } = node.attrs; return ['div', { ['data-' + nome]: JSON.stringify(a) }]; },
    addNodeView() {
      return ({ node, getPos, editor }) => {
        const d = dom(); let cur = node;
        const imposta = attrs => editor.view.dispatch(editor.view.state.tr.setNodeMarkup(getPos(), undefined, { ...cur.attrs, ...attrs }));
        const v = n => { cur = n; d.dataset.vuote = Math.max(0, (String(n.attrs.sep || '').match(/\n/g) || []).length - 2); d.style.setProperty('--vuote', d.dataset.vuote); aggiorna(d, n, imposta); };
        v(node);
        if (modifica) d.addEventListener('dblclick', e => { e.preventDefault(); modifica(cur, imposta); });
        return { dom: d, update(n) { if (n.type.name !== nome) return false; v(n); return true; }, stopEvent: e => !!e.target.closest?.('button,input,select'), ignoreMutation: () => true };
      };
    },
  });
}
const Figura = atomo('zainoFigura', {
  dom: () => { const f = E('figure', 'zfig'); f.contentEditable = 'false'; return f; },
  aggiorna(d, n, imposta) {
    const a = n.attrs, st = a.stile || {}, p = a.percento || (a.commento ? 60 : 100);
    d.replaceChildren();
    const img = E('img'); img.src = immagine(a.src); img.alt = a.didascalia || ''; img.style.width = p + '%';
    d.dataset.align = st.align || 'center';
    const cap = E('figcaption', null, a.didascalia || '');
    const barra = E('div', 'zfig-barra');
    const badge = (t, cls) => barra.append(E('span', 'zbadge ' + (cls || ''), t));
    badge(/^album:/.test(a.src) ? 'ALBUM' : /^fig:/.test(a.src) ? 'Figura del capitolo' : 'Disegno di Annota');
    badge(p + '%');
    if (a.commento) badge(st.layer === 'back' ? 'dietro al testo' : st.layer === 'front' ? 'davanti al testo' : 'nel testo');
    if (st.a4) badge('A4 · pagina ' + st.a4.pagina + ' · ' + Math.round(st.a4.x) + '×' + Math.round(st.a4.y) + ' mm', 'zbadge-a4');
    const btn = (ic, t, fn) => { const b = E('button', 'tbtn'); b.type = 'button'; b.innerHTML = icona(ic); b.title = t; b.setAttribute('aria-label', t); b.onclick = e => { e.preventDefault(); fn(); }; barra.append(b); };
    // La misura la decide AppuntiFigure.dimensiona, come nell'app: aggiorna anche la larghezza A4 in mm.
    const percento = q => { const v = Figure.dimensiona({ percento: p, style: st }, Math.max(10, Math.min(100, p + q))); imposta({ percento: v.percento, stile: v.style, alt: Misura.scrivi(a.didascalia, v.percento) }); };
    btn('minus', 'Più piccola', () => percento(-10));
    btn('plus', 'Più grande', () => percento(10));
    if (a.commento) btn('layers', 'Davanti o dietro al testo', () => imposta({ stile: { ...st, layer: st.layer === 'back' ? 'front' : 'back' } }));
    d.append(img, cap, barra);
  },
});
/* ---------------------------------------------------------------------------
   Le TABELLE: celle scrivibili nel testo, come in un word processor
   ---------------------------------------------------------------------------
   Il nodo è quello di Tiptap (prosemirror-tables); ZAINO aggiunge il formato di
   provenienza (a barre o zaino-tabella), lo stile di tutta la tabella e gli
   allineamenti delle colonne. ⚠️ Una cella contiene UN paragrafo: è ciò che il
   formato di oggi sa salvare (testo in linea, con gli a capo). Invio in una cella
   va a capo dentro la cella invece di spezzarla. */
const MAX_RIGHE = 50, MAX_COLONNE = 20;
function vestitoTabella(st = {}) {
  const v = { '--t-col': st.color, '--t-bg': st.background, '--t-hbg': st.headerBackground, '--t-hcol': st.headerColor, '--t-bordo': st.borderColor,
    '--t-spessore': st.borderWidth != null ? st.borderWidth + 'px' : null, '--t-tratto': st.borderStyle, 'font-family': st.font, 'font-size': st.size ? st.size + 'px' : null,
    'font-weight': st.weight || (st.bold ? 700 : null), 'font-style': st.italic ? 'italic' : null, 'text-decoration': st.underline ? 'underline' : null, 'text-align': st.align, '--t-valign': st.verticalAlign, 'line-height': st.lineHeight };
  return { style: Object.entries(v).filter(([, x]) => x != null && x !== '').map(([k, x]) => k + ':' + x).join(';'), 'data-bordi': st.borderMode || 'rows' };
}
const TabellaZaino = Table.extend({
  addAttributes() {
    return { ...this.parent?.(), formato: { default: 'zaino', renderHTML: () => ({}) }, stile: { default: {}, renderHTML: a => vestitoTabella(a.stile) },
      allineamenti: { default: null, renderHTML: () => ({}) }, larghezze: { default: null, renderHTML: () => ({}) },
      // Un <col> non sa allineare le sue celle: la colonna j diventa la variabile --al-j, che il
      // foglio applica a td:nth-child(j). La cella che ha un allineamento suo vince comunque.
      aligns: { default: null, renderHTML: a => (Array.isArray(a.aligns) && a.aligns.some(Boolean) ? { style: a.aligns.map((x, j) => (x ? '--al-' + (j + 1) + ':' + x : '')).filter(Boolean).join(';') } : {}) } };
  },
  /* Le larghezze della versione 2 sono PERCENTUALI: il colgroup di Tiptap le darebbe in
     pixel, e la stessa tabella non reggerebbe sia il banco stretto sia il foglio A4. */
  renderHTML({ node, HTMLAttributes }) {
    const w = node.attrs.larghezze, n = node.firstChild ? node.firstChild.childCount : 0;
    const col = Array.from({ length: n }, (_, i) => ['col', w && w[i] ? { style: 'width:' + w[i] + '%' } : {}]);
    return ['table', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), ['colgroup', {}, ...col], ['tbody', 0]];
  },
  /* Rete di sicurezza: se un comando di Tiptap cambia il numero delle colonne senza passare
     dalle nostre azioni, larghezze sfasate renderebbero la tabella non salvabile. Si tornano
     uguali, invece di indovinare quale colonna fosse nuova. */
  addProseMirrorPlugins() {
    return [...(this.parent?.() || []), new Plugin({
      appendTransaction(trs, vecchio, nuovo) {
        if (!trs.some(t => t.docChanged)) return null;
        let tr = null;
        nuovo.doc.descendants((n, pos) => {
          if (n.type.name !== 'table') return true;
          const w = n.attrs.larghezze, al = n.attrs.aligns, k = n.firstChild && n.firstChild.childCount;
          if (k && ((w && w.length !== k) || (al && al.length !== k))) { tr = tr || nuovo.tr; tr.setNodeMarkup(pos, undefined, { ...n.attrs, larghezze: w && w.length !== k ? null : w, aligns: al && al.length !== k ? null : al }); }
          return false;
        });
        return tr;
      },
    })];
  },
/* ⚠️ View: null. Con la sua vista (TableView) Tiptap disegna il colgroup da sé, in pixel, e il
   nostro renderHTML non si vedeva: le larghezze arrivavano nel file ma non a schermo. */
}).configure({ resizable: false, View: null, HTMLAttributes: { class: 'ztabella' } });
/* Il colore di una cella: fondo e testo, scritti sulla cella (versione 2). Lo stile
   inline della cella vince su quello dell'intestazione, come nella resa dell'app. */
const coloriCella = {
  fondo: { default: null, renderHTML: a => (a.fondo ? { style: 'background-color:' + a.fondo } : {}) },
  colore: { default: null, renderHTML: a => (a.colore ? { style: 'color:' + a.colore } : {}) },
  allinea: { default: null, renderHTML: a => (a.allinea ? { style: 'text-align:' + a.allinea } : {}) },
  allineaV: { default: null, renderHTML: a => (a.allineaV ? { style: 'vertical-align:' + a.allineaV } : {}) },
};
const Cella = TableCell.extend({ content: 'paragraph', addAttributes() { return { ...this.parent?.(), ...coloriCella }; } });
const Testata = TableHeader.extend({ content: 'paragraph', addAttributes() { return { ...this.parent?.(), ...coloriCella }; } });
/** Le larghezze dopo un'operazione di forma: le calcola AppuntiTabelle, come nel dialogo. */
function colonneDopo(attrs, op, j) {
  const w = attrs.larghezze, al = attrs.aligns, n = (w || al || []).length;
  if (!n) return { larghezze: w || null, aligns: al || null };
  try { const r = Tabelle[op]({ version: 2, header: true, style: {}, rows: [Array(n).fill('')], ...(w ? { widths: w } : {}), ...(al ? { aligns: al } : {}) }, j); return { larghezze: r.widths || null, aligns: r.aligns || null }; }
  catch (e) { return { larghezze: null, aligns: null }; }
}
function conLarghezze(chain, t, op, j) {
  return chain.command(({ tr }) => { const n = tr.doc.nodeAt(t.pos); if (n && (n.attrs.larghezze || n.attrs.aligns)) tr.setNodeMarkup(t.pos, undefined, { ...n.attrs, ...colonneDopo(t.node.attrs, op, j) }); return true; });
}
const InvioInCella = Extension.create({
  name: 'zainoInvioInCella', priority: 1000,
  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => editor.isActive('table') && editor.commands.setHardBreak(),
      // Tab sull'ultima cella aggiunge una riga: non oltre il limite del formato.
      Tab: ({ editor }) => { const t = tabellaQui(editor); if (t && t.node.childCount >= MAX_RIGHE && ultimaCella(editor)) { avviso('Una tabella ZAINO arriva a ' + MAX_RIGHE + ' righe.'); return true; } return false; },
      /* Spostare righe e colonne da tastiera, col cursore nella tabella: il cursore resta nel
         testo e segue la riga. Le maniglie non bastano da sole: da una cella Tab cambia cella,
         e a una maniglia non ci si arriva. */
      'Alt-Shift-ArrowUp': ({ editor }) => muoviDaTastiera(editor, 'riga', -1),
      'Alt-Shift-ArrowDown': ({ editor }) => muoviDaTastiera(editor, 'riga', 1),
      'Alt-Shift-ArrowLeft': ({ editor }) => muoviDaTastiera(editor, 'colonna', -1),
      'Alt-Shift-ArrowRight': ({ editor }) => muoviDaTastiera(editor, 'colonna', 1),
    };
  },
});
function tabellaQui(editor) {
  const $f = editor.state.selection.$from;
  for (let d = $f.depth; d > 0; d--) if ($f.node(d).type.name === 'table') return { node: $f.node(d), pos: $f.before(d) };
  return null;
}
function ultimaCella(editor) {
  const $f = editor.state.selection.$from;
  for (let d = $f.depth; d > 0; d--) if (/^table(Cell|Header)$/.test($f.node(d).type.name)) {
    const riga = $f.node(d - 1), tab = $f.node(d - 2);
    return $f.index(d - 1) === riga.childCount - 1 && $f.index(d - 2) === tab.childCount - 1;
  }
  return false;
}
function conIntestazione(t) { return t.node.firstChild && Array.from({ length: t.node.firstChild.childCount }, (_, i) => t.node.firstChild.child(i)).every(c => c.type.name === 'tableHeader'); }
function contenutoDi(nodo) { return nodo.textContent.trim().length > 0; }

/* Le azioni sulla tabella: le stesse dalla barra sopra la tabella e dal clic destro
   (invariante 6: il gesto, il menu e la scorciatoia chiamano la stessa funzione). */
const AZIONI_TABELLA = {
  rigaSopra: { breve: 'Riga sopra', lunga: 'Inserisci una riga sopra', icona: 'arrow-up', fa: (s, t) => t.node.childCount >= MAX_RIGHE ? avviso('Una tabella ZAINO arriva a ' + MAX_RIGHE + ' righe.') : s.editor.chain().focus().addRowBefore().run() },
  rigaSotto: { breve: 'Riga sotto', lunga: 'Inserisci una riga sotto', icona: 'arrow-down', fa: (s, t) => t.node.childCount >= MAX_RIGHE ? avviso('Una tabella ZAINO arriva a ' + MAX_RIGHE + ' righe.') : s.editor.chain().focus().addRowAfter().run() },
  colonnaSinistra: { breve: 'Colonna a sinistra', lunga: 'Inserisci una colonna a sinistra', icona: 'chevron-left', fa: (s, t) => t.node.firstChild.childCount >= MAX_COLONNE ? avviso('Una tabella ZAINO arriva a ' + MAX_COLONNE + ' colonne.') : conLarghezze(s.editor.chain().focus().addColumnBefore(), t, 'inserisciColonna', cellaQui(s.editor).colonna).run() },
  colonnaDestra: { breve: 'Colonna a destra', lunga: 'Inserisci una colonna a destra', icona: 'chevron-right', fa: (s, t) => t.node.firstChild.childCount >= MAX_COLONNE ? avviso('Una tabella ZAINO arriva a ' + MAX_COLONNE + ' colonne.') : conLarghezze(s.editor.chain().focus().addColumnAfter(), t, 'inserisciColonna', cellaQui(s.editor).colonna + 1).run() },
  togliRiga: { breve: 'Togli riga', lunga: 'Elimina questa riga', icona: 'minus', fa: s => {
    const $f = s.editor.state.selection.$from; let riga = null; for (let d = $f.depth; d > 0; d--) if ($f.node(d).type.name === 'tableRow') riga = $f.node(d);
    if (riga && contenutoDi(riga) && !confirm('La riga contiene del testo. Eliminarla?')) return;
    s.editor.chain().focus().deleteRow().run();
  } },
  togliColonna: { breve: 'Togli colonna', lunga: 'Elimina questa colonna', icona: 'minus', fa: (s, t) => {
    const $f = s.editor.state.selection.$from; let c = -1; for (let d = $f.depth; d > 0; d--) if (/^table(Cell|Header)$/.test($f.node(d).type.name)) c = $f.index(d - 1);
    let piena = false; t.node.forEach(r => { if (r.childCount > c && contenutoDi(r.child(c))) piena = true; });
    if (piena && !confirm('La colonna contiene del testo. Eliminarla?')) return;
    conLarghezze(s.editor.chain().focus().deleteColumn(), t, 'eliminaColonna', c).run();
  } },
  intestazione: { breve: 'Intestazione', lunga: 'Prima riga come intestazione (sì / no)', icona: 'heading', fa: s => s.editor.chain().focus().toggleHeaderRow().run(), attivo: t => conIntestazione(t) },
  stile: { breve: 'Stile', lunga: 'Stile della tabella…', icona: 'palette', fa: (s, t, ancora) => menuStili(s, ancora) },
  colore: { breve: 'Colore', lunga: 'Colore della cella…', icona: 'highlighter', fa: (s, t, ancora) => menuColore(s, ancora) },
  uguali: { breve: 'Colonne uguali', lunga: 'Colonne della stessa larghezza', icona: 'columns-2', fa: (s, t) => colonneUguali(s, t) },
  allinea: { breve: 'Allinea', lunga: 'Allineamento del testo nelle celle…', icona: 'move-horizontal', fa: (s, t, ancora) => menuAllinea(s, ancora) },
  inTesto: { breve: 'In testo', lunga: 'Trasforma la tabella in righe di testo', icona: 'pilcrow', fa: (s, t) => tabellaInTesto(s, t) },
  rigaSu: { breve: 'Riga su', lunga: 'Sposta la riga su', icona: 'arrow-up', fa: (s, t) => spostaQui(s, 'riga', -1) },
  rigaGiu: { breve: 'Riga giù', lunga: 'Sposta la riga giù', icona: 'arrow-down', fa: (s, t) => spostaQui(s, 'riga', 1) },
  colonnaPrima: { breve: 'Colonna a sinistra', lunga: 'Sposta la colonna a sinistra', icona: 'chevron-left', fa: (s, t) => spostaQui(s, 'colonna', -1) },
  colonnaDopo: { breve: 'Colonna a destra', lunga: 'Sposta la colonna a destra', icona: 'chevron-right', fa: (s, t) => spostaQui(s, 'colonna', 1) },
  elimina: { breve: 'Elimina tabella', lunga: 'Elimina la tabella', icona: 'trash-2', fa: (s, t) => { if (contenutoDi(t.node) && !confirm('Eliminare tutta la tabella?')) return; s.editor.chain().focus().deleteTable().run(); } },
};
/* ---------------------------------------------------------------------------
   Spostare righe e colonne: maniglie, tastiera e menu chiamano la stessa funzione
   --------------------------------------------------------------------------- */
/** Dove sta il cursore dentro la tabella: indice di riga e di colonna. */
function cellaQui(editor) {
  const $f = editor.state.selection.$from;
  for (let d = $f.depth; d > 0; d--) if (/^table(Cell|Header)$/.test($f.node(d).type.name)) return { riga: $f.index(d - 2), colonna: $f.index(d - 1) };
  return null;
}
/**
 * Riordina UNA riga o UNA colonna della tabella che comincia a `pos`, in una sola
 * transazione: è un passo solo di annulla. `verso` è la posizione d'arrivo fra le
 * righe (0…n), come la linea che si vede trascinando.
 * ⚠️ L'intestazione è la PRIMA riga, non una riga speciale: è così che la scrive il
 * formato di oggi (`header: true`). Chi porta in cima un'altra riga ne fa
 * l'intestazione, e lo si dice.
 */
function riordina(s, pos, asse, da, verso) {
  const { state } = s.editor, nodo = state.doc.nodeAt(pos);
  if (!nodo || nodo.type.name !== 'table') return false;
  const a = verso > da ? verso - 1 : verso;
  if (a === da || a < 0) return false;
  const sc = state.schema, righe = [];
  nodo.forEach(r => { const celle = []; r.forEach(c => celle.push(c)); righe.push({ attrs: r.attrs, celle }); });
  if (a >= (asse === 'riga' ? righe.length : righe[0].celle.length)) return false;
  const intest = righe[0].celle.every(c => c.type.name === 'tableHeader');
  if (asse === 'riga') righe.splice(a, 0, righe.splice(da, 1)[0]);
  else righe.forEach(r => r.celle.splice(a, 0, r.celle.splice(da, 1)[0]));
  const attrs = { ...nodo.attrs };
  for (const k of ['larghezze', 'aligns']) if (asse === 'colonna' && Array.isArray(attrs[k])) { const w = attrs[k].slice(); w.splice(a, 0, w.splice(da, 1)[0]); attrs[k] = w; }
  const tab = nodo.type.create(attrs, righe.map((r, i) => sc.nodes.tableRow.create(r.attrs,
    r.celle.map(c => (intest && i === 0 ? sc.nodes.tableHeader : sc.nodes.tableCell).create(c.attrs, c.content)))));
  const tr = state.tr.replaceWith(pos, pos + nodo.nodeSize, tab);
  // Il cursore segue ciò che si è spostato: nella prima cella della riga, o nella colonna in cima.
  const [ri, ci] = asse === 'riga' ? [a, 0] : [0, a];
  let p = pos + 1; for (let i = 0; i < ri; i++) p += tab.child(i).nodeSize;
  p += 1; for (let j = 0; j < ci; j++) p += tab.child(ri).child(j).nodeSize;
  tr.setSelection(TextSelection.near(tr.doc.resolve(p + 2)));
  /* ⚠️ Ogni spostamento è un passo suo di annulla: la cronologia di ProseMirror unisce le
     modifiche ravvicinate nel tempo, e tre ⌥⇧↓ di fila si annullavano con un ⌘Z solo. */
  closeHistory(tr);
  s.editor.view.dispatch(tr.scrollIntoView());
  if (intest && asse === 'riga' && (da === 0 || a === 0)) avviso('L’intestazione è la prima riga: ora lo è «' + tab.child(0).child(0).textContent + '».');
  return true;
}
function muoviDaTastiera(editor, asse, passo) {
  if (!editor.isActive('table')) return false;
  const s = [...sessioni.values()].find(x => x.editor === editor); if (!s) return false;
  spostaQui(s, asse, passo); return true;
}
function spostaQui(s, asse, passo) {
  const t = tabellaQui(s.editor), c = cellaQui(s.editor); if (!t || !c) return;
  const da = asse === 'riga' ? c.riga : c.colonna;
  if (!riordina(s, t.pos, asse, da, passo > 0 ? da + 2 : da - 1)) avviso(asse === 'riga' ? 'La riga è già ' + (passo > 0 ? 'in fondo.' : 'in cima.') : 'La colonna è già ' + (passo > 0 ? 'l’ultima.' : 'la prima.'));
}
/* Le maniglie: ⋮⋮ a sinistra di ogni riga e sopra ogni colonna della tabella in cui
   si sta scrivendo. Trascinandole compare la linea d'arrivo; da tastiera, con la
   maniglia selezionata, le frecce spostano. */
let maniglieFuoco = null;
function maniglie(s, t, tab) {
  let m = $('.zmaniglie');
  if (!m) { m = E('div', 'zmaniglie'); document.body.append(m); }
  m.replaceChildren();
  const righe = [...tab.rows], prime = righe[0] ? [...righe[0].cells] : [];
  const banco = s.banco.superficie.getBoundingClientRect(), rt = tab.getBoundingClientRect();
  const visibile = r => r.bottom > banco.top && r.top < banco.bottom;
  const crea = (asse, i, x, y, w, h) => {
    const g = E('button', 'zmaniglia zmaniglia-' + asse); g.type = 'button'; g.tabIndex = -1; g.textContent = asse === 'riga' ? '⋮⋮' : '⋯';
    const nome = asse === 'riga' ? 'riga ' + (i + 1) : 'colonna ' + (i + 1);
    g.title = 'Trascina per spostare la ' + nome + ' · da tastiera, col cursore nella tabella: ⌥⇧' + (asse === 'riga' ? '↑ ↓' : '← →'); g.setAttribute('aria-label', 'Sposta la ' + nome);
    Object.assign(g.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    g.dataset.asse = asse; g.dataset.i = i;
    g.addEventListener('pointerdown', e => trascina(e, s, t.pos, tab, asse, i));
    g.addEventListener('keydown', e => {
      const k = { riga: { ArrowUp: -1, ArrowDown: 1 }, colonna: { ArrowLeft: -1, ArrowRight: 1 } }[asse][e.key];
      if (k == null) return;
      e.preventDefault();
      const n = asse === 'riga' ? righe.length : prime.length, dest = i + k;
      if (dest < 0 || dest >= n) return avviso('Non si può andare oltre.');
      maniglieFuoco = { asse, i: dest };
      riordina(s, t.pos, asse, i, k > 0 ? i + 2 : i - 1);
    });
    m.append(g);
  };
  // Pastiglie piccole e centrate: si vedono, ma non coprono il testo delle celle.
  righe.forEach((r, i) => { const q = r.getBoundingClientRect(); if (visibile(q)) crea('riga', i, rt.left - 17, q.top + q.height / 2 - 12, 14, 24); });
  if (rt.top > banco.top + 4) prime.forEach((c, i) => { const q = c.getBoundingClientRect(); crea('colonna', i, q.left + q.width / 2 - 16, rt.top - 8, 32, 14); });
  // I bordi fra le colonne: si trascinano per cambiare la larghezza, doppio clic per colonne uguali.
  prime.slice(1).forEach((c, i) => {
    const q = c.getBoundingClientRect(), k = i + 1, b = E('button', 'zbordo'); b.type = 'button'; b.tabIndex = -1;
    b.title = 'Trascina per cambiare la larghezza delle colonne · doppio clic: colonne uguali'; b.setAttribute('aria-label', 'Larghezza fra la colonna ' + k + ' e la ' + (k + 1));
    Object.assign(b.style, { left: q.left - 4 + 'px', top: Math.max(banco.top, rt.top) + 'px', height: Math.max(0, Math.min(rt.bottom, banco.bottom) - Math.max(banco.top, rt.top)) + 'px' });
    b.addEventListener('pointerdown', e => allarga(e, s, t.pos, tab, k));
    b.addEventListener('dblclick', () => { const tt = tabellaQui(s.editor) || t; colonneUguali(s, tt); });
    m.append(b);
  });
  if (maniglieFuoco) { m.querySelector('[data-asse="' + maniglieFuoco.asse + '"][data-i="' + maniglieFuoco.i + '"]')?.focus(); maniglieFuoco = null; }
}
function trascina(e, s, pos, tab, asse, da) {
  e.preventDefault();   // il fuoco resta nel testo: la tabella resta «quella attiva»
  const righe = [...tab.rows], celle = [...righe[0].cells];
  const rect = asse === 'riga' ? righe.map(r => r.getBoundingClientRect()) : celle.map(c => c.getBoundingClientRect());
  const confini = rect.map(r => asse === 'riga' ? r.top : r.left).concat(asse === 'riga' ? rect[rect.length - 1].bottom : rect[rect.length - 1].right);
  const rt = tab.getBoundingClientRect(), linea = E('div', 'zindicatore'); document.body.append(linea);
  const g = e.currentTarget; g.classList.add('presa');
  try { g.setPointerCapture(e.pointerId); } catch (x) {}
  let verso = da;
  const muovi = ev => {
    const p = asse === 'riga' ? ev.clientY : ev.clientX;
    verso = confini.reduce((best, c, k) => Math.abs(c - p) < Math.abs(confini[best] - p) ? k : best, 0);
    const inutile = verso === da || verso === da + 1;
    linea.hidden = inutile;
    if (asse === 'riga') Object.assign(linea.style, { left: rt.left + 'px', width: rt.width + 'px', top: confini[verso] - 1.5 + 'px', height: '3px' });
    else Object.assign(linea.style, { top: rt.top + 'px', height: rt.height + 'px', left: confini[verso] - 1.5 + 'px', width: '3px' });
  };
  const fine = ev => {
    removeEventListener('pointermove', muovi); removeEventListener('pointerup', fine); removeEventListener('keydown', esc, true);
    linea.remove(); g.classList.remove('presa');
    if (ev && ev.type === 'pointerup' && verso !== da && verso !== da + 1) riordina(s, pos, asse, da, verso);
  };
  const esc = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fine(null); } };
  addEventListener('pointermove', muovi); addEventListener('pointerup', fine); addEventListener('keydown', esc, true);
  muovi(e);
}

/* ---------------------------------------------------------------------------
   «Trasforma in tabella»: righe di testo che hanno già la forma di una tabella
   ---------------------------------------------------------------------------
   Le righe sono i paragrafi e le voci d'elenco toccati dalla selezione, e dentro
   un paragrafo ogni a capo. Il separatore lo propone ZAINO (quello che compare su
   più righe); «:» e i trattini tagliano UNA volta (termine e spiegazione), gli
   altri a ogni occorrenza. ⚠️ Un rimando, un'evidenza o un codice non si spezzano
   mai: se il separatore cade dentro di loro, lì non si taglia, e lo si dice. */
const SEPARATORI = [
  { k: 'tab', nome: 'tabulazione', segno: '\t', tutti: true }, { k: 'barra', nome: '«|»', segno: '|', tutti: true },
  { k: 'pv', nome: '«;»', segno: ';', tutti: true }, { k: 'dp', nome: '«:» (termine e spiegazione)', segno: ':', tutti: false },
  { k: 'lineetta', nome: '« – » (lineetta)', segno: ' – ', tutti: false }, { k: 'trattino', nome: '« - » (trattino)', segno: ' - ', tutti: false },
  { k: 'virgola', nome: '«,» (solo se lo scegli)', segno: ',', tutti: true, mai: true },
];
const INTOCCABILI = ['zainoLink', 'zainoEvidenza', 'code'];
/** Le righe toccate dalla selezione, ognuna come elenco di nodi in linea; o un motivo per dire di no. */
function righeSelezionate(editor) {
  const { state } = editor, { from, to } = state.selection, $a = state.doc.resolve(from), $b = state.doc.resolve(to);
  const primo = $a.index(0), ultimo = Math.max(primo, $b.index(0));
  const righe = [], vietati = new Set(); let inizio = null, fine = 0;
  const leggiBlocco = d => { let riga = []; d.content.forEach(x => { if (x.type.name === 'hardBreak') { righe.push(riga); riga = []; } else riga.push(x.toJSON()); }); righe.push(riga); };
  state.doc.forEach((n, off, i) => {
    if (i < primo || i > ultimo) return;
    if (inizio === null) inizio = off; fine = off + n.nodeSize;
    if (!['paragraph', 'heading', 'bulletList', 'orderedList', 'taskList'].includes(n.type.name)) { vietati.add(n.type.name); return; }
    if (n.isTextblock) leggiBlocco(n);
    else n.descendants(d => { if (!d.isTextblock) return true; leggiBlocco(d); return false; });
  });
  if (vietati.size) return { errore: 'Nella selezione ci sono blocchi che non sono righe di testo (' + [...vietati].join(', ') + '): seleziona solo paragrafi o voci d’elenco.' };
  const piene = righe.filter(r => r.some(x => x.type !== 'text' || x.text.trim()));
  if (!piene.length) return { errore: 'Seleziona almeno una riga di testo.' };
  return { righe: piene, inizio, fine };
}
const testoDi = riga => riga.map(x => x.type === 'text' ? x.text : '￼').join('');
function proponi(righe) {
  let meglio = null;
  for (const sep of SEPARATORI) {
    if (sep.mai) continue;
    const n = righe.filter(r => testoDi(r).includes(sep.segno)).length;
    if (n && (!meglio || n > meglio.n)) meglio = { sep, n };
  }
  return (meglio || { sep: SEPARATORI[0] }).sep;
}
/** Taglia UNA riga al separatore senza mai spezzare un rimando, un'evidenza o un codice. */
function taglia(riga, sep) {
  const celle = [[]]; let tagli = 0, saltati = 0;
  const pulisci = c => {
    const out = c.map(x => ({ ...x }));
    if (out[0]?.type === 'text') out[0].text = out[0].text.replace(/^\s+/, '');
    const u = out[out.length - 1]; if (u?.type === 'text') u.text = u.text.replace(/\s+$/, '');
    return out.filter(x => x.type !== 'text' || x.text);
  };
  for (const x of riga) {
    const intoccabile = x.type !== 'text' || (x.marks || []).some(m => INTOCCABILI.includes(m.type));
    if (intoccabile) { if (x.type === 'text' && x.text.includes(sep.segno) && (sep.tutti || !tagli)) saltati++; celle[celle.length - 1].push(x); continue; }
    let t = x.text;
    for (;;) {
      const k = (sep.tutti || !tagli) ? t.indexOf(sep.segno) : -1;
      if (k < 0) break;
      if (k) celle[celle.length - 1].push({ ...x, text: t.slice(0, k) });
      celle.push([]); tagli++; t = t.slice(k + sep.segno.length);
    }
    if (t) celle[celle.length - 1].push({ ...x, text: t });
  }
  // «| a | b |»: le barre ai bordi chiudono la riga, non aprono celle vuote.
  if (sep.k === 'barra') { if (celle.length > 1 && !testoDi(celle[0]).trim()) celle.shift(); if (celle.length > 1 && !testoDi(celle[celle.length - 1]).trim()) celle.pop(); }
  return { celle: celle.map(pulisci), saltati };
}
function nodoTabella(sc, celle, intestazione) {
  return sc.nodes.table.create({ formato: 'zaino', stile: {} }, celle.map((r, i) => sc.nodes.tableRow.create(null,
    r.map(c => (intestazione && i === 0 ? sc.nodes.tableHeader : sc.nodes.tableCell).create(null, sc.nodes.paragraph.create(null, c.length ? c.map(x => sc.nodeFromJSON(x)) : null))))));
}
function trasformaInTabella(s) {
  const sel = righeSelezionate(s.editor);
  if (sel.errore) return avviso(sel.errore);
  chiudiBolla();
  const d = E('dialog', 'ztrasforma'); d.setAttribute('aria-labelledby', 'trasformaTitolo');
  const testa = E('header', 'tbar'), corpo = E('div', 'ztrasforma-corpo'), piede = E('div', 'tbar'), titolo = E('strong', null, 'Trasforma in tabella');
  titolo.id = 'trasformaTitolo'; testa.append(titolo);
  const scelta = E('select'), intest = E('input'), riassunto = E('p', 'ztrasforma-riassunto'), avvisi = E('ul', 'ztrasforma-avvisi'), anteprima = E('div', 'ztrasforma-anteprima zdoc');
  SEPARATORI.forEach(x => scelta.append(new Option(x.nome, x.k)));
  const proposto = proponi(sel.righe); scelta.value = proposto.k;
  intest.type = 'checkbox'; intest.checked = proposto.tutti;   // un glossario («:») di solito non ha intestazione
  const lab1 = E('label', null, 'Separa le colonne con '), lab2 = E('label'), scelte = E('div', 'ztrasforma-scelte');
  lab1.append(scelta); lab2.append(intest, document.createTextNode(' Prima riga come intestazione'));
  scelte.append(lab1, lab2); corpo.append(scelte, riassunto, avvisi, anteprima);
  const annulla = E('button', 'tbtn', 'Annulla'), fai = E('button', 'tbtn acc', 'Trasforma');
  annulla.type = fai.type = 'button';
  piede.append(E('span', 'tbspazio'), annulla, fai);
  d.append(testa, corpo, piede); document.body.append(d);
  let risultato = null;
  function calcola() {
    const sep = SEPARATORI.find(x => x.k === scelta.value);
    const tagliate = sel.righe.map(r => taglia(r, sep));
    const colonne = Math.max(...tagliate.map(t => t.celle.length));
    const celle = tagliate.map(t => Array.from({ length: colonne }, (_, j) => t.celle[j] || []));
    const note = [];
    const saltate = tagliate.filter(t => t.saltati).length;
    if (saltate) note.push(saltate + (saltate === 1 ? ' riga ha' : ' righe hanno') + ' il separatore dentro un rimando, un’evidenza o un codice: lì non si taglia.');
    const corte = tagliate.filter(t => t.celle.length < colonne).length;
    if (corte && colonne > 1) note.push(corte + (corte === 1 ? ' riga ha' : ' righe hanno') + ' meno colonne delle altre: le celle mancanti restano vuote.');
    if (colonne === 1) note.push('Con questo separatore non si forma nessuna colonna: prova un altro separatore.');
    const troppo = celle.length > MAX_RIGHE || colonne > MAX_COLONNE;
    if (troppo) note.push('Una tabella ZAINO arriva a ' + MAX_RIGHE + ' righe e ' + MAX_COLONNE + ' colonne.');
    avvisi.replaceChildren(...note.map(n => E('li', null, n)));
    riassunto.textContent = celle.length + (celle.length === 1 ? ' riga' : ' righe') + ' × ' + colonne + (colonne === 1 ? ' colonna' : ' colonne') + (sep.tutti ? '' : ' · «' + sep.segno.trim() + '» taglia una volta sola');
    fai.disabled = troppo || colonne === 1;
    risultato = { celle, colonne };
    // L'anteprima è una tabella vera, resa con lo stesso schema dell'editor.
    anteprima.replaceChildren(DOMSerializer.fromSchema(s.editor.schema).serializeNode(nodoTabella(s.editor.schema, celle.slice(0, 8), intest.checked)));
    if (celle.length > 8) anteprima.append(E('p', 'zatomo-nota', '… e altre ' + (celle.length - 8) + ' righe.'));
  }
  scelta.onchange = calcola; intest.onchange = calcola;
  annulla.onclick = () => d.close();
  fai.onclick = () => {
    if (!risultato || fai.disabled) return;
    const tr = s.editor.state.tr.replaceWith(sel.inizio, sel.fine, nodoTabella(s.editor.schema, risultato.celle, intest.checked));
    closeHistory(tr);
    s.editor.view.dispatch(tr.scrollIntoView());
    d.close(); s.editor.commands.focus();
    avviso('Fatto: ' + risultato.celle.length + ' righe × ' + risultato.colonne + ' colonne. ⌘Z ti ridà il testo com’era.');
  };
  d.addEventListener('close', () => { d.remove(); s.editor.commands.focus(); }, { once: true });
  calcola(); d.showModal(); scelta.focus();
}
/** «Trasforma in testo»: ogni riga un paragrafo, le celle unite da «: » (due colonne) o «; ». */
function tabellaInTesto(s, t) {
  const sc = s.editor.schema, due = t.node.firstChild.childCount === 2, sep = due ? ': ' : '; ', paragrafi = [];
  t.node.forEach(r => {
    const pezzi = [];
    r.forEach((c, i) => { if (i) pezzi.push(sc.text(sep)); c.firstChild?.content.forEach(x => pezzi.push(x.type.name === 'hardBreak' ? sc.text(' ') : x)); });
    paragrafi.push(sc.nodes.paragraph.create(null, pezzi));
  });
  const tr = s.editor.state.tr.replaceWith(t.pos, t.pos + t.node.nodeSize, paragrafi);
  closeHistory(tr); s.editor.view.dispatch(tr.scrollIntoView()); s.editor.commands.focus();
  avviso('La tabella è tornata testo: una riga per paragrafo, le celle separate da «' + sep.trim() + '». ⌘Z la riporta tabella.');
}

/* ---------------------------------------------------------------------------
   Colore delle celle e larghezza delle colonne (tabelle versione 2)
   --------------------------------------------------------------------------- */
/* Fondo e testo della cella (o delle celle selezionate trascinando) con la TAVOLOZZA
   TAILWIND dell'app (ZainoPalette), la stessa di ogni altra scelta di colore in ZAINO.
   Su un fondo scuro il testo diventa bianco da solo: «scuro» lo decide il contrasto di
   PRESENTA, ma il colore scritto è il bianco della tavolozza (#ffffff), non il #fbfbfa del
   contrasto, che la tavolozza chiamerebbe «≈ zinc-50». */
let ancoraTavolozza = null;
function puntoAncora(r) {
  // La tavolozza si aggancia a un elemento vero: per il clic destro se ne mette uno nel punto.
  ancoraTavolozza = ancoraTavolozza || E('span', 'zancora');
  if (!ancoraTavolozza.isConnected) document.body.append(ancoraTavolozza);
  Object.assign(ancoraTavolozza.style, { left: r.left + 'px', top: r.bottom + 'px' });
  return ancoraTavolozza;
}
function menuColore(s, ancora) {
  const el = ancora instanceof Element ? ancora : puntoAncora(ancora.getBoundingClientRect ? ancora.getBoundingClientRect() : ancora);
  const ora = () => { const a = s.editor.getAttributes('tableCell'); return a.fondo !== undefined ? a : s.editor.getAttributes('tableHeader'); };
  const applica = attrs => s.editor.chain().focus().command(({ tr }) => { closeHistory(tr); return true; }).setCellAttribute('fondo', attrs.fondo).setCellAttribute('colore', attrs.colore).run();
  const scuro = c => c && !/^#16181d$/i.test(Modello.contrasto(c));
  const tavolozza = (nome, chiave, nessuno) => ZainoPalette.apri({
    ancora: el, nome, nessuno, valore: ora()[chiave] || 'none',
    onSelect: v => {
      const c = v === 'none' ? null : v, x = ora();
      if (chiave === 'fondo') applica({ fondo: c, colore: scuro(c) && !x.colore ? '#ffffff' : (x.colore === '#ffffff' && !scuro(c) ? null : x.colore || null) });
      else applica({ fondo: x.fondo || null, colore: c });
    },
  });
  menuVoci(el, [
    ['Fondo della cella…', () => tavolozza('Fondo della cella', 'fondo', 'Nessun fondo')],
    ['Colore del testo…', () => tavolozza('Colore del testo', 'colore', 'Automatico')],
    ['Togli i colori', () => applica({ fondo: null, colore: null })],
  ]);
}
function colonneUguali(s, t) {
  if (!t.node.attrs.larghezze) return avviso('Le colonne sono già della stessa larghezza.');
  const tr = s.editor.state.tr.setNodeMarkup(t.pos, undefined, { ...t.node.attrs, larghezze: null });
  closeHistory(tr); s.editor.view.dispatch(tr); s.editor.commands.focus();
}
/** Trascinare il bordo fra due colonne: si allarga una e si stringe l'altra, in percentuale. */
function allarga(e, s, pos, tab, k) {
  e.preventDefault();
  const nodo = s.editor.state.doc.nodeAt(pos); if (!nodo) return;
  const celle = [...tab.rows[0].cells], rt = tab.getBoundingClientRect(), cols = [...tab.querySelectorAll(':scope > colgroup > col')];
  const totale = celle.reduce((a, c) => a + c.getBoundingClientRect().width, 0);
  const inizio = nodo.attrs.larghezze ? nodo.attrs.larghezze.slice() : celle.map(c => c.getBoundingClientRect().width / totale * 100);
  const g = e.currentTarget; g.classList.add('presa');
  let ora = inizio.slice();
  const mostra = w => cols.forEach((c, i) => { c.style.width = w[i] + '%'; });
  const muovi = ev => {
    const d = (ev.clientX - e.clientX) / rt.width * 100, coppia = inizio[k - 1] + inizio[k];
    const sx = Math.max(5, Math.min(coppia - 5, inizio[k - 1] + d));
    ora = inizio.slice(); ora[k - 1] = sx; ora[k] = coppia - sx;
    mostra(ora);
  };
  const fine = ev => {
    removeEventListener('pointermove', muovi); removeEventListener('pointerup', fine); removeEventListener('keydown', esc, true);
    g.classList.remove('presa');
    if (!ev) { mostra(inizio); return; }
    const w = ora.map(x => Math.round(x * 10) / 10), scarto = Math.round((100 - w.reduce((a, b) => a + b, 0)) * 10) / 10;
    w[w.indexOf(Math.max(...w))] = Math.round((Math.max(...w) + scarto) * 10) / 10;
    const tr = s.editor.state.tr.setNodeMarkup(pos, undefined, { ...nodo.attrs, larghezze: w });
    closeHistory(tr); s.editor.view.dispatch(tr);
  };
  const esc = ev => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); fine(null); } };
  addEventListener('pointermove', muovi); addEventListener('pointerup', fine); addEventListener('keydown', esc, true);
}

/* Gli stili sono i TRE temi di PRESENTA, applicati con la funzione dell'app
   (AppuntiTabelle.daTema): chi comincia sceglie un aspetto, non sette colori. */
function menuStili(s, ancora) {
  const t = tabellaQui(s.editor); if (!t) return;
  // Il tema cambia l'aspetto, non l'allineamento: quello si sceglie a parte e resta.
  const tieni = Object.fromEntries(['align', 'verticalAlign'].filter(k => t.node.attrs.stile?.[k]).map(k => [k, t.node.attrs.stile[k]]));
  const applica = stile => { stile = { ...stile, ...tieni }; s.editor.view.dispatch(s.editor.state.tr.setNodeMarkup(t.pos, undefined, { ...t.node.attrs, stile })); s.editor.commands.focus();
    if (t.node.attrs.formato === 'gfm' && Object.keys(stile).length) avviso('Con uno stile la tabella si salverà come tabella ZAINO: il Markdown a barre non sa dirlo.'); };
  const voci = Object.values(Modello.STILI).map(tema => [tema.nome, () => applica(Tabelle.daTema({ version: 1, rows: [['']], header: true, style: {} }, tema, Modello.CARATTERI[tema.font].css, Modello.contrasto(tema.accento)).style)]);
  voci.push(['Senza stile', () => applica({})]);
  menuVoci(ancora, voci);
}
/* L'allineamento di TUTTA la tabella: orizzontale e verticale. Sono due campi che il
   formato di oggi ha già (style.align, style.verticalAlign), quindi niente versione nuova.
   ⚠️ Il valore di partenza (sinistra, in alto) non si scrive: una tabella a barre resta a
   barre finché non le si chiede davvero qualcosa che non sa dire. */
function menuAllinea(s, ancora) {
  const t = tabellaQui(s.editor), qui = cellaQui(s.editor); if (!t || !qui) return;
  const st = t.node.attrs.stile || {}, h = st.align || 'left', v = st.verticalAlign || 'top';
  const col = (t.node.attrs.aligns || [])[qui.colonna] || null;
  const cel = s.editor.getAttributes('tableCell').allinea !== undefined ? s.editor.getAttributes('tableCell') : s.editor.getAttributes('tableHeader');
  const passo = tr => { closeHistory(tr); s.editor.view.dispatch(tr); s.editor.commands.focus(); };
  const tabella = (k, val, base) => {
    const nuovo = { ...st }; if (val === base) delete nuovo[k]; else nuovo[k] = val;
    passo(s.editor.state.tr.setNodeMarkup(t.pos, undefined, { ...t.node.attrs, stile: nuovo }));
    if (t.node.attrs.formato === 'gfm' && Object.keys(nuovo).length) avviso('Con un allineamento per tutta la tabella si salverà come tabella ZAINO: il Markdown a barre lo sa dire solo colonna per colonna.');
  };
  // La colonna la calcola il modulo (allineaColonna), come nel dialogo dell'app.
  const colonna = val => {
    const n = t.node.firstChild.childCount, al = (t.node.attrs.aligns || Array(n).fill(null)).slice(); al[qui.colonna] = val;
    passo(s.editor.state.tr.setNodeMarkup(t.pos, undefined, { ...t.node.attrs, aligns: al.some(Boolean) ? al : null }));
  };
  const cella = (k, val) => s.editor.chain().focus().command(({ tr }) => { closeHistory(tr); return true; }).setCellAttribute(k, val).run();
  const segno = (x, y) => (x === y ? '✓ ' : '  ');
  const voci = [];
  [['left', 'a sinistra'], ['center', 'al centro'], ['right', 'a destra']].forEach(([k, n]) => voci.push([segno(col, k) + 'Questa colonna ' + n, () => colonna(k)]));
  voci.push([segno(col, null) + 'Questa colonna come la tabella', () => colonna(null)]);
  [['left', 'a sinistra'], ['center', 'al centro'], ['right', 'a destra']].forEach(([k, n]) => voci.push([segno(cel.allinea || null, k) + 'Questa cella ' + n, () => cella('allinea', k)]));
  voci.push([segno(cel.allinea || null, null) + 'Questa cella come la colonna', () => cella('allinea', null)]);
  [['left', 'a sinistra'], ['center', 'al centro'], ['right', 'a destra']].forEach(([k, n]) => voci.push([segno(h, k) + 'Tutta la tabella ' + n, () => tabella('align', k, 'left')]));
  [['top', 'in alto'], ['middle', 'al centro'], ['bottom', 'in basso']].forEach(([k, n]) => voci.push([segno(v, k) + 'In verticale: ' + n, () => tabella('verticalAlign', k, 'top')]));
  menuVoci(ancora, voci);
}
function barraTabella(s) {
  let b = $('.zbarra-tab');
  const ed = s.editor, t = ed.isFocused && s.banco && s.banco.vista === 'scrittura' ? tabellaQui(ed) : null;
  const via = () => { b?.remove(); $('.zmaniglie')?.remove(); };
  if (!t) return via();
  const dom = ed.view.nodeDOM(t.pos), tab = dom && (dom.matches?.('table') ? dom : dom.querySelector?.('table'));
  if (!tab) return via();
  if (!b) { b = E('div', 'zbarra-tab'); b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Comandi della tabella'); document.body.append(b); }
  b.replaceChildren();
  const gruppi = [['rigaSopra', 'rigaSotto', 'colonnaSinistra', 'colonnaDestra'], ['togliRiga', 'togliColonna'], ['intestazione', 'allinea', 'colore', 'stile'], ['inTesto', 'elimina']];
  gruppi.forEach((g, i) => {
    if (i) b.append(E('i', 'tbsep'));
    g.forEach(k => {
      const a = AZIONI_TABELLA[k], x = E('button', 'tbtn tbtn-testo'); x.type = 'button';
      x.innerHTML = icona(a.icona) + '<span>' + a.breve + '</span>'; x.title = a.lunga; x.setAttribute('aria-label', a.lunga);
      if (a.attivo) x.setAttribute('aria-pressed', String(a.attivo(t)));
      x.onmousedown = e => e.preventDefault(); x.onclick = () => a.fa(s, tabellaQui(ed) || t, x);
      b.append(x);
    });
  });
  // La barra resta dentro il SUO banco: sconfinare in quello accanto vorrebbe dire coprirne il testo.
  const r = tab.getBoundingClientRect(), banco = s.banco.superficie.getBoundingClientRect();
  b.style.maxWidth = Math.max(220, banco.width - 12) + 'px';
  b.style.left = Math.max(banco.left + 6, Math.min(r.left, banco.right - b.offsetWidth - 6)) + 'px';
  // Sopra la tabella se c'è posto, altrimenti sotto: mai sopra le sue celle.
  const sopra = r.top - b.offsetHeight - 14;   // 14: lo spazio delle maniglie di colonna
  b.style.top = (sopra >= banco.top + 2 ? sopra : Math.min(r.bottom + 6, innerHeight - b.offsetHeight - 6)) + 'px';
  maniglie(s, t, tab);
}
function menuCella(s, view, ev) {
  if (!ev.target.closest?.('td,th')) return false;
  ev.preventDefault();
  const p = view.posAtCoords({ left: ev.clientX, top: ev.clientY });
  if (p) s.editor.chain().focus().setTextSelection(p.pos).run();
  const t = tabellaQui(s.editor); if (!t) return true;
  const voce = k => [AZIONI_TABELLA[k].lunga, () => AZIONI_TABELLA[k].fa(s, tabellaQui(s.editor) || t, { getBoundingClientRect: () => ({ left: ev.clientX, bottom: ev.clientY }) })];
  menuVoci({ left: ev.clientX, bottom: ev.clientY }, ['rigaSopra', 'rigaSotto', 'colonnaSinistra', 'colonnaDestra', 'rigaSu', 'rigaGiu', 'colonnaPrima', 'colonnaDopo', 'togliRiga', 'togliColonna', 'intestazione', 'allinea', 'colore', 'uguali', 'stile', 'inTesto', 'elimina'].map(voce));
  return true;
}
/* La griglia per inserire: si sceglie la misura passando sui quadretti, come in Word. */
function griglia(ancora, s) {
  if (!s) return;
  if (s.editor.isActive('table')) return avviso('Sei già dentro una tabella: per allargarla usa la barra sopra di lei.');
  chiudiMenu();
  const m = E('div', 'zmenu zgriglia'), testa = E('div', 'zmenu-testa', 'Scegli righe × colonne'), q = E('div', 'zgriglia-q'), N = 8;
  m.append(testa, q);
  const illumina = (R, C) => { q.querySelectorAll('button').forEach(b => b.classList.toggle('acceso', +b.dataset.r <= R && +b.dataset.c <= C)); testa.textContent = R + ' righe × ' + C + ' colonne · la prima è l’intestazione'; };
  for (let r = 1; r <= N; r++) for (let c = 1; c <= N; c++) {
    const b = E('button'); b.type = 'button'; b.dataset.r = r; b.dataset.c = c; b.setAttribute('aria-label', r + ' righe per ' + c + ' colonne');
    b.onmouseenter = b.onfocus = () => illumina(r, c);
    b.onmousedown = e => e.preventDefault();
    b.onclick = () => { chiudiMenu(); s.editor.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run(); avviso('Tabella ' + r + ' × ' + c + ': scrivi nelle celle, Tab passa alla cella dopo e sull’ultima aggiunge una riga.'); };
    q.append(b);
  }
  apriMenu(m, ancora);
  illumina(3, 3); q.querySelector('[data-r="3"][data-c="3"]').focus();
}
/* Incolla da Excel, Numbers, Google Fogli o Word: diventa subito una tabella vera.
   Si legge la tabella HTML se c'è, altrimenti il testo separato da tabulazioni.
   Le celle unite si aprono in celle vuote: il formato di oggi non le sa dire. */
function incollaTabella(s, view, ev) {
  if (s.editor.isActive('table')) return false;
  const html = ev.clipboardData?.getData('text/html') || '', testo = ev.clipboardData?.getData('text/plain') || '';
  let righe = null;
  if (/<table[\s>]/i.test(html)) {
    const t = new DOMParser().parseFromString(html, 'text/html').querySelector('table');
    t.querySelectorAll('br').forEach(br => br.replaceWith('\n'));
    righe = [...t.rows].map(r => [...r.cells].flatMap(c => [c.textContent.replace(/[ \t\r]+/g, ' ').replace(/ *\n */g, '\n').trim(), ...Array(Math.max(0, (c.colSpan || 1) - 1)).fill('')]));
  } else if (/\t/.test(testo) && /\n/.test(testo.trim())) {
    righe = testo.replace(/\r/g, '').replace(/\n+$/, '').split('\n').map(r => r.split('\t').map(c => c.trim()));
  }
  if (!righe || !righe.length) return false;
  const colonne = Math.max(...righe.map(r => r.length));
  if (righe.length > MAX_RIGHE || colonne > MAX_COLONNE) { avviso('Troppo grande per una tabella ZAINO (fino a ' + MAX_RIGHE + ' righe e ' + MAX_COLONNE + ' colonne): incollata come testo.'); return false; }
  const sc = view.state.schema;
  const par = c => sc.nodes.paragraph.create(null, c ? c.split('\n').flatMap((x, i) => [...(i ? [sc.nodes.hardBreak.create({ forma: '' })] : []), ...(x ? [sc.text(x)] : [])]) : null);
  const tab = sc.nodes.table.create({ formato: 'zaino', stile: {} }, righe.map((r, i) => sc.nodes.tableRow.create(null,
    Array.from({ length: colonne }, (_, j) => (i ? sc.nodes.tableCell : sc.nodes.tableHeader).create(null, par(r[j] || ''))))));
  view.dispatch(view.state.tr.replaceSelectionWith(tab).scrollIntoView());
  avviso('Incollata come tabella: ' + righe.length + ' righe × ' + colonne + ' colonne. La prima riga è l’intestazione: si toglie dalla barra della tabella.');
  return true;
}
const Opaco = atomo('zainoOpaco', {
  dom: () => { const d = E('div', 'zopaco-blocco'); d.contentEditable = 'false'; return d; },
  aggiorna(d, n) { d.replaceChildren(E('div', 'zatomo-nota', 'Sintassi che ZAINO non disegna: conservata così com’è · doppio clic per modificarla'), E('pre', 'zopaco', n.attrs.sorgente)); },
  modifica: (n, imposta) => sorgente('Sorgente conservato', n.attrs.sorgente, s => imposta({ sorgente: s })),
});

/* ---------------------------------------------------------------------------
   Sessioni e banchi
   --------------------------------------------------------------------------- */
const sessioni = new Map();
const banchi = [];

function estensioni() {
  return [
    /* ⚠️ trailingNode spento: il paragrafo che aggiunge in coda dopo un atomo arriva alla
       prima transazione e finisce nella cronologia — il primo ⌘Z dopo l'apertura
       annullerebbe una cosa che l'utente non ha fatto. Dopo un riquadro o una figura
       in fondo il cursore lo dà il gap cursor. */
    StarterKit.configure({ link: false, underline: false, trailingNode: false, codeBlock: {}, dropcursor: { color: '#0f766e', width: 2 } }),
    TaskList, TaskItem.configure({ nested: true }),
    Mathematics.configure({ inlineOptions: { onClick: (node, pos) => formula(node, pos, false) }, blockOptions: { onClick: (node, pos) => formula(node, pos, true) }, katexOptions: { throwOnError: false } }),
    TabellaZaino, TableRow, Testata, Cella, InvioInCella,
    Servizio, Callout, Evidenza, Rimando, Wiki, OpacoInline, Figura, Opaco,
  ];
}
function formula(node, pos, blocco) {
  const s = bancoAttivo()?.sessione; if (!s) return;
  sorgente('Formula LaTeX' + (blocco ? ' (blocco)' : ' (in linea)'), node.attrs.latex, latex => {
    s.editor.chain().setNodeSelection(pos).command(({ tr }) => { tr.setNodeMarkup(pos, undefined, { ...node.attrs, latex }); return true; }).run();
  });
}

/* Dopo il caricamento la «forma intatta» di ogni blocco si rilegge dall'editor:
   Tiptap aggiunge i suoi attributi di serie, e confrontare con la forma del
   codec direbbe «toccato» a ogni blocco. */
function rifirma(sessione) {
  const visita = n => { const sid = n.attrs?.sid, o = sid && sessione.stato.originali.get(sid); if (o) o.forma = Codec.firma(n); (n.content || []).forEach(visita); };
  visita(sessione.editor.getJSON());
}

function sessioneDi(id) {
  if (sessioni.has(id)) return sessioni.get(id);
  const a = APPUNTI.find(x => x.id === id);
  const wrapper = E('div', 'superficie');
  const s = { id, titolo: a.titolo, originale: a.md, wrapper, banco: null, stato: Codec.leggi(a.md, dip) };
  /* ⚠️ Il documento si passa all'editor quando NASCE, non con setContent dopo: setContent
     è una modifica come le altre e finirebbe nella cronologia, e il primo ⌘Z
     svuoterebbe l'appunto appena aperto (è il rischio R9 del rapporto, visto qui). */
  s.editor = new Editor({
    element: wrapper, extensions: estensioni(), content: s.stato.doc,
    editorProps: {
      attributes: { class: 'zdoc', spellcheck: 'true', lang: 'it' },
      handleClick(view, pos, ev) { return clicRimando(view, pos, ev); },
      handleDrop(view, ev) { return rilascio(s, view, ev); },
      handlePaste(view, ev) { return incollaTabella(s, view, ev); },
      handleDOMEvents: { contextmenu: (view, ev) => menuCella(s, view, ev) },
    },
    onTransaction: () => { programmaStato(s); barraTabella(s); }, onSelectionUpdate: () => { aggiornaBarra(s); aggiornaCursore(s); bolla(s); comandoRapido(s); barraTabella(s); },
    // Anche il fuoco ridisegna barra e maniglie: se arriva insieme alla selezione, la barra
    // l'avrebbe chiesto un istante troppo presto e sarebbe rimasta spenta.
    onFocus: () => { if (s.banco) attiva(s.banco); setTimeout(() => barraTabella(s), 0); },
    onBlur: () => setTimeout(() => { if (!$('.zbolla')?.contains(document.activeElement)) chiudiBolla(); if (!s.editor.isFocused && !document.querySelector('.zmenu') && !document.activeElement?.closest?.('.zmaniglie,.zbarra-tab,.zaino-palette')) { $('.zbarra-tab')?.remove(); $('.zmaniglie')?.remove(); } }, 150),
  });
  /* ⚠️ Anche il paragrafo che Tiptap aggiunge in coda dopo un atomo (TrailingNode) entra
     nella cronologia: si ricrea lo stato con gli stessi plugin, così un appunto appena
     aperto non ha niente da annullare. */
  const st = s.editor.state;
  s.editor.view.updateState(EditorState.create({ doc: st.doc, plugins: st.plugins, selection: st.selection }));
  rifirma(s);
  sessioni.set(id, s);
  return s;
}

/** Apre un appunto in un banco. Se è già aperto nell'altro, lo SPOSTA: la sessione è una sola. */
function apri(banco, id) {
  const s = sessioneDi(id), altro = banchi.find(b => b !== banco && b.sessione === s);
  if (altro) return sposta(altro, banco);
  if (banco.sessione) banco.sessione.banco = null;
  banco.sessione = s; s.banco = banco;
  banco.superficie.replaceChildren(s.wrapper);
  aggiornaBanco(banco);
}
/** ⚠️ Decisione dell'utente (15 novembre): lo spostamento fra banchi conserva SEMPRE l'annulla.
    Qui si sposta la sessione intera — documento, cronologia, selezione — non una sua copia. */
function sposta(da, a) {
  const s = da.sessione; if (!s) return;
  if (a.sessione && a.sessione !== s) a.sessione.banco = null;
  da.sessione = null; a.sessione = s; s.banco = a;
  a.superficie.replaceChildren(s.wrapper);
  aggiornaBanco(da); aggiornaBanco(a);
  s.editor.commands.focus();
  avviso('Appunto spostato nel banco ' + a.n + '. L’annulla viaggia con lui: ' + undoDepth(s.editor.state) + ' passi disponibili.');
}

/* ---------------------------------------------------------------------------
   Barra degli strumenti, menu ¶, riquadri, rimandi
   --------------------------------------------------------------------------- */
const oggi = () => { const d = new Date(); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); };
const COMANDI = {
  annulla: { icona: 'undo-2', titolo: 'Annulla (⌘Z)', fa: c => c.undo(), spento: s => !undoDepth(s.editor.state) },
  ripeti: { icona: 'redo-2', titolo: 'Ripeti (⌘⇧Z)', fa: c => c.redo(), spento: s => !redoDepth(s.editor.state) },
  grassetto: { icona: 'bold', titolo: 'Grassetto (⌘B)', fa: c => c.toggleBold(), attivo: e => e.isActive('bold') },
  corsivo: { icona: 'italic', titolo: 'Corsivo (⌘I)', fa: c => c.toggleItalic(), attivo: e => e.isActive('italic') },
  barrato: { testo: 'S', titolo: 'Barrato', fa: c => c.toggleStrike(), attivo: e => e.isActive('strike'), cls: 'barrato' },
  codice: { icona: 'code', titolo: 'Codice in linea', fa: c => c.toggleCode(), attivo: e => e.isActive('code') },
  elenco: { icona: 'list', titolo: 'Elenco puntato', fa: c => c.toggleBulletList(), attivo: e => e.isActive('bulletList') },
  numerato: { icona: 'list-ordered', titolo: 'Elenco numerato', fa: c => c.toggleOrderedList(), attivo: e => e.isActive('orderedList') },
  compiti: { icona: 'list-todo', titolo: 'Elenco di cose da fare', fa: c => c.toggleTaskList(), attivo: e => e.isActive('taskList') },
  citazione: { icona: 'quote', titolo: 'Citazione', fa: c => c.toggleBlockquote(), attivo: e => e.isActive('blockquote') },
  data: { icona: 'calendar-days', titolo: 'Data odierna (o scrivi /data)', fa: c => c.insertContent(oggi()) },
  formula: { testo: '∑', titolo: 'Formula', fa: c => c.insertContent({ type: 'inlineMath', attrs: { latex: 'x^2' } }) },
};
function riquadro(tipo) {
  return c => c.command(({ tr, state, dispatch }) => {
    const { $from } = state.selection, testo = $from.parent.textContent;
    const p = state.schema.nodes.paragraph.create(null, testo ? state.schema.text(testo) : null);
    const nodo = state.schema.nodes.zainoCallout.create({ tipo, titolo: '' }, p);
    if (dispatch) {
      const da = $from.before($from.depth), a = $from.after($from.depth);
      tr.replaceWith(da, a, nodo);
      // Il cursore va DENTRO il riquadro, in fondo al testo: si continua a scrivere lì.
      tr.setSelection(TextSelection.create(tr.doc, da + 2 + testo.length));
    }
    return true;
  });
}

function costruisciBarra(banco) {
  const b = banco.barra; b.replaceChildren();
  const bottone = (k, def) => {
    const x = E('button', 'tbtn ' + (def.cls || '')); x.type = 'button'; x.dataset.cmd = k;
    if (def.icona) x.innerHTML = icona(def.icona); else x.textContent = def.testo;
    x.title = def.titolo; x.setAttribute('aria-label', def.titolo);
    x.onmousedown = e => e.preventDefault();
    x.onclick = () => { const s = banco.sessione; if (!s || banco.vista !== 'scrittura') return vista(banco, 'scrittura'); def.fa(s.editor.chain().focus()).run(); };
    b.append(x); return x;
  };
  const sep = () => b.append(E('i', 'tbsep'));
  bottone('annulla', COMANDI.annulla); bottone('ripeti', COMANDI.ripeti); sep();
  const stile = bottone('stile', { icona: 'pilcrow', titolo: 'Stile del paragrafo', fa: () => {} });
  stile.onclick = () => menu(stile, [['Testo', c => c.setParagraph()], ...[1, 2, 3, 4, 5, 6].map(n => ['#'.repeat(n) + ' ' + (n === 1 ? 'Titolo' : 'Sottotitolo ' + (n - 1)), c => c.setHeading({ level: n }), 'h' + n])], banco);
  ['grassetto', 'corsivo', 'barrato', 'codice'].forEach(k => bottone(k, COMANDI[k])); sep();
  ['elenco', 'numerato', 'compiti', 'citazione'].forEach(k => bottone(k, COMANDI[k])); sep();
  const call = bottone('riquadro', { icona: 'notebook-text', titolo: 'Inserisci un riquadro', fa: () => {} });
  call.onclick = () => menu(call, TIPI.map(([k, l, em]) => [em + ' ' + l, riquadro(k)]), banco);
  const rim = bottone('rimando', { icona: 'link', titolo: 'Rimando a una fonte o a un sito', fa: () => {} });
  rim.onclick = () => chiediRimando(banco.sessione);
  bottone('data', COMANDI.data);
  const tab = bottone('tabella', { icona: 'columns-2', titolo: 'Tabella: scegli righe e colonne', fa: () => {} });
  // Con del testo selezionato il bottone tabella lo TRASFORMA; senza, propone la griglia.
  tab.onclick = () => {
    if (banco.vista !== 'scrittura') vista(banco, 'scrittura');
    const s = banco.sessione; if (!s) return;
    if (!s.editor.state.selection.empty && !s.editor.isActive('table')) return trasformaInTabella(s);
    griglia(tab, s);
  };
  bottone('formula', COMANDI.formula);
  b.append(E('span', 'tbspazio'));
  const viste = E('span', 'viste');
  [['scrittura', 'notebook-pen', 'Scrittura'], ['a4', 'file-text', 'Impaginazione A4'], ['markdown', 'code', 'Markdown (vista avanzata)']].forEach(([v, ic, t]) => {
    const x = E('button', 'tbtn'); x.type = 'button'; x.dataset.vista = v; x.innerHTML = icona(ic); x.title = t; x.setAttribute('aria-label', t);
    x.onclick = () => vista(banco, v); viste.append(x);
  });
  b.append(viste);
}
function aggiornaBarra(s) {
  const banco = s.banco; if (!banco) return;
  banco.barra.querySelectorAll('[data-cmd]').forEach(x => {
    const def = COMANDI[x.dataset.cmd]; if (!def) return;
    x.setAttribute('aria-pressed', String(!!(def.attivo && def.attivo(s.editor))));
    x.setAttribute('aria-disabled', String(!!(def.spento && def.spento(s))));
  });
  const h = s.editor.getAttributes('heading').level;
  banco.barra.querySelector('[data-cmd="stile"]').title = 'Stile del paragrafo: ' + (h ? (h === 1 ? 'Titolo' : 'Sottotitolo ' + (h - 1)) : 'Testo');
}

/* Un menu a tendina sotto un bottone (o in un punto); la selezione del documento resta dov'era. */
function apriMenu(m, ancora) {
  m.setAttribute('role', 'menu');
  document.body.append(m);
  const r = ancora.getBoundingClientRect ? ancora.getBoundingClientRect() : ancora;
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.min(r.bottom + 4, innerHeight - m.offsetHeight - 8) + 'px';
  m.addEventListener('keydown', e => {
    const vs = [...m.querySelectorAll('button')], i = vs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); vs[(i + 1) % vs.length].focus(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); vs[(i - 1 + vs.length) % vs.length].focus(); }
    if (e.key === 'Escape') { chiudiMenu(); bancoAttivo().sessione?.editor.commands.focus(); }
  });
  setTimeout(() => document.addEventListener('mousedown', fuori), 0);
  function fuori(e) { if (!m.contains(e.target)) chiudiMenu(); }
  m._via = () => document.removeEventListener('mousedown', fuori);
}
function menuVoci(ancora, voci) {
  chiudiMenu();
  const m = E('div', 'zmenu');
  voci.forEach(([etichetta, fa, cls]) => {
    const v = E('button', 'zmenu-voce ' + (cls || ''), etichetta); v.type = 'button'; v.setAttribute('role', 'menuitem');
    v.onmousedown = e => e.preventDefault();
    v.onclick = () => { chiudiMenu(); fa(); };
    m.append(v);
  });
  apriMenu(m, ancora);
  m.querySelector('button')?.focus();
}
function menu(ancora, voci, banco) {
  menuVoci(ancora, voci.map(([l, fa, cls]) => [l, () => { const s = banco.sessione; if (s) fa(s.editor.chain().focus()).run(); }, cls]));
}
function chiudiMenu() { document.querySelectorAll('.zmenu').forEach(m => { m._via?.(); m.remove(); }); }

/* Un piccolo dialogo per il sorgente: tabelle, sintassi conservata, formule, rimandi. */
function sorgente(titolo, valore, applica, opt = {}) {
  const d = $('#dialogo'); $('#dialogoTitolo').textContent = titolo;
  const t = $('#dialogoTesto'); t.value = valore; t.rows = opt.righe || Math.min(14, Math.max(3, valore.split('\n').length + 1));
  $('#dialogoErrore').textContent = ''; $('#dialogoAiuto').textContent = opt.aiuto || '';
  $('#dialogoApplica').onclick = () => { try { applica(t.value); d.close(); } catch (e) { $('#dialogoErrore').textContent = e.message; } };
  d.showModal(); t.focus(); t.select();
}
function chiediRimando(s) {
  if (!s) return;
  const { from, to, empty } = s.editor.state.selection;
  sorgente('Rimando: pdf:NN#p=7 · video:NN#t=160 · cap:… · https://…', 'pdf:03#p=7', href => {
    href = href.trim();
    const r = Rimandi.leggi(href);
    if (!r || r.tipo === 'ev' || r.tipo === 'album') throw Error('Non è un rimando che ZAINO sa aprire: la grammatica è una sola (RimandiSintassi).');
    const mark = { type: 'zainoLink', attrs: { href, tipo: r.tipo } };
    if (empty) s.editor.chain().focus().insertContent({ type: 'text', text: descriviRimando(href).replace(/^Aprirebbe /, ''), marks: [mark] }).run();
    else s.editor.chain().focus().setTextSelection({ from, to }).setMark('zainoLink', mark.attrs).run();
  }, { righe: 2, aiuto: 'Il testo resta quello che hai scritto; la destinazione si controlla con la grammatica unica dei rimandi.' });
}

/* ⌘+clic apre la fonte; il clic semplice mette il cursore, come chiede il piano (§3.1). */
function clicRimando(view, pos, ev) {
  if (!(ev.metaKey || ev.ctrlKey)) return false;
  const w = ev.target.closest?.('.zwiki');
  if (w) { avviso('Aprirebbe «' + w.dataset.wiki + '» (appunto o lezione) in un altro banco.'); return true; }
  const a = ev.target.closest?.('a.zref');
  if (a) { avviso(descriviRimando(a.dataset.zref) + '.'); return true; }
  const m = ev.target.closest?.('mark.zev');
  if (m) { const e = EVIDENZE.get(m.dataset.ev); avviso(e ? 'Tornerebbe a «' + e.testo + '» nel documento dove è stata segnata.' : 'Evidenza non risolvibile: l’originale non c’è più. ZAINO lo dice invece di inventare un’origine.'); return true; }
  return false;
}

/* ---------------------------------------------------------------------------
   Comandi rapidi «/» e menu della selezione
   --------------------------------------------------------------------------- */
const RAPIDI = [
  ['data', 'Data odierna', c => c.insertContent(oggi())],
  ['memo', 'Promemoria', c => { avviso('Aprirebbe il menu dei promemoria (come /memo nell’app).'); return c; }],
  ['titolo', 'Titolo', c => c.setHeading({ level: 1 })], ['sottotitolo', 'Sottotitolo', c => c.setHeading({ level: 2 })],
  ['elenco', 'Elenco puntato', c => c.toggleBulletList()], ['numerato', 'Elenco numerato', c => c.toggleOrderedList()],
  ['compiti', 'Cose da fare', c => c.toggleTaskList()], ['citazione', 'Citazione', c => c.toggleBlockquote()],
  ...TIPI.map(([k, l, em]) => [k, em + ' Riquadro ' + l, riquadro(k)]),
  ['tabella', 'Tabella', 'griglia'],
  ['formula', 'Formula', c => c.insertContent({ type: 'inlineMath', attrs: { latex: 'x^2' } })],
];
let rapido = null;
function comandoRapido(s) {
  const { state } = s.editor, { $from, empty } = state.selection;
  if (!empty || !$from.parent.isTextblock) return chiudiRapido();
  const prima = $from.parent.textBetween(0, $from.parentOffset, '\0', '\0');
  const m = /(?:^|\s)\/([a-zà]*)$/.exec(prima);
  if (!m) return chiudiRapido();
  const voci = RAPIDI.filter(v => (v[0] + ' ' + v[1].toLowerCase()).includes(m[1]));
  if (!voci.length) return chiudiRapido();
  const da = $from.pos - m[1].length - 1;
  rapido = rapido || { el: E('div', 'zmenu zrapido'), i: 0 };
  rapido.s = s; rapido.voci = voci; rapido.da = da; rapido.i = Math.min(rapido.i, voci.length - 1);
  const el = rapido.el; el.replaceChildren(E('div', 'zmenu-testa', 'Comandi · ↑↓ e Invio'));
  voci.forEach((v, i) => { const b = E('button', 'zmenu-voce' + (i === rapido.i ? ' scelto' : ''), v[1]); b.type = 'button'; b.onmousedown = e => { e.preventDefault(); esegui(i); }; el.append(b); });
  if (!el.isConnected) document.body.append(el);
  const c = s.editor.view.coordsAtPos($from.pos); el.style.left = Math.min(c.left, innerWidth - 240) + 'px'; el.style.top = c.bottom + 6 + 'px';
}
function esegui(i) {
  const r = rapido; if (!r) return;
  const v = r.voci[i], s = r.s, a = s.editor.state.selection.from;
  chiudiRapido();
  if (v[2] === 'griglia') {
    s.editor.chain().focus().deleteRange({ from: r.da, to: a }).run();
    const c = s.editor.view.coordsAtPos(s.editor.state.selection.from);
    return griglia({ left: c.left, bottom: c.bottom }, s);
  }
  v[2](s.editor.chain().focus().deleteRange({ from: r.da, to: a })).run();
}
function chiudiRapido() { if (rapido) { rapido.el.remove(); rapido = null; } }
/* ⚠️ I tasti del menu «/» si prendono sulla FINESTRA, in cattura: lasciati all'editor,
   una freccia ogni tanto arrivava prima ai suoi comandi e spostava il cursore nel
   paragrafo sotto, e Invio scriveva lì invece di scegliere. */
window.addEventListener('keydown', ev => {
  if (!rapido || !['ArrowDown', 'ArrowUp', 'Enter', 'Tab', 'Escape'].includes(ev.key)) return;
  ev.preventDefault(); ev.stopPropagation();
  const s = rapido.s;
  if (ev.key === 'ArrowDown') { rapido.i = (rapido.i + 1) % rapido.voci.length; comandoRapido(s); }
  else if (ev.key === 'ArrowUp') { rapido.i = (rapido.i - 1 + rapido.voci.length) % rapido.voci.length; comandoRapido(s); }
  else if (ev.key === 'Escape') chiudiRapido();
  else esegui(rapido.i);
}, true);

function bolla(s) {
  const { state, view } = s.editor, sel = state.selection;
  // Dentro una tabella comanda la sua barra: due menu sovrapposti confonderebbero.
  if (sel.empty || !s.editor.isFocused || sel.node || s.editor.isActive('table')) return chiudiBolla();
  let b = $('.zbolla');
  if (!b) {
    b = E('div', 'zbolla'); b.setAttribute('role', 'toolbar'); b.setAttribute('aria-label', 'Menu della selezione');
    document.body.append(b);
  }
  b.replaceChildren();
  const voce = (html, t, fa, cls) => { const x = E('button', 'tbtn ' + (cls || '')); x.type = 'button'; x.innerHTML = html; x.title = t; x.setAttribute('aria-label', t); x.onmousedown = e => e.preventDefault(); x.onclick = fa; b.append(x); };
  voce(icona('highlighter'), 'Parola chiave: evidenzia e aggiungi alle PAROLE CHIAVE', () => nuovaEvidenza(s));
  voce(icona('bookmark'), 'Appunta nell’altro banco, nel punto del cursore', () => appunta(s));
  voce(icona('link'), 'Rimando a una fonte', () => chiediRimando(s));
  voce(icona('columns-2'), 'Trasforma in tabella', () => trasformaInTabella(s));
  b.append(E('i', 'tbsep'));
  voce(icona('bold'), 'Grassetto', () => s.editor.chain().focus().toggleBold().run());
  voce(icona('italic'), 'Corsivo', () => s.editor.chain().focus().toggleItalic().run());
  const ev = s.editor.getAttributes('zainoEvidenza').id;
  if (ev && EVIDENZE.has(ev)) {
    b.append(E('i', 'tbsep'));
    COLORI.forEach((c, i) => voce('<span class="pallino" style="background:' + c + '"></span>', 'Colore della parola chiave (cambia ovunque è citata)', () => { EVIDENZE.get(ev).colore = i; stileEvidenze(); }));
  }
  const a = view.coordsAtPos(sel.from), z = view.coordsAtPos(sel.to);
  b.style.left = Math.max(8, Math.min((a.left + z.left) / 2 - b.offsetWidth / 2, innerWidth - b.offsetWidth - 8)) + 'px';
  b.style.top = Math.max(8, a.top - b.offsetHeight - 8) + 'px';
}
function chiudiBolla() { $('.zbolla')?.remove(); }
function nuovaEvidenza(s) {
  const { from, to } = s.editor.state.selection, testo = s.editor.state.doc.textBetween(from, to, ' ').trim();
  if (!testo) return;
  // Segnare due volte le stesse parole non fa due parole chiave: si dice, e si lascia com'è.
  const gia = s.editor.getAttributes('zainoEvidenza').id;
  if (gia && EVIDENZE.has(gia)) return avviso('«' + EVIDENZE.get(gia).testo + '» è già una parola chiave: per cambiarle colore usa i pallini.');
  const id = Array.from(crypto.getRandomValues(new Uint8Array(6)), x => x.toString(16).padStart(2, '0')).join('');
  EVIDENZE.set(id, { testo, colore: EVIDENZE.size % COLORI.length, appunto: s.titolo }); stileEvidenze();
  s.editor.chain().focus().unsetMark('zainoLink').setMark('zainoEvidenza', { id }).run();
  avviso('«' + testo + '» è una parola chiave: id ' + id + '. Nel Markdown entra come [==…==](ev:' + id + '), il colore resta nel registro.');
}
function appunta(s) {
  const altro = banchi.find(b => b !== s.banco && b.sessione);
  if (!altro) return avviso('Apri un appunto nell’altro banco: «Appunta» scrive lì, nel punto del cursore.');
  const { from, to } = s.editor.state.selection, testo = s.editor.state.doc.textBetween(from, to, ' ').trim();
  altro.sessione.editor.chain().focus().insertContent([{ type: 'text', text: '«' }, { type: 'text', text: testo, marks: [{ type: 'italic' }] }, { type: 'text', text: '» ' }]).run();
  avviso('Appuntato nel banco ' + altro.n + ' in un solo passo di annulla.');
}

/* ---------------------------------------------------------------------------
   PAROLE CHIAVE: si trascinano nel punto esatto del rilascio
   --------------------------------------------------------------------------- */
function disegnaParole() {
  const box = $('#parole'); if (!box) return;
  box.replaceChildren();
  for (const [id, e] of EVIDENZE) {
    if (e.testo.split(/\s+/).length > 3) continue;
    const c = E('span', 'chip'); c.draggable = true; c.title = 'Trascina nel testo: entra dove lo lasci · clic sul pallino per cambiare colore';
    const p = E('button', 'pallino'); p.type = 'button'; p.style.background = COLORI[e.colore]; p.setAttribute('aria-label', 'Cambia colore di ' + e.testo);
    p.onclick = () => { e.colore = (e.colore + 1) % COLORI.length; stileEvidenze(); };
    c.append(p, E('span', null, e.testo));
    c.addEventListener('dragstart', ev => { ev.dataTransfer.setData('application/x-zaino-ev', id); ev.dataTransfer.setData('text/plain', e.testo); ev.dataTransfer.effectAllowed = 'copy'; });
    box.append(c);
  }
}
/** Un rilascio = una transazione = un passo di annulla, nel punto indicato. */
function rilascio(s, view, ev) {
  const id = ev.dataTransfer?.getData('application/x-zaino-ev');
  if (!id || !EVIDENZE.has(id)) return false;
  ev.preventDefault();
  const p = view.posAtCoords({ left: ev.clientX, top: ev.clientY }); if (!p) return true;
  const e = EVIDENZE.get(id), mark = view.state.schema.marks.zainoEvidenza.create({ id });
  view.dispatch(view.state.tr.insert(p.pos, view.state.schema.text(e.testo, [mark])));
  s.editor.commands.focus();
  return true;
}

/* ---------------------------------------------------------------------------
   Viste: Scrittura · Impaginazione A4 · Markdown
   --------------------------------------------------------------------------- */
const MM = 96 / 25.4, PASSO = 210 * MM;
function vista(banco, v) {
  banco.vista = v;
  banco.el.dataset.vista = v;
  banco.barra.querySelectorAll('[data-vista]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.vista === v)));
  if (v === 'a4') a4(banco);
  if (v === 'markdown') markdown(banco);
  if (v === 'scrittura') banco.sessione?.editor.commands.focus();
}
function a4(banco) {
  const s = banco.sessione, box = banco.a4; box.replaceChildren();
  if (!s) return;
  const nav = E('div', 'a4-nav'), stage = E('div', 'a4-stage'), foglio = E('div', 'a4-foglio'), area = E('div', 'a4-area'), flusso = E('div', 'a4-flusso zdoc');
  flusso.append(...[...s.editor.view.dom.children].map(n => n.cloneNode(true)));
  flusso.querySelectorAll('[contenteditable],input,select,button,.zfig-barra,.zatomo-nota').forEach(n => { if (n.matches('input')) n.replaceWith(E('span', 'uc-titolo', n.value || n.placeholder)); else if (n.matches('select,button,.zfig-barra,.zatomo-nota')) n.remove(); else n.removeAttribute('contenteditable'); });
  area.append(flusso); foglio.append(area, E('div', 'a4-piede', s.titolo)); stage.append(foglio);
  box.append(nav, stage);
  let pagina = 0;
  const totale = () => Math.max(1, Math.round((flusso.scrollWidth + 40 * MM) / PASSO));
  const prima = E('button', 'tbtn'), dopo = E('button', 'tbtn'), conto = E('span', 'a4-conto');
  prima.innerHTML = icona('chevron-left'); dopo.innerHTML = icona('chevron-right'); prima.title = 'Pagina precedente'; dopo.title = 'Pagina successiva';
  const mostra = () => { pagina = Math.max(0, Math.min(totale() - 1, pagina)); flusso.style.transform = 'translateX(' + (-pagina * PASSO) + 'px)'; conto.textContent = (pagina + 1) + ' / ' + totale(); foglio.querySelector('.a4-piede').textContent = s.titolo + ' · ' + (pagina + 1) + '/' + totale(); };
  prima.onclick = () => { pagina--; mostra(); }; dopo.onclick = () => { pagina++; mostra(); };
  nav.append(prima, conto, dopo, E('span', 'a4-aiuto', '210 × 297 mm · area 170 × 252 mm · doppio clic su un paragrafo per scriverci'));
  const scala = () => { const k = Math.min(1, (box.clientWidth - 24) / PASSO); stage.style.width = PASSO * k + 'px'; stage.style.height = 297 * MM * k + 'px'; foglio.style.transform = 'scale(' + k + ')'; };
  new ResizeObserver(scala).observe(box); scala();
  requestAnimationFrame(mostra);
  /* Dal foglio alla Scrittura nel blocco cliccato: l'ancora è il blocco (indice) e
     non la geometria, che cambia a ogni ripaginazione (A4EditingBridge, §4.1). */
  flusso.addEventListener('dblclick', e => {
    let n = e.target; while (n && n.parentElement !== flusso) n = n.parentElement;
    const i = [...flusso.children].indexOf(n); if (i < 0) return;
    let pos = 0; s.editor.state.doc.forEach((nodo, offset, idx) => { if (idx === i) pos = offset; });
    vista(banco, 'scrittura');
    s.editor.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
  });
}
function markdown(banco) {
  const s = banco.sessione, box = banco.md; box.replaceChildren();
  if (!s) return;
  let u;
  try { u = Codec.scrivi(s.editor.getJSON(), s.stato, dip); } catch (e) { box.append(E('p', 'md-barra', '⚠ Questo documento non si saprebbe scrivere: ' + e.message)); return; }
  const t = E('textarea', 'md-testo'); t.value = u.testo; t.spellcheck = false; t.setAttribute('aria-label', 'Markdown dell’appunto');
  const barra = E('div', 'md-barra');
  const applica = E('button', 'tbtn acc', 'Applica al documento'); applica.type = 'button';
  applica.onclick = () => {
    const st = Codec.leggi(t.value, dip);
    s.stato = st; s.editor.commands.setContent(st.doc); rifirma(s);
    vista(banco, 'scrittura'); avviso('Markdown applicato: è un passo di annulla come gli altri.');
  };
  barra.append(E('span', null, 'Vista avanzata: il testo che finirebbe nel file .md. Si può correggere qui e applicare.'), applica);
  box.append(barra, t);
}

/* ---------------------------------------------------------------------------
   La barra di stato: che cosa finirebbe sul disco
   --------------------------------------------------------------------------- */
/* La mappa riga ↔ posizione del codec (R11): dove sta il cursore nel file che si scriverebbe. */
function aggiornaCursore(s) {
  const el = s.banco && s.banco.stato.querySelector('.cursore'); if (!el || !s.mappa) return;
  const b = Codec.bloccoDiPosizione(s.mappa, s.editor.state.selection.from);
  el.textContent = b ? '↧ righe ' + (b.da + 1) + (b.a > b.da ? '–' + (b.a + 1) : '') + ' del file' : '';
}
function programmaStato(s) {
  clearTimeout(s.timer); s.timer = setTimeout(() => statoSessione(s), 120);
  aggiornaBarra(s);
}
function statoSessione(s) {
  const banco = s.banco; if (!banco) return;
  let u;
  /* La verifica del salvataggio dell'app (§8.6): il testo scritto, riletto, deve dare gli stessi
     blocchi, e ogni token ZAINO perso deve spiegarlo una modifica. I due documenti si confrontano
     nello schema dell'editor, che aggiunge i suoi attributi di serie. */
  const normalizza = j => { try { return s.editor.schema.nodeFromJSON(j).toJSON(); } catch (e) { return j; } };
  try { u = Codec.scriviVerificato(s.editor.getJSON(), s.stato, dip, { normalizza }); }
  catch (e) {
    // Un documento che non si saprebbe scrivere NON si salva: lo si dice (§8.6 del piano).
    banco.stato.replaceChildren(E('span', 'pezzo attenzione', '⚠ Non si salverebbe: ' + e.message), E('span', 'pezzo destra', '↶ ' + undoDepth(s.editor.state)));
    return;
  }
  const md = u.testo;
  // Righe aggiunte e tolte, contate come insiemi con molteplicità: un inserimento in
  // cima non deve far sembrare «cambiate» tutte le righe che scivolano sotto.
  const conta = t => t.split('\n').reduce((m, r) => m.set(r, (m.get(r) || 0) + 1), new Map());
  const a0 = conta(s.originale), a1 = conta(md);
  let tolte = 0, aggiunte = 0;
  for (const [r, n] of a0) tolte += Math.max(0, n - (a1.get(r) || 0));
  for (const [r, n] of a1) aggiunte += Math.max(0, n - (a0.get(r) || 0));
  const cambiate = Math.max(tolte, aggiunte);
  const tok = t => Oracolo.estrai(t, { leggiRimando: Rimandi.leggi }).filter(x => /^(rimando|evidenza|callout$|figura|album|wikilink)/.test(x.tipo)).length;
  const st = banco.stato;
  st.replaceChildren();
  const pezzo = (t, cls) => st.append(E('span', 'pezzo ' + (cls || ''), t));
  if (md === s.originale) pezzo('✓ Invariato: il file resterebbe identico, byte per byte', 'ok');
  else {
    pezzo('● Modificato', 'mod');
    pezzo(u.riscritti + (u.riscritti === 1 ? ' blocco riscritto' : ' blocchi riscritti') + ', ' + u.intatti + ' intatti');
    pezzo(cambiate + (cambiate === 1 ? ' riga cambiata' : ' righe cambiate') + ' nel file');
    const a = tok(s.originale), b = tok(md);
    pezzo('riferimenti ZAINO: ' + a + ' → ' + b, b < a ? 'attenzione' : '');
  }
  for (const av of u.avvisi || []) pezzo('⚠ ' + av, 'attenzione');
  if (!u.ok) pezzo('⚠ Non si salverebbe: ' + u.problemi[0].dettaglio.slice(0, 140), 'attenzione');
  if (s.stato.fragili.length) pezzo(s.stato.fragili.length + (s.stato.fragili.length === 1 ? ' blocco' : ' blocchi') + ' solo in sorgente', 'attenzione');
  s.mappa = u.mappa; pezzo('', 'cursore');
  aggiornaCursore(s);
  pezzo('↶ ' + undoDepth(s.editor.state), 'destra');
  if (banco.vista === 'markdown' && document.activeElement?.tagName !== 'TEXTAREA') markdown(banco);
}

/* ---------------------------------------------------------------------------
   Montaggio
   --------------------------------------------------------------------------- */
let attivo = null;
function attiva(banco) { attivo = banco; banchi.forEach(b => b.el.classList.toggle('attivo', b === banco)); }
function bancoAttivo() { return attivo || banchi[0]; }
function aggiornaBanco(banco) {
  banco.select.value = banco.sessione ? banco.sessione.id : '';
  banco.el.classList.toggle('vuoto', !banco.sessione);
  if (!banco.sessione) banco.superficie.replaceChildren(E('div', 'vuoto-msg', 'Nessun appunto in questo banco: scegline uno dalla tendina.'));
  if (banco.sessione) statoSessione(banco.sessione); else banco.stato.replaceChildren();
  vista(banco, banco.sessione ? banco.vista : 'scrittura');
}
function avviso(t) {
  const a = $('#avviso'); a.textContent = t; a.hidden = false;
  clearTimeout(avviso.t); avviso.t = setTimeout(() => { a.hidden = true; }, 5200);
}

function montaBanco(n, el, id) {
  const banco = { n, el, vista: 'scrittura', sessione: null };
  const testa = E('header', 'btesta'), sel = E('select', 'tendina'), sposta2 = E('button', 'tbtn');
  sel.setAttribute('aria-label', 'Appunto nel banco ' + n);
  sel.append(new Option('— nessun appunto —', ''));
  APPUNTI.forEach(a => sel.append(new Option(a.titolo, a.id)));
  sel.onchange = () => { if (sel.value) apri(banco, sel.value); };
  sposta2.type = 'button'; sposta2.innerHTML = icona(n === 1 ? 'chevron-right' : 'chevron-left'); sposta2.title = 'Sposta l’appunto nell’altro banco (l’annulla viaggia con lui)'; sposta2.setAttribute('aria-label', sposta2.title);
  sposta2.onclick = () => { const altro = banchi.find(b => b !== banco); if (banco.sessione) sposta(banco, altro); };
  testa.append(E('strong', 'bnome', 'APPUNTI · banco ' + n), sel, E('span', 'tbspazio'), sposta2);
  banco.select = sel; banco.barra = E('div', 'tbar'); banco.superficie = E('div', 'bcorpo'); banco.a4 = E('div', 'a4'); banco.md = E('div', 'md'); banco.stato = E('footer', 'bstato');
  el.append(testa, banco.barra, banco.superficie, banco.a4, banco.md, banco.stato);
  el.addEventListener('mousedown', () => attiva(banco));
  costruisciBarra(banco);
  banchi.push(banco);
  if (id) apri(banco, id); else aggiornaBanco(banco);
  return banco;
}

stileEvidenze();
montaBanco(1, $('#banco1'), 'biologia');
montaBanco(2, $('#banco2'), 'c05');
attiva(banchi[0]);
// Barra e maniglie seguono l'editor che ha DAVVERO il fuoco, non il banco segnato come attivo.
const conFuoco = () => [...sessioni.values()].find(x => x.banco && x.editor.isFocused);
window.addEventListener('scroll', () => { chiudiBolla(); const s = conFuoco(); if (s) barraTabella(s); }, true);
window.addEventListener('resize', () => { const s = conFuoco(); if (s) barraTabella(s); });
/* Un esempio da incollare, come lo lascia un foglio di calcolo negli appunti di sistema. */
document.getElementById('copiaEsempio')?.addEventListener('click', async () => {
  const tsv = 'Organulo\tFunzione\tDove si trova\nMitocondrio\tProduce ATP\tCellule animali e vegetali\nCloroplasto\tFotosintesi\tCellule vegetali\nRibosoma\tSintesi delle proteine\tTutte le cellule\n';
  try { await navigator.clipboard.writeText(tsv); avviso('Tabella d’esempio copiata: metti il cursore su una riga vuota e incolla (⌘V).'); }
  catch (e) { avviso('Il browser non ha concesso gli appunti: copia una tabella da Numbers, Excel o Google Fogli.'); }
});
// Accesso per le prove automatiche del laboratorio: nessuna API verso un vault.
window.LaboratorioZaino = { sessioni, banchi, apri, sposta, vista, Codec, dip, barraTabella, tabellaQui };
