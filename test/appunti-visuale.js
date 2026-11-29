'use strict';
/**
 * Il motore della Scrittura visuale (App/assets/appunti/vendor/visuale.js) contro il
 * codec, senza DOM: lo schema di Tiptap si costruisce anche in Node.
 *
 *   node test/appunti-visuale.js
 *
 * Le domande, nell'ordine:
 *  1. il pacchetto committato è quello che i sorgenti darebbero? (Serve la cartella
 *     dell'esperimento con Tiptap installato: se manca lo si DICE, non si tace.)
 *  2. ogni documento del codec, sul corpus, è un documento di questo motore — nessun
 *     nodo o attributo rifiutato — e a zero modifiche si riscrive identico, con la
 *     verifica del salvataggio che dice di sì;
 *  3. il giro intero codec → motore → codec: riscritto TUTTO dal serializer e riletto,
 *     ogni blocco torna lo stesso nello schema del motore (nessun attributo che il
 *     motore butta: segno degli elenchi, recinto, colori delle celle, figure…).
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const V = require('../App/assets/appunti/vendor/visuale.js');
const C = require('../App/assets/appunti/codec.js');
const Sp = require('../App/assets/appunti/specchio.js');
const R = require('../App/assets/rimandi/sintassi.js');
const F = require('../App/assets/appunti/figure.js');
const T = require('../App/assets/appunti/tabelle.js');
const Appunti = require('../lib/appunti.js');
const dip = { leggiRimando: R.leggi, leggiFigura: F.leggi, inizioFigura: F.inizio, scriviFigura: F.scrivi, leggiTabella: T.leggi, scriviTabella: T.scrivi };

const DIR = path.join(__dirname, 'fixtures', 'appunti-parita');
let ok = 0, ko = 0, avviso = '';
function check(nome, cond, dettaglio) { if (cond) ok++; else { ko++; console.error('  ✗ ' + nome + (dettaglio ? '\n      ' + dettaglio : '')); } }
const corpi = fs.readdirSync(DIR).filter(f => f.endsWith('.md')).map(f => [f, Appunti.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).body]);
const senzaServizio = n => JSON.parse(JSON.stringify(n, (k, v) => (k === 'sid' || k === 'sep' || k === 'forma' ? undefined : v)));

// 1. Il pacchetto e i suoi sorgenti
{
  const r = spawnSync(process.execPath, [path.join(__dirname, '..', 'bin', 'appunti-visuale.js'), '--verifica'], { encoding: 'utf8' });
  if (r.status === 2) avviso = ' · ⚠️ pacchetto NON confrontato coi sorgenti (Tiptap non installato nell’esperimento)';
  else check('il pacchetto committato corrisponde ai sorgenti', r.status === 0, (r.stdout + r.stderr).trim());
  check('il pacchetto dichiara la sua versione', V.versione === '3.32.2', V.versione);
}

// 2. Ogni documento del codec è un documento del motore
for (const [f, md] of corpi) {
  const s = Sp.crea(md, dip);
  let n = null, errore = '';
  try { n = V.normalizza(s.stato.doc); } catch (e) { errore = e.message; }
  check(f + ': lo schema del motore accetta il documento', !!n, errore);
  if (!n) continue;
  Sp.rifirma(s, n);
  const u = Sp.verifica(s, n, { normalizza: V.normalizza });
  check(f + ': nel motore, a zero modifiche il corpo è identico', u.testo === md && u.riscritti === 0, 'riscritti ' + u.riscritti);
  check(f + ': nel motore, la verifica del salvataggio dice di sì', u.ok, JSON.stringify(u.problemi));
}

/* 3. Il giro intero. ⚠️ Si confronta in termini di CODEC, non del motore: un attributo che
   lo schema butta sparirebbe dai due lati di un confronto fatto dopo lo schema, e la prova
   resterebbe verde proprio quando deve diventare rossa. */
function attributiPersi(a, b, dove, out) {
  for (const [k, v] of Object.entries((a && a.attrs) || {})) {
    if (v == null) continue;
    const w = b && b.attrs ? b.attrs[k] : undefined;
    if (JSON.stringify(v) !== JSON.stringify(w)) out.push(dove + ' ' + a.type + '.' + k + ': ' + JSON.stringify(v) + ' → ' + JSON.stringify(w));
  }
  for (const [k, m] of ((a && a.marks) || []).entries()) attributiPersi(m, b && b.marks && b.marks[k], dove + '>' + m.type, out);
  ((a && a.content) || []).forEach((x, i) => attributiPersi(x, b && b.content && b.content[i], dove + '/' + i, out));
  return out;
}
for (const [f, md] of corpi) {
  const codec = C.leggi(md, dip).doc, n = V.normalizza(codec);
  const persi = attributiPersi(codec, n, '', []);
  check(f + ': ogni attributo che il codec scrive sopravvive allo schema del motore', !persi.length, persi.slice(0, 3).join(' · '));
  const tutto = C.scrivi(n, { originali: new Map(), coda: '' }, dip).testo;
  const a = senzaServizio(codec).content, b = senzaServizio(C.leggi(tutto, dip).doc).content;
  const i = a.findIndex((x, k) => JSON.stringify(x) !== JSON.stringify(b[k]));
  check(f + ': codec → motore → codec, tutto riscritto, ogni blocco torna lo stesso', i < 0 && a.length === b.length,
    i < 0 ? a.length + ' contro ' + b.length + ' blocchi' : 'blocco ' + (i + 1) + ': ' + JSON.stringify(a[i]).slice(0, 160) + ' → ' + JSON.stringify(b[i]).slice(0, 160));
}

/* 4. Invio in una cella va a capo DENTRO la cella (un hardBreak): l'a capo deve arrivare nel
   file come a capo della cella, e tornare uguale rileggendo. */
{
  const T2 = require('../App/assets/appunti/tabelle.js');
  const md = 'Prima.\n\n' + T2.scrivi({ version: 1, header: true, style: {}, rows: [['A', 'B'], ['uno', 'due']] }) + '\n';
  const s = Sp.crea(md, dip), doc = V.normalizza(s.stato.doc);
  Sp.rifirma(s, doc);
  const cella = doc.content[1].content[1].content[1].content[0];
  cella.content = [{ type: 'text', text: 'due' }, { type: 'hardBreak' }, { type: 'text', text: 'righe' }];
  const u = Sp.verifica(s, V.normalizza(doc), { normalizza: V.normalizza });
  const t = T2.leggi(u.testo.split('\n'), 2);
  check('Invio in una cella: l’a capo arriva nel file come a capo della cella', u.ok && t && t.tabella.rows[1][1] === 'due\nrighe', u.testo.slice(0, 200));
  const riletto = V.normalizza(C.leggi(u.testo, dip).doc).content[1].content[1].content[1].content[0].content.map(x => x.type);
  check('Invio in una cella: riletto, è di nuovo un a capo nella cella', JSON.stringify(riletto) === '["text","hardBreak","text"]', JSON.stringify(riletto));
}

/* 5. Le altezze delle righe (versione 2, 17 novembre): lo schema del motore le deve tenere, o una
   tabella toccata nella Scrittura visuale le perderebbe riscrivendosi. */
{
  const T3 = require('../App/assets/appunti/tabelle.js');
  const md = T3.scrivi(T3.altezzaRiga({ version: 1, header: true, style: {}, rows: [['A', 'B'], ['uno', 'due']] }, 1, 12)) + '\n';
  const codec = C.leggi(md, dip).doc, n = V.normalizza(codec);
  const persi = attributiPersi(codec, n, '', []);
  check('altezze: lo schema del motore le tiene', !persi.length, persi.join(' · '));
  const s = Sp.crea(md, dip), doc = V.normalizza(s.stato.doc); Sp.rifirma(s, doc);
  doc.content[0].content[1].content[0].content[0].content = [{ type: 'text', text: 'UNO' }];
  const u = Sp.verifica(s, V.normalizza(doc), { normalizza: V.normalizza });
  check('altezze: una cella cambiata nella superficie non le perde', u.ok && T3.leggi(u.testo.split('\n'), 0).tabella.heights[1] === 12, u.testo);
}

/* 6. ⚠️ Gli a capo (Invio con le maiuscole, o Invio per uscire da un riquadro) in testa, in fondo o
   doppi, in ogni contenitore: l'appunto deve restare salvabile, e il file non deve perdere testo.
   Prima un a capo in fondo a un riquadro rendeva l'appunto non salvabile (visto dall'utente). */
{
  const T4 = require('../App/assets/appunti/tabelle.js');
  const casi = { paragrafo: 'Ciao.\n\nddfdf\n', riquadro: 'Ciao.\n\n> [!nota] Nota\n> ddfdf\n', citazione: 'Ciao.\n\n> ddfdf\n', elenco: 'Ciao.\n\n- ddfdf\n- altra\n', cella: 'Ciao.\n\n' + T4.scrivi({ version: 1, header: true, style: {}, rows: [['A'], ['ddfdf']] }) + '\n' };
  const forme = { fine: c => [...c, { type: 'hardBreak' }], testa: c => [{ type: 'hardBreak' }, ...c], doppio: c => [...c, { type: 'hardBreak' }, { type: 'hardBreak' }, { type: 'text', text: 'dopo' }], 'fine doppio': c => [...c, { type: 'hardBreak' }, { type: 'hardBreak' }] };
  const para = d => { let p = null; (function v(n) { if (p) return; if (n.type === 'paragraph' && (n.content || []).some(x => x.text === 'ddfdf')) { p = n; return; } (n.content || []).forEach(v); })(d); return p; };
  for (const [nome, md] of Object.entries(casi)) for (const [forma, fa] of Object.entries(forme)) {
    const s = Sp.crea(md, dip), doc = V.normalizza(s.stato.doc); Sp.rifirma(s, doc);
    const p = para(doc); p.content = fa(p.content);
    const u = Sp.verifica(s, V.normalizza(doc), { normalizza: V.normalizza });
    check('a capo ' + forma + ' in ' + nome + ': si salva, senza perdere testo', u.ok && u.testo.includes('ddfdf') && (forma !== 'doppio' || u.testo.includes('dopo')), JSON.stringify(u.problemi || []).slice(0, 200));
  }
}

/* Eliminare una figura prima di un paragrafo non deve unire i due paragrafi al salvataggio. */
{
  const prima = 'Prima *in corsivo*.';
  const dopo = '**Dopo** [Fonte](https://example.org/figura).';
  const md = `${prima}\n![Figura di prova](album:abcdef123456)\n${dopo}\n`;
  const s = Sp.crea(md, dip), doc = V.normalizza(s.stato.doc);
  Sp.rifirma(s, doc);
  check('figura fra due paragrafi: riconosciuta dalla Scrittura visuale', doc.content[1]?.type === 'zainoFigura');
  doc.content.splice(1, 1);
  const u = Sp.verifica(s, V.normalizza(doc), { normalizza: V.normalizza });
  check('figura eliminata: conserva entrambi i paragrafi, i corsivi, il grassetto e il link', u.ok && u.testo === `${prima}\n\n${dopo}\n`, u.ok ? u.testo : JSON.stringify(u.problemi));
}

/* I marcatori del corsivo possono stare fuori o dentro l'etichetta del rimando. */
{
  const opt = { normalizza: V.normalizza };
  const ev = '[==«Lanterna di prova»==](ev:abcdef123456)';
  const casi = [
    ['evidenza', `*${ev}*`],
    ['evidenza con corsivo interno', '[==*«Lanterna di prova»*==](ev:abcdef123456)', `*${ev}*`],
    ['PDF', '_[Fonte di prova](pdf:01#p=2)_', '*[Fonte di prova](pdf:01#p=2)*'],
    ['web', '*[Sito di prova](https://example.test/)*'],
    ['video', '*[Esperimento](video:01#t=12)*'],
    ['frase in corsivo', `*Cerca ${ev} qui*`],
    ['wiki e formula accanto alla keyword', `*${ev}* e *[[01-scheda|Rimando interno]]* e *$x$*`],
    ['corsivo parziale nel rimando', '[Fonte *di prova* lunga](pdf:01#p=2)'],
    ['corsivo intero e parziale in due rimandi', `*${ev}* e [Fonte *di prova* lunga](pdf:01#p=2)`],
  ];
  for (const [nome, originale, riscritto = originale] of casi) {
    const md = 'Prima.\n\n#### Titolo · ' + originale + '\n';
    const s = Sp.crea(md, dip), doc = V.normalizza(s.stato.doc), titolo = doc.content[1];
    Sp.rifirma(s, doc);
    check(nome + ' in corsivo: il titolo si può modificare', titolo.type === 'heading' && !s.stato.fragili.length);
    if (titolo.type !== 'heading') continue;
    doc.content[0].content[0].text = 'Dopo.';
    const intatto = Sp.verifica(s, doc, opt);
    check(nome + ' in corsivo: cambiare il paragrafo conserva il sorgente del titolo', intatto.ok && intatto.testo === md.replace('Prima.', 'Dopo.'));
    titolo.content[0].text = 'Titolo aggiornato · ';
    const u = Sp.verifica(s, doc, opt), riletto = V.normalizza(C.leggi(u.testo, dip).doc).content[1];
    check(nome + ' in corsivo: il titolo modificato si salva e si riapre con gli stessi segni e rimandi',
      u.ok && u.testo === 'Dopo.\n\n#### Titolo aggiornato · ' + riscritto + '\n' && JSON.stringify(riletto.content) === JSON.stringify(titolo.content),
      u.ok ? u.testo : JSON.stringify(u.problemi));
  }
  const dueRimandi = '#### *[==A==](ev:abcdef123456)[==B==](ev:abcdef123456)*';
  check('due rimandi adiacenti: il blocco resta protetto se riscrivendolo si fondono', C.leggi(dueRimandi, dip).doc.content[0].type === 'zainoOpaco');

  const citazione = '«*[==Passaggio di prova==](ev:abcdef123456)*»';
  for (const [prefisso, tipo] of [['', 'paragraph'], ['####  ', 'heading']]) {
    const md = 'Riga iniziale.\n\n' + prefisso + citazione + '\n';
    const s = Sp.crea(md, dip), doc = V.normalizza(s.stato.doc), blocco = doc.content[1];
    Sp.rifirma(s, doc);
    check(tipo + ': la keyword in corsivo in fondo resta modificabile', blocco.type === tipo);
    if (blocco.type !== tipo) continue;
    check(tipo + ': aprire conserva anche gli spazi e le virgolette già presenti', Sp.verifica(s, doc, opt).testo === md);
    blocco.content[0].text = 'Inizio «';
    const u = Sp.verifica(s, doc, opt);
    check(tipo + ': modificare vicino alla keyword conserva corsivo e rimando',
      u.ok && u.testo.endsWith('Inizio ' + citazione + '\n'), Sp.inParole(u.problemi));
  }
}

/* La verifica deve ritrovare il sorgente di un blocco conservato anche dopo una modifica altrove. */
{
  const tabella = T.scrivi({ version: 2, header: true, style: {}, rows: [['A']], cells: [[{ font: 'Georgia, serif' }]] });
  const prima = 'Riga di prova ·Testo', dopo = 'Riga di prova · Testo';
  const opt = { normalizza: V.normalizza };
  const md = `${prima}\n\n${tabella}\n`;
  const s = Sp.crea(md, dip), doc = V.normalizza(s.stato.doc);
  Sp.rifirma(s, doc);
  check('tabella con font di cella: entra come testo conservato', doc.content[1]?.type === 'zainoOpaco');
  const riga = doc.content[0].content[0];
  riga.text = dopo;
  const u = Sp.verifica(s, doc, opt);
  check('tabella con font di cella: lo spazio si salva e il blocco resta identico', u.ok && u.testo === `${dopo}\n\n${tabella}\n`, Sp.inParole(u.problemi));
  const danno = { ...u, testo: u.testo.replace('Georgia', 'Courier') };
  check('tabella con font di cella: un cambiamento nel blocco durante la scrittura viene rifiutato', !C.verifica(doc, s.stato, danno, dip, opt).ok);
  riga.text = prima;
  const annullato = Sp.verifica(s, doc, opt);
  check('tabella con font di cella: dopo Annulla il sorgente originale passa la verifica', annullato.ok && annullato.testo === md, Sp.inParole(annullato.problemi));
}

console.log((ko ? '✗' : '✓') + ' Motore della Scrittura visuale: ' + ok + ' controlli verdi, ' + ko + ' rossi su ' + corpi.length + ' campioni (pacchetto, schema, zero modifiche, giro intero)' + avviso);
if (ko) process.exitCode = 1;
