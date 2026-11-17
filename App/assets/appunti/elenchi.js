/* ============================================================================
   appunti/elenchi.js — gli elenchi di un appunto, puri: righe in, righe (o HTML) fuori
   ============================================================================
   Una logica, un file (invariante 5): lo usano il parser (`lettura/capitolo.js`, per
   disegnare gli elenchi annidati dell'appunto) e la barra dell'editor (`appunti/strumenti-ui.js`,
   il bottone «Elenchi» e la tendina del segno). Niente DOM, niente CodeMirror: si passano le righe.

   COME SI SCRIVE UN ELENCO NEL FILE (leggibile anche in Obsidian)
     · puntato «pallino»   `* voce`   — il segno che la barra scriveva già, e che vale anche `-`
     · puntato «trattino»  `+ voce`   — ⚠️ è la scelta che NON cambia gli appunti di prima: `-` e `*`
                                         sono già pallini ovunque, e riassegnare `-` ai trattini
                                         avrebbe cambiato in silenzio la resa di ogni appunto scritto a mano
     · numerato            `1. voce`  — il numero si riscrive per livello (1, 2, 3 …), la resa lo compone coi livelli
     · i livelli sono i rientri (spazi o tabulazioni): più rientrata = figlia della voce sopra.

   COME SI DISEGNA (la resa sta nei CSS, qui si decide solo il markup)
     · `<ul>` pallino · `<ul class="el-trattino">` · `<ol>` (e `style="--inizio:N"` se non parte da 1)
     · il pallino cambia a ogni livello (pieno, vuoto a bordo spesso, vuoto a bordo fine); il numero dei
       livelli si compone con un punto (1, 1.1, 1.2, 2 …): `appunti/elenchi.css`.
   ============================================================================ */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AppuntiElenchi = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ⚠️ Una voce VUOTA è una voce: «3. » o «3.» appena battuto Invio. Prima la riga non contava come elenco e l'anteprima
     saltava il numero (e con lui il punto): chi sta scrivendo vede la voce che ha davanti. */
  var RIGA = /^([ \t]*)([-*+]|\d+[.)])(?:[ \t]+(.*))?$/;
  var SEGNO = { pallino: '*', trattino: '+' };

  /** La larghezza del rientro: una tabulazione vale quattro colonne. */
  function larghezza(rientro) { return rientro.replace(/\t/g, '    ').length; }

  /**
   * Una riga come voce d'elenco, o null.
   * @returns {{rientro:string,larghezza:number,tipo:'ul'|'ol',segno:string,tipoSegno:'pallino'|'trattino'|null,numero:number|null,testo:string}|null}
   */
  function leggi(riga) {
    var m = RIGA.exec(String(riga == null ? '' : riga));
    if (!m) return null;
    var num = /^\d/.test(m[2]);
    return {
      rientro: m[1], larghezza: larghezza(m[1]), tipo: num ? 'ol' : 'ul', segno: m[2],
      tipoSegno: num ? null : (m[2] === '+' ? 'trattino' : 'pallino'),
      numero: num ? parseInt(m[2], 10) : null, testo: m[3] || ''
    };
  }

  /** Che cosa sono le righe da `da` a `a` (comprese): 'ul', 'ol', 'misto' (di più cose) o null (nessun elenco). */
  function tipoDi(righe, da, a) {
    var tipi = {}, n = 0, altro = false;
    for (var i = da; i <= a; i++) {
      var r = righe[i];
      if (r == null || !String(r).trim()) continue;
      var v = leggi(r);
      if (!v) { altro = true; continue; }
      tipi[v.tipo] = true; n++;
    }
    if (!n) return null;
    var chiavi = Object.keys(tipi);
    if (altro || chiavi.length > 1) return 'misto';
    return chiavi[0];
  }

  /** Il segno che le voci puntate di `da`–`a` portano: 'pallino', 'trattino' o null (nessuna voce puntata). */
  function segnoDi(righe, da, a) {
    for (var i = da; i <= a; i++) { var v = leggi(righe[i]); if (v && v.tipo === 'ul') return v.tipoSegno; }
    return null;
  }

  /** L'elenco intero che contiene la riga: le righe contigue che sono voci. */
  function blocco(righe, linea) {
    if (!leggi(righe[linea])) return null;
    var da = linea, a = linea;
    while (da > 0 && leggi(righe[da - 1])) da--;
    while (a < righe.length - 1 && leggi(righe[a + 1])) a++;
    return { da: da, a: a };
  }

  /**
   * Riscrive i numeri delle voci numerate di `da`–`a`, un conteggio per livello: 1, 2, 3 … e si riparte da 1 sotto
   * ogni voce madre. Le altre righe passano com'erano.
   */
  function rinumera(righe, da, a) {
    var out = righe.slice(), pila = [], cont = {};
    for (var i = da; i <= a; i++) {
      var v = leggi(out[i]);
      if (!v) { pila = []; cont = {}; continue; }
      while (pila.length && v.larghezza < pila[pila.length - 1]) { delete cont[pila.pop()]; }
      if (!pila.length || v.larghezza > pila[pila.length - 1]) pila.push(v.larghezza);
      if (v.tipo === 'ol') {
        cont[v.larghezza] = (cont[v.larghezza] || 0) + 1;
        out[i] = v.rientro + cont[v.larghezza] + '. ' + v.testo;
      } else { delete cont[v.larghezza]; }
    }
    return out;
  }

  /**
   * Applica un tipo d'elenco alle righe `da`–`a`. Se sono GIÀ tutte di quel tipo, lo toglie (come i bottoni di prima);
   * altrimenti le fa tutte di quel tipo: voce → cambia segno, testo → diventa voce; il rientro resta. Le righe vuote no.
   * @param {string[]} righe
   * @param {number} da
   * @param {number} a
   * @param {'ul'|'ol'} tipo
   * @param {'pallino'|'trattino'} [segno]  per 'ul'; il segno già scelto, se le righe sono già puntate, si conserva
   * @returns {string[]} le righe nuove (le vecchie non si toccano)
   */
  function applica(righe, da, a, tipo, segno) {
    var out = righe.slice(), toglie = tipoDi(out, da, a) === tipo;
    var scelto = SEGNO[segno || segnoDi(out, da, a) || 'pallino'];
    for (var i = da; i <= a; i++) {
      var r = out[i];
      if (r == null || !String(r).trim()) continue;
      var v = leggi(r), rientro = v ? v.rientro : (/^[ \t]*/.exec(r)[0]), testo = v ? v.testo : r.slice(rientro.length);
      if (toglie) { out[i] = rientro + testo; continue; }
      out[i] = rientro + (tipo === 'ol' ? '1.' : scelto) + ' ' + testo;
    }
    var primo = blocco(out, da), ultimo = blocco(out, a);
    if (tipo === 'ol' && !toglie && primo) out = rinumera(out, primo.da, ultimo ? ultimo.a : a);
    return out;
  }

  /** Cambia il segno di TUTTE le voci puntate dell'elenco che contiene la riga (anche quelle dei livelli più interni). */
  function cambiaSegno(righe, linea, segno) {
    var b = blocco(righe, linea), out = righe.slice();
    if (!b) return out;
    for (var i = b.da; i <= b.a; i++) {
      var v = leggi(out[i]);
      if (v && v.tipo === 'ul') out[i] = v.rientro + SEGNO[segno] + ' ' + v.testo;
    }
    return out;
  }

  /**
   * L'albero degli elenchi di un gruppo di righe-voce (tutte devono essere voci). Ogni elenco: {tipo, segno, inizio, voci}
   * e ogni voce: {testo, figli:[elenchi]}. Un cambio di tipo (o di segno, nei puntati) allo stesso livello apre un elenco
   * nuovo; più rientro = figlia della voce sopra; un salto di più livelli vale un livello solo.
   */
  function albero(righe) {
    var voci = [];
    righe.forEach(function (r) { var v = leggi(r); if (v) voci.push(v); });
    var pila = [], livelli = voci.map(function (v) {
      while (pila.length && v.larghezza < pila[pila.length - 1]) pila.pop();
      if (!pila.length || v.larghezza > pila[pila.length - 1]) pila.push(v.larghezza);
      return pila.length - 1;
    });
    function costruisci(i, livello) {
      var liste = [], lista = null;
      while (i < voci.length && livelli[i] >= livello) {
        if (livelli[i] > livello) { // figlio senza padre al livello giusto: lo si tratta come voce di questo livello
          livelli[i] = livello;
        }
        var v = voci[i], segno = v.tipo === 'ul' ? v.tipoSegno : null;
        if (!lista || lista.tipo !== v.tipo || lista.segno !== segno) {
          lista = { tipo: v.tipo, segno: segno, inizio: v.tipo === 'ol' ? v.numero : null, voci: [] };
          liste.push(lista);
        }
        var voce = { testo: v.testo, figli: [] };
        lista.voci.push(voce);
        i++;
        if (i < voci.length && livelli[i] > livello) {
          var r = costruisci(i, livelli[i]);
          voce.figli = r.liste; i = r.i;
        }
      }
      return { liste: liste, i: i };
    }
    return costruisci(0, 0).liste;
  }

  /** L'HTML di un gruppo di righe-voce. `inline(testo)` rende il markdown in linea (già con l'escape). */
  function html(righe, inline) {
    /* ⚠️ Il numero di partenza vale solo per l'elenco di PRIMO livello. Sotto una voce si riparte SEMPRE da 1: i numeri scritti
       nel file (2, 3, 4… che «Invio» continua a proporre anche dopo un rientro) non devono diventare «1.2.3.4». */
    function lista(l, annidato) {
      var tag = l.tipo;
      var attr = tag === 'ul' ? (l.segno === 'trattino' ? ' class="el-trattino"' : '')
        : (!annidato && l.inizio !== 1 ? ' start="' + l.inizio + '" style="--inizio:' + l.inizio + '"' : '');
      return '<' + tag + attr + '>' + l.voci.map(function (v) {
        return '<li>' + inline(v.testo) + v.figli.map(function (f) { return lista(f, true); }).join('') + '</li>';
      }).join('') + '</' + tag + '>';
    }
    return albero(righe).map(function (l) { return lista(l, false); }).join('');
  }

  return { leggi: leggi, tipoDi: tipoDi, segnoDi: segnoDi, blocco: blocco, rinumera: rinumera, applica: applica, cambiaSegno: cambiaSegno, albero: albero, html: html, SEGNO: SEGNO };
}));
