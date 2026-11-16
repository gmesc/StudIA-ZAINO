'use strict';
/**
 * La resa degli appunti non cambia quando i suoi confini escono da renderNoteMd.
 *
 * Il Ticket 1 estrae dal monolite la regola che divide un appunto in blocchi
 * (appunti/segmenti.js), perché il codec dell'editor nuovo e l'anteprima la
 * condividano: due divisioni diverse vorrebbero dire blocchi (`.mdb[data-da]`)
 * che non coincidono, e il ponte A4 che clicca un blocco aprirebbe le righe
 * sbagliate. ⚠️ Un'estrazione si dichiara «pura» solo se l'HTML resta identico:
 * questa prova confronta renderNoteMd — con e senza mappa dei blocchi — su
 * tutto il corpus di parità e su casi limite (figura e tabella illeggibili,
 * riquadri attaccati, righe vuote, insecabile) con l'HTML registrato PRIMA
 * dell'estrazione, in test/fixtures/appunti-parita/resa-renderNoteMd.json.
 *
 *   STUDIA_RESA_REGISTRA=1 …  riscrive il riferimento (solo a codice vecchio, apposta)
 */
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), c = require('./cdp');
const DIR = path.join(__dirname, '..', 'fixtures', 'appunti-parita'), RIF = path.join(DIR, 'resa-renderNoteMd.json');
const casi = Object.fromEntries(fs.readdirSync(DIR).filter(f => f.endsWith('.md')).map(f => [f, fs.readFileSync(path.join(DIR, f), 'utf8').replace(/^---\n[\s\S]*?\n---\n?/, '').replace(/^\n+/, '')]));
// Casi limite dei rami di renderNoteMd che il corpus non tocca.
Object.assign(casi, {
  'limite · figura illeggibile': 'Prima.\n![Disegno](_disegni/1f2e3d4c-5b6a-4789-8abc-def012345678.svg)\n<!-- zaino-figura {"layer":"sopra"} -->\nDopo.',
  'limite · tabella illeggibile': 'Prima.\n\n```zaino-tabella\n{"version":9,"rows":[]}\n```\n\nDopo.',
  'limite · riquadri e figura attaccati': '> [!nota] Uno\n> corpo\n> [!dubbio]\n> due\n![Sole|40%](album:abcdef123456)\nTesto attaccato alla figura.',
  'limite · bianco in testa e in coda': '\n\n\nTesto.\n\n\n\n\n',
  'limite · elenchi per voce': '- uno\n- due\n- tre\n\n1. a\n2. b',
});
(async () => {
  await c.collega();
  for (let i = 0; i < 160 && !(await c.val('typeof renderNoteMd==="function"&&typeof AppuntiFigure!=="undefined"')); i++) await c.pausa(80);
  const vault = await c.val('window.vault.path');
  const resa = await c.val(`(()=>{const casi=${JSON.stringify(casi)},out={};for(const [k,md] of Object.entries(casi))out[k]={mappa:renderNoteMd(md,{mappa:true}),semplice:renderNoteMd(md)};return out;})()`);
  // Le immagini dell'album puntano alla cartella temporanea della corsa: si toglie, non si confronta.
  const pulisci = h => h.split(vault).join('<VAULT>');
  for (const k of Object.keys(resa)) for (const m of ['mappa', 'semplice']) resa[k][m] = pulisci(resa[k][m]);
  if (process.env.STUDIA_RESA_REGISTRA === '1') {
    fs.writeFileSync(RIF, JSON.stringify(resa, null, 1) + '\n');
    console.log('· riferimento registrato: ' + Object.keys(resa).length + ' casi');
  } else {
    const rif = JSON.parse(fs.readFileSync(RIF, 'utf8'));
    A.deepEqual(Object.keys(resa).sort(), Object.keys(rif).sort(), 'gli stessi casi del riferimento');
    for (const k of Object.keys(rif)) for (const m of ['mappa', 'semplice']) A.equal(resa[k][m], rif[k][m], 'resa diversa da prima: ' + k + ' (' + m + ')');
    // Il difetto corretto con l'estrazione: una riga «> [!…» che non è un riquadro bloccava
    // renderNoteMd in un ciclo senza fine. Ora diventa testo, e la resa finisce.
    const finita = await c.val(`(()=>{const t0=performance.now(),h=renderNoteMd('Testo\\n> [!nota2] Titolo\\n> corpo\\n\\n> [!] vuoto',{mappa:true});return {ms:performance.now()-t0,blocchi:(h.match(/class="mdb"/g)||[]).length};})()`);
    A(finita.blocchi >= 2 && finita.ms < 1000, 'una riga «> [!…» non riconosciuta non blocca più la resa: ' + JSON.stringify(finita));
    console.log('✓ Resa degli appunti identica a prima su ' + Object.keys(rif).length + ' casi (con e senza mappa dei blocchi); «> [!…» non blocca più la resa');
  }
  c.ws().close();
})().catch(e => { console.error(e); c.ws()?.close(); process.exitCode = 1; });
