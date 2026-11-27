'use strict';
/**
 * fonti — i documenti che entrano in un contenitore, e il loro indice.
 *
 * Nello zaino i PDF li porta l'utente: li trascina dentro, e da quel momento
 * sono dell'app. Qui c'è che cosa vuol dire «portarli dentro»:
 *
 *   1. **si copiano**, non si linkano. Un file linkato è una fonte che si rompe
 *      appena lo si sposta, ed è il difetto di Braynr che il PIANO-BRAYNR
 *      (§0-ter) dice esplicitamente di non ereditare;
 *   2. **prendono un numero**, come i materiali di un corso: è quel numero che
 *      rende scrivibile un rimando `pdf:03#p=7`, cioè quel che lega una parola
 *      chiave al punto da cui viene;
 *   3. **si indicizzano per pagina**, e l'indice serve SOLO alla ricerca: non si
 *      mostra mai come testo. Senza, la lente della topbar in modalità zaino non
 *      cercherebbe niente.
 *
 * ⚠️ Chi ha letto il documento si scrive nell'indice (`motore`). Nello zaino è
 * `pdfjs` — il testo lo estrae il visualizzatore che è già nell'app, senza
 * Python e senza modelli. È la stessa regola di `lib/ocr.js`: un vault non deve
 * poter contenere indici di tre provenienze senza che si sappia quale.
 *
 * Niente DOM, niente Electron: gira in Node e si prova con `node test/fonti.js`.
 */

const fs = require('./permessi-disco').fs;
const path = require('path');
const crypto = require('crypto');
const corsi = require('./corsi');       // cartella(): risolve `Corsi/` e `Zaini/`
const nomi = require('../App/assets/fonti/nomi');
const mat = require('./materiali');     // CARTELLA, e il nome della sottocartella dei PDF
const ocrLib = require('./ocr');        // eScansione(): la soglia delle scansioni, in un posto solo
const formati = require('./formati-sicuri');

const SOTTO_PDF = 'PDF';
const SOTTO_INDICI = 'Indici-PDF';
/* Il registro delle fonti tolte. Vive accanto ai documenti e non dentro `PDF/`,
   che deve contenere documenti e basta. Vedi `elimina()` per che cosa ci sta
   dentro e perché. */
const RIMOSSI = '_rimossi.json';

function str(v) { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }

/** Il contenitore è una cartella dentro `Corsi/` o `Zaini/`, e nient'altro. */
function idValido(id) {
  const s = str(id);
  return !!s && s.indexOf('/') < 0 && s.indexOf('\\') < 0 && s.indexOf('..') < 0;
}

function dirPdf(vault, id) { return path.join(corsi.cartella(vault, id), mat.CARTELLA, SOTTO_PDF); }
function dirIndici(vault, id) { return path.join(corsi.cartella(vault, id), mat.CARTELLA, SOTTO_INDICI); }
function percorso(vault, id, nome) {
  if (!vault || !idValido(id) || !nome || path.basename(nome) !== nome || /[\\\x00]/.test(nome)) return '';
  return mat.trova(vault, 'Fonti', nome, id, true);
}

/** I documenti già dentro, in ordine. */
function elenco(vault, id) {
  if (!vault || !idValido(id)) return [];
  try {
    return mat.elenca(vault, 'Fonti', id, true).map(f => f.nome)
      .filter((n) => !n.startsWith('.') && /\.pdf$/i.test(n))
      .sort((a, b) => a.localeCompare(b, 'it'));
  } catch (e) { return []; }
}

/**
 * Il prossimo numero libero.
 *
 * ⚠️ Si guarda il MASSIMO, non il conteggio: cancellando il 02 di tre
 * documenti, il conteggio direbbe 3 e il numero 03 esisterebbe già. Due
 * materiali con lo stesso numero vogliono dire un rimando `pdf:03` che apre
 * quello sbagliato — senza errore.
 */
function prossimoNumero(nomi) {
  let max = 0;
  for (const n of (nomi || [])) {
    const m = /^(\d+)\b/.exec(str(n));
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return max + 1;
}

/** Il nome originale resta intero; il prefisso interno ha almeno quattro cifre. */
function nomeDestinazione(nomeOrigine, numero) {
  const base = path.basename(str(nomeOrigine)).replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ');
  return String(numero).padStart(4, '0') + ' - ' + (base && base.toLowerCase() !== '.pdf' ? base : 'documento.pdf');
}

/**
 * Copia dei documenti dentro il contenitore.
 *
 * Torna che cosa è entrato e che cosa no, **con il motivo**: un import che
 * ingoia in silenzio ciò che non capisce lascia l'utente a chiedersi dove sia
 * finito il suo file.
 */
function importaPdf(vault, id, sorgenti, quando) {
  if (!vault || !idValido(id)) return { copiati: [], scartati: [], error: 'contenitore non valido' };
  const dir = dirPdf(vault, id);
  try { fs.mkdirSync(dir, { recursive: true }); }
  catch (e) { return { copiati: [], scartati: [], error: e.message || 'cartella non creata' }; }

  const copiati = [], scartati = [];
  /* ⚠️ I numeri delle fonti TOLTE restano occupati finché la loro lapide vive.
     Misurato scrivendo la prova: tolto «01 dispensa.pdf», il documento
     importato subito dopo prendeva il numero 01 — e quando la dispensa tornava,
     nel contenitore c'erano due `01`. Un rimando `pdf:01` non avrebbe più
     saputo chi aprire, ed è esattamente il legame che la lapide esiste per
     salvare. Il numero di una fonte tolta è prenotato per il suo ritorno. */
  let numero = prossimoNumero(elenco(vault, id).concat(rimossi(vault, id).map((r) => r.nome)));
  for (const src of (Array.isArray(sorgenti) ? sorgenti : [])) {
    const p = str(src);
    if (!p) continue;
    if (!/\.pdf$/i.test(p)) { scartati.push({ file: path.basename(p), motivo: 'non è un PDF' }); continue; }
    const verifica = formati.verificaFile(p, { estensioni: formati.PDF });
    if (!verifica.ok) { scartati.push({ file: path.basename(p), motivo: verifica.error }); continue; }
    const imp = impronta(p);
    /* ⚠️ È il documento com'era PRIMA del riconoscimento del testo? Dopo l'OCR
       la copia nel contenitore ha un layer in più e quindi un'ALTRA impronta:
       chi ritrascina l'originale — che è rimasto identico, in casa sua — non
       sta portando un documento nuovo, sta riportando quello che c'è già. Senza
       questo controllo entrerebbe col numero successivo, e le evidenze fatte
       finora resterebbero sul gemello. L'impronta di prima sta nell'indice
       (`ocr.improntaOriginale`), scritta dal riconoscimento. */
    const gemello = imp ? gemelloOcr(vault, id, imp) : null;
    if (gemello && percorso(vault, id, gemello)) {
      scartati.push({ file: path.basename(p), motivo: 'già nello zaino come «' + gemello + '» (testo riconosciuto)' });
      continue;
    }
    /* ⚠️ È un RITORNO? Se questo contenuto era già stato tolto da qui, riprende
       il nome e il numero di allora: le evidenze, i ritagli, gli appunti e i
       nodi di mappa che lo nominavano tornano ad agganciarsi da soli, senza che
       si riscriva un solo file dell'utente. Il numero si riusa **solo** qui,
       dove l'impronta prova che è lo stesso documento — riciclarlo in generale
       farebbe puntare i vecchi `pdf:03` a un'altra cosa. */
    /* Il ritorno si riconosce da DUE impronte: quella del file com'era nel
       contenitore, e — se il testo era stato riconosciuto — quella dell'originale
       prima dell'OCR, che è ciò che l'utente ha ancora in mano e ritrascina. */
    const lapide = imp ? (rimossi(vault, id).filter((r) => r && (r.impronta === imp || r.improntaOriginale === imp))[0] || null) : null;
    let nome, tornata = false;
    if (lapide && !percorso(vault, id, lapide.nome)) { nome = lapide.nome; tornata = true; }
    else nome = nomeDestinazione(path.basename(p), numero);
    try { formati.copiaVerificata(p, path.join(dir, nome), { estensioni: formati.PDF }); }
    catch (e) { scartati.push({ file: path.basename(p), motivo: e.message || 'copia fallita' }); continue; }
    copiati.push({ da: p, nome, tornata, quando: str(quando) || new Date().toISOString() });
    /* La lapide si toglie solo quando il documento è tornato davvero al suo
       posto: un registro che dimentica una fonte ancora assente le negherebbe
       il riaggancio al tentativo dopo. */
    if (tornata) scriviRimossi(vault, id, rimossi(vault, id).filter((r) => r && r.impronta !== lapide.impronta));
    else numero++;
  }
  return { copiati, scartati, error: '' };
}

/** Una cartella scelta è un gruppo; i PDF delle sue sottocartelle ne fanno parte. */
function selezione(sorgenti) {
  const files = [], cartelle = [], scartati = [], appartenenza = new Map();
  function visita(p, gruppo) {
    let st;
    try { st = fs.lstatSync(p); }
    catch (e) { files.push(p); return; }
    if (st.isSymbolicLink()) { scartati.push({ file: path.basename(p), motivo: 'collegamento simbolico escluso' }); return; }
    if (!st.isDirectory()) { files.push(p); if (gruppo) appartenenza.set(p, gruppo); return; }
    if (!gruppo) {
      gruppo = { id: 'g-' + crypto.randomUUID(), nome: path.basename(p) };
      cartelle.push(gruppo);
    }
    let voci;
    try { voci = fs.readdirSync(p).sort((a, b) => a.localeCompare(b, 'it', { numeric: true })); }
    catch (e) { scartati.push({ file: path.basename(p), motivo: 'cartella non leggibile' }); return; }
    for (const f of voci) if (!f.startsWith('.')) visita(path.join(p, f), gruppo);
  }
  for (const p of Array.isArray(sorgenti) ? sorgenti : []) if (typeof p === 'string' && p) visita(path.resolve(p), null);
  return {files,cartelle,scartati,appartenenza};
}
function importa(vault, id, sorgenti, quando, preparata) {
  const {files,cartelle,scartati,appartenenza}=preparata||selezione(sorgenti);
  const archivio = require('./gruppi-fonti'), G = require('../App/assets/fonti/gruppi');
  let stato;
  if (cartelle.length) {
    const lettura = archivio.leggi(vault, id);
    if (lettura.error) return { copiati: [], scartati, error: lettura.error };
    stato = lettura.stato;
  }
  const r = importaPdf(vault, id, files, quando);
  r.scartati = scartati.concat(r.scartati);
  if (r.error || !cartelle.length) return r;
  stato = G.normalizza(stato, elenco(vault, id));
  for (const g of cartelle) {
    const membri = r.copiati.filter(f => appartenenza.get(f.da) === g);
    if (!membri.length) { r.scartati.push({ file: g.nome, motivo: 'nessun nuovo PDF importato dalla cartella' }); continue; }
    stato = G.crea(stato, g.id, g.nome);
    for (const f of membri) stato = G.sposta(stato, f.nome, g.id);
  }
  const salvato = archivio.salva(vault, id, stato);
  // Le copie riuscite restano visibili anche se il disco rifiuta l'organizzazione.
  if (salvato.error) r.avvisi = ['PDF importati senza raggruppamento. ' + salvato.error];
  return r;
}

/* ===========================================================================
   TOGLIERE UNA FONTE, SENZA STACCARE IL LAVORO CHE CI STA SOPRA
   ===========================================================================
   Una fonte non è un file: è il capo di un filo a cui sono legate evidenze,
   ritagli, appunti e nodi di mappa. Il legame è il NOME (`03 dispensa.pdf`),
   perché è il nome che compare nei rimandi `pdf:03#p=7`.

   Il guaio nasce al ritorno. Se domani si reimporta lo stesso PDF, prende il
   numero successivo libero — `12 dispensa.pdf` — e per l'app è un altro
   documento: le evidenze di prima restano orfane per sempre, pur avendo
   davanti il file da cui erano state prese.

   Il rimedio è una LAPIDE: togliendo la fonte si scrive in `_rimossi.json`
   l'impronta del suo contenuto insieme al nome che aveva. Reimportando, se
   l'impronta combacia, il documento **riprende il nome e il numero di prima** e
   tutto si riaggancia da sé — senza toccare un solo file dell'utente.

   ⚠️ L'impronta è del CONTENUTO, non del nome. Il nome è quello che l'utente
   può cambiare, e un riaggancio basato sul nome riattaccherebbe le evidenze di
   «dispensa.pdf» a un dispensa.pdf qualunque, che è peggio del non riagganciare.

   ⚠️ E il numero si riusa SOLO su impronta uguale. Riciclare un numero libero
   in generale farebbe puntare i vecchi `pdf:03` a un documento diverso: è la
   stessa azione con l'esito opposto, e la differenza è tutta nella prova che si
   tratti dello stesso documento.
*/

/** L'impronta del contenuto di un file. Sha1: qui serve a riconoscere, non a
 *  proteggere. Su un PDF da 50 MB costa una lettura, e si paga una volta sola. */
function impronta(percorso) {
  try {
    return crypto.createHash('sha1').update(fs.readFileSync(percorso)).digest('hex');
  } catch (e) { return ''; }
}

function percorsoRimossi(vault, id) {
  return path.join(corsi.cartella(vault, id), mat.CARTELLA, RIMOSSI);
}

/** Le lapidi di un contenitore. Un file illeggibile o storto vale «nessuna»:
 *  un registro rotto non deve impedire di importare un documento. */
function rimossi(vault, id) {
  if (!vault || !idValido(id)) return [];
  try {
    const d = JSON.parse(fs.readFileSync(percorsoRimossi(vault, id), 'utf8'));
    return Array.isArray(d && d.fonti) ? d.fonti : [];
  } catch (e) { return []; }
}

function scriviRimossi(vault, id, lista) {
  const p = percorsoRimossi(vault, id);
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify({ formato: 1, fonti: lista }, null, 1) + '\n', 'utf8');
    return '';
  } catch (e) { return e.message || 'registro non scritto'; }
}

/**
 * Toglie un documento dal contenitore e ne scrive la lapide.
 *
 * `cestina` è iniettata da chi chiama: nell'app è `shell.trashItem` di Electron,
 * così il file finisce nel Cestino di sistema e si recupera con un gesto. Qui
 * non si importa Electron — questo modulo gira in Node — e chi non passa niente
 * ottiene la cancellazione vera, che è ciò che serve alle prove.
 *
 * ⚠️ L'impronta si calcola PRIMA di togliere il file: dopo non c'è più niente da
 * leggere, e la lapide nascerebbe senza la sola cosa che la rende utile.
 */
async function elimina(vault, id, nome, opt) {
  const o = opt || {};
  if (!vault || !idValido(id)) return { error: 'contenitore non valido' };
  const f = path.basename(str(nome));
  if (!f || !/\.pdf$/i.test(f)) return { error: 'non è un documento' };
  const p = percorso(vault, id, f);
  try { if (!fs.statSync(p).isFile()) return { error: 'non è un file' }; }
  catch (e) { return { error: 'documento non trovato' }; }

  const imp = impronta(p);
  let pagine = 0, improntaOriginale = '';
  try {
    const idx = JSON.parse(fs.readFileSync(percorsoIndice(vault, id, f), 'utf8'));
    pagine = (idx.pages || []).length;
    /* ⚠️ Se il testo era stato RICONOSCIUTO, il file nel contenitore ha un layer
       in più e un'ALTRA impronta rispetto all'originale rimasto in casa
       dell'utente. Quella di prima la sa solo l'indice (`ocr.improntaOriginale`)
       — e l'indice fra due righe se ne va col documento. Senza portarsela nella
       lapide, chi ritrascina l'originale dopo averlo tolto non era «un ritorno»
       ma un documento nuovo col numero dopo, e le evidenze restavano appese al
       vecchio: misurato il 17 agosto 2026 nel laboratorio della guida, dove
       «02 Scheda fotografata» tolta e rimessa è tornata come «03». */
    improntaOriginale = str(idx.ocr && idx.ocr.improntaOriginale);
  } catch (e) { /* senza indice si vive: è un dato della lapide, non una condizione */ }

  try {
    if (typeof o.cestina === 'function') await o.cestina(p);
    else fs.unlinkSync(p);
  } catch (e) { return { error: e.message || 'documento non rimosso' }; }

  /* L'indice va via col documento: lasciarlo vuol dire una lente che trova
     pagine di un documento che non c'è più, e un click che non apre niente. */
  try { fs.unlinkSync(percorsoIndice(vault, id, f)); } catch (e) { /* poteva non esserci */ }

  const lista = rimossi(vault, id).filter((r) => r && r.impronta !== imp);
  const lapide = { nome: f, impronta: imp, pagine, tolto: str(o.quando) || new Date().toISOString() };
  if (improntaOriginale && improntaOriginale !== imp) lapide.improntaOriginale = improntaOriginale;
  lista.push(lapide);
  const err = scriviRimossi(vault, id, lista);
  /* ⚠️ Se la lapide non si scrive il documento è comunque già tolto: si dice, e
     non si finge che sia andato tutto bene. Chi legge saprà che reimportandolo
     non si riaggancerà da sé. */
  return { file: f, impronta: imp, error: '', avviso: err ? ('traccia non scritta: ' + err) : '' };
}

/**
 * Chi si appoggia a questo documento: evidenze, appunti, mappe, ritagli.
 *
 * ⚠️ Si chiede PRIMA di togliere, e chi non può rispondere lo dice: un file che
 * non si legge potrebbe contenere un riferimento, e «non lo so» non è «no». È
 * la regola già scritta in `lib/album.js` per le immagini, e vale qui per lo
 * stesso motivo — chi conferma deve sapere che cosa sta staccando.
 *
 * Non impedisce niente: la traccia lasciata da `elimina()` fa sì che un ritorno
 * riagganci tutto. Serve a dire quanto lavoro c'è appeso, perché «togliere una
 * fonte» e «togliere una fonte da cui hai preso quarantatré parole chiave»
 * meritano due decisioni diverse.
 */
function usi(vault, id, nome) {
  const out = { evidenze: 0, appunti: [], mappe: [], ritagli: 0, quanti: 0, illeggibili: [], error: '' };
  if (!vault || !idValido(id)) { out.error = 'contenitore non valido'; return out; }
  const f = path.basename(str(nome));
  if (!f) { out.error = 'documento non valido'; return out; }
  const base = corsi.cartella(vault, id);

  /* ⚠️ Evidenze e ritagli si chiedono ai LORO moduli, non rileggendo il JSON a
     mano: sanno già che una lista può essere un array o un oggetto con dentro
     l'array, e sanno potare i doppioni. Due lettori dello stesso file divergono
     al primo cambio di formato — e lì il conto sbagliato lo si scoprirebbe
     davanti a una conferma di cancellazione, cioè troppo tardi. */
  const letteEv = require('./evidenze').leggi(vault, id);
  if (letteEv.error) out.illeggibili.push('_evidenze.json');
  out.evidenze = (letteEv.evidenze || []).filter((x) => x && x.materiale === f).length;

  /* Appunti e mappe possono nominarlo in due modi: nel campo `materiale` (da
     dove nascono) oppure dentro un rimando `pdf:NN` scritto nel testo. Si cerca
     il NOME e il suo NUMERO, che è la forma con cui compare nei rimandi. */
  const num = nomi.numero(f) || '';
  const re = new RegExp(escapeRe(f) + (num ? '|pdf:' + num + '(?![0-9])' : ''));
  for (const [cart, ext, dove] of [['APPUNTI', /\.md$/i, 'appunti'], ['MAPPE', /\.json$/i, 'mappe']]) {
    let files = [];
    try { files = fs.readdirSync(path.join(base, cart)); }
    catch (e) { if (e.code !== 'ENOENT') out.illeggibili.push(cart + '/'); continue; }
    for (const nf of files.sort()) {
      if (!ext.test(nf)) continue;
      try {
        if (cart==='MAPPE' ? !require('./mappe-versioni-v1').visibile(path.join(base,cart),nf) : /^[._]/.test(nf)) continue;
        if (re.test(fs.readFileSync(path.join(base, cart, nf), 'utf8'))) out[dove].push(nf);
      }
      catch (e2) { out.illeggibili.push(nf); }
    }
  }

  /* I ritagli dell'album portano il documento da cui sono stati presi. */
  const letteAl = require('./album').leggiIndice(vault, id);
  if (letteAl.error) out.illeggibili.push('_album.json');
  out.ritagli = (letteAl.voci || []).filter((x) => x && x.materiale === f).length;

  out.quanti = out.evidenze + out.appunti.length + out.mappe.length + out.ritagli;
  return out;
}

function escapeRe(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/**
 * Cambia il NOME di un documento, tenendo in piedi tutto ciò che lo nomina.
 *
 * ⚠️ IL NUMERO NON SI TOCCA. `03` non è decorazione: è ciò che scrivono i
 * rimandi (`pdf:03#p=7`) negli appunti, nelle mappe e nei capitoli. Cambiarlo
 * vorrebbe dire rincorrere ogni rimando di ogni file per riscriverne uno solo
 * — e sbagliarne uno significa un link che apre il documento sbagliato senza
 * dire niente. Si cambia la parte leggibile e basta: il legame resta.
 *
 * ⚠️ IL NOME PER ESTESO, invece, è citato in sei posti — è l'elenco che `usi()`
 * legge per dire «a questo documento sono appesi 43 lavori»: il file in
 * `MATERIALI/PDF/`, il suo indice in `Indici-PDF/`, il campo `materiale` di
 * `_evidenze.json` e di `_album.json`, il testo degli appunti e delle mappe, e
 * il `nome` scritto sulle lapidi di `_rimossi.json`. Rinominare toccandone cinque
 * su sei è peggio che non rinominare: il documento c'è, il lavoro sopra no.
 *
 * L'ordine conta: prima il FILE, poi chi lo nomina. Al contrario, un errore a
 * metà lascerebbe dei riferimenti che puntano a un documento inesistente; così
 * il caso peggiore è un documento rinominato con qualche riferimento vecchio,
 * che `usi()` sa ancora trovare col nome di prima — e ciò che non si è potuto
 * riscrivere si dice in `avvisi`, invece di sparire.
 */
function rinomina(vault, id, nome, titoloNuovo) {
  const out = { nome: '', error: '', tocchi: { evidenze: 0, album: 0, appunti: [], mappe: [], lapidi: 0 }, avvisi: [] };
  if (!vault || !idValido(id)) { out.error = 'contenitore non valido'; return out; }
  const vecchio = path.basename(str(nome));
  if (!vecchio || !/\.pdf$/i.test(vecchio)) { out.error = 'non è un documento'; return out; }
  const pVecchio = percorso(vault, id, vecchio);
  try { if (!fs.statSync(pVecchio).isFile()) { out.error = 'non è un file'; return out; } }
  catch (e) { out.error = 'documento non trovato'; return out; }

  /* Il numero di adesso si conserva, la parte leggibile si ripulisce con le
     stesse regole dell'import: chi rinomina non deve poter scrivere un nome che
     l'import non avrebbe mai accettato. */
  const prefisso = nomi.prefisso(vecchio);
  const pulito = str(titoloNuovo)
    .replace(/\.pdf$/i, '')
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, ' ')
    .trim();
  if (!pulito) { out.error = 'un documento senza nome non si distinguerebbe dagli altri'; return out; }
  const nuovo = prefisso + pulito + '.pdf';
  out.nome = nuovo;
  if (nuovo === vecchio) return out;   // niente da fare, e non è un errore

  const pNuovo = path.join(path.dirname(pVecchio), nuovo);
  /* ⚠️ «Esiste già?» non si chiede con `existsSync` e basta: su macOS il volume
     non distingue le maiuscole, quindi correggere «dispensa» in «Dispensa»
     troverebbe sé stesso e si rifiuterebbe. Il criterio è l'inode, ed è lo
     stesso che ha già cancellato una mappa dell'utente quando lo si è ignorato
     (`appunti.stessoFile`). */
  let stesso = false;
  try {
    const a = fs.statSync(pVecchio), b = fs.statSync(pNuovo);
    stesso = (a.ino === b.ino && a.dev === b.dev);
    if (!stesso) { out.error = 'esiste già un documento con questo nome'; return out; }
  } catch (e) { /* il nuovo non c'è: è il caso normale */ }

  /* I gruppi sono lavoro dell'utente: si leggono PRIMA di rinominare, perché
     normalizzarli dopo scarterebbe il nome vecchio e perderebbe il suo posto. */
  const gruppiFonti = require('./gruppi-fonti');
  let gruppiPrima = null;
  if (require('./zaini').esiste(vault, id)) {
    const lettura = gruppiFonti.leggi(vault, id);
    if (lettura.error) { out.error = lettura.error; return out; }
    gruppiPrima = lettura.stato;
  }

  try { fs.renameSync(pVecchio, pNuovo); }
  catch (e) { out.error = e.message || 'documento non rinominato'; return out; }
  if (gruppiPrima) {
    const nuovoStato = require('../App/assets/fonti/gruppi').rinominaFile(gruppiPrima, vecchio, nuovo);
    const salvataggio = gruppiFonti.salva(vault, id, nuovoStato);
    if (salvataggio.error) {
      out.error = salvataggio.error;
      // Nessun altro riferimento è ancora cambiato: qui il ripristino è ancora completo.
      try { fs.renameSync(pNuovo, pVecchio); out.nome = vecchio; }
      catch (e) { out.error += ' Il documento è rimasto rinominato in «' + nuovo + '»: ripristino fallito (' + e.message + ').'; }
      return out;
    }
  }
  /* L'indice segue il documento: porta il suo nome, e un indice col nome di
     prima è una lente che trova pagine di un documento che nessuno apre più. */
  try {
    const iVecchio = percorsoIndice(vault, id, vecchio);
    if (fs.existsSync(iVecchio)) fs.renameSync(iVecchio, percorsoIndice(vault, id, nuovo));
  } catch (e) { out.avvisi.push('indice non rinominato: ' + (e.message || e)); }

  const base = corsi.cartella(vault, id);
  const appunti = require('./appunti');

  /* I due JSON: si cambia SOLO il campo `materiale` che nomina questo
     documento, riscrivendo il resto com'era. Non si passa dai loro moduli di
     salvataggio apposta — normalizzano, e una rinomina non è il momento di
     scoprire che una lista bianca ha mangiato un campo nuovo. */
  for (const [chiave, percorso] of [['evidenze', require('./evidenze').percorso(vault, id)],
                                    ['album', require('./album').percorso(vault, id)]]) {
    let doc;
    try { doc = JSON.parse(fs.readFileSync(percorso, 'utf8')); }
    catch (e) { if (e.code !== 'ENOENT') out.avvisi.push(path.basename(percorso) + ' illeggibile: non riscritto'); continue; }
    const voci = Array.isArray(doc) ? doc : (doc.evidenze || doc.voci || []);
    let n = 0;
    for (const v of voci) if (v && v.materiale === vecchio) { v.materiale = nuovo; n++; }
    if (!n) continue;
    try { appunti.writeAtomic(percorso, JSON.stringify(doc, null, 2)); out.tocchi[chiave] = n; }
    catch (e) { out.avvisi.push(path.basename(percorso) + ' non riscritto: ' + (e.message || e)); }
  }

  /* Appunti e mappe: qui il nome sta nel TESTO — nel frontmatter di un appunto,
     dentro un nodo di mappa — e si sostituisce dov'è scritto per esteso. I file
     di servizio (`_indice.md`, `_riga.json`, `_evidenze.json`) cominciano per
     underscore e non si toccano: i due JSON sono già passati di sopra. */
  const re = new RegExp(escapeRe(vecchio), 'g');
  for (const [cart, ext, dove] of [['APPUNTI', /\.md$/i, 'appunti'], ['MAPPE', /\.json$/i, 'mappe']]) {
    let files = [];
    try { files = fs.readdirSync(path.join(base, cart)); }
    catch (e) { if (e.code !== 'ENOENT') out.avvisi.push(cart + '/ illeggibile: non riscritto'); continue; }
    for (const nf of files.sort()) {
      const copiaMappa=dove==='mappe' && !!require('./mappe-versioni-v1').originale(nf);
      if (!ext.test(nf) || (/^[._]/.test(nf) && !copiaMappa)) continue;
      const pf = path.join(base, cart, nf);
      function aggiornaRimandi() {
        const testo = fs.readFileSync(pf, 'utf8');
        if (!testo.includes(vecchio)) return;
        const aggiornato=testo.replace(re, nuovo);
        if (dove === 'mappe') {
          const versioni=require('./mappe-versioni-v1'), dir=path.dirname(pf), m=JSON.parse(testo);
          require('./mappe').verificaFormato(m);
          if(copiaMappa && !versioni.visibile(dir,nf))return;
          if(versioni.condivisa(nf) && (m.formato??1)===1){
            const r=versioni.salva(dir,nf,Buffer.from(testo),aggiornato);
            if(r.conflitto)throw Error('La mappa ha due versioni. Verifica il rimando nella versione interessata.');
            if(r.avviso)out.avvisi.push(r.avviso);
          }else appunti.writeAtomic(pf,aggiornato);
        }else appunti.writeAtomic(pf,aggiornato);
        out.tocchi[dove].push(nf);
      }
      try {
        if (dove === 'mappe') require('./mappe-scrittura').esegui(path.dirname(pf), aggiornaRimandi);
        else aggiornaRimandi();
      } catch (e) { out.avvisi.push(nf + ' non riscritto: ' + (e.message || e)); }
    }
  }

  /* Le lapidi: se questo documento viene tolto domani, la sua traccia deve
     portare il nome di ADESSO — o al ritorno riprenderebbe quello vecchio. */
  const lista = rimossi(vault, id);
  let nl = 0;
  for (const l of lista) if (l && l.nome === vecchio) { l.nome = nuovo; nl++; }
  if (nl) {
    const err = scriviRimossi(vault, id, lista);
    if (err) out.avvisi.push('tracce non riscritte: ' + err);
    else out.tocchi.lapidi = nl;
  }
  return out;
}

/**
 * Dimentica una lapide: la fonte non tornerà, e il suo numero torna libero.
 *
 * ⚠️ Da qui in poi un documento con quel contenuto reimportato è un documento
 * NUOVO, con un numero nuovo, e le evidenze di prima restano orfane per sempre.
 * È l'unico gesto irreversibile di questa storia, e per questo è separato dal
 * togliere: chi toglie una fonte quasi sempre non sta decidendo anche questo.
 */
function dimentica(vault, id, impronta_) {
  if (!vault || !idValido(id)) return { error: 'contenitore non valido' };
  const prima = rimossi(vault, id);
  const dopo = prima.filter((r) => r && r.impronta !== str(impronta_));
  if (dopo.length === prima.length) return { error: 'traccia non trovata' };
  const err = scriviRimossi(vault, id, dopo);
  return { error: err, tolte: prima.length - dopo.length };
}

/** La lapide che corrisponde a un file, se c'è. È la domanda che si fa
 *  l'importazione prima di assegnare un numero nuovo. */
function lapideDi(vault, id, percorsoSorgente) {
  const imp = impronta(percorsoSorgente);
  if (!imp) return null;
  return rimossi(vault, id).filter((r) => r && r.impronta === imp)[0] || null;
}

/** Dove sta l'indice di un documento. */
function percorsoIndice(vault, id, nomePdf) {
  const base = path.basename(str(nomePdf)).replace(/\.pdf$/i, '');
  return path.join(dirIndici(vault, id), base + '.json');
}

/** Il documento di questo contenitore che è nato da QUESTO contenuto, se il
 *  riconoscimento del testo l'ha trasformato: il nome del PDF il cui indice
 *  porta `ocr.improntaOriginale` uguale all'impronta data, o `null`. */
function gemelloOcr(vault, id, imp) {
  if (!imp) return null;
  const dir = dirIndici(vault, id);
  let files;
  try { files = fs.readdirSync(dir); } catch (e) { return null; }
  for (const f of files) {
    if (!f.toLowerCase().endsWith('.json') || f.startsWith('.')) continue;
    let dati;
    try { dati = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')); } catch (e) { continue; }
    if (dati && dati.ocr && str(dati.ocr.improntaOriginale) === imp) {
      return str(dati.pdf) || f.replace(/\.json$/i, '') + '.pdf';
    }
  }
  return null;
}

/** C'è già un indice per questo documento? */
function haIndice(vault, id, nomePdf) {
  if (!vault || !idValido(id) || !str(nomePdf)) return false;
  try { return fs.statSync(percorsoIndice(vault, id, nomePdf)).size > 0; } catch (e) { return false; }
}

/**
 * Scrive l'indice per pagina.
 *
 * La forma è quella che `ingest.py` scrive da sempre — `{pdf, npages, pages:[{page,text}]}` —
 * più `motore`, perché chi legge un indice deve poter sapere chi l'ha scritto.
 * Cambiarla vorrebbe dire due formati per la stessa cosa, e la ricerca dovrebbe
 * conoscerli entrambi.
 */
function scriviIndice(vault, id, nomePdf, pagine, motore, ocr) {
  if (!vault || !idValido(id)) return { error: 'contenitore non valido' };
  const nome = path.basename(str(nomePdf));
  if (!nome || !/\.pdf$/i.test(nome)) return { error: 'documento non valido' };
  const lista = (Array.isArray(pagine) ? pagine : []).map((p, i) => ({
    page: Number.isFinite(+(p && p.page)) ? Math.trunc(+p.page) : i + 1,
    text: str(p && p.text).replace(/\s+/g, ' ').trim()
  }));
  const dir = dirIndici(vault, id);
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { /* c'è già */ }
  /* ⚠️ Il campo `ocr` — chi ha riconosciuto il testo di una scansione, quando,
     e l'impronta del file com'era PRIMA — si CONSERVA alla riscrittura. La
     reindicizzazione che segue il riconoscimento passa da qui senza sapere
     dell'OCR, e un indice riscritto che dimentica il campo è la lista bianca
     che mangia i campi nuovi: il documento tornerebbe a dirsi «mai riconosciuto»
     e il ritrascinamento dell'originale creerebbe il doppione. */
  let ocrVoce = null;
  if (ocr && typeof ocr === 'object') ocrVoce = ocr;
  else {
    try { ocrVoce = (JSON.parse(fs.readFileSync(percorsoIndice(vault, id, nome), 'utf-8')) || {}).ocr || null; }
    catch (e) { ocrVoce = null; }
  }
  const intero = { pdf: nome, npages: lista.length, motore: str(motore) || 'pdfjs', pages: lista };
  if (ocrVoce) intero.ocr = ocrVoce;
  const corpo = JSON.stringify(intero, null, 1) + '\n';
  const p = percorsoIndice(vault, id, nome);
  try {
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, corpo, 'utf-8');
    fs.renameSync(tmp, p);
  } catch (e) { return { error: e.message || 'scrittura fallita' }; }
  return { error: '', file: path.basename(p), npages: lista.length };
}

/**
 * Tutti gli indici del contenitore, per la ricerca.
 *
 * ⚠️ Un indice illeggibile si dichiara invece di sparire: «questo documento non
 * contiene la parola cercata» e «questo documento non l'ho potuto leggere» sono
 * due risposte diverse, e la seconda va detta.
 */
function leggiIndici(vault, id) {
  if (!vault || !idValido(id)) return { documenti: [], illeggibili: [], error: 'contenitore non valido' };
  const dir = dirIndici(vault, id);
  let files;
  try { files = fs.readdirSync(dir); }
  catch (e) { return { documenti: [], illeggibili: [], error: e.code === 'ENOENT' ? '' : (e.message || 'lettura fallita') }; }
  const documenti = [], illeggibili = [];
  for (const f of files.sort((a, b) => a.localeCompare(b, 'it'))) {
    if (!f.toLowerCase().endsWith('.json') || f.startsWith('.')) continue;
    let dati;
    try { dati = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')); }
    catch (e) { illeggibili.push({ file: f, motivo: e.message || 'non è JSON' }); continue; }
    const pagine = Array.isArray(dati && dati.pages) ? dati.pages : [];
    /* Il verdetto «sembra una scansione» si dà QUI, con la soglia di lib/ocr:
       il renderer che deve mostrare il bottone del riconoscimento non conosce
       numeri — glieli dice l'indice, da un posto solo.
       ⚠️ Un documento GIÀ riconosciuto non è più una scansione per definizione,
       anche se di testo ne è uscito poco (una foto di tre righe resta sotto la
       soglia): senza questa condizione l'app riproporrebbe per sempre un
       riconoscimento già fatto, e «riprova» e «mai fatto» sono due cose diverse. */
    const scan = ocrLib.eScansione(pagine);
    const ocrVoce = (dati && typeof dati.ocr === 'object' && dati.ocr) || null;
    /* ⚠️ «Da riconoscere» = sotto la soglia E mai riconosciuta. La seconda metà
       viene da `ocr.pagine`, la memoria di quali pagine hanno già il layer:
       il conteggio da solo non basta, perché una foto con tre righe resta
       sotto la soglia anche DOPO il riconoscimento — e rileggerla vorrebbe
       dire scriverle addosso un secondo layer, con ogni parola doppia. */
    const fatte = (ocrVoce && Array.isArray(ocrVoce.pagine)) ? ocrVoce.pagine : [];
    const daRiconoscere = scan.daRiconoscere.filter((n) => fatte.indexOf(n) < 0);
    documenti.push({
      pdf: str(dati && dati.pdf) || f.replace(/\.json$/i, '') + '.pdf',
      // Il filtro del testo più sotto esclude le pagine vuote, non dal totale.
      npages: Number.isInteger(dati && dati.npages) && dati.npages > 0 ? dati.npages : pagine.length,
      motore: str(dati && dati.motore),
      scansione: scan.scansione && !ocrVoce,
      pagineVuote: scan.pagineVuote,
      daRiconoscere,
      /* ⚠️ Un riconoscimento FERMATO a metà: il campo `ocr` c'è (le pagine
         fatte sono dentro) ma ne restano di mai lette. Senza questa voce il
         bottone Aa↗ sparirebbe proprio mentre il toast dice «Aa↗ per finire» —
         successo alla prima prova a mano di Giacomo, punto 5. */
      ocrDaFinire: !!ocrVoce && daRiconoscere.length > 0,
      ocr: ocrVoce,
      pagine: pagine.map((p, i) => ({
        page: Number.isFinite(+(p && p.page)) ? Math.trunc(+p.page) : i + 1,
        text: str(p && p.text)
      })).filter((p) => p.text)
    });
  }
  return { documenti, illeggibili, error: '' };
}

module.exports = {
  SOTTO_PDF, SOTTO_INDICI,
  idValido, dirPdf, dirIndici, percorso, elenco, prossimoNumero, nomeDestinazione,
  importa, selezione, percorsoIndice, haIndice, scriviIndice, leggiIndici, gemelloOcr,
  RIMOSSI, impronta, rimossi, elimina, lapideDi, dimentica, usi, rinomina
};
