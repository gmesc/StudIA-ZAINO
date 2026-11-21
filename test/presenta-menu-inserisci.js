'use strict';
/* Il menu «+ Inserisci» di PRESENTA (decisione dell'utente, 17 novembre 2026): le voci non cominciano più
   per «Aggiungi», stanno in quattro sezioni — ciascuna definita da un'icona — e «Incolla oggetto» resta in
   fondo, fuori. La composizione è la funzione pura `menuInserisci` di editor.js (che in Node si ferma prima
   di toccare window): qui si prova la STRUTTURA; al renderer resta il cablaggio (prova-presenta-editor,
   prova-squig, prova-drawably, prova-presenta-elementi). */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {menuInserisci}=require('../App/assets/presentazioni/editor.js'),Icone=require('../App/assets/interfaccia/icone.js');
const ID=['titolo','testo','elenco','formula','tabella','forma','disegno','navbar','numeroPagina','zaino','computer','drawably','squig','incolla'];
const comandi=Object.fromEntries(ID.map(id=>[id,()=>id]));
const m=menuInserisci(comandi);
const nomi=[...m.sezioni.flatMap(s=>s.voci),...m.fuori].map(v=>v.nome);
assert.deepEqual(m.sezioni.map(s=>s.icona),['type','shapes','list','image'],'quattro sezioni, nell\'ordine detto, ognuna con la sua icona');
assert.deepEqual(m.sezioni.map(s=>s.voci.map(v=>v.nome)),[['Titolo','Testo','Elenco','Formula','Tabella'],['Forma','Disegno'],['Navbar','Numero di pagina'],['Dallo zaino','Dal computer','Da Drawably','Da Squig']]);
assert.deepEqual(m.fuori.map(v=>v.nome),['Incolla oggetto'],'«Incolla oggetto» resta in fondo, fuori dalle sezioni');
assert.deepEqual(nomi.filter(n=>/^Aggiungi/i.test(n)),[],'nessuna voce comincia per «Aggiungi»');
assert.deepEqual(nomi.filter(n=>/…|\.\.\.|vettoriale/i.test(n)),[],'niente puntini (l\'app non li usa per le voci che aprono una finestra) e un nome solo per il disegno');
assert.equal(new Set(nomi).size,nomi.length,'nomi tutti diversi');
// Ogni voce di oggi c'è ancora, e porta il SUO comando: nessuna voce persa, nessuna doppia.
const prima={'Titolo':'titolo','Aggiungi testo':'testo','Aggiungi elenco':'elenco','Aggiungi formula':'formula','Aggiungi forma':'forma','Aggiungi tabella':'tabella','Navbar':'navbar','Numera pagine':'numeroPagina','Disegno vettoriale':'disegno','Componenti Squig…':'squig','Componenti Drawably…':'drawably','Carica dal computer':'computer','Inserisci dallo zaino':'zaino','Incolla oggetto':'incolla'};
const voci=[...m.sezioni.flatMap(s=>s.voci),...m.fuori];
assert.equal(voci.length,Object.keys(prima).length,'voci di inserimento');
assert.deepEqual(voci.map(v=>v.id).sort(),Object.values(prima).sort());
for(const v of voci)assert.equal(v.comando(),v.id,'la voce «'+v.nome+'» chiama il comando '+v.id);
// Le icone esistono in UiIcone (la sezione dei simboli grafici è Lucide «shapes»), e l'icona di «Incolla» pure.
for(const i of [...m.sezioni.map(s=>s.icona),...m.fuori.map(v=>v.icona)])assert(Icone.svg(i).includes('data-icona="'+i+'"'),'icona '+i);
assert.throws(()=>menuInserisci({...comandi,squig:undefined}),/manca il comando «squig»/,'un comando mancante è un errore dichiarato, non una voce muta');
// Il cablaggio non cambia ciò che succede: stesse chiamate di prima, ancora scritte in editor.js.
const src=fs.readFileSync(path.join(__dirname,'../App/assets/presentazioni/editor.js'),'utf8');
for(const frammento of ["tabella:()=>{nuovoBlocco('table');modificaTabella(bloccoId);}","testo:()=>nuovoBlocco('text')","elenco:()=>nuovoBlocco('list')","formula:()=>nuovoBlocco('math')","forma:()=>nuovoBlocco('shape')","navbar:()=>inserisciComune('navbar')","numeroPagina:()=>inserisciComune('page-number')","disegno:()=>disegnoVettoriale()","squig:()=>componenteSquig()","drawably:()=>componenteSquig(undefined,'Drawably')","computer:()=>importaFile()","zaino:scegliMateriale","incolla:()=>comandoOggetto('incolla')"])
 assert(src.includes(frammento),'cablaggio invariato: '+frammento);
console.log('presenta-menu-inserisci: 4 sezioni, 13 voci, nessun «Aggiungi», comandi invariati OK');
