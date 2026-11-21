'use strict';
/* Gli elenchi dell'appunto (richieste dell'utente, 17 novembre 2026): un bottone solo per puntato e numerato, il segno
   (pallino o trattino) che si sceglie, i livelli che cambiano pallino, i numeri che si compongono (1, 1.1, 1.2, 2…).
   Qui si prova la LOGICA (appunti/elenchi.js e la resa nel parser); alla prova sull'app resta il cablaggio. */
const assert = require('node:assert/strict');
const E = require('../App/assets/appunti/elenchi.js');
const C = require('../App/assets/lettura/capitolo.js').crea({});

// Lettura di una riga.
assert.deepEqual(E.leggi('  * voce'), { rientro: '  ', larghezza: 2, colonna: 4, tipo: 'ul', segno: '*', tipoSegno: 'pallino', numero: null, testo: 'voce' });
assert.equal(E.leggi('- voce').tipoSegno, 'pallino', '«-» è un pallino, come prima: gli appunti scritti a mano non cambiano');
assert.equal(E.leggi('+ voce').tipoSegno, 'trattino');
assert.equal(E.leggi('3. voce').numero, 3);
assert.equal(E.leggi('---'), null);
assert.equal(E.leggi('***'), null);
assert.equal(E.leggi('testo'), null);
assert.equal(E.leggi('\t- figlia').larghezza, 4, 'una tabulazione vale quattro colonne');

// Che cosa sono le righe.
assert.equal(E.tipoDi(['* a', '* b'], 0, 1), 'ul');
assert.equal(E.tipoDi(['1. a', '', '2. b'], 0, 2), 'ol', 'le righe vuote non contano');
assert.equal(E.tipoDi(['* a', '1. b'], 0, 1), 'misto');
assert.equal(E.tipoDi(['* a', 'testo'], 0, 1), 'misto');
assert.equal(E.tipoDi(['testo', 'altro'], 0, 1), null);
assert.equal(E.segnoDi(['1. a', '+ b'], 0, 1), 'trattino');

// Applicare e togliere: i due bottoni di prima, adesso scelte dello stesso bottone.
assert.deepEqual(E.applica(['uno', 'due'], 0, 1, 'ul'), ['* uno', '* due'], 'il pallino è il segno di prima');
assert.deepEqual(E.applica(['uno', 'due'], 0, 1, 'ul', 'trattino'), ['+ uno', '+ due']);
assert.deepEqual(E.applica(['* uno', '* due'], 0, 1, 'ul'), ['uno', 'due'], 'già puntato: si toglie');
assert.deepEqual(E.applica(['uno', 'due'], 0, 1, 'ol'), ['1. uno', '2. due'], 'il numerato si numera');
assert.deepEqual(E.applica(['1. uno', '2. due'], 0, 1, 'ol'), ['uno', 'due']);
assert.deepEqual(E.applica(['* uno', '* due'], 0, 1, 'ol'), ['1. uno', '2. due'], 'da puntato a numerato');
assert.deepEqual(E.applica(['1. uno', '2. due'], 0, 1, 'ul'), ['* uno', '* due'], 'da numerato a puntato');
assert.deepEqual(E.applica(['+ uno', 'due'], 0, 1, 'ul'), ['+ uno', '+ due'], 'se una voce ha già il trattino, il segno già scelto resta');
assert.deepEqual(E.applica(['  uno', '', '  due'], 0, 2, 'ul'), ['  * uno', '', '  * due'], 'il rientro resta, le righe vuote no');
const orig = ['uno']; E.applica(orig, 0, 0, 'ul'); assert.deepEqual(orig, ['uno'], 'le righe passate non si toccano');

// Numeri per livello.
assert.deepEqual(E.rinumera(['1. a', '1. b', '   1. c', '   1. d', '1. e'], 0, 4), ['1. a', '2. b', '   1. c', '   2. d', '3. e']);
assert.deepEqual(E.rinumera(['5. a', '   9. b', '5. c', '   9. d'], 0, 3), ['1. a', '   1. b', '2. c', '   1. d'], 'sotto ogni madre si riparte da 1');
assert.deepEqual(E.rinumera(['1. a', ' 1. b', '1. c'], 0, 2), ['1. a', ' 2. b', '3. c'], 'uno spazio non fa un livello: si conta di seguito');

// Il segno si cambia in tutto l'elenco, anche nei livelli interni, ma non nei numerati.
assert.deepEqual(E.cambiaSegno(['* a', '  * b', '    * c', 'testo'], 1, 'trattino'), ['+ a', '  + b', '    + c', 'testo']);
assert.deepEqual(E.cambiaSegno(['* a', '  1. b'], 0, 'trattino'), ['+ a', '  1. b']);
assert.deepEqual(E.cambiaSegno(['* a', '  * b'], 0, 'pallino'), ['* a', '  * b']);
assert.deepEqual(E.blocco(['x', '* a', '  * b', '', '* c'], 2), { da: 1, a: 2 });
assert.equal(E.blocco(['x'], 0), null);

// L'HTML: elenchi annidati, il segno, il numero di partenza.
const inl = (t) => t;
assert.equal(E.html(['* a', '* b'], inl), '<ul><li>a</li><li>b</li></ul>', 'un elenco piatto resta quello di prima, byte per byte');
assert.equal(E.html(['+ a', '+ b'], inl), '<ul class="el-trattino"><li>a</li><li>b</li></ul>');
assert.equal(E.html(['1. a', '2. b'], inl), '<ol><li>a</li><li>b</li></ol>');
assert.equal(E.html(['3. a', '4. b'], inl), '<ol start="3" style="--inizio:3"><li>a</li><li>b</li></ol>');
assert.equal(E.html(['* a', '  * b', '  * c', '* d'], inl), '<ul><li>a<ul><li>b</li><li>c</li></ul></li><li>d</li></ul>', 'più rientro = figlia');
assert.equal(E.html(['1. a', '   1. b', '   2. c', '2. d'], inl), '<ol><li>a<ol><li>b</li><li>c</li></ol></li><li>d</li></ol>');
assert.equal(E.html(['* a', '1. b'], inl), '<ul><li>a</li></ul><ol><li>b</li></ol>', 'cambio di tipo allo stesso livello: due elenchi, come prima');
assert.equal(E.html(['* a', '    * b', '        * c', '* d'], inl), '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul>', 'rientri da quattro colonne');
assert.equal(E.html(['* a', '\t* b'], inl), '<ul><li>a<ul><li>b</li></ul></li></ul>', 'la tabulazione fa un livello');
assert.equal(E.html(['* a', '  1. b'], inl), '<ul><li>a<ol><li>b</li></ol></li></ul>', 'un numerato dentro un puntato');

// Il parser degli appunti usa lo stesso modulo: annida, riconosce il trattino; i CAPITOLI non cambiano.
const app = (md) => C.mdToHtml(md, true), cap = (md) => C.mdToHtml(md, false);
assert.equal(app('* a\n  * b\n* c'), '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>');
assert.equal(app('+ a\n+ b'), '<ul class="el-trattino"><li>a</li><li>b</li></ul>');
assert.equal(app('1. a\n   1. b'), '<ol><li>a<ol><li>b</li></ol></li></ol>');
assert.equal(app('- a\n- b'), '<ul><li>a</li><li>b</li></ul>');
assert.equal(cap('- a\n  - b'), '<ul><li>a</li><li>b</li></ul>', 'un capitolo generato resta piatto: la resa di file già scritti non cambia');
assert(!/el-trattino/.test(cap('+ a')), 'nei capitoli «+» non è un segno d\'elenco');
// Voci VUOTE: appena battuto Invio la voce c'è, anche senza testo (prima la riga non era un elenco e il numero saltava).
assert.deepEqual(E.leggi('3. ').testo, '');assert.equal(E.leggi('3.').tipo, 'ol');assert.equal(E.leggi('3.').testo, '');assert.equal(E.leggi('  *').tipo, 'ul');
assert.equal(E.leggi('---'), null, 'la linea orizzontale non è una voce vuota');
assert.equal(app('1. a\n2.\n3. c'), '<ol><li>a</li><li></li><li>c</li></ol>', 'la voce vuota resta nell\'elenco');
assert.equal(app('* a\n*\n* c'), '<ul><li>a</li><li></li><li>c</li></ul>');
// Il numero di partenza vale solo al primo livello; sotto si riparte da 1 (i numeri scritti nel file — 2, 3, 4… — non contano).
assert.equal(app('1. ewrwe\n   2. erewrwer\n      3. dftrter\n         4. wtrtewrtw\n5. dsgffgdsfg'),
  '<ol><li>ewrwe<ol><li>erewrwer<ol><li>dftrter<ol><li>wtrtewrtw</li></ol></li></ol></li></ol></li><li>dsgffgdsfg</li></ol>', 'nessun start sotto il primo livello');
assert.equal(app('3. a\n   5. b'), '<ol start="3" style="--inizio:3"><li>a<ol><li>b</li></ol></li></ol>', 'il primo livello può partire da 3');

/* ⚠️ I RIENTRI COME OBSIDIAN E COMMONMARK (cancelletto del 18 novembre 2026): una voce è figlia solo se rientra almeno fino
   alla colonna del TESTO della voce sopra — 2 spazi sotto «- », 3 sotto «1. », 4 sotto «10. ». Prima bastava UNO spazio:
   «1. uno / ␠2. due / 3. tre» diventava «1., 1.1, 2.» mentre Obsidian e il main di prima lo leggono piatto; uno spazio
   rimasto dopo una cancellazione basta a far «perdere la formattazione» a un elenco numerato. */
assert.equal(E.html(['1. uno', ' 2. due', '3. tre'], inl), '<ol><li>uno</li><li>due</li><li>tre</li></ol>', 'uno spazio: l’elenco resta piatto');
assert.equal(app('1. uno\n 2. due\n3. tre'), '<ol><li>uno</li><li>due</li><li>tre</li></ol>', 'anche nell’anteprima dell’appunto');
assert.equal(E.html(['* a', ' * b'], inl), '<ul><li>a</li><li>b</li></ul>', 'uno spazio sotto «* »: piatto');
assert.equal(E.html(['* a', '  * b'], inl), '<ul><li>a<ul><li>b</li></ul></li></ul>', 'due sotto «* »: figlia');
assert.equal(E.html(['1. a', '  1. b'], inl), '<ol><li>a</li><li>b</li></ol>', 'due spazi sotto «1. » non bastano');
assert.equal(E.html(['1. a', '   1. b'], inl), '<ol><li>a<ol><li>b</li></ol></li></ol>', 'tre sì');
assert.equal(E.html(['10. a', '   1. b'], inl), '<ol start="10" style="--inizio:10"><li>a</li><li>b</li></ol>', 'sotto «10. » tre non bastano');
assert.equal(E.html(['10. a', '    1. b'], inl), '<ol start="10" style="--inizio:10"><li>a<ol><li>b</li></ol></li></ol>', 'quattro sì');
assert.equal(E.html(['1. a', '\t1. b'], inl), '<ol><li>a<ol><li>b</li></ol></li></ol>', 'la tabulazione (quattro colonne) basta anche sotto un numero');
assert.equal(E.html(['* a', '  1. b'], inl), '<ul><li>a<ol><li>b</li></ol></li></ul>', 'segni misti: un numerato dentro un puntato');
assert.equal(E.html(['1. a', '  * b'], inl), '<ol><li>a</li></ol><ul><li>b</li></ul>', 'segni misti: un puntato a due spazi NON sta dentro «1. »');
assert.equal(E.html(['1. a', '   * b'], inl), '<ol><li>a<ul><li>b</li></ul></li></ol>');
assert.equal(E.html(['-   a', '  - b'], inl), '<ul><li>a</li><li>b</li></ul>', 'la colonna del testo conta gli spazi dopo il segno');
assert.equal(E.html(['* a', '  * b', '    * c', ' * d'], inl), '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul>', 'tornare indietro chiude tutti i livelli non raggiunti');
assert.equal(E.html(['* a', '    * b', '  * c'], inl), '<ul><li>a<ul><li>b</li><li>c</li></ul></li></ul>', 'sorelle con rientri diversi');
assert.deepEqual(E.livelli(['1. a', ' 2. b', '   3. c', '      4. d', '5. e'].map(E.leggi)), [0, 0, 0, 1, 0], '« 2. b» chiude «1. a» e apre la sua colonna (4): «   3. c» non la raggiunge');

// Tab e Maiusc+Tab nell'editor scrivono proprio il rientro che fa una figlia (prima: due spazi sempre, quelli di EasyMDE).
assert.deepEqual(E.rientra(['1. a', '2. b'], 1, 1, 1), ['1. a', '   2. b'], 'Tab sotto «1. »: tre spazi');
assert.deepEqual(E.rientra(['10. a', '11. b'], 1, 1, 1), ['10. a', '    11. b'], 'sotto «10. »: quattro');
assert.deepEqual(E.rientra(['* a', '* b'], 1, 1, 1), ['* a', '  * b'], 'sotto «* »: due');
assert.deepEqual(E.rientra(['* a', '* b', '  * c', '* d'], 1, 1, 1), ['* a', '  * b', '    * c', '* d'], 'le figlie seguono la madre');
assert.deepEqual(E.rientra(['* a', '  * b', '  * c'], 2, 2, 1), ['* a', '  * b', '    * c'], 'figlia della sorella sopra, allo stesso livello');
assert.deepEqual(E.rientra(['* a', '* b'], 0, 0, 1), ['* a', '* b'], 'la prima voce non ha una sorella sopra: non si annida');
assert.deepEqual(E.rientra(['1. a', '   1. b', '      1. c'], 1, 1, -1), ['1. a', '1. b', '   1. c'], 'Maiusc+Tab: al rientro della madre, e la figlia segue');
assert.deepEqual(E.rientra(['1. a'], 0, 0, -1), ['1. a'], 'al primo livello Maiusc+Tab non fa niente');
assert.deepEqual(E.rientra(['  * a'], 0, 0, -1), ['* a'], 'una voce rientrata senza madre torna al margine');
assert.deepEqual(E.rientra(['* a', '* b', '* c'], 1, 2, 1), ['* a', '  * b', '  * c'], 'più voci scelte: lo stesso scarto');
assert.equal(E.rientra(['testo', 'altro'], 0, 1, 1), null, 'su righe che non sono voci decide l’editor');
for (const [righe, da] of [[['1. a', '2. b', '3. c'], 1], [['9. a', '10. b', '11. c'], 2], [['* a', '* b'], 1]]) {
  const dentro = E.rientra(righe, da, da, 1);
  assert.equal(E.livelli(dentro.map(E.leggi))[da], 1, 'dopo Tab la voce è DAVVERO una figlia: ' + JSON.stringify(dentro));
  assert.deepEqual(E.rientra(dentro, da, da, -1), righe, 'e Maiusc+Tab la riporta dov’era');
}
console.log('appunti-elenchi: lettura, applica/togli, numeri per livello, segno, albero e HTML, parser, rientri come Obsidian e Tab OK');

assert.equal(E.html(['- [x] Uno','- [ ] Due'],x=>x),'<ul class="el-spunta"><li>Uno</li><li>Due</li></ul>');
assert.deepEqual(E.applica(['Uno','Due'],0,1,'spunta'),['- [ ] Uno','- [ ] Due']);
