/* ============================================================================
   appunti/visuale-entry.js — il motore della Scrittura visuale (ZainoVisuale)
   ============================================================================
   Sorgente del pacchetto `vendor/visuale.js`, compilato da `bin/appunti-visuale.js`
   con Tiptap 3.32.2 preso dalla cartella dell'esperimento (versioni bloccate dal suo
   package-lock): nessun pacchetto nuovo in `node_modules` dell'app.

   Qui sta SOLO il motore: lo schema dei nodi ZAINO (gli stessi nomi e attributi che
   il codec legge e scrive) e un adattatore con le operazioni che servono ai banchi.
   Ciò che decide — che cosa si salva, quando si rilegge, dove va il cursore — sta in
   moduli puri (`codec.js`, `specchio.js`); il cablaggio coi banchi in `visuale-ui.js`.

   ⚠️ Ticket 2 (WYSIWYG di base): testo, titoli, grassetto, corsivo, barrato, codice,
   elenchi, citazioni. Riquadri, figure, tabelle e formule si VEDONO e si conservano,
   ma i loro dialoghi arrivano con le fasi 3–4: per ora si modificano dalla vista
   Markdown. Lo schema però li conosce tutti, o il primo appunto con una tabella non
   si aprirebbe.
   ============================================================================ */
import { Editor, Node, Mark, Extension, InputRule, mergeAttributes, getMarkRange, getSchema } from '@tiptap/core';
import { StarterKit } from '@tiptap/starter-kit';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import Formati from './formati-inline.js';
import { undoDepth, redoDepth, closeHistory } from '@tiptap/pm/history';
import { EditorState, TextSelection, NodeSelection, Selection, Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

const VERSIONE = '3.32.2';
const CHIAVE_ORTOGRAFIA = new PluginKey('zainoOrtografia');
const E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

function indirizzoLink(testo, email = false) {
  const indirizzo = (testo || '').trim();
  if (!/^https?:\/\//i.test(indirizzo) && !(email && /^mailto:/i.test(indirizzo))) return null;
  const url = URL.parse(indirizzo);
  // Il codec legge la destinazione fino alla prima parentesi di chiusura.
  return url?.href.replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\s/g, c => encodeURIComponent(c)) ?? null;
}

/* ---------------------------------------------------------------------------
   Lo schema ZAINO
   --------------------------------------------------------------------------- */
const BLOCCHI = ['paragraph', 'heading', 'blockquote', 'codeBlock', 'bulletList', 'orderedList', 'taskList', 'horizontalRule', 'zainoCallout', 'zainoFigura', 'table', 'zainoOpaco', 'blockMath'];
/* Gli attributi di servizio del codec. ⚠️ `keepOnSplit:false`: un paragrafo spezzato
   con Invio NON eredita l'identità del sorgente, o il codec scriverebbe due volte lo
   stesso blocco originale. Le righe vuote in più (`sep`) diventano spazio verticale:
   il bianco voluto si vede anche qui. */
const Servizio = Extension.create({
  name: 'zainoServizio',
  addGlobalAttributes() {
    return [
      { types: BLOCCHI, attributes: {
        sid: { default: null, keepOnSplit: false, renderHTML: () => ({}) },
        sep: { default: null, keepOnSplit: false, renderHTML: a => { const n = (String(a.sep || '').match(/\n/g) || []).length - 2; return n > 0 ? { 'data-vuote': n, style: '--vuote:' + n } : {}; } },
      } },
      { types: ['bulletList'], attributes: { segno: {
        default: null, parseHTML: el => el.classList.contains('el-trattino') ? '+' : null,
        renderHTML: a => a.segno === '+' ? { class: 'el-trattino' } : {},
      } } },
      { types: ['orderedList'], attributes: { segno: {
        default: null, renderHTML: a => a.start !== 1 ? { style: '--inizio:' + a.start } : {},
      } } },
      { types: ['taskList'], attributes: { segno: { default: null, renderHTML: () => ({}) } } },
      { types: ['codeBlock'], attributes: { recinto: { default: null, renderHTML: () => ({}) } } },
      { types: ['hardBreak'], attributes: { forma: { default: null, renderHTML: () => ({}) } } },
    ];
  },
});

/* Chi disegna ciò che il motore non sa disegnare (callout, evidenze, figure) lo passa
   l'app quando crea l'editor: lo schema resta lo stesso, la resa viene da fuori. */
function attributiEvidenza(id, v) {
  const col = v && String(v.colore == null ? '' : v.colore).replace(/[\x00-\x1f;"'<>]/g, '').trim().slice(0, 40);
  return { class: 'evid' + (v ? '' : ' evorfana'), 'data-ev': id,
    'data-tratto': v && v.tratto === 'overlay' ? 'overlay' : 'sotto',
    style: col ? '--ev:' + col : null, title: v && v.nota ? String(v.nota) : null };
}

function applicaAspettoEvidenza(el, attributi) {
  for (const [nome, valore] of Object.entries(attributi)) {
    if (valore == null) {
      if (el.hasAttribute(nome)) el.removeAttribute(nome);
    } else if (el.getAttribute(nome) !== valore) el.setAttribute(nome, valore);
  }
}

function estensioni(op) {
  op = op || {};
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // La testata di un riquadro: classe e HTML dalla stessa funzione dell'anteprima, se l'app la passa.
  const callout = op.callout || ((k, titolo) => ({ classe: 'uc-' + String(k || 'nota'), testa: esc(titolo || k || 'nota') }));
  const evidenza = op.evidenza || (() => null);
  const resa = op.resa || (j => '<pre>' + String(JSON.stringify(j.attrs || {})).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]) + '</pre>');

  const Callout = Node.create({
    name: 'zainoCallout', group: 'block', content: 'block+', defining: true,
    addAttributes() { return { tipo: { default: 'nota' }, titolo: { default: '' } }; },
    parseHTML() { return [{ tag: 'div[data-zaino-callout]', getAttrs: el => ({ tipo: el.dataset.tipo, titolo: el.dataset.titolo || '' }), contentElement: '.uc-body' }]; },
    renderHTML({ node }) { return ['div', { 'data-zaino-callout': '', 'data-tipo': node.attrs.tipo, 'data-titolo': node.attrs.titolo, class: 'ucallout' }, ['div', { class: 'uc-body' }, 0]]; },
    /* Lo stesso markup dell'anteprima (`ucallout uc-<tipo>`, `uc-head`, `uc-body`): colori,
       icone e stili personalizzati dei riquadri arrivano dal foglio dell'app, non da qui. */
    addNodeView() {
      return ({ node }) => {
        const dom = E('div', 'ucallout'), testa = E('div', 'uc-head'), corpo = E('div', 'uc-body');
        testa.contentEditable = 'false'; dom.append(testa, corpo);
        const disegna = n => {
          const c = callout(n.attrs.tipo, n.attrs.titolo) || {};
          dom.className = 'ucallout ' + (c.classe || ''); dom.dataset.tipo = n.attrs.tipo;
          testa.innerHTML = c.testa || '';
        };
        disegna(node);
        return { dom, contentDOM: corpo, update(n) { if (n.type.name !== 'zainoCallout') return false; disegna(n); return true; }, ignoreMutation: m => testa.contains(m.target) };
      };
    },
  });
  /* L'evidenza cita l'indice per id: colore, tratto e postilla vengono da lì al momento
     di disegnare, mai dal testo — come nell'anteprima (`mark.evid`). */
  const Evidenza = Mark.create({
    name: 'zainoEvidenza', inclusive: false, excludes: 'zainoLink',
    addAttributes() { return { id: { default: null } }; },
    parseHTML() { return [{ tag: 'mark[data-ev]', getAttrs: el => ({ id: el.dataset.ev }) }]; },
    renderHTML({ mark }) { return ['mark', attributiEvidenza(mark.attrs.id, evidenza(mark.attrs.id)), 0]; },
    addMarkView() {
      return ({ mark }) => {
        const dom = document.createElement('mark');
        applicaAspettoEvidenza(dom, attributiEvidenza(mark.attrs.id, evidenza(mark.attrs.id)));
        // Colore e postilla appartengono alla fonte. Aggiornarli non modifica l'appunto.
        return { dom, contentDOM: dom, ignoreMutation: m => m.type === 'attributes' && m.target === dom };
      };
    },
  });
  // Senza href: in Scrittura un clic mette il cursore, non apre la fonte (fase 3).
  const Peso = Mark.create({
    name: 'zainoPeso',
    addAttributes() {
      return { peso: { default: null, parseHTML: el => Formati.peso(el.dataset.zainoPeso) } };
    },
    parseHTML() {
      return [{ tag: 'span[data-zaino-peso]', getAttrs: el => Formati.peso(el.dataset.zainoPeso) === null ? false : null }];
    },
    renderHTML({ mark }) {
      const peso = Formati.peso(mark.attrs.peso);
      return ['span', peso === null ? {} : { 'data-zaino-peso': peso, style: 'font-weight:'+peso }, 0];
    },
  });
  const Rimando = Mark.create({
    name: 'zainoLink', inclusive: false,
    addAttributes() {
      // Gli attributi vengono dalle regole qui sotto. Tiptap altrimenti rilegge
      // l'href originale e sovrascrive la destinazione normalizzata.
      return { href: { default: null, parseHTML: () => null }, tipo: { default: 'altro', parseHTML: () => null } };
    },
    parseHTML() {
      return [
        { tag: 'a[data-zref]', getAttrs: el => ({ href: el.getAttribute('data-zref'), tipo: el.dataset.tipo }) },
        { tag: 'a[href]', getAttrs: el => {
          const href = indirizzoLink(el.getAttribute('href'), true);
          return href ? { href, tipo: href.startsWith('mailto:') ? 'altro' : 'esterno' } : false;
        } },
      ];
    },
    renderHTML({ mark }) { return ['a', { class: 'zv-rimando', 'data-zref': mark.attrs.href, 'data-tipo': mark.attrs.tipo, title: mark.attrs.href }, 0]; },
  });
  const Wiki = Node.create({
    name: 'zainoWiki', group: 'inline', inline: true, atom: true,
    addAttributes() { return { destinazione: { default: '' }, etichetta: { default: null } }; },
    parseHTML() { return [{ tag: 'span[data-wiki]', getAttrs: el => ({ destinazione: el.dataset.wiki, etichetta: el.dataset.etichetta || null }) }]; },
    renderHTML({ node }) { return ['span', { class: 'zv-wiki', 'data-wiki': node.attrs.destinazione, 'data-etichetta': node.attrs.etichetta || '', title: node.attrs.destinazione }, node.attrs.etichetta || node.attrs.destinazione]; },
  });
  const OpacoInline = Node.create({
    name: 'zainoOpacoInline', group: 'inline', inline: true, atom: true,
    addAttributes() { return { sorgente: { default: '' } }; },
    parseHTML() { return [{ tag: 'code[data-opaco]', getAttrs: el => ({ sorgente: el.dataset.opaco }) }]; },
    renderHTML({ node }) { return ['code', { class: 'zv-opaco-in', 'data-opaco': node.attrs.sorgente, title: 'Sintassi conservata così com’è: si modifica nella vista Markdown' }, node.attrs.sorgente]; },
  });
  const FormulaInline = Node.create({
    name: 'inlineMath', group: 'inline', inline: true, atom: true,
    addAttributes() { return { latex: { default: '' } }; },
    parseHTML() { return [{ tag: 'span[data-latex]', getAttrs: el => ({ latex: el.dataset.latex }) }]; },
    renderHTML({ node }) { return ['span', { class: 'zv-formula', 'data-latex': node.attrs.latex, title: 'Formula: si modifica nella vista Markdown' }, '$' + node.attrs.latex + '$']; },
  });

  /* I blocchi atomici si vedono come li disegna l'anteprima dell'app (`resa`) e non si
     scrivono qui dentro: si spostano, si cancellano, si modificano in Markdown. */
  /* La figura si trascina in un altro punto del testo (lo spostamento è del suo blocco nel
     Markdown); formule e sintassi conservata no, si spostano tagliando e incollando. */
  const atomo = (nome, attributi, trascinabile = false) => Node.create({
    name: nome, group: 'block', atom: true, selectable: true, draggable: trascinabile,
    addAttributes() { return attributi; },
    parseHTML() { return [{ tag: 'div[data-' + nome + ']', getAttrs: el => JSON.parse(el.getAttribute('data-' + nome) || '{}') }]; },
    renderHTML({ node }) { const { sid, sep, ...a } = node.attrs; return ['div', { ['data-' + nome]: JSON.stringify(a) }]; },
    addNodeView() {
      return ({ node, getPos }) => {
        const dom = E('div', 'zv-atomo zv-' + nome); dom.contentEditable = 'false';
        const modifica = !trascinabile && op.modificaInMarkdown ? E('button', 'tbtn note-visuale-modifica') : null;
        if (modifica) {
          modifica.type = 'button';
          modifica.textContent = 'Modifica in Markdown';
          modifica.onclick = () => op.modificaInMarkdown(getPos());
        }
        function disegna(n) {
          dom.innerHTML = resa(n.toJSON());
          if (modifica) dom.append(modifica);
        }
        disegna(node);
        return { dom, update(n) { if (n.type.name !== nome) return false; disegna(n); return true; }, ignoreMutation: () => true, stopEvent: e => !!modifica?.contains(e.target) };
      };
    },
  });
  const Figura = atomo('zainoFigura', { src: { default: '' }, didascalia: { default: '' }, percento: { default: 0 }, stile: { default: {} }, commento: { default: false }, alt: { default: '' } }, true);
  const Opaco = atomo('zainoOpaco', { sorgente: { default: '' } });
  const FormulaBlocco = atomo('blockMath', { latex: { default: '' } });

  /* Il vestito di una tabella: lo stile della tabella (colori, bordi, carattere, intestazione)
     diventa variabili CSS sulla <table>, che visuale.css applica alle celle come fa la resa
     dell'anteprima. Prima la superficie mostrava la tabella col vestito di serie: bordi a griglia,
     intestazione centrata, nessun colore. */
  const vestito = (st = {}) => {
    const v = { '--t-col': st.color, '--t-bg': st.background, '--t-hbg': st.headerBackground, '--t-hcol': st.headerColor, '--t-bordo': st.borderColor,
      '--t-spessore': st.borderWidth != null ? st.borderWidth + 'px' : null, '--t-tratto': st.borderStyle, 'font-family': op.fontTabella ? op.fontTabella(st.font) : st.font, 'font-size': st.size ? st.size + 'px' : null,
      'font-weight': st.weight || (st.bold ? 700 : null), 'font-style': st.italic ? 'italic' : null, 'text-decoration': st.underline ? 'underline' : null, 'text-align': st.align, '--t-valign': st.verticalAlign, 'line-height': st.lineHeight };
    return { style: Object.entries(v).filter(([, x]) => x != null && x !== '').map(([k, x]) => k + ':' + x).join(';'), 'data-bordi': st.borderMode || 'rows' };
  };
  /* Le tabelle: il nodo di Tiptap con gli attributi del formato ZAINO. ⚠️ View:null, o
     Tiptap disegna il colgroup in pixel e le larghezze in percentuale non si vedono. */
  const TabellaZaino = Table.extend({
    addAttributes() {
      return { ...this.parent?.(), formato: { default: 'zaino', renderHTML: () => ({}) }, stile: { default: {}, renderHTML: a => vestito(a.stile) },
        allineamenti: { default: null, renderHTML: () => ({}) }, larghezze: { default: null, renderHTML: () => ({}) }, aligns: { default: null, renderHTML: () => ({}) },
        // Le altezze minime delle righe (versione 2): senza, una tabella toccata qui le perderebbe riscrivendosi.
        altezze: { default: null, renderHTML: () => ({}) } };
    },
    renderHTML({ node, HTMLAttributes }) {
      const w = node.attrs.larghezze, n = node.firstChild ? node.firstChild.childCount : 0;
      const col = Array.from({ length: n }, (_, i) => ['col', w && w[i] ? { style: 'width:' + w[i] + '%' } : {}]);
      return ['table', mergeAttributes(this.options.HTMLAttributes, HTMLAttributes), ['colgroup', {}, ...col], ['tbody', 0]];
    },
    /* Rete di sicurezza: un comando che cambiasse il numero delle colonne senza aggiornare
       larghezze e allineamenti renderebbe la tabella non salvabile: si tornano uguali. */
    addProseMirrorPlugins() {
      /* L'altezza (minima) di una riga e l'allineamento di una colonna li sa la TABELLA, non la riga
         o la cella: si disegnano con decorazioni, che non toccano il documento. Una cella col suo
         allineamento vince sulla colonna, come nella resa. */
      const misure = new Plugin({
        props: {
          decorations(state) {
            const out = [];
            state.doc.descendants((n, pos) => {
              if (n.type.name !== 'table') return true;
              const h = n.attrs.altezze, al = n.attrs.aligns;
              if (!(h && h.some(x => x != null)) && !(al && al.some(Boolean))) return false;
              let p = pos + 1;
              n.forEach((riga, _, i) => {
                if (h && h[i]) out.push(Decoration.node(p, p + riga.nodeSize, { style: 'height:' + h[i] + 'mm' }));
                let q = p + 1;
                riga.forEach((cella, __, j) => {
                  if (al && al[j] && !cella.attrs.allinea) out.push(Decoration.node(q, q + cella.nodeSize, { style: 'text-align:' + al[j] }));
                  q += cella.nodeSize;
                });
                p += riga.nodeSize;
              });
              return false;
            });
            return DecorationSet.create(state.doc, out);
          },
        },
      });
      return [...(this.parent?.() || []), misure, new Plugin({
        appendTransaction(trs, vecchio, nuovo) {
          if (!trs.some(t => t.docChanged)) return null;
          let tr = null;
          nuovo.doc.descendants((n, pos) => {
            if (n.type.name !== 'table') return true;
            const w = n.attrs.larghezze, al = n.attrs.aligns, h = n.attrs.altezze, k = n.firstChild && n.firstChild.childCount;
            // Una riga in più o in meno (Tab sull'ultima cella): le altezze seguono, la riga nuova è automatica.
            const hh = h && h.length !== n.childCount ? (h.length < n.childCount ? h.concat(Array(n.childCount - h.length).fill(null)) : h.slice(0, n.childCount)) : h;
            if (k && ((w && w.length !== k) || (al && al.length !== k) || hh !== h)) { tr = tr || nuovo.tr; tr.setNodeMarkup(pos, undefined, { ...n.attrs, larghezze: w && w.length !== k ? null : w, aligns: al && al.length !== k ? null : al, altezze: hh }); }
            return false;
          });
          return tr;
        },
      })];
    },
  }).configure({ resizable: false, View: null, HTMLAttributes: { class: 'zv-tabella' } });
  const coloriCella = {
    fondo: { default: null, renderHTML: a => (a.fondo ? { style: 'background-color:' + a.fondo } : {}) },
    colore: { default: null, renderHTML: a => (a.colore ? { style: 'color:' + a.colore } : {}) },
    allinea: { default: null, renderHTML: a => (a.allinea ? { style: 'text-align:' + a.allinea } : {}) },
    allineaV: { default: null, renderHTML: a => (a.allineaV ? { style: 'vertical-align:' + a.allineaV } : {}) },
  };
  // Una cella contiene UN paragrafo: è ciò che il formato di oggi sa salvare.
  const Cella = TableCell.extend({ content: 'paragraph', addAttributes() { return { ...this.parent?.(), ...coloriCella }; } });
  const Testata = TableHeader.extend({ content: 'paragraph', addAttributes() { return { ...this.parent?.(), ...coloriCella }; } });

  /* Nelle celle (come nel laboratorio): Invio va a capo DENTRO la cella — una cella contiene un
     paragrafo solo, e senza questo Invio non faceva niente e il testo si attaccava. Tab
     sull'ultima cella aggiunge una riga, ma non oltre il limite del formato (50 righe): oltre, la
     tabella non si potrebbe più scrivere nel file. */
  const MAX_RIGHE = 50;
  const InvioInCella = Extension.create({
    name: 'zainoInvioInCella', priority: 1000,
    addKeyboardShortcuts() {
      return {
        Enter: ({ editor }) => editor.isActive('table') && editor.commands.setHardBreak(),
        Tab: ({ editor }) => {
          const { $from } = editor.state.selection;
          for (let d = $from.depth; d > 0; d--) {
            if ($from.node(d).type.name !== 'table') continue;
            const t = $from.node(d), riga = $from.index(d), cella = $from.index(d + 1);
            if (t.childCount >= MAX_RIGHE && riga === t.childCount - 1 && cella === t.child(riga).childCount - 1) {
              if (op.avviso) op.avviso('Una tabella degli appunti arriva a ' + MAX_RIGHE + ' righe.');
              return true;
            }
            return false;
          }
          return false;
        },
      };
    },
  });
  /* Come si esce da un riquadro o da una citazione con la tastiera (l'utente non sapeva come).
     Invio su una riga VUOTA in fondo al riquadro esce già sotto: è il comando di base di
     ProseMirror (liftEmptyBlock), e la prova lo tiene fermo. Mancava la strada quando il riquadro
     è l'ULTIMO blocco: freccia giù dall'ultima riga dell'appunto, se l'ultimo blocco non è un
     paragrafo (un riquadro, una tabella, una citazione), crea un paragrafo sotto e ci va. */
  const Uscite = Extension.create({
    name: 'zainoUscite', priority: 900,
    addKeyboardShortcuts() {
      return {
        ArrowDown: ({ editor }) => {
          const { state, view } = editor, { $from, empty } = state.selection, ultimo = state.doc.lastChild;
          if (!empty || !ultimo || ultimo.type.name === 'paragraph') return false;
          if ($from.parent.isTextblock) {
            if (!view.endOfTextblock('down') || Selection.findFrom(state.doc.resolve($from.after()), 1, true)) return false;
          } else if ($from.pos !== state.doc.content.size) return false;
          const tr = state.tr.insert(state.doc.content.size, state.schema.nodes.paragraph.create());
          tr.setSelection(TextSelection.create(tr.doc, tr.doc.content.size - 1)).scrollIntoView();
          view.dispatch(tr);
          return true;
        },
      };
    },
  });
  /* «> » a inizio riga, fuori da riquadri e citazioni: si apre una citazione, come in Markdown, e
     l'app propone la bolla dei riquadri al cursore (`op.bolla`). Chi sceglie trasforma la citazione
     nel riquadro scelto; chi continua a scrivere tiene la citazione. */
  const Bolla = Extension.create({
    name: 'zainoBolla', priority: 1000,
    addInputRules() {
      return [new InputRule({
        find: /^\s*>\s$/,
        handler: ({ state, range, chain }) => {
          const { $from } = state.selection;
          for (let d = $from.depth; d > 0; d--) if (['blockquote', 'zainoCallout'].includes($from.node(d).type.name)) return null;
          chain().deleteRange(range).wrapIn('blockquote').run();
          if (op.bolla) setTimeout(() => { const v = this.editor.view; op.bolla(v.coordsAtPos(v.state.selection.from)); }, 0);
        },
      })];
    },
  });
  /* L'ortografia (prova a mano del 18 novembre): le parole che il dizionario dell'app non conosce si
     sottolineano come in Markdown (`.note-errore-ortografico`). Chi controlla è l'app (il worker dei
     dizionari): qui si tengono solo i segni, che seguono il testo finché il controllo non si rifà. */
  const Ortografia = Extension.create({
    name: 'zainoOrtografia',
    addProseMirrorPlugins() {
      return [new Plugin({
        key: CHIAVE_ORTOGRAFIA,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            const nuovi = tr.getMeta(CHIAVE_ORTOGRAFIA);
            if (nuovi) return DecorationSet.create(tr.doc, nuovi.map(p => Decoration.inline(p.da, p.a, { class: 'note-errore-ortografico', title: 'Clic destro per i suggerimenti' })));
            return tr.docChanged ? set.map(tr.mapping, tr.doc) : set;
          },
        },
        props: { decorations: st => CHIAVE_ORTOGRAFIA.getState(st) },
      })];
    },
  });
  // Le scorciatoie dell'app che valgono anche qui (⌘S, ⌘⇧C): le passa chi crea l'editor.
  const Tasti = Extension.create({
    name: 'zainoTasti',
    addKeyboardShortcuts() {
      const out = {};
      for (const [k, fn] of Object.entries(op.tasti || {})) out[k] = () => { fn(); return true; };
      return out;
    },
  });

  return [
    /* ⚠️ trailingNode spento: il paragrafo che aggiunge in coda dopo un atomo arriva con
       la prima transazione e finisce nella cronologia — il primo ⌘Z dopo l'apertura
       annullerebbe una cosa che l'utente non ha fatto. I link usano Rimando. */
    StarterKit.configure({ link: false, trailingNode: false, dropcursor: { color: 'var(--teal, #0f766e)', width: 2 } }),
    TaskList, TaskItem.configure({ nested: true }),
    TabellaZaino, TableRow, Testata, Cella, InvioInCella, Uscite, Bolla,
    Servizio, Callout, Evidenza, Peso, Rimando, Wiki, OpacoInline, FormulaInline, Figura, Opaco, FormulaBlocco,
    Placeholder.configure({ placeholder: op.segnaposto || '' }),
    Ortografia, Tasti,
  ];
}

/* Lo schema senza editor e senza DOM: serve a Node per controllare che ogni documento
   del codec sia un documento di questo motore. */
let schemaNudo = null;
function schema() { return schemaNudo || (schemaNudo = getSchema(estensioni())); }
function normalizza(json) { return schema().nodeFromJSON(json).toJSON(); }

/* ---------------------------------------------------------------------------
   L'adattatore: ciò che un banco può chiedere al motore
   --------------------------------------------------------------------------- */
const COMANDI = {
  underline: c => c.toggleUnderline(), bold: c => c.toggleBold(), italic: c => c.toggleItalic(), strike: c => c.toggleStrike(), code: c => c.toggleCode(),
  quote: c => c.toggleBlockquote(), 'unordered-list': c => c.toggleBulletList(), 'ordered-list': c => c.toggleOrderedList(),
  'code-block': c => c.toggleCodeBlock(),
};

/**
 * @param {HTMLElement} el  dove montare la superficie
 * @param {object} op  { doc, alCambio(transazione), alSelezione(), alFuoco(), tasti, callout, evidenza, resa, modificaInMarkdown(pos), segnaposto }
 */
function crea(el, op) {
  op = op || {};
  const editor = new Editor({
    element: el, extensions: estensioni(op), content: op.doc || { type: 'doc', content: [{ type: 'paragraph' }] },
    editorProps: { attributes: { class: 'zv-doc', spellcheck: 'false', lang: 'it', 'aria-label': 'Appunto, scrittura visuale', role: 'textbox', 'aria-multiline': 'true' } },
    onUpdate: ({ transaction }) => { if (!transaction.getMeta('zaino-esterno') && op.alCambio) op.alCambio(transaction); },
    onSelectionUpdate: () => { if (op.alSelezione) op.alSelezione(); },
    onFocus: () => { if (op.alFuoco) op.alFuoco(); },
  });
  /* ⚠️ Lo stato si ricrea con gli stessi plugin: un appunto appena aperto non deve avere
     niente da annullare (R9), nemmeno ciò che Tiptap fa da sé alla nascita. */
  function nuovoStato(doc, selezione) {
    const st = editor.state, d = st.schema.nodeFromJSON(doc);
    const sel = selezione != null ? TextSelection.near(d.resolve(Math.max(0, Math.min(selezione, d.content.size)))) : undefined;
    return EditorState.create({ doc: d, plugins: st.plugins, selection: sel });
  }
  editor.view.updateState(nuovoStato(editor.getJSON()));

  function elencoDi(punto) {
    for (let d = punto.depth; d > 0; d--) {
      const n = punto.node(d);
      if (n.type.name === 'taskList') return null;
      if (n.type.name === 'bulletList' || n.type.name === 'orderedList') return { n, pos: punto.before(d) };
    }
    return null;
  }

  return {
    el, editor, versione: VERSIONE,
    json: () => editor.getJSON(),
    normalizza: j => editor.schema.nodeFromJSON(j).toJSON(),
    /** Un appunto nuovo nel banco: documento e cronologia ripartono da zero. */
    carica(doc) { editor.view.updateState(nuovoStato(doc, 1)); return editor.getJSON(); },
    /**
     * Il testo è cambiato da fuori: il documento lo segue con UNA transazione, che
     * l'annulla toglie in un passo. Non torna a chi l'ha chiesta (`zaino-esterno`).
     */
    sostituisci(doc, pos) {
      const st = editor.state, d = st.schema.nodeFromJSON(doc);
      /* ⚠️ La cronologia di ProseMirror unisce le modifiche vicine nel tempo (mezzo secondo): una
         tabella applicata subito dopo una parola battuta finiva nello STESSO passo, e un ⌘Z toglieva
         tutte e due. Si chiude la cronologia prima e dopo: la modifica da fuori è un passo a sé. */
      const tr = closeHistory(st.tr.replaceWith(0, st.doc.content.size, d.content)).setMeta('zaino-esterno', true);
      if (pos != null) tr.setSelection(TextSelection.near(tr.doc.resolve(Math.max(0, Math.min(pos, tr.doc.content.size)))));
      editor.view.dispatch(tr);
      editor.view.dispatch(closeHistory(editor.state.tr).setMeta('zaino-esterno', true));
      return editor.getJSON();
    },
    /** Lo stato intero (documento, selezione, cronologia), per lo spostamento fra banchi. */
    stato: () => editor.state,
    /**
     * Prende lo stato di un altro editor, cronologia compresa. ⚠️ Si riconfigura con i
     * plugin di QUESTO editor: lo stato porta con sé i campi dei plugin con la stessa
     * chiave — la cronologia ha una chiave sola per tutto il pacchetto — e gli altri
     * ripartono, invece di restare legati alla vista dell'altro banco.
     */
    adotta(altro) { editor.view.updateState(altro.reconfigure({ plugins: editor.state.plugins })); },
    profondita: () => ({ undo: undoDepth(editor.state), redo: redoDepth(editor.state) }),
    annulla: () => editor.commands.undo(),
    ripeti: () => editor.commands.redo(),
    statoElenco() {
      const { $from, $to } = editor.state.selection;
      const lista = elencoDi($from), fine = elencoDi($to);
      if (!lista && !fine) return { tipo: null, segno: null };
      if (lista?.pos !== fine?.pos) return { tipo: 'misto', segno: null };
      return lista.n.type.name === 'orderedList' ? { tipo: 'ol', segno: null } :
        { tipo: 'ul', segno: lista.n.attrs.segno === '+' ? 'trattino' : 'pallino' };
    },
    elenco(tipo, segno) {
      const nome = tipo === 'ol' ? 'orderedList' : 'bulletList';
      const attrs = tipo === 'ul' ? { segno } : {};
      const { $from, $to } = editor.state.selection;
      const lista = elencoDi($from), fine = elencoDi($to);
      const catena = editor.chain().focus();
      // toggleList unisce anche un elenco vicino con un segno o una numerazione diversi.
      if (!lista && !fine) return catena.wrapInList(nome, attrs).run();
      if (lista && lista.pos === fine?.pos && lista.n.type.name !== nome) {
        return catena.command(({ tr, state }) => {
          const { sid, sep } = lista.n.attrs;
          tr.setNodeMarkup(lista.pos, state.schema.nodes[nome], { sid, sep, ...attrs });
          return true;
        }).run();
      }
      return catena.toggleList(nome, 'listItem', true, attrs).run();
    },
    segnoElenco(segno) {
      const v = editor.view, lista = elencoDi(v.state.selection.$from);
      if (lista?.n.type.name !== 'bulletList') return false;
      if (lista.n.attrs.segno !== segno) {
        v.dispatch(closeHistory(v.state.tr).setNodeMarkup(lista.pos, null, { ...lista.n.attrs, segno }));
        v.dispatch(closeHistory(v.state.tr));
      }
      v.focus();
      return true;
    },
    peso(valore) {
      const c = editor.chain().focus();
      if (editor.state.selection.empty) c.extendMarkRange('zainoPeso');
      return (valore === null ? c.unsetMark('zainoPeso') : c.setMark('zainoPeso', { peso: valore })).run();
    },
    statoPeso() {
      const { from, to, empty } = editor.state.selection;
      if (empty) return editor.getAttributes('zainoPeso').peso ?? null;
      const pesi = new Set(), tipo = editor.schema.marks.zainoPeso;
      editor.state.doc.nodesBetween(from, to, n => {
        if (n.isText) pesi.add(tipo.isInSet(n.marks)?.attrs.peso ?? null);
      });
      return pesi.size > 1 ? 'misto' : pesi.values().next().value ?? null;
    },
    /** I bottoni della barra di APPUNTI che il motore sa fare da sé. */
    comando(nome) {
      const c = editor.chain().focus();
      const n = editor.isActive('heading') ? editor.getAttributes('heading').level : 0;
      if (nome === 'heading') {
        // Come il bottone (e ⌘H) di EasyMDE: paragrafo → titolo 1 → … → titolo 6 → paragrafo.
        return (n >= 6 ? c.setParagraph() : c.setHeading({ level: n + 1 })).run();
      }
      if (nome === 'heading-bigger') {
        // ⇧⌘H di EasyMDE, il verso opposto: paragrafo → titolo 6 → … → titolo 1 → paragrafo.
        return (n === 1 ? c.setParagraph() : c.setHeading({ level: n ? n - 1 : 6 })).run();
      }
      return COMANDI[nome] ? COMANDI[nome](c).run() : false;
    },
    sa: nome => nome === 'heading' || nome === 'heading-bigger' || !!COMANDI[nome],
    /**
     * Il menu ¶: 0 = testo, 1–6 = titolo, sul blocco dove sta la selezione. ⚠️ Una voce d'elenco che
     * diventa titolo ESCE dall'elenco (che si divide in due): nel dialetto un titolo dentro una voce
     * non si scrive. Prima lo faceva CodeMirror alla fine dell'intero elenco, cioè sull'ultima voce.
     */
    livello(n) {
      const c = () => editor.chain().focus();
      if (n) for (let k = 0; k < 8 && (editor.isActive('listItem') || editor.isActive('taskItem')); k++) {
        if (!c().liftListItem(editor.isActive('taskItem') ? 'taskItem' : 'listItem').run()) break;
      }
      return (n ? c().setHeading({ level: n }) : c().setParagraph()).run();
    },
    /**
     * Un riquadro dal menu dei riquadri: la citazione dove sta il cursore diventa il riquadro (è la
     * citazione aperta da «> »), altrimenti il paragrafo del cursore ci entra dentro. Il titolo è
     * quello del tipo, come in Markdown.
     */
    riquadro(tipo, titolo) {
      const { state, view } = editor, { $from } = state.selection, nodi = state.schema.nodes;
      for (let d = $from.depth; d > 0; d--) {
        if ($from.node(d).type.name !== 'blockquote') continue;
        view.dispatch(state.tr.setNodeMarkup($from.before(d), nodi.zainoCallout, { tipo, titolo }));
        view.focus(); return true;
      }
      return editor.chain().focus().wrapIn('zainoCallout', { tipo, titolo }).run();
    },
    /** Un clic sotto l'ultimo blocco: se non è un paragrafo se ne crea uno, e il cursore va in fondo. */
    /* Un clic sotto l'ultimo blocco: il cursore su una riga nuova SOTTO (prova a mano del 18
       novembre). Prima, dopo un paragrafo scritto, finiva in coda alla sua ultima parola: lì dove si
       era cliccato non compariva. Una riga vuota già in fondo si riusa. */
    coda() {
      const st = editor.state, ultimo = st.doc.lastChild;
      const vuoto = ultimo && ultimo.type.name === 'paragraph' && ultimo.content.size === 0;
      const tr = ultimo && !vuoto ? st.tr.insert(st.doc.content.size, st.schema.nodes.paragraph.create()) : st.tr;
      tr.setSelection(Selection.atEnd(tr.doc)).scrollIntoView();
      editor.view.dispatch(tr); editor.view.focus();
    },
    selezione: () => editor.state.selection.from,
    /**
     * Il testo del blocco ai due lati del cursore, per i comandi rapidi (`/data`). null se c'è una
     * selezione, o se il cursore è in un codice o in un rimando: lì «/data» è testo, come in
     * Markdown. Un a capo vale «\n», un atomo (un wiki, una formula) un carattere che non è spazio.
     */
    intornoAlCursore() {
      const { selection } = editor.state, $c = selection.$from;
      if (!selection.empty || !$c.parent.isTextblock || $c.parent.type.spec.code) return null;
      if ($c.marks().some(m => m.type.name === 'code' || m.type.name === 'zainoLink')) return null;
      const foglia = n => (n.type.name === 'hardBreak' ? '\n' : '￼'), b = $c.parent;
      return { prima: b.textBetween(0, $c.parentOffset, null, foglia), dopo: b.textBetween($c.parentOffset, b.content.size, null, foglia) };
    },
    /** Gli ultimi `n` caratteri prima del cursore diventano `testo` (vuoto: si tolgono). Un passo d'annulla a sé. */
    sostituisciPrima(n, testo) { const p = editor.state.selection.from; this.scriviTratto(p - n, p, testo); },
    /** Il tratto da `da` ad `a` diventa `testo`: un passo d'annulla a sé (una correzione, un comando). */
    scriviTratto(da, a, testo) {
      editor.view.dispatch(closeHistory(editor.state.tr).insertText(testo, da, a).scrollIntoView());
      editor.view.dispatch(closeHistory(editor.state.tr));
    },
    /**
     * Le parole da controllare, con dove stanno. Come in Markdown si saltano codice e rimandi, e le
     * parole di una lettera o lunghissime.
     */
    parole() {
      const out = [];
      editor.state.doc.descendants((n, pos) => {
        if (n.type.spec.code) return false;
        if (!n.isText) return true;
        if (n.marks.some(m => m.type.name === 'code' || m.type.name === 'zainoLink')) return false;
        for (const m of n.text.matchAll(/\p{L}+(?:['’]\p{L}+)*/gu)) if (m[0].length >= 2 && m[0].length <= 100) out.push({ testo: m[0], da: pos + m.index, a: pos + m.index + m[0].length });
        return false;
      });
      return out;
    },
    /** Le parole sbagliate da sottolineare ([{da, a}]; vuoto le toglie). Non è una modifica: niente annulla. */
    ortografia(segni) { editor.view.dispatch(editor.state.tr.setMeta(CHIAVE_ORTOGRAFIA, segni || [])); },
    aggiornaEvidenze() {
      for (const marca of el.querySelectorAll('mark.evid[data-ev]')) {
        const id = marca.dataset.ev;
        applicaAspettoEvidenza(marca, attributiEvidenza(id, op.evidenza?.(id)));
      }
    },
    /** La parola sottolineata che contiene l'elemento `dom`: {da, a, testo}, o null. */
    segnata(dom) {
      const v = editor.view; let pos;
      try { pos = v.posAtDOM(dom, 0); } catch (e) { return null; }
      const d = CHIAVE_ORTOGRAFIA.getState(v.state).find(pos, pos + 1).find(x => x.from <= pos && pos < x.to);
      return d ? { da: d.from, a: d.to, testo: v.state.doc.textBetween(d.from, d.to) } : null;
    },
    /** La tabella (il suo elemento a schermo) dove sta il cursore, o null. */
    tabella() {
      if (!editor.isActive('table')) return null;
      const { node } = editor.view.domAtPos(editor.state.selection.from);
      return (node.nodeType === 1 ? node : node.parentElement)?.closest('table') || null;
    },
    /**
     * La figura del blocco `dom` (l'elemento della figura nella superficie): i suoi attributi, e con
     * `nuovi` li cambia (un passo d'annulla) e la lascia scelta. Il menu della figura (tasto destro)
     * la governa da qui: dimensione, didascalia, posizione, allineamento. ⚠️ Una figura cambiata si
     * scrive col suo commento `zaino-figura`: senza, didascalia e misura non si scriverebbero.
     */
    /** Dove comincia nel documento la figura del blocco `dom`, senza sceglierla: null se non è una figura. */
    posizioneDi(dom) {
      let pos = editor.view.posAtDOM(dom, 0), n = editor.state.doc.nodeAt(pos);
      if (n?.type.name !== 'zainoFigura' && pos > 0) { pos--; n = editor.state.doc.nodeAt(pos); }
      return n?.type.name === 'zainoFigura' ? pos : null;
    },
    figura(dom, nuovi) {
      const v = editor.view, pos = this.posizioneDi(dom);
      if (pos == null) return null;
      let n = editor.state.doc.nodeAt(pos);
      if (nuovi) {
        // Un passo d'annulla per modifica: due modifiche vicine nel tempo non si fondono in una.
        const tr = closeHistory(editor.state.tr).setNodeMarkup(pos, null, { ...n.attrs, ...nuovi, commento: true });
        v.dispatch(tr.setSelection(NodeSelection.create(tr.doc, pos)));
        n = editor.state.doc.nodeAt(pos);
      } else if (!(editor.state.selection instanceof NodeSelection && editor.state.selection.from === pos)) {
        v.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)));
      }
      return { ...n.attrs };
    },
    vaiA(testa, ancora = testa) {
      const { doc, tr } = editor.state;
      const punto = pos => doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));
      const selezione = testa === ancora ? TextSelection.near(punto(testa)) : TextSelection.between(punto(ancora), punto(testa));
      editor.view.dispatch(tr.setSelection(selezione).scrollIntoView());
    },
    seleziona(range) {
      const v = editor.view;
      const da = v.posAtDOM(range.startContainer, range.startOffset);
      const a = v.posAtDOM(range.endContainer, range.endOffset);
      if (da < 0 || a <= da) return false;
      const d = v.state.doc;
      v.dispatch(v.state.tr.setSelection(TextSelection.between(d.resolve(da), d.resolve(a))).scrollIntoView());
      v.focus();
      return true;
    },
    documentoSelezionato() {
      const { doc, selection } = editor.state;
      if (selection.empty || selection instanceof NodeSelection) return null;
      const { $from, $to, from, to } = selection;
      const inLinea = $from.sameParent($to) && $from.parent.isTextblock;
      const content = doc.slice(from, to, !inLinea).content.toJSON();
      return { type: 'doc', content: inLinea ? [{ type: 'paragraph', content }] : content };
    },
    preparaLink() {
      const { doc, schema, selection } = editor.state;
      const { $from, $to, from, to } = selection, tipo = schema.marks.zainoLink;
      if (!(selection instanceof TextSelection) || !$from.sameParent($to) || !$from.parent.type.allowsMarkType(tipo)) return null;
      const tratto = getMarkRange($from, tipo);
      const esistente = tratto && tratto.to >= to ? tipo.isInSet(doc.resolve(tratto.from).nodeAfter.marks) : null;
      if (esistente && esistente.attrs.tipo !== 'esterno') return null;
      const protette = [tipo, schema.marks.zainoEvidenza, schema.marks.code];
      let compatibile = !selection.empty || !protette.some(m => m.isInSet($from.marks()));
      doc.nodesBetween(from, to, nodo => {
        if (nodo.isInline && (!nodo.isText || protette.some(m => m.isInSet(nodo.marks)))) compatibile = false;
      });
      if (!esistente && !compatibile) return null;
      const indirizzo = esistente?.attrs.href || '';
      return { indirizzo, applica(nuovo) {
        const v = editor.view, stato = v.state;
        if (stato.doc !== doc) return false;
        if (nuovo === indirizzo) return true;
        const tr = closeHistory(stato.tr).setSelection(selection);
        if (esistente) tr.removeMark(tratto.from, tratto.to, tipo);
        if (nuovo) {
          const link = tipo.create({ href: nuovo, tipo: 'esterno' });
          if (esistente) tr.addMark(tratto.from, tratto.to, link);
          else if (selection.empty) tr.replaceSelectionWith(schema.text(nuovo, link.addToSet($from.marks())), false);
          else tr.addMark(from, to, link);
        }
        v.dispatch(tr.scrollIntoView());
        v.dispatch(closeHistory(v.state.tr));
        return true;
      } };
    },
    inserisci(nodi, punto, inLinea) {
      const v = editor.view, s = v.state.selection;
      const hit = punto && v.posAtCoords({ left: punto.x, top: punto.y });
      if (punto && !hit) return false;
      // Una figura scelta per i suoi comandi non è una selezione di testo da sostituire.
      const da = hit ? hit.pos : s instanceof NodeSelection ? s.to : s.from;
      const a = hit ? hit.pos : s.to;
      if (inLinea && v.state.doc.resolve(da).parent.type.spec.code && nodi.some(n => n.type !== 'text' || n.marks?.length)) return false;
      const riuscito = editor.chain()
        .command(({ tr }) => { closeHistory(tr); return true; })
        .insertContentAt({ from: da, to: a }, nodi)
        .run();
      if (riuscito) {
        v.dispatch(closeHistory(v.state.tr));
        v.focus();
      }
      return riuscito;
    },
    focus: () => editor.view.focus(),
    haFuoco: () => editor.isFocused,
    solaLettura(b) { editor.setEditable(!b, false); },
    distruggi: () => editor.destroy(),
  };
}

/* Il pacchetto è un IIFE con `globalName: 'ZainoVisuale'`: nel browser diventa la variabile
   globale, in Node la riga in coda del build lo esporta (come Pretext). */
export { VERSIONE as versione, crea, schema, normalizza, indirizzoLink };
