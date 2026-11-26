/* Pilota l'app viva via CDP. Gli eventi di mouse passano da
   Input.dispatchMouseEvent, cioè dalla stessa porta del mouse vero: un evento
   sintetico mandato sull'elemento salta il rilevamento del bersaglio e passa
   anche quando per l'utente non funziona niente. */
const WS = require('ws');
let ws, id = 0, attesi = new Map();

/* La porta la decide chi lancia le prove (`STUDIA_PORTA`), non questo file: due
   sessioni di prova sulla stessa porta si contenderebbero la stessa app, e le
   misure dell'una arriverebbero all'altra. */
const PORTA = process.env.STUDIA_PORTA || '8999';

async function collega() {
  let r;
  try { r = await fetch('http://localhost:' + PORTA + '/json'); }
  catch (e) {
    /* Un `fetch failed` nudo non dice niente a chi legge una suite: qui si dice che cosa vuol
       dire — e il runner, dal 7 settembre 2026, si ferma da solo quando l'app muore. */
    throw new Error('l\'app di prova non risponde su localhost:' + PORTA +
      ': è morta, non è partita, o STUDIA_PORTA è un altro numero');
  }
  const t = (await r.json()).find((x) => x.type === 'page');
  ws = new WS(t.webSocketDebuggerUrl, { perMessageDeflate: false });
  await new Promise((ok, ko) => { ws.on('open', ok); ws.on('error', ko); });
  ws.on('message', (raw) => {
    const m = JSON.parse(raw);
    if (m.id && attesi.has(m.id)) { attesi.get(m.id)(m); attesi.delete(m.id); }
  });
  /* ⚠️ Se l'app muore mentre un comando è in viaggio, la sua promessa non si chiude mai, il
     processo resta senza niente da fare ed esce ZITTO con codice 0: il runner lo conta VERDE.
     Successo il 6 settembre 2026 in prova-righello — sezione vuota nell'uscita, nessun rosso a
     suo nome, e 37 `fetch failed` a valle. Un verde che non ha misurato niente è la bugia
     peggiore che una prova possa dire. */
  ws.on('close', () => {
    if (!attesi.size) return;
    console.log('✗ la connessione CDP si è chiusa con ' + attesi.size +
      ' comandi in attesa: l\'app di prova è morta o è stata chiusa');
    process.exit(2);
  });
}
function invia(method, params) {
  /* ⚠️ Su un socket già chiuso `ws.send` NON lancia: scarta il messaggio in silenzio, la
     promessa resta appesa e il processo esce zitto con codice 0 — verde. È la seconda forma
     della stessa morte (la prima, il comando in viaggio, la prende il gestore di `close`):
     misurata il 7 settembre 2026 uccidendo l'app di prova apposta durante una pausa. */
  if (!ws || ws.readyState !== WS.OPEN) {
    console.log('✗ la connessione CDP non è aperta: l\'app di prova è morta o è stata chiusa');
    process.exit(2);
  }
  const n = ++id;
  return new Promise((ok) => { attesi.set(n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
}
async function val(expr) {
  const r = await invia('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result && r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails.exception));
  return r.result && r.result.result ? r.result.result.value : undefined;
}
// Raggiunge i comandi ripiegati con lo stesso gesto disponibile nei due banchi.
async function rivelaStrumentoAppunti(sel) {
  const chevron = await val(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    const bar=e?.closest('.editor-toolbar:not(.strumenti-aperti)'),host=bar?.closest('.note-host');
    const b=bar?.querySelector('.ncb-more');
    return host?.id && e!==b && !e.hidden && !e.getClientRects().length && b?.getClientRects().length
      ? '#'+host.id+' .ncb-more' : '';
  })()`);
  if (!chevron) return false;
  await clicca(chevron);
  return true;
}
async function clicca(sel) {
  const posizione = `(()=>{const e=document.querySelector(${JSON.stringify(sel)});
    if(!e) return null; const r=e.getBoundingClientRect();
    if(!r.width||!r.height) return null;
    return {x:Math.round(r.left+r.width/2), y:Math.round(r.top+r.height/2)};})()`;
  let p = await val(posizione);
  if (!p && await rivelaStrumentoAppunti(sel)) p = await val(posizione);
  if (!p) throw new Error('non cliccabile: ' + sel);
  await punta(sel, p);
  for (const type of ['mousePressed', 'mouseReleased']) {
    /* `buttons` come il mouse vero: 1 mentre il sinistro è premuto, 0 al rilascio. */
    await invia('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
  }
  return p;
}
/* Porta il puntatore sul punto e aspetta che il bersaglio lo senta sopra di sé (`:hover`), come la mano prima del clic.
   ⚠️ Punto 16 dei gesti 2 (19 novembre 2026). In prova-presenta-editor il clic su una voce del menu delle miniature si perdeva
   una volta ogni 10-20 corse: del clic il documento vedeva il solo rilascio, o niente. Il menu si era appena aperto SOPRA
   l'anteprima della slide, un iframe in sandbox che gira in un altro processo, e il browser smista il mouse fra i processi
   con una mappa che si aggiorna un fotogramma dopo: la pressione andava all'iframe. Non era `buttons` (con e senza, stessa
   caduta). Il movimento passa dalla stessa strada della pressione: quando il bersaglio è `:hover`, la mappa lo conosce e la
   pressione arriva a lui. Al più una ventina di tentativi, poi si preme comunque (un bersaglio coperto apposta). */
async function punta(sel, p) {
  for (let i = 0; i < 20; i++) {
    await invia('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'none', buttons: 0 });
    if (await val(`!!document.querySelector(${JSON.stringify(sel)})?.matches(':hover')`)) return true;
    await val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  }
  return false;
}
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Mette uno strumento a schermo passando dalla porta VERA.
 *
 * ⚠️ Esiste perché la porta è cambiata: «Appunti» e «Mappe» non sono più due
 * bottoni della topbar — si scelgono dalla tendina di un blocco del banco,
 * `select.bsel`. Le prove che cliccavano `#mappaBtn` cercavano un bottone che
 * non c'è più, e fallivano dicendo «non cliccabile» invece di «la mappa non si
 * apre»: due cose diverse, e la seconda sarebbe stata una bugia.
 *
 * Si sceglie il blocco che ospita GIÀ quello strumento, se c'è; altrimenti il
 * primo che non tiene il capitolo — perché scacciare il capitolo per fare posto
 * alla mappa renderebbe cieca ogni prova che poi guarda il testo.
 */
async function apriStrumento(nome) {
  /* ⚠️ Si passa da `bancoMostra`, e la prima versione di questo aiutante
     sbagliava proprio qui. Cercava di essere fedele fino in fondo — scrivere
     nella tendina e mandare un `change`, come farebbe una mano — ma nella forma
     a due blocchi le tendine di B e D esistono con ZERO opzioni e invisibili:
     scriverci dentro «mappa» non fa niente, e la prova falliva dicendo «la
     mappa non si apre» quando in realtà nessuno gliel'aveva chiesto.
     `bancoMostra` è la funzione che TUTTE le porte chiamano — la tendina, il
     menu, i gesti — quindi non è una scorciatoia che salta la logica: è la
     logica. Che la tendina ci arrivi davvero lo prova `prova-b2.js`, che è il
     posto giusto per provarlo una volta invece che in ogni file. */
  const fatto = await val(`(()=>{ try{ bancoMostra(${JSON.stringify(nome)}); }catch(e){ return String(e); }
    return bancoVisibile(${JSON.stringify(nome)}) ? 'a schermo' : 'non montato'; })()`);
  await pausa(700);
  return fatto;
}

/**
 * Riporta l'app a uno stato noto prima di cominciare.
 *
 * ⚠️ Le prove girano tutte contro la STESSA istanza, una dopo l'altra: quello
 * che una lascia aperto — la barra della selezione, un pannellino, un menu —
 * resta lì per la successiva, e siccome sono riquadri `position:fixed` possono
 * coprire proprio il bottone che la prova dopo va a premere. Il click parte, non
 * arriva, e il rosso accusa una funzione che non ha nessuna colpa.
 */
async function partiPulito() {
  await val(`(()=>{ try{ closePops(); }catch(e){}
    try{ selBarraChiudi(); selMenuChiudi(); }catch(e){}
    try{ mapMenuChiudi(); }catch(e){}
    /* ⚠️ Le forbici dell'album restano accese finché non le si spegne, e con
       loro accese un trascinamento sul documento disegna un rettangolo invece
       di selezionare testo: la prova dopo trovava «nessuna selezione» e
       accusava l'evidenziatore per uno strumento che aveva lasciato acceso
       un'altra. Successo davvero fra prova-album e prova-evidenze-pdf.
       ⚠️⚠️ E niente apici inversi in questo commento: sta dentro un template
       letterale, e uno di quelli lo chiude a metà. È la quarta volta. */
    try{ if(typeof albumRitaglioModo==='function') albumRitaglioModo(false); }catch(e){}
    try{ getSelection().removeAllRanges(); }catch(e){}
    document.querySelectorAll('.editor-toolbar .ncb-more[aria-expanded="true"]').forEach(b=>b.click());
    return 1; })()`);
  /* ⚠️ E la SOGLIA DELLA PIPELINE si dichiara già vista. Dal 31 agosto 2026,
     entrando nei corsi, l'app chiede motore AI e Python se mancano — e su
     un'istanza di prova mancano sempre, perché non ha chiavi. La card comparirebbe
     sopra l'app alla prima `cambiaModo('corso')` di qualunque prova, e i click
     finirebbero su di lei: successo davvero, tre prove rosse in un colpo. Chi
     quella soglia la vuole provare la riazzera da sé (`prova-primo-avvio`). */
  await val(`(async()=>{ try{ await window.vault.onboarding.pipelineVista(true); }catch(e){} return 1; })()`);
  await pausa(200);
}

/**
 * Come `partiPulito`, ma si pretende anche uno SCHERMO VUOTO.
 *
 * ⚠️ Da quando l app riapre da sé quello che avevi aperto — documento, media,
 * appunto: `apertoRipristina`, col segno in `localStorage` sotto
 * `studia.aperto` — una prova non parte più da zero: si ritrova addosso lo
 * strascico di chi è passato prima, e per giunta DOPO il reload, quindi
 * nessun `location.reload()` la salva. Misurato il 13 agosto con una sonda fra
 * una prova e l altra: `prova-menu` lasciava un appunto aperto, e
 * `prova-selezione-menu` non vedeva più comparire la barra della selezione
 * perché quell appunto era tornato davanti.
 *
 * ⚠️ Sta QUI e non dentro `partiPulito` perché il ripristino non è sporcizia:
 * è una promessa dell app, e tre prove del banco la misurano apposta. Chi
 * chiama questa funzione dichiara di volere il caso vergine; le altre trovano
 * il mondo com era, che è quello che devono trovare.
 */
async function partiVuoto() {
  await partiPulito();
  await val(`(()=>{
    try{ if(typeof closePdf==='function') closePdf(); }catch(e){}
    try{ if(typeof playerChiudi==='function') playerChiudi(); }catch(e){}
    try{ if(typeof NOTES!=='undefined' && NOTES.cur){ NOTES.cur=null; NOTES.dirty=false;
      if(typeof refreshNoteUI==='function') refreshNoteUI(); } }catch(e){}
    try{ localStorage.removeItem('studia.aperto'); }catch(e){}
    /* il guardiano del ripristino torna a zero: la prova dopo deve poterlo
       provare da capo, se è il suo mestiere */
    try{ if(typeof APERTO!=='undefined') APERTO.ripristinato=''; }catch(e){}
    return 1; })()`);
  await pausa(250);
}


/* ---- media veri per le prove --------------------------------------------
 *
 * ⚠️ Il vault di prova è una copia magra SENZA `MATERIALI/` (23 GB → 13 MB),
 * quindi un media vero lì dentro non c'è: va fabbricato. Prima queste prove
 * usavano un NOME inventato, e reggeva finché un media che non si apriva
 * falliva in silenzio. Dal 24 agosto 2026 non è più così — il player dice
 * perché e si rimette vuoto — e un fantasma non regge una barra: i media di
 * prova sono veri.
 */

/** Un WAV vero: PCM 16 bit, mono, 8 kHz, un sinusoide. Zero dipendenze. */
function wavDiProva(secondi) {
  const rate = 8000, n = rate * (secondi || 1), dati = Buffer.alloc(n * 2);
  for (let i = 0; i < n; i++) dati.writeInt16LE(Math.round(3000 * Math.sin(i / 20)), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + dati.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(dati.length, 40);
  return Buffer.concat([h, dati]);
}

/**
 * Un file media vero, scritto in `dove`, con `ffmpeg`. Torna il percorso, o
 * `''` se ffmpeg non c'è — e allora chi chiama SALTA la sua sezione dicendolo,
 * invece di fallire: ffmpeg non è un requisito del progetto.
 *
 * Un `.wav` non passa da qui: quello si fabbrica senza nessuno (`wavDiProva`).
 */
function mediaConFfmpeg(percorso) {
  const ext = require('path').extname(percorso).toLowerCase();
  const args = {
    '.mp4': ['-f', 'lavfi', '-i', 'testsrc=d=2:s=64x64:r=10', '-f', 'lavfi', '-i', 'sine=f=440:d=2',
             '-c:v', 'libx264', '-c:a', 'aac', '-shortest'],
    '.m4a': ['-f', 'lavfi', '-i', 'sine=f=440:d=2', '-c:a', 'aac'],
    '.aiff': ['-f', 'lavfi', '-i', 'sine=f=440:d=1', '-c:a', 'pcm_s16be']
  }[ext];
  if (!args) throw new Error('mediaConFfmpeg: non so fare un ' + ext);
  try {
    require('fs').mkdirSync(require('path').dirname(percorso), { recursive: true });
    require('child_process').execFileSync('ffmpeg', ['-y'].concat(args, [percorso]), { stdio: 'ignore' });
    return require('fs').existsSync(percorso) ? percorso : '';
  } catch (e) { return ''; }
}

/**
 * Il PDF che una prova vuole aprire deve essere VISIBILE dal contenitore attivo.
 *
 * ⚠️ `srcUrl` passa da `cartelle()` (lib/materiali.js), che mette in testa il contenitore
 * attivo e, se quello ha `MATERIALI/`, SI FERMA LÌ: `Fonti/` alla radice del vault non si
 * guarda più. Sull'app originale le prove «tornano ai corsi», e il corso nella copia magra
 * non ha `MATERIALI/`; sul fork non c'è dove tornare, e `prova-media-punto` lascia attivo uno
 * zaino che l'ha. Nove prove dei PDF stavano fra i CORSI per questo — e nessuna chiede un corso
 * (misurato il 7 settembre 2026: da sole, sul fork, 8 su 9 verdi).
 *
 * Se il documento non si vede, lo si mette DOVE l'app lo cercherebbe — `MATERIALI/PDF/` del
 * contenitore attivo, che è anche il posto in cui lo mette chi studia. Se si vede già, niente:
 * così sull'originale, in modalità corso, non cambia nulla.
 */
async function pdfVisibile(nome) {
  const url = await val(`window.vault.srcUrl(${JSON.stringify(nome)}, (typeof corsoAttivo==='function' && corsoAttivo())||'')`);
  if (url) return url;
  const fs = require('fs'), path = require('path');
  const vault = await val('window.vault.path');
  const sorgente = path.join(vault, 'Fonti', nome);
  if (!fs.existsSync(sorgente)) throw new Error('pdfVisibile: ' + nome + ' non sta in Fonti/ della copia di prova');
  const dir = await cartellaMateriale('Fonti');
  fs.copyFileSync(sorgente, path.join(dir, nome));
  console.log('   il documento non si vedeva dal contenitore attivo: messo in ' + path.relative(vault, dir));
  return await val(`window.vault.srcUrl(${JSON.stringify(nome)}, corsoAttivo())`);
}

/**
 * La cartella in cui SCRIVERE un materiale nuovo (`sub` = 'Fonti' | 'Media') perché il
 * contenitore attivo lo veda: dentro `MATERIALI/` del contenitore se ne ha una — è lì che
 * `cartelle()` si confina — altrimenti la cartella storica alla radice del vault. Le prove
 * che fabbricano un media (`prova-album` col suo video) passano di qui, per lo stesso motivo
 * per cui i PDF passano da `pdfVisibile`.
 */
async function cartellaMateriale(sub) {
  const fs = require('fs'), path = require('path');
  const vault = await val('window.vault.path');
  const c = await val(`(typeof corsoAttivo==='function' && corsoAttivo())||''`);
  const corsi = require(path.join(__dirname, '..', '..', 'lib', 'corsi.js'));
  const mat = require(path.join(__dirname, '..', '..', 'lib', 'materiali.js'));
  const dir = (c && mat.haMateriali(vault, c))
    ? path.join(corsi.cartella(vault, c), mat.CARTELLA, mat.nomeInCorso(sub))
    : path.join(vault, sub);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * Consegna all'app dei file come li consegnerebbe l'utente scegliendoli, e torna i percorsi
 * che l'app ha accettato.
 *
 * ⚠️ Perché esiste. Dal novembre 2026 l'app importa SOLO file scelti o trascinati («Importa
 * soltanto file selezionati o trascinati nell'app», lib/sicurezza-app.js): il renderer deve
 * consegnare un `File` vero, da cui il preload ricava il percorso e chiede la concessione al
 * processo principale (`file:selezionato`). Una stringa scritta in una prova non concede
 * niente — ed è giusto. Qui il `File` è vero: lo mette CDP in un `<input type=file>`, che è
 * ciò che fa il dialogo di sistema quando l'utente sceglie. Da lì in poi la strada è quella
 * dell'app, senza scorciatoie nel main.
 */
async function scegliFile(percorsi, opzioni) {
  await val(`(()=>{document.getElementById('provaSceltaFile')?.remove();const e=document.createElement('input');
    e.type='file';e.multiple=true;e.id='provaSceltaFile';e.hidden=true;document.body.append(e);return 1;})()`);
  const doc = await invia('DOM.getDocument', {});
  const nodo = await invia('DOM.querySelector', { nodeId: doc.result.root.nodeId, selector: '#provaSceltaFile' });
  const r = await invia('DOM.setFileInputFiles', { nodeId: nodo.result.nodeId, files: percorsi });
  if (r.error) throw new Error('scegliFile: ' + JSON.stringify(r.error));
  /* `opzioni.usa` è un'espressione che riceve `files`, i File veri: serve a chi deve consegnarli
     a una funzione dell'app che vuole proprio dei File (un trascinamento), non dei percorsi. */
  const usa = opzioni && opzioni.usa ? opzioni.usa : 'null';
  const esito = await val(`(async()=>{const e=document.getElementById('provaSceltaFile');
    const files=[...e.files], concessi=files.map(f=>window.vault.fonti.percorsoDi(f));
    let usato=null, errore='';
    try{ usato=await (${usa}); }catch(x){ errore=String(x&&x.message||x); }
    e.remove(); return {concessi, usato:usato===undefined?null:usato, errore}; })()`);
  if (esito && esito.errore) throw new Error('scegliFile: ' + esito.errore);
  const concessi = esito && esito.concessi;
  if (!concessi || concessi.length !== percorsi.length || concessi.some((x) => !x)) {
    throw new Error('scegliFile: l\'app non ha concesso ' + JSON.stringify(percorsi) + ' → ' + JSON.stringify(concessi));
  }
  return concessi;
}

/**
 * La voce scelta di un menu aperto si vede, in chiaro e in scuro: ha il fondo del contratto
 * (`--comando-selezionato-bg`, comandi.css) e le altre no. Il token si misura DENTRO il menu, con
 * un elemento di prova, così vale anche dove un contenitore lo ridefinisce.
 * ⚠️ Nasce dal menu del font: la regola della scelta perdeva contro quella delle voci a riposo
 * (`.tbtn`), e la voce in uso era uguale alle altre senza che nessuna prova lo vedesse.
 */
async function sceltaVisibile(menu) {
  const esito = {};
  const tema = await val('document.documentElement.dataset.theme');
  try {
    for (const t of ['chiaro', 'scuro']) {
      await val(`document.documentElement.dataset.theme=${JSON.stringify(t)}`);
      // Il fondo dei comandi ha una transizione: si legge quando è arrivato, non a metà strada.
      for (let i = 0; i < 30; i++) {
        if (await val(`(()=>{const m=document.querySelector(${JSON.stringify(menu)});return !m||!m.getAnimations({subtree:true}).length;})()`)) break;
        await pausa(100);
      }
      esito[t] = await val(`(()=>{const m=document.querySelector(${JSON.stringify(menu)});if(!m)return 'menu assente';
        const scelta=m.querySelector('[role=menuitemradio][aria-checked=true]'),altra=m.querySelector('[role=menuitemradio][aria-checked=false]');
        if(!scelta||!altra)return 'manca la voce scelta o un’altra voce';
        const prova=document.createElement('i');prova.style.background='var(--comando-selezionato-bg)';m.append(prova);const atteso=getComputedStyle(prova).backgroundColor;prova.remove();
        const fondo=e=>getComputedStyle(e).backgroundColor;
        if(!(fondo(scelta)===atteso&&fondo(altra)!==atteso))return {scelta:fondo(scelta),altra:fondo(altra),atteso};
        /* La spunta, misurata a schermo: icona check di UiIcone, centrata in altezza, con la misura,
           la distanza dal bordo e l'inizio del testo dei token --scelta-* di comandi.css, nella voce
           scelta e nelle altre. ⚠️ La maschera si confronta con l'icona vera, non col token: con
           --icon-check a «none» il segno diventerebbe un quadrato pieno, con l'OpenMoji un altro disegno. */
        const p2=document.createElement('i');p2.style.maskImage='url("'+UiIcone.uri('check')+'")';m.append(p2);const maschera=getComputedStyle(p2).maskImage;p2.remove();
        const segno=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e,'::before'),cs=getComputedStyle(e);
          const primo=[...e.childNodes].find(n=>n.nodeType===1?n.getClientRects().length:n.textContent.trim());let testo=null;
          if(primo){let q=primo.nodeType===1?primo.getBoundingClientRect():null;if(!q){const g=document.createRange();g.selectNodeContents(primo);q=g.getBoundingClientRect();}testo=Math.round((q.left-r.left)*10)/10;}
          const centro=parseFloat(s.top)+parseFloat(s.marginTop)+parseFloat(s.height)/2;
          return {contenuto:s.content,vista:s.visibility,posizione:s.position+'/'+cs.position,misura:s.width+'×'+s.height,sinistra:s.left,
            centrata:Math.abs(centro-r.height/2)<=0.5,maschera:s.maskImage===maschera,fondo:s.backgroundColor===cs.color,testo};};
        /* La geometria attesa si legge dai token di comandi.css, l'unico posto dove sta: la prova chiede
           che ogni menu la rispetti, e che i token ci siano (indefiniti, la misura sarebbe «auto»). */
        const tk=document.createElement('i');tk.style.cssText='position:absolute;width:var(--scelta-spunta);height:var(--scelta-spunta-x);left:var(--scelta-testo)';scelta.append(tk);
        const T=getComputedStyle(tk),geo={spunta:T.width,x:T.height,testo:Math.round(parseFloat(T.left)*10)/10};tk.remove();
        const atteso2=vista=>({contenuto:'""',vista,posizione:'absolute/relative',misura:geo.spunta+'×'+geo.spunta,sinistra:geo.x,centrata:true,maschera:true,fondo:true,testo:geo.testo});
        const ss=segno(scelta),sa=segno(altra);
        /* ⚠️ Senza i token tutto ricade a 0 px da tutte e due le parti e il confronto passerebbe: si
           chiede che siano scritti e che la spunta stia davanti al testo (visto il 17 novembre). */
        const rs=getComputedStyle(document.documentElement),scritti=['--scelta-spunta','--scelta-spunta-x','--scelta-testo'].every(k=>rs.getPropertyValue(k).trim());
        const sensata=parseFloat(geo.spunta)>0&&geo.testo>=parseFloat(geo.x)+parseFloat(geo.spunta);
        return scritti&&sensata&&JSON.stringify(ss)===JSON.stringify(atteso2('visible'))&&JSON.stringify(sa)===JSON.stringify(atteso2('hidden'))?true:{geo,scritti,sensata,spuntaScelta:ss,spuntaAltra:sa};})()`);
    }
  } finally {
    await val(`document.documentElement.dataset.theme=${JSON.stringify(tema || 'chiaro')}`);
  }
  return esito;
}

/* Le Impostazioni come le si è trovate (cancelletto del 19 novembre 2026): una prova che apre Impostazioni › TUNING e non le
   rimette lascia la scheda TUNING (anche in localStorage, che una prova dopo salva e rimette), e prova-campi, più avanti, trova
   1 campo invece di 12. `impostazioniPrima()` all'inizio, `impostazioniRimetti(prima)` nel finally. */
async function impostazioniPrima() {
  return val(`({scheda:document.querySelector('#settingsModal .set-tab[aria-selected="true"]')?.dataset.tab||'utente',chiuse:document.getElementById('settingsModal').hidden,memoria:localStorage.getItem('studia.settingsTab')})`);
}
async function impostazioniRimetti(p) {
  if (!p) return;
  await val(`(()=>{document.querySelectorAll('.tuning-finestra').forEach(d=>{try{d.close();}catch(e){}d.remove();});
    (document.querySelector('#settingsModal .set-tab[data-tab=${JSON.stringify(p.scheda)}]')||document.querySelector('#settingsModal .set-tab[data-tab=utente]'))?.click();/* una scheda che non c'è più («zaino», gesti 2) torna a «utente» */
    ${p.memoria === null ? "localStorage.removeItem('studia.settingsTab');" : 'localStorage.setItem("studia.settingsTab",' + JSON.stringify(p.memoria) + ');'}
    if(${p.chiuse}&&!document.getElementById('settingsModal').hidden)document.getElementById('settingsClose').click();return true;})()`);
}

async function fotoGesti(nome){
  const cartella=process.env.ZAINO_FOTO_GESTI;if(!cartella)return;
  const fs=require('node:fs'),path=require('node:path'),tema=await val('document.documentElement.dataset.theme');
  fs.mkdirSync(cartella,{recursive:true});
  try{for(const t of ['chiaro','scuro']){
    await val('document.documentElement.dataset.theme='+JSON.stringify(t));await pausa(300);
    const r=await invia('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(path.join(cartella,nome+'-'+t+'.png'),Buffer.from(r.result.data,'base64'));
  }}finally{await val('document.documentElement.dataset.theme='+JSON.stringify(tema||''));}
}
module.exports = { fotoGesti, collega, invia, val, clicca, punta, pausa, apriStrumento, rivelaStrumentoAppunti, partiPulito, partiVuoto, impostazioniPrima, impostazioniRimetti,
  wavDiProva, mediaConFfmpeg, pdfVisibile, cartellaMateriale, scegliFile, sceltaVisibile, ws: () => ws };
