'use strict';
/**
 * pacchetto — un corso che diventa un file solo, e torna indietro.
 *
 * Serve a una cosa concreta: un docente prepara un corso e lo passa agli
 * allievi. Il pacchetto deve bastare da solo — capitoli, appunti se li si vuole
 * dare, video, PDF, pagine salvate, trascrizioni e indici — perché chi lo riceve
 * non ha il vault di chi lo ha fatto.
 *
 * Che cosa NON entra:
 *  - `_lavorazione/` — piano, schede, marcatore di protezione: roba della
 *    pipeline di chi ha costruito il corso, si rigenera, e il marcatore lo
 *    renderebbe di sola lettura a casa di chi lo riceve;
 *  - `APPUNTI/` quando l'autore sceglie di non darli: sono note personali, e
 *    con loro resta a casa `ALBUM/` — le immagini che l'autore ha ritagliato a
 *    mano dai documenti sono materiale personale come le sue note, e gli appunti
 *    che non partono sono esattamente quelli che le referenziano;
 *  - i `.DS_Store` del Finder.
 *
 * `MAPPE/` invece entra SEMPRE, e non ha una casella per escluderla: una mappa
 * è lavoro che non si rigenera — la vista generata sì, la copia che l'utente ha
 * modificato no — e un'esportazione che la perde non lo dice a nessuno. Il
 * silenzio è il guasto che in StudIA è già costato caro; qui si paga
 * qualche kilobyte per non ripeterlo.
 *
 * Le funzioni qui dentro non eseguono niente: preparano comandi e verificano
 * elenchi, così si provano senza toccare il disco. L'esecuzione sta in main.js.
 */

const path = require('path');
const mappe = require('./mappe');   // il nome della cartella si dichiara in un posto solo
const evidenze = require('./evidenze'); // e così il nome del file delle parole chiave
const album = require('./album');   // e così quello della cartella delle immagini ritagliate
const appunti = require('./appunti'); // e il nome della cartella delle versioni, che non si esporta
const {FILE_CORRENTE,FILE_STORICO,PREFIX_PROTETTA,PREFIX_CESTINATA,PREFIX_RECUPERI,PREFIX_REPLICA} = require('./presentazioni');

/** Estensione del pacchetto: si riconosce a occhio ed è uno zip normale. */
const EXT = '.studia.zip';

// La decisione usa soltanto il nome, prima anche dei metadati della cartella.
function esigiEsportabile(id) {
  if (typeof id !== 'string' || !id || /^[. -]/.test(id) || /[\\/\x00-\x1f:*?\[\]]/.test(id)) {
    throw Error('Nome della cartella non valido per l’esportazione.');
  }
  if (['mct','ct','loh','flow'].includes(id.normalize('NFKC').trim().replace(/[. ]+$/, '').toLowerCase())) {
    throw Error('Questo zaino è protetto: esportazione ZIP vietata.');
  }
}

/** Nome file proposto per un corso. */
function nomeFile(id) { return String(id || 'corso').replace(/[/\\:]/g, '-') + EXT; }

/**
 * I formati già compressi non si ricomprimono: su 10 GB di video significa
 * minuti risparmiati e nessun byte guadagnato.
 */
const GIA_COMPRESSI = ['mp4', 'mov', 'mkv', 'webm', 'avi', 'mpeg', 'mpg',
  'm4a', 'mp3', 'aac', 'flac', 'ogg', 'opus', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'zip'];

/**
 * I percorsi da lasciare fuori, in forma di pattern per `zip -x`.
 * La prima passata raccoglie le mappe ordinarie. La scrittura del pacchetto aggiunge
 * le revisioni confermate che hanno contenuto distinto dalla mappa con il nome originale.
 */
function esclusioni(id, opts) {
  const o = opts || {};
  const fuori = [id + '/_lavorazione/*', id + '/_lavorazione', '*/.DS_Store', '.DS_Store'];
  /* ⚠️ Le VERSIONI degli appunti non escono MAI, nemmeno quando gli appunti
     escono: sono una rete di sicurezza di questa macchina — le copie di ciò che
     stava per essere perso — non contenuto da spedire. In un pacchetto per gli
     allievi sarebbero rumore, e per giunta rumore fatto di stesure vecchie che
     l'autore ha riscritto apposta. */
  fuori.push(id + '/APPUNTI/' + appunti.VERSIONI + '/*', id + '/APPUNTI/' + appunti.VERSIONI);
  // Le revisioni v1 si valutano dopo la compressione della mappa originale.
  fuori.push(id + '/MAPPE/.*..v1.json', id + '/MAPPE/.*..ritiro-v1.json', id + '/MAPPE/.pubblica-*', id + '/MAPPE/.*.tmp-*');
  fuori.push(id + '/LIM/_cestino/*', id + '/LIM/_cestino');
  // I media si aggiungono separatamente, a partire dai documenti effettivamente nello ZIP.
  fuori.push(id + '/PRESENTAZIONI/*/assets/*');
  // Bozze e revisioni di recupero non si condividono, neppure con gli appunti.
  fuori.push(id + '/PRESENTAZIONI/*/_bozza.json', id + '/PRESENTAZIONI/*/_bozza-*.json', id + '/PRESENTAZIONI/*/_precedente.json');
  fuori.push(id + '/PRESENTAZIONI/*/_precedente-salvata.json', id + '/PRESENTAZIONI/*/_origine-presentazione.json');
  fuori.push(id + '/PRESENTAZIONI/*/_origine-salvata.json', id + '/PRESENTAZIONI/' + PREFIX_CESTINATA + '*');
  fuori.push(id + '/PRESENTAZIONI/*/.*.tmp-*', id + '/PRESENTAZIONI/*/assets/.*.tmp-*', id + '/PRESENTAZIONI/.salvataggio*');
  fuori.push(id + '/PRESENTAZIONI/' + PREFIX_PROTETTA + '*/' + FILE_STORICO);
  fuori.push(id + '/PRESENTAZIONI/' + PREFIX_RECUPERI + '*', id + '/PRESENTAZIONI/.presenta-tmp-*');
  fuori.push(id + '/PRESENTAZIONI/' + PREFIX_REPLICA + '*', id + '/PRESENTAZIONI/.*.tmp-*');
  for (const p of o.presentazioniCorrenti || []) fuori.push(id + '/PRESENTAZIONI/' + p + '/' + FILE_STORICO);
  for (const p of [...(o.presentazioniSeparate || []), ...(o.presentazioniIncomplete || [])]) {
    const cartella = id + '/PRESENTAZIONI/' + p;
    fuori.push(cartella + '/', cartella + '/*');
  }
  /* Un solo interruttore per gli appunti e per l'album: le immagini ritagliate a
     mano sono materiale personale come le note, e chi non condivide le proprie
     note non vuole condividere nemmeno i propri ritagli. È la stessa scelta già
     fatta per le parole chiave, che stanno dentro `APPUNTI/` e seguono quella
     casella senza averne una loro. */
  if (!o.appunti) {
    // Chat e ripasso conservano estratti personali; il registro è rigenerato nella copia condivisa.
    for (const nome of ['CHAT', 'RIPASSO', 'LIM', 'PRESENTAZIONI']) fuori.push(id + '/' + nome + '/*', id + '/' + nome);
    fuori.push(id + '/_fonti-ai.json');
    fuori.push(id + '/APPUNTI/*', id + '/APPUNTI');
    fuori.push(id + '/' + album.CARTELLA + '/*', id + '/' + album.CARTELLA);
  }
  return fuori;
}

/**
 * Comando per costruire il pacchetto. Gira con `cwd` = cartella `Corsi/`,
 * così dentro lo zip il primo livello è la cartella del corso e chi lo apre
 * si ritrova `TD74-DSA/` e non un mucchio di file.
 */
function comandoEsporta(id, destZip, opts) {
  esigiEsportabile(id);
  const args = ['-r', '-y', '-n', GIA_COMPRESSI.join(':'), destZip, id, '-x'].concat(esclusioni(id, opts));
  return { cmd: 'zip', args };
}

/** Comando per leggere l'indice di un pacchetto senza estrarlo. */
function comandoElenca(zip) { return { cmd: 'unzip', args: ['-Z1', zip] }; }

/** Comando per estrarre un pacchetto dentro `dove`. */
function comandoEstrai(zip, dove) { return { cmd: 'unzip', args: ['-q', '-o', zip, '-d', dove] }; }

// Ricontrolla i nomi effettivi: il primo salvataggio protetto può avvenire mentre zip sta leggendo.
function presentazioniCondivisibili(id, voci, correnti, separate=[]) {
  const attuali = new Set(correnti), autonome = new Set(separate), complete = new Set(), presenti = new Set();
  const dentro = voci.map(v=>v.trim().split('/')).filter(p=>p[0]===id&&p[1]==='PRESENTAZIONI');
  for (const p of dentro) if (p.length===4&&p[3]===FILE_CORRENTE) {
    if (p[2].startsWith(PREFIX_PROTETTA)) {
      const id=p[2].slice(PREFIX_PROTETTA.length);
      autonome.add(id);presenti.add(id);complete.add(p[2]);
    }
    else {attuali.add(p[2]);presenti.add(p[2]);}
  }
  if(correnti.some(id=>!presenti.has(id)))return false;
  return dentro.every(p=>!autonome.has(p[2])&&!p[2]?.startsWith('.salvataggio')&&!p[2]?.startsWith(PREFIX_CESTINATA)&&
    !p[2]?.startsWith(PREFIX_RECUPERI)&&!p[2]?.startsWith(PREFIX_REPLICA)&&!p[2]?.startsWith('.presenta-tmp-')&&
    !/^\..+\.tmp-/.test(p[2]||'')&&
    (!p[2]?.startsWith(PREFIX_PROTETTA)||complete.has(p[2]))&&
    !(p[3]===FILE_STORICO&&(attuali.has(p[2])||complete.has(p[2])))&&
    !p.slice(3).some(n=>/^(?:_bozza(?:-|\.json$)|_precedente(?:-salvata)?\.json$|_origine-(?:presentazione|salvata)\.json$|\..+\.tmp-)/.test(n)));
}

/**
 * Che cosa contiene il pacchetto: l'id del corso (la cartella al primo
 * livello) e un motivo, se non è un pacchetto StudIA valido.
 */
function esamina(righe) {
  const voci = (righe || []).map((r) => String(r).trim()).filter(Boolean);
  if (!voci.length) return { ok: false, motivo: 'il file è vuoto o non è uno zip leggibile' };
  const radici = new Set(voci.map((v) => v.split('/')[0]).filter(Boolean));
  if (radici.size !== 1) {
    return { ok: false, motivo: 'dentro non c\'è un corso solo, ma ' + radici.size + ' cartelle di primo livello' };
  }
  const id = [...radici][0];
  if (!voci.includes(id + '/_corso.md')) {
    return { ok: false, motivo: 'manca ' + id + '/_corso.md: non sembra un corso StudIA' };
  }
  const conta = (pre) => voci.filter((v) => v.startsWith(id + '/MATERIALI/' + pre + '/') && !v.endsWith('/')).length;
  const lezioni = new Set(voci
    .map((v) => v.split('/'))
    .filter((p) => p.length > 2 && /\.md$/.test(p[p.length - 1]) && !p[1].startsWith('_') &&
                   !['APPUNTI', 'MATERIALI', mappe.CARTELLA, album.CARTELLA].includes(p[1]))
    .map((p) => p[1]));
  return {
    ok: true, id, lezioni: lezioni.size,
    video: conta('Video'), audio: conta('Audio'), pdf: conta('PDF'), web: conta('Web'),
    trascrizioni: conta('Trascrizioni'),
    /* I ritagli delle figure: contati e detti, come le mappe. Un capitolo che
       mostra uno schema, aperto altrove senza i `.webp`, avrebbe una casella
       vuota e nessun modo di sapere perché — e le figure costano ore di
       rilettura, non secondi. */
    figure: conta('Figure'),
    appunti: voci.some((v) => v.startsWith(id + '/APPUNTI/') && v.endsWith('.md')),
    /* Contate e dette: chi importa deve poter verificare che le mappe siano
       arrivate. Una cosa che nessuno nomina è una cosa che si perde senza che
       nessuno se ne accorga. */
    mappe: voci.filter(v => {
      const [corso,cartella,nome,...resto]=v.split('/');
      return corso===id && cartella===mappe.CARTELLA && !resto.length && nome?.toLowerCase().endsWith(mappe.EXT) &&
        (!/^[._]/.test(nome) || require('./mappe-versioni-v1').originale(nome));
    }).length,
    /* Le immagini dell'album: contate come le mappe e per la stessa ragione. Un
       ritaglio è un gesto che non si rigenera — la pipeline rifà le figure di
       `MATERIALI/Figure/`, queste no — e un appunto che ne mostra una, aperto
       altrove senza il file, sarebbe un buco senza spiegazione. L'indice
       `_album.json` non si conta: è l'elenco, non un'immagine. */
    album: voci.filter((v) => v.startsWith(id + '/' + album.CARTELLA + '/') &&
      !v.endsWith('/') && !v.endsWith('/' + album.INDICE)).length,
    /* Le parole chiave viaggiano dentro `APPUNTI/`, quindi le porta o le lascia
       a casa lo stesso interruttore degli appunti — chi non condivide le
       proprie note non vuole condividere nemmeno le proprie evidenziature.
       Ma vanno NOMINATE, per la stessa ragione delle mappe: sono lavoro dello
       studente che non si rigenera. Sì/no e non un conteggio, perché stanno
       tutte in un file solo e da fuori lo zip non si sa quante siano. */
    evidenze: voci.some((v) => v === id + '/APPUNTI/' + evidenze.FILE),
    presentazioni:new Set(voci.map(v=>v.split('/')).filter(p=>p.length===4&&p[0]===id&&p[1]==='PRESENTAZIONI'&&
      [FILE_STORICO,FILE_CORRENTE].includes(p[3])).map(p=>p[2].startsWith(PREFIX_PROTETTA)?p[2].slice(PREFIX_PROTETTA.length):p[2])).size
  };
}

/** Un id libero: se «TD74-DSA» esiste già si prova «TD74-DSA-2», e via così. */
function idLibero(id, esiste) {
  if (!esiste(id)) return id;
  for (let i = 2; i < 100; i++) { const c = id + '-' + i; if (!esiste(c)) return c; }
  return id + '-' + Date.now();
}

/** Riassunto in italiano di che cosa si sta per importare. */
function descrizione(info) {
  if (!info || !info.ok) return '';
  const pezzi = [];
  if (info.lezioni) pezzi.push(info.lezioni + (info.lezioni === 1 ? ' lezione' : ' lezioni'));
  if (info.video) pezzi.push(info.video + ' video');
  if (info.audio) pezzi.push(info.audio + ' audio');
  if (info.pdf) pezzi.push(info.pdf + ' PDF');
  if (info.web) pezzi.push(info.web + ' pagine web');
  if (info.mappe) pezzi.push(info.mappe + (info.mappe === 1 ? ' mappa' : ' mappe'));
  if (info.figure) pezzi.push(info.figure + (info.figure === 1 ? ' figura' : ' figure'));
  // dette a parole, non solo contate: è la regola delle mappe — una cosa che
  // nessuno nomina è una cosa che si perde senza che nessuno se ne accorga
  if (info.album) pezzi.push(info.album + (info.album === 1 ? ' immagine dell\'album' : ' immagini dell\'album'));
  if (info.appunti) pezzi.push('gli appunti dell\'autore');
  if (info.presentazioni) pezzi.push(info.presentazioni + (info.presentazioni===1?' presentazione':' presentazioni'));
  return pezzi.join(' · ');
}

module.exports = { esigiEsportabile, EXT, GIA_COMPRESSI, MAPPE: mappe.CARTELLA, ALBUM: album.CARTELLA, nomeFile, esclusioni, comandoEsporta,
  comandoElenca, comandoEstrai, presentazioniCondivisibili, esamina, idLibero, descrizione, path };
