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
     · i livelli sono i rientri (spazi o tabulazioni), con la regola di Obsidian e di CommonMark: una voce è FIGLIA
       della voce sopra solo se rientra almeno fino alla colonna del TESTO di quella voce — 2 spazi sotto «- », 3 sotto
       «1. », 4 sotto «10. ». ⚠️ Prima bastava UNO spazio in più: «1. uno / ␠2. due» diventava «1., 1.1» mentre
       Obsidian (e il main di prima) lo leggono piatto, e uno spazio rimasto dopo una cancellazione rompeva un elenco
       (cancelletto del 18 novembre 2026). Il vault si legge uguale in ZAINO e in Obsidian (invariante 1). Tab e
       Maiusc+Tab nell'editor (`rientra`) scrivono proprio quel rientro.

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
  var RIGA = /^([ \t]*)([-*+]|\d+[.)])(?:([ \t]+)(.*))?$/;
  var SEGNO = { pallino: '*', trattino: '+', spunta: '- [ ]' };

  var SPUNTA = /^\[[ xX]\](?:[ \t]+|$)/;

  /** La larghezza del rientro: una tabulazione vale quattro colonne. */
  function larghezza(rientro) { return rientro.replace(/\t/g, '    ').length; }

  /**
   * Una riga come voce d'elenco, o null. `colonna` è la colonna del TESTO della voce (CommonMark): rientro + segno + gli
   * spazi dopo il segno (da 1 a 4; con più di 4, o senza testo, conta 1). Una voce sotto è figlia se rientra almeno fin lì.
   * @returns {{rientro:string,larghezza:number,colonna:number,tipo:'ul'|'ol',segno:string,tipoSegno:'pallino'|'trattino'|null,numero:number|null,testo:string}|null}
   */
  function leggi(riga) {
    var m = RIGA.exec(String(riga == null ? '' : riga));
    if (!m) return null;
    var num = /^\d/.test(m[2]), w = larghezza(m[1]), dopo = m[3] ? larghezza(m[3]) : 0;
    return {
      rientro: m[1], larghezza: w, colonna: w + m[2].length + (m[4] && dopo <= 4 ? dopo : 1),
      tipo: num ? 'ol' : 'ul', segno: m[2],
      tipoSegno: num ? null : (SPUNTA.test(m[4] || '') ? 'spunta' : m[2] === '+' ? 'trattino' : 'pallino'),
      numero: num ? parseInt(m[2], 10) : null, testo: m[4] || ''
    };
  }

  /**
   * Il livello di ogni voce di un gruppo (0 = primo livello). Si tiene la pila delle voci aperte: una voce chiude quelle
   * la cui colonna del testo non raggiunge, e il suo livello è quante ne restano aperte sopra di lei. Così un salto di
   * più livelli vale un livello solo, e UNO spazio non basta a fare una figlia.
   * @param {Array<{larghezza:number,colonna:number}>} voci  quelle di `leggi`
   * @returns {number[]}
   */
  function livelli(voci) {
    var pila = [];
    return voci.map(function (v) {
      while (pila.length && v.larghezza < pila[pila.length - 1]) pila.pop();
      var livello = pila.length;
      pila.push(v.colonna);
      return livello;
    });
  }

  /** Che cosa sono le righe da `da` a `a` (comprese): 'ul', 'ol', 'misto' (di più cose) o null (nessun elenco). */
  function tipoDi(righe, da, a) {
    var tipi = {}, n = 0, altro = false;
    for (var i = da; i <= a; i++) {
      var r = righe[i];
      if (r == null || !String(r).trim()) continue;
      var v = leggi(r);
      if (!v) { altro = true; continue; }
      tipi[v.tipoSegno === 'spunta' ? 'spunta' : v.tipo] = true; n++;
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
    var out = righe.slice(), pila = [], cont = [];
    for (var i = da; i <= a; i++) {
      var v = leggi(out[i]);
      if (!v) { pila = []; cont = []; continue; }
      while (pila.length && v.larghezza < pila[pila.length - 1]) pila.pop();
      var livello = pila.length;
      cont.length = livello + 1; // i conteggi dei livelli più interni si chiudono con la loro madre
      if (v.tipo === 'ol') {
        cont[livello] = (cont[livello] || 0) + 1;
        out[i] = v.rientro + cont[livello] + '. ' + v.testo;
        v = leggi(out[i]); // «9.» che diventa «10.» sposta la colonna del testo
      } else { cont[livello] = 0; }
      pila.push(v.colonna);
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
    var scelto = tipo === 'spunta' ? SEGNO.spunta : SEGNO[segno || (segnoDi(out, da, a) === 'trattino' ? 'trattino' : 'pallino')];
    for (var i = da; i <= a; i++) {
      var r = out[i];
      if (r == null || !String(r).trim()) continue;
      var v = leggi(r), rientro = v ? v.rientro : (/^[ \t]*/.exec(r)[0]), testo = v ? v.testo : r.slice(rientro.length);
      if (v && v.tipoSegno === 'spunta') testo = testo.replace(SPUNTA, '');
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
   * nuovo; i livelli sono quelli di `livelli` (figlia solo fino alla colonna del testo della voce sopra).
   */
  function albero(righe) {
    var voci = [];
    righe.forEach(function (r) { var v = leggi(r); if (v) voci.push(v); });
    var liv = livelli(voci);
    function costruisci(i, livello) {
      var liste = [], lista = null;
      while (i < voci.length && liv[i] >= livello) {
        var v = voci[i], segno = v.tipo === 'ul' ? v.tipoSegno : null;
        if (!lista || lista.tipo !== v.tipo || lista.segno !== segno) {
          lista = { tipo: v.tipo, segno: segno, inizio: v.tipo === 'ol' ? v.numero : null, voci: [] };
          liste.push(lista);
        }
        var voce = { testo: v.testo, figli: [] };
        lista.voci.push(voce);
        i++;
        if (i < voci.length && liv[i] > livello) {
          var r = costruisci(i, liv[i]);
          voce.figli = r.liste; i = r.i;
        }
      }
      return { liste: liste, i: i };
    }
    return costruisci(0, 0).liste;
  }

  /**
   * Tab (verso 1) e Maiusc+Tab (verso -1) sulle voci `da`–`a`: con Tab la voce diventa FIGLIA della sorella sopra e rientra
   * fino alla colonna del testo di quella (3 spazi sotto «1. », 2 sotto «- »), con Maiusc+Tab torna al rientro della madre.
   * Le figlie delle voci spostate le seguono, con lo stesso scarto: la struttura sotto non cambia. Senza una sorella sopra
   * (la prima voce) Tab non annida; al primo livello Maiusc+Tab non fa niente.
   * ⚠️ Prima Tab era quello di EasyMDE, due spazi sempre: sotto «1. » non bastano più a fare una figlia.
   * @returns {string[]|null} le righe nuove; null se fra `da` e `a` non c'è una voce (allora decide l'editor)
   */
  function rientra(righe, da, a, verso) {
    var primo = -1;
    for (var i = da; i <= a; i++) if (leggi(righe[i])) { primo = i; break; }
    if (primo < 0) return null;
    var b = blocco(righe, primo), voci = [];
    for (var j = b.da; j <= b.a; j++) voci.push(leggi(righe[j]));
    var liv = livelli(voci), k = primo - b.da, lv = liv[k], meta = null;
    for (var h = k - 1; h >= 0; h--) {
      if (verso > 0 ? liv[h] < lv : liv[h] < lv - 1) break;
      if (liv[h] === (verso > 0 ? lv : lv - 1)) { meta = verso > 0 ? voci[h].colonna : voci[h].larghezza; break; }
    }
    var out = righe.slice();
    if (meta == null) {
      if (verso > 0 || !voci[k].larghezza) return out;
      meta = 0; // al primo livello ma rientrata (una voce «orfana»): torna al margine
    }
    var scarto = meta - voci[k].larghezza, fine = Math.min(a, b.a);
    while (fine < b.a && liv[fine + 1 - b.da] > lv) fine++; // le figlie seguono la madre
    for (var r = primo; r <= fine; r++) {
      var v = leggi(out[r]);
      if (!v) continue;
      out[r] = ' '.repeat(Math.max(0, v.larghezza + scarto)) + out[r].slice(v.rientro.length);
    }
    return out;
  }

  /** L'HTML di un gruppo di righe-voce. `inline(testo)` rende il markdown in linea (già con l'escape). */
  function html(righe, inline) {
    /* ⚠️ Il numero di partenza vale solo per l'elenco di PRIMO livello. Sotto una voce si riparte SEMPRE da 1: i numeri scritti
       nel file (2, 3, 4… che «Invio» continua a proporre anche dopo un rientro) non devono diventare «1.2.3.4». */
    function lista(l, annidato) {
      var tag = l.tipo;
      var attr = tag === 'ul' ? (l.segno === 'trattino' ? ' class="el-trattino"' : l.segno === 'spunta' ? ' class="el-spunta"' : '')
        : (!annidato && l.inizio !== 1 ? ' start="' + l.inizio + '" style="--inizio:' + l.inizio + '"' : '');
      return '<' + tag + attr + '>' + l.voci.map(function (v) {
        return '<li>' + inline(l.segno === 'spunta' ? v.testo.replace(SPUNTA, '') : v.testo) + v.figli.map(function (f) { return lista(f, true); }).join('') + '</li>';
      }).join('') + '</' + tag + '>';
    }
    return albero(righe).map(function (l) { return lista(l, false); }).join('');
  }

  return { leggi: leggi, livelli: livelli, rientra: rientra, tipoDi: tipoDi, segnoDi: segnoDi, blocco: blocco, rinumera: rinumera, applica: applica, cambiaSegno: cambiaSegno, albero: albero, html: html, SEGNO: SEGNO };
}));
