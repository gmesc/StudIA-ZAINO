'use strict';
/* I colori recenti del menu dei colori comune (richiesta dell'utente del 18 novembre 2026): 11, il più nuovo per primo,
   senza doppioni; la prima volta si raccolgono i vecchi posti (penna delle annotazioni, slot di PRESENTA). */
const assert=require('assert/strict'),C=require('../App/assets/presentazioni/colori.js');
assert.equal(C.RECENTI,11);assert.equal(C.RECENTI,C.gradazioni.length,'una riga di recenti per riga di gradazioni');
assert.deepEqual(C.recenti(['#112233','#445566','#778899','#aabbcc'],'#445566'),['#445566','#112233','#778899','#aabbcc'],'un colore già usato torna in testa');
assert.deepEqual(C.recenti(['#112233'],'#FF0000'),['#ff0000','#112233'],'minuscoli');
const pieni=Array.from({length:11},(_,i)=>'#0000'+String(i).padStart(2,'0'));
assert.deepEqual(C.recenti(pieni,'#ffffff'),['#ffffff',...pieni.slice(0,10)],'al più 11: esce il più vecchio');
assert.deepEqual(C.recenti(['url(no)',null,'#abc','#AbCdEf','#abcdef'],undefined),['#abcdef'],'solo esadecimali a sei cifre, una volta');
assert.deepEqual(C.recenti('rotto'),[]);
assert.deepEqual(C.recentiDaiVecchi({annotazioni:['#0D9488','#22c55e'],presenta:{ultimo:'#22C55E',slots:['#123456',null,'url(x)','#654321','#0d9488']}}),['#0d9488','#22c55e','#123456','#654321'],'penna, poi ultimo e slot di PRESENTA, senza doppioni');
assert.deepEqual(C.recentiDaiVecchi({annotazioni:'rotto',presenta:[1]}),[]);assert.deepEqual(C.recentiDaiVecchi(),[]);
console.log('✓ Colori recenti: 11, il più nuovo in testa, senza doppioni; recuperati dalla penna e dagli slot di PRESENTA');
