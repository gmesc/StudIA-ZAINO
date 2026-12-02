'use strict';
/**
 * Il codec ZAINO a segmenti (App/assets/appunti/codec.js), senza Tiptap e senza DOM.
 *
 *   node test/appunti-codec.js
 *
 * Le domande, nell'ordine:
 *  1. a zero modifiche il corpo esce identico, byte per byte, su tutto il corpus di
 *     parità, senza blocchi opachi e senza perdite dichiarate?
 *  2. riscritto TUTTO dal serializer (come se ogni blocco fosse stato toccato) il
 *     corpo conserva i token ZAINO e si rilegge nello stesso documento?
 *  3. ⚠️ il rosso: senza i sorgenti conservati le forme scritte a mano cambiano —
 *     cioè è il segmento a dare l'identità, non la fortuna del serializer;
 *  4. una modifica a UN blocco riscrive quel blocco e lascia intatti gli altri;
 *  5. tabelle (a barre, ZAINO, versione 2) e figure attraversano il codec;
 *  6. i blocchi del codec stanno dentro i segmenti di AppuntiSegmenti, cioè dentro
 *     i blocchi `.mdb` di renderNoteMd (invariante 5);
 *  7. la mappa riga ↔ posizione (R11) trova il blocco giusto nei due versi, anche
 *     nel testo scritto dopo una modifica;
 *  8. la verifica prima di salvare dice di sì quando una perdita la spiega una
 *     modifica, e di no — col rosso visto — quando il testo scritto perde qualcosa.
 */
const fs = require('fs');
const path = require('path');
const assert = require('node:assert/strict');
const C = require('../App/assets/appunti/codec.js');
const S = require('../App/assets/appunti/segmenti.js');
const R = require('../App/assets/rimandi/sintassi.js');
const F = require('../App/assets/appunti/figure.js');
const T = require('../App/assets/appunti/tabelle.js');
const O = require('../App/assets/appunti/parita.js');
const Appunti = require('../lib/appunti.js');
const dip = { leggiRimando: R.leggi, leggiFigura: F.leggi, inizioFigura: F.inizio, scriviFigura: F.scrivi, leggiTabella: T.leggi, scriviTabella: T.scrivi };

const DIR = path.join(__dirname, 'fixtures', 'appunti-parita');
let ok = 0, ko = 0;
function check(nome, cond, dettaglio) { if (cond) ok++; else { ko++; console.error('  ✗ ' + nome + (dettaglio ? '\n      ' + dettaglio : '')); } }
const copia = x => JSON.parse(JSON.stringify(x));
const corpi = fs.readdirSync(DIR).filter(f => f.endsWith('.md')).map(f => [f, Appunti.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).body]);
const corpo = f => corpi.find(([g]) => g === f)[1];
const senzaSegmenti = st => ({ ...st, originali: new Map() });

for (const [f, md] of corpi) {
  // 1. Zero modifiche.
  const st = C.leggi(md, dip), u = C.scriviVerificato(st.doc, st, dip);
  check(f + ': a zero modifiche identico byte per byte', u.testo === md, JSON.stringify(O.primaDifferenza(md, u.testo)));
  check(f + ': a zero modifiche nessun blocco riscritto, nessun blocco opaco per fragilità', u.riscritti === 0 && !st.fragili.length, u.riscritti + ' riscritti, fragili ' + JSON.stringify(st.fragili));
  check(f + ': a zero modifiche la verifica dice di sì', u.ok, JSON.stringify(u.problemi));
  const v = O.verdetto(O.confronta(md, u.testo, { leggiRimando: R.leggi }), { identico: true, perdite: [] });
  check(f + ': nessuna perdita, e nessuna dichiarata', v.ok, JSON.stringify(v));

  // 2. Tutto riscritto dal serializer.
  const fresco = C.scriviVerificato(st.doc, senzaSegmenti(st), dip);
  const persi = O.confronta(md, fresco.testo, { leggiRimando: R.leggi }).persi.filter(t => !['vuote', 'a-capo-semplice', 'spazi', 'nbsp'].includes(t.tipo));
  check(f + ': riscritto tutto, nessun token ZAINO perso', !persi.length, persi.map(t => t.tipo + ': ' + JSON.stringify(t.testo)).join('\n      '));
  check(f + ': riscritto tutto, la verifica dice di sì (rilettura uguale)', fresco.ok, JSON.stringify(fresco.problemi));

  // 6. Ogni blocco del codec sta dentro UN segmento della resa, e un riquadro, una figura o
  //    una tabella della resa sono UN blocco del codec, con le stesse righe.
  const righe = md.split('\n'), segmenti = S.segmenta(righe, dip);
  const dentro = st.mappa.filter(b => b.percorso.length === 1).every(b => segmenti.some(g => g.da <= b.da && b.a <= g.a));
  check(f + ': i blocchi del codec stanno nei segmenti di renderNoteMd', dentro);
  const speciali = segmenti.filter(g => ['callout', 'figura', 'tabella'].includes(g.tipo));
  check(f + ': riquadri, figure e tabelle hanno le righe dei segmenti', speciali.every(g => st.mappa.some(b => b.percorso.length === 1 && b.da === g.da && b.a === g.a)));

  // 7. La mappa: ogni blocco si ritrova dalla sua riga e dalla sua posizione.
  // Dalla riga si ha il blocco più interno: una citazione con un paragrafo solo ha le sue stesse righe.
  const stesso = (r, b) => r.percorso.join('.') === b.percorso.join('.') || (r.percorso.join('.').startsWith(b.percorso.join('.') + '.') && r.da === b.da && r.a === b.a);
  const giusto = st.mappa.every(b => { const r = C.bloccoDiRiga(st.mappa, b.da), p = C.bloccoDiPosizione(st.mappa, b.pos); return r.esatto && stesso(r, b) && p.percorso.join('.') === b.percorso.join('.'); });
  check(f + ': la mappa ritrova ogni blocco dalla riga e dalla posizione', giusto);
  const ultimo = st.mappa.filter(b => b.percorso.length === 1).slice(-1)[0];
  check(f + ': le posizioni coprono il documento', ultimo.fine === st.doc.content.reduce((s, n) => s + C.dimensione(n), 0));
}

// 3. Il rosso: le forme scritte a mano le salva solo il segmento conservato.
{
  const mano = 'Testo _corsivo_ e __forte__ in snake_case.\n\n* voce con asterisco\n* altra voce\n';
  const st = C.leggi(mano, dip);
  check('forme scritte a mano: con i segmenti identiche', C.scrivi(st.doc, st, dip).testo === mano);
  const fresco = C.scrivi(st.doc, senzaSegmenti(st), dip).testo;
  check('forme scritte a mano: senza segmenti NON identiche (il rosso)', fresco !== mano, JSON.stringify(fresco));
}

// 4. Una modifica mirata: il testo di UN paragrafo di 05-rimandi.
{
  const md = corpo('05-rimandi.md'), st = C.leggi(md, dip), doc = copia(st.doc);
  const t = doc.content.find(n => n.type === 'paragraph').content.find(n => n.type === 'text');
  t.text = t.text.replace('Dispensa:', 'Dispensa di biologia:');
  const u = C.scriviVerificato(doc, st, dip), prima = md.split('\n'), dopo = u.testo.split('\n');
  check('modifica mirata: un blocco riscritto, gli altri intatti', u.riscritti === 1 && u.intatti === doc.content.length - 1, u.riscritti + ' riscritti');
  check('modifica mirata: cambia una riga sola', prima.filter((r, i) => r !== dopo[i]).length === 1 && prima.length === dopo.length);
  check('modifica mirata: il rimando del paragrafo toccato resta intero', dopo[0].includes('[Dispensa, p. 7](pdf:03#p=7)') && dopo[0].includes('Dispensa di biologia:'), dopo[0]);
  check('modifica mirata: la verifica dice di sì', u.ok, JSON.stringify(u.problemi));
}

// 5. Tabelle e figure.
{
  const md = corpo('07-tabelle-formule-codice.md'), st = C.leggi(md, dip), doc = copia(st.doc);
  const [gfm, zaino] = doc.content.filter(n => n.type === 'table');
  check('le due tabelle del corpus sono nodi modificabili', !!gfm && !!zaino && gfm.attrs.formato === 'gfm' && zaino.attrs.formato === 'zaino');
  gfm.content[1].content[1].content[0].content = [{ type: 'text', text: 'Energia' }];
  zaino.content[2].content[0].content[0].content = [{ type: 'text', text: 'Ciclo di Krebs' }, { type: 'hardBreak', attrs: { forma: '' } }, { type: 'text', text: 'in due righe' }];
  const u = C.scriviVerificato(doc, st, dip), righe = u.testo.split('\n');
  check('celle cambiate: riscritte le due tabelle e nient\'altro', u.riscritti === 2 && u.ok, u.riscritti + ' riscritti ' + JSON.stringify(u.problemi));
  check('cella della tabella a barre: resta a barre, allineamenti compresi', u.testo.includes('| Mitocondrio | Energia | con \\| barra |') && u.testo.includes('| :--- | :---: | ---: |'));
  const letta = T.leggi(righe, righe.indexOf('```zaino-tabella'));
  check('cella con a capo: la zaino-tabella la conserva e AppuntiTabelle la rilegge', letta.tabella.rows[2][0] === 'Ciclo di Krebs\nin due righe' && letta.tabella.style.headerBackground === '#2a7d6f');
}
{
  const md = corpo('07-tabelle-formule-codice.md'), st = C.leggi(md, dip), doc = copia(st.doc);
  doc.content.find(n => n.type === 'table').content[1].content[1].content[0].content = [{ type: 'text', text: 'ATP' }, { type: 'hardBreak', attrs: { forma: '' } }, { type: 'text', text: 'ed energia' }];
  const u = C.scriviVerificato(doc, st, dip), conv = T.leggi(u.testo.split('\n'), 0).tabella;
  check('tabella a barre con una cella su due righe: diventa ZAINO e conserva gli allineamenti delle colonne', u.testo.startsWith('```zaino-tabella') && JSON.stringify(conv.aligns) === '["left","center","right"]' && u.ok);
}
{
  const md = 'Prima.\n\n' + T.scrivi({ version: 2, header: true, rows: [['Organulo', 'Funzione'], ['Mitocondrio', 'ATP']], style: {}, widths: [35, 65], cells: [[null, null], [{ background: '#fde047' }, null]] }) + '\n\nDopo.\n';
  const st = C.leggi(md, dip);
  check('tabella v2: a zero modifiche identica, e anche riscritta da capo', C.scrivi(st.doc, st, dip).testo === md && C.scrivi(st.doc, senzaSegmenti(st), dip).testo === md);
  const doc = copia(st.doc), tab = doc.content.find(n => n.type === 'table');
  tab.content[1].content[1].content[0].content = [{ type: 'text', text: 'Energia' }];
  const letta = T.leggi(C.scrivi(doc, st, dip).testo.split('\n'), 2).tabella;
  check('tabella v2: una cella cambiata conserva larghezze e colori', letta.version === 2 && letta.rows[1][1] === 'Energia' && letta.widths[0] === 35 && letta.cells[1][0].background === '#fde047');
  tab.content[1].content[0].attrs = {}; tab.attrs.larghezze = null;
  const giu = T.leggi(C.scrivi(doc, st, dip).testo.split('\n'), 2).tabella;
  check('tabella v2: tolti colori e larghezze torna versione 1', giu.version === 1 && !giu.widths && !giu.cells);
}
{
  const md = corpo('06-album-figure.md'), st = C.leggi(md, dip), doc = copia(st.doc);
  const fig = doc.content.find(n => n.type === 'zainoFigura' && n.attrs.commento);
  fig.attrs.stile = { ...fig.attrs.stile, layer: 'back' };
  const u = C.scriviVerificato(doc, st, dip), r = u.testo.split('\n');
  check('figura modificata: il commento zaino-figura porta il livello nuovo', /<!-- zaino-figura \{[^}]*"layer":"back"[^]*"a4":\{"pagina":2/.test(u.testo) && u.ok);
  check('figura modificata: AppuntiFigure la rilegge', !!F.leggi(r, r.findIndex(x => x.includes('Disegno|60%'))));
}

// 6. Confini: un recinto con una riga vuota resta UN blocco (la resa lo divide; il codec non
//    deve, o lo romperebbe nel file); «> [!…» non valido è una citazione e non blocca.
{
  const md = 'Prima.\n\n```js\nconst a = 1;\n\nconst b = 2;\n```\n\n> [!nota2] Titolo\n> corpo\n> [!nota] Vero\n> dentro';
  const st = C.leggi(md, dip), tipi = st.mappa.filter(b => b.percorso.length === 1).map(b => b.tipo + ':' + b.da + '-' + b.a);
  check('recinto con riga vuota: un blocco solo; «> [!nota2]» citazione chiusa dal riquadro vero', JSON.stringify(tipi) === JSON.stringify(['paragraph:0-0', 'codeBlock:2-6', 'blockquote:8-9', 'zainoCallout:10-11']), JSON.stringify(tipi));
  check('recinto con riga vuota: identico, anche riscritto da capo', C.scrivi(st.doc, st, dip).testo === md && st.doc.content[1].content[0].text === 'const a = 1;\n\nconst b = 2;');
}
// Il bottone Codice crea un blocco senza recinto esplicito. Salva e riapri
// anche quando nel testo compare una riga che potrebbe chiudere il recinto.
for (const testo of ['', 'codice semplice', 'prima\n```\ndopo']) {
  const st = C.leggi('Prima', dip);
  const blocco = { type: 'codeBlock', attrs: { language: 'js', recinto: null } };
  if (testo) blocco.content = [{ type: 'text', text: testo }];
  const esito = C.scriviVerificato({ type: 'doc', content: [blocco] }, st, dip);
  const riaperto = C.leggi(esito.testo, dip).doc.content[0];
  check('blocco Codice nuovo: si salva e si riapre (' + JSON.stringify(testo) + ')',
    esito.ok && riaperto.attrs.language === 'js' && (riaperto.content?.[0].text || '') === testo);
}
// I comandi dell'editor possono lasciare il marcatore implicito, anche solo
// al livello creato con Tab. La verifica riguarda l'intero appunto.
for (const tipo of ['bulletList','orderedList']) {
  const voce = testo => ({type:'listItem',content:[{type:'paragraph',content:[{type:'text',text:testo}]}]});
  const lista = (...content) => ({type:tipo,attrs:tipo==='orderedList'?{start:1,segno:null}:{segno:null},content});
  const genitore=voce('elenchi');
  genitore.content.push(lista(voce('puntati'),voce('numerati')));
  const st=C.leggi('',dip);
  const doc={type:'doc',content:[lista(genitore),{type:'codeBlock',attrs:{recinto:null},content:[{type:'text',text:'uno\ndue'}]}]};
  const esito=C.scriviVerificato(doc,st,dip);
  const atteso=tipo==='orderedList'?'1. elenchi\n   1. puntati\n   2. numerati':'- elenchi\n  - puntati\n  - numerati';
  check('elenco visuale annidato e blocco Codice salvabili: '+tipo,esito.ok && esito.testo===atteso+'\n\n```\nuno\ndue\n```',JSON.stringify(esito.problemi));
}
// Disattivare <> conserva il testo letterale, anche quando somiglia a Markdown.
for (const testo of ['1. prova','  12) esempio','  - numerati','+ voce','   +','-']) {
  const st=C.leggi('```\n'+testo+'\n```',dip);
  const doc={type:'doc',content:[{type:'paragraph',content:[{type:'text',text:testo}]}]};
  const esito=C.scriviVerificato(doc,st,dip), nodo=C.leggi(esito.testo,dip).doc.content[0];
  check('da Codice a paragrafo letterale: '+JSON.stringify(testo),
    esito.ok && nodo.type==='paragraph' && nodo.content?.[0].text===testo);
}
// Il codice in linea con un apice dentro, e un link con titolo: riscritti non si rompono.
{
  const md = 'Codice ``a`b`` e [x](pdf:03#p=7 "titolo") qui.';
  const st = C.leggi(md, dip), fresco = C.scriviVerificato(st.doc, senzaSegmenti(st), dip);
  check('codice con un apice e link con titolo: riscritti si rileggono uguali', fresco.ok && fresco.testo.includes('``a`b``') && fresco.testo.includes('[x](pdf:03#p=7 "titolo")'), fresco.testo);
}
// ⚠️ Il rosso della fragilità: un serializer che impoverisce un blocco (qui una scriviTabella
// che perde l'ultima riga) lo fa diventare OPACO in lettura, e il file resta identico.
{
  const md = corpo('07-tabelle-formule-codice.md');
  const guasto = { ...dip, scriviTabella: t => T.scrivi({ ...t, rows: t.rows.slice(0, -1) }) };
  const st = C.leggi(md, guasto);
  check('serializer che perde: le tabelle zaino-tabella diventano opache e lo si dice', st.fragili.length >= 1 && st.fragili.every(x => x.tipo === 'table') && st.doc.content.some(n => n.type === 'zainoOpaco' && n.attrs.sorgente.startsWith('```zaino-tabella')), JSON.stringify(st.fragili));
  check('serializer che perde: il file resta identico, anche riscritto da capo', C.scrivi(st.doc, senzaSegmenti(st), guasto).testo === md);
}

// 7. La mappa dopo una modifica: un paragrafo nuovo in cima sposta tutto di due righe, e la
//    mappa del testo scritto coincide con quella che si ottiene rileggendolo.
{
  const md = corpo('01-callout-elenchi.md'), st = C.leggi(md, dip), doc = copia(st.doc);
  doc.content.unshift({ type: 'paragraph', content: [{ type: 'text', text: 'Riga nuova.' }] });
  const u = C.scriviVerificato(doc, st, dip), riletta = C.leggi(u.testo, dip).mappa;
  const forma = m => m.map(b => b.percorso.join('.') + ':' + b.tipo + ':' + b.da + '-' + b.a + '@' + b.pos + '-' + b.fine).join(' ');
  check('mappa dopo la modifica: uguale a quella del testo riletto', forma(u.mappa) === forma(riletta), forma(u.mappa) + '\n      ' + forma(riletta));
  const primo = st.mappa.find(b => b.percorso.join('.') === '0'), spostato = u.mappa.find(b => b.percorso.join('.') === '1');
  check('mappa dopo la modifica: il primo blocco di prima è due righe più giù', spostato.da === primo.da + 2 && u.ok, JSON.stringify(u.problemi));
  // ⚠️ Il bianco del primo blocco: un blocco nuovo davanti non gli si incolla, e il secondo portato in cima non si porta il suo.
  check('blocco nuovo in cima: separato da una riga vuota', u.testo.startsWith('Riga nuova.\n\n' + md.split('\n')[0]), JSON.stringify(u.testo.slice(0, 40)));
  const giro = copia(st.doc); giro.content.unshift(giro.content.splice(1, 1)[0]);
  const g = C.scriviVerificato(giro, st, dip);
  check('blocco portato in cima: niente bianco davanti, e il primo di prima ne riceve uno', !/^\n/.test(g.testo) && g.ok && g.testo.includes('\n\n' + md.split('\n')[0]), JSON.stringify(g.testo.slice(0, 60)));
  // Dentro un riquadro: il blocco interno si trova dalla sua riga, e il riquadro dalla testata.
  const dentro = st.mappa.find(b => b.percorso.length === 2), padre = st.mappa.find(b => b.percorso.join('.') === String(dentro.percorso[0]));
  check('mappa: il blocco dentro un riquadro e il riquadro dalla testata', C.bloccoDiRiga(st.mappa, dentro.da).percorso.length === 2 && C.bloccoDiRiga(st.mappa, padre.da).percorso.length === 1 && dentro.pos === padre.pos + 1);
  // Una riga vuota fra due blocchi dà il blocco dopo, e lo dice.
  const vuota = md.split('\n').findIndex((r, i) => i > 0 && !r.trim());
  const b = C.bloccoDiRiga(st.mappa, vuota);
  check('mappa: una riga vuota dà il blocco dopo, non esatto', !b.esatto && b.da > vuota);
}
// Le posizioni contate come ProseMirror: testo = lunghezza, foglia = 1, altro = 2 + contenuto.
check('dimensione: paragrafo «ab» 4, linea 1, riquadro con un paragrafo vuoto 4', C.dimensione({ type: 'paragraph', content: [{ type: 'text', text: 'ab' }] }) === 4 && C.dimensione({ type: 'horizontalRule' }) === 1 && C.dimensione({ type: 'zainoCallout', content: [{ type: 'paragraph' }] }) === 4);

// 8. La verifica prima di salvare.
{
  const md = corpo('05-rimandi.md'), st = C.leggi(md, dip);
  // Un rimando tolto dall'utente: la perdita la spiega la modifica, si salva.
  const doc = copia(st.doc), p = doc.content.find(n => n.type === 'paragraph' && (n.content || []).some(x => (x.marks || []).some(m => m.type === 'zainoLink')));
  p.content = p.content.filter(x => !(x.marks || []).some(m => m.type === 'zainoLink'));
  const u = C.scriviVerificato(doc, st, dip);
  check('verifica: un rimando tolto apposta si salva', u.ok && u.riscritti === 1, JSON.stringify(u.problemi));
  // Paragrafi vuoti aggiunti (bianco voluto): si salva.
  const doc2 = copia(st.doc); doc2.content.splice(1, 0, { type: 'paragraph' }, { type: 'paragraph' });
  check('verifica: due paragrafi vuoti in mezzo si salvano', C.scriviVerificato(doc2, st, dip).ok);
  // ⚠️ Il rosso 1: un token sparito da un blocco INTATTO (un codec che rompesse il bianco o la coda).
  const sano = C.scrivi(st.doc, st, dip), riga = md.split('\n').find(r => /\]\((pdf|video|cap):/.test(r));
  const rotto = { ...sano, testo: sano.testo.replace(riga, riga.replace(/\[([^\]]*)\]\([^)]*\)/, '$1')) };
  const v1 = C.verifica(st.doc, st, rotto, dip);
  check('verifica (rosso): un rimando perso da un blocco intatto blocca il salvataggio', !v1.ok && v1.problemi.some(x => x.tipo === 'token'), JSON.stringify(v1.problemi));
  // ⚠️ Il rosso 2: il testo scritto non si rilegge nel documento (un serializer che perdesse il grassetto).
  const doc3 = copia(st.doc), q = doc3.content.find(n => n.type === 'paragraph');
  q.content = [{ type: 'text', text: 'Molto ' }, { type: 'text', text: 'importante', marks: [{ type: 'bold' }] }];
  const u3 = C.scrivi(doc3, st, dip), v2 = C.verifica(doc3, st, { ...u3, testo: u3.testo.replace('**importante**', 'importante') }, dip);
  check('verifica (rosso): un grassetto perso scrivendo blocca il salvataggio', C.verifica(doc3, st, u3, dip).ok && !v2.ok && v2.problemi[0].tipo === 'rilettura', JSON.stringify(v2.problemi));
  // La normalizzazione dell'editor: chi chiama la passa, e si applica ai due lati.
  const editor = j => ({ ...j, attrs: { ...(j.attrs || {}), textAlign: null } });
  check('verifica: la normalizzazione dell\'editor si applica ai due lati', C.verifica(st.doc, st, sano, dip, { normalizza: editor }).ok);
}

/* Le altezze delle righe (tabelle versione 2, 17 novembre): una tabella toccata nella Scrittura
   visuale passa dal serializer, e le altezze devono passarci con lei — o sparirebbero in silenzio. */
{
  const tab = T.scrivi(T.altezzaRiga({ version: 1, header: true, style: {}, rows: [['A', 'B'], ['1', '2']] }, 1, 12));
  const st = C.leggi('Prima.\n\n' + tab + '\n', dip), n = st.doc.content[1];
  check('altezze: il nodo tabella le porta', JSON.stringify(n.attrs.altezze) === '[null,12]', JSON.stringify(n.attrs));
  const tutto = C.scrivi(copia(st.doc), { originali: new Map(), coda: '' }, dip).testo;
  check('altezze: riscritta dal serializer la tabella le conserva', tutto.includes(tab), tutto);
  const toccata = copia(st.doc); toccata.content[1].content[1].content[0].content[0].content = [{ type: 'text', text: 'uno' }];
  const u = C.scriviVerificato(toccata, st, dip);
  check('altezze: una cella cambiata non le perde', u.ok && T.leggi(u.testo.split('\n'), 2).tabella.heights[1] === 12, u.testo);
}

// Le celle unite (17 novembre): passano dall'editor e tornano uguali, anche toccate.
{
  const tab = T.scrivi(T.unisci(T.unisci({ version: 1, header: true, style: {}, rows: [['A', 'B', 'C'], ['1', '2', '3'], ['4', '5', '6']] }, 1, 0, 1, 1), 0, 2, 2, 2));
  const st = C.leggi(tab + '\n', dip), n = st.doc.content[0];
  check('celle unite: l’editor ha le sole ancore, larghe e alte', n.content[1].content.length === 1 && n.content[1].content[0].attrs.colspan === 2 && n.content[0].content[2].attrs.rowspan === 3, JSON.stringify(n.content.map(r => r.content.length)));
  const tutto = C.scrivi(copia(st.doc), { originali: new Map(), coda: '' }, dip).testo;
  check('celle unite: riscritta dal serializer la tabella è la stessa', tutto.trim() === tab, tutto);
  const toccata = copia(st.doc); toccata.content[0].content[1].content[0].content[0].content = [{ type: 'text', text: 'uno e due' }];
  const u = C.scriviVerificato(toccata, st, dip), r = T.leggi(u.testo.split('\n'), 0).tabella;
  check('celle unite: una cella cambiata non perde le unioni', u.ok && JSON.stringify(r.merge) === '[[0,2,3,1],[1,0,1,2]]' && r.rows[1][0] === 'uno e due', u.testo);
}

{
  const md = '10. prima\n   11. alla pari\n+ trattino\n* pallino\n- [x] compito\n';
  const st = C.leggi(md, dip);
  const gruppi = st.doc.content.map(n => [n.type, n.attrs?.segno, n.content?.length]);
  check('elenchi: rientro del testo e segni distinti, anche senza righe vuote',
    JSON.stringify(gruppi) === JSON.stringify([['orderedList', '.', 2], ['bulletList', '+', 1], ['bulletList', '*', 1], ['taskList', '-', 1]]), JSON.stringify(gruppi));
  check('elenchi misti: aprire non modifica il sorgente', C.scriviVerificato(st.doc, st, dip).testo === md);
  const figli = C.leggi('- madre\n  + trattino\n  1. numero\n  - pallino\n', dip).doc.content[0].content?.[0].content || [];
  const tipi = figli.map(n => n.type);
  check('elenchi annidati: ogni figlio conserva il proprio tipo',
    JSON.stringify(tipi) === JSON.stringify(['paragraph', 'bulletList', 'orderedList', 'bulletList']), JSON.stringify(tipi));
  const zero = C.leggi('0. inizio\n1. seguito', dip);
  check('elenchi: la riscrittura conserva anche una partenza da zero',
    C.scriviVerificato(zero.doc, senzaSegmenti(zero), dip).testo === '0. inizio\n1. seguito' && !zero.fragili.length);
}

// Pesi e sottolineato restano anche riscrivendo il paragrafo o cambiando font.
{
  const Formati = require('../App/assets/appunti/formati-inline.js');
  const md = 'Prima **<u><span data-zaino-peso="300">testo</span></u>** dopo.';
  const st = C.leggi(md, dip), doc = copia(st.doc);
  const t = doc.content[0].content.find(n => n.text === 'testo');
  assert.deepEqual(t.marks.map(m => m.type), ['bold', 'underline', 'zainoPeso']);
  assert.equal(t.marks.at(-1).attrs.peso, 300);
  doc.content[0].content[0].text = 'Nuovo ';
  const u = C.scriviVerificato(doc, st, dip);
  assert.equal(u.ok, true, JSON.stringify(u.problemi));
  assert.equal(u.testo, md.replace('Prima', 'Nuovo'));
  assert.equal(Formati.resa('<p>&lt;u&gt;&lt;span data-zaino-peso=&quot;300&quot;&gt;testo&lt;/span&gt;&lt;/u&gt;</p>'),
    '<p><u><span data-zaino-peso="300" style="font-weight:300">testo</span></u></p>');
  const letterale = '<code>&lt;u&gt;testo&lt;/u&gt;</code> &lt;span data-zaino-peso=&quot;300&quot; onclick=&quot;x&quot;&gt;testo&lt;/span&gt;';
  assert.equal(Formati.resa(letterale), letterale);
  const sorgente = '<u><span data-zaino-peso="300">uno due tre</span></u>';
  const x = sorgente.indexOf('due'), d = Formati.modifica(sorgente, x, x + 3, 'zainoPeso', 700);
  assert.equal(sorgente.slice(0, d.inizio) + d.testo + sorgente.slice(d.fine),
    '<u><span data-zaino-peso="300">uno </span><span data-zaino-peso="700">due</span><span data-zaino-peso="300"> tre</span></u>');
  const p = '<u>uno due</u> tre', a = p.indexOf('due');
  const r = Formati.modifica(p, a, p.length, 'zainoPeso', 500);
  assert.equal(p.slice(0, r.inizio) + r.testo + p.slice(r.fine),
    '<u>uno <span data-zaino-peso="500">due</span></u><span data-zaino-peso="500"> tre</span>');
}

{
  function formatta(s, da, a, tipo='zainoPeso', v=700) {
    const d = C.modificaFormato(s, da, a, tipo, v, dip);
    return d ? s.slice(0,d.inizio)+d.testo+s.slice(d.fine) : s;
  }
  const link='[Botanica](https://example.com)', peso=t=>'<span data-zaino-peso="700">'+t+'</span>';
  assert.equal(formatta(link,1,link.indexOf(':')), '['+peso('Botanica')+'](https://example.com)');
  assert.equal(formatta(link,13,22),link);
  assert.equal(formatta(link,13,13),link);
  const locale='[Dispensa](pdf:03#p=2)';
  assert.equal(formatta(locale,1,locale.length-2),'['+peso('Dispensa')+'](pdf:03#p=2)');
  const parentesi='[Vai](esempio(a)b)';
  assert.equal(formatta(parentesi,15,parentesi.length),parentesi);
  assert.equal(formatta('**foglie** verdi',2,15),'**'+peso('foglie')+'**'+peso(' verd')+'i');
  const codice='Ecco `foglie`.';
  assert.equal(formatta(codice,6,12,'underline',true),codice);
  const nudo='Visita https://example.com/bosco.';
  assert.equal(formatta(nudo,10,16),nudo);
  const render=require('../App/assets/lettura/capitolo').crea().mdToHtml;
  const resa=s=>require('../App/assets/appunti/formati-inline').resa(render(s,true));
  for(const [tipo,v] of [['underline',true],['zainoPeso',700]]){
    const s='Visita https://example.com oggi';
    const html=resa(formatta(s,s.indexOf(' oggi'),s.length,tipo,v));
    assert.match(html,/<a href="https:\/\/example\.com"[^>]*>https:\/\/example\.com<\/a>/);
    assert(!html.includes('&lt;'));
  }
  for(const url of ["https://it.wikipedia.org/wiki/L'acqua",'https://example.com/wiki/Bosco_(bioma)']){
    const s="Visita '"+url+"' oggi";
    const href=resa(s).match(/<a href="([^"]+)"/)[1].replace(/&#39;/g,"'");
    assert.equal(href,url);
    assert.equal(formatta(s,s.indexOf('https'),s.indexOf("' oggi")),s);
  }
  const vicini='[uno](https://example.org)[due](https://example.com)';
  assert.equal(formatta(vicini,27,30),vicini.replace('due',peso('due')));
  const conParentesi='https://example.com/guida_(base)/indice';
  assert(resa('[Guida]('+conParentesi+')').includes('href="'+conParentesi+'"'));
  assert.equal(C.inline('[Guida]('+conParentesi+')',dip)[0].marks[0].attrs.href,conParentesi);
  assert.match(resa('['+peso('Biologia')+'](video:01#t=5)'),/data-label="Biologia"/);
  const st=C.leggi('Visita https://example.com oggi',dip),doc=copia(st.doc);
  doc.content[0].content=[{type:'text',text:'Visita https://exa'},
    {type:'text',text:'mple',marks:[{type:'zainoPeso',attrs:{peso:700}}]},
    {type:'text',text:'.com oggi'}];
  const scritto=C.scriviVerificato(doc,st,dip);
  assert(scritto.ok,JSON.stringify(scritto.problemi));
  // Tiptap serializza i mark prima del testo e ordina i mark secondo il suo schema.
  function normalizza(n) {
    if(n.type==='text')return {type:n.type,...(n.marks?{marks:[...n.marks].sort((a,b)=>a.type.localeCompare(b.type))}:{}),text:n.text};
    return n.content?{...n,content:n.content.map(normalizza)}:n;
  }
  const verificaEditor=C.scriviVerificato(doc,st,dip,{normalizza});
  assert(verificaEditor.ok,JSON.stringify(verificaEditor.problemi));
  assert(scritto.testo.includes('](https://example.com)'));
  assert.match(resa(scritto.testo),/<a href="https:\/\/example\.com"[^>]*>https:\/\/exa<span [^>]+>mple<\/span>\.com<\/a>/);
}

console.log((ko ? '✗' : '✓') + ' Codec ZAINO: ' + ok + ' controlli verdi, ' + ko + ' rossi su ' + corpi.length + ' campioni (identità, riscrittura, confini, mappa riga ↔ posizione, verifica del salvataggio)');
if (ko) process.exitCode = 1;
