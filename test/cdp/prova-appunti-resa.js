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
 * dell'estrazione, in test/fixtures/appunti-parita/resa-renderNoteMd.json. Gli elenchi da
 * spuntare riportano la resa approvata con il marcatore grafico e gli stessi confini di riga.
 *
 *   STUDIA_RESA_REGISTRA=1 …  riscrive il riferimento (solo a codice vecchio, apposta)
 *
 * Riscritto una volta, apposta, il 18 novembre 2026: gli elenchi hanno livelli
 * (mdToHtml teneva il rientro e lo buttava). Cambiò un caso solo,
 * 01-callout-elenchi.md, e solo nei sottolivelli diventati elenchi dentro la voce.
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
    for (const k of Object.keys(rif)) for (const m of ['mappa', 'semplice']) A.equal(resa[k][m], rif[k][m], 'resa diversa dal riferimento: ' + k + ' (' + m + ')');
    // Il difetto corretto con l'estrazione: una riga «> [!…» che non è un riquadro bloccava
    // renderNoteMd in un ciclo senza fine. Ora diventa testo, e la resa finisce.
    const finita = await c.val(`(()=>{const t0=performance.now(),h=renderNoteMd('Testo\\n> [!nota2] Titolo\\n> corpo\\n\\n> [!] vuoto',{mappa:true});return {ms:performance.now()-t0,blocchi:(h.match(/class="mdb"/g)||[]).length};})()`);
    A(finita.blocchi >= 2 && finita.ms < 1000, 'una riga «> [!…» non riconosciuta non blocca più la resa: ' + JSON.stringify(finita));
    /* Una resa di figura o di tabella che fallisce diventa il riquadro «non leggibile», come
       prima dell'estrazione: non deve far saltare l'intero appunto. Si fa fallire apposta
       AppuntiFigure.html e AppuntiTabelle.html, e si rimettono com'erano. */
    const guasta = await c.val(`(()=>{const F=AppuntiFigure.html,T=AppuntiTabelle.html,out={};
      AppuntiFigure.html=function(){throw Error('figura guasta');};AppuntiTabelle.html=function(){throw Error('tabella guasta');};
      try{
        const md='Prima.\\n\\n![Sole|40%](album:abcdef123456)\\n\\n| a | b |\\n| --- | --- |\\n| 1 | 2 |\\n\\nDopo.';
        try{const h=renderNoteMd(md,{mappa:true});out.figura=/Figura non leggibile: figura guasta/.test(h);out.tabella=/Tabella non leggibile: tabella guasta/.test(h);out.resto=/Prima\\./.test(h)&&/Dopo\\./.test(h);out.blocchi=(h.match(/data-da="(\\d+)" data-a="(\\d+)"/g)||[]).join(' ');}
        catch(e){out.errore=e.message;}
      }finally{AppuntiFigure.html=F;AppuntiTabelle.html=T;}
      return out;})()`);
    A(!guasta.errore && guasta.figura && guasta.tabella && guasta.resto, 'una resa di figura o tabella che fallisce resta un riquadro «non leggibile»: ' + JSON.stringify(guasta));
    A(/data-da="2" data-a="2"/.test(guasta.blocchi) && /data-da="4" data-a="6"/.test(guasta.blocchi), 'il riquadro copre il segmento intero: ' + guasta.blocchi);
    /* Invariante 5, sull'app viva: i blocchi `.mdb` che renderNoteMd disegna e i blocchi del
       codec (App/assets/appunti/codec.js) non si accavallano MAI a metà — o uno sta dentro
       l'altro, o sono separati. Così un clic sul foglio A4 trova sempre il blocco che il
       codec riscrive. Di solito il codec è più fine (un titolo e il paragrafo sotto sono due
       blocchi); è più grosso per le voci d'elenco (la resa ne fa una per voce) e per un
       recinto che passa una riga vuota. */
    const Codec = require('../../App/assets/appunti/codec.js'), R = require('../../App/assets/rimandi/sintassi.js');
    const F = require('../../App/assets/appunti/figure.js'), T = require('../../App/assets/appunti/tabelle.js');
    const dip = { leggiRimando: R.leggi, leggiFigura: F.leggi, inizioFigura: F.inizio, scriviFigura: F.scrivi, leggiTabella: T.leggi, scriviTabella: T.scrivi };
    let coppie = 0;
    for (const [k, md] of Object.entries(casi)) {
      const blocchi = Codec.leggi(md, dip).mappa.filter(b => b.percorso.length === 1);
      const mdb = [...rif[k].mappa.matchAll(/class="mdb" data-da="(\d+)" data-a="(\d+)"/g)].map(m => ({ da: +m[1], a: +m[2] }));
      // Un blocco del codec che ne contiene più d'uno della resa: solo un elenco o un recinto (le eccezioni dette sopra).
      for (const b of blocchi) {
        const n = mdb.filter(x => b.da <= x.da && x.a <= b.a).length;
        A(n <= 1 || /List$|^codeBlock$/.test(b.tipo), 'il blocco del codec ' + b.tipo + ':' + b.da + '-' + b.a + ' di «' + k + '» ne contiene ' + n + ' della resa');
      }
      for (const { da, a } of mdb) {
        coppie++;
        const storto = blocchi.find(b => b.da <= a && da <= b.a && !(b.da <= da && a <= b.a) && !(da <= b.da && b.a <= a));
        A(!storto, 'blocco .mdb ' + da + '-' + a + ' di «' + k + '» accavallato a metà col blocco del codec ' + JSON.stringify(storto));
      }
    }
    console.log('✓ Resa degli appunti conforme al riferimento su ' + Object.keys(rif).length + ' casi (con e senza mappa dei blocchi); «> [!…» non blocca più la resa; una resa di figura o tabella che fallisce resta «non leggibile»; ' + coppie + ' blocchi .mdb mai accavallati coi blocchi del codec');
  }
  c.ws().close();
})().catch(e => { console.error(e); c.ws()?.close(); process.exitCode = 1; });
