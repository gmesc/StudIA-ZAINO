# Tabelle in APPUNTI

Il comando **Inserisci o modifica tabella** nella toolbar apre l’editor a celle. Nell’anteprima basta cliccare la tabella. Si possono aggiungere righe e colonne dopo la cella selezionata, eliminare la riga o colonna corrente, scegliere l’intestazione e modificare font, dimensione, colori, allineamento, grassetto, corsivo e sottolineato. I comandi Grassetto/Corsivo/Codice formattano la selezione nella cella con Markdown. Annulla chiude senza applicare; Applica sostituisce soltanto la tabella, in un’operazione Undo. La rimozione di celle piene richiede conferma. Limiti: 50 righe, 20 colonne.

In PRESENTA selezionare l’oggetto tabella e usare **Copia oggetto** oppure ⌘/Ctrl+C fuori dai campi di testo. Incollare nell’appunto con ⌘/Ctrl+V. Il comando mantiene anche la copia interna fra slide. Gli appunti di sistema contengono i dati della tabella con font, dimensione, colore, sfondo, allineamento ed enfasi; APPUNTI li interpreta senza passare da HTML arbitrario. Non sono importate animazioni o posizione sulla slide. Le tabelle semplici scritte con la sintassi Markdown a barre verticali sono riconosciute quando iniziano un blocco.

Il file rimane Markdown: le tabelle formattate sono recinti `zaino-tabella` con un oggetto JSON versionato e validato. Nessun HTML viene eseguito. Gli appunti precedenti conservano la loro sintassi e gli altri blocchi non vengono riscritti. Il dialogo controlla che file, istanza e contenuto non siano cambiati prima di applicare modifiche.

PDF e DOCX usano la stessa tabella resa nell’anteprima. In PDF si ripetono le intestazioni e si evitano interruzioni dentro una riga. DOCX conserva celle modificabili, font, dimensioni, colori, sfondi, enfasi, allineamento, didascalie e rimandi già supportati dal convertitore. Il footer con titolo e pagina X di Y rimane. La disponibilità dei font e la paginazione del lettore Word possono produrre differenze rispetto al PDF.

## Versione 2: larghezze delle colonne e colori di singole celle — 16 novembre 2026

Il recinto `zaino-tabella` ha due versioni. La **versione 1** è quella descritta sopra: testo delle
celle e uno stile per tutta la tabella. La **versione 2** aggiunge due campi, e si scrive **solo se
almeno uno c'è davvero**:

```json
{"version":2,"rows":[["Organulo","Funzione"],["Mitocondrio","ATP"]],"header":true,"style":{},
 "widths":[35,65],"cells":[[null,null],[{"background":"#fde047"},null]]}
```

- `widths`: una percentuale per colonna, fra 5 e 95, che sommano 100 (normalizzate a un decimale).
  Diventano un `colgroup` in percentuale, quindi valgono sia nel banco stretto sia sul foglio A4.
- `cells`: la stessa forma di `rows`; ogni cella è `null` oppure `{background, color}` in
  `#rrggbb`. Il colore della cella vince su quello dell'intestazione.

Una tabella senza larghezze né colori resta **versione 1, byte per byte** come prima: le versioni
precedenti di ZAINO continuano a leggerla. Davanti a una versione 2 una ZAINO vecchia mostra
«Tabella non leggibile» col sorgente: si vede, non si perde. Si è scartata la strada dei campi in
più nella versione 1, perché il dialogo di allora li avrebbe cancellati in silenzio al primo
«Applica». Una versione 1 che contenga `widths` o `cells` si rifiuta invece di indovinare.

**Anche lo stile ha chiavi della versione 2** (dal 18 novembre). La versione 1 conosce solo
`color`, `background`, `borderColor`, `headerBackground`, `headerColor`, `font`, `size`, `weight`,
`lineHeight`, `borderWidth`, `borderMode`, `borderStyle`, `verticalAlign`, `align`, `bold`,
`italic`, `underline`, e davanti a un'altra chiave dice «Stile della tabella non supportato». Le
chiavi nuove — `code` (tutta la tabella a spaziatura fissa) e `borderGap` (distanza fra tratti e
puntini, 1–20 px) — portano quindi la tabella in **versione 2** anche senza larghezze né colori
(`STILE_V2` in `tabelle.js`). ⚠️ Il 18 novembre uscivano in versione 1, e una ZAINO 1.5.0 la
dichiarava illeggibile pur essendo «versione 1»: lo ha misurato ADMIN, e ora lo controlla
`test/appunti-tabelle.js` con l'elenco delle chiavi di prima. Allineare tutta la tabella usa
`align` e `verticalAlign` e resta versione 1. Una versione 1 scritta a mano con `code` o
`borderGap` si legge, e alla prima riscrittura diventa versione 2.

Le operazioni che cambiano la forma (`inserisciRiga`, `eliminaRiga`, `inserisciColonna`,
`eliminaColonna` in `AppuntiTabelle`) spostano colori e larghezze insieme alle righe e alle
colonne; il dialogo le usa, e una colonna nuova prende la larghezza media.

**Nel dialogo** (dal 16 novembre; dal 18 novembre senza «Applica a»): i comandi lavorano sulla
**scelta** (`appunti/tabelle-scelta.js`). Un clic sceglie una cella; doppio clic, Invio o F2 la apre
per scrivere; i pallini di riga e di colonna scelgono una riga o una colonna, quello d'angolo tutta la
tabella; ⌘ (Ctrl fuori da macOS) aggiunge o toglie una cella, Maiuscolo sceglie il rettangolo. Un
solo contorno gira attorno alla zona scelta. Esc spegne prima la scrittura, poi la scelta: il dialogo
con Esc non si chiude mai. Senza una scelta i comandi valgono per tutta la tabella. I colori e il font
di tutta la tabella o dell'intestazione stanno nello **Stile**, così una tabella tutta di un colore
resta versione 1.
- **Colore:** un solo **Testo** e un solo **Sfondo** per la scelta. Il campione mostra il colore che
  la prima cella scelta ha davvero, suo o ereditato dalla tabella.
- **Senza colore:** il colore si toglie col primo campione della tavolozza, un riquadro bianco con
  la diagonale rossa (non più col bottone «Togli colore»).
- **Il testo segue lo sfondo** (`AppuntiTabelle.sfondoCelle`, dal 17 novembre): dopo ogni cambio di
  sfondo il testo che la cella mostra deve reggere il contrasto 4,5:1 (WCAG AA) con lo sfondo che
  mostra. Il testo scelto a mano resta, se si legge ancora; se non si legge si toglie e torna
  quello ereditato; se nemmeno quello si legge si scrive il bianco (`#ffffff`) o il quasi nero
  (`#171717`) della tavolozza, quello che contrasta di più. ⚠️ Prima il bianco messo da solo su un
  fondo scuro restava anche sul fondo chiaro o «senza colore» scelto dopo: testo invisibile.
- **Allineamenti:** **Orizzontale** e **Verticale** della scelta; senza scelta, di tutta la tabella.
- **Il menu «Tabella»** (la prima sezione, quella che si apre): una miniatura della tabella senza
  testo, coi colori e le proporzioni vere, e un **pallino** sopra ogni colonna e a sinistra di ogni
  riga.
  - Un clic sul pallino sceglie la riga o la colonna. Per la scelta: **Nuova prima**, **Nuova
    dopo**, **Elimina**; per una riga l'**altezza**, per una colonna la **larghezza %** e
    **Allinea colonna** (che vale per tutta la colonna: le celle che avevano un orizzontale proprio
    lo lasciano).
  - **Trascinare** un pallino sposta la riga o la colonna; da tastiera, **Alt + frecce** sul
    pallino. Viaggiano testo, colori, allineamenti, larghezza o altezza (`spostaRiga`,
    `spostaColonna`). ⚠️ L'intestazione è una POSIZIONE, non una riga: chi porta una riga in cima
    ne fa l'intestazione, come in Word.
  - Sotto, per **tutta la tabella**: l'altezza **uguale per tutte** le righe, **tutte
    automatiche**, **Colonne uguali**.
- **Le altezze delle righe** (`heights`, versione 2): una per riga, in millimetri fra 5 e 150, al
  mezzo millimetro; `null` è automatica, e se sono tutte automatiche il campo non c'è (la tabella
  resta identica byte per byte). ⚠️ È un'altezza MINIMA: un testo più lungo allarga la riga e non
  si taglia mai. **Il minimo** (dal 18 novembre, `altezzaMinima`): una riga di testo — dimensione ×
  interlinea, in mm — più 1 mm sopra e 1 sotto, al mezzo millimetro; con 17 px e interlinea 1,4
  sono 8,5 mm, con l'interlinea 1 è proprio il font più 2 mm. Chi scrive meno lo legge nel dialogo,
  col campo bordato di rosso; se poi il testo cresce (dimensione o interlinea), le righe che non lo
  contengono più si alzano al minimo e il dialogo dice quali (`alzaAltezze`). Un file di prima
  sotto il minimo si legge com'è. Una riga con l'altezza tiene 1 mm sopra e sotto il testo invece
  degli 8 px delle altre: ⚠️ prima, sotto i 10 mm, l'anteprima non cambiava per quel margine (e nel
  dialogo la griglia stirava le righe sull'altezza fissa). «Per singola cella» vuol dire per la riga della cella: in una tabella una cella
  non può essere più alta della sua riga. Arriva nell'anteprima, nel foglio A4 e nel PDF (la riga
  ha `height` in mm) e in Word (riga alta «almeno», in twip). Il codec la conserva quando la
  Scrittura visuale riscrive una tabella toccata.

La griglia delle caselle mostra subito colori, allineamenti e proporzioni. La logica sta in
`AppuntiTabelle` (`coloraCelle`, `estendiCella`, `coloriVisti`, `coloriATutta`,
`coloreScelto`, `sfondoCelle`, `allineaColonna`, `impostaLarghezza`, `colonneUguali`,
`altezzaRiga`, `altezzaRighe`, `spostaRiga`, `spostaColonna`, `posa`); il dialogo la cabla.
Prova sull'app viva: `test/cdp/prova-appunti-tabelle.js` (tavolozza e «senza colore», righe nuove
e trascinate col mouse vero, Alt + frecce, intestazione, allineamenti, colonna al 30%, riga alta
12 mm, file versione 2, anteprima e DOCX).

PDF e anteprima nascono dalla stessa resa. Per il DOCX le larghezze passano come dato della
tabella (`larghezze` nel contratto di `AppuntiDocumento`, non come elementi `colgroup`, che il
contratto rifiuterebbe) e diventano colonne di Word in proporzione; i colori arrivano dallo stile
di ogni cella. Prove: `test/appunti-tabelle.js`, `test/appunti-docx.js`.

## Barre e controlli

Il dialogo è centrato nel viewport. La testata della finestra comune contiene titolo e **Stile**, con × per **Annulla** e ✓ per **Applica** a destra. Le schede sono **Tabella**, **Testo**, **Bordi** e **Colore**, secondo le opzioni disponibili nella superficie. Righe e colonne si scelgono con i pallini. **Fondi** si attiva per celle contigue, **Separa** per una cella già fusa. I comandi valgono sulla selezione e, quando il comando prevede un ambito, su tutta la tabella in assenza di selezione. Le celle scorrono all’interno del dialogo e l’aiuto Markdown è nel tooltip.

Stile riusa i temi **Essenziale, Leggibile e Lavagna** del catalogo di PRESENTA, adattando accento, intestazione e font alla tabella. Il cambio di preset conserva il contenuto. Font con anteprima, Peso, Dimensione, G/C/S, allineamenti e Interlinea usano le classi e i controlli condivisi con PRESENTA (`interfaccia/tipografia.js`). Il catalogo comune comprende Atkinson, Atkinson Next, TestMe e TestMe Alternate, oltre ai font di sistema. I font interni della tela Excalidraw hanno un catalogo della libreria distinto: non sono modificati da questo selettore.

G/C/S impostano lo stile dell’intera tabella; **Grassetto nella cella**, **Corsivo nella cella** e **Codice nella cella** inseriscono invece i delimitatori Markdown intorno alla selezione della cella attiva (oppure al cursore, senza selezione). Codice usa il carattere monospaziato. I pulsanti di formato sono quadrati e il separatore coincide con il bordo del pulsante successivo, anche in PRESENTA.

Nella scheda **Testo**, allineamento orizzontale e posizione verticale aprono le bolle a tre icone dalla stessa riga di Interlinea. Campi contigui e divisori seguono le [regole comuni](ASPETTO.md#misure-dei-comandi). I titoletti rimangono sul campo che descrivono anche quando la riga va a capo.

**Bordi** apre una bolla di sole icone per Righe, Griglia o Nessuno. **Tratto** ha larghezza fissa e mostra un campione di linea. L’anteprima della tabella riflette il tratto prima di Applica. Tab raggiunge **Tratto** e **Colore** e raggiunge entrambi i campi di colore nella scheda **Colore**. In Tratto le frecce percorrono le voci, Invio applica il tratto ed Esc chiude la bolla. Le scelte passano nel Markdown e negli export. Word usa il suo motore di impaginazione e i font disponibili.

I campioni dei preset non sono appunti: il gestore delegato apre l’editor solo per una tabella dentro un blocco dell’appunto. Questo evita l’apertura di un secondo dialogo quando si seleziona il campione di stile.

## Verifiche del 4 novembre 2026

- 96 programmi Node verdi: `/private/tmp/zaino-impaginazione-node-completo.log`.
- `test/appunti-tabelle.js`: roundtrip, stili da PRESENTA, dati non validi e testo non eseguibile; controprova rossa togliendo gli stili.
- `test/cdp/prova-appunti-tabelle.js`: comando toolbar, modifica in anteprima, aggiunta riga, copia tramite scorciatoia di PRESENTA, incolla, riapertura e scrittura reale PDF/DOCX. La prova intercetta il contenuto scritto negli appunti di sistema, senza sovrascrivere il clipboard personale, e lo passa all’evento di incolla.
- Export DOCX precedente e parità dei due editor verificati. La toolbar è verde su un’istanza pulita (`/private/tmp/zaino-tabelle-toolbar.log`); nella sequenza di prove precedente aveva incontrato un problema di stato residuo nella chiusura dell’appunto.
- Verifiche UI verdi: `/private/tmp/zaino-impaginazione-finale.log`, `/private/tmp/zaino-tipografia-presenta.log` e `/private/tmp/zaino-impaginazione-drag-responsive.log`. Comprendono font/preset, bordi DOCX, dialogo centrato a 800 px, regressioni dei due editor APPUNTI e PRESENTA.
- Tendine compatte: tabelle, PRESENTA e toolbar verdi (`/private/tmp/zaino-menu-compatti-ui.log`, `/private/tmp/zaino-menu-compatti-finale.log`). Controllo misurato su vault sintetico: rientro 8 px, testo 14 px, ellissi nel campo stretto e freccia nei modali; screenshot ispezionato `/private/tmp/zaino-tendine-compatte.png` e misure `/private/tmp/zaino-tendine-misure.log`.
- Prove esportate: `/private/tmp/zaino-tabelle-prova.pdf` e `.docx`. PDF renderizzato e ispezionato; DOCX verificato nella struttura OOXML. Verifica visiva finale in Microsoft Word da eseguire con l’utente.

Moduli: `App/assets/appunti/tabelle.js` (contratto e resa), `tabelle-ui.js` (dialogo e incolla), `tabelle.css`. Il trasferimento passa dal comando copia esistente di PRESENTA; il renderer DOCX raccoglie gli stili delle celle.
