'use strict';
/**
 * Il disegno stretto ai suoi segni (`ritaglia` e `allarga` in App/assets/appunti/annotazioni.js).
 *
 * ⚠️ PERCHÉ. Prova a mano del 18 novembre: un rettangolo piccolo disegnato con Annota diventava una
 * figura grande quanto tutta la tela (il riquadro verde largo come il foglio, il testo spinto giù).
 * Con «Applica» la figura deve occupare solo l'ingombro dei tratti; con «Modifica disegno» torna
 * sulla tela grande quanto il foglio, nello stesso punto.
 *
 *   node test/appunti-ritaglio.js
 */
const A = require('node:assert/strict');
const M = require('../App/assets/appunti/annotazioni.js');

const tratto = (id, punti, spessore = 2) => ({ id, pagina: 1, tipo: 'penna', colore: '#123456', spessore, opacita: 1, punti });
const tela = { versione: 1, larghezza: 642, altezza: 952 };

// Un tratto da (200,600) a (300,700), asse y in su: ingombro con il margine spessore/2+2 = 3.
const una = { ...tela, segni: [tratto('a', [[200, 600], [300, 700]])] };
const { scena, ritaglio } = M.ritaglia(una);
A.deepEqual([scena.larghezza, scena.altezza], [106, 106], 'la scena è grande quanto i tratti più il margine');
A.deepEqual([ritaglio.x, ritaglio.y], [197, 952 - 703], 'il ritaglio dice dove stava, dall’alto');
A.deepEqual(scena.segni[0].punti, [[3, 3], [103, 103]], 'i segni si spostano nella scena nuova');
A(Math.abs(ritaglio.l - 197 / 642) < 1e-9 && Math.abs(ritaglio.r - 303 / 642) < 1e-9, 'e le frazioni della tela');

// Un segno piccolissimo: la scena non scende sotto il lato minimo che `valida` accetta, e non esce dalla tela.
const punto = M.ritaglia({ ...tela, segni: [tratto('b', [[2, 2], [4, 4]])] });
A.deepEqual([punto.scena.larghezza, punto.scena.altezza], [100, 100], 'il lato minimo è 100');
A(punto.ritaglio.x >= 0 && punto.ritaglio.y + punto.ritaglio.altezza <= 952 + 1, 'e resta dentro la tela');

// Due segni lontani: un riquadro solo che li tiene tutti e due.
const due = M.ritaglia({ ...tela, segni: [tratto('c', [[100, 100], [150, 150]]), tratto('d', [[400, 800], [450, 850]], 4)] });
A.deepEqual([due.scena.larghezza, due.scena.altezza], [Math.ceil(450 + 4) - Math.floor(100 - 3), Math.ceil(850 + 4) - Math.floor(100 - 3)], 'l’ingombro di tutti i segni');

// Una scena vuota resta com'è.
A.equal(M.ritaglia({ ...tela, segni: [] }).scena.larghezza, 642);

// Andata e ritorno: allarga riporta i segni dove stavano sulla tela del foglio.
const torna = M.allarga(scena, 642, 952, ritaglio.x, ritaglio.y);
A.deepEqual(torna.segni[0].punti, una.segni[0].punti, 'Modifica rimette i segni al loro posto sulla tela intera');
A.deepEqual([torna.larghezza, torna.altezza], [642, 952]);

console.log('✓ Disegno stretto ai segni: ingombro con margine, lato minimo, più segni, scena vuota, e ritorno sulla tela intera');
