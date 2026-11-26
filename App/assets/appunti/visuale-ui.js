/* ============================================================================
   appunti/visuale-ui.js — la Scrittura visuale nei banchi di APPUNTI (Ticket 2)
   ============================================================================
   Dietro una preferenza, spenta di serie (Impostazioni › Zaino › Appunti): con la
   preferenza spenta l'app è quella di prima, EasyMDE compreso (piano §1.6).

   Come sta in piedi, in una frase: Tiptap è la superficie su cui si scrive,
   CodeMirror resta sotto, nascosto, e tiene il testo dell'appunto. Salvataggio,
   bozze, A4, anteprima, inserimenti della chat e dei dialoghi continuano a parlare
   con CodeMirror come prima; i due testi li tiene d'accordo `specchio.js`:
     - ogni modifica nella superficie si riscrive col codec e in CodeMirror cambia
       solo il tratto toccato (origine '+visuale');
     - ogni modifica arrivata a CodeMirror da un'altra strada si rilegge, e la
       superficie la riceve come UNA transazione (un passo d'annulla).

   L'annulla è uno solo, quello della superficie, anche nel foglio A4: un disegno
   spostato sul foglio arriva alla superficie come transazione, e ⌘Z lo toglie.
   Fa eccezione la vista Markdown, dove si scrive in CodeMirror e vale il suo.

   ⚠️ Un salvataggio che perderebbe qualcosa si RIFIUTA (§8.6 del piano): la verifica
   del codec gira a riposo e di nuovo, sempre, dentro noteSave. Il testo resta
   «da salvare» e la barra dice perché, finché un annulla o la vista Markdown non
   lo rimettono a posto.
   ============================================================================ */
(function () {
  'use strict';
  const CHIAVE = 'studia.appunti.visuale';
  const stati = new WeakMap(), aperti = new Set();
  let stiliDi = null, riquadroDi = null;
  const E = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  // I bottoni di EasyMDE che il motore sa fare da sé: la classe del bottone è il nome del comando.
  const FORMATI = ['bold', 'italic', 'heading', 'quote', 'unordered-list', 'ordered-list', 'code'];

  function abilitato() { try { return localStorage.getItem(CHIAVE) === '1'; } catch (e) { return false; } }
  function dip() {
    return { leggiRimando: RimandiSintassi.leggi, leggiFigura: AppuntiFigure.leggi, inizioFigura: AppuntiFigure.inizio, scriviFigura: AppuntiFigure.scrivi, leggiTabella: AppuntiTabelle.leggi, scriviTabella: AppuntiTabelle.scrivi };
  }

  /* La vista dell'appunto: la superficie si vede solo in Scrittura, fuori dalla vista
     Markdown e fuori dalle anteprime di EasyMDE (F9 affiancata compresa). */
  function mostrata(c) {
    const s = c.s;
    // `CodeMirror-sided` arriva subito; la classe che legge isSideBySideActive() un millisecondo dopo.
    return c.host.dataset.noteVista !== 'a4' && c.vista === 'visuale' && !s.mde.isPreviewActive() && !s.mde.isSideBySideActive() && !c.cm.getWrapperElement().classList.contains('CodeMirror-sided');
  }
  // La regola è quella dell'editor Markdown (`noteComandoDi`); qui cambia solo chi scrive.
  function comandoRapido(c) {
    if (!c.s.cur || c.cm.getOption('readOnly')) return false;
    const t = c.ad.intornoAlCursore(), nome = t && noteComandoDi(t.prima, t.dopo);
    if (!nome) return false;
    c.ad.sostituisciPrima(nome.length + 1, nome === 'data' ? noteDataOdierna() : '');
    if (nome === 'memo') document.getElementById('noteMemoDialog').showModal();
    return true;
  }
  /* F9 (prova a mano del 18 novembre): testo e anteprima affiancati. Affiancata, a sinistra c'è il
     Markdown, come è sempre stato; F9 di nuovo (lo prende CodeMirror) torna alla superficie. */
  function affianca(c) {
    c.s.mde.toggleSideBySide();
    aggiornaVista(c);
    if (!mostrata(c)) c.focusCm.call(c.cm);
  }
  // Chi governa l'annulla: la superficie, tranne quando si scrive nel Markdown.
  function governa(c) { return !(c.host.dataset.noteVista !== 'a4' && c.vista === 'markdown'); }

  function aggiornaVista(c) {
    const vede = mostrata(c), scrittura = c.host.dataset.noteVista !== 'a4';
    if (vede && c.stantio) rileggi(c, c.cm.getValue());
    c.host.dataset.noteMotore = vede ? 'visuale' : 'markdown';
    const appenaMostrata = vede && c.el.hidden;
    c.el.hidden = !vede;
    if (appenaMostrata) window.EvidenzeAppunti?.aggiornaVisuale(c.s);
    c.markdown.setAttribute('aria-pressed', String(scrittura && c.vista === 'markdown'));
    const sc = c.host.querySelector('.note-viste [data-note-vista="scrittura"]');
    if (sc) sc.setAttribute('aria-pressed', String(scrittura && c.vista === 'visuale'));
    window.AppuntiStrumenti?.aggiornaElenchi(c.s);
    noteCronologiaComandi(c.s);
  }

  /* ---- Dalla superficie al testo ------------------------------------------ */
  function specchia(c) {
    /* ⚠️ Qualunque testo entri mentre la bolla dei riquadri è aperta la manda via: incollare, dettare
       e i metodi di inserimento delle lingue non emettono un tasto per carattere (è la trappola che la
       bolla della vista Markdown ha già pagato). */
    if (riquadroDi && riquadroDi.bolla && riquadroDi.c === c) chiudiBolla();
    let u;
    try { u = AppuntiSpecchio.scrivi(c.sp, c.ad.json()); }
    catch (e) { c.rifiuto = 'Questa modifica non si salva: il documento non si saprebbe scrivere.'; c.dettaglio = e.message; avvisa(c); return; }
    const prima = c.cm.getValue(), d = AppuntiSpecchio.differenza(prima, u.testo);
    if (d) {
      c.applicando = true;
      try { c.cm.replaceRange(d.testo, c.cm.posFromIndex(d.da), c.cm.posFromIndex(d.a), '+visuale'); }
      finally { c.applicando = false; }
    }
    cursoreAlTesto(c);
    clearTimeout(c.timer); c.timer = setTimeout(() => verifica(c), 400);
    programmaOrtografia(c);
  }
  /* Il cursore di CodeMirror segue quello della superficie, alla fine del suo blocco:
     un comando «al cursore» (Cita, emoji, data, un callout) scrive lì e non a metà di
     una parola indovinata. */
  function cursoreAlTesto(c) {
    const riga = AppuntiSpecchio.rigaDiPosizione(c.sp.mappa, c.ad.selezione());
    if (riga == null || riga >= c.cm.lineCount()) return;
    c.applicando = true;
    try { c.cm.setCursor({ line: riga, ch: c.cm.getLine(riga).length }); }
    finally { c.applicando = false; }
  }
  function verifica(c) {
    clearTimeout(c.timer); c.timer = null;
    if (!governa(c) && c.stantio) { c.rifiuto = null; avvisa(c); return null; }
    let u;
    try { u = AppuntiSpecchio.verifica(c.sp, c.ad.json(), { normalizza: c.ad.normalizza }); }
    catch (e) { c.rifiuto = 'Questa modifica non si salva: il documento non si saprebbe scrivere.'; c.dettaglio = e.message; avvisa(c); return c.rifiuto; }
    c.rifiuto = u.ok ? null : AppuntiSpecchio.inParole(u.problemi);
    c.dettaglio = u.ok ? '' : u.problemi.map(p => p.dettaglio).join(' · ');
    if (!u.ok) console.warn('Scrittura visuale, salvataggio rifiutato:', c.dettaglio);
    avvisa(c);
    return c.rifiuto;
  }
  function avvisa(c) {
    const a = c.avviso;
    if (c.rifiuto) {
      a.className = 'note-visuale-avviso rifiuto'; a.hidden = false;
      // A parole, per chi scrive; il dettaglio tecnico nel suggerimento, per chi lo cerca.
      a.textContent = '⚠ ' + c.rifiuto + ' Annullala con ⌘Z o correggila nella vista Markdown.';
      a.title = c.dettaglio || '';
    } else if (c.fragili) {
      a.className = 'note-visuale-avviso'; a.hidden = false;
      a.textContent = c.fragili + (c.fragili === 1 ? ' blocco si modifica' : ' blocchi si modificano') + ' solo nella vista Markdown: qui si conservano così come sono.';
    } else { a.hidden = true; a.title = ''; }
  }

  /* ---- Dal testo alla superficie ------------------------------------------ */
  function carica(c, testo) {
    clearTimeout(c.timer); c.timer = null;
    c.sp = AppuntiSpecchio.crea(testo, dip());
    AppuntiSpecchio.rifirma(c.sp, c.ad.carica(c.sp.stato.doc));
    c.fragili = c.sp.stato.fragili.length; c.rifiuto = null; c.stantio = false; c.cursoreEsterno = true;
    avvisa(c); programmaOrtografia(c);
  }
  function rileggi(c, testo) {
    const l = AppuntiSpecchio.leggi(c.sp, testo), cur = c.cm.getCursor();
    const p = AppuntiSpecchio.posizioneDiRiga(l.mappa, testo.split('\n'), cur.line, cur.ch, c.sp.dip);
    // La selezione provvisoria della rilettura non deve sovrascrivere quella in Markdown.
    const applicava = c.applicando;
    c.applicando = true;
    try { AppuntiSpecchio.rifirma(c.sp, c.ad.sostituisci(l.doc, p ? p.pos : null)); }
    finally { c.applicando = applicava; }
    c.fragili = l.fragili.length; c.stantio = false;
    clearTimeout(c.timer); c.timer = setTimeout(() => verifica(c), 400);
    avvisa(c); programmaOrtografia(c);
    if (mostrata(c)) window.AppuntiStrumenti?.aggiornaElenchi(c.s);
  }

  /* ---- L'ortografia nella superficie (prova a mano del 18 novembre) -----------
     Lo stesso controllo dell'editor Markdown: la lingua del bottone della barra, il worker dei
     dizionari (AppuntiStrumenti.ortografia), il tasto destro sulla parola sottolineata per i
     suggerimenti (AppuntiStrumenti.suggerimenti). Qui cambia solo dove stanno le parole: le
     chiede al motore, che le sottolinea senza toccare il testo. */
  function programmaOrtografia(c) {
    c.giroOrto = (c.giroOrto || 0) + 1; clearTimeout(c.timerOrto);
    if (c.alCambio) c.alCambio.forEach(f => f());
    c.timerOrto = setTimeout(() => controllaOrtografia(c), 350);
  }
  async function controllaOrtografia(c) {
    const giro = c.giroOrto, lingua = AppuntiDizionari.lingua();
    if (!stati.has(c.s)) return;
    if (!lingua || !c.s.cur) { c.ad.ortografia([]); return; }
    const parole = c.ad.parole();
    try {
      const errori = new Set(await AppuntiStrumenti.ortografia({ lingua, parole: [...new Set(parole.map(p => p.testo))] }));
      if (giro === c.giroOrto && stati.has(c.s)) c.ad.ortografia(parole.filter(p => errori.has(p.testo)));
    } catch (e) { if (giro === c.giroOrto) toast(e.message, false); }
  }
  window.addEventListener('zaino:ortografia', () => aperti.forEach(programmaOrtografia));
  function aggiornaEvidenze(s) {
    const c = stati.get(s);
    if (c && s.courseId === corsoAttivo()) c.ad.aggiornaEvidenze();
  }
  function dalTesto(c, cambi) {
    if (c.applicando) return;
    // Un appunto caricato (noteCaricaCorpo): documento e annulla ripartono da zero (R9).
    if (c.s.caricando && cambi.some(x => x.origin === 'setValue')) { carica(c, c.cm.getValue()); return; }
    // Si scrive nel Markdown: la superficie si rilegge quando torna in vista, in un passo.
    if (!governa(c)) { c.stantio = true; return; }
    rileggi(c, c.cm.getValue());
  }
  // Il punto del testo che qualcuno ha scelto (riapertura, doppio clic sul foglio A4) → la superficie.
  function cursoreDalTesto(c) {
    const righe = c.cm.getValue().split('\n');
    const posizione = ({ line, ch }) => AppuntiSpecchio.posizioneDiRiga(c.sp.mappa, righe, line, ch, c.sp.dip)?.pos;
    const testa = posizione(c.cm.getCursor());
    const ancora = c.cm.somethingSelected() ? posizione(c.cm.getCursor('anchor')) : testa;
    if (testa != null) c.ad.vaiA(testa, ancora);
    c.cursoreEsterno = false;
  }

  async function collegamento(c) {
    if (!c.s.cur || c.cm.getOption('readOnly') || document.querySelector('#uiModal[open]')) return;
    const link = c.ad.preparaLink();
    if (!link) { toast('Scegli del testo per inserire un collegamento web.', false); c.ad.focus(); return; }
    const bersaglio = noteBersaglio(c.s);
    const titolo = link.indirizzo ? 'Modifica collegamento (svuota per rimuovere)' : 'Indirizzo del collegamento';
    const risposta = await askText(titolo, link.indirizzo || 'https://');
    if (stati.get(c.s) !== c || !noteBersaglioValido(bersaglio) || !mostrata(c) || c.cm.getOption('readOnly')) return;
    c.ad.focus();
    if (risposta === null) return;
    let indirizzo = risposta.trim();
    if (indirizzo === link.indirizzo) return;
    if (indirizzo) {
      const url = URL.parse(indirizzo);
      if (!url || !/^https?:\/\//i.test(indirizzo)) { toast('Inserisci un indirizzo web con https:// o http://.', false); return; }
      indirizzo = url.href.replace(/\(/g, '%28').replace(/\)/g, '%29');
    }
    if (!link.applica(indirizzo)) toast('L’appunto è cambiato. Scegli di nuovo il punto del collegamento.', false);
  }

  /** La resa di un blocco atomico (figura, formula, sintassi conservata): quella dell'anteprima. */
  function resaBlocco(c, json) {
    try {
      const src = ZainoMarkdownCodec.scrivi({ type: 'doc', content: [json] }, { originali: c.sp ? c.sp.originali : new Map(), coda: '' }, dip()).testo;
      return '<div class="note-visuale-resa" title="Si modifica nella vista Markdown">' + renderNoteMd(src) + '</div>';
    } catch (e) { return '<p role="alert">Blocco non leggibile: ' + escHtml(e.message) + '</p>'; }
  }

  /* ---- Installazione ------------------------------------------------------ */
  function installa(s) {
    if (!s || !s.mde || stati.has(s) || !abilitato()) return;
    if (typeof ZainoVisuale === 'undefined' || typeof AppuntiSpecchio === 'undefined') { toast('Scrittura visuale non caricata: resta la scrittura in Markdown.', false); return; }
    const cm = s.mde.codemirror, host = noteHost(s), cont = host && host.querySelector('.EasyMDEContainer');
    if (!cont) return;
    const el = E('div', 'note-visuale'), avviso = E('div', 'note-visuale-avviso');
    el.hidden = true;
    avviso.setAttribute('role', 'status'); avviso.hidden = true;
    /* ⚠️ PRIMA di CodeMirror, non dopo: EasyMDE cerca l'anteprima affiancata (F9) nel fratello che
       segue CodeMirror (`nextSibling`). Con la superficie lì in mezzo, F9 scriveva l'anteprima
       dentro l'avviso e `isSideBySideActive()` rispondeva sempre no. */
    cont.querySelector('.CodeMirror').before(avviso, el);
    const c = { s, cm, host, el, avviso, vista: 'visuale', stantio: false, applicando: false, rifiuto: null, fragili: 0, timer: null, cursoreEsterno: true };
    c.sp = AppuntiSpecchio.crea(cm.getValue(), dip());
    c.ad = ZainoVisuale.crea(el, {
      doc: c.sp.stato.doc, segnaposto: 'Scrivi qui il tuo appunto…',
      alCambio: () => specchia(c),
      alSelezione: () => {
        if (!c.applicando && mostrata(c)) {
          cursoreAlTesto(c);
          window.AppuntiStrumenti?.aggiornaElenchi(s);
        }
        bottoneTabella(c);
      },
      avviso: m => toast(m, false),
      bolla: rect => bolla(c, rect),
      alFuoco: () => { try { noteAttiva(s); } catch (e) { } },
      tasti: {
        'Mod-s': () => noteSave(false, s), 'Mod-Shift-c': () => citaCorrente(s),
        /* ⚠️ I tasti della tabella dei tasti (`TASTI`) erano quelli di EasyMDE, e con la superficie in
           vista CodeMirror è nascosto: non arrivavano (prova a mano del 18 novembre: ⇧⌘H non faceva
           niente). Stessi tasti, stessa cosa del bottone della barra; ⇧⌘H e ⌘⌥C un bottone non ce
           l'hanno, e il motore li fa come EasyMDE. */
        'Mod-h': () => c.ad.comando('heading'), 'Mod-Shift-h': () => c.ad.comando('heading-bigger'),
        'Mod-l': () => AppuntiStrumenti.elenco(s, 'ul'), 'Mod-Alt-l': () => AppuntiStrumenti.elenco(s, 'ol'),
        "Mod-'": () => c.ad.comando('quote'), 'Mod-Alt-c': () => c.ad.comando('code-block'),
        'Mod-k': () => collegamento(c),
        F9: () => { cursoreAlTesto(c); affianca(c); },
      },
      // Come renderNoteMd: icona dello stile scelto e titolo (o il nome del tipo).
      callout: (k, titolo) => { const d = calloutDef(k); return { classe: 'uc-' + d.k, testa: calloutIcona(d) + escHtml(String(titolo || '').trim() || d.label) }; },
      evidenza: id => (typeof evidenzaAspetto === 'function' ? evidenzaAspetto(id) : null),
      resa: j => resaBlocco(c, j),
    });
    AppuntiSpecchio.rifirma(c.sp, c.ad.json());
    c.fragili = c.sp.stato.fragili.length;
    stati.set(s, c); aperti.add(c);
    c.alCambio = new Set(); programmaOrtografia(c);
    /* ⚠️ Sul Mac il tasto destro in un testo modificabile sceglie la parola sotto il puntatore, prima
       del menu: chi guardasse la selezione al momento del menu ne troverebbe sempre una. Conta quella
       che c'era PRIMA del tasto destro. */
    el.addEventListener('mousedown', e => { if (e.button === 2) c.sceltaPrima = !getSelection().isCollapsed; }, true);
    /* «Modifica tabella»: un clic in una cella mette il cursore, perché nelle celle si scrive;
       il dialogo delle tabelle (lo stesso dell'anteprima) lo apre questo bottone, che compare
       sull'angolo della tabella dove sta il cursore. */
    c.tabella = E('button', 'tbtn no-disable note-visuale-tabella', 'Modifica tabella');
    c.tabella.type = 'button'; c.tabella.hidden = true; c.tabella.title = 'Righe, colonne, colori, allineamenti e larghezze';
    c.tabella.addEventListener('mousedown', e => e.preventDefault());
    c.tabella.onclick = () => { cursoreAlTesto(c); AppuntiTabelleUI.apri(s); };
    el.append(c.tabella);

    c.ascolta = {
      changes: (_, cambi) => dalTesto(c, cambi),
      cursorActivity: () => { if (!c.applicando) c.cursoreEsterno = true; },
      optionChange: (_, nome) => { if (nome === 'readOnly') c.ad.solaLettura(!!cm.getOption('readOnly')); },
      refresh: () => aggiornaVista(c),
    };
    for (const [ev, fn] of Object.entries(c.ascolta)) cm.on(ev, fn);
    /* ⚠️ Il fuoco: i cento punti dell'app che dicono «torna a scrivere» chiamano
       `cm.focus()`. Con CodeMirror nascosto quel fuoco non arriverebbe da nessuna
       parte (un elemento invisibile non lo riceve, e non lo dice): si gira alla
       superficie, portandoci il punto che il chiamante ha scelto. */
    c.focusCm = cm.focus;
    cm.focus = function () {
      if (!stati.has(s) || !mostrata(c)) return c.focusCm.apply(cm, arguments);
      if (c.cursoreEsterno) cursoreDalTesto(c);
      c.ad.focus();
    };
    // I formati e il collegamento web lavorano sulla selezione della superficie.
    c.clic = e => {
      const b = e.target.closest && e.target.closest('.editor-toolbar button');
      if (!b || !mostrata(c)) return;
      const nome = FORMATI.find(k => b.classList.contains(k));
      if (nome) { e.preventDefault(); e.stopImmediatePropagation(); c.ad.comando(nome === 'code' ? 'code-block' : nome); }
      else if (b.classList.contains('link')) { e.preventDefault(); e.stopImmediatePropagation(); collegamento(c); }
    };
    c.giu = e => { if (mostrata(c) && e.target.closest && e.target.closest('.editor-toolbar,.note-strumenti')) cursoreAlTesto(c); };
    /* Il menu ¶ apre le sue voci fuori dal banco: si ricorda chi l'ha aperto, e le sue voci le fa
       il motore sulla selezione (non CodeMirror alla fine del blocco: in un elenco era l'ultima voce). */
    c.stili = e => {
      if (e.target.closest && e.target.closest('.note-stile-testo')) stiliDi = c;
      // Il 📜 della barra apre il menu dei riquadri: con la superficie in vista il riquadro lo fa il motore.
      if (e.target.closest && e.target.closest('.ncb-callout') && mostrata(c)) riquadroDi = { c, bolla: false };
    };
    host.addEventListener('pointerdown', c.stili, true);
    // Un clic nello spazio sotto l'ultimo blocco: lì si deve poter scrivere, anche dopo un riquadro.
    c.sotto = e => {
      const doc = c.el.querySelector('.zv-doc'), ultimo = doc && doc.lastElementChild;
      if (!mostrata(c) || !ultimo || (e.target !== doc && e.target !== c.el) || e.clientY <= ultimo.getBoundingClientRect().bottom) return;
      e.preventDefault(); c.ad.coda();
    };
    c.el.addEventListener('mousedown', c.sotto);
    /* /data e /memo + Invio (prova a mano del 18 novembre): in Markdown li vede il keydown di
       CodeMirror, che qui è nascosto. Si ascolta in cattura, prima che Invio vada a capo. */
    c.el.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || !mostrata(c)) return;
      if (comandoRapido(c)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    // Chi sposta il cursore col mouse ha smesso di scegliere un riquadro.
    c.el.addEventListener('mousedown', () => { if (riquadroDi && riquadroDi.bolla && riquadroDi.c === c) chiudiBolla(); });
    host.addEventListener('click', c.clic, true);
    host.addEventListener('pointerdown', c.giu, true);
    // La vista: Scrittura (superficie) · Markdown (CodeMirror) · A4. Il foglio la sceglie in `data-note-vista`.
    c.markdown = E('button', 'tbtn no-disable note-vista-markdown');
    c.markdown.type = 'button'; c.markdown.innerHTML = UiIcone.svg('code'); c.markdown.title = 'Markdown: il testo come sta nel file';
    c.markdown.setAttribute('aria-label', c.markdown.title);
    c.markdown.onclick = () => { if (AppuntiA4.scegli(s, 'scrittura')) { c.vista = 'markdown'; aggiornaVista(c); cm.refresh(); cm.focus(); } };
    c.scrittura = () => { c.vista = 'visuale'; };
    const barra = host.querySelector('.note-viste'), sc = barra && barra.querySelector('[data-note-vista="scrittura"]');
    if (sc) { sc.addEventListener('click', c.scrittura, true); sc.after(c.markdown); }
    c.osserva = new MutationObserver(() => aggiornaVista(c));
    c.osserva.observe(host, { attributes: true, attributeFilter: ['data-note-vista'] });
    if (cm.getOption('readOnly')) c.ad.solaLettura(true);
    avvisa(c);
    aggiornaVista(c);
  }
  /** Spegne la superficie di un banco: CodeMirror torna com'era, col testo di adesso. */
  function disinstalla(s) {
    const c = stati.get(s); if (!c) return;
    clearTimeout(c.timer); clearTimeout(c.timerOrto);
    for (const [ev, fn] of Object.entries(c.ascolta)) c.cm.off(ev, fn);
    c.cm.focus = c.focusCm;
    c.host.removeEventListener('click', c.clic, true);
    c.host.removeEventListener('pointerdown', c.stili, true);
    if (stiliDi === c) stiliDi = null;
    c.host.removeEventListener('pointerdown', c.giu, true);
    c.host.querySelector('.note-viste [data-note-vista="scrittura"]')?.removeEventListener('click', c.scrittura, true);
    c.osserva.disconnect();
    aperti.delete(c);
    c.ad.distruggi(); c.el.remove(); c.avviso.remove(); c.markdown.remove();
    delete c.host.dataset.noteMotore;
    stati.delete(s);
    c.cm.refresh();
    noteCronologiaComandi(s);
  }

  /* ---- Le porte che il monolite chiama ------------------------------------ */
  /** noteCronologia: l'annulla della superficie. false = non è affar suo. */
  function cronologia(s, ripeti) {
    const c = stati.get(s); if (!c || !governa(c)) return false;
    const p = c.ad.profondita();
    if (!p[ripeti ? 'redo' : 'undo']) { toast('Niente da ' + (ripeti ? 'ripetere' : 'annullare'), false); return true; }
    if (ripeti) c.ad.ripeti(); else c.ad.annulla();
    noteCronologiaComandi(s);
    if (mostrata(c)) c.ad.focus();
    return true;
  }
  /** noteCronologiaComandi: lo stato dei bottoni ↶ ↷; null = quello di CodeMirror. */
  function cronologiaStato(s) {
    const c = stati.get(s); if (!c || !governa(c)) return null;
    return c.ad.profondita();
  }
  /** noteSave: il motivo per cui NON si salva, o null. La verifica si rifà sempre qui. */
  function rifiutaSalvataggio(s) {
    const c = stati.get(s); if (!c) return null;
    const r = verifica(c);
    return r ? 'Appunto non salvato. ' + r + ' Annulla l’ultima modifica (⌘Z) o correggila nella vista Markdown.' : null;
  }
  /** noteTrasferisci, PRIMA di svuotare l'origine: lo stato intero della superficie. */
  function stato(s) {
    const c = stati.get(s);
    return c ? { editor: c.ad.stato(), sp: c.sp, vista: c.vista, fragili: c.fragili, rifiuto: c.rifiuto } : null;
  }
  /** noteTrasferisci, alla fine: la destinazione prende documento, selezione e annulla (R10). */
  function adotta(s, x) {
    const c = stati.get(s); if (!c || !x) return;
    c.sp = x.sp; c.vista = x.vista; c.fragili = x.fragili; c.rifiuto = x.rifiuto; c.stantio = false;
    c.ad.adotta(x.editor);
    c.cursoreEsterno = false;
    avvisa(c); aggiornaVista(c);
  }
  function imposta(on) {
    try { if (on) localStorage.setItem(CHIAVE, '1'); else localStorage.removeItem(CHIAVE); } catch (e) { }
    noteStati().forEach(s => { if (!s.mde) return; if (on) installa(s); else disinstalla(s); });
  }
  function attiva(s) { const c = stati.get(s); return !!c && mostrata(c); }
  function statoElenco(s) { return attiva(s) ? stati.get(s).ad.statoElenco() : null; }
  function elenco(s, tipo, segno) { return attiva(s) && stati.get(s).ad.elenco(tipo, segno); }
  function segnoElenco(s, segno) { return attiva(s) && stati.get(s).ad.segnoElenco(segno); }
  function seleziona(s, range) {
    const c = stati.get(s);
    return !!c && mostrata(c) && !!range && c.ad.seleziona(range);
  }
  function markdownSelezionato(s) {
    const c = stati.get(s), doc = attiva(s) && c.ad.documentoSelezionato();
    return doc ? ZainoMarkdownCodec.scrivi(doc, { originali: new Map(), coda: '' }, dip()).testo : '';
  }
  function inserisci(s, markdown, punto, inLinea = false) {
    const c = stati.get(s);
    if (!c || !mostrata(c) || c.cm.getOption('readOnly')) return false;
    const nodi = inLinea ? ZainoMarkdownCodec.inline(markdown, dip()) :
      ZainoMarkdownCodec.leggi(markdown, dip()).doc.content.map(n => ({ ...n, attrs: { ...n.attrs, sid: null, sep: null } }));
    return !!nodi.length && c.ad.inserisci(nodi, punto, inLinea);
  }

  /* Il bottone «Modifica tabella», posato sull'angolo in alto a destra della tabella del cursore.
     Le coordinate sono quelle del contenuto della superficie, che scorre: il bottone scorre con lei. */
  function bottoneTabella(c) {
    const t = mostrata(c) && !c.cm.getOption('readOnly') ? c.ad.tabella() : null;
    c.tabella.hidden = !t; if (!t) return;
    const a = t.getBoundingClientRect(), b = c.el.getBoundingClientRect();
    c.tabella.style.top = (a.top - b.top + c.el.scrollTop) + 'px';
    c.tabella.style.right = Math.max(0, b.right - a.right - c.el.scrollLeft) + 'px';
  }
  /* ⚠️ Chiuso un dialogo (tabelle, link, riquadri…), il browser rimette il fuoco su ciò che
     l'aveva aperto: un bottone della barra. Con la superficie in vista si torna a scrivere, non
     a premere bottoni: il fuoco va nel testo, dove il dialogo ha lasciato il cursore. 'close' non
     sale, si ascolta in cattura. */
  document.addEventListener('close', e => {
    if (!(e.target instanceof HTMLDialogElement)) return;
    setTimeout(() => {
      const a = document.activeElement;
      for (const c of aperti) if (mostrata(c) && a && c.host.contains(a) && a.closest('.editor-toolbar,.note-visuale-tabella')) { c.ad.focus(); bottoneTabella(c); }
    }, 0);
  }, true);

  /* ---- I riquadri nella superficie --------------------------------------------
     ⚠️ Il menu dei riquadri scriveva in CodeMirror al cursore, cioè in fondo alla riga del blocco:
     «> [!nota] Nota» finiva attaccato al blocco di prima, rileggendo era testo, e il codec lo
     salvava protetto («\> \[!nota\]»). Con la superficie in vista il riquadro lo crea il motore. */
  function chiudiBolla() {
    const m = document.getElementById('calloutMenu');
    if (m) m.removeAttribute('open');
    if (riquadroDi && riquadroDi.tasti) riquadroDi.c.el.removeEventListener('keydown', riquadroDi.tasti, true);
    riquadroDi = null;
  }
  function scegliRiquadro(k) {
    const c = riquadroDi && riquadroDi.c; chiudiBolla();
    if (c && stati.has(c.s)) c.ad.riquadro(k, calloutDef(k).label);
  }
  /* La bolla di «> »: lo stesso menu e gli stessi tasti della vista Markdown (frecce, Invio, Esc);
     qualunque altro tasto la manda via e lascia la citazione. */
  function bolla(c, rect) {
    const m = document.getElementById('calloutMenu'); if (!m) return;
    m.innerHTML = calloutMenuHTML(); popAt(m, rect);
    const voci = () => [...m.querySelectorAll('button[data-cal]')];
    const segna = i => voci().forEach((v, k) => { v.classList.toggle('scelto', k === i); v.setAttribute('aria-selected', String(k === i)); });
    riquadroDi = { c, bolla: true, i: 0 }; segna(0);
    riquadroDi.tasti = e => {
      const b = riquadroDi; if (!b || !m.hasAttribute('open')) { chiudiBolla(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); const n = voci().length; b.i = (b.i + (e.key === 'ArrowDown' ? 1 : n - 1)) % n; segna(b.i); return; }
      if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); scegliRiquadro(voci()[b.i].dataset.cal); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); chiudiBolla(); return; }
      if (e.key.length === 1 || e.key === 'Backspace' || e.key === 'Delete') chiudiBolla();
    };
    c.el.addEventListener('keydown', riquadroDi.tasti, true);
  }
  document.addEventListener('click', e => {
    const voce = e.target.closest && e.target.closest('#calloutMenu button[data-cal]');
    if (!voce || !riquadroDi || !stati.has(riquadroDi.c.s) || !mostrata(riquadroDi.c)) return;
    e.preventDefault(); e.stopImmediatePropagation(); closePops();
    scegliRiquadro(voce.dataset.cal);
  }, true);

  // Le voci del menu ¶ (anche da tastiera: il menu le «clicca»): con la superficie in vista le fa il motore.
  document.addEventListener('click', e => {
    const voce = e.target.closest && e.target.closest('.note-stili-menu button[data-livello]'), c = stiliDi;
    if (!voce || !c || !stati.has(c.s) || !mostrata(c)) return;
    e.preventDefault(); e.stopImmediatePropagation();
    voce.closest('[popover]')?.hidePopover();
    c.ad.livello(+voce.dataset.livello);
  }, true);

  /* ---- La figura nella superficie (quarta prova a mano, 17 novembre) -----------
     Fra i paragrafi, un clic la SCEGLIE (per trascinarla fra i blocchi o cancellarla), ⌘+clic apre
     la fonte. ⚠️ Prima un clic apriva subito la fonte (l'album, la pagina del PDF): la figura sta in
     un link, e i gestori dell'app lo seguivano. Libera, sta sopra (o sotto) le righe come sul foglio
     A4, e un clic la prende come là (AppuntiFigureUI). Il tasto destro apre il menu delle figure. */
  function sopraFigura(e) {
    const f = e.target.closest && e.target.closest('.note-visuale .zv-zainoFigura'); if (!f) return null;
    for (const c of aperti) if (c.el.contains(f) && mostrata(c)) return { c, f };
    return null;
  }
  document.addEventListener('click', e => {
    const x = sopraFigura(e); if (!x || e.metaKey || e.ctrlKey) return;
    if (e.target.closest('a')) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  /* ⌘+clic su un rimando apre la fonte (prova a mano del 18 novembre). Nella superficie un rimando
     non ha href, perché un clic semplice deve mettere il cursore. Col ⌘ il rimando si riscrive col
     codec e lo rende renderNoteMd: viene fuori il link dell'anteprima (`a.plink`, `a.vlink`…), e lo
     apre lo stesso gestore dell'anteprima. */
  function apriRimando(c, r) {
    const parte = r.classList.contains('zv-wiki')
      ? { type: 'zainoWiki', attrs: { destinazione: r.dataset.wiki, etichetta: r.dataset.etichetta || null } }
      : { type: 'text', text: r.textContent || 'fonte', marks: [{ type: 'zainoLink', attrs: { href: r.dataset.zref, tipo: r.dataset.tipo || 'altro' } }] };
    const tmp = E('div'); tmp.hidden = true;
    try {
      const md = ZainoMarkdownCodec.scrivi({ type: 'doc', content: [{ type: 'paragraph', content: [parte] }] }, { originali: new Map(), coda: '' }, dip()).testo;
      tmp.innerHTML = renderNoteMd(md); c.host.append(tmp);
      const a = tmp.querySelector('a');
      if (a) a.click(); else toast('Questo rimando non porta a una fonte.', false);
    } catch (e) { toast('Rimando non leggibile: ' + e.message, false); }
    finally { tmp.remove(); }
  }
  document.addEventListener('click', e => {
    if (!(e.metaKey || e.ctrlKey) || !e.target.closest) return;
    const r = e.target.closest('.note-visuale .zv-rimando, .note-visuale .zv-wiki'); if (!r) return;
    const c = [...aperti].find(x => x.el.contains(r) && mostrata(x)); if (!c) return;
    e.preventDefault(); e.stopImmediatePropagation();
    apriRimando(c, r);
  }, true);

  // Il tasto destro su una parola sottolineata: i suggerimenti. Dentro una selezione di prima vince il suo menu, come in Markdown.
  document.addEventListener('contextmenu', e => {
    const n = e.target.closest && e.target.closest('.note-visuale .note-errore-ortografico'); if (!n) return;
    const c = [...aperti].find(x => x.el.contains(n) && mostrata(x));
    if (!c || !c.s.cur || c.cm.getOption('readOnly') || c.sceltaPrima) return;
    const w = c.ad.segnata(n); if (!w) return;
    e.preventDefault(); e.stopImmediatePropagation(); selMenuChiudi(); selBarraChiudi();
    const giro = c.giroOrto;
    AppuntiStrumenti.suggerimenti(n.getBoundingClientRect(), w.testo, {
      attuale: () => stati.has(c.s) && c.giroOrto === giro,
      segui: (chiudi, invalidato) => { c.el.addEventListener('scroll', chiudi); c.alCambio.add(invalidato); return () => { c.el.removeEventListener('scroll', chiudi); c.alCambio.delete(invalidato); }; },
      applica: t => { c.ad.scriviTratto(w.da, w.a, t); c.ad.focus(); },
    });
  }, true);

  /* Il menu della figura è quello di tutte le figure dell'appunto (AppuntiFigureUI.menu, prova a mano
     del 18 novembre: due menu per la stessa figura dicevano cose diverse). Lavora sulla riga della
     figura nel testo, e queste due funzioni gliela danno e gliela ritrovano. */
  document.addEventListener('contextmenu', e => {
    const x = sopraFigura(e); if (!x) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const img = x.f.querySelector('.note-visual img');
    if (img && !x.c.cm.getOption('readOnly')) AppuntiFigureUI.menu(img);
  }, true);
  /** La figura della superficie che contiene `el`, e la riga del testo dove comincia: { s, riga } o null. */
  function figuraRiga(el) {
    const f = el && el.closest && el.closest('.zv-zainoFigura'); if (!f) return null;
    const c = [...aperti].find(x => x.el.contains(f) && mostrata(x));
    if (!c || !c.s.cur || c.cm.getOption('readOnly')) return null;
    const pos = c.ad.posizioneDi(f), b = pos == null ? null : ZainoMarkdownCodec.bloccoDiPosizione(c.sp.mappa, pos);
    return b ? { s: c.s, riga: b.da } : null;
  }
  /** L'immagine della figura che comincia alla riga `riga`, nella superficie di `s` (ridisegnata dopo una modifica). */
  function figuraDiRiga(s, riga) {
    const c = stati.get(s); if (!c || !mostrata(c)) return null;
    for (const f of c.el.querySelectorAll('.zv-zainoFigura')) { const x = figuraRiga(f); if (x && x.riga === riga) return f.querySelector('.note-visual img'); }
    return null;
  }

  // La preferenza: Impostazioni › Zaino › Appunti.
  document.addEventListener('DOMContentLoaded', () => {
    const box = document.getElementById('setAppuntiVisuale'); if (!box) return;
    box.checked = abilitato();
    box.addEventListener('change', () => { imposta(box.checked); toast(box.checked ? 'Scrittura visuale accesa negli appunti.' : 'Scrittura visuale spenta: torna la scrittura in Markdown.', true); });
  });

  window.AppuntiVisuale = { abilitato, imposta, installa, disinstalla, attiva, seleziona, markdownSelezionato, inserisci, statoElenco, elenco, segnoElenco, aggiornaEvidenze, cronologia, cronologiaStato, rifiutaSalvataggio, stato, adotta, figuraRiga, figuraDiRiga };
})();
