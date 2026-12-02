/* ============================================================================
   appunti/codec.js — il codec ZAINO a segmenti (ZainoMarkdownCodec)
   ============================================================================
   Il ponte fra il corpo di un appunto (Markdown del dialetto ZAINO) e il
   documento dell'editor visuale: JSON nello schema dei nodi di Tiptap, senza
   dipendere da Tiptap (Ticket 1 del piano APPUNTI visuale).

   ⚠️ La promessa che regge tutto: un blocco che l'utente NON ha toccato si
   riscrive con il suo sorgente originale, byte per byte. Solo i blocchi
   modificati passano dal serializer. Così a zero modifiche il file esce
   identico, e una virgola cambiata cambia una riga, non dieci.

   Le quattro cose che fa, nell'ordine del file:
     1. divide il corpo in blocchi coi confini di AppuntiSegmenti — gli stessi
        dei `.mdb[data-da][data-a]` di renderNoteMd (invariante 5) — e dentro
        un «blocco» del renderer distingue titoli, elenchi, codice, citazioni;
     2. legge (leggi) e scrive (scrivi) il documento;
     3. tiene la mappa riga del file ↔ posizione nel documento (R11): un clic
        sul foglio A4 o una riga di CodeMirror trovano il blocco dell'editor, e
        viceversa;
     4. controlla un salvataggio (verifica) e lo RIFIUTA se perderebbe ciò che
        il documento contiene o un token ZAINO che nessuna modifica spiega
        (§8.6 del piano). Un blocco che il serializer non saprebbe riscrivere
        senza perdite lo si sa già in lettura: diventa un nodo opaco, che si
        modifica solo in sorgente.

   Funzione pura: ciò che non può leggere glielo passa chi chiama, in `dip`:
     leggiRimando(url)       → RimandiSintassi.leggi
     leggiFigura(righe, i)   → AppuntiFigure.leggi
     inizioFigura(riga)      → AppuntiFigure.inizio
     scriviFigura(v)         → AppuntiFigure.scrivi
     leggiTabella(righe, i)  → AppuntiTabelle.leggi
     scriviTabella(t)        → AppuntiTabelle.scrivi
   La segmentazione e l'oracolo sono moduli fratelli, puri, e li prende da sé.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./segmenti.js'), require('./parita.js'), require('./elenchi.js'), require('./formati-inline.js'), require('../rimandi/sintassi.js'));
  else root.ZainoMarkdownCodec = factory(root.AppuntiSegmenti, root.AppuntiParita, root.AppuntiElenchi, root.AppuntiFormatiInline, root.RimandiSintassi);
}(typeof self !== 'undefined' ? self : this, function (Segmenti, Parita, Elenchi, Formati, Rimandi) {
  'use strict';

  const CALLOUT = /^>\s*\[!([A-Za-zàèéìòù-]+)\]\s*(.*)$/;
  const QUASI_CALLOUT = /^>\s*\[!/;
  const RECINTO = /^(\s*)(`{3,}|~{3,})\s*(.*)$/;
  const SPUNTA = /^\[([ xX])\](?:[ \t]+|$)/;
  const LINEA = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
  const OPACO_RIGA = /^(%%.*%%|<!--.*-->|\[\^[^\]\s]+\]:.*)\s*$/;
  const vuota = Segmenti.vuota;

  /* I nodi che in ProseMirror pesano 1 (foglie): servono a contare le posizioni.
     Il testo pesa la sua lunghezza; ogni altro nodo 2 più il suo contenuto. */
  const FOGLIE = new Set(['hardBreak', 'horizontalRule', 'inlineMath', 'blockMath', 'zainoWiki', 'zainoOpacoInline', 'zainoFigura', 'zainoOpaco']);
  // I blocchi che contengono blocchi: la mappa scende dentro di loro.
  const CONTENITORI = new Set(['zainoCallout', 'blockquote']);
  /* Token dell'oracolo che dicono la FORMA, non il contenuto: una riscrittura li può
     cambiare senza perdere niente (il bianco fra blocchi lo tengono i `sep`). */
  const FORMALI = new Set(['vuote', 'a-capo-semplice', 'spazi', 'nbsp', 'escape']);
  const TOKEN_ELENCO = new Set(['elenco', 'elenco-annidato', 'compito']);

  /* ---------------------------------------------------------------------------
     1. I BLOCCHI: righe del sorgente, con il bianco esatto che li separa
     --------------------------------------------------------------------------- */
  function figura(righe, i, dip) { try { return dip.leggiFigura ? dip.leggiFigura(righe, i) : null; } catch (e) { return null; } }
  function tabellaGfm(righe, i, dip) {
    if (/^\s*(`{3,}|~{3,})/.test(righe[i])) return null;
    try { return dip.leggiTabella ? dip.leggiTabella(righe, i) : null; } catch (e) { return null; }
  }
  function iniziaBlocco(righe, i, dip) {
    const r = righe[i];
    return RECINTO.test(r) || r.trim() === '$$' || /^>/.test(r) || /^#{1,6}\s/.test(r) || LINEA.test(r) ||
      !!Elenchi.leggi(r) || OPACO_RIGA.test(r) || /^:::/.test(r) || !!figura(righe, i, dip) || !!tabellaGfm(righe, i, dip);
  }
  /** Dove si chiude un recinto aperto alla riga i: la riga che lo chiude, o l'ultima del testo. */
  function chiusa(righe, i, chiude) {
    let a = i + 1; while (a < righe.length && !chiude.test(righe[a])) a++;
    return Math.min(a, righe.length - 1);
  }
  function recinto(righe, i) {
    const rec = RECINTO.exec(righe[i]);
    return chiusa(righe, i, new RegExp('^\\s*' + rec[2][0] + '{' + rec[2].length + ',}\\s*$'));
  }

  /**
   * I blocchi di un testo: `{tipo, da, a}` sulle righe, nell'ordine.
   *
   * ⚠️ I confini li dà AppuntiSegmenti, come a renderNoteMd: riquadri, figure, tabelle
   * e corse di righe vuote sono i SUOI segmenti. Dentro un segmento «blocco» (righe
   * piene di seguito) il codec distingue di più — un titolo, un elenco, un paragrafo
   * — ma non oltrepassa mai la fine del segmento. Un'eccezione sola, voluta: un
   * recinto di codice, una formula `$$` o un `:::` vanno fino alla riga che li chiude
   * anche oltre una riga vuota, perché tagliarli a metà li romperebbe nel file.
   */
  function blocchi(righe, dip) {
    dip = dip || {};
    const segmenti = Segmenti.segmenta(righe, { leggiFigura: dip.leggiFigura, inizioFigura: dip.inizioFigura, leggiTabella: dip.leggiTabella });
    const fineDi = [], apre = new Map();
    for (const g of segmenti) { apre.set(g.da, g); for (let k = g.da; k <= g.a; k++) fineDi[k] = g.a; }
    const out = [];
    let i = 0;
    while (i < righe.length) {
      const r = righe[i];
      if (vuota(r)) { i++; continue; }
      const g = apre.get(i), limite = fineDi[i];
      let tipo, a = i;
      if (g && g.tipo === 'callout') { tipo = 'callout'; a = g.a; }
      else if (g && g.tipo === 'figura') { tipo = 'figura'; a = g.a; }
      else if (g && g.tipo === 'tabella') { tipo = RECINTO.test(r) ? 'zainoTabella' : 'tabellaGfm'; a = g.a; }
      // Una tabella o una figura illeggibile resta com'è, intera: opaca, mai indovinata.
      else if (g && g.tipo === 'errore-tabella') { tipo = 'opaco'; a = RECINTO.test(r) ? recinto(righe, i) : g.a; }
      else if (g && g.tipo === 'errore-figura') { tipo = 'opaco'; a = g.a; }
      else if (RECINTO.test(r)) { a = recinto(righe, i); tipo = RECINTO.exec(r)[3].trim() === 'zaino-tabella' ? 'opaco' : 'codice'; }
      else if (r.trim() === '$$') { a = chiusa(righe, i, /^\s*\$\$\s*$/); tipo = 'formula'; }
      else if (/^:::/.test(r)) { a = chiusa(righe, i, /^:::\s*$/); tipo = 'opaco'; }
      else if (/^>/.test(r)) {
        // Una riga «> [!…» che non è un riquadro valido apre una citazione; il riquadro dopo la chiude.
        while (a + 1 <= limite && /^>/.test(righe[a + 1]) && !QUASI_CALLOUT.test(righe[a + 1])) a++;
        tipo = 'citazione';
      }
      else if (/^#{1,6}\s/.test(r)) tipo = 'titolo';
      else if (LINEA.test(r)) tipo = 'linea';
      else if (OPACO_RIGA.test(r)) tipo = 'opaco';
      else if (figura(righe, i, dip) && figura(righe, i, dip).fine <= limite) { a = figura(righe, i, dip).fine; tipo = 'figura'; }
      else if (tabellaGfm(righe, i, dip) && tabellaGfm(righe, i, dip).fine <= limite) { a = tabellaGfm(righe, i, dip).fine; tipo = 'tabellaGfm'; }
      else if (Elenchi.leggi(r)) {
        while (a + 1 <= limite && (Elenchi.leggi(righe[a + 1]) || /^[ \t]+\S/.test(righe[a + 1]))) a++;
        out.push(...blocchiElenco(righe, i, a));
        i = a + 1;
        continue;
      } else {
        while (a + 1 <= limite && !iniziaBlocco(righe, a + 1, dip)) a++;
        tipo = 'paragrafo';
      }
      out.push({ tipo, da: i, a });
      i = a + 1;
    }
    return out;
  }

  /* ---------------------------------------------------------------------------
     2a. IL CONTENUTO IN LINEA: enfasi, rimandi, evidenze, wikilink, formule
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

  function inline(s, dip, marks, traccia, base = 0) {
    dip = dip || {}; marks = marks || [];
    const out = [];
    let buf = '';
    const svuota = () => { out.push(...testo(buf, marks)); buf = ''; };
    const formati = s.includes('<') ? new Map(Formati.intervalli(s).map(r => [r.inizio, r])) : null;
    const misura = (da, a, peso = a - da, testoLibero = false) => traccia(base + da, base + a, peso, testoLibero);
    for (let i = 0; i < s.length;) {
      const c = s[i], resto = s.slice(i);
      let m;
      if (c === '\\' && i + 1 < s.length && /[\\`*_[\]#!|>~$<+.)-]/.test(s[i + 1])) { if (traccia) misura(i + 1, i + 2); buf += s[i + 1]; i += 2; continue; }
      if (c === '`') {
        const n = /^`+/.exec(resto)[0].length, k = s.indexOf('`'.repeat(n), i + n);
        // Come in CommonMark: uno spazio per lato si toglie, se ci sono tutti e due (serve a scrivere `` `a` ``).
        if (k > 0) {
          let da = i + n, a = k;
          if (/^ [\s\S]*\S[\s\S]* $/.test(s.slice(da, a))) { da++; a--; }
          if (traccia) misura(da, a);
          svuota(); out.push(...testo(s.slice(da, a), [...marks, { type: 'code' }])); i = k + n; continue;
        }
      }
      const formato = formati?.get(i);
      if (formato) {
        svuota();
        const { tipo, v, da, a, fine } = formato, mark = v === null ? { type: tipo } : { type: tipo, attrs: { peso: v } };
        out.push(...inline(s.slice(da, a), dip, [...marks.filter(m => m.type !== tipo), mark], traccia, base + da));
        i = fine;
        continue;
      }
      if ((m = /^<!--[\s\S]*?-->/.exec(resto)) || (m = /^<https?:[^>\s]+>/.exec(resto)) || (m = /^\[\^[^\]\s]+\]/.exec(resto))) {
        if (traccia) misura(i, i + m[0].length, 1);
        svuota(); out.push({ type: 'zainoOpacoInline', attrs: { sorgente: m[0] }, ...(marks.length ? { marks } : {}) }); i += m[0].length; continue;
      }
      if ((m = /^\[\[([^\]|\n]+)(?:\|([^\]\n]+))?\]\]/.exec(resto))) {
        if (traccia) misura(i, i + m[0].length, 1);
        svuota(); out.push({ type: 'zainoWiki', attrs: { destinazione: m[1], etichetta: m[2] || null }, ...(marks.length ? { marks } : {}) }); i += m[0].length; continue;
      }
      if (c === '[') {
        const k = parentesi(s, i), fine = k > 0 ? Rimandi.fineDestinazione(s,k+1) : -1;
        const url = fine > k+2 ? s.slice(k+2,fine) : '';
        if (url && !/\s/.test(url)) {
          const dentro = s.slice(i + 1, k), ref = dip.leggiRimando ? dip.leggiRimando(url) : null;
          svuota();
          const ev = ref && ref.tipo === 'ev' && /^==([\s\S]*)==$/.exec(dentro);
          if (ev) out.push(...inline(ev[1], dip, [...marks, { type: 'zainoEvidenza', attrs: { id: ref.id || url.slice(3) } }], traccia, base + i + 3));
          else out.push(...inline(dentro, dip, [...marks, { type: 'zainoLink', attrs: { href: url, tipo: ref ? ref.tipo : /^https?:/i.test(url) ? 'esterno' : 'altro' } }], traccia, base + i + 1));
          i = fine+1; continue;
        }
        /* Un link con un titolo o uno spazio nell'indirizzo (`[x](pdf:03 "titolo")`) la
           resa lo disegna, il codec non sa scriverlo: lo si conserva com'è, o riscritto
           diventerebbe testo con le parentesi. */
        if (fine>=0) { if (traccia) misura(i, fine+1, 1); svuota(); out.push({ type: 'zainoOpacoInline', attrs: { sorgente: s.slice(i,fine+1) }, ...(marks.length ? { marks } : {}) }); i=fine+1; continue; }
      }
      if (c === '$' && s[i + 1] !== '$' && (m = /^\$([^$\n]*[^$\s\\])\$(?!\$)/.exec(resto))) {
        if (traccia) misura(i, i + m[0].length, 1);
        svuota(); out.push({ type: 'inlineMath', attrs: { latex: m[1] }, ...(marks.length ? { marks } : {}) }); i += m[0].length; continue;
      }
      const doppio = resto.startsWith('**') ? '**' : resto.startsWith('~~') ? '~~' : resto.startsWith('__') ? '__' : null;
      if (doppio) {
        const k = chiusura(s, i + 2, doppio);
        if (k > i + 2) { svuota(); out.push(...inline(s.slice(i + 2, k), dip, [...marks, { type: doppio === '~~' ? 'strike' : 'bold' }], traccia, base + i + 2)); i = k + 2; continue; }
      }
      if ((c === '*' || (c === '_' && !/\w/.test(s[i - 1] || ''))) && s[i + 1] && !/\s/.test(s[i + 1])) {
        const k = chiusura(s, i + 1, c);
        if (k > i + 1) { svuota(); out.push(...inline(s.slice(i + 1, k), dip, [...marks, { type: 'italic' }], traccia, base + i + 1)); i = k + 1; continue; }
      }
      if (traccia) misura(i, i + 1, 1, true);
      buf += c; i++;
    }
    svuota();
    return out;
  }

  // La sorgente editabile comprende le etichette dei link. Indirizzi, codice,
  // escape e segni di enfasi non sono testo a cui applicare un peso.
  function modificaFormato(s, da, a, tipo, valore, dip) {
    if (/^\s*\[[^\]]+\]:/.test(s)) return null;
    const testoLibero = [];
    const protetti = [...s.matchAll(/!\[[^\]]*\]\([^)]*\)/g)].map(m=>({da:m.index,a:m.index+m[0].length}));
    for (const m of s.matchAll(/\]\(/g)) {
      const fine=Rimandi.fineDestinazione(s,m.index+1);
      protetti.push({da:m.index,a:fine<0?s.length:fine+1});
    }
    protetti.sort((p,q)=>p.da-q.da);
    let indice = 0;
    const prima = inline(s, dip, [], (x, y, peso, libero) => {
      if (!libero) return;
      while (indice < protetti.length && protetti[indice].a <= x) indice++;
      if (indice < protetti.length && protetti[indice].da < y) return;
      const ultima = testoLibero.at(-1);
      if (ultima && ultima.a === x) ultima.a = y;
      else testoLibero.push({da:x, a:y});
    });
    const parti=[];
    for(const campo of testoLibero){
      let inizio=campo.da;
      for(const url of Rimandi.urlNudi(s.slice(campo.da,campo.a))){
        const x=campo.da+url.index;
        if(inizio<x)parti.push({da:inizio,a:x});
        inizio=x+url[0].length;
      }
      if(inizio<campo.a)parti.push({da:inizio,a:campo.a});
    }
    if (!s.length) parti.push({da:0, a:0});
    const d = Formati.modifica(s, da, a, tipo, valore, parti);
    if (!d || da === a && d.da === d.a) return d;
    // Per segni annidati o ambigui controlla la rilettura prima di sostituire
    // il sorgente: indirizzi, contenuto e gli altri formati devono coincidere.
    function contenuto(nodi) {
      const out = [];
      for (const n of nodi) {
        const marks = (n.marks || []).filter(m => m.type !== tipo);
        const precedente = out.at(-1);
        if (n.type === 'text' && precedente?.type === 'text' && firma(marks) === firma(precedente.marks)) precedente.text += n.text;
        else out.push({...n, marks});
      }
      return firma(out);
    }
    const dopo = inline(s.slice(0,d.inizio)+d.testo+s.slice(d.fine), dip);
    return contenuto(prima) === contenuto(dopo) ? d : null;
  }

  const FINE_RIGA_INLINE = /( {2,}|\\)$/;

  /** Una colonna Markdown, espressa nella misura del contenuto ProseMirror. */
  function posizioneInline(s, indice, dip, continua) {
    let pos = 0;
    inline(continua ? s.replace(FINE_RIGA_INLINE, '') : s, dip, [], (da, a, peso) => {
      if (indice >= a) pos += peso;
      else if (indice > da && peso === a - da) pos += indice - da;
    });
    return pos;
  }

  /** Righe piene di seguito → contenuto in linea, con l'a capo nella sua forma esatta. */
  function righeInline(righe, dip) {
    const out = [];
    righe.forEach((r, n) => {
      let corpo = r, forma = null;
      if (n < righe.length - 1) {
        const m = FINE_RIGA_INLINE.exec(r);
        forma = m ? m[1] : '';
        if (m) corpo = r.slice(0, -m[1].length);
      }
      out.push(...inline(corpo, dip));
      if (forma !== null) out.push({ type: 'hardBreak', attrs: { forma } });
    });
    return out;
  }

  /* ---------------------------------------------------------------------------
     2b. DAL TESTO AL DOCUMENTO
     --------------------------------------------------------------------------- */
  function vociElenco(righe, da, a) {
    const voci = [];
    for (let i = da; i <= a; i++) {
      const v = Elenchi.leggi(righe[i]);
      if (!v) { voci.at(-1).continuazione.push(righe[i].trim()); continue; }
      const spunta = v.tipo === 'ul' && SPUNTA.exec(v.testo);
      voci.push({ ...v, riga: i, continuazione: [], spunta: spunta ? spunta[1] : null,
        testo: spunta ? v.testo.slice(spunta[0].length) : v.testo });
    }
    return voci;
  }

  const famigliaElenco = v => v.tipo === 'ol' ? 'ol' : (v.spunta === null ? 'ul-' : 'check-') + v.tipoSegno;

  function blocchiElenco(righe, da, a) {
    const voci = vociElenco(righe, da, a), livelli = Elenchi.livelli(voci);
    const blocchi = [{ tipo: 'elenco', da, a }];
    let famiglia = famigliaElenco(voci[0]);
    for (const [i, v] of voci.entries()) {
      if (livelli[i] !== 0) continue;
      const nuova = famigliaElenco(v);
      if (nuova === famiglia) continue;
      blocchi.at(-1).a = v.riga - 1;
      blocchi.push({ tipo: 'elenco', da: v.riga, a });
      famiglia = nuova;
    }
    return blocchi;
  }

  function elenco(righe, dip, paragrafi) {
    const voci = vociElenco(righe, 0, righe.length - 1), livelli = Elenchi.livelli(voci);
    let i = 0;
    function liste(profondita) {
      const out = [];
      let lista, famiglia;
      while (livelli[i] === profondita) {
        const v = voci[i++], nuova = famigliaElenco(v), compito = v.spunta !== null;
        if (famiglia !== nuova) {
          lista = v.tipo === 'ol'
            ? { type: 'orderedList', attrs: { start: v.numero, segno: v.segno.slice(-1) }, content: [] }
            : { type: compito ? 'taskList' : 'bulletList', attrs: { segno: v.segno }, content: [] };
          out.push(lista);
          famiglia = nuova;
        }
        const para = { type: 'paragraph', content: righeInline([v.testo, ...v.continuazione], dip) };
        if (paragrafi) paragrafi.push({ voce: v, nodo: para });
        const content = [para, ...(livelli[i] > profondita ? liste(profondita + 1) : [])];
        lista.content.push(compito ? { type: 'taskItem', attrs: { checked: /x/i.test(v.spunta) }, content } : { type: 'listItem', content });
      }
      return out;
    }
    return liste(0)[0];
  }

  /** Posizione nel nodo elenco, anche in una voce figlia o in una sua continuazione. */
  function posizioneElenco(righe, riga, ch, dip) {
    if (!Elenchi.leggi(righe[0])) return null;
    const paragrafi = [], lista = elenco(righe, dip, paragrafi);
    const scelto = paragrafi.find(({ voce }) => voce.riga <= riga && riga <= voce.riga + voce.continuazione.length);
    if (!scelto) return null;
    let pos = 0;
    function cerca(n) {
      if (n === scelto.nodo) return true;
      if (n.type === 'text' || FOGLIE.has(n.type)) { pos += dimensione(n); return false; }
      pos++;
      for (const figlio of n.content || []) if (cerca(figlio)) return true;
      pos++;
      return false;
    }
    if (!cerca(lista)) return null;
    const { voce } = scelto, righeVoce = [voce.testo, ...voce.continuazione];
    const ultima = riga - voce.riga, linea = righe[riga];
    const prefisso = linea.length - (ultima ? linea.trimStart().length : voce.testo.length);
    pos++;
    for (let i = 0; i <= ultima; i++) {
      const corrente = i === ultima, corpo = righeVoce[i];
      pos += posizioneInline(corpo, corrente ? ch - prefisso : corpo.length, dip, i < righeVoce.length - 1) + (corrente ? 0 : 1);
    }
    return pos;
  }

  /* Una tabella diventa un nodo vero, con le celle scrivibili. Il testo di ogni cella
     è Markdown in linea (è il formato di oggi), quindi passa dallo stesso lettore dei
     paragrafi; un a capo dentro una cella è un hardBreak. Versione 2: i colori e gli
     allineamenti per cella stanno sulle celle, larghezze e allineamenti di colonna
     sulla tabella. Una tabella che AppuntiTabelle non sa leggere NON si inventa. */
  function tabella(tipo, pezzo, dip) {
    let t;
    try { t = dip.leggiTabella(pezzo, 0); } catch (e) { return null; }
    if (!t) return null;
    const tab = t.tabella, gfm = tipo === 'tabellaGfm';
    const cella = (testo, testa, x) => ({ type: testa ? 'tableHeader' : 'tableCell', ...(x ? { attrs: { fondo: x.background || null, colore: x.color || null, allinea: x.align || null, allineaV: x.verticalAlign || null } } : {}), content: [{ type: 'paragraph', content: righeInline(String(testo).split('\n'), dip) }] });
    return {
      type: 'table',
      attrs: { formato: gfm ? 'gfm' : 'zaino', stile: tab.style || {}, allineamenti: gfm ? pezzo[1] : null, larghezze: tab.widths || null, altezze: tab.heights || null, aligns: tab.aligns || null },
      content: tab.rows.map((r, i) => ({ type: 'tableRow', content: r.map((c, j) => {
        // Le celle unite (versione 2): la coperta non è una cella dell'editor, l'ancora sì, larga e alta quanto l'unione.
        const m = (tab.merge || []).find(([rr, cc, rs, cs]) => i >= rr && i < rr + rs && j >= cc && j < cc + cs);
        if (m && (m[0] !== i || m[1] !== j)) return null;
        const x = cella(c, tab.header && i === 0, tab.cells && tab.cells[i][j]);
        if (m) x.attrs = { ...(x.attrs || {}), ...(m[3] > 1 ? { colspan: m[3] } : {}), ...(m[2] > 1 ? { rowspan: m[2] } : {}) };
        return x;
      }).filter(Boolean) })),
    };
  }

  function nodo(b, righe, dip, figliDi) {
    const pezzo = righe.slice(b.da, b.a + 1), src = pezzo.join('\n');
    switch (b.tipo) {
      case 'titolo': { const m = /^(#{1,6})\s+(.*)$/.exec(pezzo[0]); return { type: 'heading', attrs: { level: m[1].length }, content: inline(m[2], dip) }; }
      case 'paragrafo': return { type: 'paragraph', content: righeInline(pezzo, dip) };
      case 'callout': {
        const m = CALLOUT.exec(pezzo[0]);
        const figli = figliDi(pezzo.slice(1).map(r => r.replace(/^>\s?/, '')).join('\n'), 1);
        return { type: 'zainoCallout', attrs: { tipo: m[1], titolo: (m[2] || '').trim() }, content: figli.length ? figli : [{ type: 'paragraph' }] };
      }
      case 'citazione': {
        const figli = figliDi(pezzo.map(r => r.replace(/^>\s?/, '')).join('\n'), 0);
        return { type: 'blockquote', content: figli.length ? figli : [{ type: 'paragraph' }] };
      }
      case 'codice': {
        const rec = RECINTO.exec(pezzo[0]), corpo = pezzo.slice(1, -1).join('\n');
        return { type: 'codeBlock', attrs: { language: rec[3].trim() || null, recinto: rec[2] }, ...(corpo ? { content: [{ type: 'text', text: corpo }] } : {}) };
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
   * Dal corpo di un appunto al documento.
   *
   * @param {string} md   il corpo, senza frontmatter
   * @param {object} dip  vedi la testata
   * @param {{fragili?:boolean, prefisso?:string, conservati?:Map<number,string>}} [opt]  fragili:false salta il controllo
   *        dei blocchi che il serializer non saprebbe riscrivere (lo usa la verifica, che
   *        rilegge); prefisso: davanti all'identità di ogni blocco. ⚠️ Chi rilegge lo
   *        stesso appunto più volte nella stessa sessione (l'editor dell'app, dopo un
   *        inserimento fatto da fuori) dà un prefisso diverso a ogni lettura: senza,
   *        due letture darebbero «s3» a due blocchi diversi, e l'annulla che riporta un
   *        blocco della lettura di prima troverebbe il sorgente sbagliato.
   *        conservati associa le righe del nuovo testo al sorgente originale dei blocchi opachi.
   * @returns {{doc, originali:Map, coda:string, sorgente:string, mappa:Array, fragili:Array}}
   *   originali: per ogni `sid` il sorgente del blocco e la sua forma di quando è stato
   *   letto; coda: il bianco in fondo; mappa: vedi la sezione 3; fragili: i blocchi
   *   diventati opachi, con la riga e i token che una riscrittura perderebbe.
   */
  function leggi(md, dip, opt) {
    dip = dip || {}; opt = opt || {};
    md = String(md == null ? '' : md);
    const originali = new Map(), righeDi = {}, fragili = [];
    let n = 0, coda = '';
    function figliDi(testo, base, prefisso) {
      const righe = testo.split('\n'), inizio = [], out = [];
      let pos = 0;
      righe.forEach((r, i) => { inizio[i] = pos; pos += r.length + 1; });
      let fine = 0, prima = null;
      blocchi(righe, dip).forEach((b, k) => {
        const da = inizio[b.da], a = inizio[b.a] + righe[b.a].length, src = testo.slice(da, a), percorso = prefisso.concat(k);
        let json = opt.conservati?.get(base + b.da) === src
          ? { type: 'zainoOpaco', attrs: { sorgente: src } }
          : nodo(b, righe, dip, (t, scarto) => figliDi(t, base + b.da + scarto, percorso));
        /* ⚠️ Un blocco che il serializer, riscrivendolo, impoverirebbe, NON entra
           nell'editor come blocco modificabile: chi lo toccasse perderebbe un token
           senza saperlo. Diventa opaco (si modifica in sorgente) e lo si dice. */
        if (opt.fragili !== false && json.type !== 'zainoOpaco') {
          const persi = perditeRiscrivendo(src, json, dip);
          if (persi.length) { fragili.push({ riga: base + b.da, tipo: json.type, persi }); json = { type: 'zainoOpaco', attrs: { sorgente: src } }; }
        }
        const sid = (opt.prefisso || '') + 's' + (++n);
        json.attrs = { ...(json.attrs || {}), sid, sep: testo.slice(fine, da) };
        originali.set(sid, { sorgente: src, forma: firma(json), primo: k === 0, precedente: prima });
        prima = sid;
        righeDi[percorso.join('.')] = { da: base + b.da, a: base + b.a };
        out.push(json);
        fine = a;
      });
      if (!prefisso.length) coda = testo.slice(fine);
      return out;
    }
    const content = figliDi(md, 0, []);
    const doc = { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
    return { doc, originali, coda, sorgente: md, mappa: mappaDi(doc.content, righeDi), fragili };
  }

  /* ---------------------------------------------------------------------------
     2c. DAL DOCUMENTO AL TESTO
     --------------------------------------------------------------------------- */
  /** La forma di un blocco senza gli attributi di servizio: è ciò che dice «toccato o no». */
  function firma(json) {
    return JSON.stringify(json, (k, v) => (k === 'sid' || k === 'sep') ? undefined : (v === null ? undefined : v));
  }
  function escape(t, inizioRiga) {
    let s = String(t).replace(/[\\`*_[\]]/g, '\\$&');
    s = s.replace(/<(?=\/?u>|\/span>|span data-zaino-peso="[1-9]00">)/g, '\\<');
    if (inizioRiga) {
      s = s.replace(/^(#{1,6}\s|>)/, '\\$1');
      // In «1. » il carattere Markdown da proteggere è il punto, non la cifra.
      s = s.replace(/^([ \t]*)([-+]|\d+[.)])(?=[ \t]|$)/, (_, rientro, segno) =>
        rientro + segno.slice(0,-1) + '\\' + segno.slice(-1));
    }
    return s;
  }
  function apri(m, corsivo) {
    switch (m.type) {
      case 'bold': return '**'; case 'italic': return corsivo; case 'strike': return '~~';
      case 'underline': case 'zainoPeso': return Formati.apri(m.type, m.attrs?.peso);
      case 'zainoLink': return '['; case 'zainoEvidenza': return '[==';
      default: return '';
    }
  }
  function chiudi(m, corsivo) {
    switch (m.type) {
      case 'bold': return '**'; case 'italic': return corsivo; case 'strike': return '~~';
      case 'underline': case 'zainoPeso': return Formati.chiudi(m.type);
      case 'zainoLink': return '](' + m.attrs.href + ')'; case 'zainoEvidenza': return '==](ev:' + m.attrs.id + ')';
      default: return '';
    }
  }
  const ORDINE = ['zainoLink', 'zainoEvidenza', 'bold', 'italic', 'strike', 'underline', 'zainoPeso'];
  const confrontaSegni = (a, b) => ORDINE.indexOf(a.type) - ORDINE.indexOf(b.type);
  const conSegniOrdinati = n => n.marks?.length > 1 ? { ...n, marks: [...n.marks].sort(confrontaSegni) } : { ...n };
  const chiaveSegno = m => m.type + JSON.stringify(m.attrs || {});
  const eRimando = m => m.type === 'zainoLink' || m.type === 'zainoEvidenza';
  const eCorsivo = m => m.type === 'italic';
  const haCorsivo = n => n.marks?.some(eCorsivo);
  // Il Markdown non può contenere un delimitatore nel mezzo di un URL nudo.
  // Se la scrittura visuale ne formatta una parte, rendi esplicita la
  // destinazione e conserva i segni solo sull'etichetta.
  function linkParziali(nodi) {
    const out=[];
    let gruppo=[];
    function emetti(){
      if(gruppo.length===1){out.push(gruppo[0]);gruppo=[];return;}
      const testo=gruppo.map(n=>n.text).join('');
      const limiti=[];
      let pos=0;
      for(const n of gruppo){pos+=n.text.length;limiti.push(pos);}
      const url=[];
      for(const m of Rimandi.urlNudi(testo)){
        const a=m.index+m[0].length;
        if(limiti.some(x=>m.index<x&&x<a))url.push({da:m.index,a,mark:{type:'zainoLink',attrs:{
          href:/^www\./i.test(m[0])?'https://'+m[0]:m[0],tipo:'esterno'}}});
      }
      if(!url.length)out.push(...gruppo);
      else {
        let i=0,da=0;
        for(const n of gruppo){
          const fine=da+n.text.length;
          for(let x=da;x<fine;){
            while(i<url.length&&url[i].a<=x)i++;
            const u=url[i], dentro=u&&x>=u.da;
            const y=Math.min(fine,u?(dentro?u.a:u.da):fine);
            out.push({...n,text:n.text.slice(x-da,y-da),...(dentro?{marks:[u.mark,...(n.marks||[])]}:{})});
            x=y;
          }
          da=fine;
        }
      }
      gruppo=[];
    }
    for(const n of nodi){
      if(n.type==='text'&&!n.marks?.some(m=>['code','zainoLink','zainoEvidenza'].includes(m.type)))gruppo.push(n);
      else {if(gruppo.length)emetti();out.push(n);}
    }
    if(gruppo.length)emetti();
    return out;
  }
  function conDestinazioniEsplicite(n) {
    if (!n.content) return n;
    return {...n, content:linkParziali(n.content).map(conDestinazioniEsplicite)};
  }
  function scriviInline(content, corsivoEsterno = false, corsivo = '*') {
    let out = '';
    const attivi = [];
    const chiudiDa = k => { while (attivi.length > k) out += chiudi(attivi.pop(), corsivo); };
    const nodi = linkParziali(content || []);
    const esterni = corsivoEsterno ? corsiviEsterni(nodi) : null;
    for (const [i, n] of nodi.entries()) {
      if (n.type === 'hardBreak' && attivi.some(m => m.type === 'underline' || m.type === 'zainoPeso')) chiudiDa(0);
      const marks = (n.type === 'hardBreak' ? [] : n.marks || []).filter(m => m.type !== 'code').sort(esterni?.[i] ? corsivoPrima : confrontaSegni);
      let k = 0;
      while (k < attivi.length && k < marks.length && chiaveSegno(attivi[k]) === chiaveSegno(marks[k])) k++;
      chiudiDa(k);
      for (const m of marks.slice(k)) { out += apri(m, corsivo); attivi.push(m); }
      if (n.type === 'text') {
        const codice = (n.marks || []).some(m => m.type === 'code');
        if (codice) {
          // Il recinto è più lungo di ogni fila di apici dentro il codice, o lo chiuderebbe a metà.
          const f = '`'.repeat(Math.max(0, ...(n.text.match(/`+/g) || []).map(x => x.length)) + 1), spazio = /^`|`$/.test(n.text) ? ' ' : '';
          out += f + spazio + n.text + spazio + f;
        } else out += escape(n.text, /(^|\n)$/.test(out));
      } else if (n.type === 'hardBreak') out += (n.attrs && n.attrs.forma != null ? n.attrs.forma : '') + '\n';
      else if (n.type === 'zainoWiki') out += '[[' + n.attrs.destinazione + (n.attrs.etichetta ? '|' + n.attrs.etichetta : '') + ']]';
      else if (n.type === 'inlineMath') out += '$' + n.attrs.latex + '$';
      else if (n.type === 'zainoOpacoInline') out += n.attrs.sorgente;
    }
    chiudiDa(0);
    return out;
  }

  // Metti il corsivo attorno al rimando intero, così una frase può continuare
  // senza aprire un corsivo davanti a uno spazio. Un corsivo parziale resta nell'etichetta.
  const corsivoPrima = (a, b) => Number(eCorsivo(b)) - Number(eCorsivo(a)) || confrontaSegni(a, b);
  function corsiviEsterni(nodi) {
    const esterni = Array(nodi.length).fill(false);
    function chiaveRimando(n) {
      const rimando = n.marks?.find(eRimando);
      return rimando ? chiaveSegno(rimando) : null;
    }
    for (let i = 0; i < nodi.length;) {
      const da = i++, rimando = chiaveRimando(nodi[da]);
      while (rimando && i < nodi.length && chiaveRimando(nodi[i]) === rimando) i++;
      if (!rimando || nodi.slice(da, i).every(haCorsivo)) esterni.fill(true, da, i);
    }
    return esterni;
  }
  const corsivoNeiRimandi = nodi => nodi.some(n => haCorsivo(n) && n.marks.some(eRimando));
  const testaTitolo = n => '#'.repeat(n.attrs.level) + ' ';
  function scriviTesto(n, dip) {
    const nodi = senzaACapiAiBordi(n.content);
    const testa = n.type === 'heading' ? testaTitolo(n) : '';
    if (corsivoNeiRimandi(nodi)) {
      const esterno = scriviInline(nodi, true);
      const forma = xs => firma(contenuto(xs).map(({ type, text, attrs, marks }) => [type, text, attrs, marks]));
      if (forma(inline(esterno, dip)) === forma(nodi)) return testa + esterno;
    }
    return testa + scriviInline(nodi);
  }
  /* ⚠️ Gli a capo in testa e in fondo a un paragrafo (Invio con le maiuscole, o un Invio per
     uscire da un riquadro) il Markdown non li sa scrivere: rileggendo spariscono. Sono bianco, non
     contenuto: si tolgono scrivendo, e la verifica li tratta come forma (`contenuto`). Prima un
     solo a capo in fondo a un riquadro rendeva l'appunto non salvabile. */
  function senzaACapiAiBordi(content) {
    const c = (content || []).slice();
    while (c.length && c[0].type === 'hardBreak') c.shift();
    while (c.length && c[c.length - 1].type === 'hardBreak') c.pop();
    return c;
  }
  /* In una voce d'elenco una riga vuota chiuderebbe l'elenco (il dialetto non ha paragrafi di
     continuazione dopo una riga vuota): due a capo di fila si scrivono come uno. */
  function unACapo(content) {
    return (content || []).filter((x, i, c) => !(x.type === 'hardBreak' && c[i - 1] && c[i - 1].type === 'hardBreak'));
  }
  function prefissa(testo, prefisso, seguito) {
    return testo.split('\n').map((r, i) => (i ? seguito : prefisso) + r).join('\n');
  }
  function scriviElenco(n, ctx) {
    return (n.content || []).map((item, i) => {
      let segno;
      if (n.type === 'orderedList') segno = (n.attrs?.start ?? 1) + i + (n.attrs?.segno || '.');
      else segno = (n.attrs && n.attrs.segno) || '-';
      const spunta = n.type === 'taskList' ? (item.attrs && item.attrs.checked ? '[x] ' : '[ ] ') : '';
      const rientro = ' '.repeat(segno.length + 1);
      const [primo, ...altri] = item.content || [];
      let s = segno + ' ' + spunta + prefissa(primo ? scriviInline(unACapo(senzaACapiAiBordi(primo.content))) : '', '', rientro);
      for (const f of altri) s += '\n' + prefissa(scriviBlocco(f, ctx), rientro, rientro);
      return s;
    }).join('\n');
  }
  /* Le celle dell'editor al loro posto nella griglia: una cella larga o alta (colspan, rowspan)
     copre le posizioni accanto e sotto, che nel file restano celle vuote, e diventa un'unione. */
  function griglia(n) {
    const pos = [], merge = [];
    (n.content || []).forEach((r, i) => {
      let j = 0;
      (r.content || []).forEach(c => {
        while (pos.some(p => p.i === i && p.j === j)) j++;
        const a = c.attrs || {}, cs = a.colspan || 1, rs = a.rowspan || 1;
        for (let di = 0; di < rs; di++) for (let dj = 0; dj < cs; dj++) pos.push({ i: i + di, j: j + dj, c: di || dj ? null : c });
        if (cs > 1 || rs > 1) merge.push([i, j, rs, cs]);
        j += cs;
      });
    });
    const righe = (n.content || []).length, cols = Math.max(0, ...pos.map(p => p.j + 1));
    const celle = Array.from({ length: righe }, (_, i) => Array.from({ length: cols }, (_, j) => (pos.find(p => p.i === i && p.j === j) || {}).c || null));
    return { celle, merge };
  }
  function scriviTabella(n, ctx) {
    const g = griglia(n);
    const righe = g.celle.map(r => r.map(c => {
      const p = c && (c.content || [])[0];
      // In una cella l'a capo è solo «\n»: le sue forme (due spazi, barra) non hanno senso lì.
      return c ? scriviInline((p && p.content || []).map(x => x.type === 'hardBreak' ? { ...x, attrs: { forma: '' } } : x)) : '';
    }));
    const intestazione = !!(n.content && n.content[0] && (n.content[0].content || []).every(c => c.type === 'tableHeader'));
    const a = n.attrs || {}, stile = a.stile || {};
    const celle = g.celle.map(r => r.map(c => {
      const x = (c && c.attrs) || {}, y = {};
      if (x.fondo) y.background = x.fondo;
      if (x.colore) y.color = x.colore;
      if (x.allinea) y.align = x.allinea;
      if (x.allineaV) y.verticalAlign = x.allineaV;
      return Object.keys(y).length ? y : null;
    }));
    const colorate = celle.some(r => r.some(Boolean)), larghe = Array.isArray(a.larghezze) && a.larghezze.length ? a.larghezze : null;
    const allineate = Array.isArray(a.aligns) && a.aligns.some(Boolean) ? a.aligns : null;
    // Le altezze delle righe (versione 2): una tabella toccata le riscrive, non le perde.
    const alte = Array.isArray(a.altezze) && a.altezze.some(x => x != null) ? a.altezze : null;
    const unite = g.merge.length ? g.merge : null;
    /* Resta Markdown a barre solo se lo era, se non ha stile, colori, larghezze e se ogni
       cella sta su una riga: altrimenti diventa zaino-tabella, che sa dirlo. */
    if (a.formato === 'gfm' && !Object.keys(stile).length && !colorate && !larghe && !alte && !unite && intestazione && righe.every(r => r.every(c => !c.includes('\n')))) {
      const riga = r => '| ' + r.map(c => c.replace(/\|/g, '\\|')).join(' | ') + ' |';
      // La riga di separazione dice gli allineamenti: si riusa com'era se dice ancora gli stessi.
      const segno = x => (x === 'center' ? ':---:' : x === 'right' ? '---:' : x === 'left' ? ':---' : '---');
      const dice = t => (t || '').trim().replace(/^\||\|$/g, '').split('|').map(x => x.trim()).map(x => /^:-+:$/.test(x) ? 'center' : /^-+:$/.test(x) ? 'right' : /^:-+$/.test(x) ? 'left' : null);
      const voluti = righe[0].map((_, j) => (allineate && allineate[j]) || null);
      const sep = a.allineamenti && JSON.stringify(dice(a.allineamenti)) === JSON.stringify(voluti) ? a.allineamenti : '| ' + voluti.map(segno).join(' | ') + ' |';
      return [riga(righe[0]), sep, ...righe.slice(1).map(riga)].join('\n');
    }
    // La versione 2 solo se servono colori, larghezze, altezze o allineamenti: lo decide (e lo controlla) AppuntiTabelle.
    return ctx.dip.scriviTabella({ version: colorate || larghe || allineate || alte || unite ? 2 : 1, rows: righe, header: intestazione, style: stile, ...(larghe ? { widths: larghe } : {}), ...(alte ? { heights: alte } : {}), ...(unite ? { merge: unite } : {}), ...(allineate ? { aligns: allineate } : {}), ...(colorate ? { cells: celle } : {}) });
  }
  /* `percorso` e `riga` servono alla mappa: dove finisce il blocco nel testo scritto. */
  function scriviBlocco(n, ctx, percorso, riga) {
    switch (n.type) {
      case 'paragraph':
      case 'heading': return scriviTesto(n, ctx.dip);
      case 'zainoCallout': {
        const testa = '> [!' + n.attrs.tipo + ']' + (n.attrs.titolo ? ' ' + n.attrs.titolo : '');
        const corpo = scriviFigli(n.content, ctx, percorso, (riga || 0) + 1);
        return testa + (corpo ? '\n' + corpo.split('\n').map(r => r ? '> ' + r : '>').join('\n') : '');
      }
      case 'blockquote': return scriviFigli(n.content, ctx, percorso, riga || 0).split('\n').map(r => r ? '> ' + r : '>').join('\n');
      case 'codeBlock': {
        const corpo = (n.content || []).map(t => t.text).join('');
        let f = n.attrs?.recinto || '```';
        for (const riga of corpo.split('\n')) {
          const segni = riga.trim();
          if (segni.length >= f.length && segni === f[0].repeat(segni.length)) f = f[0].repeat(segni.length + 1);
        }
        return f + (n.attrs?.language || '') + '\n' + corpo + '\n' + f;
      }
      case 'blockMath': return '$$\n' + n.attrs.latex + '\n$$';
      case 'table': return scriviTabella(n, ctx);
      case 'zainoOpaco': return n.attrs.sorgente;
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
  const aCapo = s => { let k = 0; for (let i = s.indexOf('\n'); i >= 0; i = s.indexOf('\n', i + 1)) k++; return k; };
  /** I figli di un contenitore: chi non è stato toccato torna col SUO sorgente e il SUO bianco. */
  function scriviFigli(figli, ctx, prefisso, base) {
    let out = '', riga = base || 0, prima = null;
    (figli || []).forEach((n, i) => {
      const sid = n.attrs && n.attrs.sid, doppione = !!sid && ctx.visti.has(sid);
      const orig = sid && !doppione ? ctx.originali.get(sid) : null;
      if (sid) ctx.visti.add(sid);
      /* Il bianco di prima resta quello letto, anche se il blocco è stato riscritto; un blocco
         nuovo (o un doppione incollato) ne prende uno solo. ⚠️ Il bianco letto vale dov'era:
         il primo blocco di un file non ne ha, e se qualcosa gli finisce davanti gliene serve
         uno (o si incollerebbe alla riga di prima); un blocco portato in cima lo lascia. */
      let sep = sid && !doppione && n.attrs.sep != null ? n.attrs.sep : (i ? '\n\n' : '');
      if (i && !sep.includes('\n')) sep = '\n\n';
      const precedente = figli[i - 1];
      // Una figura può lasciare un solo a capo: fra due paragrafi serve una riga vuota.
      if (precedente?.type === 'paragraph' && n.type === 'paragraph' && aCapo(sep) < 2) sep = '\n\n';
      if (/List$/.test(n.type) && precedente?.type === n.type &&
          (precedente.attrs?.segno === '+') === (n.attrs?.segno === '+') && aCapo(sep) < 2) sep = '\n\n';
      if (!i && orig && !orig.primo) sep = '';
      const intatto = !!orig && orig.forma === firma(n);
      out += sep; riga += aCapo(sep);
      const percorso = prefisso ? prefisso.concat(i) : null;
      let testo;
      if (intatto) {
        ctx.intatti++; ctx.intattiSid.add(sid); testo = orig.sorgente;
        // Intatto ma con un vicino diverso da prima (spostato, o gli hanno tolto il blocco davanti).
        if (orig.precedente !== prima) ctx.spostati.add(sid);
        // Il sorgente intatto di un riquadro non dice dove stanno i suoi figli: lo si rifà a vuoto.
        if (percorso && CONTENITORI.has(n.type)) scriviFigli(n.content, { ...ctx, visti: new Set(ctx.visti), intattiSid: new Set(), spostati: new Set(), intatti: 0, riscritti: 0 }, percorso, riga + (n.type === 'zainoCallout' ? 1 : 0));
      } else { ctx.riscritti++; testo = scriviBlocco(n, ctx, percorso, riga); }
      if (percorso) ctx.righe[percorso.join('.')] = { da: riga, a: riga + aCapo(testo) };
      out += testo; riga += aCapo(testo);
      prima = sid || null;
    });
    return out;
  }
  /* ⚠️ Un paragrafo vuoto e senza identità in fondo lo aggiunge l'EDITOR (TrailingNode di
     Tiptap, per poter scrivere dopo un riquadro o una figura): non l'ha scritto l'utente,
     e salvarlo cambierebbe un file solo perché è stato aperto. */
  function figliDaScrivere(doc) {
    const figli = doc.content || [], ultimo = figli[figli.length - 1];
    if (figli.length > 1 && ultimo.type === 'paragraph' && !(ultimo.content || []).length && !(ultimo.attrs && ultimo.attrs.sid)) return figli.slice(0, -1);
    return figli;
  }

  /**
   * Dal documento al corpo dell'appunto.
   * @returns {{testo:string, intatti:number, riscritti:number, intattiSid:Set, spostati:Set, avvisi:string[], mappa:Array}}
   *   spostati: blocchi intatti che non hanno più il vicino di prima (per la verifica).
   *   mappa: righe del testo SCRITTO ↔ posizioni del documento (sezione 3).
   */
  function scrivi(doc, stato, dip) {
    const ctx = { originali: stato.originali, visti: new Set(), dip: dip || {}, intatti: 0, riscritti: 0, intattiSid: new Set(), spostati: new Set(), avvisi: [], righe: {} };
    const figli = figliDaScrivere(doc);
    const testo = scriviFigli(figli, ctx, [], 0) + (stato.coda || '');
    return { testo, intatti: ctx.intatti, riscritti: ctx.riscritti, intattiSid: ctx.intattiSid, spostati: ctx.spostati, avvisi: ctx.avvisi, mappa: mappaDi(figli, ctx.righe) };
  }

  /* ---------------------------------------------------------------------------
     3. LA MAPPA RIGA ↔ POSIZIONE (R11)
     ---------------------------------------------------------------------------
     Una voce per ogni blocco, e per i blocchi dentro i riquadri e le citazioni:
       { percorso:[i, j], sid, tipo, da, a, pos, fine }
     `da`/`a` sono righe del corpo (0 = prima riga dopo il frontmatter, come
     `data-da` di renderNoteMd); `pos`/`fine` sono posizioni di ProseMirror, contate
     sul JSON con le sue regole (il testo pesa la sua lunghezza, una foglia 1, ogni
     altro nodo 2 più il contenuto). Il laboratorio le confronta con quelle che il
     motore vero calcola.
     ⚠️ Limite dichiarato: un elenco è una voce sola. renderNoteMd ne fa un blocco per
     voce (`AppuntiScrivibile.marcaVoci`); la riga di una voce trova l'elenco intero. */
  function dimensione(n) {
    if (n.type === 'text') return (n.text || '').length;
    if (FOGLIE.has(n.type)) return 1;
    return 2 + (n.content || []).reduce((s, f) => s + dimensione(f), 0);
  }
  function mappaDi(figli, righeDi) {
    const out = [];
    (function giro(figli, pos, prefisso) {
      let p = pos;
      figli.forEach((n, i) => {
        const percorso = prefisso.concat(i), r = righeDi[percorso.join('.')], dim = dimensione(n);
        if (r) out.push({ percorso, sid: (n.attrs && n.attrs.sid) || null, tipo: n.type, da: r.da, a: r.a, pos: p, fine: p + dim });
        if (CONTENITORI.has(n.type)) giro(n.content || [], p + 1, percorso);
        p += dim;
      });
    })(figli || [], 0, []);
    return out;
  }
  const piuInterna = (a, b) => (!a || b.percorso.length > a.percorso.length ? b : a);
  /**
   * Il blocco che contiene la riga, il più interno. Una riga vuota fra due blocchi
   * non appartiene a nessuno: si dà il blocco DOPO (è lì che il cursore andrebbe a
   * scrivere), o l'ultimo se la riga è in fondo; `esatto` dice quale dei due casi.
   */
  function bloccoDiRiga(mappa, riga) {
    let trovato = null;
    for (const v of mappa) if (v.da <= riga && riga <= v.a) trovato = piuInterna(trovato, v);
    if (trovato) return { ...trovato, esatto: true };
    const dopo = mappa.filter(v => v.percorso.length === 1 && v.da > riga)[0] || mappa.filter(v => v.percorso.length === 1).slice(-1)[0];
    return dopo ? { ...dopo, esatto: false } : null;
  }
  /** Il blocco che contiene la posizione del documento, il più interno (o null fuori dai blocchi). */
  function bloccoDiPosizione(mappa, pos) {
    let trovato = null;
    for (const v of mappa) if (v.pos <= pos && pos < v.fine) trovato = piuInterna(trovato, v);
    return trovato;
  }

  /* ---------------------------------------------------------------------------
     4. LA VERIFICA PRIMA DI SALVARE (§8.6 del piano)
     --------------------------------------------------------------------------- */
  // Il blocco originale deve coincidere per intero con una delle grafie note.
  // La sola rilettura dei nodi non controlla, per esempio, i confini di due rimandi uguali.
  function grafiaRimandiEquivalente(src, n) {
    if (n.type !== 'heading' && n.type !== 'paragraph') return false;
    const nodi = senzaACapiAiBordi(n.content);
    const testa = n.type === 'heading' ? testaTitolo(n) : '';
    const grafia = testa ? src.replace(/^(#{1,6})[ \t]+/, '$1 ') : src;
    return corsivoNeiRimandi(nodi) && [false, true].some(esterno =>
      ['*', '_'].some(segno => grafia === testa + scriviInline(nodi, esterno, segno)));
  }
  /** Ciò che si perderebbe riscrivendo questo blocco dal serializer, senza modifiche. */
  function perditeRiscrivendo(src, json, dip) {
    let fresco;
    try { fresco = scriviBlocco(json, { originali: new Map(), visti: new Set(), dip, intatti: 0, riscritti: 0, intattiSid: new Set(), spostati: new Set(), avvisi: [], righe: {} }); }
    catch (e) { return [{ tipo: 'errore', testo: e.message }]; }
    // Anche senza token persi: riletto, il blocco riscritto deve essere lo stesso blocco.
    const riletti = leggi(fresco, dip, { fragili: false }).doc.content;
    const riletto = JSON.stringify(blocchiPieni(riletti)), letto = JSON.stringify(blocchiPieni([json]));
    // Un rientro superfluo in un elenco è solo forma se tutte le righe e i livelli coincidono.
    const soloRientri = /List$/.test(json.type) && riletto === letto &&
      src.replace(/^[ \t]+/gm, '') === fresco.replace(/^[ \t]+/gm, '');
    if (riletto === letto && (src === fresco || grafiaRimandiEquivalente(src, json))) return [];
    const persi = Parita.confronta(src, fresco, { leggiRimando: dip.leggiRimando }).persi
      .filter(t => !FORMALI.has(t.tipo) && !(soloRientri && TOKEN_ELENCO.has(t.tipo)))
      .map(t => t.tipo + ': ' + t.testo);
    if (riletto !== letto) persi.push('rilettura: ' + JSON.stringify(fresco).slice(0, 120));
    return persi;
  }
  /* Per confrontare due documenti conta il contenuto: gli attributi di servizio, la
     forma dell'a capo, il formato di una tabella e la sua riga di separazione (una
     tabella a barre che diventa zaino-tabella è la stessa tabella; gli allineamenti
     stanno in `aligns`), i testi vicini con gli stessi segni e i paragrafi vuoti (sono
     bianco) non dicono niente di perso. */
  /* Per la verifica un paragrafo con due a capo di fila è DUE paragrafi: nel file la riga vuota
     li divide, ed è lo stesso stacco a schermo. Gli a capo ai bordi sono forma. */
  function paragrafiVeri(n) {
    if (!n || n.type !== 'paragraph' || !(n.content || []).some(x => x.type === 'hardBreak')) return [n];
    const out = [], c = senzaACapiAiBordi(n.content);
    let cur = [];
    for (let i = 0; i < c.length; i++) {
      if (c[i].type === 'hardBreak' && c[i + 1] && c[i + 1].type === 'hardBreak') {
        while (c[i + 1] && c[i + 1].type === 'hardBreak') i++;
        out.push({ ...n, content: cur }); cur = [];
      } else cur.push(c[i]);
    }
    out.push({ ...n, content: cur });
    return out.map(p => (p.content.length ? p : { ...p, content: undefined }));
  }
  function contenuto(n) {
    if (Array.isArray(n)) {
      const out = [];
      for (const x of linkParziali(n).flatMap(paragrafiVeri).map(contenuto)) {
        if (x.type === 'paragraph' && !(x.content || []).length && out.length) continue;
        const prima = out[out.length - 1];
        if (prima && prima.type === 'text' && x.type === 'text' && JSON.stringify(prima.marks || []) === JSON.stringify(x.marks || [])) prima.text += x.text;
        else out.push(x);
      }
      return out;
    }
    const o = conSegniOrdinati(n);
    if (/^(listItem|taskItem)$/.test(o.type) && o.content && o.content[0] && o.content[0].type === 'paragraph') o.content = [{ ...o.content[0], content: unACapo(o.content[0].content) }, ...o.content.slice(1)];
    if (o.attrs) {
      const a = {};
      // Il recinto è notazione Markdown: Tiptap lo lascia vuoto creando il blocco.
      for (const [k, v] of Object.entries(o.attrs)) {
        if (o.type === 'codeBlock' && k === 'recinto') continue;
        // Il motore lascia il segno predefinito implicito nelle liste nuove,
        // mentre il lettore trova nel file il segno scritto da scriviElenco.
        if (k === 'segno' && ((o.type === 'orderedList' && v === '.') ||
            ((o.type === 'bulletList' || o.type === 'taskList') && v === '-'))) continue;
        if (!['sid', 'sep', 'forma', 'allineamenti', 'formato'].includes(k) && v != null) a[k] = v;
      }
      if (Object.keys(a).length) o.attrs = a; else delete o.attrs;
    }
    if (o.content) { o.content = contenuto(o.content); if (!o.content.length) delete o.content; }
    if (o.text != null) o.text = String(o.text);
    return o;
  }
  const blocchiPieni = figli => contenuto(figli).filter(x => !(x.type === 'paragraph' && !x.content));

  /**
   * Il salvataggio si può fare? Due prove, e basta che una dica di no.
   *  1. Rilettura: il testo scritto, riletto, dà gli STESSI blocchi del documento. Se
   *     no, il serializer ha perso o cambiato qualcosa che l'editor conteneva.
   *  2. Oracolo: ogni token ZAINO del corpo letto che manca nel testo scritto deve
   *     venire da un blocco riscritto, tolto o spostato (lo spiega una modifica: due
   *     riquadri attaccati smettono di esserlo se uno va altrove). Un token perso da un
   *     blocco intatto e fermo vuol dire che il codec ha rotto il bianco o la coda.
   *
   * @param {object} doc    il documento dell'editor
   * @param {object} stato  ciò che leggi() ha restituito
   * @param {object} uscita ciò che scrivi() ha restituito
   * @param {{normalizza?:Function}} [opt]  normalizza(json) → json nello schema
   *        dell'editor (l'editor aggiunge i suoi attributi di serie); di base nessuna
   * @returns {{ok:boolean, problemi:{tipo:string, dettaglio:string}[]}}
   */
  function verifica(doc, stato, uscita, dip, opt) {
    dip = dip || {}; opt = opt || {};
    const norm = opt.normalizza || (x => x), problemi = [];
    const scritti = blocchiPieni(figliDaScrivere(doc).map(conDestinazioniEsplicite).map(norm));
    // Un blocco opaco resta tale in verifica se la sua rilettura ritrova il sorgente originale per intero.
    const conservati = new Map();
    for (const { tipo, sid, da } of uscita.mappa) {
      if (tipo === 'zainoOpaco' && stato.originali.has(sid)) conservati.set(da, stato.originali.get(sid).sorgente);
    }
    const riletti = blocchiPieni(leggi(uscita.testo, dip, { fragili: false, conservati }).doc.content.map(norm));
    const n = Math.max(scritti.length, riletti.length);
    for (let i = 0; i < n; i++) {
      const a = scritti[i] ? JSON.stringify(scritti[i]) : '(nessun blocco)', b = riletti[i] ? JSON.stringify(riletti[i]) : '(nessun blocco)';
      // `blocco`: il blocco del documento, perché chi lo dice all'utente possa nominarlo a parole.
      if (a !== b) { problemi.push({ tipo: 'rilettura', blocco: scritti[i] || riletti[i], dettaglio: 'blocco ' + (i + 1) + ': nel documento ' + a.slice(0, 160) + ', riletto ' + b.slice(0, 160) }); break; }
    }
    const fonti = [...stato.originali].filter(([sid]) => !uscita.intattiSid.has(sid) || (uscita.spostati && uscita.spostati.has(sid))).map(([, o]) => o.sorgente);
    const spiegato = t => String(t.testo).split('\n').some(r => r.trim() && fonti.some(s => s.includes(r)));
    for (const t of Parita.confronta(stato.sorgente, uscita.testo, { leggiRimando: dip.leggiRimando }).persi) {
      if (!FORMALI.has(t.tipo) && !spiegato(t)) problemi.push({ tipo: 'token', token: t, dettaglio: t.tipo + ' alla riga ' + t.riga + ': ' + JSON.stringify(t.testo) });
    }
    return { ok: !problemi.length, problemi };
  }
  /** scrivi() e verifica() insieme: ciò che il salvataggio chiamerà. Se `ok` è falso, non si salva. */
  function scriviVerificato(doc, stato, dip, opt) {
    const uscita = scrivi(doc, stato, dip);
    return { ...uscita, ...verifica(doc, stato, uscita, dip, opt) };
  }

  return { leggi, scrivi, verifica, scriviVerificato, blocchi, inline, modificaFormato, posizioneInline, posizioneElenco, firma, dimensione, bloccoDiRiga, bloccoDiPosizione };
}));
