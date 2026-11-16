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

Le operazioni che cambiano la forma (`inserisciRiga`, `eliminaRiga`, `inserisciColonna`,
`eliminaColonna` in `AppuntiTabelle`) spostano colori e larghezze insieme alle righe e alle
colonne; il dialogo le usa, e una colonna nuova prende la larghezza media.

**Nel dialogo** (dal 16 novembre, rivisto il 17 dopo le prove a mano): la casella su cui si è
cliccato è la **cella attiva**, bordata, e ogni comando di colore e di allineamento parte da lei.
- **Colore:** un solo **Testo** e un solo **Sfondo** per la cella attiva. Il campione mostra il
  colore che la cella ha davvero, suo o ereditato dalla tabella. Si estendono con **Uguale a tutta
  la riga**, **Uguale a tutta la colonna** e **Uguale a tutta la tabella**; se la cella è
  nell'intestazione, l'ultimo diventa **Uguale a tutta l'intestazione** e i colori diventano quelli
  dell'intestazione. Così i comandi dell'intestazione compaiono solo quando la si sta gestendo, e
  una tabella tutta di un colore resta versione 1.
- **Senza colore:** il colore si toglie col primo campione della tavolozza, un riquadro bianco con
  la diagonale rossa (non più col bottone «Togli colore»).
- **Il testo segue lo sfondo** (`AppuntiTabelle.sfondoCelle`, dal 17 novembre): dopo ogni cambio di
  sfondo il testo che la cella mostra deve reggere il contrasto 4,5:1 (WCAG AA) con lo sfondo che
  mostra. Il testo scelto a mano resta, se si legge ancora; se non si legge si toglie e torna
  quello ereditato; se nemmeno quello si legge si scrive il bianco (`#ffffff`) o il quasi nero
  (`#171717`) della tavolozza, quello che contrasta di più. ⚠️ Prima il bianco messo da solo su un
  fondo scuro restava anche sul fondo chiaro o «senza colore» scelto dopo: testo invisibile.
  «Uguale a…» copia la coppia della cella attiva, che è già leggibile.
- **Allineamenti:** **Orizzontale** e **Verticale** della cella attiva, più **Uguale a tutta la
  riga** e **Uguale a tutta la colonna**.
- **Colonne:**
  - la larghezza di ogni colonna in percentuale: cambiandone una, le altre si adattano in
    proporzione restando almeno al 5% e il totale resta 100; **Colonne uguali** toglie le
    larghezze;
  - un solo **Allinea colonna**, per la colonna della cella attiva. Vale per tutta la colonna: le
    celle che avevano un orizzontale proprio lo lasciano.
- **Righe e colonne:** si aggiungono **sopra** o **sotto**, **a sinistra** o **a destra** della
  cella attiva, e quella nuova diventa attiva.

La griglia delle caselle mostra subito colori, allineamenti e proporzioni. La logica sta in
`AppuntiTabelle` (`coloraCelle`, `estendiCella`, `coloriVisti`, `coloriATutta`,
`coloreScelto`, `allineaColonna`, `impostaLarghezza`, `colonneUguali`); il dialogo la cabla.
Prova sull'app viva: `test/cdp/prova-appunti-tabelle.js` (tavolozza e «senza colore», riga sopra,
riga intera, intestazione, allineamenti, colonna al 30%, file versione 2, anteprima e DOCX).

PDF e anteprima nascono dalla stessa resa. Per il DOCX le larghezze passano come dato della
tabella (`larghezze` nel contratto di `AppuntiDocumento`, non come elementi `colgroup`, che il
contratto rifiuterebbe) e diventano colonne di Word in proporzione; i colori arrivano dallo stile
di ogni cella. Prove: `test/appunti-tabelle.js`, `test/appunti-docx.js`.

## Barre e controlli

Il dialogo è centrato nel viewport dell’app, anche quando APPUNTI occupa uno split piccolo. La prima barra contiene aggiunta (sopra, sotto, a sinistra, a destra) ed eliminazione di righe e colonne e **Stile**; la seconda **Testo · Bordi · Colore · Allineamenti · Colonne**. **Annulla** e **Applica** stanno nel piede, a destra: con le quattro aggiunte la barra andava a capo. I bottoni di barra sono separati da linee verticali. Le celle scorrono all’interno del dialogo; l’aiuto Markdown appare nel tooltip della cella.

Stile riusa i temi **Essenziale, Leggibile e Lavagna** del catalogo di PRESENTA, adattando accento, intestazione e font alla tabella. Il cambio di preset conserva il contenuto. Font con anteprima, Peso, Dimensione, G/C/S, allineamenti e Interlinea usano le classi e i controlli condivisi con PRESENTA (`interfaccia/tipografia.js`). Il catalogo comune comprende Atkinson, Atkinson Next, TestMe e TestMe Alternate, oltre ai font di sistema. I font interni della tela Excalidraw hanno un catalogo della libreria distinto: non sono modificati da questo selettore.

G/C/S impostano lo stile dell’intera tabella; **Grassetto nella cella**, **Corsivo nella cella** e **Codice nella cella** inseriscono invece i delimitatori Markdown intorno alla selezione della cella attiva (oppure al cursore, senza selezione). Codice usa il carattere monospaziato. I separatori interni fra G/C/S appartengono alla barra della tabella; PRESENTA mantiene il gruppo senza separatori.

Il contratto condiviso `interfaccia/tendine.css` allinea tendine e bottoni che aprono menu con un rientro di 8 px, compresi i select nativi di macOS. Nei campi tipografici il nome del font usa 14 px come Peso e Dimensione: viene troncato con ellissi senza rimpicciolire il testo. Font e Peso conservano il nome completo nel tooltip. I controlli dei bubble mantengono la propria scala compatta.

Bordi offre righe/griglia/nessuno, tratto continuo/tratteggiato/puntinato, spessore e colore. Colore regola testo, fondo e intestazione. I dati passano nel Markdown e negli export; Word usa il proprio motore di impaginazione e deve avere disponibile il font scelto. I pesi intermedi delle famiglie variabili sono resi nel DOCX mediante normale/grassetto, come nelle formattazioni Word standard.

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
