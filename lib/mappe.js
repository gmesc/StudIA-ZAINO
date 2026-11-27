'use strict';
/**
 * mappe — le mappe personali dell'utente su disco.
 *
 * Vivono in `Corsi/<corso>/MAPPE/*.json`, una per file, ed è lo stesso
 * patto degli appunti: sono artefatti dell'UTENTE, la pipeline che genera le
 * lezioni non ci scrive mai e una rigenerazione non le perde. Per questo qui non
 * si passa da `corsi.assicuraScrivibile()`: un corso protetto è chiuso
 * alla pipeline, non a chi ci studia sopra — su TD74-DSA le mappe si devono
 * poter fare, esattamente come gli appunti.
 *
 * La vista GENERATA non c'entra e non si salva mai (è una proiezione del
 * capitolo, e il capitolo è la verità). Qui c'è solo la copia che l'utente
 * decide di tenere: da quel momento è roba sua.
 *
 * ── Perché un formato nostro, e perché `formato: 1` in testa ──────────────
 * Il file è JSON nostro e non JSON Canvas: i nodi e gli archi parlano
 * ESATTAMENTE il vocabolario dei motori (`App/assets/mappa/grafo.js`,
 * `layouts.js`), così fra disco e disegno non c'è nessuna traduzione da tenere
 * allineata. Il prezzo è che la forma è nostra e un giorno potrà cambiare:
 * `formato` costa una riga oggi ed è la sola cosa che rende economico quel
 * cambio domani — chi legge sa che cosa ha in mano invece di indovinarlo. È la
 * stessa ragione per cui `motore` sta dentro ogni pagina degli indici PDF
 * (HANDOFF §9): un vault finisce sempre per contenere file di età diverse.
 *
 * Due regole che valgono per tutto il file, e sono quelle di `appunti.js`:
 *  1. si scrive in modo atomico (tmp + rename): una lettura che capitasse a
 *     metà scrittura vedrebbe un JSON troncato — cioè illeggibile — e la mappa
 *     sembrerebbe sparita;
 *  2. un errore di lettura non si trasforma mai in "nessuna mappa": la cartella
 *     assente è l'unico caso in cui l'elenco vuoto è la verità.
 */

const fs = require('./permessi-disco').fs;
const path = require('path');
const corsiLib = require('./corsi');   // la radice dei corsi: `Corsi/`, o `Progetti/` nei vault mai migrati
// `safeName` e `writeAtomic` sono già scritti e provati là: le stesse due
// regole (nomi leggibili, scrittura non interrompibile) valgono qui identiche,
// e una seconda copia sarebbe destinata a divergere.
const appunti = require('./appunti');
const scrittura = require('./mappe-scrittura');
const versioniV1 = require('./mappe-versioni-v1');
const stileNessi = require('./mappe-stile-nessi');
const { createHash, randomUUID } = require('node:crypto');
const impronta = testo => createHash('sha256').update(testo).digest('hex');

const CARTELLA = 'MAPPE';
const EXT = '.json';
// 1.5 elenca tutti i JSON e ne conta i riferimenti ai materiali, ma rifiuta
// i nomi con due punti consecutivi all'apertura, alla scrittura e al cestino.
// Due punti rendono il nome non scrivibile dalla 1.5. Il lettore v2 accetta solo EXT_V2.
const EXT_V2 = '..v2.json';
const EXT_V3 = '..v3.json';

/** Forma storica senza impostazioni tipografiche dei nodi. */
const FORMATO = 1;

function dir(vaultPath, courseId) { return path.join(corsiLib.cartella(vaultPath, courseId), CARTELLA); }

/* ------------------------------------------------------------- vocabolario */

/**
 * I campi di un nodo, quelli e nessun altro nome.
 *
 * `id · testo · livello · gruppo · origine · rimando · colore · nota` li leggono
 * `grafo.sanitizza()` e `disegna.svg()`; `genere` e `capitolo` li scrive
 * `genera.js` e li rilegge il disegno (`genere === 'radice'` fa il grassetto,
 * `capitolo != null` rende il nodo navigabile). Toglierli qui vorrebbe dire
 * perderli nel giro disco→motori, che è esattamente ciò che questo modulo
 * esiste per non fare.
 *
 * `x` e `y` — la posizione fissata a mano — stanno in elenco anche se prima
 * transitavano lo stesso dal ramo dei campi non nominati in fondo a
 * `normalizzaNodo`. Funzionava per combinazione: un campo di cui questa
 * persistenza è responsabile va scritto dove si legge il vocabolario,
 * altrimenti il primo che stringe quel filtro lo perde senza accorgersene.
 *
 * `fonti` è il `rimando` al plurale: un nodo che nasce da tre materiali li porta
 * tutti e tre. Sta in elenco per la ragione appena detta — `normalizzaNodo` lo
 * valida, e senza il nome qui il valore GREZZO rientrerebbe dal ramo in fondo,
 * rimettendo nel file esattamente ciò che la validazione ha appena tolto.
 *
 * `immagine` è il ritaglio dell'album mandato sulla mappa: un nodo che non dice
 * una frase ma MOSTRA uno schema. Vale parola per parola quello che si è appena
 * detto di `fonti` — si valida, quindi il nome deve stare qui.
 */
const CAMPI_NODO = ['id', 'testo', 'livello', 'gruppo', 'origine', 'rimando', 'fonti', 'immagine', 'video', 'colore', 'nota', 'genere', 'capitolo', 'x', 'y'];

/** I tipi di materiale che il lettore sa aprire (`openNote`): un `type` fuori da
 *  questi due è una fonte che nessuno potrà mai seguire. */
const TIPI_FONTE = ['video', 'pdf'];

/**
 * Quante fonti può portare UN nodo. Dodici, e il numero è una scelta, non un
 * limite tecnico:
 *  · le fonti si leggono in un elenco dentro la card o nel pannello del nodo, e
 *    oltre la dozzina quell'elenco smette di essere navigabile e diventa uno
 *    scarico — chi studia non ci clicca più dentro;
 *  · una lezione di questo corpus tiene qualche materiale, non quaranta: un
 *    nodo con centinaia di fonti non è un nodo ricco, è un generatore che ha
 *    versato il corpus intero su un concetto, e il tetto lo fa vedere subito;
 *  · il file resta una cosa che si legge a occhio e si mette in un diff, che è
 *    la promessa dichiarata in testa a questo modulo.
 * Le eccedenti si tagliano in silenzio (qui non si lancia mai: si ripara), e il
 * taglio è dalla CODA: si tiene l'elenco nell'ordine in cui è arrivato, che è
 * l'unico criterio che questo modulo conosce davvero — scegliere «le migliori»
 * vorrebbe dire indovinare una graduatoria che chi scrive le fonti non ha mai
 * dichiarato.
 */
const TETTO_FONTI = 12;

/** I campi di un arco, come li normalizza `grafo.archi()`. */
const CAMPI_ARCO = ['da', 'a', 'rel', 'cross', 'bidir'];

/** Da dove viene un nodo. Governa il colore e il bordo (PIANO-MAPPE-EDITOR §3). */
const ORIGINI = ['fonte', 'utente', 'generata'];

/**
 * Le leve della vista, con gli stessi nomi che gira il renderer
 * (`MAPPA.vista` + `MAPPA_LEVE` in StudIA.html) e i motori (`layouts.DEFAULT`).
 * `zoom` ha la forma di `MAPPA.z`: `k` l'ingrandimento, `x`/`y` lo spostamento.
 *
 * Stanno DENTRO la mappa e non in `localStorage` perché una mappa dell'utente
 * ricorda come la si stava guardando: è la sua, non una taratura del corso.
 *
 * `chiusi` è l'elenco degli id dei rami che avevi chiuso, nella forma che
 * `grafo.senzaRami()` già accetta (array di id). Lo ricorda SOLO la mappa
 * dell'utente: nella vista generata gli id (`n1`, `n2`…) si rifanno a ogni
 * costruzione e alla riapertura indicherebbero un altro nodo — è la ragione per
 * cui il renderer tiene `MAPPA.identita` e butta i chiusi quando cambia. Qui
 * invece gli id vivono nel file e sono stabili: ricordarli è mantenere il patto
 * già dichiarato per `vista`.
 */
const VISTA = {
  motore: 'albero', orient: 'td',
  gapLivello: 92, gapNodo: 26, w: 168,
  fsNodo: 12, fsRel: 10,
  linee: 'curva', etichette: 'complete',
  glossario: true, fonti: false,
  /* Quanto in giù si scende (0 = tutta) e quante lezioni deve toccare un
     concetto per entrare nella spina della mappa generata. Sono leve e non
     costanti perché la scala giusta dipende dal corpus: su TD74-DSA la soglia
     ≥2 lezioni lascia 193 concetti, ≥3 ne lascia 63, ≥5 nove.
     ⚠️ Il FOCUS non sta qui, di proposito: è un modo di guardare adesso, non una
     proprietà del documento. Una mappa riaperta dentro un focus mostrerebbe tre
     nodi su ottanta e sembrerebbe rotta. */
  profondita: 0, soglia: 2,
  zoom: { k: 1, x: 0, y: 0 },
  chiusi: []
};

/* -------------------------------------------------------------- normalizza */

function str(v) { return v == null ? '' : String(v); }
function num(v, d) { const n = +v; return Number.isFinite(n) ? n : d; }

/** Una coordinata, o `null` se ciò che è arrivato non è un punto sullo schermo.
 *  ⚠️ Qui non basta `num()`: `+null`, `+''` e `+false` valgono 0, cioè un nodo
 *  inchiodato nell'angolo in alto a sinistra da un campo che era semplicemente
 *  vuoto. Passano i numeri finiti e le stringhe che ne contengono uno (una
 *  casella di testo consegna «120», non 120); tutto il resto no. */
function coord(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') { const n = +v; return Number.isFinite(n) ? n : null; }
  return null;
}

/**
 * Una fonte sola: `{type, file, t|page, label}`, la stessa struttura che
 * `openNote` del lettore sa già aprire. `null` se non è apribile.
 *
 * Apribile vuol dire due cose e solo quelle: un `type` fra quelli veri e un
 * `file` non vuoto. Senza il tipo non si sa COME aprirla, senza il file non si
 * sa CHE COSA. Una fonte che non si può seguire non è un'informazione in meno:
 * è una riga cliccabile che non porta da nessuna parte, e va tolta prima di
 * finire su disco.
 *
 * `t` (secondo del video) e `page` (pagina del PDF) si NORMALIZZANO, non
 * decidono la sorte della fonte: se il valore non è un numero si toglie il campo
 * e la fonte resta: aprire il video dall'inizio è meno utile ma è ancora vero,
 * mentre buttare la fonte perderebbe il legame col materiale. `coord` è la
 * stessa scala già usata per `x`/`y`, e per la stessa ragione: `+null` e `+''`
 * valgono 0, cioè un rimando al primo secondo che nessuno ha mai chiesto.
 *
 * Il resto della fonte si porta com'è, come si fa col `rimando` singolo: un
 * campo che il generatore aggiungerà domani non deve sparire oggi.
 */
function normalizzaFonte(f) {
  if (!f || typeof f !== 'object' || Array.isArray(f)) return null;
  if (TIPI_FONTE.indexOf(f.type) < 0) return null;
  const file = str(f.file).trim();
  if (!file) return null;
  const o = Object.assign({}, f, { file });
  ['t', 'page'].forEach((k) => {
    if (o[k] === undefined) return;
    const n = coord(o[k]);
    if (n === null) delete o[k]; else o[k] = n;
  });
  if (o.label != null) o.label = str(o.label);
  return o;
}

/** Le fonti di un nodo. Gli elementi rotti cadono UNO PER UNO: una fonte scritta
 *  male non è un motivo per perdere le altre che funzionano — è la stessa regola
 *  con cui `list()` tiene nell'elenco la mappa illeggibile invece di far sparire
 *  tutte le altre. Ciò che non è un array è «nessuna fonte», non un errore. */
function normalizzaFonti(v) {
  const out = [];
  if (!Array.isArray(v)) return out;
  for (const f of v) {
    if (out.length >= TETTO_FONTI) break;
    const o = normalizzaFonte(f);
    if (o) out.push(o);
  }
  return out;
}

/** Una misura in pixel: intero positivo, o `null`. Le frazioni si arrotondano
 *  invece di far cadere il campo — un lato di 1200,4px non è un errore, è un
 *  numero che qualcuno ha diviso per due; zero e i negativi invece non sono
 *  misure sbagliate, sono l'assenza di una misura. */
function pixel(v) {
  const n = coord(v);
  return (n === null || n <= 0) ? null : Math.round(n);
}

/**
 * L'immagine di un nodo: `{id, w, h}` — l'id del ritaglio nell'album del corso e
 * le misure in pixel del file. `null` se non è un'immagine.
 *
 * L'unica cosa indispensabile è l'`id`: è il nome con cui l'album ritrova il
 * file, e senza quello non c'è niente da mostrare — un `immagine` senz'id non è
 * un'immagine rotta, è un campo che non vuol dire niente, e su disco sarebbe una
 * promessa che nessuno può mantenere.
 *
 * `w`/`h` servono a UNA cosa sola: il rapporto d'aspetto con cui il disegno
 * ritaglia. Per questo valgono a coppia o non valgono — è la stessa regola del
 * tutto-o-niente di `x`/`y`, e per la stessa ragione: da un lato solo un
 * rapporto non si ricava, e un numero che nessuno può usare rimasto nel file
 * suggerisce a chi legge una proporzione che lì dentro non c'è. Quando cadono,
 * cade solo la coppia: l'immagine resta e si disegnerà con un rapporto di
 * ripiego — meno bella, ma è ancora il ritaglio giusto.
 *
 * Il resto si porta com'è, come per le fonti: un campo che l'album aggiungerà
 * domani (il ritaglio d'origine, la pagina da cui viene) non deve sparire oggi.
 */
function normalizzaImmagine(v) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const id = str(v.id).trim();
  if (!id) return null;
  const o = Object.assign({}, v, { id });
  const w = pixel(v.w), h = pixel(v.h);
  if (w !== null && h !== null) { o.w = w; o.h = h; }
  else { delete o.w; delete o.h; }
  return o;
}

/** Un nodo ridotto al vocabolario, senza i campi vuoti: il file resta leggibile
 *  a occhio nudo, e ciò che non c'è si riconosce dall'assenza invece che da un
 *  `null` da interpretare. Senza `id` il nodo non esiste: gli archi lo
 *  indicherebbero a vuoto. */
function normalizzaNodo(n) {
  if (!n || n.id == null || n.id === '') return null;
  const o = { id: str(n.id), testo: str(n.testo) };
  if (n.livello != null) o.livello = num(n.livello, 0);
  if (n.gruppo != null) o.gruppo = num(n.gruppo, 0);
  if (n.origine && ORIGINI.indexOf(n.origine) >= 0) o.origine = n.origine;
  // il rimando è la struttura che `openNote` del lettore già sa aprire
  // ({type,file,t|page,label}): si porta com'è, non se ne fa una seconda forma
  if (n.rimando && typeof n.rimando === 'object') o.rimando = Object.assign({}, n.rimando);
  /* Le fonti multiple. A differenza del `rimando` singolo qui si valida: quello
     nasce da un gesto dell'utente su un frammento che ha appena estratto, queste
     le scrive il generatore in blocco, ed è lì che una fonte storta passa
     inosservata finché qualcuno non ci clicca sopra.
     Un `fonti` vuoto — non array, tutto scartato, elenco a zero — non si scrive
     affatto: il file dice ciò che c'è, e un `"fonti": []` sarebbe rumore che
     ogni nodo si porterebbe dietro per sempre. */
  const fonti = normalizzaFonti(n.fonti);
  if (fonti.length) o.fonti = fonti;
  /* Il ritaglio dell'album. Un `immagine` storto NON si scrive: il file non
     deve contenere un rimando a un'immagine che l'album non sa ritrovare,
     altrimenti quel nodo mostrerà per sempre un segnaposto e nessuno saprà se è
     l'album a mancare o il campo a essere sbagliato.
     ⚠️ `formato` resta 1 e non c'è nessuna migrazione da scrivere: un file di
     ieri semplicemente non ha questo campo, e un nodo senza immagine attraversa
     questa riga senza accorgersene. */
  const imm = normalizzaImmagine(n.immagine);
  if (imm) o.immagine = imm;
  const video = require('../App/assets/mappa/video').normalizza(n.video);
  if (video) o.video = video;
  if (n.colore) o.colore = str(n.colore);
  if (n.nota) o.nota = str(n.nota);
  if (n.genere) o.genere = str(n.genere);
  if (n.capitolo != null) o.capitolo = num(n.capitolo, 0);
  /* La posizione fissata a mano. Un nodo è FISSATO se e solo se ha `x` e `y`
     ENTRAMBI numeri finiti: non c'è nessun flag accanto, la presenza delle
     coordinate È il flag (la ragione sta scritta in `modifica.sposta`).
     ⚠️ Da qui la regola del tutto-o-niente: una `x` senza la sua `y` non si
     scrive, e nemmeno la `y` rimasta orfana. Mezzo fissaggio su disco sarebbe
     un nodo che il motore non sa dove mettere e che nessuno potrebbe liberare,
     perché a schermo non risulta spostato: la voce «Libera la posizione» non
     avrebbe niente da mostrare, e il nodo resterebbe storto per sempre. */
  const px = coord(n.x), py = coord(n.y);
  if (px !== null && py !== null) { o.x = px; o.y = py; }
  /* Tutto ciò che il vocabolario non nomina passa comunque: l'editor della
     fase D aggiunge campi suoi (un ramo chiuso sul nodo, una marca di lavoro)
     e una persistenza che li scarta in silenzio farebbe sparire il lavoro
     dell'utente al primo salvataggio. Si scarta solo ciò che si sa ricalcolare
     o che qui non vuol dire niente.
     ⚠️ È anche il motivo per cui `x` e `y` DEVONO stare in `CAMPI_NODO`: da
     qui passerebbero comunque, e rientrerebbero grezze — `null`, `'abc'`, una
     `x` sola — rimettendo nel file esattamente ciò che la regola sopra ha
     appena tolto. */
  Object.keys(n).forEach((k) => {
    if (CAMPI_NODO.indexOf(k) >= 0 || k.charAt(0) === '_') return;
    if (n[k] === undefined) return;
    o[k] = n[k];
  });
  return o;
}

/** Un arco fra due nodi vivi. Cappi e archi verso nodi inesistenti si tolgono
 *  qui: `grafo.sanitizza()` lo rifarebbe a valle, ma un file su disco che li
 *  contiene è un file che si porta dietro il guasto a ogni apertura. */
function normalizzaArco(e, vivi) {
  if (!e || e.da == null || e.a == null) return null;
  const da = str(e.da), a = str(e.a);
  if (da === a) return null;
  if (vivi && (!vivi[da] || !vivi[a])) return null;
  const o = { da, a };
  if (e.rel) o.rel = str(e.rel);
  if (e.cross) o.cross = true;
  if (e.bidir) o.bidir = true;
  return o;
}

/**
 * Quante disposizioni si possono mettere da parte. Cinque, e FISSE.
 *
 * Un numero fisso non è una limitazione tecnica: è ciò che rende il gesto
 * sempre nello stesso posto — il terzo bottone è il terzo bottone, e la mano lo
 * ritrova senza leggere. Un elenco che cresce toglie il problema di doverne
 * liberare uno, e in cambio toglie anche la memoria muscolare.
 */
const MEMORIE = 5;

/**
 * Una disposizione messa da parte: le leve della vista più le posizioni fissate.
 *
 * ⚠️ Le posizioni sono SOLO quelle fissate a mano. Le altre le calcola il
 * motore, e salvarle vorrebbe dire congelare un risultato che il motore rifà
 * ogni volta — con l'effetto di riportare indietro nodi che nel frattempo sono
 * cambiati di numero. Ciò che è tuo si conserva; ciò che è calcolato si
 * ricalcola.
 *
 * `null` è uno slot VUOTO, ed è un valore legittimo: cinque slot ci sono sempre,
 * anche quando non ci hai ancora messo niente. Un array corto vorrebbe dire un
 * bottone che sparisce.
 */
function normalizzaMemoria(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const vista = m.vista ? normalizzaVista(m.vista) : null;
  if (!vista) return null;
  const pos = {};
  const src = (m.posizioni && typeof m.posizioni === 'object') ? m.posizioni : {};
  Object.keys(src).forEach((id) => {
    const p = src[id];
    if (!p || typeof p !== 'object') return;
    const x = Number(p.x), y = Number(p.y);
    if (Number.isFinite(x) && Number.isFinite(y)) pos[str(id)] = { x, y };
  });
  return {
    nome: str(m.nome).trim().slice(0, 60),
    creato: str(m.creato),
    /* Uno slot protetto rifiuta la sovrascrittura finché non lo si sblocca: è la
       cintura per la disposizione a cui si tiene davvero. */
    protetta: !!m.protetta,
    vista,
    posizioni: pos
  };
}

/** I cinque slot, sempre cinque: quelli mancanti sono vuoti, quelli in più
 *  cadono. Un array di lunghezza variabile farebbe apparire e sparire bottoni. */
function normalizzaMemorie(v) {
  const arr = Array.isArray(v) ? v : [];
  const out = [];
  for (let i = 0; i < MEMORIE; i++) out.push(normalizzaMemoria(arr[i]));
  return out;
}

/** Le leve arrivate, sopra quelle di partenza. Una leva assente non è una leva
 *  a zero: una mappa scritta da una versione di prima non deve ritrovarsi con
 *  le distanze azzerate. */
function normalizzaVista(v) {
  /* ⚠️ `zoom` e `chiusi` si ricostruiscono nuovi, non si copiano da `VISTA`:
     `Object.assign` copierebbe il riferimento, e l'oggetto di fabbrica è UNO
     SOLO per tutte le mappe del vault. Bastava che qualcuno scrivesse dentro
     la vista di una mappa perché tutte le altre si ritrovassero i rami chiusi
     di quella — un guasto che non si vede finché non se ne aprono due. */
  const o = Object.assign({}, VISTA, { zoom: Object.assign({}, VISTA.zoom), chiusi: [] });
  const s = v || {};
  /* Il tipo del valore di fabbrica dice come si normalizza la leva arrivata.
     Vale per numeri, booleani e stringhe; `zoom` e `chiusi` non sono nessuno
     dei tre e hanno il loro ramo qui sotto — un array che cadesse in questo
     `str()` diventerebbe «n1,n2», cioè un solo id inesistente. */
  Object.keys(VISTA).forEach((k) => {
    if (k === 'zoom' || k === 'chiusi' || s[k] === undefined || s[k] === null) return;
    o[k] = typeof VISTA[k] === 'number' ? num(s[k], VISTA[k])
         : typeof VISTA[k] === 'boolean' ? !!s[k]
         : str(s[k]);
  });
  o.aspetto=require('../App/assets/mappa/aspetto').normalizza(s.aspetto);
  const z = s.zoom || {};
  o.zoom = { k: num(z.k, VISTA.zoom.k), x: num(z.x, VISTA.zoom.x), y: num(z.y, VISTA.zoom.y) };
  /* I rami chiusi: solo id, cioè solo stringhe non vuote. Non si numera qui e
     non si converte: un id di nodo nasce già stringa da `normalizzaNodo`, e
     accettare un 3 vorrebbe dire scriverne uno che non corrisponde a nessuno.
     I doppioni cadono perché chiudere due volte lo stesso ramo è chiuderlo una
     volta — `senzaRami` lo tratterebbe uguale, ma il file no: crescerebbe a
     ogni salvataggio. Gli id sconosciuti invece restano: la mappa può aver
     perso quel nodo per un annulla, e riportarlo indietro deve ritrovarlo
     chiuso com'era. */
  (Array.isArray(s.chiusi) ? s.chiusi : []).forEach((id) => {
    if (typeof id !== 'string' || id === '' || o.chiusi.indexOf(id) >= 0) return;
    o.chiusi.push(id);
  });
  return o;
}

function verificaFormato(m) {
  if (m && m.formato !== undefined && ![1, 2, 3].includes(m.formato)) {
    throw Error('Formato della mappa non supportato. Il file è conservato.');
  }
}

/**
 * Una mappa comunque arrivata (da un file, dal renderer, da una semina) rimessa
 * nella forma su disco per le versioni supportate. È l'`entroSchema` delle mappe,
 * e come `grafo.sanitizza()` non crede a ciò che riceve.
 *
 * @param m       la mappa grezza
 * @param adesso  l'istante per le date che MANCANO (i test lo fissano). Qui
 *                `aggiornato` si conserva se c'è: rimettere l'ora corrente a
 *                ogni lettura farebbe risultare «modificate oggi» tutte le
 *                mappe di un corso solo per averlo aperto. A timbrarlo è
 *                `salva()`, che è l'unico posto in cui qualcosa cambia davvero.
 */
function entroFormato(m, adesso) {
  verificaFormato(m);
  const src = m || {};
  const ora = adesso || new Date().toISOString();

  const nodi = [];
  const visti = {};
  (Array.isArray(src.nodi) ? src.nodi : []).forEach((n) => {
    const o = normalizzaNodo(n);
    if (!o || visti[o.id]) return;      // id doppio: gli archi diventerebbero ambigui
    visti[o.id] = true;
    nodi.push(o);
  });

  const archi = [];
  const coppie = {};
  (Array.isArray(src.archi) ? src.archi : []).forEach((e) => {
    const o = normalizzaArco(e, visti);
    if (!o) return;
    const k = o.da + '␟' + o.a;
    if (coppie[k]) return;
    coppie[k] = true;
    archi.push(o);
  });

  const vista = normalizzaVista(src.vista);
  const memorie = normalizzaMemorie(src.memorie);
  const { versione } = require('../App/assets/interfaccia/stili');
  const viste = [vista, ...memorie.filter(Boolean).map(m => m.vista)];
  return {
    formato: Math.max(FORMATO, ...viste.map(v => versione('mappa', v.aspetto))),
    ...(src.formato===3 && Array.isArray(src.filePrecedenti) && {
      filePrecedenti:src.filePrecedenti.slice(0,2).filter(f=>typeof f==='string' && nomeValido(f))
    }),
    titolo: str(src.titolo).trim() || 'Mappa senza titolo',
    corso: str(src.corso),
    lezioneId: str(src.lezioneId),
    capitoloId: src.capitoloId == null ? '' : str(src.capitoloId),
    /* Nello ZAINO non ci sono lezioni né capitoli: il posto che loro tengono nei
       corsi lo prende il DOCUMENTO da cui la mappa è nata (Z6, come per gli
       appunti). ⚠️ Questa funzione è una LISTA BIANCA: quello che non compare
       qui non torna indietro dal disco, e un campo dimenticato sparisce al primo
       salvataggio senza dire niente — è la stessa trappola di `CHIAVI` in
       `lib/appunti.js`, pagata due volte lo stesso giorno. */
    materiale: str(src.materiale),
    // 'generata' = nata da «Modifica una copia»; 'utente' = fatta da zero
    origine: src.origine === 'generata' ? 'generata' : 'utente',
    creato: str(src.creato) || ora,
    aggiornato: str(src.aggiornato) || str(src.creato) || ora,
    nodi,
    archi,
    vista,
    memorie
  };
}

/** Il testo che finisce nel file. Indentato e con l'a capo finale: una mappa è
 *  un file dell'utente, e deve poter essere letta (e messa in un diff) a mano. */
function serializza(mappa) { return JSON.stringify(mappa, null, 2) + '\n'; }

/** Da testo a mappa. Lancia se il JSON è rotto: chi chiama deve poter dire
 *  «questa è illeggibile» invece di presentarne una vuota. */
function parse(raw) { return entroFormato(JSON.parse(raw)); }

/* ------------------------------------------------------------------ lettura */

/**
 * Elenca le mappe di un corso.
 * Cartella assente -> []. Qualsiasi altro errore di lettura della cartella -> throw.
 * Un singolo file illeggibile resta nell'elenco col nome del file e un campo
 * `errore`: sparire in silenzio è peggio che comparire rotto.
 */
function list(vaultPath, courseId) {
  const d = dir(vaultPath, courseId); const out = []; const rotti = [];
  let files;
  try { files = fs.readdirSync(d); }
  catch (e) { if (e.code === 'ENOENT') return out; throw e; }
  const conVersione=new Set(files.map(f=>versioniV1.originale(f)).filter(Boolean));
  for (const f of files.sort()) {
    if (!f.toLowerCase().endsWith(EXT)) continue;
    try {
      if (!versioniV1.visibile(d,f)) continue;
      const bytes=fs.readFileSync(path.join(d,f));
      const m=leggiDocumento(d,f,JSON.parse(bytes.toString('utf8')));
      m.file = f;
      if(conVersione.has(f))Object.assign(m,versioniV1.riferimenti(d,f,bytes));
      out.push(m);
    } catch (e) {
      rotti.push(f + ' (' + e.message + ')');
      /* Una riga con un nome e un errore, non un buco: una mappa che sparisce
         dall'elenco è una mappa che l'utente crede persa e rifà da capo, mentre
         il file è lì e basterebbe aprirlo. */
      out.push({
        formato: 0, file: f, titolo: f.replace(/\.json$/i, ''), errore: e.message,
        nodi: [], archi: [], vista: normalizzaVista(null)
      });
    }
  }
  if (rotti.length) out.rotti = rotti;
  return out;
}

/** Forma esplicita `{ mappe, error }`: l'errore va detto a chi legge, e
 *  contextBridge non porterebbe comunque le proprietà appese a un array. */
function read(vaultPath, courseId) {
  try {
    const mappe = list(vaultPath, courseId);
    return {
      mappe: mappe.map((m) => Object.assign({}, m)),
      error: mappe.rotti ? ('mappe illeggibili: ' + mappe.rotti.join(' · ')) : ''
    };
  } catch (e) {
    return { mappe: [], error: e.message };
  }
}

/** Le sole cose che servono a riempire un menu a tendina. Una mappa può avere
 *  centinaia di nodi, e rispedirli tutti a ogni apertura dell'elenco è peso che
 *  attraversa il ponte per niente. */
function sommario(m) {
  return {
    file: m.file || '', formato: m.formato, titolo: versioniV1.originale(m.file) ? m.titolo+' (versione conservata)' : m.titolo,
    corso: m.corso || '', lezioneId: m.lezioneId || '', capitoloId: m.capitoloId || '',
    materiale: m.materiale || '',
    origine: m.origine || '', creato: m.creato || '', aggiornato: m.aggiornato || '',
    nodi: (m.nodi || []).length, archi: (m.archi || []).length,
    errore: m.errore || '',
    ...(m.fileVersione && {fileVersione:m.fileVersione}),
    ...(m.filePrecedenti && {filePrecedenti:m.filePrecedenti})
  };
}

/** Elenco leggero: `{ mappe:[sommario], error }`. */
function elenco(vaultPath, courseId) {
  const r = read(vaultPath, courseId);
  return { mappe: r.mappe.map(sommario), error: r.error };
}

/**
 * Il nome di file è una foglia dentro `MAPPE/`, e nient'altro.
 *
 * ⚠️ Questo controllo c'era solo in `apri`, e le altre tre porte che toccano il
 * disco non l'avevano: `rimuovi(p, '../APPUNTI/prezioso.md')` cancellava
 * l'appunto e rispondeva «fatto», `salva` con lo stesso nome scriveva fuori
 * dalla cartella. Provato, non dedotto. Una regola che vale per una porta sola
 * non è una regola: è una porta chiusa in mezzo a tre aperte.
 *
 * La regola vale identica per gli appunti, e ora sta scritta una volta sola in
 * `appunti.js` — insieme a `safeName` e `writeAtomic`, per la stessa ragione:
 * due copie della stessa domanda sono due risposte destinate a divergere.
 */
function protetto(file) {
  return typeof file === 'string' && (file.toLowerCase().endsWith(EXT_V2) || file.toLowerCase().endsWith(EXT_V3));
}

function nomeValido(file) {
  if (versioniV1.originale(file)) return true;
  if (!protetto(file)) return appunti.nomeValido(file);
  const base = baseDelNome(file);
  return appunti.nomeValido(base) && !/^[._]/.test(base) && !base.endsWith('.');
}

function leggiDocumento(dir, nome, doc) {
  verificaFormato(doc);
  return entroFormato(protetto(nome) && doc.formato !== 3 ? stileNessi.integra(dir,nome,doc) : doc);
}

function proteggiStileLetto(d,nome,bytes,mappa,adottaRinomina = false) {
  if (!stileNessi.aggiornamento(d,nome,mappa,adottaRinomina)) return;
  scrittura.esegui(d, () => {
    if (!fs.readFileSync(path.join(d,nome)).equals(bytes)) throw Error('La mappa è cambiata durante la lettura. Riaprila.');
    stileNessi.pubblica(stileNessi.aggiornamento(d,nome,mappa,adottaRinomina));
  });
}

/** Una mappa sola, per nome di file. `{ mappa, error }`: la mappa che non c'è e
 *  la mappa illeggibile sono due cose diverse e vanno dette diverse. */
function apri(vaultPath, courseId, file) {
  const f = str(file);
  if (!nomeValido(f)) {
    return { mappa: null, error: 'nome di file non valido: ' + f };
  }
  try {
    const d=dir(vaultPath,courseId), p=path.join(d,f);
    if(versioniV1.inAttesa(d,f))scrittura.esegui(d,()=>versioniV1.recupera(d,f));
    if (!protetto(f) && !versioniV1.originale(f)) require('./permessi-disco').completaFileNuovo(p);
    const origine = protetto(f) ? undefined : identitaFile(p);
    const bytes = fs.readFileSync(p);
    const src = JSON.parse(bytes.toString('utf8'));
    const m = leggiDocumento(d,f,src);
    const tipografia=proteggiTipografia(vaultPath,courseId,f,src,bytes,m);
    if(tipografia)return tipografia;
    const protezione = proteggiPreesistente(vaultPath, courseId, f, src, bytes, origine);
    m.file = protezione.file;
    if (m.formato!==3 && protetto(m.file) && (src?.stileNessi === 1 || stileNessi.estrai(m)))
      proteggiStileLetto(d,m.file,bytes,m,!src?.stileNessi && !stileNessi.estrai(src));
    const pubblico=versioniV1.originale(f);
    const riferimenti=versioniV1.riferimenti(d,pubblico||m.file,bytes);
    if(pubblico && !versioniV1.visibile(d,f))m.file=pubblico;
    if(pubblico)delete riferimenti.altraVersione;
    const avviso=protezione.avviso || (riferimenti.altraVersione && 'Nell’elenco trovi anche «'+m.titolo+' (versione conservata)».');
    return { mappa:m, impronta:impronta(bytes), error:'', ...riferimenti, ...(avviso && {avviso}) };
  } catch (e) {
    if (e.code === 'ENOENT') return { mappa: null, error: 'la mappa «' + f + '» non esiste' };
    return { mappa: null, error: e.message };
  }
}

/* ---------------------------------------------------------------- scrittura */

/**
 * Nome file leggibile dal titolo, con suffisso « 2» sulle collisioni.
 *
 * `escludi` è il file che si sta rinominando: senza, rinominare una mappa senza
 * cambiarle il titolo la chiamerebbe «… 2» perché collide con se stessa. Il
 * confronto è a minuscole perché il filesystem di macOS non distingue il caso:
 * «Mappa.json» e «mappa.json» sono lo stesso file, e `existsSync` lo dice.
 */
function baseDelNome(file) {
  return (versioniV1.originale(file)||file).replace(/(?:\.\.v[23])?\.json$/i,'');
}
function nomeFile(vaultPath, courseId, titolo, escludi, protezione = false) {
  /* ⚠️ Un titolo non deve poter produrre un file che l'app poi non sa più
     gestire, e `safeName` da solo lo permette in due modi — verificati: «Cap..
     3» diventa `Cap.. 3.json`, che `nomeValido` rifiuta per sempre; «_bozza»
     diventa `_bozza.json`, che `list()` salta di proposito. In tutti e due i
     casi `salva` risponde «fatto». `nomeSicuro` chiude qui i due buchi, dove il
     nome nasce, e sta in `appunti.js` perché sugli appunti valgono identici (là
     il file invisibile è quello che comincia per `_`, cioè l'indice). */
  const base = appunti.nomeSicuro(appunti.safeName(str(titolo).trim() || 'Mappa').replace(/\.+$/, ''), 'Mappa');
  const d = dir(vaultPath, courseId);
  const suo = str(escludi);
  const ext = protezione===3 ? EXT_V3 : protezione ? EXT_V2 : EXT;
  const libero = nome => nome === suo || (!fs.existsSync(path.join(d, nome)) && !versioniV1.riservata(d,nome)) ||
    (suo && nome.toLowerCase() === suo.toLowerCase() && appunti.stessoFile(path.join(d, nome), path.join(d, suo)));
  let nome = base + ext, i = 1;
  while (!libero(nome)) { i++; nome = base + ' ' + i + ext; }
  return nome;
}

/**
 * Scrive una mappa. `file` assente = mappa nuova, il nome nasce dal titolo.
 * Restituisce `{ file, mappa }`, oppure `{ error }` se il disco ha detto di no.
 *
 * `MAPPE/` si crea qui e solo qui: nessuna pipeline la deve far nascere, così
 * un corso senza mappe non ha la cartella e l'assenza vuol dire davvero
 * «nessuna mappa».
 */
function salva(vaultPath, courseId, file, mappa, adesso, baseImpronta) {
  if (file && !nomeValido(file)) return { error: 'nome di file non valido: ' + str(file) };
  try {
    const d = dir(vaultPath, courseId);
    return scrittura.esegui(d, () => salvaDocumento(vaultPath, courseId, d, file, mappa, adesso, baseImpronta));
  } catch (e) { return { error:e.message }; }
}

function salvaDocumento(vaultPath, courseId, d, file, mappa, adesso, baseImpronta) {
  // Lo zaino può essere stato spostato dalla 1.5 dopo l'acquisizione del lucchetto.
  try { fs.mkdirSync(d); } catch(e) { if(e.code!=='EEXIST')throw e; }
  const ora = adesso || new Date().toISOString();
  // qui e solo qui `aggiornato` prende l'ora: è l'unico momento in cui la
  // mappa cambia davvero, e la data serve a ordinare l'elenco per uso recente
  const m = entroFormato(Object.assign({}, mappa, {
    corso: (mappa && mappa.corso) || courseId, aggiornato: ora
  }), ora);
  let improntaSulDisco, base;
  if (file) {
    try {
      if(versioniV1.inAttesa(d,file))versioniV1.recupera(d,file);
      if (!protetto(file) && !versioniV1.originale(file)) require('./permessi-disco').completaFileNuovo(path.join(d,file));
      const bytes = fs.readFileSync(path.join(d, file));
      base = bytes;
      improntaSulDisco = impronta(bytes);
      if (baseImpronta !== undefined && baseImpronta !== improntaSulDisco) return cambiata();
      const suDisco = JSON.parse(bytes.toString('utf8'));
      verificaFormato(suDisco);
      if (suDisco?.formato > m.formato && mappa?.formato !== suDisco.formato) {
        throw Error('La versione della mappa su disco è cambiata. Riaprila prima di salvare.');
      }
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
      if (baseImpronta !== undefined || mappa?.file === file || mappa?.aggiornato) return cambiata();
    }
  }
  const promuovi = file && (m.formato===3 ? !file.toLowerCase().endsWith(EXT_V3) : m.formato===2 && !protetto(file));
  if (promuovi) {
    const nome = nomeFile(vaultPath, courseId, baseDelNome(file), null, m.formato);
    const esito = improntaSulDisco ? trasferisci(vaultPath, courseId, file, nome, m, improntaSulDisco) : scrivi(d, nome, m);
    return { ...esito, protetta: true };
  }
  const nome = file || nomeFile(vaultPath, courseId, m.titolo, null, m.formato > 1 && m.formato);
  return scrivi(d, nome, m, base);
}

function cambiata() {
  return { erroreConflitto:true, error:'La mappa è cambiata o è stata spostata da un altro editor.' };
}

/** Cancella una mappa. `false` se il nome non è una mappa di questa cartella,
 *  se non c'era, o se il disco ha rifiutato.
 *
 *  ⚠️ `opt.cestina` è iniettata da chi chiama — nell'app è `shell.trashItem` di
 *  Electron: una mappa è lavoro dell'utente, e deve poter tornare dal Cestino
 *  di sistema come i documenti (`fonti.elimina` è il fratello maggiore). Il
 *  Cestino è asincrono, quindi CON `cestina` la risposta è una Promise; senza,
 *  resta la cancellazione sincrona di sempre — è ciò che serve alle prove. */
function rimuovi(vaultPath, courseId, file, opt) {
  const cestina = opt?.cestina, asincrono = typeof cestina === 'function';
  if (!nomeValido(file)) return asincrono ? Promise.resolve(false) : false;
  const d = dir(vaultPath, courseId), p = path.join(d, str(file));
  try {
    const rimuoviAperta = () => {
      const bytes = fs.readFileSync(p), base = impronta(bytes);
      if (opt?.baseImpronta !== undefined && base !== opt.baseImpronta) return false;
      const completa=()=>{
        versioniV1.pulisciGemella(d,file,base);
        if (file.toLowerCase().endsWith(EXT_V2) && !asincrono) stileNessi.ritira(d,file,creato);
        return true;
      };
      let creato;
      if (protetto(file) && !asincrono) {
        try { creato=JSON.parse(bytes).creato; } catch { /* Una mappa illeggibile si può rimuovere. */ }
      }
      if (asincrono) return Promise.resolve(cestina(p)).then(completa);
      fs.unlinkSync(p);
      return completa();
    };
    const esito = scrittura.esegui(d, rimuoviAperta);
    return asincrono ? Promise.resolve(esito).catch(() => false) : esito;
  } catch (e) { return asincrono ? Promise.resolve(false) : false; }
}

/**
 * Rinomina: cambia il titolo DENTRO la mappa e il nome del file di conseguenza.
 *
 * I due devono restare d'accordo — un file «Sistema nervoso.json» che dentro
 * dice «Bozza» è il tipo di doppia verità che poi nessuno sa quale credere. Il
 * contenuto si riscrive comunque, perché il titolo sta lì dentro; il rename del
 * file è solo la seconda metà.
 */
function rinomina(vaultPath, courseId, file, titolo, baseImpronta) {
  try {
    return scrittura.esegui(dir(vaultPath,courseId), () => rinominaDocumento(vaultPath,courseId,file,titolo,baseImpronta));
  } catch (e) { return { error:e.message }; }
}

function rinominaDocumento(vaultPath, courseId, file, titolo, baseImpronta) {
  const r = apri(vaultPath, courseId, file);
  if (!r.mappa) return { error: r.error };
  if (baseImpronta !== undefined && r.impronta !== baseImpronta) return cambiata();
  const vecchio = r.mappa.file;
  const t = str(titolo).trim();
  if (!t) return { error: 'una mappa senza titolo non si distinguerebbe dalle altre' };
  const nuovo = nomeFile(vaultPath, courseId, t, vecchio, r.mappa.formato===3 || vecchio.toLowerCase().endsWith(EXT_V3) ? 3 : protetto(vecchio) || r.mappa.formato===2);
  r.mappa.titolo = t;
  r.mappa.aggiornato = new Date().toISOString();
  delete r.mappa.file;
  return trasferisci(vaultPath, courseId, vecchio, nuovo, r.mappa, r.impronta);
}

function scrivi(d, nome, mappa, base) {
  const complemento = !nome.toLowerCase().endsWith(EXT_V3) && protetto(nome) && stileNessi.aggiornamento(d,nome,mappa);
  // Un reset esplicito resta riconoscibile anche fra le due scritture.
  const testo = serializza(complemento && !stileNessi.estrai(mappa) ? {...mappa,stileNessi:1} : mappa);
  if (mappa.formato === 1 && versioniV1.condivisa(nome)) {
    const r=versioniV1.salva(d,nome,base,testo);
    if(r.conflitto)return cambiata();
    return {...r,mappa:{...mappa,file:r.file},impronta:impronta(testo)};
  }
  appunti.writeAtomic(path.join(d, nome), testo);
  stileNessi.pubblica(complemento);
  return { file:nome, mappa:{ ...mappa, file:nome }, impronta:impronta(testo) };
}

// La 1.5 non prende il lucchetto. Solo dopo la rename atomica sappiamo quali byte
// abbiamo effettivamente tolto dal nome condiviso. Il nome di recupero è apribile
// dalla nuova app anche dopo un arresto e la 1.5 non può scriverci.
function ritiraVersione(dir, nome, attesa, origineAttesa, ritiroRegistrato) {
  const origine = path.join(dir,nome);
  let recupero = ritiroRegistrato || 'Recupero mappa '+randomUUID()+EXT_V2;
  if (ritiroRegistrato && fs.existsSync(path.join(dir,recupero))) {
    const precedente = path.join(dir,recupero);
    // La destinazione definitiva è già pubblicata. Solo il file fisico che
    // abbiamo ritirato può essere eliminato al riavvio, anche a byte uguali.
    if (identitaFile(precedente)===origineAttesa && impronta(fs.readFileSync(precedente))===attesa) {
      fs.unlinkSync(precedente);
      return fs.existsSync(origine) ? nome : '';
    }
    recupero = 'Recupero mappa '+randomUUID()+EXT_V2;
  }
  const copia = path.join(dir,recupero);
  const stessaOrigine = p => origineAttesa === undefined || (!!origineAttesa && identitaFile(p) === origineAttesa);
  try {
    if (!stessaOrigine(origine) || impronta(fs.readFileSync(origine)) !== attesa) return nome;
    fs.renameSync(origine,copia);
  }
  catch (e) { if (e.code === 'ENOENT') return ''; throw e; }
  const ritirata = fs.readFileSync(copia);
  const diversa = !stessaOrigine(copia) || impronta(ritirata) !== attesa;
  if (diversa) {
    try {
      fs.copyFileSync(copia,origine,fs.constants.COPYFILE_EXCL);
      if (!fs.readFileSync(origine).equals(ritirata)) return recupero;
    }
    catch { return recupero; } // Il nome può già contenere un ulteriore salvataggio.
  }
  fs.unlinkSync(copia);
  return diversa ? nome : '';
}

function affiancaNelGruppo(stato, vecchio, nuovo) {
  for (const files of [stato.liberi,...stato.gruppi.map(g => g.files)]) {
    const i = files.indexOf(vecchio);
    if (i >= 0) { files.splice(i+1,0,nuovo); return; }
  }
}

function trasferisci(vaultPath, courseId, vecchio, nuovo, mappa, base, copiaConservata, origineAttesa, ritiroRegistrato) {
  const d = dir(vaultPath, courseId);
  const prima = path.join(d, vecchio), dopo = path.join(d, nuovo);
  if (vecchio === nuovo || appunti.stessoFile(prima, dopo)) {
    if (!mappa) throw Error('Il nome protetto è già occupato.');
    const bytes=fs.readFileSync(prima);
    if(impronta(bytes)!==base)return cambiata();
    return scrivi(d, vecchio, mappa, bytes);
  }
  const archivio = require('./gruppi-fonti');
  let stato;
  if (require('./zaino-only').zainoValido(vaultPath, courseId) && fs.existsSync(path.join(d, archivio.FILE))) {
    const lettura = archivio.leggi(vaultPath, courseId, 'mappe');
    if (lettura.error) throw Error(lettura.error);
    stato = lettura.stato;
  }
  const risultato = copiaConservata || scrivi(d, nuovo, mappa);
  if (risultato.error) return risultato;
  if (stato) {
    // Entrambi i nomi sono ancora validi. Registrare il gruppo adesso assicura
    // che sia già durevole quando l’originale smette di comparire nel Finder.
    affiancaNelGruppo(stato,vecchio,risultato.file);
    const r = archivio.salva(vaultPath, courseId, stato, 'mappe');
    if (r.error) {
      if (!copiaConservata && fs.existsSync(prima)) {
        ritiraVersione(d,risultato.file,risultato.impronta);
        versioniV1.pulisciGemella(d,nuovo,risultato.impronta);
      }
      throw Error(r.error);
    }
  }
  const conservata = ritiraVersione(d,vecchio,base,origineAttesa,ritiroRegistrato);
  versioniV1.pulisciGemella(d,vecchio,base);
  if (!conservata && vecchio.toLowerCase().endsWith(EXT_V2) && mappa) stileNessi.ritira(d,vecchio,mappa.creato);
  if (conservata) risultato.avviso = 'Le modifiche dell’altro editor sono conservate in «'+conservata+'».';
  if (stato) {
    if (conservata && conservata !== vecchio) affiancaNelGruppo(stato,vecchio,conservata);
    // La lettura normalizza già i nomi sul disco. Anche un arresto prima di
    // questa pulizia lascia la mappa nuova nello stesso gruppo e nella stessa posizione.
    const pulizia = archivio.salva(vaultPath,courseId,stato,'mappe');
    if (pulizia.error) risultato.avviso = [risultato.avviso,pulizia.error].filter(Boolean).join(' ');
  }
  return risultato;
}

function identitaFile(p) {
  const st = fs.lstatSync(p, {bigint:true});
  return st.isFile() && st.ino > 0n ? [st.dev, st.ino, st.birthtimeNs].join('-') : '';
}

function copiaIdentica(p, bytes, identita) {
  try {
    const st = fs.lstatSync(p);
    return st.isFile() && st.nlink === 1 && st.size === bytes.length &&
      (identita === undefined || (!!identita && identitaFile(p) === identita)) && fs.readFileSync(p).equals(bytes);
  } catch { return false; } // Anche un'omonima illeggibile è occupata.
}

function leggiRicevuta(p) {
  let testo;
  try {
    const st = fs.lstatSync(p);
    if (!st.isFile() || st.nlink !== 1 || st.size > 2048) throw Error('Registro della migrazione non valido.');
    testo = fs.readFileSync(p,'utf8');
  } catch(e) { if(e.code==='ENOENT')return null;throw e; }
  // La prima ricevuta conteneva il solo nome. Non dimostra la proprietà di un documento.
  if (!testo.startsWith('{')) return null;
  const r = JSON.parse(testo);
  if (r.versione!==2 || !versioniV1.condivisa(r.file) || !protetto(r.nome) || !nomeValido(r.nome) ||
      !/^Recupero migrazione [a-f0-9-]{36}\.\.v2\.json$/.test(r.preparata) ||
      !/^[a-f0-9]{64}$/.test(r.base) || !/^\d+-\d+-\d+$/.test(r.origine) ||
      !/^\d+-\d+-\d+$/.test(r.destinazione) ||
      path.basename(p)!=='migrazione-v2-'+impronta(r.file+'\0'+r.base+'\0'+r.origine)) {
    throw Error('Riferimento alla mappa migrata non valido.');
  }
  return r;
}

function fileDellaRicevuta(d, r) {
  if (!r) return null;
  for (const nome of [r.nome,r.preparata]) {
    const p=path.join(d,nome);
    try {
      if (identitaFile(p)!==r.destinazione) continue;
      const bytes=fs.readFileSync(p);
      if (impronta(bytes)===r.base && identitaFile(p)===r.destinazione) return {nome,bytes,daPubblicare:nome!==r.nome};
    } catch(e) { if(e.code!=='ENOENT')throw e; }
  }
  return null;
}

const PREFISSO_PREPARAZIONE = 'preparazione-v2-';
const PREPARAZIONE = /^preparazione-v2-(\d+-\d+-\d+)-([a-f0-9]{64})$/;

function rimuoviPreparazioneVuota(cartella) {
  try { fs.rmdirSync(cartella); }
  catch (e) { if (!['ENOENT','ENOTEMPTY','EEXIST'].includes(e.code)) throw e; }
}

// La 1.5 può sostituire il nome subito dopo la prima lettura. Si mettono al
// sicuro proprio quei byte, prima di aggiornare i gruppi o ritirare l'origine.
function proteggiPreesistente(vault, id, file, documento, bytes, origine) {
  if (documento?.formato !== 2 || protetto(file)) return {file};
  const d = dir(vault, id), titolo = path.parse(file).name, base = impronta(bytes);
  const chiave = impronta(file + '\0' + base + '\0' + origine), prefisso = 'Recupero mappa ' + chiave + ' ';
  const registro = path.join(path.dirname(d), scrittura.AREA, 'migrazione-v2-' + chiave);
  // Il percorso conserva tutto ciò che serve al riavvio prima della ricevuta.
  // Solo una copia già registrata può comparire nell'elenco delle mappe.
  const cartellaPreparata = path.join(path.dirname(registro), PREFISSO_PREPARAZIONE + origine + '-' + base);
  const privata = path.join(cartellaPreparata,file);
  const recuperoPrecedente = () => fs.readdirSync(d).find(n =>
    n.startsWith(prefisso) && protetto(n) && copiaIdentica(path.join(d, n), bytes));
  let conservata;
  try {
    return scrittura.esegui(d, () => {
      let ricevuta = leggiRicevuta(registro);
      const registrata = fileDellaRicevuta(d,ricevuta);
      const ripresa = registrata?.nome || recuperoPrecedente();
      const preparata = registrata ? ricevuta.preparata : 'Recupero migrazione '+randomUUID()+EXT_V2;
      if (!ripresa) {
        fs.mkdirSync(cartellaPreparata,{recursive:true,mode:0o700});
        if (!copiaIdentica(privata,bytes)) appunti.writeAtomic(privata,bytes);
      }
      if (ripresa) conservata = {file:ripresa, impronta:base};
      if (!ripresa || registrata?.daPubblicare) {
        // La ricevuta descrive un file già scritto. La rename ne conserva
        // l'identità anche se un altro documento ha esattamente gli stessi byte.
        const nome = nomeFile(vault,id,titolo,null,true);
        const destinazione = identitaFile(ripresa ? path.join(d,preparata) : privata);
        ricevuta = {versione:2,file,base,origine,destinazione,nome,preparata};
        appunti.writeAtomic(registro,JSON.stringify(ricevuta));
        if (!ripresa) fs.renameSync(privata,path.join(d,preparata));
        conservata = {file:preparata, impronta:base};
        fs.renameSync(path.join(d,preparata),path.join(d,nome));
        conservata.file = nome;
      } else if (!registrata) {
        ricevuta = {versione:2,file,base,origine,destinazione:identitaFile(path.join(d,ripresa)),nome:ripresa,preparata};
        appunti.writeAtomic(registro,JSON.stringify(ricevuta));
      }
      const ritiro = 'Recupero mappa '+preparata.slice('Recupero migrazione '.length);
      const r = trasferisci(vault,id,file,conservata.file,null,base,conservata,origine,ritiro);
      try { fs.unlinkSync(registro); } catch(e) { if(e.code!=='ENOENT')throw e; }
      if (copiaIdentica(privata,bytes)) fs.unlinkSync(privata);
      rimuoviPreparazioneVuota(cartellaPreparata);
      return r;
    });
  } catch (e) {
    if (!conservata) {
      // Anche con il lucchetto occupato o il registro guasto i byte già letti
      // hanno un nome apribile che nessun editor 1.5 può sostituire.
      let nome = recuperoPrecedente();
      if (!nome) {
        nome = prefisso + randomUUID() + EXT_V2;
        appunti.writeAtomic(path.join(d, nome), bytes);
      }
      conservata = {file:nome, impronta:base};
    }
    if (!copiaIdentica(path.join(d, conservata.file), bytes)) throw e;
    return {...conservata, incompleta:true, avviso:'La v2 è conservata in «' + conservata.file + '». ' + e.message};
  }
}

// Le copie scritte prima della v3 possono già trovarsi sotto un nome v1 o v2.
function proteggiTipografia(vault,id,file,src,bytes,mappa) {
  if(mappa.formato!==3 || (file.toLowerCase().endsWith(EXT_V3)&&src.formato===3))return null;
  const d=dir(vault,id);
  return scrittura.esegui(d,()=>{
    if(!fs.existsSync(path.join(d,file)))return cambiata();
    const nome=file.toLowerCase().endsWith(EXT_V3)?file:nomeFile(vault,id,baseDelNome(file),null,3);
    // Il segnalibro può riferirsi al nome pubblico o alla gemella v1 identica.
    const gemella=versioniV1.riferimenti(d,file,bytes).fileVersione;
    const migrata=nome===file?mappa:{...mappa,filePrecedenti:gemella?[file,gemella]:[file]};
    const nuova=trasferisci(vault,id,file,nome,migrata,impronta(bytes));
    return {...nuova,error:nuova.error||''};
  });
}

function proteggiMappeZaino(vault, id) {
  const d = dir(vault, id);
  if (!fs.existsSync(d)) return;
  const area = path.join(path.dirname(d),scrittura.AREA), avvisi=[];
  let ricevute;
  try { ricevute=fs.readdirSync(area); } catch(e) { if(e.code!=='ENOENT')throw e;ricevute=[]; }
  // Un arresto prima della pubblicazione può lasciare soltanto i byte privati,
  // anche se nel frattempo sotto il vecchio nome è stata salvata una v1.
  for (const nome of ricevute) {
    const match=PREPARAZIONE.exec(nome);
    if (!match) continue;
    const cartella=path.join(area,nome);
    try {
      for (const voce of fs.readdirSync(cartella,{withFileTypes:true})) {
        if (!voce.isFile() || !versioniV1.condivisa(voce.name)) continue;
        const bytes=fs.readFileSync(path.join(cartella,voce.name));
        if (impronta(bytes)!==match[2]) throw Error('La copia preparata per la migrazione è cambiata.');
        const r=proteggiPreesistente(vault,id,voce.name,JSON.parse(bytes.toString('utf8')),bytes,match[1]);
        if (r.incompleta) avvisi.push(r.avviso);
      }
      rimuoviPreparazioneVuota(cartella);
    } catch(e) { avvisi.push(e.message); }
  }
  // Se la 1.5 ha già riscritto il vecchio nome, la v2 può essere soltanto nel
  // file preparato prima dell'arresto. Il suo inode è lo stesso dopo la rename.
  for (const nome of ricevute.filter(n=>/^migrazione-v2-[a-f0-9]{64}$/.test(n))) {
    try {
      const r=leggiRicevuta(path.join(area,nome)), copia=fileDellaRicevuta(d,r);
      if (!copia) continue;
      const esito=proteggiPreesistente(vault,id,r.file,JSON.parse(copia.bytes.toString('utf8')),copia.bytes,r.origine);
      if (esito.incompleta) avvisi.push(esito.avviso);
    } catch(e) { avvisi.push(e.message); }
  }
  let voci;
  try { voci = fs.readdirSync(d, { withFileTypes: true }); }
  catch (e) { if (e.code === 'ENOENT') return; throw e; }
  for (const voce of voci) {
    const daRecuperare=versioniV1.origineRitiro(voce.name);
    if(voce.isFile() && daRecuperare)scrittura.esegui(d,()=>versioniV1.recupera(d,daRecuperare));
  }
  for (const voce of voci) {
    const f = voce.name;
    if (!voce.isFile() || !/\.json$/i.test(f) || !nomeValido(f) || !versioniV1.visibile(d,f)) continue;
    const p=path.join(d,f);
    let origine,bytes;
    try { origine=identitaFile(p); bytes=fs.readFileSync(p); }
    catch(e){ if(e.code==='ENOENT')continue; throw e; }
    let doc;
    try { doc = JSON.parse(bytes.toString('utf8')); } catch { continue; } // L’elenco segnala già il JSON illeggibile.
    if ([1,2,3].includes(doc?.formato) && !(doc.formato===3 && f.toLowerCase().endsWith(EXT_V3))) {
      const spostata=proteggiTipografia(vault,id,f,doc,bytes,leggiDocumento(d,f,doc));
      if(spostata){
        if(spostata.error||spostata.avviso)avvisi.push(spostata.error||spostata.avviso);
        continue;
      }
    }
    if (protetto(f)) {
      if (doc?.formato !== 3 && (doc?.stileNessi === 1 || (doc?.formato === 2 && stileNessi.estrai(doc))))
        proteggiStileLetto(d,f,bytes,leggiDocumento(d,f,doc));
      continue;
    }
    const r = proteggiPreesistente(vault, id, f, doc, bytes, origine);
    if (!r.incompleta && r.file !== f && stileNessi.estrai(doc))
      proteggiStileLetto(d,r.file,bytes,entroFormato(doc));
    if (r.incompleta) avvisi.push(r.avviso);
  }
  if (avvisi.length) throw Error(Array.from(new Set(avvisi)).join('\n'));
}

/* -------------------------------------------------------------- «una copia» */

/**
 * Da un grafo GENERATO alla mappa dell'utente — la funzione dietro «Modifica
 * una copia». Pura: costruisce l'oggetto, non tocca il disco (`semina` scrive).
 *
 * Tutti i nodi nascono `origine:'generata'`. Non è una formalità: da qui in poi
 * l'utente aggiungerà nodi suoi (`utente`) ed estratti dalla fonte (`fonte`), e
 * quella marca è ciò che a colpo d'occhio dice che cosa era già lì e che cosa
 * ci ha messo lui — la distinzione cromatica di Braynr (PIANO §3). Perso quel
 * campo, la distinzione non si può più ricostruire da nulla.
 *
 * @param grafo  ciò che `MappaGenera.daCapitolo/daLezione` produce: {nodi, archi, titolo}
 * @param meta   { titolo, corso, lezioneId, capitoloId, vista }
 */
function daGrafo(grafo, meta, adesso) {
  const g = grafo || {};
  const m = meta || {};
  return entroFormato({
    // il titolo della mappa: quello chiesto, altrimenti quello del capitolo o
    // della lezione da cui nasce — che è già la frase con cui l'utente la riconosce
    titolo: str(m.titolo).trim() || str(g.titolo).trim() || 'Mappa',
    corso: m.corso, lezioneId: m.lezioneId, capitoloId: m.capitoloId,
    origine: 'generata',
    creato: m.creato,
    nodi: (g.nodi || []).map((n) => Object.assign({}, n, { origine: 'generata' })),
    archi: g.archi || [],
    // le leve con cui la si stava guardando quando si è premuto «Modifica una
    // copia»: la copia deve aprirsi com'era, non con i valori di fabbrica
    vista: m.vista
  }, adesso);
}

/** `daGrafo` + scrittura. È la funzione che chiama l'interfaccia. */
function semina(vaultPath, courseId, grafo, meta, adesso) {
  const m = daGrafo(grafo, Object.assign({ corso: courseId }, meta || {}), adesso);
  if (!m.nodi.length) return { error: 'la mappa generata è vuota: non c\'è niente da copiare' };
  return salva(vaultPath, courseId, null, m, adesso);
}

module.exports = {
  CARTELLA, EXT, FORMATO, CAMPI_NODO, CAMPI_ARCO, ORIGINI, TIPI_FONTE, TETTO_FONTI, VISTA,
  dir, normalizzaFonte, normalizzaFonti, normalizzaImmagine,
  normalizzaNodo, normalizzaArco, normalizzaVista, MEMORIE, normalizzaMemoria, normalizzaMemorie,
  entroFormato, serializza, parse, verificaFormato,
  proteggiMappeZaino, list, read, sommario, elenco, apri, nomeFile, salva, rimuovi, rinomina, daGrafo, semina
};
