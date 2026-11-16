/* ============================================================================
   fonti/barra-copia.js — copiare una barra delle Fonti senza perdere «Documenti ▾»
   ============================================================================
   La seconda Fonte nasce clonando la barra della prima (fonti/seconda-ui.js), e le
   Fonti dei banchi 3–9 clonando il pannello della seconda (fonti/multipli.js).

   ⚠️ La copia dava per scontato che il selettore del documento fosse ancora DENTRO
   la barra. Ma il banco lo porta nella testata del blocco (`bancoAggiornaDocumenti`),
   lasciando al suo posto un commento (`_bancoPosto`), e può farlo PRIMA che gli
   script in coda al monolite abbiano girato: il primo disegno del banco parte da
   una risposta asincrona, e il parser intanto è fermo a caricare uno script alla
   volta. È una gara, non un ordine. Quando la vinceva il banco la seconda Fonte
   nasceva senza selettore e `multipli.js` moriva al banco 3 con «Cannot read
   properties of null (reading 'classList')»: niente Fonti nei banchi 3–9, e
   nessun messaggio a schermo. Misurato il 16 novembre 2026 sul primo avvio di un
   profilo nuovo; dopo una ricarica la gara la vinceva il parser e tutto andava.

   Qui la copia non dipende più da chi arriva prima: se il selettore è fuori dal
   modello, se ne mette una copia dove il banco ha lasciato il segnaposto.

   Funzione pura sul DOM che le si passa: si prova in Node con `test/fonti-barra-copia.js`.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FontiBarraCopia = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** La strada da `radice` a `nodo`, come indici fra i figli; null se `nodo` non sta sotto `radice`. */
  function percorso(radice, nodo) {
    const p = [];
    for (let n = nodo; n !== radice; n = n.parentNode) {
      if (!n || !n.parentNode) return null;
      p.unshift(Array.prototype.indexOf.call(n.parentNode.childNodes, n));
    }
    return p;
  }
  function segui(radice, p) {
    let n = radice;
    for (const i of p) n = n && n.childNodes[i];
    return n || null;
  }

  /**
   * @param modello    la barra o il pannello da copiare
   * @param selettore  il nodo che il banco può aver spostato nella testata (o null se non esiste)
   * @param rinomina   id del modello → id della copia
   * ⚠️ Un selettore fuori posto di cui non si trova il segnaposto è un errore dichiarato:
   * una barra senza «Documenti ▾» non è uno stato da cui proseguire in silenzio.
   */
  function copia(modello, selettore, rinomina) {
    const out = modello.cloneNode(true);
    if (selettore && !modello.contains(selettore)) {
      const p = selettore._bancoPosto ? percorso(modello, selettore._bancoPosto) : null;
      const qui = p && segui(out, p);
      if (!qui) throw Error('Il selettore del documento è fuori dalla barra e il suo posto non si trova: la copia nascerebbe senza.');
      const c = selettore.cloneNode(true);
      c.classList.remove('bselettore');   // la classe dice «sto nella testata»: la copia no
      qui.replaceWith(c);
    }
    out.querySelectorAll('[id]').forEach(function (e) { e.id = rinomina(e.id); });
    return out;
  }

  return { copia, percorso, segui };
}));
