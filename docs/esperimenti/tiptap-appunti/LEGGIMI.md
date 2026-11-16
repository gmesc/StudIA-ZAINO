# Laboratorio Tiptap per APPUNTI

Due esperimenti separati dall'app, con dipendenze proprie (`package.json` e lock di questa cartella,
mai in `node_modules` di ZAINO):

| file | che cos'è |
| --- | --- |
| `verifica.cjs` | la verifica del 4 novembre: che cosa perde il Markdown standard di Tiptap ([VERIFICA-TIPTAP-APPUNTI.md](../../VERIFICA-TIPTAP-APPUNTI.md)) |
| `demo.html` + `demo-entry.js` | il primo prototipo dell'11 novembre: due appunti, contenuti ZAINO come riquadri grigi |
| **`editor-zaino.html`** + `editor-zaino-entry.js` + `editor-zaino.css` | **il laboratorio del 16 novembre**: come sarebbe APPUNTI con Tiptap integrato (sotto) |
| `codec-prototipo.js` + `verifica-codec.cjs` | il codec ZAINO a segmenti usato dal laboratorio, provato sul corpus di parità senza DOM |

## Aprire il laboratorio

```bash
cd docs/esperimenti/tiptap-appunti
npm ci --ignore-scripts --offline      # dalla cache di npm; senza --offline scarica i 90 pacchetti del lock
node editor-zaino-build.cjs            # → editor-zaino-bundle.js (ignorato da git)
cd ../../.. && python3 -m http.server 8742 --bind 127.0.0.1
```

Poi `http://localhost:8742/docs/esperimenti/tiptap-appunti/editor-zaino.html`. Il server serve
perché la pagina usa font, KaTeX e moduli di `App/assets/` con percorsi relativi.

```bash
node docs/esperimenti/tiptap-appunti/verifica-codec.cjs   # il codec, senza browser
```

## Che cosa mostra

- **Due banchi APPUNTI** con la barra di ZAINO (annulla/ripeti, ¶ e sei livelli, enfasi, elenchi,
  cose da fare, citazione, i sette riquadri, rimando, data, tabella, formula) e le tre viste:
  Scrittura, Impaginazione A4, Markdown.
- **Il dialetto ZAINO disegnato**: riquadri col titolo e il tipo modificabili nella testata,
  evidenze `ev:` colorate dal registro (ricolorare cambia tutti e due i banchi senza toccare il
  Markdown), rimandi `pdf:`/`video:`/`cap:`/`zaino-pdf:` con icona, wikilink, immagini `album:`,
  figure con badge A4 e livello, `zaino-tabella` resa con `AppuntiTabelle`, formule KaTeX, codice;
  la sintassi che ZAINO non disegna (`%%…%%`, `:::`, commenti, note) resta **conservata** e si
  modifica solo in sorgente.
- **Comandi rapidi `/`**, menu della selezione (Parola chiave, Appunta nell'altro banco, Rimando,
  colori), **trascinamento** delle parole chiave nel punto del rilascio, **⌘+clic** che dice che
  cosa aprirebbe un rimando (il clic semplice mette il cursore).
- **Tabelle senza codice** (aggiunte il 16 novembre): si scrive nelle celle dentro il testo; Tab va
  alla cella dopo e sull'ultima aggiunge una riga, Invio va a capo dentro la cella; una barra
  sopra la tabella (sotto, se sopra non c'è posto) e il clic destro su una cella offrono righe,
  colonne, intestazione, **Stile** (i tre temi di PRESENTA applicati con `AppuntiTabelle.daTema`) ed
  elimina. Una tabella nuova si sceglie su una griglia di quadretti (bottone o `/tabella`); una
  tabella **incollata** da Numbers, Excel, Google Fogli o Word diventa subito una tabella vera (le
  celle unite si aprono in celle vuote). Il file resta nel formato di oggi: a barre se lo era e
  può restarlo, altrimenti `zaino-tabella`; limiti 50 righe × 20 colonne.
- **Spostare righe e colonne**: maniglie verdi a sinistra delle righe e sopra le colonne della
  tabella in cui si scrive; trascinandole compare una linea arancione d'arrivo, Esc annulla. Da
  tastiera, col cursore nella tabella, ⌥⇧↑/↓ spostano la riga e ⌥⇧←/→ la colonna; il clic destro
  offre «Sposta la riga su/giù» e «Sposta la colonna a sinistra/destra». Ogni spostamento è un
  passo di annulla. L'intestazione è la prima riga (così la scrive il formato): portare in cima
  un'altra riga ne fa l'intestazione, e un avviso lo dice.
- **Trasforma in tabella**: si selezionano righe (paragrafi, a capo, voci d'elenco) e si sceglie
  il bottone tabella nel menu della selezione o nella barra. Un'anteprima mostra la tabella; il
  separatore lo propone ZAINO (tabulazione, `|`, `;`, `:`, lineetta, trattino; la virgola solo se
  la si sceglie) e si può cambiare, come l'intestazione. «:» e i trattini tagliano una volta sola
  (termine e spiegazione); un rimando, un'evidenza o un codice non si spezzano mai, e lo si dice.
  Il gesto inverso è **In testo** nella barra della tabella. L'appunto «Da trasformare in tabella»
  ha i tre casi pronti.
- **Larghezze e colori (tabelle versione 2, 16 novembre)**: il bordo fra due colonne si trascina
  (doppio clic: colonne uguali); **Colore** nella barra e nel clic destro apre fondo o testo
  della cella (o delle celle selezionate trascinando) nella **tavolozza Tailwind dell'app**
  (`ZainoPalette`, caricata da `App/assets/interfaccia/palette.js`, non copiata); su un fondo scuro
  il testo diventa il bianco della tavolozza da solo. Le larghezze seguono le colonne aggiunte, tolte e spostate; se un comando
  le sfasasse comunque, una rete di sicurezza le torna uguali invece di indovinare. Il codec
  scrive la versione 2 solo quando servono, con `AppuntiTabelle` (il modulo dell'app).
- **Allinea per colonna e per cella** (versione 2): il menu Allinea offre «Questa colonna»,
  «Questa cella», «Tutta la tabella» e «In verticale», con ✓ sulle scelte attuali. Una colonna
  non sa allineare le sue celle, quindi l'allineamento di colonna è una variabile CSS (`--al-j`)
  applicata a `td:nth-child(j)`; la cella con un allineamento suo vince. Una tabella a barre resta
  a barre finché bastano i due punti della riga di separazione; con un allineamento per cella
  diventa `zaino-tabella` e i suoi allineamenti di colonna passano in `aligns`.
- **Allinea** (barra e clic destro): testo a sinistra, al centro, a destra; in alto, al centro, in
  basso nella cella — per tutta la tabella, coi due campi che il formato ha già. Il valore di
  partenza non si scrive, così una tabella a barre non diventa ZAINO senza motivo.
- **Spostamento fra banchi** che conserva l'annulla (decisione dell'utente del 15 novembre).
- **La barra di stato** dice che cosa cambierebbe nel file: «invariato, identico byte per byte»
  finché non si tocca niente; poi blocchi riscritti/intatti, righe cambiate, riferimenti ZAINO.

## Che cosa NON è

Non legge né scrive il vault, non ha autosalvataggio, ortografia, nove banchi, Annota, PDF/DOCX
né la mappa riga ↔ posizione (R11 del rapporto). L'A4 è un'anteprima a colonne in sola lettura
con il ritorno alla Scrittura col doppio clic: è la direzione dell'A4-MVP, non l'A4 editabile.
Il codec è un prototipo verificato sul corpus, non il codec del Ticket 1.

## Che cosa ha insegnato costruirlo (16 novembre)

- **Il caricamento entra nella cronologia** in due modi, non uno: `setContent` (R9 del rapporto) e
  il paragrafo che l'estensione TrailingNode aggiunge in coda dopo un atomo, alla prima
  transazione. Rimedio: documento passato all'editor quando nasce, stato ricreato dopo il
  montaggio, TrailingNode spento (il gap cursor basta per scrivere dopo un riquadro finale).
- **La «forma intatta» di un blocco va presa dall'editor**, non dal codec: Tiptap aggiunge i suoi
  attributi di serie, e confrontare col JSON del codec direbbe «toccato» a ogni blocco.
- **Un paragrafo spezzato con Invio non deve ereditare l'identità del sorgente**
  (`keepOnSplit:false`), o il codec scriverebbe due volte lo stesso blocco originale.
- Il serializer del prototipo rifà identico anche **tutto** il corpus (scritto coi compositori di
  ZAINO): i segmenti conservati servono per le forme scritte a mano (`_corsivo_`, `__forte__`,
  `* voce`, `snake_case`), che altrimenti tornerebbero normalizzate.
- **Una tabella a barre con le colonne allineate** (`:---:`) che diventava `zaino-tabella` ne perdeva
  l'allineamento per colonna. Dal 16 novembre la versione 2 ha `aligns`, e `AppuntiTabelle.leggi`
  legge i due punti: non si perde più.
- **La cronologia di ProseMirror unisce le modifiche ravvicinate**: tre spostamenti di fila si
  annullavano con un ⌘Z solo. Ogni gesto che deve essere un passo suo chiude il gruppo
  (`closeHistory`) prima di applicarsi.
- **Un comando che sta fuori dal testo non deve prendere il fuoco**: una maniglia selezionata
  toglieva il fuoco all'editor, e barra e maniglie sparivano. Le maniglie non sono focalizzabili;
  la tastiera passa da scorciatoie dentro la tabella.
- **Tiptap disegna le tabelle con una sua vista (TableView)** che ricalcola il `colgroup` in
  pixel: le larghezze in percentuale arrivavano nel file ma non a schermo. Con `View: null` la
  tabella si disegna dal nostro `renderHTML`.
- **Il contrasto di PRESENTA risponde `#fbfbfa`, non `#ffffff`**, sui fondi scuri: un controllo
  sul bianco puro non scattava mai.
