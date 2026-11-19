'use strict';
// Le larghezze dei campi (App/assets/interfaccia/campi.js): QUALI testi un campo può mostrare al suo massimo.
// Quanto sono larghi lo misura il browser col font vero; qui la parte che si sbaglia. Richiesta dell'utente del 17 novembre 2026.
const A=require('node:assert/strict'),C=require('../App/assets/interfaccia/campi.js'),P=require('../App/assets/presentazioni/colori.js');
A.deepEqual(C.testiNumero({min:'0',max:'6',step:'0.5'}),['6','5,5'],'spessore 0–6 a passo 0,5: «5,5» è più largo di «6»');
A.deepEqual(C.testiNumero({min:'1',max:'20',step:'1',segnaposto:'auto'}),['20','auto'],'distanza: il numero più lungo e il segnaposto');
A.deepEqual(C.testiNumero({min:'8',max:'100'}),['100'],'dimensione: il massimo');
A.deepEqual(C.testiNumero({min:'-50',max:'50',step:'any'}),['50','-50'],'un minimo negativo conta: il segno occupa spazio');
A.deepEqual(C.testiNumero({min:'5',max:'95',step:'0.25'}),['95','94,75'],'i decimali del passo');
A.deepEqual(C.testiNumero({}),[],'senza massimo non c’è niente da misurare: il campo resta com’è');
const e=C.etichetteColore(P.palette);
A(e.includes('Senza colore')&&e.includes('Nessuno'),'le parole del campione');
for(const c of P.palette){A(e.includes(c.id),c.id);A(e.includes('≈ '+c.id),'≈ '+c.id);}
// Ogni etichetta che PresentaColori.etichetta può scrivere è fra quelle misurate (un colore vicino, uno esatto).
for(const hex of ['#123456','#fefefe','#000001','#0c4a6e','#ffffff','#000000'])A(e.includes(P.etichetta(hex)),'misurata: '+P.etichetta(hex));
console.log('campi: testi del campo numerico (massimo, minimo, decimali del passo, segnaposto) e tutte le etichette dei colori OK');
