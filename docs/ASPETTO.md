# Aspetto di ZAINO

## Interfaccia

Queste regole comprendono le decisioni grafiche consolidate dal 19 al 26 novembre 2026. I dettagli delle superfici sono in [PRESENTA](PRESENTAZIONI.md), [Tabelle](APPUNTI-TABELLE.md), [APPUNTI](APPUNTI-SPLIT.md), [Disegni](APPUNTI-DISEGNI.md), [Annotazioni PDF](ANNOTAZIONI-PDF.md) ed [Esportazione Word](EXPORT-DOCX.md).

L’interfaccia usa Atkinson Hyperlegible, incluso nell’app. APPUNTI, stampa ed export usano il carattere del documento. PRESENTA e MAPPE usano le proprie scelte tipografiche.

## Misure dei comandi

Le toolbar degli split condividono `--tb-h` (27 px per bottoni e campi) e `--tb-bar-h` (35,1 px per riga, con il bordo). In caso di ritorno a capo il passo rimane quello della barra comune. Le testate dei banchi, compresa APPUNTI, usano la stessa altezza e il bordo inferiore allineato.

Fuori dalle toolbar compatte, i campi di impostazione e le voci dei menu a bolla seguono `--ctl-h` (40 px). Nelle righe di impostazioni si allineano i bordi superiore e inferiore di tendine, misure e campioni di colore. I titoletti delle proprietà usano la scala condivisa di Posizione (13 px, peso 700). Le sezioni usano titoli brevi su una riga e raggruppano i controlli vicino all’elemento a cui si riferiscono. Se serve spazio, il gruppo va a capo mantenendo l’associazione tra campo e titoletto.

I campi di uno stesso elemento sono contigui. Per una coppia come **Bordo** e **Opacità**, i bordi da 1 px si sovrappongono di 1 px e la separazione resta sottile come il contorno. I gruppi di elementi distinti hanno spazio fra loro. Tra pulsanti separati da una barretta verticale, la barretta è a filo su entrambi i lati. La grammatica è comune a tutte le superfici.

I selettori e i campi di misura hanno larghezza fissa per tipo. Il valore selezionato usa tutto lo spazio utile, con `...` in caso di troncamento e nome intero nella bolla o nel tooltip. Le voci delle tendine di Impostazioni → Utente e Zaino usano il corpo comune dell’app. Il chevron dei campi testuali è l’icona condivisa da 10 px. I comandi a icona e il campo Interlinea usano la propria icona come indicatore di apertura.

Il campo numerico dispone in ordine valore, unità e frecce native. Lo spazio per il valore si basa sul massimo ammesso e unità e frecce restano ferme. Per i valori con massimo di due cifre fino a 99, anche con passo decimale, la larghezza del campo completo è **76 px**. Le frecce mantengono la stessa forma in chiaro e in scuro, con colori invertiti. Il riferimento è `interfaccia/tendine.css` con `ZainoCampi`.

ALBUM riunisce raccolte, slider delle anteprime, ricerca e ordinamento in una sola riga. I separatori sono ravvicinati e lo slider è lungo al massimo 72 px; negli spazi molto stretti la riga rimane scorribile orizzontalmente.

## Tipografia e menu a bolla

- **Font e Peso** sono compatti e usano la larghezza del campo per rendere leggibile la scelta. Il menu Font mostra il nome per intero e l’anteprima «La luce e le foglie · Aa 123». Peso mostra i nomi e i pesi disponibili per il font selezionato. Font, Peso e Dimensione condividono corpo e altezza nella stessa scala.
- **G, C, S e codice** usano pulsanti quadrati, con il segno centrato e i divisori a filo. Vale per le superfici di modifica del testo.
- **Interlinea** ha larghezza fissa. L’icona resta ferma e il numero si centra nello spazio restante, con cifre tabulari. Titolo, punto separatore e chevron sono superflui. Nella toolbar compatta di **APPUNTI** il comando mostra la sola icona senza cornice. La bolla segue il tema del banco, elenca i valori e mostra la spunta sulla scelta attiva. La regola generale con il numero vale per gli altri editor.
- **Allineamento e Posizione** usano pulsanti quadrati con lato `--tb-h` e icona centrata. Nelle proprietà e nelle bolle il lato è 40 px. Il comando e le opzioni seguono la stessa misura in PRESENTA (Titolo, Testo e didascalie), negli editor di TUNING che offrono questi controlli, in TABELLE e in MAPPE. I comandi a icona hanno nome accessibile e tooltip. Ogni bolla di allineamento orizzontale o verticale offre tre icone e distingue la scelta attiva in entrambi i temi. In PRESENTA il pulsante a griglia **Posizione** e tutti i pulsanti della griglia usano lo stesso lato. La stessa misura vale per le voci a icona di Bordi e per la forma delle frecce delle mappe.
- **Scelta singola e tastiera.** Le voci testuali usano il fondo verde condiviso e la spunta accanto alla selezione. I gruppi a icone evidenziano l’opzione attiva. Il focus da tastiera è un bordo interno di 2 px, visibile su tutti e quattro i lati nei due temi. Tab raggiunge i comandi uno alla volta. Invio apre e conferma, le frecce percorrono le voci. Esc chiude la bolla superiore e restituisce il focus al comando di apertura quando si era ancora nella bolla.

I componenti di riferimento sono `interfaccia/tipografia.js`, `interfaccia/menu-bolla.js` e `interfaccia/tendine.css`. Per dimensioni, focus e selezione si confrontano i comandi dello stesso tipo nei due temi.

## Finestre

Rinomina, conferme, Impostazioni ed editor usano `ZainoFinestra`. Il titolo è a 17 px, con il margine del contenuto. Il nome intero è nel tooltip quando occorre troncarlo. × annulla o chiude e ✓ conferma in alto a destra. Il focus iniziale è sulla finestra. I selettori di materiali con ricerca immediata, come **Cita un materiale**, danno il focus alla ricerca. Esc risale al livello di provenienza. Da un editor aperto in Impostazioni torna a TUNING sulla scheda d’origine. Da un editor aperto nel banco MAPPE torna a MAPPE.

## Gallerie ed editor TUNING

Le tessere di Slide, Navbar, Tabelle, Layout e Mappe condividono il bordo grigio chiaro del tema, l’anteprima e la riga con nome e menu «…» allineati. Il contrassegno «Personale» identifica gli stili dell’utente, raccolti sotto **Personali**. Il titolo di sezione è più vicino alle sue tessere che al gruppo precedente. L’editor usa la finestra comune, con × e ✓ in alto a destra. «Stile salvato.» appare nella galleria e scompare dopo circa quattro secondi.

Le impostazioni occupano il minor numero di righe compatibile con titoli brevi e gruppi riconoscibili. In Navbar i campi di Colori, Riquadri o Linea e Separatori si allineano sulle stesse righe. I campi dei separatori restano visibili, disabilitati quando «Mostra separatori» è spento. Colori e opacità restano accanto all’elemento corrispondente. **Selezionato** e **Non selezionati** hanno colori indipendenti per testo, bordo e sfondo. L’anteprima occupa il 40% nella direzione interessata. Con orientamento verticale è a sinistra, con le impostazioni a destra. Con orientamento orizzontale è sopra le impostazioni. [PRESENTA e Navbar](PRESENTAZIONI.md)

In **Slide** i testi dimostrativi hanno lunghezze diverse, anche su più righe. L’editor ne regola lo stile, il foglio e i righelli. In **Tabelle** e **Layout** i controlli sono centrati. In Layout, Titolo, Immagini e Testi sono vicini alle rispettive righe. Le zone si esprimono in percentuale e **Spazio fra gli oggetti** in pixel.

La raccolta **Sfondi del vault** rende uno sfondo disponibile per più zaini dello stesso vault. La cartella `SFONDI/` è accanto a `TUNING/`. La finestra segue il componente comune e il comando **Usa sfondo** applica la scelta al documento o allo stile in lavorazione.

## Anteprime e tema

Le anteprime di mappe e presentazioni usano i colori del documento anche quando cambia il tema dell’app. Per i colori impliciti delle mappe il riferimento è la resa chiara. Gli stili espliciti come Lavagna mantengono i loro colori. In PRESENTA il foglio conserva la misura quando si nascondono le miniature laterali. L’area delle impostazioni conserva l’altezza e il contenuto scorre al suo interno.

Ogni banco APPUNTI ha il proprio comando di tema, prima di **Dimensione**. Riprende la grafica del comando principale, mostra il sole quando il banco è scuro e la luna quando è chiaro. La scelta vale per il singolo banco. [APPUNTI su più banchi](APPUNTI-SPLIT.md)

## Scrittura negli split ridotti

Negli APPUNTI il fattore automatico del banco riduce font e spaziatura dell’editor, mantenendo le coordinate native di CodeMirror: cursore, click e lettere rimangono sulla stessa riga. Nell’anteprima continua a ridursi l’intero contenuto, comprese immagini e tabelle. Il passaggio a schermo intero torna al 100% e il ritorno al banco ripristina il 75%. La guida alla formattazione condivide con gli appunti il rientro degli elenchi.

**Stampa, Esporta e Chiudi** rimangono raggruppati a destra nella toolbar di APPUNTI anche quando il gruppo va a capo.

`prova-appunti-cursore.js` misura cursore e testo a video, scrive con un click reale, controlla metà/quarto/schermo intero e ritorno, e verifica il rientro della guida. Le prove di parità editor, spostamento split, tabelle e disegni completano la verifica.

## Mappe

**MAPPE → Impostazioni** e **TUNING → Mappe** condividono l’impaginazione dei campi di aspetto. I preset, tra cui **ZAINO, Essenziale, Leggibile, Lavagna e Pastello**, coordinano font, dimensioni, collegamenti, colori, angoli e spessore. I campioni mostrano il risultato dello stile.

- **Testi** raccoglie Font, allineamento e interlinea sulla riga dei campi, allineati con i gruppi tipografici **Nodi** e **Nessi**. Peso e colore sono indipendenti per i due gruppi. Nell’editor TUNING si regola anche la dimensione di ciascuno.
- **Nodi** contiene Tratto, Smusso, Spessore, Neutri, Sfondo e Fusione. Tratto mostra **Regolare**, **Squig** e **Drawably**. Neutri indica il colore del bordo dei nodi neutri. In Fusione la voce si chiama **Moltiplica**.
- **Freccie** offre **Curve**, **Dritte** e **A squadra** con tre segni centrati nella bolla, senza punta. A squadra ha due angoli retti. Sul foglio il tratto si ferma sotto la punta e le curve arrivano con un tratto finale più vicino alla perpendicolare al nodo. Sulle rette il nesso è a metà del collegamento e il suo contorno è sempre bianco.
- **Sfondo** riunisce Tipo, Distanza, Sfondo e Pattern. Le carte cotone, naturale e chiarissima sono le texture locali di PRESENTA. Rimangono ferme durante pan e zoom e compaiono in stampa. I campi di colore e distanza sono abilitati secondo il tipo scelto.

**Senza sfondo** rende trasparente il fondo dei nodi; **Senza bordo** elimina la cornice. Sono scelte indipendenti nelle rispettive palette. Le barre che identificano i rami rimangono visibili e contenute nella sagoma; la cornice temporanea di selezione e l’area cliccabile rimangono disponibili. Anche i ritagli e la stampa conservano la scelta. I collegamenti non scompaiono quando si elimina il bordo dei nodi.

Ogni scelta è annullabile con Undo/Redo e si salva nella `vista.aspetto` del file della mappa, comprese le memorie delle disposizioni. Il main normalizza gli stessi campi con il modulo UMD `mappa/aspetto.js`. Il disegno usa attributi SVG per portare colori, tratti e sfondo anche nella stampa/PDF. Le barre colorate dei nodi arrotondati seguono il profilo interno della cornice, sia in alto sia sul lato sinistro. Nei nodi immagine gli angoli superiori sono retti, in continuità con la fotografia, mentre quelli inferiori seguono il raggio scelto. Anche le immagini hanno una cornice completa, con lo stesso colore e spessore impostati per i nodi: segue foto e didascalia, viene disegnata sopra il ritaglio per restare visibile sui lati a filo e rispetta la scelta Senza bordo. Le barre restano sempre a sinistra, diritte in alto e contenute nel profilo inferiore anche con ritagli larghi o stretti e durante la selezione; usano tracciati autonomi senza riferimenti di clipping fra miniature. La tela mostra il pattern alla scala dell’interfaccia, indipendente dallo zoom dei nodi; la stampa lo include nel disegno completo.

## Video nelle mappe

Aprire una mappa personale e **ALBUM → VIDEO** in due split, quindi trascinare una scheda video sulla tela. Nasce un nodo con miniatura, didascalia modificabile e **Play**. Play (oppure Invio/Spazio sul pulsante) avvia il video direttamente nel nodo, con i controlli nativi per pausa, volume e avanzamento. **Chiudi video** oppure Esc dai controlli torna alla miniatura. Rimane disponibile anche il pallino della fonte per aprire il video nel player dell’ALBUM.

Il nodo si sposta e si collega come gli altri; le maniglie permettono il ridimensionamento proporzionale. L’inserimento è annullabile e si conserva riaprendo la mappa. Il player segue pan e zoom; un ridisegno della mappa, un cambio di strumento nello split o la finestra nascosta interrompe e scarica la riproduzione. Si riproduce un video alla volta. I controlli non trascinano il nodo e la chiusura rimane sopra i pallini SVG.

La miniatura JPEG viene generata localmente dal fotogramma iniziale, entro 640 px sul lato maggiore e 350.000 caratteri di dati codificati. Si conserva nel JSON della mappa insieme al nome del file video, alle proporzioni e all’eventuale scala. Il video originale rimane in MATERIALI/Video e non viene duplicato nel documento. Sono accettati i video dello stesso zaino; gli indirizzi esterni, gli audio e i percorsi arbitrari non diventano nodi video. Codec o file non leggibili danno un messaggio; se il video viene rimosso, la miniatura resta e Play segnala che il file non è disponibile.

**Stampa e PDF** mantengono miniatura, didascalia e simbolo Play cliccabile verso il file originale nello zaino. Il video non è incorporato nel PDF: il collegamento richiede che il file resti raggiungibile e che il lettore PDF consenta l’apertura di collegamenti locali. I video verticali e i ritagli alti sono compresi nel viewBox, evitando tagli nella stampa.

Moduli: `mappa/video.js` per validazione e trasporto; `video-ui.js` per fotogramma e player temporaneo. Le operazioni e la persistenza usano lo stesso normalizzatore. Il renderer SVG puro produce soltanto la resa statica; il foreignObject del player viene aggiunto nel DOM e non finisce nell’export. Nessuna nuova dipendenza o modifica ai permessi del preload.

Verifiche: 97 programmi Node verdi; `mappa-immagini.js` include validazione, rifiuto dei poster attivi, scala, link e geometria verticale. `prova-mappe-video.js`, registrata nel runner sintetico, verifica drag ALBUM, playback reale con mouse/tastiera, stop, cambio strumento, Undo/Redo, disco, riapertura, file mancante e annotazione URI nel PDF. Aspetto/bordi/Multiply verificati con la prova esistente. PDF renderizzato e controllato visivamente. Log `/private/tmp/zaino-mappe-video-suite-node.log`, `/private/tmp/zaino-mappe-video-ui.log` e `/private/tmp/zaino-mappe-video-finale.log`.

## Fusione dei contenuti

In **MAPPE → Impostazioni → Nodi → Fusione** si sceglie **Normale** oppure **Moltiplica**. La scelta fonde l’intera mappa, compresi i nodi e i collegamenti, con lo sfondo. Il bianco lascia emergere carta o tinta sottostante. Lo sfondo rimane fermo e i controlli dell’interfaccia mantengono il proprio aspetto. La fusione è una proprietà della mappa, salvata in `vista.aspetto.fusione`, annullabile e ripristinabile con Undo/Redo. Normale è il valore predefinito ed è incluso nei preset completi.

A schermo la fusione si applica allo SVG sopra il contenitore dello sfondo, isolato nella tela. In stampa/miniature si applica al gruppo dei contenuti sopra lo sfondo SVG. Viene applicata una sola volta in ciascuna resa. La stampa/PDF conserva l’effetto. Verifiche: normalizzazione e persistenza in `test/aspetto-svg.js`; controllo UI, Undo/Redo, riapertura, PDF reale e campionamento raster (foto bianca su foglio grigio: 255 → 128) in `prova-aspetto-mappe.js`, log `/private/tmp/zaino-multiply-ui.log`.

## Palette condivisa

I selettori di colore usano la stessa palette locale Tailwind con **22 famiglie × 11 gradazioni**. Nei gruppi di impostazioni il comando mostra il campione e il codice Tailwind, alla stessa altezza dei campi vicini. I colori già salvati conservano il valore originale. `≈` indica il nome Tailwind più vicino.

La bolla apre direttamente sulla palette. La pipetta è in cima alla colonna dei nomi delle famiglie, allineata alla riga iniziale con il titolo **Recenti:**. La riga ha tre campioni fissi (**Senza colore**, **Bianco**, **Nero**) e otto recenti condivisi. Gli slot vuoti sono disabilitati. La diagonale di **Senza colore** è leggibile anche in scuro. Quando la trasparenza è indisponibile, il campione è disabilitato con il messaggio «Impossibile rendere l’oggetto invisibile.».

La griglia comune ha campioni da 24 px, 2 px fra le colonne e 6 px fra le righe. È scorrevole e rimane nel viewport, anche dentro un dialogo. Le frecce spostano il focus fra i campioni, Invio sceglie il colore; Esc chiude la palette lasciando aperto il pannello sottostante. La selezione da evidenziare viene conservata mentre si sceglie il colore.

Il modulo `interfaccia/palette.js` riusa il catalogo `presentazioni/colori.js`, senza introdurre Tailwind come framework o scaricare risorse. Excalidraw conserva il proprio editor e applica i colori tramite le sue API pubbliche, con Undo e sincronizzazione. `LimModello.colora` gestisce gli elementi selezionati e il testo legato; le immagini mantengono i propri pixel. Le tinte PDF storiche per nome restano leggibili, mentre le nuove scelte sono salvate come HEX validato.

## Drawably: fattibilità per MAPPE e PRESENTA

Valutazione del 4 novembre 2026; nessuna dipendenza Drawably installata e nessun preset Drawably attivato in questa modifica.

Il progetto [Drawably](https://github.com/danielwh2/drawably) offre controlli HTML decorati con SVG e funzioni pure che producono tracciati: rettangoli arrotondati, linee, ellissi, frecce e riempimenti tratteggiati. Il [renderer](https://github.com/danielwh2/drawably/blob/main/src/rough.ts) permette una casualità riproducibile tramite seed. `boil: 0` mantiene il tratto fermo. La [licenza MIT](https://github.com/danielwh2/drawably/blob/main/LICENSE) consente l’integrazione mantenendo gli avvisi dell’autore.

Per ZAINO è preferibile un preset opzionale **Schizzo**, con la generazione dei tracciati condivisa fra schermo ed export:

- MAPPE: bordi dei nodi, linee e frecce, campiture. Un seed derivato dall’identità dell’elemento mantiene lo stesso tratto nei ridisegni, nel salvataggio e nel PDF.
- PRESENTA: forme, cornici degli oggetti, separatori delle tabelle e parti grafiche della navbar. Titoli e testo conservano il font scelto dall’utente; foto, GIF, video e disegni importati conservano i propri contenuti e possono ricevere una cornice coerente.
- Lo stile viene salvato nel documento e applicato dalla resa comune, senza cambiare geometrie, contenuti o gerarchie. Il tremolio continuo resta disattivato per impostazione predefinita; eventuale movimento sarebbe una scelta esplicita e rispettosa della riduzione del movimento.

Non basta applicare una classe CSS a tutti gli item: MAPPE è SVG e PRESENTA comprende HTML, SVG e media. I wrapper HTML della libreria, che aggiungono SVG nel DOM e osservatori di dimensione, non sostituiscono il motore di disegno o il contratto di export. Si userebbe il renderer puro con un bundle locale e versione fissata, più prove di geometria, salvataggio ed export. La freccia DOM della libreria ha inoltre un limite dichiarato con gli elementi in contenitori scorrevoli; i collegamenti della mappa devono restare nel sistema di coordinate della mappa.

## Verifiche

- `test/aspetto-svg.js`: preset senza mutazione, persistenza su disco, attributi SVG, sfondi, input non validi e DOCX vettoriale con PNG.
- Controprova sul codice precedente: il salvataggio perde `vista.aspetto` e il controllo fallisce.
- `prova-aspetto-mappe.js`: font UI, riavvio, separazione da CodeMirror, preset tramite mouse, Undo/Redo, salvataggio/riapertura e stampa; pannello in finestra 800 px e tema scuro.
- 97 programmi Node verdi e prove mirate APPUNTI/PRESENTA/MAPPE/toolbar verdi. Suite UI generale non interamente verde: dieci fallimenti riprodotti anche sulla base; la nuova interferenza delle miniature con l’audit icone è stata corretta e verificata. Dettagli e log nel handoff corrente.

- Revisione carta/barre del 4 novembre: 97 programmi Node verdi; `prova-aspetto-mappe.js` verifica caricamento delle tre texture, sfondo fermo con rotella, persistenza, PDF reale e pixel degli angoli con raggi 8/24 nei due orientamenti. Toolbar verde. PDF renderizzato e ispezionato. Log `/private/tmp/zaino-mappe-carta-node.log` e `/private/tmp/zaino-mappe-carta-ui-finale.log`.

- Revisione palette del 4 novembre: 97 programmi Node verdi in `/private/tmp/zaino-palette-node.log`; controprove rosse prima delle modifiche a trasparenza dei nodi, tinte PDF e colori Excalidraw. `prova-palette.js` verifica tutti i selettori, geometria e tastiera, viewport a 800/390 px, salvataggio, Undo, selezione trasparente e stampa SVG. Prove mirate PRESENTA, MAPPE, tabelle APPUNTI, disegni APPUNTI, LIM/proiezione e toolbar passate. PDF/DOCX reali generati; nel vettoriale esportato verificato il colore scelto. Il confronto visivo in Word resta da fare. Log finali `/private/tmp/zaino-palette-finale.log` e `/private/tmp/zaino-palette-lim-toolbar.log`; quest’ultimo precede la correzione dell’audit icone, che ora distingue i comandi ZAINO da quelli nativi Excalidraw. Suite UI generale non ripetuta.
