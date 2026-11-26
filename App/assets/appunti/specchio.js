/* ============================================================================
   appunti/specchio.js — la Scrittura visuale e il testo dell'appunto d'accordo
   ============================================================================
   Nel Ticket 2 la Scrittura visuale (Tiptap) è la superficie su cui si scrive, ma
   il testo dell'appunto resta in CodeMirror, nascosto sotto: è lui che salvataggio,
   bozze, A4, anteprima e i cento comandi dell'app sanno già leggere e scrivere. I
   due stanno d'accordo in tutti e due i versi:
     - dall'editor visuale al testo: a ogni modifica il codec riscrive il corpo, e
       in CodeMirror si sostituisce SOLO il tratto che è cambiato (differenza);
     - dal testo all'editor visuale: quando il testo cambia per un'altra strada (un
       inserimento della chat, un disegno spostato sul foglio, un'altra lettura) il
       corpo si rilegge e il documento visuale lo segue (rileggi).

   ⚠️ Perché i sorgenti di TUTTE le letture restano qui, non solo dell'ultima. Una
   rilettura dà ai blocchi identità nuove (il prefisso del giro). Se poi l'utente
   annulla, l'editor rimette i blocchi di prima, con le identità di prima: se il
   loro sorgente fosse stato buttato, il codec li riscriverebbe dal serializer e
   un `_corsivo_` scritto a mano diventerebbe `*corsivo*` — l'annulla cambierebbe
   il file in punti che nessuno ha toccato.

   Funzione pura: il codec è un modulo fratello; figure, tabelle e rimandi li passa
   chi chiama in `dip`, come al codec.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./codec.js'));
  else root.AppuntiSpecchio = factory(root.ZainoMarkdownCodec);
}(typeof self !== 'undefined' ? self : this, function (Codec) {
  'use strict';

  /** Una sessione del codec per un appunto aperto, già letta dal corpo `md`. */
  function crea(md, dip) {
    const s = { dip: dip || {}, giro: 0, originali: new Map(), code: new Map(), stato: null, mappa: [] };
    leggi(s, md);
    return s;
  }
  const ultimoSid = doc => { const u = doc && doc.content && doc.content[doc.content.length - 1]; return (u && u.attrs && u.attrs.sid) || null; };
  /* ⚠️ Il bianco in fondo al file viaggia con l'ULTIMO blocco della lettura da cui viene.
     Un inserimento accodato senza a capo (noteInserisci) cambia la coda; se l'annulla
     rimette l'ultimo blocco di prima, deve tornare anche la sua coda, o il file perde
     l'a capo finale. Un ultimo blocco nuovo (senza identità) prende la coda di adesso. */
  function statoPer(s, doc) {
    const sid = ultimoSid(doc);
    return sid && s.code.has(sid) ? { ...s.stato, coda: s.code.get(sid) } : s.stato;
  }

  /**
   * Rilegge il corpo: il documento nuovo, con identità nuove, e i sorgenti che si
   * aggiungono a quelli di prima (vedi la testata).
   * @returns {{doc:object, fragili:Array, mappa:Array}}
   */
  function leggi(s, md) {
    const st = Codec.leggi(md, s.dip, { prefisso: 'r' + (++s.giro) });
    for (const [sid, o] of st.originali) s.originali.set(sid, o);
    const u = ultimoSid(st.doc); if (u) s.code.set(u, st.coda);
    s.stato = { ...st, originali: s.originali };
    s.mappa = st.mappa;
    return { doc: st.doc, fragili: st.fragili, mappa: st.mappa };
  }

  /**
   * Dopo il caricamento la forma intatta di ogni blocco si prende dal documento
   * COME L'EDITOR LO TIENE: Tiptap aggiunge i suoi attributi di serie, e confrontare
   * con la forma del codec direbbe «toccato» a ogni blocco.
   */
  function rifirma(s, doc) {
    (function visita(n) {
      const sid = n && n.attrs && n.attrs.sid, o = sid && s.originali.get(sid);
      if (o) o.forma = Codec.firma(n);
      ((n && n.content) || []).forEach(visita);
    })(doc);
  }

  /** Il corpo che il documento scriverebbe (senza verifica: costa poco, si fa a ogni tasto). */
  function scrivi(s, doc) {
    const u = Codec.scrivi(doc, statoPer(s, doc), s.dip);
    s.mappa = u.mappa;
    return u;
  }

  /** La verifica del salvataggio (§8.6): costa una rilettura, si fa a riposo e prima di salvare. */
  function verifica(s, doc, opt) {
    const u = Codec.scriviVerificato(doc, statoPer(s, doc), s.dip, opt);
    s.mappa = u.mappa;
    return u;
  }

  const alta = c => c >= 0xd800 && c <= 0xdbff;
  /**
   * Il tratto che cambia da `prima` a `dopo`: si sostituisce in CodeMirror solo
   * quello, così il suo annulla, il cursore di chi guarda la vista Markdown e le
   * evidenze ancorate nel resto del testo non si muovono.
   * @returns {{da:number, a:number, testo:string}|null}  indici in `prima`; null se uguali
   */
  function differenza(prima, dopo) {
    prima = String(prima); dopo = String(dopo);
    if (prima === dopo) return null;
    const max = Math.min(prima.length, dopo.length);
    let p = 0;
    while (p < max && prima.charCodeAt(p) === dopo.charCodeAt(p)) p++;
    // Mai a metà di una coppia surrogata (un'emoji): si arretra di un'unità.
    if (p > 0 && alta(prima.charCodeAt(p - 1))) p--;
    let q = 0;
    while (q < max - p && prima.charCodeAt(prima.length - 1 - q) === dopo.charCodeAt(dopo.length - 1 - q)) q++;
    if (q > 0 && alta(prima.charCodeAt(prima.length - 1 - q))) q--;
    return { da: p, a: prima.length - q, testo: dopo.slice(p, dopo.length - q) };
  }

  // Ciò che sta davanti al testo in una riga: titolo, voce d'elenco, citazione.
  const PREFISSO = /^(?:\s*>\s?)*(?:#{1,6}\s+|\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?/;
  const prefisso = r => (PREFISSO.exec(String(r)) || [''])[0].length;
  function senzaCitazioni(riga, livello) {
    for (let i = 0; i < livello; i++) riga = riga.replace(/^>\s?/, '');
    return riga;
  }

  /**
   * Dal punto del testo (riga e colonna, come CodeMirror) a una posizione del
   * documento visuale. Nel testo contano i caratteri che legge il codec, anche
   * dopo un a capo, dentro una citazione o una voce d'elenco. Per gli altri
   * nodi resta il ripiego per blocco previsto dalla mappa.
   * Chi chiama la porta dentro il documento (`TextSelection.near`).
   * @param {Array} mappa  la mappa del codec del testo ATTUALE
   * @param {string[]} righe  le righe del testo attuale
   * @returns {{pos:number, blocco:object}|null}
   */
  function posizioneDiRiga(mappa, righe, riga, ch, dip) {
    const v = Codec.bloccoDiRiga(mappa, riga);
    if (!v) return null;
    if (!v.esatto) return { pos: riga > v.a ? Math.max(v.pos + 1, v.fine - 1) : v.pos + 1, blocco: v };
    const livello = v.percorso.length - 1;
    if (v.tipo === 'paragraph' || v.tipo === 'heading') {
      let pos = v.pos + 1;
      for (let n = v.da; n <= riga; n++) {
        const linea = righe[n], corrente = n === riga;
        let corpo = senzaCitazioni(linea, livello);
        if (v.tipo === 'heading') corpo = corpo.replace(/^#{1,6}\s+/, '');
        const colonna = corrente ? ch - (linea.length - corpo.length) : corpo.length;
        pos += Codec.posizioneInline(corpo, colonna, dip, n < v.a) + (corrente ? 0 : 1);
      }
      return { pos: Math.min(pos, v.fine - 1), blocco: v };
    }
    if (v.tipo === 'bulletList' || v.tipo === 'orderedList' || v.tipo === 'taskList') {
      const righeElenco = righe.slice(v.da, v.a + 1).map(r => senzaCitazioni(r, livello));
      const colonna = ch - (righe[riga].length - righeElenco[riga - v.da].length);
      const pos = Codec.posizioneElenco(righeElenco, riga - v.da, colonna, dip);
      if (pos != null) return { pos: Math.min(v.pos + pos, v.fine - 1), blocco: v };
    }
    if (v.tipo === 'codeBlock') {
      if (riga === v.da) return { pos: v.pos + 1, blocco: v };
      if (riga === v.a) return { pos: v.fine - 1, blocco: v };
      let pos = v.pos + 1;
      for (let n = v.da + 1; n < riga; n++) pos += senzaCitazioni(righe[n], livello).length + 1;
      const linea = righe[riga], corpo = senzaCitazioni(linea, livello);
      pos += Math.max(0, Math.min(ch, linea.length) - (linea.length - corpo.length));
      return { pos: Math.min(pos, v.fine - 1), blocco: v };
    }
    let off = 0;
    for (let r = v.da; r < riga; r++) off += Math.max(0, String(righe[r] || '').length - prefisso(righe[r])) + 1;
    off += Math.max(0, Math.min(ch, String(righe[riga] || '').length) - prefisso(righe[riga]));
    return { pos: Math.min(v.pos + 1 + off, v.fine - 1), blocco: v };
  }

  /**
   * Dalla posizione del documento visuale alla riga del testo dove un comando che
   * scrive «al cursore» deve scrivere: la fine del blocco che la contiene. ⚠️ Il
   * blocco, non il carattere: un inserimento da un altro banco lo si mette in fondo
   * al paragrafo dov'è il cursore, mai a metà di una parola indovinata.
   * @returns {number|null}  la riga; null se il documento non ha blocchi
   */
  function rigaDiPosizione(mappa, pos) {
    const v = Codec.bloccoDiPosizione(mappa, pos) ||
      mappa.filter(x => x.percorso.length === 1 && x.pos <= pos).slice(-1)[0] ||
      mappa.filter(x => x.percorso.length === 1)[0];
    return v ? v.a : null;
  }

  /* ---- Il rifiuto detto a parole -----------------------------------------
     Chi scrive un appunto non legge JSON: il problema si dice nominando il blocco («nel riquadro
     «Nota», che comincia con «ddfdf»») o l'elemento ZAINO perso. Il dettaglio tecnico resta a chi
     lo cerca (il suggerimento della barra, la console). */
  const testoDi = n => (n && n.type === 'text' ? n.text : n && n.type === 'hardBreak' ? ' ' : (n && n.content || []).map(testoDi).join(''));
  const inizio = n => { const s = testoDi(n).replace(/\s+/g, ' ').trim(); return s.length > 40 ? s.slice(0, 40) + '…' : s; };
  function dove(b) {
    const a = (b && b.attrs) || {};
    const nome = {
      paragraph: 'nel paragrafo', heading: 'nel titolo', blockquote: 'nella citazione', codeBlock: 'nel blocco di codice',
      bulletList: 'nell’elenco', orderedList: 'nell’elenco numerato', taskList: 'nell’elenco di cose da fare',
      table: 'nella tabella', zainoFigura: 'nella figura', blockMath: 'nella formula', zainoOpaco: 'nel testo conservato',
      zainoCallout: 'nel riquadro «' + (a.titolo || a.tipo || 'nota') + '»',
    }[b && b.type] || 'in un blocco';
    const s = inizio(b);
    return nome + (s ? ', che comincia con «' + s + '»' : '');
  }
  /** I problemi della verifica in una frase per chi scrive: «Questa modifica non si salva …». */
  function inParole(problemi) {
    const p = (problemi || [])[0];
    if (!p) return '';
    if (p.tipo === 'rilettura') return 'Questa modifica non si salva ' + dove(p.blocco) + ': il file non saprebbe tenere tutto ciò che vedi.';
    if (p.tipo === 'token' && p.token) return 'Questa modifica non si salva: si perderebbe ' + ({ rimando: 'un rimando', evidenza: 'un’evidenza', wikilink: 'un collegamento', figura: 'una figura', album: 'un’immagine' }[String(p.token.tipo).split('-')[0]] || 'un elemento ZAINO') + ' alla riga ' + p.token.riga + ' («' + String(p.token.testo).slice(0, 40) + '»).';
    return 'Questa modifica non si salva: il documento non si saprebbe scrivere.';
  }

  return { crea, leggi, rifirma, scrivi, verifica, differenza, posizioneDiRiga, rigaDiPosizione, inParole };
}));
