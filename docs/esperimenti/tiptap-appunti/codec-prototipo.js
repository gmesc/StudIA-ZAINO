/* ============================================================================
   codec-prototipo.js — un codec ZAINO a segmenti, in forma di PROTOTIPO
   ============================================================================
   Serve al laboratorio `editor-zaino.html` per mostrare come lavorerebbe
   l'editor integrato: legge il corpo di un appunto, lo divide in segmenti con
   le regole di `renderNoteMd` (callout che finisce dove ne comincia un altro,
   figura + commento `zaino-figura`, tabelle, corse di righe vuote contate,
   elenchi), costruisce il documento nello schema dei nodi di Tiptap e lo
   riscrive.

   ⚠️ La promessa che regge tutto: un blocco che l'utente NON ha toccato si
   riscrive con il suo sorgente originale, byte per byte. Solo i blocchi
   modificati passano dal serializer. Così, a zero modifiche, il file esce
   identico; e una virgola cambiata cambia una riga, non dieci.

   ⚠️ È un prototipo, non il codec del Ticket 1: niente mappa riga ↔ posizione,
   regole inline semplificate, nessuna garanzia oltre al corpus di
   `test/fixtures/appunti-parita/` (lo verifica `verifica-codec.cjs`). La forma —
   funzione pura, dipendenze passate da chi chiama — è quella che il codec vero
   dovrà avere (CLAUDE.md: il modulo si fa passare quello che non può leggere).

   Dipendenze passate in `dip`:
     leggiRimando(url)       → RimandiSintassi.leggi
     leggiFigura(righe, i)   → AppuntiFigure.leggi
     scriviFigura(v)         → AppuntiFigure.scrivi
     leggiTabella(righe, i)  → AppuntiTabelle.leggi
     scriviTabella(t)        → AppuntiTabelle.scrivi
   ============================================================================ */
'use strict';

const CALLOUT = /^>\s*\[!([A-Za-zàèéìòù-]+)\]\s*(.*)$/;
const RECINTO = /^(\s*)(`{3,}|~{3,})\s*(.*)$/;
const VOCE = /^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/;
const LINEA = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const OPACO_RIGA = /^(%%.*%%|<!--.*-->|\[\^[^\]\s]+\]:.*)\s*$/;

function vuota(l) { return !String(l).replace(/[ \t\r]+/g, '').length; }

/* ---------------------------------------------------------------------------
   1. I SEGMENTI: righe del sorgente, con il bianco esatto che li separa
   --------------------------------------------------------------------------- */
function iniziaBlocco(righe, i, dip) {
  const r = righe[i];
  return RECINTO.test(r) || r.trim() === '$$' || /^>/.test(r) || /^#{1,6}\s/.test(r) || LINEA.test(r) ||
    VOCE.test(r) || OPACO_RIGA.test(r) || /^:::/.test(r) || !!figura(righe, i, dip) || !!tabellaGfm(righe, i, dip);
}
function figura(righe, i, dip) { try { return dip.leggiFigura ? dip.leggiFigura(righe, i) : null; } catch (e) { return null; } }
function tabellaGfm(righe, i, dip) {
  if (righe[i] === '```zaino-tabella') return null;
  try { return dip.leggiTabella ? dip.leggiTabella(righe, i) : null; } catch (e) { return null; }
}

/** I blocchi di un testo: `{tipo, da, a}` sulle righe, nell'ordine. */
function blocchi(righe, dip) {
  const out = [];
  let i = 0;
  while (i < righe.length) {
    const r = righe[i];
    if (vuota(r)) { i++; continue; }
    let tipo, a = i;
    const rec = RECINTO.exec(r);
    if (rec) {
      const chiude = new RegExp('^\\s*' + rec[2][0] + '{' + rec[2].length + ',}\\s*$');
      a = i + 1; while (a < righe.length && !chiude.test(righe[a])) a++;
      if (a >= righe.length) a = righe.length - 1;
      tipo = rec[3].trim() === 'zaino-tabella' ? 'zainoTabella' : 'codice';
    } else if (r.trim() === '$$') {
      a = i + 1; while (a < righe.length && righe[a].trim() !== '$$') a++;
      if (a >= righe.length) a = righe.length - 1;
      tipo = 'formula';
    } else if (CALLOUT.test(r)) {
      // Il corpo finisce anche dove comincia un ALTRO callout: due riquadri attaccati restano due.
      while (a + 1 < righe.length && /^>/.test(righe[a + 1]) && !CALLOUT.test(righe[a + 1])) a++;
      tipo = 'callout';
    } else if (/^>/.test(r)) {
      while (a + 1 < righe.length && /^>/.test(righe[a + 1]) && !CALLOUT.test(righe[a + 1])) a++;
      tipo = 'citazione';
    } else if (figura(righe, i, dip)) {
      a = figura(righe, i, dip).fine; tipo = 'figura';
    } else if (tabellaGfm(righe, i, dip)) {
      a = tabellaGfm(righe, i, dip).fine; tipo = 'tabellaGfm';
    } else if (/^#{1,6}\s/.test(r)) {
      tipo = 'titolo';
    } else if (LINEA.test(r)) {
      tipo = 'linea';
    } else if (VOCE.test(r)) {
      while (a + 1 < righe.length && !vuota(righe[a + 1]) && (VOCE.test(righe[a + 1]) || /^\s+\S/.test(righe[a + 1]))) a++;
      tipo = 'elenco';
    } else if (/^:::/.test(r)) {
      a = i + 1; while (a < righe.length && !/^:::\s*$/.test(righe[a])) a++;
      if (a >= righe.length) a = righe.length - 1;
      tipo = 'opaco';
    } else if (OPACO_RIGA.test(r)) {
      tipo = 'opaco';
    } else {
      while (a + 1 < righe.length && !vuota(righe[a + 1]) && !iniziaBlocco(righe, a + 1, dip)) a++;
      tipo = 'paragrafo';
    }
    out.push({ tipo, da: i, a });
    i = a + 1;
  }
  return out;
}

/* ---------------------------------------------------------------------------
   2. IL CONTENUTO IN LINEA: enfasi, rimandi, evidenze, wikilink, formule
   --------------------------------------------------------------------------- */
function testo(t, marks) { return t ? [{ type: 'text', text: t, ...(marks.length ? { marks: marks.map(m => ({ ...m })) } : {}) }] : []; }
function chiusura(s, i, segno) {
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '`') { const k = s.indexOf('`', j + 1); if (k > 0) { j = k; continue; } }
    if (s.startsWith(segno, j) && (segno.length > 1 || s[j + 1] !== segno) && (segno.length > 1 || s[j - 1] !== segno)) return j;
  }
  return -1;
}
function parentesi(s, i) {   // s[i]==='[' → indice della ']' che la chiude, con le annidate
  let d = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (s[j] === '[') d++;
    else if (s[j] === ']') { d--; if (!d) return j; }
  }
  return -1;
}

function inline(s, dip, marks = []) {
  const out = [];
  let buf = '';
  const svuota = () => { out.push(...testo(buf, marks)); buf = ''; };
  for (let i = 0; i < s.length;) {
    const c = s[i], resto = s.slice(i);
    let m;
    if (c === '\\' && i + 1 < s.length && /[\\`*_[\]#!|>~$<-]/.test(s[i + 1])) { buf += s[i + 1]; i += 2; continue; }
    if (c === '`') {
      const n = /^`+/.exec(resto)[0].length, k = s.indexOf('`'.repeat(n), i + n);
      if (k > 0) { svuota(); out.push(...testo(s.slice(i + n, k), [...marks, { type: 'code' }])); i = k + n; continue; }
    }
    if ((m = /^<!--[\s\S]*?-->/.exec(resto)) || (m = /^<https?:[^>\s]+>/.exec(resto)) || (m = /^\[\^[^\]\s]+\]/.exec(resto))) {
      svuota(); out.push({ type: 'zainoOpacoInline', attrs: { sorgente: m[0] }, ...(marks.length ? { marks } : {}) }); i += m[0].length; continue;
    }
    if ((m = /^\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/.exec(resto))) {
      svuota(); out.push({ type: 'zainoWiki', attrs: { destinazione: m[1], etichetta: m[2] || null } }); i += m[0].length; continue;
    }
    if (c === '[') {
      const k = parentesi(s, i), url = k > 0 ? /^\(([^)\s]+)\)/.exec(s.slice(k + 1)) : null;
      if (url) {
        const dentro = s.slice(i + 1, k), ref = dip.leggiRimando ? dip.leggiRimando(url[1]) : null;
        svuota();
        const ev = ref && ref.tipo === 'ev' && /^==([\s\S]*)==$/.exec(dentro);
        if (ev) out.push(...inline(ev[1], dip, [...marks, { type: 'zainoEvidenza', attrs: { id: ref.id || url[1].slice(3) } }]));
        else out.push(...inline(dentro, dip, [...marks, { type: 'zainoLink', attrs: { href: url[1], tipo: ref ? ref.tipo : 'altro' } }]));
        i = k + 1 + url[0].length; continue;
      }
    }
    if (c === '$' && s[i + 1] !== '$' && (m = /^\$([^$\n]*[^$\s\\])\$(?!\$)/.exec(resto))) {
      svuota(); out.push({ type: 'inlineMath', attrs: { latex: m[1] } }); i += m[0].length; continue;
    }
    const doppio = resto.startsWith('**') ? '**' : resto.startsWith('~~') ? '~~' : resto.startsWith('__') ? '__' : null;
    if (doppio) {
      const k = chiusura(s, i + 2, doppio);
      if (k > i + 2) { svuota(); out.push(...inline(s.slice(i + 2, k), dip, [...marks, { type: doppio === '~~' ? 'strike' : 'bold' }])); i = k + 2; continue; }
    }
    if ((c === '*' || (c === '_' && !/\w/.test(s[i - 1] || ''))) && s[i + 1] && !/\s/.test(s[i + 1])) {
      const k = chiusura(s, i + 1, c);
      if (k > i + 1) { svuota(); out.push(...inline(s.slice(i + 1, k), dip, [...marks, { type: 'italic' }])); i = k + 1; continue; }
    }
    buf += c; i++;
  }
  svuota();
  return out;
}

/** Righe piene di seguito → contenuto in linea, con l'a capo nella sua forma esatta. */
function righeInline(righe, dip) {
  const out = [];
  righe.forEach((r, n) => {
    let corpo = r, forma = null;
    if (n < righe.length - 1) {
      const m = /( {2,}|\\)$/.exec(r);
      forma = m ? m[1] : '';
      if (m) corpo = r.slice(0, -m[1].length);
    }
    out.push(...inline(corpo, dip));
    if (forma !== null) out.push({ type: 'hardBreak', attrs: { forma } });
  });
  return out;
}

/* ---------------------------------------------------------------------------
   3. DAL TESTO AL DOCUMENTO
   --------------------------------------------------------------------------- */
function elenco(righe, dip) {
  const voci = righe.map(r => { const m = VOCE.exec(r); return m ? { rientro: m[1].length, segno: m[2], spunta: m[3], testo: m[4], riga: r } : { cont: r }; });
  function livello(da, a) {
    const base = voci[da].rientro, ordinato = /\d/.test(voci[da].segno), compiti = voci.slice(da, a).filter(v => v.rientro === base).every(v => v.spunta !== undefined);
    const items = [];
    for (let i = da; i < a;) {
      const v = voci[i];
      let j = i + 1;
      while (j < a && (voci[j].cont !== undefined || voci[j].rientro > base)) j++;
      const cont = [], figli = [];
      let k = i + 1;
      while (k < j && voci[k].cont !== undefined) { cont.push(voci[k].cont.trim()); k++; }
      if (k < j) figli.push(livello(k, j));
      const para = { type: 'paragraph', content: righeInline([v.testo, ...cont], dip) };
      items.push(compiti ? { type: 'taskItem', attrs: { checked: /x/i.test(v.spunta || '') }, content: [para, ...figli] }
        : { type: 'listItem', content: [para, ...figli] });
      i = j;
    }
    if (compiti) return { type: 'taskList', attrs: { segno: voci[da].segno }, content: items };
    if (ordinato) return { type: 'orderedList', attrs: { start: parseInt(voci[da].segno, 10), segno: voci[da].segno.slice(-1) }, content: items };
    return { type: 'bulletList', attrs: { segno: voci[da].segno }, content: items };
  }
  return livello(0, voci.length);
}

/* Una tabella diventa un nodo vero, con le celle scrivibili. Il testo di ogni cella
   è Markdown in linea (è il formato di oggi), quindi passa dallo stesso lettore dei
   paragrafi; un a capo dentro una cella è un hardBreak. Una tabella che
   AppuntiTabelle non sa leggere NON si inventa: resta un blocco conservato. */
function tabella(tipo, pezzo, dip) {
  let t;
  try { t = dip.leggiTabella(pezzo, 0); } catch (e) { return null; }
  if (!t) return null;
  const tab = t.tabella, gfm = tipo === 'tabellaGfm';
  // Versione 2: i colori stanno sulle celle (fondo, colore), le larghezze sulla tabella.
  const cella = (testo, testa, x) => ({ type: testa ? 'tableHeader' : 'tableCell', ...(x ? { attrs: { fondo: x.background || null, colore: x.color || null, allinea: x.align || null, allineaV: x.verticalAlign || null } } : {}), content: [{ type: 'paragraph', content: righeInline(String(testo).split('\n'), dip) }] });
  return {
    type: 'table',
    attrs: { formato: gfm ? 'gfm' : 'zaino', stile: tab.style || {}, allineamenti: gfm ? pezzo[1] : null, larghezze: tab.widths || null, aligns: tab.aligns || null },
    content: tab.rows.map((r, i) => ({ type: 'tableRow', content: r.map((c, j) => cella(c, tab.header && i === 0, tab.cells && tab.cells[i][j])) })),
  };
}
function scriviTabella(n, ctx) {
  const righe = (n.content || []).map(r => (r.content || []).map(c => {
    const p = (c.content || [])[0];
    // In una cella l'a capo è solo «\n»: le sue forme (due spazi, barra) non hanno senso lì.
    return scriviInline((p && p.content || []).map(x => x.type === 'hardBreak' ? { ...x, attrs: { forma: '' } } : x));
  }));
  const intestazione = !!(n.content && n.content[0] && (n.content[0].content || []).every(c => c.type === 'tableHeader'));
  const a = n.attrs || {}, stile = a.stile || {};
  const celle = (n.content || []).map(r => (r.content || []).map(c => {
    const x = c.attrs || {}, y = {};
    if (x.fondo) y.background = x.fondo; if (x.colore) y.color = x.colore; if (x.allinea) y.align = x.allinea; if (x.allineaV) y.verticalAlign = x.allineaV;
    return Object.keys(y).length ? y : null;
  }));
  const colorate = celle.some(r => r.some(Boolean)), larghe = Array.isArray(a.larghezze) && a.larghezze.length ? a.larghezze : null;
  const allineate = Array.isArray(a.aligns) && a.aligns.some(Boolean) ? a.aligns : null;
  /* Resta Markdown a barre solo se lo era, se non ha stile e se ogni cella sta su una riga:
     altrimenti diventa zaino-tabella, che sa dirlo. */
  if (a.formato === 'gfm' && !Object.keys(stile).length && !colorate && !larghe && intestazione && righe.every(r => r.every(c => !c.includes('\n')))) {
    const riga = r => '| ' + r.map(c => c.replace(/\|/g, '\\|')).join(' | ') + ' |';
    // La riga di separazione dice gli allineamenti: si riusa com'era se dice ancora gli stessi.
    const segno = x => (x === 'center' ? ':---:' : x === 'right' ? '---:' : x === 'left' ? ':---' : '---');
    const dice = t => (t || '').trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim()).map(x => /^:-+:$/.test(x) ? 'center' : /^-+:$/.test(x) ? 'right' : /^:-+$/.test(x) ? 'left' : null);
    const voluti = righe[0].map((_, j) => (allineate && allineate[j]) || null);
    const sep = a.allineamenti && JSON.stringify(dice(a.allineamenti)) === JSON.stringify(voluti) ? a.allineamenti : '| ' + voluti.map(segno).join(' | ') + ' |';
    return [riga(righe[0]), sep, ...righe.slice(1).map(riga)].join('\n');
  }
  // L'allineamento per colonna di una tabella a barre passa in `aligns`: dal 16 novembre non si perde più.
  // Versione 2 solo se servono colori o larghezze: lo decide (e lo controlla) AppuntiTabelle.
  return ctx.dip.scriviTabella({ version: colorate || larghe || allineate ? 2 : 1, rows: righe, header: intestazione, style: stile, ...(larghe ? { widths: larghe } : {}), ...(allineate ? { aligns: allineate } : {}), ...(colorate ? { cells: celle } : {}) });
}

function nodo(b, righe, dip, figliDi) {
  const pezzo = righe.slice(b.da, b.a + 1), src = pezzo.join('\n');
  switch (b.tipo) {
    case 'titolo': { const m = /^(#{1,6})\s+(.*)$/.exec(pezzo[0]); return { type: 'heading', attrs: { level: m[1].length }, content: inline(m[2], dip) }; }
    case 'paragrafo': return { type: 'paragraph', content: righeInline(pezzo, dip) };
    case 'callout': {
      const m = CALLOUT.exec(pezzo[0]);
      const corpo = pezzo.slice(1).map(r => r.replace(/^>\s?/, ''));
      const figli = figliDi(corpo.join('\n'));
      return { type: 'zainoCallout', attrs: { tipo: m[1], titolo: (m[2] || '').trim() }, content: figli.length ? figli : [{ type: 'paragraph' }] };
    }
    case 'citazione': {
      const figli = figliDi(pezzo.map(r => r.replace(/^>\s?/, '')).join('\n'));
      return { type: 'blockquote', content: figli.length ? figli : [{ type: 'paragraph' }] };
    }
    case 'codice': {
      const rec = RECINTO.exec(pezzo[0]), corpo = pezzo.slice(1, -1).join('\n');
      return { type: 'codeBlock', attrs: { language: rec[3].trim() || null, recinto: rec[2] }, content: corpo ? [{ type: 'text', text: corpo }] : undefined };
    }
    case 'formula': return { type: 'blockMath', attrs: { latex: pezzo.slice(1, -1).join('\n') } };
    case 'zainoTabella': case 'tabellaGfm': return tabella(b.tipo, pezzo, dip) || { type: 'zainoOpaco', attrs: { sorgente: src } };
    case 'figura': {
      const v = figura(righe, b.da, dip);
      return { type: 'zainoFigura', attrs: { src: v.src, didascalia: v.caption, percento: v.percento || 0, stile: v.style, commento: v.fine > v.da, alt: /^!\[((?:[^\]]|\\\])*)\]/.exec(pezzo[0])[1] } };
    }
    case 'linea': return { type: 'horizontalRule' };
    case 'elenco': return elenco(pezzo, dip);
    default: return { type: 'zainoOpaco', attrs: { sorgente: src } };
  }
}

/**
 * Dal corpo di un appunto al documento Tiptap, più ciò che serve per
 * riscriverlo identico: per ogni blocco il sorgente e la forma di quando è
 * stato letto (`originali`), il bianco esatto che lo precede (attributo `sep`)
 * e ciò che resta in fondo al testo (`coda`).
 */
function leggi(md, dip = {}) {
  md = String(md == null ? '' : md);
  const originali = new Map();
  let n = 0;
  function figliDi(testo) {
    const righe = testo.split('\n'), inizio = [], out = [];
    let pos = 0;
    righe.forEach((r, i) => { inizio[i] = pos; pos += r.length + 1; });
    let fine = 0;
    for (const b of blocchi(righe, dip)) {
      const da = inizio[b.da], a = inizio[b.a] + righe[b.a].length;
      const json = nodo(b, righe, dip, figliDi), sid = 's' + (++n);
      json.attrs = { ...(json.attrs || {}), sid, sep: testo.slice(fine, da) };
      originali.set(sid, { sorgente: testo.slice(da, a), forma: firma(json) });
      out.push(json);
      fine = a;
    }
    figliDi.coda = testo.slice(fine);
    return out;
  }
  const content = figliDi(md);
  return { doc: { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] }, originali, coda: figliDi.coda };
}

/* ---------------------------------------------------------------------------
   4. DAL DOCUMENTO AL TESTO
   --------------------------------------------------------------------------- */
/** La forma di un blocco senza gli attributi di servizio: è ciò che dice «toccato o no». */
function firma(json) {
  return JSON.stringify(json, (k, v) => (k === 'sid' || k === 'sep') ? undefined : (v === null ? undefined : v));
}
function escape(t, inizioRiga) {
  let s = String(t).replace(/[\\`*_[\]]/g, '\\$&');
  if (inizioRiga) s = s.replace(/^(#{1,6}\s|>|[-+*]\s|\d+[.)]\s)/, '\\$1');
  return s;
}
function apri(m) {
  switch (m.type) {
    case 'bold': return '**'; case 'italic': return '*'; case 'strike': return '~~';
    case 'zainoLink': return '['; case 'zainoEvidenza': return '[==';
    default: return '';
  }
}
function chiudi(m) {
  switch (m.type) {
    case 'bold': return '**'; case 'italic': return '*'; case 'strike': return '~~';
    case 'zainoLink': return '](' + m.attrs.href + ')'; case 'zainoEvidenza': return '==](ev:' + m.attrs.id + ')';
    default: return '';
  }
}
const ORDINE = ['zainoLink', 'zainoEvidenza', 'bold', 'italic', 'strike'];
function scriviInline(content) {
  let out = '', attivi = [];
  const chiave = m => m.type + JSON.stringify(m.attrs || {});
  const chiudiDa = k => { while (attivi.length > k) out += chiudi(attivi.pop()); };
  for (const n of content || []) {
    const marks = (n.marks || []).filter(m => m.type !== 'code').sort((a, b) => ORDINE.indexOf(a.type) - ORDINE.indexOf(b.type));
    let k = 0;
    while (k < attivi.length && k < marks.length && chiave(attivi[k]) === chiave(marks[k])) k++;
    chiudiDa(k);
    for (const m of marks.slice(k)) { out += apri(m); attivi.push(m); }
    if (n.type === 'text') {
      const codice = (n.marks || []).some(m => m.type === 'code');
      out += codice ? '`' + n.text + '`' : escape(n.text, /(^|\n)$/.test(out));
    } else if (n.type === 'hardBreak') out += (n.attrs && n.attrs.forma != null ? n.attrs.forma : '') + '\n';
    else if (n.type === 'zainoWiki') out += '[[' + n.attrs.destinazione + (n.attrs.etichetta ? '|' + n.attrs.etichetta : '') + ']]';
    else if (n.type === 'inlineMath') out += '$' + n.attrs.latex + '$';
    else if (n.type === 'zainoOpacoInline') out += n.attrs.sorgente;
  }
  chiudiDa(0);
  return out;
}
function prefissa(testo, prefisso, seguito) {
  return testo.split('\n').map((r, i) => (i ? seguito : prefisso) + r).join('\n');
}
function scriviElenco(n, ctx) {
  return (n.content || []).map((item, i) => {
    let segno;
    if (n.type === 'orderedList') segno = ((n.attrs && n.attrs.start) || 1) + i + ((n.attrs && n.attrs.segno) || '.');
    else segno = (n.attrs && n.attrs.segno) || '-';
    const spunta = n.type === 'taskList' ? (item.attrs && item.attrs.checked ? '[x] ' : '[ ] ') : '';
    const rientro = ' '.repeat(segno.length + 1);
    const [primo, ...altri] = item.content || [];
    let s = segno + ' ' + spunta + prefissa(primo ? scriviInline(primo.content) : '', '', rientro);
    for (const f of altri) s += '\n' + prefissa(scriviBlocco(f, ctx), rientro, rientro);
    return s;
  }).join('\n');
}
function scriviBlocco(n, ctx) {
  switch (n.type) {
    case 'paragraph': return scriviInline(n.content);
    case 'heading': return '#'.repeat(n.attrs.level) + ' ' + scriviInline(n.content);
    case 'zainoCallout': {
      const testa = '> [!' + n.attrs.tipo + ']' + (n.attrs.titolo ? ' ' + n.attrs.titolo : '');
      const corpo = scriviFigli(n.content, ctx);
      return testa + (corpo ? '\n' + corpo.split('\n').map(r => r ? '> ' + r : '>').join('\n') : '');
    }
    case 'blockquote': return scriviFigli(n.content, ctx).split('\n').map(r => r ? '> ' + r : '>').join('\n');
    case 'codeBlock': {
      const f = (n.attrs && n.attrs.recinto) || '```';
      return f + (n.attrs && n.attrs.language || '') + '\n' + (n.content || []).map(t => t.text).join('') + '\n' + f;
    }
    case 'blockMath': return '$$\n' + n.attrs.latex + '\n$$';
    case 'table': return scriviTabella(n, ctx);
    case 'zainoTabella': case 'zainoOpaco': return n.attrs.sorgente;
    case 'zainoFigura': {
      const a = n.attrs;
      if (!a.commento) return '![' + a.alt + '](' + a.src + ')';
      return ctx.dip.scriviFigura({ src: a.src, caption: a.didascalia, percento: a.percento, style: a.stile });
    }
    case 'horizontalRule': return '---';
    case 'bulletList': case 'orderedList': case 'taskList': return scriviElenco(n, ctx);
    default: return '';
  }
}
/** I figli di un contenitore: chi non è stato toccato torna col SUO sorgente e il SUO bianco. */
function scriviFigli(figli, ctx) {
  let out = '';
  (figli || []).forEach((n, i) => {
    const sid = n.attrs && n.attrs.sid, doppione = !!sid && ctx.visti.has(sid);
    const orig = sid && !doppione ? ctx.originali.get(sid) : null;
    if (sid) ctx.visti.add(sid);
    // Il bianco di prima resta quello letto, anche se il blocco è stato riscritto; un blocco
    // nuovo (o un doppione incollato) ne prende uno solo.
    const sep = sid && !doppione && n.attrs.sep != null ? n.attrs.sep : (i ? '\n\n' : '');
    const intatto = !!orig && orig.forma === firma(n);
    if (intatto) ctx.intatti++; else ctx.riscritti++;
    out += sep + (intatto ? orig.sorgente : scriviBlocco(n, ctx));
  });
  return out;
}

/**
 * Dal documento al corpo dell'appunto.
 * @returns {{testo:string, intatti:number, riscritti:number, avvisi:string[]}}
 */
function scrivi(doc, stato, dip = {}) {
  const ctx = { originali: stato.originali, visti: new Set(), dip, intatti: 0, riscritti: 0, avvisi: [] };
  /* ⚠️ Un paragrafo vuoto e senza identità in fondo lo aggiunge l'EDITOR (TrailingNode di
     Tiptap, per poter scrivere dopo un riquadro o una figura): non l'ha scritto
     l'utente, e salvarlo cambierebbe un file solo perché è stato aperto. */
  let figli = doc.content || [];
  const ultimo = figli[figli.length - 1];
  if (figli.length > 1 && ultimo.type === 'paragraph' && !(ultimo.content || []).length && !(ultimo.attrs && ultimo.attrs.sid)) figli = figli.slice(0, -1);
  const testo = scriviFigli(figli, ctx) + (stato.coda || '');
  return { testo, intatti: ctx.intatti, riscritti: ctx.riscritti, avvisi: ctx.avvisi };
}

module.exports = { leggi, scrivi, blocchi, inline, firma };
