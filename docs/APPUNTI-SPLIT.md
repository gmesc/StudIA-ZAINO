# APPUNTI su più banchi

Ogni posizione del banco può ospitare APPUNTI, fino ai nove riquadri previsti
dal sistema delle disposizioni. Selezionare Appunti nella testata di ciascuno
split e scegliere il documento da aprire.

Tutti i riquadri usano lo stesso editor e la stessa toolbar completa, compresi
formattazione, callout, tabelle, disegni, stampa ed export PDF/DOCX. Negli split
stretti i comandi che non entrano restano nel menu di espansione della toolbar.
Negli split di larghezza media la toolbar chiusa occupa una sola riga. **Altri strumenti** mostra i comandi secondari nell’ordine consueto. Esc richiude la barra e riporta il focus sul chevron.
Il comando «Annota» usa una matita con tratto riccio e apre gli strumenti di disegno dentro il banco;
la matita semplice resta «Rinomina appunto». Entrambi conservano il tooltip.
Ogni riquadro conserva documento, selezione, cronologia e punto di lettura.
Le istanze si inizializzano quando servono, senza creare nove editor all'avvio.

Il selettore del documento resta nella testata del proprio split. La testata
allinea il bordo inferiore con quelle dei banchi adiacenti. Il comando del
tema precede **Dimensione** e agisce sul singolo banco APPUNTI. Nella toolbar,
**Interlinea** usa la sola icona, con i valori e la spunta della scelta attiva
nella bolla. [Regole dei comandi](ASPETTO.md#tipografia-e-menu-a-bolla)

**⌘⇧L** inserisce la lista da spuntare. Il cerchio vuoto è più grande del
pallino vuoto dell’elenco ordinario e resta uguale per le voci già spuntate.
Al quarto livello del puntato il pallino pieno è più piccolo del primo.
**Cita un materiale** usa la finestra di scelta con ricerca a fuoco e una riga
per risultato. Tipo, nome, fonte e pagina rendono riconoscibile il materiale.
[Risultato in Word](EXPORT-DOCX.md)

Lo stesso appunto segue le regole esistenti di trasferimento fra editor, per evitare due
copie modificabili in conflitto. Il cambio di disposizione o il ritorno da tutto
banco non modifica il contenuto degli appunti esclusi temporaneamente dalla vista.

`test/split-materiali.js` verifica assegnazione, editor comune e isolamento.
`test/cdp/prova-appunti-multipli.js` apre nove appunti sintetici, confronta le
toolbar, scrive e salva in ogni file, controlla le memorie di riapertura e il
ritorno dal tutto banco. Il ripristino temporaneo del vecchio limite di due
istanze fa fallire la prova Node, poi verde con il nuovo pool.

**Alt/⌥ Invio** espande il banco attivo e, premuto di nuovo, ripristina la vista
a banchi precedente. Funziona anche con il cursore negli appunti; i dialoghi
modali sospendono il comando. La scorciatoia compare nel tooltip della testata.
