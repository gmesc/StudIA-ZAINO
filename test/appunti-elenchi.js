'use strict';
/* Gli elenchi dell'appunto (richieste dell'utente, 17 novembre 2026): un bottone solo per puntato e numerato, il segno
   (pallino o trattino) che si sceglie, i livelli che cambiano pallino, i numeri che si compongono (1, 1.1, 1.2, 2…).
   Qui si prova la LOGICA (appunti/elenchi.js e la resa nel parser); alla prova sull'app resta il cablaggio. */
const assert = require('node:assert/strict');
const E = require('../App/assets/appunti/elenchi.js');
const C = require('../App/assets/lettura/capitolo.js').crea({});

// Lettura di una riga.
assert.deepEqual(E.leggi('  * voce'), { rientro: '  ', larghezza: 2, tipo: 'ul', segno: '*', tipoSegno: 'pallino', numero: null, testo: 'voce' });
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
assert.deepEqual(E.rinumera(['1. a', '1. b', '  1. c', '  1. d', '1. e'], 0, 4), ['1. a', '2. b', '  1. c', '  2. d', '3. e']);
assert.deepEqual(E.rinumera(['5. a', '  9. b', '5. c', '  9. d'], 0, 3), ['1. a', '  1. b', '2. c', '  1. d'], 'sotto ogni madre si riparte da 1');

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
assert.equal(E.html(['1. a', '  1. b', '  2. c', '2. d'], inl), '<ol><li>a<ol><li>b</li><li>c</li></ol></li><li>d</li></ol>');
assert.equal(E.html(['* a', '1. b'], inl), '<ul><li>a</li></ul><ol><li>b</li></ol>', 'cambio di tipo allo stesso livello: due elenchi, come prima');
assert.equal(E.html(['* a', '    * b', '        * c', '* d'], inl), '<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul>', 'rientri da quattro colonne');
assert.equal(E.html(['* a', '\t* b'], inl), '<ul><li>a<ul><li>b</li></ul></li></ul>', 'la tabulazione fa un livello');
assert.equal(E.html(['* a', '  1. b'], inl), '<ul><li>a<ol><li>b</li></ol></li></ul>', 'un numerato dentro un puntato');

// Il parser degli appunti usa lo stesso modulo: annida, riconosce il trattino; i CAPITOLI non cambiano.
const app = (md) => C.mdToHtml(md, true), cap = (md) => C.mdToHtml(md, false);
assert.equal(app('* a\n  * b\n* c'), '<ul><li>a<ul><li>b</li></ul></li><li>c</li></ul>');
assert.equal(app('+ a\n+ b'), '<ul class="el-trattino"><li>a</li><li>b</li></ul>');
assert.equal(app('1. a\n  1. b'), '<ol><li>a<ol><li>b</li></ol></li></ol>');
assert.equal(app('- a\n- b'), '<ul><li>a</li><li>b</li></ul>');
assert.equal(cap('- a\n  - b'), '<ul><li>a</li><li>b</li></ul>', 'un capitolo generato resta piatto: la resa di file già scritti non cambia');
assert(!/el-trattino/.test(cap('+ a')), 'nei capitoli «+» non è un segno d\'elenco');
// Voci VUOTE: appena battuto Invio la voce c'è, anche senza testo (prima la riga non era un elenco e il numero saltava).
assert.deepEqual(E.leggi('3. ').testo, '');assert.equal(E.leggi('3.').tipo, 'ol');assert.equal(E.leggi('3.').testo, '');assert.equal(E.leggi('  *').tipo, 'ul');
assert.equal(E.leggi('---'), null, 'la linea orizzontale non è una voce vuota');
assert.equal(app('1. a\n2.\n3. c'), '<ol><li>a</li><li></li><li>c</li></ol>', 'la voce vuota resta nell\'elenco');
assert.equal(app('* a\n*\n* c'), '<ul><li>a</li><li></li><li>c</li></ul>');
// Il numero di partenza vale solo al primo livello; sotto si riparte da 1 (i numeri scritti nel file — 2, 3, 4… — non contano).
assert.equal(app('1. ewrwe\n  2. erewrwer\n    3. dftrter\n      4. wtrtewrtw\n5. dsgffgdsfg'),
  '<ol><li>ewrwe<ol><li>erewrwer<ol><li>dftrter<ol><li>wtrtewrtw</li></ol></li></ol></li></ol></li><li>dsgffgdsfg</li></ol>', 'nessun start sotto il primo livello');
assert.equal(app('3. a\n  5. b'), '<ol start="3" style="--inizio:3"><li>a<ol><li>b</li></ol></li></ol>', 'il primo livello può partire da 3');
console.log('appunti-elenchi: lettura, applica/togli, numeri per livello, segno, albero e HTML, parser OK');
