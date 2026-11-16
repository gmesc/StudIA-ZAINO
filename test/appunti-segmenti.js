'use strict';
/**
 * I confini dei blocchi di un appunto (appunti/segmenti.js): la regola che
 * renderNoteMd e il codec dell'editor nuovo condividono.
 *
 *   node test/appunti-segmenti.js
 *
 * Che la resa sia identica a prima lo dice la prova sull'app viva
 * (test/cdp/prova-appunti-resa.js); qui si tengono fermi i confini in Node, senza
 * DOM: sono loro che il ponte A4 e il codec usano per sapere quali righe
 * riscrivere.
 */
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const S = require('../App/assets/appunti/segmenti.js');
const F = require('../App/assets/appunti/figure.js'), T = require('../App/assets/appunti/tabelle.js');
const dip = { leggiFigura: F.leggi, inizioFigura: F.inizio, leggiTabella: T.leggi };
const DIR = path.join(__dirname, 'fixtures', 'appunti-parita');
const righe = f => fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/^\n+/, '').split('\n');
const forma = l => S.segmenta(l, dip).map(g => g.tipo + ':' + g.da + '-' + g.a);

// I riquadri attaccati restano due, anche dentro lo stesso gruppo di righe.
A.deepEqual(forma(righe('01-callout-elenchi.md')).slice(0, 6), ['blocco:0-0', 'vuote:1-1', 'callout:2-4', 'callout:5-6', 'vuote:7-7', 'callout:8-9']);
// Figura + commento: un segmento solo, le righe del commento comprese.
A.deepEqual(forma(righe('06-album-figure.md')), ['blocco:0-0', 'vuote:1-1', 'figura:2-2', 'vuote:3-3', 'blocco:4-4', 'vuote:5-5', 'figura:6-7', 'vuote:8-8', 'blocco:9-9', 'vuote:10-10', 'figura:11-12', 'vuote:13-13', 'blocco:14-14', 'vuote:15-15', 'figura:16-16', 'vuote:17-17']);
// Tabelle: a barre e zaino-tabella sono segmenti tabella, con le righe esatte del recinto.
A.deepEqual(forma(righe('07-tabelle-formule-codice.md')).slice(0, 3), ['tabella:0-3', 'vuote:4-4', 'tabella:5-7']);
// Le corse di righe vuote si contano: tre e cinque.
const bianchi = S.segmenta(righe('02-bianchi-sintassi.md'), dip).filter(g => g.tipo === 'vuote').map(g => g.n);
A.deepEqual(bianchi.slice(0, 2), [3, 5]);
A(!S.vuota(' '), 'la riga col solo insecabile NON è vuota: è bianco visibile');
// I rami d'errore: una figura e una tabella illeggibili si dicono, e il conto delle righe regge.
const err = S.segmenta(['Prima.', '![Disegno](_disegni/1f2e3d4c-5b6a-4789-8abc-def012345678.svg)', '<!-- zaino-figura {"layer":"sopra"} -->', '', '```zaino-tabella', '{"version":9,"rows":[]}', '```'], dip);
A.deepEqual(err.map(g => g.tipo + ':' + g.da + '-' + g.a), ['blocco:0-0', 'errore-figura:1-1', 'blocco:2-2', 'vuote:3-3', 'errore-tabella:4-6']);
// Ogni riga appartiene a UN segmento, senza buchi né sovrapposizioni, in tutto il corpus.
for (const f of fs.readdirSync(DIR).filter(f => f.endsWith('.md'))) {
  const l = righe(f), g = S.segmenta(l, dip);
  let attesa = 0; for (const x of g) { A.equal(x.da, attesa, f + ': segmento che non comincia dove finisce il precedente'); attesa = x.a + 1; }
  A.equal(attesa, l.length, f + ': le righe sono coperte tutte');
}

/* ⚠️ Il difetto corretto. Una riga «> [!…» che non è un riquadro valido non era consumata da
   nessun ramo di renderNoteMd, e il ciclo restava fermo per sempre: l'anteprima si bloccava.
   La regola di prima si riproduce qui con un tetto ai giri, per vedere che si bloccava davvero. */
function regolaDiPrima(lines) {
  const vuota = S.vuota; let i = 0, giri = 0;
  while (i < lines.length) {
    if (++giri > 1000) return 'bloccata';
    if (vuota(lines[i])) { while (i < lines.length && vuota(lines[i])) i++; continue; }
    if (/^>\s*\[!([A-Za-zàèéìòù-]+)\]\s*(.*)$/.test(lines[i])) { i++; while (i < lines.length && /^>/.test(lines[i]) && !/^>\s*\[!/.test(lines[i])) i++; continue; }
    while (i < lines.length && !vuota(lines[i]) && !/^>\s*\[!/.test(lines[i])) i++;
  }
  return 'finita';
}
const trappola = ['Testo', '> [!nota2] Titolo', '> corpo', '', '> [!] vuoto'];
A.equal(regolaDiPrima(trappola), 'bloccata', 'la regola di prima si bloccava davvero');
A.deepEqual(S.segmenta(trappola, dip).map(g => g.tipo + ':' + g.da + '-' + g.a), ['blocco:0-0', 'blocco:1-2', 'vuote:3-3', 'blocco:4-4'], 'ora diventano blocchi');
console.log('✓ Segmenti degli appunti: riquadri, figure, tabelle, bianco, errori, righe tutte coperte; «> [!…» non blocca più');
