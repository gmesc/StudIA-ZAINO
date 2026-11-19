/* La schermata dei crediti e delle licenze, sull'app viva.
 *
 * Che cosa promette:
 *  · l'elenco NON è più una costante nel renderer: arriva dal disco via
 *    `vault.crediti.leggi()`, e quindi conta tutti i pacchetti spediti, non i
 *    quindici che qualcuno aveva scritto a mano;
 *  · ogni voce mostra licenza e copyright, e il testo integrale della licenza è
 *    dentro l'app (nessun link a internet al posto dell'attribuzione);
 *  · la ricerca filtra, gli obblighi ci sono, e i bottoni esistono.
 *
 * ⚠️ Gira nello zaino sintetico, non sulla copia del vault:
 *   bash bin/prova-zaino.sh prova-crediti.js
 * Il perché è l'esportazione del NOTICE. Una volta accettava un percorso scritto
 * dalla prova; ora l'app apre SEMPRE il dialogo di salvataggio (un percorso scelto
 * dal renderer è ciò che lib/sicurezza-app.js non lascia più passare). Sull'app
 * vera quel dialogo è una finestra di sistema che nessuna prova può chiudere: il
 * 16 novembre 2026 questa prova è rimasta appesa un'ora, con la finestra aperta
 * sullo schermo dell'utente. Il runner sintetico (test/electron-chat-app.js)
 * risponde al dialogo leggendo «dialogo-salvataggio.json» dalla cartella dati.
 */
const S = require('path').join(__dirname, 'cdp.js');
const { collega, invia, val, clicca, pausa, partiPulito } = require(S);

let ko = 0;
function ok(n, atteso, avuto) {
  const a = JSON.stringify(atteso), b = JSON.stringify(avuto);
  if (a === b) { console.log('  ok  ' + n); return; }
  ko++; console.log('  KO  ' + n + '\n      atteso ' + a + '\n      avuto  ' + b);
}
function vero(n, avuto) { ok(n, true, !!avuto); }


/* ⚠️ Le prove girano in coda ad altre trentasei, e ognuna eredita lo schermo
   dell'ultima: un modale rimasto aperto copre la topbar, e il click su ⚙
   finirebbe sul suo fondo. Si parte richiudendo le superfici, non sperando. */
async function schermoPulito() {
  await val(`(()=>{
    ['settingsModal','creditsModal','guidaModal','mediaModal','atlante'].forEach(function(id){
      var m=document.getElementById(id); if(m) m.hidden=true; });
    ['crediti','guida','media','atlante'].forEach(function(k){ delete document.documentElement.dataset[k]; });
    if(typeof closePops==='function') closePops();
    return 1;})()`);
}

(async () => {
  await collega();
  /* ⚠️ Lanciata da sola è la PRIMA cosa che l'app di prova si sente chiedere, e la topbar
     non ha ancora misura («non cliccabile: #settingsBtn»): in catena non si vedeva perché
     trenta prove prima di lei avevano già dato all'app il tempo di disegnarsi. */
  for (let i = 0; i < 150; i++) {
    let pronta = false;
    try { pronta = await val(`(()=>{const e=document.getElementById('settingsBtn');return !!e&&e.getBoundingClientRect().width>0&&typeof zainoAttivo==='function'&&!!zainoAttivo();})()`); } catch (e) {}
    if (pronta) break;
    await pausa(100);
  }
  const vault = await val('window.vault.path');
  if (!String(vault).includes('studia-zaino-prova-')) throw new Error('Usare bin/prova-zaino.sh per questa prova');
  await partiPulito();
  await schermoPulito();

  // le impostazioni, e da lì il 🧙 dei crediti
  await clicca('#settingsBtn'); await pausa(200);
  await clicca('#creditsBtn');
  // l'inventario si legge dal disco: si aspetta che la lista si popoli
  for (let i = 0; i < 40; i++) {
    const n = await val(`document.querySelectorAll('#creditsBody li').length`);
    if (n > 20) break;
    await pausa(100);
  }

  vero('la finestra dei crediti è aperta', await val(`!document.getElementById('creditsModal').hidden`));

  const righe = await val(`document.querySelectorAll('#creditsBody li:not(.cred-gruppo)').length`);
  // Un elenco corto si fa parlare: di solito è l'errore di lettura, scritto nella finestra stessa.
  if (righe <= 50) console.log('   la finestra dice: ' + JSON.stringify(await val(`(document.getElementById('creditsTesta').textContent+' | '+document.getElementById('creditsBody').textContent).replace(/\\s+/g,' ').slice(0,400)`)) + ' · leggi(): ' + JSON.stringify(await val(`window.vault.crediti.leggi().then(function(r){return JSON.stringify(r).slice(0,300);},function(e){return 'ERRORE '+e.message;})`)));
  vero('l\'elenco ha più delle quindici voci scritte a mano di prima (' + righe + ')', righe > 50);

  vero('i gruppi sono intestati', await val(`document.querySelectorAll('#creditsBody li.cred-gruppo').length`) >= 4);
  vero('gli obblighi sono in testa', await val(`document.querySelectorAll('.cred-obb li').length`) >= 5);
  vero('il testo delle licenze è nell\'app', await val(`document.querySelectorAll('#creditsBody details').length`) > 50);
  vero('ogni voce dichiara una licenza', await val(
    `document.querySelectorAll('#creditsBody li:not(.cred-gruppo)').length === document.querySelectorAll('#creditsBody .c-lic').length`));
  vero('OpenMoji è dichiarata CC BY-SA', await val(
    `/CC BY-SA/.test(document.getElementById('creditsBody').textContent)`));
  vero('ffmpeg è dichiarato LGPL', await val(
    `/LGPL/.test(document.getElementById('creditsBody').textContent + document.getElementById('creditsTesta').textContent)`));
  vero('il bottone del NOTICE c\'è', await val(`!!document.getElementById('creditsNotice')`));

  /* la ricerca: filtra e non perde il fuoco.
     ⚠️ Si aspetta il FATTO, non il tempo (punto 17 dei gesti 2, 19 novembre 2026): il numero di voci che cambia, e poi che
     resti fermo per due letture. Prima la prova contava dopo 150 ms, e una volta nella sintetica ha visto 1 voce invece di 2.
     Se il numero non torna, la prova dice che cosa c'è nella lista e nel campo. */
  const voci = () => val(`document.querySelectorAll('#creditsBody li:not(.cred-gruppo)').length`);
  async function dopoIlCambio(prima) {
    let n = prima;
    for (let i = 0; i < 100 && n === prima; i++) { await pausa(30); n = await voci(); }
    for (let i = 0; i < 100; i++) { await pausa(30); const m = await voci(); if (m === n) break; n = m; }
    return n;
  }
  const lista = () => val(`'campo «'+(document.getElementById('creditsCerca')?.value??'assente')+'», lista: '+document.getElementById('creditsBody').textContent.replace(/\s+/g,' ').slice(0,300)`);
  const tutte = await voci();
  await val(`(()=>{const c=document.getElementById('creditsCerca');
    c.focus(); c.value='openmoji'; c.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
  const filtrate = await dopoIlCambio(tutte);
  if (filtrate !== 2) console.log('   ' + await lista());
  /* «openmoji» trova DUE voci dal 15 agosto: la libreria di emoji e l'icona
     dell'app (graduation cap 1F393), che è una voce a sé perché ha un'altra
     storia di licenza. La prova era stata scritta quando la voce era una. */
  ok('la ricerca restringe alle voci OpenMoji', 2, filtrate);
  vero('la ricerca tiene il fuoco', await val(`document.activeElement.id === 'creditsCerca'`));

  await val(`(()=>{const c=document.getElementById('creditsCerca');
    c.value=''; c.dispatchEvent(new Event('input',{bubbles:true})); return 1;})()`);
  const rimesse = await dopoIlCambio(filtrate);
  if (rimesse !== tutte) console.log('   ' + await lista());
  ok('svuotare la ricerca rimette tutto', tutte, rimesse);

  // il NOTICE si scrive davvero: l'app chiede dove, e il runner risponde al posto del dialogo
  const fs = require('fs'), path = require('path');
  const lab = path.dirname(vault), marker = path.join(lab, 'dati', 'dialogo-salvataggio.json');
  const dest = path.join(lab, 'studia-notice-prova.txt');
  const precedente = fs.existsSync(marker) ? fs.readFileSync(marker) : null;
  try {
    fs.writeFileSync(marker, JSON.stringify({ canceled: false, filePath: dest }));
    const esito = await val(`window.vault.crediti.notice()`);
    vero('il NOTICE si esporta', esito && esito.ok);
    vero('il NOTICE contiene i testi delle licenze',
      fs.existsSync(dest) && fs.readFileSync(dest, 'utf8').includes('Permission is hereby granted'));
    // …e chi annulla il dialogo non si ritrova un file scritto lo stesso
    try { fs.unlinkSync(dest); } catch (e) {}
    fs.writeFileSync(marker, JSON.stringify({ canceled: true }));
    const annullato = await val(`window.vault.crediti.notice()`);
    vero('annullare il dialogo non esporta niente', !(annullato && annullato.ok) && !fs.existsSync(dest));
  } finally {
    try { fs.unlinkSync(dest); } catch (e) {}
    if (precedente) fs.writeFileSync(marker, precedente); else fs.rmSync(marker, { force: true });
  }

  // Esc chiude i crediti prima delle impostazioni
  await invia('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', windowsVirtualKeyCode: 27 });
  await pausa(200);
  vero('Esc chiude i crediti', await val(`document.getElementById('creditsModal').hidden`));
  vero('…e lascia aperte le impostazioni', await val(`!document.getElementById('settingsModal').hidden`));

  // ⚠️ Si lascia lo schermo come lo si è trovato: le impostazioni restavano aperte sulla prova dopo.
  await val(`(()=>{var b=document.getElementById('settingsClose'); if(b) b.click(); return 1;})()`);
  await pausa(150);
  vero('e alla fine le impostazioni sono chiuse', await val(`document.getElementById('settingsModal').hidden`));

  console.log(ko ? '\n' + ko + ' controlli falliti' : '\n✓ tutti i controlli passati');
  process.exit(ko ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
