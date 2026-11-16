/* ============================================================================
   appunti/segmenti.js — dove comincia e dove finisce un blocco di un appunto
   ============================================================================
   È la regola con cui renderNoteMd divide un appunto in blocchi (`.mdb[data-da]
   [data-a]`), estratta dal monolite perché la condividano l'anteprima e il codec
   dell'editor nuovo (appunti/codec.js). Due divisioni diverse vorrebbero dire che
   cliccare un blocco del foglio A4 apre righe diverse da quelle che il codec
   riscrive: la regola deve essere UNA (invariante 5).

   I segmenti, nell'ordine, con le righe `da`/`a` comprese:
     vuote           una corsa di righe vuote (renderNoteMd le conta: è bianco voluto)
     figura          un'immagine figura e il suo commento zaino-figura (AppuntiFigure)
     errore-figura   una figura che AppuntiFigure non sa leggere
     tabella         una zaino-tabella o una tabella a barre (AppuntiTabelle)
     errore-tabella  una tabella illeggibile: tre righe, come ha sempre fatto la resa
     callout         `> [!tipo] titolo` e il suo corpo, fino al riquadro dopo
     blocco          righe piene di seguito, fino a una vuota, a un riquadro o a una figura

   ⚠️ Una sola differenza voluta da renderNoteMd di prima: una riga che comincia con
   «> [!» senza essere un riquadro valido («> [!nota2]», «> [!]») non era consumata
   da nessun ramo, e il ciclo restava fermo su di lei per sempre — l'anteprima si
   bloccava. Ora apre un blocco come qualunque altra riga.

   Funzione pura: le si passa ciò che non può leggere (le figure, le tabelle).
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AppuntiSegmenti = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CALLOUT = /^>\s*\[!([A-Za-zàèéìòù-]+)\]\s*(.*)$/;
  const QUASI_CALLOUT = /^>\s*\[!/;
  /* ⚠️ Una riga vuota NON è una riga con lo spazio insecabile: U+00A0 è il bianco
     visibile che si scrive con ⌥+Spazio, e la resa lo disegna (era `vuota()` nel monolite). */
  function vuota(l) { return !String(l).replace(/[ \t\r]+/g, '').length; }

  /**
   * @param {string[]} lines  le righe dell'appunto (già normalizzate per la resa, se serve)
   * @param {{leggiFigura?:Function, inizioFigura?:Function, leggiTabella?:Function}} dip
   */
  function segmenta(lines, dip) {
    dip = dip || {};
    const out = [];
    let i = 0;
    while (i < lines.length) {
      if (vuota(lines[i])) {
        const da = i; while (i < lines.length && vuota(lines[i])) i++;
        out.push({ tipo: 'vuote', da, a: i - 1, n: i - da });
        continue;
      }
      if (dip.leggiFigura) {
        let figura = null, errore = null;
        try { figura = dip.leggiFigura(lines, i); } catch (e) { errore = e; }
        if (errore) { out.push({ tipo: 'errore-figura', da: i, a: i, messaggio: errore.message }); i++; continue; }
        if (figura) { out.push({ tipo: 'figura', da: i, a: figura.fine, figura }); i = figura.fine + 1; continue; }
      }
      if (dip.leggiTabella) {
        let tab = null, errore = null;
        try { tab = dip.leggiTabella(lines, i); } catch (e) { errore = e; }
        if (errore) { out.push({ tipo: 'errore-tabella', da: i, a: i + 2, messaggio: errore.message }); i += 3; continue; }
        if (tab) { out.push({ tipo: 'tabella', da: i, a: tab.fine, tabella: tab.tabella }); i = tab.fine + 1; continue; }
      }
      const m = CALLOUT.exec(lines[i]);
      if (m) {
        // Il corpo finisce anche dove comincia un ALTRO riquadro: due riquadri attaccati restano due.
        const da = i, corpo = []; i++;
        while (i < lines.length && /^>/.test(lines[i]) && !QUASI_CALLOUT.test(lines[i])) { corpo.push(lines[i].replace(/^>\s?/, '')); i++; }
        out.push({ tipo: 'callout', da, a: i - 1, k: m[1], titolo: m[2] || '', corpo });
        continue;
      }
      const inizio = i, righe = [];
      while (i < lines.length && !vuota(lines[i]) &&
             (i === inizio || (!QUASI_CALLOUT.test(lines[i]) && !(dip.inizioFigura && dip.inizioFigura(lines[i]))))) {
        righe.push(lines[i]); i++;
      }
      out.push({ tipo: 'blocco', da: inizio, a: i - 1, righe });
    }
    return out;
  }

  return { segmenta, vuota };
}));
