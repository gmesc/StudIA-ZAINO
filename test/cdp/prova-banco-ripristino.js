/* Riaprire NON ridispone il banco — e ci rimette dentro quello che guardavi.
 *
 * ⚠️ Che cosa difende. Chiudendo l'app con la mappa a tutto banco («uno») e una
 * fonte aperta, all'avvio `apertoRipristina` chiamava `openPdf`, che chiama
 * `bancoMostra('fonte')`: non trovando le fonti a schermo, il banco CRESCEVA
 * per far posto — e `bancoAssegna` salvava la forma nuova. Con una fonte, un
 * media e un appunto aperti si riapriva in tre riquadri, e la disposizione
 * scelta era già sovrascritta sul disco. Dal lato di chi studia si vedevano due
 * cose insieme: «il banco non tiene la disposizione» e «la pagina del documento
 * invece sì» — perché la pagina sta nel vault e nessuno la riscriveva.
 *
 * ⚠️ E il seguito, dallo stesso giro: il banco ricordava il RIQUADRO, ma dentro
 * il riquadro tornava sempre la mappa GENERATA anche a chi aveva lasciato a
 * schermo una mappa sua. `MAPPA.mia.file` bastava dentro la sessione, ma viveva
 * in memoria: un riavvio la portava via. Ora il segno di QUALE mappa sta in
 * `studia.aperto`, accanto a fonte, media e appunto.
 *
 * La riapertura è vera: `Page.reload`, così passa dal boot — è lì che sta
 * il guasto, non nelle funzioni prese una per una.
 *
 *   ./test/cdp/con-vault-di-prova.sh prova-banco-ripristino.js
 */
const fs = require('node:fs'), path = require('node:path');
const { collega, val, clicca, invia, pausa, partiVuoto } = require('./cdp');

/* Il documento del vault globale, l'unico che la copia magra porta con sé
   (`con-vault-di-prova.sh` lascia fuori i `MATERIALI/`). Qui serve come
   SORGENTE da importare nel contenitore, non come fonte da aprire. */
const PDF_SORGENTE = 'Piano-di-studio-della-Scuola-dell-obbligo-ticinese.pdf';

let ko = 0;
function ok(n, atteso, avuto) {
  const a = JSON.stringify(atteso), b = JSON.stringify(avuto);
  if (a === b) { console.log('  ok  ' + n); return; }
  ko++; console.log('  KO  ' + n + '\n      atteso ' + a + '\n      avuto  ' + b);
}
function sezione(t) { console.log('\n== ' + t); }

async function finoA(expr, quanto) {
  const fine = Date.now() + (quanto || 12000);
  for (;;) {
    let v = null;
    try { v = await val(expr); } catch (e) { /* durante il reload l'app non risponde */ }
    if (v) return v;
    if (Date.now() > fine) return null;
    await pausa(200);
  }
}

async function ricarica() {
  const origine = await val('performance.timeOrigin');
  await invia('Page.reload');
  const caricata = await finoA(`performance.timeOrigin!==${origine} && typeof bancoStato==='function' && bancoStato().forma`, 20000);
  if (!caricata) throw Error('Il banco non è ripartito dal nuovo caricamento');
}

function nodoVisibile(id, testo) {
  return `document.querySelector(${JSON.stringify('#mappaSvg .mnodo[data-id="'+id+'"]')})?.textContent.includes(${JSON.stringify(testo)}) ? 1 : 0`;
}

async function apriDallaTendina(mappa) {
  const voce = '.menu-bolla:popover-open button[data-valore='+JSON.stringify(mappa.file)+']';
  await clicca('.bhead #mAmbito');
  await finoA(`!!document.querySelector(${JSON.stringify(voce)})`);
  await clicca(voce);
  return finoA(nodoVisibile(mappa.id, mappa.testo));
}

(async () => {
  await collega();
  const vault = fs.realpathSync(await val('window.vault.path'));
  if (!/^\/(?:private\/)?(?:tmp|var\/folders\/[^/]+\/[^/]+\/T)\/.*studia-(?:prove-|zaino-prova-)/.test(vault)) {
    throw Error('Serve un vault temporaneo di prova');
  }
  await partiVuoto();

  /* ⚠️ La fonte dev'essere DEL CONTENITORE, non una del vault globale: il
     ripristino controlla il segno contro `corpus.list(corso)`, e una fonte che
     non è in elenco non viene riaperta — la prova sarebbe verde senza aver
     misurato niente.
     ⚠️ Prima la si portava dentro con `fonti.importa` e un percorso scritto qui.
     L'app ora lo rifiuta, e fa bene («Importa soltanto file selezionati o
     trascinati nell'app», lib/sicurezza-app.js): un percorso arrivato dal
     renderer senza un gesto dell'utente è proprio ciò che quella regola ferma.
     Una prova non ha un dialogo da cui scegliere, quindi il documento lo si posa
     sul disco, dentro MATERIALI/ del contenitore: ciò che qui si misura è il
     ripristino del banco, non l'importazione. */
  sezione('Una fonte DEL contenitore: il ripristino non ne riapre altre');
  const elenco = `(async()=>((await window.vault.corpus.list(corsoAttivo()))||[]).filter(m=>/\\.pdf$/i.test(m.name)).map(m=>m.name))()`;
  let dentro = null;
  const gia = await val(elenco);
  if (gia && gia[0]) dentro = { nome: gia[0], importata: false };
  else {
    /* ⚠️ Non `pdfVisibile`: quella si ferma appena il documento SI VEDE, e dalla radice del
       vault si vede già — ma `corpus.list` elenca solo ciò che sta in MATERIALI/ del
       contenitore, e il ripristino guarda lì. La prima versione di questa riparazione era
       verde solo quando una prova prima aveva lasciato un PDF nel contenitore. */
    const corso = await val('corsoAttivo()');
    const corsi = require(path.join(__dirname, '..', '..', 'lib', 'corsi.js'));
    const mat = require(path.join(__dirname, '..', '..', 'lib', 'materiali.js'));
    const dir = path.join(corsi.cartella(vault, corso), mat.CARTELLA, mat.nomeInCorso('Fonti'));
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(path.join(vault, 'Fonti', PDF_SORGENTE), path.join(dir, PDF_SORGENTE));
    const ora = await val(elenco);
    dentro = ora && ora.includes(PDF_SORGENTE) ? { nome: PDF_SORGENTE, importata: true } : { errore: 'posato sul disco ma assente da corpus.list: ' + JSON.stringify(ora) };
  }
  if (!dentro || !dentro.nome) {
    console.log('  ✗ nessuna fonte nel contenitore, e non si è riusciti a posarne una: ' + JSON.stringify(dentro));
    process.exit(1);
  }
  console.log('   fonte: ' + dentro.nome + (dentro.importata ? ' (posata adesso)' : ' (era già lì)'));
  const F = JSON.stringify(dentro.nome);

  sezione('Si lascia l\'app come la lascia chi studia: fonte aperta, mappa a tutto banco');
  await val(`(()=>{ openPdf(${F}, 3, 'Prova'); return 1; })()`);
  await pausa(900);
  ok('il segno della fonte è stato scritto', dentro.nome,
    await val(`(JSON.parse(localStorage.getItem('studia.aperto')||'{}')[corsoAttivo()]||{}).fonte`));
  /* Questo è un GESTO, quindi il banco DEVE cambiare: è la disposizione che
     dopo il riavvio va ritrovata. */
  await val(`(()=>{ bancoForma('uno'); bancoAssegna('A','mappa'); return 1; })()`);
  await pausa(400);
  const prima = await val(`JSON.stringify(bancoStato())`);
  /* ⚠️ La pagina si LEGGE, non si dà per scontata: `openPdf` la limita a quelle
     che il documento ha davvero, e il vault di prova può portare un PDF di una
     pagina sola. Un 3 scritto qui misurerebbe il documento, non il ripristino. */
  const paginaPrima = await val(`ANTEPRIMA.page`);
  ok('il banco è a un blocco solo, con la mappa', ['uno', 'mappa'],
    await val(`[bancoStato().forma, bancoStrumentoIn('A')]`));

  sezione('Si riapre: la disposizione è quella di prima, non una cresciuta per far posto');
  await ricarica();
  /* ⚠️ Il ripristino è asincrono (legge i segni e l'elenco dal disco): si
     aspetta che ABBIA riaperto la fonte, o si misurerebbe un banco che nessuno
     ha ancora avuto occasione di scomporre — un verde per il motivo sbagliato. */
  const riaperta = await finoA(`(typeof ANTEPRIMA!=='undefined' && ANTEPRIMA && ANTEPRIMA.file===${F}) ? 1 : 0`, 15000);
  ok('la fonte è stata riaperta: il contenuto torna', 1, riaperta);
  ok('e con lei la pagina su cui si era', paginaPrima, await val(`ANTEPRIMA.page`));
  ok('il banco è rimasto quello che era', prima, await val(`JSON.stringify(bancoStato())`));
  ok('e sul disco non è stato riscritto', prima,
    await val(`JSON.stringify(BancoForme.normalizzaStato(JSON.parse(localStorage.getItem(bancoChiave())||'null')))`));
  ok('le fonti NON sono a schermo: la mappa ha ancora tutto il banco', [false, 'mappa'],
    await val(`[bancoVisibile('fonte'), bancoStrumentoIn('A')]`));

  sezione('E quando le fonti tornano a schermo, il documento è lì');
  await val(`(()=>{ bancoAssegna('A','fonte'); return 1; })()`);
  const disegnata = await finoA(`document.querySelectorAll('#pdfHost .page').length ? 1 : 0`, 20000);
  ok('il documento si disegna appena il suo strumento rientra', 1, disegnata);

  /* ⚠️ Il banco ricorda il RIQUADRO; dentro il riquadro tornava sempre la mappa
     GENERATA anche a chi aveva lasciato a schermo una mappa sua. `MAPPA.mia.file`
     bastava dentro la sessione, ma viveva in memoria: un riavvio la portava via. */
  sezione('Riapertura di una mappa personale scelta tra due mappe');
  const corso = await val('corsoAttivo()');
  const prove = [];
  const suffisso = Date.now().toString(36);
  try {
    await val("bancoAssegna('A','mappa')");
    for (const [nome, testo] of [['Bosco', 'Radice del bosco'], ['Fiume', 'Radice del fiume']]) {
      const titolo = `Prova ripristino ${nome} ${suffisso}`;
      const nata = await val(`(async()=>{
        if(!mappaPronta()) throw Error('Moduli MAPPE non pronti');
        let grafo={nodi:[],archi:[]};
        for(const testo of ${JSON.stringify([testo, 'Uno', 'Due'])}) grafo=MappaModifica.creaNodo(grafo,{testo});
        const r=await window.vault.mappe.salva(corsoAttivo(),null,{titolo:${JSON.stringify(titolo)},
          corso:corsoAttivo(),nodi:grafo.nodi,archi:grafo.archi,vista:{}});
        if(!r.file) throw Error(r.error||'Mappa di prova non salvata');
        return {file:r.file,id:grafo.nodi[0].id};
      })()`);
      prove.push({...nata, titolo, testo});
      await pausa(30); // Le due date di salvataggio devono essere distinguibili nell’elenco.
    }
    const [bosco, fiume] = prove;
    await val("mappaRegistro('mie')");
    await finoA("MAPPA.registro==='mie'");
    await val('mappaCaricaElenco().then(mappaAmbiti)');
    ok('Fiume è più recente di Bosco nell’elenco', [fiume.titolo, bosco.titolo],
      await val(`MAPPA.elenco.map(m=>m.titolo).filter(t=>${JSON.stringify(prove.map(m=>m.titolo))}.includes(t))`));

    for (const mappa of [fiume, bosco]) {
      ok(`il menu apre ${mappa.titolo}`, 1, await apriDallaTendina(mappa));
    }

    // Il segno può indicare il documento v1 conservato. Si verifica dove porta,
    // confrontandolo con il documento che si apre dalla voce visibile.
    const B = JSON.stringify(bosco.file);
    const leggiSegno = "JSON.parse(localStorage.getItem('studia.aperto')||'{}')[corsoAttivo()]?.mappa";
    const primaDelRiavvio = await val(leggiSegno);
    ok('la mappa scelta è segnata e punta al documento di Bosco', [bosco.titolo, bosco.testo, true],
      await val(`(async()=>{
        const corso=corsoAttivo(),api=window.vault.mappe;
        const segno=${JSON.stringify(primaDelRiavvio)};
        if(!segno?.startsWith('mie:')) return null;
        const salvata=await api.apri(corso,segno.slice(4));
        const dallaTendina=await api.apri(corso,${B});
        return [salvata.mappa?.titolo,salvata.mappa?.nodi.find(n=>n.id===${JSON.stringify(bosco.id)})?.testo,
          !!salvata.impronta&&salvata.impronta===dallaTendina.impronta];
      })()`));

    await ricarica();
    const tornata = await finoA(nodoVisibile(bosco.id, bosco.testo), 15000);
    ok('riaprendo si torna a Bosco, la mappa scelta prima del riavvio', 1, tornata);
    ok('la tendina mostra Bosco e la mappa più recente non è a schermo', [bosco.titolo, false],
      await val(`[document.querySelector('#mAmbito').selectedOptions[0]?.dataset.etichetta,
        Boolean(${nodoVisibile(fiume.id, fiume.testo)})]`));
    if (!tornata) {
      console.log('   riferimento prima: '+JSON.stringify(primaDelRiavvio)+
        '; riferimento dopo: '+JSON.stringify(await val(leggiSegno))+
        '; mappa a schermo: '+JSON.stringify(await val('MAPPA.mia.titolo')));
    }

    sezione('Modifica e salvataggio della mappa Bosco');
    // Anche se il ripristino ha scelto Fiume, si può verificare il salvataggio
    // richiamando Bosco dalla tendina, come farebbe chi usa l’app.
    if (!tornata) {
      const riaperta = await apriDallaTendina(bosco);
      ok('Bosco si riapre esplicitamente dalla tendina', 1, riaperta);
      if (!riaperta) throw Error('Impossibile verificare il salvataggio: la tendina non apre Bosco');
    }

    await clicca('#mAdatta');
    const nodo = '#mappaSvg .mnodo[data-id='+JSON.stringify(bosco.id)+']';
    const punto = await finoA(`(()=>{
      const g=document.querySelector(${JSON.stringify(nodo)}),rect=g?.querySelector('rect');
      if(!rect)return null;
      const r=rect.getBoundingClientRect(),x=Math.round(r.x+r.width/2),y=Math.round(r.y+r.height/2);
      return g.contains(document.elementFromPoint(x,y))?{x,y}:null;
    })()`);
    if (!punto) throw Error('Il nodo di Bosco non è raggiungibile neppure dopo Adatta');
    for (const type of ['mousePressed', 'mouseReleased']) {
      await invia('Input.dispatchMouseEvent',{type,...punto,button:'right',buttons:type==='mousePressed'?2:0,clickCount:1});
    }
    const rinomina = '#mapMenu[data-id='+JSON.stringify(bosco.id)+'] [data-az=rinomina]';
    if (!await finoA(`!!document.querySelector(${JSON.stringify(rinomina)})?.getClientRects().length`)) {
      throw Error('Il menu del nodo di Bosco non mostra Rinomina');
    }
    await clicca(rinomina);
    const campo = await finoA(`document.activeElement?.id==='mCampo'&&document.activeElement.value===${JSON.stringify(bosco.testo)}`);
    if (!campo) throw Error('Rinomina non ha aperto il testo del nodo di Bosco');
    const nuovoTesto = 'Radice del bosco aggiornata';
    await invia('Input.insertText',{text:nuovoTesto});
    for (const type of ['keyDown', 'keyUp']) {
      await invia('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
    }
    ok('il nodo modificato è disegnato e l’autosalvataggio termina', 1,
      await finoA(`(${nodoVisibile(bosco.id, nuovoTesto)})&&!mappaDaSalvare() ? 1 : 0`));
    try {
      await ricarica();
      if (!tornata) ok('Bosco riaperta dalla tendina dopo il secondo avvio', 1, await apriDallaTendina({...bosco,testo:nuovoTesto}));
      ok('la modifica riappare alla nuova apertura', 1, await finoA(nodoVisibile(bosco.id, nuovoTesto), 15000));
    } finally {
      // Una mappa scelta male a schermo non dice che i file siano andati persi.
      const mappe = require('../../lib/mappe');
      ok('sul disco cambia soltanto il nodo di Bosco', [nuovoTesto, fiume.testo],
        prove.map(({file,id})=>mappe.apri(vault,corso,file).mappa?.nodi.find(n=>n.id===id)?.testo));
    }
  } finally {
    sezione('Pulizia delle mappe create dalla prova');
    const mappe = require('../../lib/mappe');
    for (const {file} of prove) ok('rimossa la fixture '+file, true, mappe.rimuovi(vault, corso, file));
    try {
      await val(`(()=>{ closePdf(); bancoForma('due-col'); bancoAssegna('A','capitolo'); })()`);
      if (dentro.importata) {
        await val(`window.vault.fonti.elimina(corsoAttivo(), ${F})`);
      }
      await partiVuoto();
    } catch (errore) {
      ok('ripristinato lo stato del banco al termine della prova', true, errore.message);
    }
  }

  console.log(ko ? `\n✗ ${ko} controlli falliti` : '\n✓ tutti i controlli passati');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error('prova-banco-ripristino: ' + (e && e.message)); process.exit(1); });
