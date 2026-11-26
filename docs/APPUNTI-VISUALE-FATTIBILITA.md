# APPUNTI visuale e A4 editabile — audit di parità (Ticket 0A)

15 novembre 2026 · baseline `main` a `b69c5e1` (versione 1.5.0, comprende `v1.5.0-r2` = `f66a4b6`
più `558fd64`, `d5cab11`, `b69c5e1`) · ramo `claude/appunti-visuale-a4-194673`.

Questo documento chiude il **Ticket 0A** del piano «APPUNTI visuale e Anteprima A4 modificabile»
(§9): matrice dei contratti di APPUNTI, esempi riproducibili dei rischi di serializzazione,
raccomandazione sul motore, ordine dei primi file del Ticket 1. **Nessun codice dell'app è
cambiato**: si aggiungono un programma d'inventario, un corpus di fixture, un oracolo puro e una
sonda.

## 0. Esito in breve

- **I contatti con il motore sono 548 occorrenze in 116 funzioni di 15 file** (più 89 regole CSS
  del monolite che vestono `.CodeMirror`, `.editor-preview`, `.editor-toolbar`, `.mdb`). Il
  monolite ne ha 274 in 56 funzioni; il resto sta in dodici moduli, il più esposto è `a4.js`
  (46). Il conto è di `node bin/inventario-editor-appunti.js`, non stimato; l'elenco completo è
  in [`appunti-visuale/inventario-editor.md`](appunti-visuale/inventario-editor.md).
- **Tiptap 3.32.2, nella migliore configurazione dell'esperimento, non conserva byte per byte
  nessuno dei sette campioni del corpus** e ne perde il contenuto ZAINO in cinque: callout
  (4 su 4), figure con coordinate A4 (2 su 2), wikilink (2 su 2), commenti HTML, note a piè di
  pagina, righe-compito, la riga insecabile; ne tiene invece intatti tutti i rimandi `pdf:`,
  `video:`, `cap:`, `fig:`, `zaino-pdf:` (anche con selezione `q`/`o`), le cinque evidenze `ev:`,
  l'immagine `album:` con la percentuale, la `zaino-tabella`, formule e codice.
- **Raccomandazione:** Tiptap core come motore dell'editor (ProseMirror), **ma il Markdown del
  vault lo legge e lo scrive un codec ZAINO a segmenti**, non il serializer generico di
  `@tiptap/markdown`. Le perdite misurate non sono configurazioni mancanti: sono il modo di
  lavorare di un serializer che riscrive tutto il documento (tabelle reimpaginate, recinti `~~~`
  diventati `` ``` ``, a capo semplici riscritti come forzati). Lo stesso vale per qualunque
  serializer generico, Milkdown compreso — che **non è stato misurato** (sotto, §4.3).
- **Il gate del §9 è soddisfatto** per le sue tre condizioni; restano da decidere all'utente le
  scelte del §6 prima di cominciare il codec.

## 1. Che cosa si è fatto e come rifarlo

| file | che cos'è |
| --- | --- |
| `bin/inventario-editor-appunti.js` | conta le primitive EasyMDE/CodeMirror, la funzione che le contiene (dichiarazioni a colonna zero, sentinelle di sezione), i chiamanti delle funzioni-ponte e le prove che le nominano. Esclude e dichiara i nomi omonimi della mappa concettuale (`data-da` degli archi) e dei gesti PDF |
| `docs/appunti-visuale/inventario-editor.md` | l'uscita del programma: si rigenera, non si ritocca |
| `test/fixtures/appunti-parita/` | sette corpi sintetici (§2), `indice.json` coi sei gruppi del §7.1 del piano, `attese-tiptap-3.32.2.json` con le perdite dichiarate |
| `test/parita/token.js` | l'oracolo puro: token del dialetto, byte-identità, prima differenza, token persi, verdetto contro le attese. La grammatica dei rimandi gli arriva come dipendenza (`RimandiSintassi.leggi`, invariante 7) |
| `test/appunti-parita.js` | la sonda, registrata in `npm test` |

```bash
node bin/inventario-editor-appunti.js                     # la matrice contata
node test/appunti-parita.js                               # corpus + oracolo (sempre)
STUDIA_TIPTAP_DIR=<cartella dell'esperimento con node_modules> \
  node test/appunti-parita.js --rapporto                  # + il motore, token per token
```

La cartella dell'esperimento si prepara come dice [`VERIFICA-TIPTAP-APPUNTI.md`](VERIFICA-TIPTAP-APPUNTI.md)
(`npm ci --ignore-scripts` su una copia di `docs/esperimenti/tiptap-appunti/`). Per questo audit è
stata usata una copia **già installata** il 12 novembre da un'altra lavorazione, verificata
identica al lock versionato (`package-lock.json` uguale byte per byte, `@tiptap/core` 3.32.2,
`marked` 17.0.6, `jsdom` 26.1.0): **nessun pacchetto scaricato**.

### 1.1 Le prove sono state viste rosse

- Oracolo sabotato (`conservato` sempre vero): 9 controlli rossi su 63, gli otto «rossi apposta»
  e il verdetto.
- Attese del motore manomesse: tolta una perdita dichiarata → `NON DICHIARATA` sulla figura
  `zaino-figura`; aggiunta una perdita che non avviene → `SCADUTA` sul rimando `pdf:03#p=7`.
  Rimesse a posto: verde.
- Senza attese il motore dà 8 rossi su 8 campioni. Le attese sono state scritte con
  `--aggiorna-attese` **dopo** aver letto le perdite una per una (§3).

Senza Tiptap installato la sonda lo dice e verifica solo corpus e oracolo (63 controlli): è
verde per costruzione, e lo è anche perché le perdite del motore stanno in un file che la sonda
confronta nei due versi, non in un elenco di eccezioni ignorate.

## 2. Il corpus

Corpi come li riceve l'editor (`lib/appunti.parse(raw).body`, cioè ciò che `noteOpen` passa a
`noteCaricaCorpo`), salvo `03-frontmatter.md` che è un file intero. Tutto sintetico: UUID, id
di evidenza e impronte inventati ma validi per la grammatica. Le citazioni fra zaini sono
composte con `RimandiSintassi.citazionePdfZaino` e `AppuntiCitazione.componi`, cioè con i
compositori veri; la sonda verifica che grammatica, `AppuntiTabelle.leggi` e
`AppuntiFigure.leggi` riconoscano ogni rimando, tabella e figura del corpus.

| gruppo §7.1 | file | token presenti |
| --- | --- | --- |
| 1 · callout contigui, elenchi annidati | `01-callout-elenchi.md`, `04-evidenze.md` | 4 callout (due attaccati, uno senza titolo, uno con un'evidenza dentro), elenchi a tre livelli puntati e misti, righe-compito |
| 2 · bianco, NBSP, a capo, commenti, frontmatter, sintassi ignota | `02-bianchi-sintassi.md`, `03-frontmatter.md` | corse di 3 e 5 righe vuote, riga di solo U+00A0, a capo semplice, a capo con due spazi e con barra inversa, commento in linea e su riga intera, nota `[^1]`, `%%…%%`, `:::`, ancora `^id`, escape `\*` `\[`, spazi multipli, frontmatter, `---` come linea |
| 3 · evidenze `ev:` | `04-evidenze.md` | cinque `[==…==](ev:id)`: semplice, nata in un altro appunto, accanto a un grassetto, dentro un callout, in una voce d'elenco |
| 4 · rimandi | `05-rimandi.md` | `pdf:03#p=7`, `pdf:03`, `pdf:…&s=&r=&q=&o=`, `video:01#t=160`, `cap:`, `fig:03#p=7&i=2`, `zaino-pdf:` intero e con selezione, blocco di citazione fra zaini (a capo forzati ed escape), citazione breve e intera, wikilink semplice e con etichetta, link esterno e automatico |
| 5 · album e figure | `06-album-figure.md` | `![Sole e Luna\|93%](album:…)`, due `_disegni/*.svg` con `<!-- zaino-figura … -->` (davanti con `a4`, dietro al testo), `![…](fig:…)` |
| 6 · tabelle, formule, codice | `07-tabelle-formule-codice.md` | tabella GFM con allineamenti e `\|`, `zaino-tabella` con stile, `$…$`, `$$…$$`, codice in linea, recinto con linguaggio e con tilde |

**Limite dichiarato del gruppo 3:** «colore e postilla dinamici» e «evidenza originata in un
altro APPUNTI» non stanno nel Markdown — stanno in `APPUNTI/_evidenze.json` (campo `appunto`).
Nel corpo l'evidenza di un altro appunto è sintatticamente identica alle altre: la sonda ne
prova la conservazione, non la risoluzione, che è del Ticket 3.

## 3. Rischi di serializzazione, riproducibili

Tutti dalla sonda (`--rapporto`), Tiptap 3.32.2, configurazione `crea(true)` di `verifica.cjs`
(StarterKit coi protocolli ZAINO, Markdown `gfm`+`breaks`, TableKit, Image, Highlight
multicolore, TextStyleKit, Mathematics). Zero modifiche: solo `setContent` → `getMarkdown`.

| campione | corpo identico | file su disco identico | stabile al 2° giro | token | persi |
| --- | :---: | :---: | :---: | ---: | ---: |
| `01-callout-elenchi.md` | no | no | **no** | 21 | 6 |
| `02-bianchi-sintassi.md` | no | no | sì | 18 | 10 |
| `03-frontmatter.md` (corpo) | no | sì | sì | 2 | 0 |
| `04-evidenze.md` | no | no | sì | 8 | 1 |
| `05-rimandi.md` | no | no | sì | 18 | 3 |
| `06-album-figure.md` | no | no | sì | 6 | 2 |
| `07-tabelle-formule-codice.md` | no | no | sì | 7 | 2 |
| `03-frontmatter.md` (file intero, controllo negativo) | no | no | **no** | 3 | 2 |

«File su disco identico» confronta `lib/appunti.serialize(meta, uscita)` con il file
riserializzato com'era: è ciò che finirebbe nel vault al primo autosalvataggio.

**R1 — I callout diventano citazioni, e restano tali.** `> [!nota] Da ricordare` esce
`> \[!nota\] Da ricordare  ` (escape del marcatore, due spazi di a capo forzato a ogni riga).
`renderNoteMd` non riconosce più il riquadro: alla riapertura è una citazione grigia. I due
callout attaccati finiscono in **un solo** blockquote (nel JSON del documento il secondo
marcatore è testo dopo un `hardBreak`). È la perdita più grave per frequenza d'uso.

**R2 — Le figure perdono posizione, livello e pagina A4.** Il commento
`<!-- zaino-figura {"align":"left","layer":"front","x":20,"y":3,"a4":{"pagina":2,…}} -->` sparisce
e lascia tre righe vuote: il disegno torna in linea, davanti, alla prima pagina in cui cade. Il
file SVG resta, ma il lavoro di impaginazione dell'utente no. Le due figure del corpus lo
perdono tutte e due.

**R3 — Bianco e insecabile si scambiano di posto.** Cinque righe vuote diventano tre righe vuote,
un paragrafo `&nbsp;` e una vuota; la riga fatta del solo U+00A0 (il «bianco visibile» scritto
con ⌥+Spazio, che `renderNoteMd` tratta apposta) diventa una riga vuota. Il file passa a
contenere un'entità HTML che l'utente non ha scritto. Le tre righe vuote restano tre.

**R4 — I wikilink si spengono.** `[[02-comorbidita|Comorbidità]]` esce
`\[\[02-comorbidita|Comorbidità\]\]`: alla riapertura è testo, non un rimando.

**R5 — Le righe-compito perdono il testo dalla loro riga.** `- [ ] Compito da fare` esce
`- ` + a capo + `  Compito da fare`: la casella sparisce e il secondo giro cambia ancora il
testo (il campione non è stabile). ZAINO non disegna le caselle, ma chi scrive in Obsidian sì.

**R6 — Note a piè di pagina e commenti.** `[^1]` diventa `\[^1\]` (e il renderer dei capitoli
ZAINO le note le sa disegnare, `lettura/capitolo.js`); i commenti HTML spariscono (in linea
lasciano un doppio spazio, su riga intera una corsa di righe vuote).

**R7 — Riscritture senza perdita di significato, ma con perdita della forma.** La tabella GFM
viene reimpaginata con colonne allineate (contenuto e `\|` conservati); il recinto `~~~` diventa
`` ``` ``; ogni a capo semplice diventa forzato a due spazi, e quello con barra inversa pure;
`<https://example.org>` diventa `[https://example.org](https://example.org)`; `07` esce con una
riga vuota in testa; in coda `04`, `06` e `07` finiscono con due a capo e gli altri con nessuno,
dove l'originale ne ha uno. Il disco ne assorbe una parte
(`lib/appunti.parse` toglie le righe vuote in testa, `serialize` gli spazi in coda), il resto no:
**un appunto aperto e chiuso dopo una virgola cambierebbe dieci righe**, e il diff in Obsidian o
in `APPUNTI/_versioni/` non direbbe più che cosa ha scritto l'utente.

**R8 — Il frontmatter passato al parser diventa un titolo.** `---\ntitle: "…"` esce `---` +
`## title: "…"` con gli a capo forzati, e non è stabile. Conferma che il frontmatter deve restare
fuori dal corpo, come già fa `noteMeta`/`lib/appunti`.

**Che cosa si conserva, verificato:** tutti i 9 rimandi a fonte (`pdf:` con e senza pagina, con
snapshot `s`/`r`/`q`/`o`; `video:`; `cap:`; `fig:`; `zaino-pdf:` intero e con selezione), le 5
evidenze `ev:` (la resa a highlight dentro un link si serializza indietro identica), l'immagine
`album:` con `|93%`, la figura `fig:` come immagine, le immagini `_disegni/` (senza il commento),
la `zaino-tabella`, la formula in linea e in blocco, il codice in linea e il recinto con
linguaggio, i titoli, gli elenchi annidati (anche misti numeri/punti), gli escape `\*` e `\[` del
blocco di citazione, gli spazi multipli, il `---` come linea nel corpo.

### 3.1 Rischi che non sono di serializzazione, trovati nell'audit

**R9 — `setContent` non azzera la cronologia.** Confermato oggi sulla stessa installazione
(`can().undo()` vero dopo un caricamento con `emitUpdate:false`). `noteCaricaCorpo` oggi chiama
`clearHistory()` subito dopo `value()`: è la difesa nata dall'appunto trovato vuoto il 26 agosto
(⌘Z su una cronologia azzerata, guida dell'architetto §8). Con Tiptap il caricamento deve creare
uno **stato nuovo** dell'editor, non riempire quello vecchio. Il laboratorio del 16 novembre
(`docs/esperimenti/tiptap-appunti/LEGGIMI.md`) ha trovato una seconda porta: l'estensione
TrailingNode aggiunge un paragrafo in coda dopo un atomo alla prima transazione, e anche quello
finisce nella cronologia.

**R10 — La cronologia viaggia fra banchi come oggetto CodeMirror.** `noteTrasferisci`
(`App/StudIA.html:12954`) copia `getHistory()`/`setHistory()` e `listSelections()` da un editor
all'altro; `prova-spostamento-split.js` lo verifica. ProseMirror non ha una cronologia
serializzabile a parte: si trasferisce lo **stato intero** (documento + plugin di storia +
selezione) da una vista all'altra. **Deciso dall'utente il 15 novembre: lo spostamento fra
banchi conserva SEMPRE l'annulla**; azzerarlo non è un'opzione.

**R11 — Numeri di riga Markdown persistiti.** Il segno di lettura `APPUNTI/_riga.json` (nel
vault) e la memoria `studia.banco.c.<zaino>.<banco>` (cursore `{line,ch}` e scroll) salvano
**coordinate di CodeMirror**. Lo stesso fanno, in memoria, le citazioni che aspettano la chiusura
del PDF (`b.punto` in `rimandi/citazioni-ui.js`), la ricerca (`posFromIndex`), il doppio clic A4
(`indexFromPos` + `mdbPuntoCliccato`). Il codec deve quindi mantenere una **mappa fra posizioni
del documento e righe del sorgente**, non solo tradurre: senza, il segno di lettura si rompe in
silenzio.

**R12 — I token di CodeMirror sono usati come grammatica.** `noteComandoRapido` (`/data`,
`/memo`, arrivato con `b69c5e1`) e il correttore ortografico (`strumenti-ui.js`: `paragrafo`,
`controlla`) chiedono `getTokenTypeAt` per sapere se il cursore è dentro codice, link o commento.
Nel nuovo motore la risposta la dà il tipo del nodo/mark: va riscritta, non tradotta.

**R13 — Gli inserimenti «da fuori» scrivono in coda, o dove il motore lascia cadere.**
`noteInserisci` scrive sempre **in fondo** (keyword, citazioni, «Appunta», ALBUM via
`noteAppend`); il trascinamento di una keyword in un altro appunto è il `drop` nativo di
CodeMirror, che inserisce il testo `[==…==](ev:id)` così com'è; il ritaglio dell'album intercetta
il `drop` in cattura e usa `coordsChar`. Con Tiptap un `drop` di testo semplice resterebbe
**testo letterale** (il Markdown non si interpreta): serve `MaterialDropAdapter` dal primo giorno,
e il piano chiede anche di cambiare il contratto (inserire nel punto, non in coda).

**R14 — Già oggi il frontmatter perde le chiavi sconosciute.** Non è una perdita del nuovo
motore ma della baseline, e il codec la erediterebbe: `lib/appunti.serialize` scrive solo le
`CHIAVI` (`node -e "const a=require('./lib/appunti');const p=a.parse('---\nfoo: \"x\"\n---\n\nC\n');console.log(a.serialize(p.meta,p.body))"`
non contiene più `foo`). Va saputo prima di promettere la «byte-identità del file».

**R15 — Sostituzioni del documento intero.** `fotoSostituisciInserimento`
(`App/StudIA.html:7555`) scrive con `setValue` l'intero testo per sostituire un'immagine col suo
ritaglio. In Tiptap un `setContent` del genere azzera selezione, mappa dei segmenti e, per R9, non
la cronologia: deve diventare una transazione sul solo nodo.

## 4. Matrice dei contratti di APPUNTI

Righe e conteggi alla baseline `b69c5e1`, ricavati dall'inventario; i dettagli per funzione
(tutte le 116) stanno in [`appunti-visuale/inventario-editor.md`](appunti-visuale/inventario-editor.md).
Qui i contratti sono **raggruppati per ciò che promettono**, perché è a quel livello che si sceglie
l'interfaccia di destinazione. «Prova esistente» = prove che oggi lo tengono fermo (`u` = Node in
`npm test`; `Z` = UI nel registro sintetico `bin/prova-zaino.sh`; `V` = UI su copia del vault,
`test/cdp/con-vault-di-prova.sh`). Destinazioni dal §4.1 del piano.

### 4.1 Ciclo di vita e salvataggio

| # | contratto | dove (riga) | primitive e dipendenze | destinazione | prova esistente | prova nuova necessaria |
| --- | --- | --- | --- | --- | --- | --- |
| C1 | Creazione pigra dell'editor per banco, fino a nove | `ensureMde` 12410; `banco/materiali.js` (chiamante) | `new EasyMDE`, toolbar EasyMDE + `noteCtlTpl`, `UiToolbar.appunti`, `cm.on('change'/'changes'/'cursorActivity'/'keydown')`, `extraKeys` ⌘S ⌘⇧C, installa A4 e Strumenti | `EditorAdapter.crea` + `NoteSession` | u `split-materiali.js`; Z `prova-appunti-multipli.js`, `prova-editor-pari.js` | u: la fabbrica non crea istanze in anticipo e consegna un adattatore con l'interfaccia completa (contratto, senza DOM) |
| C2 | Caricamento silenzioso: non sporca, non autosalva, azzera la cronologia | `noteCaricaCorpo` 12937 (3 chiamanti), sentinella `s.caricando` | `mde.value(testo)`, `clearHistory()` | `NoteSession.apri` + `EditorAdapter.carica` | V `prova-callout-bolla.js`; Z `prova-spostamento-split.js` | u: dopo `carica` niente `dirty`, niente annulla, nessun salvataggio (R9) |
| C3 | Sporco → autosalvataggio a 1,8 s, ⌘S, flush prima di uscire | `ensureMde` (`on('change')`), `noteSave` 13614 (9 chiamanti), `noteFlushStato` 12325 (9) | `mde.value()`, `AppuntiSalvataggio.inizia/attuale/completa`, `api.saveAsync/flush`, `opt.svuota` | `NoteSession.salva/flush` sopra `AppuntiSalvataggio` (invariato) | u `appunti-autosalvataggio.js`; Z `prova-appunti-asincroni.js`, `prova-appunti-reattivi.js`; V `prova-appunti-barra.js` | u: `getMarkdown` del codec è quello che arriva a `inizia`; un documento con token non serializzabili **rifiuta** il salvataggio (§8.6 del piano) |
| C4 | Bozza in caso di errore disco, recupero alla riapertura | `noteRicorda` 12313 (5), `noteOpen` 12977 | `getCursor`, `getScrollInfo`, `localStorage studia.banco.c.*` | `NoteSession.bozza` | u `appunti-autosalvataggio.js` | u: la bozza è Markdown del codec, non JSON del motore |
| C5 | Risposte tardive di un'altra revisione rifiutate | `AppuntiSalvataggio.attuale`, `s.versione` | — | invariato | u `appunti-asincroni.js` | nessuna: il modulo non cambia |
| C6 | Cambio file, svuotamento, eliminazione, rinomina | `noteOpen` 12977 (11), `noteSvuota` 12347, `noteDelete` 13650, `noteRename` 13724 | `value()`, `setOption('readOnly')`, `inert` | `NoteSession.apri/chiudi/elimina`; `EditorAdapter.setReadOnly` | u `appunti-rinomina.js`; Z `prova-appunti-multipli.js` | u: cambio file con annulla vuoto; sola lettura durante l'eliminazione |
| C7 | Testo senza nome → invito al battesimo dopo 5 parole | `noteInvito` 12920 | `value()` | `NoteSession` | V `prova-callout-bolla.js` | nessuna nuova di logica |
| C8 | Una sola sessione modificabile per file: spostamento fra banchi | `noteTrasferisci` 12954, `noteOccupato` | `getHistory/setHistory`, `listSelections/setSelections`, `getScrollInfo/scrollTo` | `NoteSession.trasferisci` (stato intero) | Z `prova-spostamento-split.js` | u + Z: trasferimento con annulla e selezione conservati, sempre (R10, deciso) |

### 4.2 Inserimenti, comandi e provenienza

| # | contratto | dove (riga) | primitive e dipendenze | destinazione | prova esistente | prova nuova necessaria |
| --- | --- | --- | --- | --- | --- | --- |
| C9 | Inserire al cursore (Cita, emoji, data, link, callout) | `noteScriviAlCursore` 7509 (2), `insertEmoji` 9441, `inserisciLink` 10341, `insertCallout` 9159, `calloutInserisci` 9271, toolbar `data` | `replaceSelection`, `getSelection`, `getCursor/setCursor`, `focus` | `EditorAdapter.replaceSelection(md)` via codec | u `appunti-destinazione.js`; V `prova-callout-bolla.js` | u: il Markdown inserito passa dal codec (un `[x](pdf:…)` diventa nodo, non testo) |
| C10 | Inserire in coda con salvataggio immediato (keyword, «Appunta», citazioni della chat) | `noteInserisci` 13579 (2), `noteAppend` 13424, `kwNegliAppunti` 15379 | `lastLine`, `getLine`, `replaceRange`, `scrollIntoView`, `noteSave(true)` | `NoteSession.inserisci` → **al punto** con `MaterialDropAdapter` (piano §3.1) | u `split-materiali.js`; Z `prova-chat-zaino.js`, `prova-appunti-annotazioni.js` | u: un inserimento = una transazione annullabile; destinazione catturata all'avvio del gesto |
| C11 | Destinazione catturata all'apertura di un menu/dialogo | `noteBersaglio`/`noteBersaglioValido` 7501–7508; `citazioni-ui.js` `b.punto` | `getCursor('to')`, `setCursor(b.punto)` | `NoteSession.ancora()` (posizione logica, non `{line,ch}`) | Z/V `prova-citazioni-zaini.js` | u: un'ancora sopravvive a modifiche fatte altrove nel documento |
| C12 | Risposta AI accodata con controllo del disco | `noteSalvaRispostaAI` 13555 (chiamato da `chat/ui.js`) | `replaceRange` in coda, `getCursor/setCursor`, `getScrollInfo/scrollTo` | `NoteSession.accoda` | Z `prova-chat-zaino.js` (indiretta) | u: accodare non sposta il cursore né la vista |
| C13 | Trascinamenti: ritaglio ALBUM nel punto di rilascio, keyword verso un altro appunto | `albumTrascinato` 7997 (drop in cattura), drop nativo di CodeMirror | `coordsChar`, `setCursor`; drop nativo | `MaterialDropAdapter` | Z `prova-appunti-keyword.js`; V `prova-album-trascina.js` | u: payload → transazione unica; Z: un drop = un passo di annulla (R13) |
| C14 | Sostituzione dell'immagine col ritaglio | `fotoSostituisciInserimento` 7555 | `getValue`, `setValue` del documento intero | transazione sul nodo `zainoAlbumImage` | u `appunti-destinazione.js` | u: la sostituzione non tocca il resto del documento (R15) |
| C15 | Comandi rapidi `/data` e `/memo` (da `b69c5e1`) | `noteComandoRapido` 12391, `noteDataOdierna` 12385 | `getTokenTypeAt`, `getLine`, `replaceRange(…, 'comando-appunti')`, `somethingSelected`, `listSelections` | input rule / comando dell'editor | **nessuna Node**; Z `prova-promemoria.js` | u: `/data` dentro codice o link non scatta (R12) |
| C16 | Undo/Redo con stato dei bottoni | `noteCronologia` 12511, `noteCronologiaComandi` 12501 | `historySize`, `cm[az]()`, `changeGeneration` (figure, A4) | `EditorAdapter.undo/redo/puoi` | V `prova-citazioni-zaini.js`; Z `prova-appunti-a4.js` | u: un gesto composto (disegno, tabella) = un passo |
| C17 | Stile del paragrafo ¶, sommario, incolla HTML→Markdown | `strumenti-ui.js` `paragrafo` 43, `applica` 69, `apriStili` 76, incolla 156 | `getLine`, `getTokenTypeAt`, `replaceRange`, `setSelections`, `on('paste')`; `turndown` | comandi Tiptap + codec per l'incolla | Z `prova-appunti-strumenti.js`, `prova-appunti-stili-callout.js` | u: l'incolla produce nodi del codec, non Markdown da riparsare |
| C18 | Ortografia locale con bolla dei suggerimenti | `strumenti-ui.js` `controlla` 112, `programma` 124, `invalidato` 141 | `on('viewportChange'/'contextmenu')`, `coordsChar`, `getRange`, `getTokenTypeAt` | decorazioni ProseMirror | u `appunti-ortografia.js`; Z `prova-appunti-ortografia-ui.js` | Z: sottolineature e correzione annullabile sul nuovo motore |
| C19 | Menu della selezione (Appunta, Keyword, Postilla, colori) e ritorno alla parola | `evidenze/appunti-ui.js` `menu` 10, `disegnaStato` 34, `vai` 60 | `listSelections`, `indexFromPos`, `posFromIndex`, `setSelection`, `EvidenzeAncoraggio.risolvi(getValue())` | `SourceReferenceBridge` + offset nel Markdown dal codec | u `evidenze-origine-appunti.js`; Z `prova-appunti-keyword.js`, `prova-appunti-revisione.js` | u: offset Markdown ↔ posizione del documento in tutti e due i versi |
| C20 | Tabelle `zaino-tabella` | `tabelle-ui.js` `apri` 6, `mostra` 33, `incolla` 47 | `getCursor`, `getValue`, `replaceRange`, `replaceSelection` | nodo `zainoTable` atomico + dialogo esistente | Z `prova-appunti-tabelle.js` | u: JSON della tabella identico dopo apri/chiudi senza modifiche |

### 4.3 Viste, anteprima e A4

| # | contratto | dove (riga) | primitive e dipendenze | destinazione | prova esistente | prova nuova necessaria |
| --- | --- | --- | --- | --- | --- | --- |
| C21 | Mappa dei blocchi `.mdb[data-da][data-a]` = righe del sorgente | `renderNoteMd` 9306 (9 chiamanti), `AppuntiScrivibile.marcaVoci` | `RimandiSintassi.normalizzaCitazioni`, `AppuntiFigure/Tabelle.leggi`, `mdToHtml` | **segmentazione del codec** (`ZainoMarkdownCodec`) condivisa col renderer | u `scrivibile.js`, `appunti-md.js`; V `prova-appunti-md.js` | u: i segmenti del codec coincidono con i `data-da/data-a` del renderer sul corpus |
| C22 | Scrivere un blocco dell'anteprima in un campo Markdown | `mdbApri` 12611, `mdbChiudi` 12540 (**30 chiamanti**), `mdbVicino` 12655, `mdbPuntoCliccato` 12584 | `getRange`, `replaceRange` sulle righe del blocco, `caretRangeFromPoint`, `AppuntiScrivibile.posSorgente` | sparisce in Scrittura visuale; resta come «editing sorgente mirato» dei segmenti opachi | u `scrivibile.js`; V `prova-appunti-cursore.js` | u: `mdbChiudi` diventa no-op sicuro quando non c'è un campo aperto (30 chiamanti lo invocano «per sicurezza») |
| C23 | Ridisegno dell'anteprima e A4 a ogni modifica | `noteAnteprimaRidisegna` 12563 (17 chiamanti), `a4.js installa` (`on('changes')`) | `value()`, `.editor-preview-active(-side)` | `LegacyRendererAdapter.aggiorna(markdown)` | Z `prova-appunti-a4.js`; V `prova-evidenza-appunto.js` | u: un evento di modifica del motore produce un solo ridisegno |
| C24 | Scrittura ⇄ A4 (⌘J, toolbar), anteprima EasyMDE e F9 affiancata | `noteAlternaAnteprima` 12869, `noteAlternaVista` 12877, `AppuntiA4.scegli` | `isPreviewActive`, `togglePreview`, `toggleSideBySide`, `refresh`, `focus` | `EditorAdapter.vista()`; la preview EasyMDE scompare | Z `prova-appunti-a4.js`, `prova-appunti-cursore.js` | Z: ⌘J dopo il cambio di motore, focus nel testo al rientro |
| C25 | Dal foglio A4 alla Scrittura nel punto cliccato | `a4.js` `installa` 14 (clic e doppio clic) | `setCursor(data-da)`, `posFromIndex(indexFromPos)`, `mdbPuntoCliccato` | `A4EditingBridge.vaiA(segmento, offset)` | Z `prova-appunti-a4.js`, `prova-appunti-a4-gesti.js` | u: segmento + offset → posizione del documento |
| C26 | Figure: misura, sposta, livello, A4, Annota | `figure-ui.js` (9 funzioni), `a4.js annota` 149, `annotazioni-ui.js apri` 22, `figRidimensiona` 12804 | `getValue`, `replaceRange` sul blocco figura, `changeGeneration`, `setOption('readOnly')` | `ZainoNodeViews.zainoFigure` + `A4EditingBridge` | u `appunti-figure.js`, `figure.js`, `appunti-annotazioni.js`; Z `prova-figure-movimento.js`, `prova-appunti-disegni.js`, `prova-appunti-figure-dimensioni.js` | u: il commento `zaino-figura` sopravvive al giro del codec (oggi R2) |
| C27 | Stampa, PDF e DOCX dal Markdown corrente | `foglioAppunto` 9787, `a4.js documento/stampa`, `AppuntiExportDOM.leggi` | `value()`, `renderNoteMd` | `LegacyRendererAdapter` (invariato) | u `appunti-docx.js`, `stampa-foglio.js`; Z `prova-appunti-docx.js`, `prova-appunti-a4.js` | nessuna nuova finché legge Markdown |
| C28 | Proiezione, tutto banco, zoom 75 %, presentazione | `banco/presentazione.js` (10 funzioni), `proiezione-contenuti.js` | `isPreviewActive`, `togglePreview`, `toggleSideBySide`, `lineAtHeight`, `getScrollInfo`, `.CodeMirror-scroll`, `.mdb` | `EditorAdapter.vista()/scroll()`; ancore `.mdb` dal renderer | Z `prova-presentazione.js`, `prova-proiezione-laser.js` | Z: ritorno dal tutto banco con la stessa riga in vista |
| C29 | Segno di lettura e ricerca nel testo | `rigaSegna` 13073, `rigaVaiAlSegno` 13057, `noteVaiAlPunto` 13119, `AppuntiSegno.dove` | `getCursor().line`, `setCursor`, `posFromIndex`, `setSelection`, `scrollIntoView`; `_riga.json` | mappa posizione ↔ riga del codec (R11) | u `riga.js`; V `prova-appunto-riga.js`, `prova-lente-punto.js` | u: riga Markdown ↔ posizione, anche dopo modifiche sopra |
| C30 | Ridisegni di layout del banco | `bancoDopoLayout` 18639, `applyH` 8831, `banco/materiali.js layout` | `codemirror.refresh()` | `EditorAdapter.adatta()` (probabilmente vuoto) | Z `prova-banco-riduzione.js` (indiretta) | nessuna |
| C31 | Superfici di lettura per evidenze e menu | `selMenuApri` 14268, `evidenzeStile` 14862, `evidenze/appunti-ui.js superficie(i)` | `.editor-preview`, `.editor-preview-side`, `.note-a4` | `LegacyRendererAdapter.superfici()` | Z `prova-appunti-keyword.js`; V `prova-evidenza-appunto.js` | Z: le evidenze si colorano nella superficie editabile (Custom Highlight o decorazioni) |
| C32 | Esclusione dei campi dalle scorciatoie globali | `scriveraDaTastiera` 8585, `fonti/annotazioni-ui.js` 228, `mappaPuntoGrafo` 21714 | `closest('.CodeMirror')` | selettore della superficie Tiptap (`.ProseMirror`) | nessuna che la nomini | u: la lista dei selettori «è un campo di testo» include il nuovo editor |
| C33 | Vestito: 89 regole CSS del monolite | `<style>` di `App/StudIA.html` (EasyMDE, `.CodeMirror`, `.mdb`), `easymde.min.css` | — | CSS della superficie nuova coi token `.tbar`/`.tbtn` (invariante 8) | V `prova-tbar.js`; Z `prova-toolbar-essenziali.js` | Z: stessa altezza di barra e corpo tipografico |

**Il conto della matrice:** 33 contratti; 30 funzioni-ponte del monolite contate nell'inventario,
di cui **12 senza nessuna prova che le nomini**: `noteScriviAlCursore`, `noteTrasferisci`,
`noteCronologiaComandi`, `noteAlternaVista`, `mdbApri`, `mdbVicino`, `mdbPuntoCliccato`,
`noteComandoRapido`, `noteDataOdierna`, `rigaVaiAlSegno`, `rigaSegna`, `noteSalvaRispostaAI`.
«Nessuna prova che la nomini» non vuol dire scoperta — `noteTrasferisci`, per esempio, la esercita
`prova-spostamento-split.js` passando dal menu, e la verifica leggendo `getHistory()` — ma vuol
dire che nessuna prova si accorgerebbe se cambiasse firma.

### 4.4 Prova UI già rossa sulla baseline

`test/cdp/prova-toolbar-essenziali.js:35` (registro `bin/prova-zaino.sh`) chiede
`document.querySelector('#noteHost .note-stile-testo').options.length===8`: è la vecchia
**tendina** degli stili. Dal 12 novembre (`c55ff33`, menu ¶) `.note-stile-testo` è un
`<button>` che apre un popover (`strumenti-ui.js:63`), quindi `.options` non esiste e il
controllo fallisce. **Dedotto dal codice, non eseguito** (questo incarico non lancia le suite UI).
Non toccata: non è un regresso di questo ramo.

## 5. Tiptap o Milkdown

### 5.1 Che cosa dice la misura

Le perdite di §3 hanno due origini diverse, e conviene separarle:

1. **Sintassi ZAINO non conosciuta** (callout, wikilink, `zaino-figura`, compiti, note): si
   risolve con estensioni (tokenizer + nodo + serializer). Tiptap lo permette; anche Milkdown
   (plugin remark/micromark). Nessuno dei due la conosce già.
2. **Normalizzazione del serializer** (tabelle reimpaginate, recinti, a capo, autolink, bianco,
   righe in testa e in coda): è il comportamento di un serializer che ricostruisce il Markdown
   dall'albero. `remark-stringify`, che Milkdown usa, fa la stessa cosa con regole sue (stile
   delle liste, recinti, escape). **La byte-identità a zero modifiche non la dà nessun motore**:
   la dà solo un codec che conserva il sorgente dei blocchi non toccati (§4.3 del piano).

Il secondo punto decide la questione più del primo: il lavoro difficile è il codec a segmenti, e
quello sta fuori dal motore in tutti e due i casi.

### 5.2 Raccomandazione

**Tiptap core** (3.32.2, versioni bloccate) come motore della Scrittura visuale, con un **codec
ZAINO a segmenti** come unico ponte col vault:

- il codec divide il corpo in segmenti con le **stesse regole di `renderNoteMd`** (callout che
  finisce dove ne comincia un altro, figura + commento, `zaino-tabella`, corse di righe vuote
  contate, voci d'elenco di `AppuntiScrivibile`), e per ogni segmento tiene il **sorgente
  originale**;
- un segmento non modificato si riscrive **identico**; un segmento modificato si riserializza
  con le regole ZAINO; un segmento non capito (`%%…%%`, `:::`, compiti, note se non le si
  implementa) diventa un nodo **opaco** che si modifica solo in sorgente;
- l'oracolo di questo ticket (`test/parita/token.js`) diventa il controllo che **blocca il
  salvataggio** di un documento che perderebbe un token (§8.6 del piano);
- `@tiptap/markdown` resta, al più, un aiuto per il contenuto **in linea** dentro un segmento
  (enfasi, link) — mai il percorso che scrive il file.

Perché Tiptap e non Milkdown, a parità di codec: (a) esiste già un esperimento con lock,
prototipo Electron (`demo-prova.cjs`, 11 novembre) e questa sonda; (b) il nodo atomico che
conserva il sorgente (`zainoConservato` del prototipo) è già la forma del segmento opaco; (c)
API JavaScript senza framework, headless, MIT; (d) il ponte Markdown è sostituibile per intero
(si costruisce il JSON del documento dal codec), quindi la Beta di `@tiptap/markdown` non entra
nel percorso critico. Il vantaggio vero di Milkdown — l'AST remark porta le **posizioni** di
ogni nodo nel sorgente — qui conta meno, perché la segmentazione per righe ZAINO esiste già nel
renderer e va comunque condivisa con lui (invariante 5).

### 5.3 Limite dichiarato

**Milkdown non è stato misurato.** Non c'è una copia installata sulla macchina (né in
`node_modules`, né nella cache di npm) e scaricarla era fuori dal perimetro di questo incarico. Il
confronto sullo stesso corpus costa poco quando lo si autorizza: la sonda accetta un secondo
motore con la stessa forma (`giro(md) → md`) e un suo file di attese. Se l'utente vuole il
confronto prima di scegliere, è il primo passo da autorizzare (§6, punto 3).

## 6. Che cosa deve decidere l'utente prima del codec

1. **Il motore:** Tiptap core (raccomandato) o attendere il confronto con Milkdown.
2. **La forma del codec:** codec ZAINO a segmenti col sorgente conservato (raccomandato), oppure
   estensioni dentro `@tiptap/markdown`. La seconda strada costa meno all'inizio e non dà la
   byte-identità (R7).
3. **Il confronto con Milkdown:** autorizzare o no lo scarico di `@milkdown/core` e
   `@milkdown/transformer` in una cartella d'esperimento separata (mai in `node_modules`
   dell'app), per misurarlo sullo stesso corpus.
4. **La sintassi che ZAINO non disegna:** righe-compito `- [ ]`, `%%…%%`, `:::`, ancore `^id`.
   Raccomandato: **segmenti opachi conservati**, modificabili solo in sorgente, finché non c'è
   una ragione per disegnarli.
5. ~~Il trasferimento fra banchi~~ — **deciso il 15 novembre: conserva sempre l'annulla** (stato
   intero dell'editor che passa da una vista all'altra, R10).
6. **Una modifica minima al monolite nel Ticket 1:** `renderNoteMd` deve leggere i segmenti dal
   modulo del codec invece di calcolarli da sé, o le due segmentazioni divergeranno. È una
   funzione sola, ma il §8.1 del piano dice «niente refactoring di `App/StudIA.html`» per la
   prima iterazione: serve un sì esplicito.

## 7. Ordine dei primi file per il Ticket 1

1. `App/assets/appunti/parita.js` (nuovo, UMD) — l'oracolo di `test/parita/token.js` promosso a
   modulo dell'app, perché il codec lo userà per rifiutare un salvataggio con perdite.
   `test/appunti-parita.js` passa a richiamarlo da lì; il file in `test/parita/` sparisce.
2. `App/assets/appunti/segmenti.js` (nuovo, UMD) + `test/appunti-segmenti.js` — la segmentazione
   oggi dentro `renderNoteMd` (callout, figure, tabelle, corse di righe vuote, voci d'elenco
   via `AppuntiScrivibile.marcaVoci`), con le righe `da`/`a` e il sorgente di ogni segmento.
   Prova: sul corpus, i segmenti coincidono coi `data-da`/`data-a` che il renderer emette.
3. `App/StudIA.html`, **solo** `renderNoteMd` (9306): legge i segmenti dal modulo (se il punto 6
   del §6 è approvato). Regressione: `prova-appunti-md.js`, `scrivibile.js`, `appunti-md.js`.
4. `App/assets/appunti/codec.js` (nuovo, UMD, `ZainoMarkdownCodec`) + `test/appunti-codec.js` —
   `leggi(corpo) → { documento, segmenti }` nello schema dei nodi del §4.2 del piano (JSON
   compatibile con Tiptap, senza dipendere da Tiptap), `scrivi(documento, segmenti) → corpo`,
   mappa posizione ↔ riga (R11). Criteri: sul corpus byte-identità a zero modifiche e **nessuna
   attesa dichiarata**; dopo una modifica mirata, i segmenti non toccati identici.
5. `test/appunti-parita.js` — un secondo «motore», il codec, con attese vuote; e, se Tiptap c'è,
   un terzo giro codec → Tiptap → codec che verifica che lo schema prodotto il motore lo accetti
   senza perdere attributi.

Fuori dal Ticket 1: `ensureMde`, la toolbar, il bundle del motore (esiste già la catena esbuild di
`npm run appunti:build` per `strumenti-entry.js`, che servirà al Ticket 2), ogni modifica alle
viste.

## 8. Verifiche eseguite

- `npm test`: **113 programmi, exit 0** (112 alla partenza, verdi; +1 `test/appunti-parita.js`).
- `node test/appunti-parita.js`: 63 controlli verdi senza motore; con Tiptap 3.32.2 79 verdi.
- Rossi visti: §1.1.
- Suite UI: non lanciate (non richieste per questo incarico, nessun codice dell'app cambiato).
  Nessuna istanza di Electron aperta, nessuna porta di debug usata.
- Inventario rigenerato su `b69c5e1`: 548 occorrenze JS + 89 CSS, 116 funzioni, 15 file; 6 righe
  di commento e 8 occorrenze omonime (mappa, gesti PDF) escluse e dichiarate.

## 9. Ticket 1 — stato al gate (16 novembre 2026)

Il Ticket 1 è fatto nell'ordine del §7. Il punto 6 del §6, la modifica a `renderNoteMd`, l'ha
approvato l'utente il 16 novembre, insieme al piano «oracolo, segmenti, codec, gate». **Il
Ticket 2 (l'editor nell'app) non è cominciato.**

| passo del §7 | file | stato |
| --- | --- | --- |
| 1. oracolo come modulo | `App/assets/appunti/parita.js` (`AppuntiParita`) | fatto; `test/parita/token.js` tolto |
| 2. segmentazione estratta | `App/assets/appunti/segmenti.js` (`AppuntiSegmenti`) + `test/appunti-segmenti.js` | fatto |
| 3. `renderNoteMd` legge i segmenti | `App/StudIA.html`, solo `renderNoteMd` e uno `<script>` | fatto; HTML identico a prima su 12 casi (`test/cdp/prova-appunti-resa.js`) |
| 4. il codec | `App/assets/appunti/codec.js` (`ZainoMarkdownCodec`) + `test/appunti-codec.js` | fatto |
| 5. il codec nella sonda | `test/appunti-parita.js`, attese vuote | fatto; il giro codec → Tiptap → codec si verifica nel laboratorio (sotto) |

**Che cosa sa fare il codec** (`leggi`, `scrivi`, `verifica`, `scriviVerificato`,
`bloccoDiRiga`, `bloccoDiPosizione`):

- **A zero modifiche il corpo esce identico byte per byte** su tutto il corpus, senza blocchi
  riscritti e **senza perdite dichiarate**. Riscritto tutto dal serializer, non perde nessun
  token ZAINO e si rilegge nello stesso documento. Le forme scritte a mano (`_corsivo_`, `* voce`,
  `snake_case`) le salva il sorgente conservato: senza quello cambiano (il rosso, tenuto nella
  prova).
- **I confini sono quelli della resa** (invariante 5): i blocchi del codec stanno dentro i
  segmenti di `AppuntiSegmenti`. Sull'app viva, i 78 blocchi `.mdb` del corpus e dei casi limite
  non si accavallano mai a metà con quelli del codec. Il codec è più fine dentro un «blocco» della
  resa (un titolo e il paragrafo sotto sono due blocchi). È più grosso in due casi dichiarati:
  - un elenco (la resa fa un blocco per voce);
  - un recinto di codice che passa una riga vuota (la resa lo divide; il codec no, o lo
    romperebbe nel file).
- **La mappa riga ↔ posizione (R11)** dà, per ogni blocco e per i blocchi dentro riquadri e
  citazioni, le righe del corpo e le posizioni di ProseMirror. Le dà in lettura, e anche nel
  testo scritto dopo una modifica. Le posizioni le conta sul JSON con le regole di ProseMirror; nel
  laboratorio coincidono con quelle dell'editor vero su tutti i 9 appunti (88 blocchi, 0 errori).
  Limite: un elenco è una voce sola della mappa.
- **Il salvataggio si rifiuta** (§8.6) quando:
  - il testo scritto, riletto, non dà gli stessi blocchi del documento;
  - oppure manca un token ZAINO che nessun blocco riscritto, tolto o spostato spiega.

  Si salvano invece un rimando tolto apposta, i paragrafi vuoti e un riquadro spostato che smette
  di essere attaccato all'altro. I due rifiuti sono provati rossi.
- **Un blocco che il serializer impoverirebbe diventa opaco già in lettura** (`fragili`), così chi
  lo modifica non perde niente senza saperlo. Sul corpus non succede mai; una `scriviTabella`
  guasta lo fa succedere, ed è il rosso della prova.

**Difetti trovati e riparati strada facendo:**

- `renderNoteMd` restava in un **ciclo senza fine** su una riga «> [!…» che non è un riquadro
  valido (`> [!nota2]`, `> [!]`). L'anteprima si bloccava, e bastava scrivere `> [!` lettera per
  lettera con l'anteprima affiancata. Ora quella riga apre un blocco come le altre.
- **Il perimetro del `try` di figure e tabelle** (segnalato da ADMIN in revisione).
  - Prima dell'estrazione un errore nella **resa** (`AppuntiFigure.html`, `AppuntiTabelle.html`,
    `_mdInline`) diventava il riquadro «non leggibile».
  - Con l'estrazione il `try` era rimasto solo attorno alla lettura, e quell'errore avrebbe fatto
    saltare la resa dell'intero appunto.
  - Ora il `try` è di nuovo attorno alla resa, con lo stesso messaggio. Unica differenza: il
    riquadro copre tutto il segmento.
  - `prova-appunti-resa.js` fa fallire apposta le due rese; senza il `try` la prova è rossa.
- Del prototipo del laboratorio:
  - un blocco nuovo davanti al primo del file **gli si incollava sulla stessa riga**;
  - il codice in linea con un apice dentro si rompeva riscritto;
  - un link con titolo (`[x](pdf:03 "t")`) diventava testo.

**Verifiche al gate:** vedi il rapporto finale della sessione. In breve:
- `npm test` verde;
- verdi anche `prova-appunti-resa`, `-tabelle`, `-a4`, `-cursore` e `-docx` sullo zaino sintetico
  (porta 9365).

Le suite UI intere non sono state lanciate; resta rossa, già sulla baseline,
`prova-toolbar-essenziali.js:35` (§4.4).

**Fuori dal Ticket 1, per il Ticket 2:**
- il codec non è ancora caricato in `StudIA.html`: nessuno lo usa nell'app;
- le voci d'elenco nella mappa;
- che cosa mostrare all'utente quando un salvataggio è rifiutato o un blocco è opaco.

## 10. Ticket 2 — Scrittura visuale di base, stato al cancelletto (16 novembre 2026)

Fase 2 del piano («WYSIWYG di base»), sopra il cancelletto del Ticket 1 (`d19aeaa`, che resta
fondibile da solo). **Dietro una preferenza spenta di serie**, Impostazioni › Zaino › Appunti ›
«Scrittura visuale (in prova)»: spenta, l'app è quella di prima, EasyMDE compreso (piano §1.6).

**Come sta in piedi.** Tiptap è la superficie su cui si scrive; CodeMirror resta sotto, nascosto,
e tiene il testo dell'appunto. Così salvataggio, bozze, A4, anteprima, citazioni, chat, tabelle e
figure — i 548 contatti dell'inventario — continuano a parlare con CodeMirror come prima. I due
testi li tiene d'accordo `specchio.js`:
- **dalla superficie al testo** a ogni modifica: il codec riscrive il corpo (meno di 1 ms per un
  appunto di 16 000 caratteri) e in CodeMirror cambia solo il tratto toccato;
- **dal testo alla superficie** quando il testo cambia per un'altra strada (un inserimento della
  chat, il menu ¶, un disegno spostato sul foglio): il corpo si rilegge e la superficie lo riceve
  come una transazione sola, cioè un passo d'annulla.

L'annulla è uno solo, quello della superficie, anche nel foglio A4. Fa eccezione la vista
Markdown (il bottone `<>` nella barra delle viste), dove si scrive in CodeMirror; tornando in
Scrittura la superficie si rilegge in un passo.

| file | che cos'è |
| --- | --- |
| `App/assets/appunti/specchio.js` (`AppuntiSpecchio`) | puro: sessione del codec con i sorgenti di **tutte** le letture, differenza minima fra due testi, riga ↔ posizione per il cursore |
| `App/assets/appunti/visuale-entry.js` | sorgente del motore: schema ZAINO per Tiptap (stessi nomi e attributi del codec) e adattatore (`carica`, `sostituisci`, `stato`/`adotta`, `annulla`/`ripeti`, `comando`, `vaiA`, `solaLettura`) |
| `App/assets/appunti/vendor/visuale.js` + `visuale-PROVENIENZA.json` + `App/assets/licenze/appunti-visuale.txt` | il motore compilato (448 KB, 35 pacchetti, tutti MIT), le versioni con l'integrità del lock, i testi delle licenze. Generati da `bin/appunti-visuale.js` |
| `App/assets/appunti/visuale-ui.js` (`AppuntiVisuale`) | il cablaggio coi banchi |
| `App/assets/appunti/visuale.css` | solo l'area della superficie, i blocchi conservati e l'avviso; il resto lo veste il foglio dell'app |
| `App/assets/appunti/codec.js` | `leggi(…, {prefisso})`: le identità dei blocchi non si ripetono fra due letture |
| `test/appunti-specchio.js`, `test/appunti-visuale.js`, `test/cdp/prova-appunti-visuale.js` | le prove (sotto) |

**⚠️ Dipendenza nuova dichiarata.** Tiptap 3.32.2 entra nell'app come pacchetto **vendorizzato e
committato**, compilato dalla copia già installata in `docs/esperimenti/tiptap-appunti` (lock
versionato). Nessun pacchetto scaricato, `node_modules` dell'app non cambia. La voce sta nei
crediti (`crediti-extra.json` → `crediti.json`). `node bin/appunti-visuale.js --verifica`
ricompila e confronta; senza la cartella dell'esperimento lo dice ed esce con 2, e
`test/appunti-visuale.js` lo riporta nella sua riga invece di tacerlo.

**Punti di contatto nuovi in `App/StudIA.html`** (un aggancio ciascuno, tutti con
`typeof AppuntiVisuale!=='undefined'`):
- `ensureMde`, in fondo: `AppuntiVisuale.installa(s)`;
- `noteCronologiaComandi` e `noteCronologia`: con la superficie, lo stato dei bottoni ↶ ↷ e
  l'annulla sono i suoi;
- `noteSave`: `rifiutaSalvataggio(s)`. ⚠️ Un salvataggio che perderebbe qualcosa si rifiuta
  (§8.6): l'appunto resta «da salvare», quindi anche chiudere o cambiare appunto si ferma. La
  barra sopra la superficie dice perché; l'autosalvataggio non mostra avvisi a comparsa, ⌘S e le
  uscite sì;
- `noteTrasferisci`: `stato(da)` prima di svuotare l'origine, `adotta(a, …)` alla fine.
  Documento, selezione e annulla viaggiano interi (R10). Lo stato si riconfigura coi plugin
  dell'editor che lo riceve: la cronologia ha una chiave sola nel pacchetto e passa, gli altri
  plugin ripartono;
- `evidenzaAspetto(id)`: estratta dal fornitore di `LETTURA_CAP` perché la usino anche le
  evidenze della superficie (una funzione, due chiamanti: invariante 6);
- il foglio di stile: `.note-visuale .zv-doc` aggiunto alle regole condivise dell'anteprima
  (titoli, paragrafi, citazioni, elenchi), invece di ricopiarle;
- `<script>` di `parita.js`, `codec.js`, `specchio.js`, `vendor/visuale.js`, `visuale-ui.js` e
  il `<link>` di `visuale.css`, dopo `strumenti-ui.js`;
- la casella delle Impostazioni.

Dentro `visuale-ui.js` c'è un punto di contatto in più, ⚠️ da sapere. `cm.focus` di ogni banco
con la superficie è sostituito, e `disinstalla` lo rimette. I cento punti dell'app che dicono
«torna a scrivere» chiamano `cm.focus()`, ma un CodeMirror nascosto quel fuoco non lo riceve e
non lo dice: qui lo si gira alla superficie, portandoci il punto che il chiamante ha scelto (la
riapertura, il doppio clic sul foglio A4).

**Che cosa sa fare e che cosa no.**
- **Si scrive nella superficie:** testo su più paragrafi; Invio; grassetto, corsivo, codice,
  citazione ed elenchi dalla barra di APPUNTI; titoli dal menu ¶; IME e incolla di testo; ⌘S;
  ⌘⇧C; ⌘Z e ⌘⇧Z.
- **Passano da CodeMirror al cursore della superficie** (alla fine del suo blocco, non a metà
  parola): riquadri, emoji, data, Cita, materiali, link, tabelle e Annota. La superficie li
  riceve riletti.
- **Si vedono ma non si scrivono qui** (fasi 3–4): la testata dei riquadri (il corpo sì),
  figure, formule, sintassi conservata. Atomi resi con `renderNoteMd`, si modificano in
  Markdown.
- **Le tabelle** (corretto il 17 novembre: prima qui c'era scritto che non si scrivono, ed era
  sbagliato; verificato con gesti veri):
  - il testo delle celle si scrive direttamente nella superficie (il nodo è quello di Tiptap,
    non un atomo); la tabella si riscrive nel file, e resta versione 1 se lo era;
  - forma, colori, allineamenti e larghezze passano dallo stesso dialogo di prima. Lo apre il
    bottone **Modifica tabella**, che compare sull'angolo della tabella dove sta il cursore, o il
    bottone **Tabella** della barra. Un clic in una cella mette il cursore, non apre il dialogo:
    nelle celle si scrive. Applica torna nella superficie come un passo d'annulla;
  - **Invio in una cella** va a capo dentro la cella, come nel laboratorio; Tab sull'ultima cella
    aggiunge una riga, fino al limite di 50;
  - chiuso un dialogo aperto dalla barra (tabelle, link, riquadri…), il fuoco torna nel testo
    invece di restare sul bottone;
  - ⚠️ una modifica arrivata da fuori (una tabella applicata, una citazione) subito dopo una
    parola battuta finiva nello STESSO passo d'annulla: la cronologia di ProseMirror unisce le
    modifiche a meno di mezzo secondo. Ora la cronologia si chiude prima e dopo, e il passo è a sé.
    Trovato dalla prova CDP;
  - del laboratorio mancano: la barra della tabella sopra la cella, le maniglie per trascinare
    righe e colonne, il menu del tasto destro, «Trasforma in tabella», l'incolla che fa una
    tabella, la griglia per sceglierne la misura.
- **Non c'è ancora:**
  - i comandi rapidi `/data` `/memo`;
  - l'ortografia locale (la superficie ha `spellcheck=false`);
  - il menu della selezione (Appunta, Keyword);
  - ⌘+clic che apre la fonte;
  - l'incolla di HTML con i link (un `<a href>` incollato diventa testo);
  - F9 affiancata, che mostra il Markdown.
- **Un blocco toccato si riscrive dal serializer:** `_corsivo_` diventa `*corsivo*` nel
  paragrafo modificato, mai negli altri (il Ticket 1, invariato). Un ⌘Z che riporta il blocco
  com'era lo riporta byte per byte.

**Difetti visti dall'utente provando a mano (17 novembre), riparati:**
- ⚠️ **Un a capo in fondo a un riquadro rendeva l'appunto non salvabile.** Valeva in ogni
  contenitore, anche in un paragrafo normale: il Markdown non sa scrivere un a capo in testa o in
  fondo a un paragrafo (rileggendo sparisce), e un a capo doppio scritto lascia una riga vuota, che
  divide il paragrafo.
  - Ora il codec toglie scrivendo gli a capo ai bordi, che sono bianco e non contenuto, e la
    verifica li tratta come forma.
  - Un a capo doppio diventa due paragrafi: lo stesso stacco a schermo. In una voce d'elenco
    diventa un a capo solo, perché lì una riga vuota chiuderebbe l'elenco.
  - Le celle di tabella reggevano già tutto.
  - Matrice di 20 casi in `test/appunti-visuale.js`: 15 rossi col codec di prima.
- **Il rifiuto mostrava JSON.** Ora la barra dice in parole dove sta il problema («nel riquadro
  «Nota», che comincia con «ddfdf»: il file non saprebbe tenere tutto ciò che vedi», oppure «si
  perderebbe un rimando alla riga 3») e che cosa fare. Il dettaglio tecnico sta nel suggerimento
  della barra e nella console (`AppuntiSpecchio.inParole`).
- **Uscire da un riquadro.** Invio su una riga vuota in fondo esce già sotto (comando di base di
  ProseMirror, ora tenuto fermo dalla prova). Mancava la strada col riquadro come ULTIMO blocco:
  freccia giù dall'ultima riga crea il paragrafo sotto, e un clic nello spazio sotto l'ultimo
  blocco fa lo stesso.
- **Il menu ¶ dentro un elenco cambiava l'ultima voce**: lo faceva CodeMirror alla fine
  dell'elenco intero, perché la mappa ha un elenco come un blocco solo. Ora, con la superficie in
  vista, le voci del menu ¶ le fa il motore sulla selezione. Una voce che diventa titolo esce
  dall'elenco, che si divide in due (in Markdown la stessa riga diventa «## - testo»).
  - Il 26 novembre, Cita, Emoji e Data sono passati alla selezione visuale. Dentro un elenco,
    il comando agisce sulla voce scelta e conserva le altre voci.

**Difetti trovati e riparati strada facendo** (ognuno con la sua prova vista rossa):
- **L'annulla dopo una rilettura riscriveva i blocchi di prima dal serializer.**
  - Ogni lettura dà identità nuove, e l'annulla rimette quelle vecchie.
  - Ora lo specchio tiene i sorgenti di tutte le letture e il codec dà a ogni lettura il suo
    prefisso.
- **L'annulla di un inserimento accodato perdeva l'a capo finale del file.**
  - `noteInserisci` accoda senza a capo, e il bianco in coda era quello dell'ultima lettura.
  - Ora la coda viaggia con l'ultimo blocco della lettura da cui viene.
  - Trovato dalla prova CDP, poi riprodotto rosso in Node.

**Verifiche.**
- **`npm test`:** 117 programmi, exit 0. I nuovi:
  - `appunti-specchio.js`: 25 controlli;
  - `appunti-visuale.js`: 37 controlli. Il pacchetto corrisponde ai sorgenti. Tutto il corpus
    passa dallo schema del motore senza perdere un attributo e torna identico a zero modifiche.
    Il giro intero codec → motore → codec è confrontato in termini di codec: un confronto dopo
    lo schema non vedrebbe un attributo buttato.
- **Rossi visti:**
  - specchio senza i sorgenti di prima: 2 rossi;
  - coda non conservata: 1 rosso;
  - schema senza `recinto`: 2 rossi;
  - nella prova CDP, tolti uno per volta: il passaggio dello stato fra banchi («l'annulla
    viaggia col documento»), il rifiuto in `noteSave` («noteSave rifiuta»), la deviazione del
    fuoco («tornando in Scrittura si scrive nella superficie»).
- **`prova-appunti-visuale.js`** (registro sintetico, porta 9365), con gesti veri via CDP:
  - superficie a zero modifiche senza niente da annullare;
  - più paragrafi, con il solo blocco toccato che cambia, fino al disco;
  - grassetto dalla barra e titolo dal menu ¶;
  - bottoni e ⌘Z/⌘⇧Z;
  - un inserimento da fuori tolto da un ⌘Z con il testo identico;
  - annulla nel foglio A4 e fuoco al ritorno;
  - vista Markdown e rilettura;
  - IME e incolla;
  - due banchi indipendenti;
  - spostamento con l'annulla;
  - cambio d'appunto con l'annulla a zero;
  - salvataggio rifiutato (il disco non cambia, non si esce), poi accettato;
  - preferenza spenta.
- **Prove UI vicine** (registro sintetico, porta 9365, preferenza spenta come di serie): verdi
  `prova-appunti-resa`, `-tabelle`, `-a4`, `-cursore`, `-docx`, `-strumenti`, `-stili-callout`,
  `-reattivi`, `-asincroni`, `-a4-gesti`, `-disegni`, `prova-spostamento-split`,
  `prova-editor-pari`, `prova-appunti-multipli`. Rossa `prova-toolbar-essenziali.js`, debito di
  `main` già noto (§4.4), non di questo ramo. Le suite intere non le ho lanciate: al cancelletto
  le lancia ADMIN.

**Non verificato:**
- le nove superfici insieme con la preferenza accesa (provati due banchi);
- tastiere FR/DE e un IME vero (provata la composizione via CDP);
- lettori di schermo;
- appunti lunghi (misurato solo il codec in Node: 26 ms per la verifica su 66 000 caratteri, a
  riposo e prima di salvare, non a ogni tasto);
- il pacchetto `.dmg` (nessuna build);
- la proiezione e il tutto banco con la superficie accesa.

**Debito dichiarato:** lo schema del motore (`visuale-entry.js`) e quello del laboratorio
(`docs/esperimenti/tiptap-appunti/editor-zaino-entry.js`) sono due copie. Nell'app è la versione
asciutta, senza i dialoghi; a tenerle d'accordo col codec c'è `test/appunti-visuale.js`, ma
solo per l'app. Il laboratorio dovrebbe importare lo schema dell'app.

**Gesti da provare a mano** (`git checkout claude/appunti-visuale-a4-194673 && npm start`,
poi Impostazioni › Zaino › «Scrittura visuale (in prova)»):
1. Apri un appunto con riquadri ed elenchi, scrivi su più paragrafi, vai a capo, usa B, I e gli
   elenchi della barra, poi il menu ¶ per un titolo. Chiudi e riapri: il file è quello che vedi?
2. ⌘Z e ⌘⇧Z più volte. Poi Cita (⌘⇧C) e un'emoji: arrivano dove sta il cursore? Un ⌘Z toglie la
   citazione intera?
3. Passa al foglio A4 (⌘J), sposta un disegno, torna in Scrittura con ⌘J: il cursore è nel testo?
   ⌘Z rimette il disegno?
4. Il bottone `<>`: scrivi qualcosa nel Markdown, torna in Scrittura: si vede formattato?
5. Due banchi con due appunti; poi apri nel secondo banco l'appunto del primo: si sposta, e ⌘Z
   funziona ancora?
6. Scrivi con accenti (à, è, ò) e con la tastiera delle emoji; incolla un testo copiato da una
   pagina web.
7. Spegni la preferenza a metà lavoro: torna l'editor di prima con il testo di adesso?

## 11. La prova a mano dell'utente (18 novembre 2026) e che cosa manca per `main`

Sul ramo portato sopra `main` `b40ad43` (fusione `8668879`), preferenza accesa.

**Funzionano:** accenti; incolla di testo da una pagina web; ⌘Z e ⌘⇧Z; ⌘J (foglio A4 e
ritorno); due banchi; la formattazione Markdown resta nel file com'era.

**Non funzionano:**
- **Lo strumento Disegna, «molto male»:** sia l'area di disegno sia il disegno sul foglio. Da
  chiarire con l'utente che cosa succede, e se anche a preferenza spenta.
- **L'elenco numerato «funziona male»** nella superficie (da chiarire che cosa); e nella vista
  ANTEPRIMA il piede degli «1» è ancora tagliato dal margine.
- **⇧⌘H non fa niente.** È «Titoletto più grande» della tabella dei tasti (`TASTI` in
  `App/StudIA.html`), una scorciatoia di EasyMDE: con la superficie, CodeMirror è nascosto e i
  suoi tasti non arrivano. Nella superficie mancano per la stessa ragione anche ⌘H, ⌘K, ⌘L, ⌘⌥L
  e ⌘' (lo StarterKit di Tiptap ha i suoi, diversi: ⌘⇧7, ⌘⇧8, ⌘⇧B). **Riparato il 18 novembre:**
  la superficie ha i tasti della tabella (⌘H, ⇧⌘H, ⌘L, ⌘⌥L, ⌘', ⌘⌥C, ⌘K) e fanno la stessa cosa del
  bottone; ⇧⌘H e ⌘⌥C il motore li fa come EasyMDE (`heading-bigger`, `code-block`). Prova 11g di
  `prova-appunti-visuale.js`, vista rossa. ⚠️ ⌘H nell'app vera non arriva mai all'appunto, né qui né
  in Markdown, già su `main`: l'app non imposta un menu suo, e quello di serie del Mac ha ⌘H =
  «Nascondi». La prova lo preme via CDP, che il menu non lo attraversa. L'utente ha scelto di
  togliere ⌘H da «Nascondi»: `lib/menu-app.js` posa sul Mac il menu di serie con la voce «Hide»
  fatta a mano, senza tasto (il ruolo `hide` porta ⌘H con sé); ⌥⌘H «Hide Others» resta.
  `test/menu-app.js` guarda il modello del menu, vista rossa col ruolo di serie. ⚠️ Che ⌘H vero,
  premuto sulla tastiera, arrivi all'appunto si vede solo a mano: nessuna prova attraversa il menu.
  Notato strada facendo: il bottone `</>` della barra nella superficie fa il codice IN LINEA, in
  Markdown il blocco di codice.

**Che cosa ha descritto poi l'utente, e che cosa si è trovato:**
- **Elenco numerato.** Nella superficie i sottolivelli si vedono giusti; chiuso il blocco (anteprima,
  foglio A4) le voci escono tutte allo stesso livello, numerate di fila (1–12). La superficie
  scrive bene: il codec mette i sottolivelli rientrati della larghezza del segno («1. » → 3
  spazi), come vuole il Markdown. Chi li perde è la resa: `mdToHtml` in
  `App/assets/lettura/capitolo.js` riconosce una voce con `NUM=/^\s*\d+[.)]\s+/` e butta il
  rientro, quindi un elenco è sempre di un livello solo. È così anche su `main` (stessa riga),
  con l'editor di prima: lì però un sottolivello lo si scrive solo a mano, nella superficie basta
  Tab. Nel foglio A4 dalla decima voce l'«1» del numero era tagliato: il foglio prende gli elenchi
  dallo stile di stampa (`App/assets/stampa/foglio.js`, 1.4em di rientro) e taglia ciò che esce.
  **Riparato il 18 novembre:** `mdToHtml` apre un elenco dentro la voce quando il rientro cresce
  (`test/appunti-md.js`, 6 rossi visti), e nella stampa un numerato ha 2em di rientro, un
  sottolivello niente margine in più (`prova-appunti-a4.js`: livelli e «11.» nel rientro, misurato
  con le cifre a larghezza fissa dei numeri; rossi visti uno per volta). Vale anche per il PDF e per i
  capitoli generati.
- **Il cursore non sempre compare** quando si comincia una frase o un paragrafo nuovo.
  Nel collaudo successivo del 18 novembre l'utente ha confermato che il cursore compare sotto
  l'ultimo blocco. Il clic nel margine sotto l'ultimo paragrafo è coperto dalla prova Electron.
- **Disegno libero nel foglio A4:** «sposta tutto il testo». Da riprodurre, e da vedere se
  succede anche a preferenza spenta (il disegno sul foglio è di `main`, non della superficie).

**Requisito dell'utente per portarla su `main`:** restano tutte, anche con la superficie:
1. l'ortografia locale (oggi `spellcheck=false`);
2. i comandi rapidi `/data` e `/memo`;
3. il menu della selezione (Appunta, Keyword);
4. ⌘+clic che apre la fonte;
5. F9, testo e anteprima affiancati.

**Fatte il 18 novembre**, tutte e cinque nella superficie, con la sezione 11h di
`prova-appunti-visuale.js` (ognuna vista rossa togliendo la sua correzione):
1. **ortografia:** la lingua del bottone della barra, le parole sottolineate, il tasto destro per i
   suggerimenti, e un ⌘Z toglie la correzione in un passo. Il controllo e il menu dei suggerimenti
   sono quelli dell'editor Markdown (`AppuntiStrumenti.ortografia` e `.suggerimenti`, estratto da
   `strumenti-ui.js`); il motore tiene solo i segni (`zainoOrtografia`, decorazioni) e dice dove
   stanno le parole (`parole()`). ⚠️ Sul Mac il tasto destro in un testo modificabile sceglie la
   parola: per decidere fra suggerimenti e menu della selezione conta la selezione di PRIMA;
2. **`/data` e `/memo`:** la regola è una sola, `noteComandoDi` in `App/StudIA.html`, che usano
   tutti e due gli editor; nella superficie la vede un keydown in cattura e il motore sostituisce
   il comando in un passo d'annulla. Dentro un codice o un rimando resta testo, come in Markdown;
3. **il menu della selezione:** la superficie è per le evidenze una radice come l'anteprima e il
   foglio (`EvidenzeAppunti.superficie`). ⚠️ Non c'è ancora: le parole chiave non si vedono colorate
   nella superficie (le disegna CodeMirror, che è nascosto);
4. **⌘+clic:** il rimando si riscrive col codec, `renderNoteMd` ne fa il link dell'anteprima, e lo
   apre lo stesso gestore. Un clic semplice mette il cursore;
5. **F9:** affianca il Markdown e l'anteprima, come in Markdown; F9 di nuovo torna alla superficie.
   ⚠️ Trovato strada facendo: la superficie stava DOPO CodeMirror, dove EasyMDE cerca l'anteprima
   affiancata (`nextSibling`): F9 dalla vista Markdown scriveva l'anteprima dentro l'avviso. Ora sta
   prima.

Non toccato: in `prova-appunti-barra.js` sei controlli sono rossi (altezze, l'ordine in coda alla
barra, «F9» nella barra), uguali sul commit di prima di queste modifiche.

**Il disegno nella superficie, riparato il 18 novembre.** Riprodotto prima con una sonda nell'app di
prova: dopo Applica la vista restava l'anteprima di EasyMDE e la superficie spariva; durante Annota la
copia del testo sotto la tela occupava tutta la larghezza (righe senza a capo) e la superficie restava
sotto; un rettangolo piccolo diventava una figura larga 683 px, quanto la tela. Ora:
- Annota dalla superficie passa al foglio A4 (con i margini in vista) e, applicato o annullato, torna
  a scrivere (`AppuntiFigureUI.annota` → `AppuntiA4.annota` con `alChiudere`);
- Applica stringe la figura ai segni di quella sessione (`AppuntiAnnotazioni.ritaglia`, provato in
  `test/appunti-ritaglio.js`): la scena, lo SVG e il PNG sono grandi quanto l'ingombro, e la figura
  prende quel posto sulla pagina (o nella colonna, dall'anteprima Markdown);
- Modifica disegno riapre la scena sulla tela intera del foglio, coi segni al loro posto
  (`allarga`), e Applica la ristringe; una figura ridimensionata a mano si modifica nel suo riquadro;
- il menu della figura nella superficie ha le azioni di quello dell'anteprima: Modifica disegno,
  Mostra nell'album, Elimina.
Sezione 11i di `prova-appunti-visuale.js`, vista rossa coi file di prima.

Il rapporto di partenza (agente in sola lettura, 18 novembre):
Annota con la superficie accesa accende l'anteprima di EasyMDE e non la spegne più dopo Applica:
la superficie si nasconde e si resta in un altro mondo. La figura nasce grande quanto la tela
(800×420 o l'intera area del foglio A4); anteprima e A4 restringono il riquadro ai tratti
(`inchiostro`/`rettangolo` di `figure-ui.js`), la superficie no: da qui il riquadro verde largo come
il foglio e il testo spinto giù. I menu del tasto destro sono due (`menuFigura` qui, `menu` di
`figure-ui.js`), contro l'invariante 6. Le righe che non vanno a capo e l'area arancione non hanno
ancora una causa certa.

Il ramo quindi **non è pronto per `main`**: la preferenza è spenta di serie e l'app senza di essa
è quella di prima, ma l'utente non la vuole fusa con questi buchi.

### Un menu solo per le figure, e la figura libera sopra il testo (prova a mano del 18 novembre, sera)

L'utente ha visto ancora due mondi: nella superficie il disegno stava fra i paragrafi in un riquadro
verde e si trascinava fra i blocchi, sul foglio A4 stava sopra il testo; e i due menu dicevano cose
diverse («Larghezza» e «Dimensione»). Fatto:
- **un menu solo** (`AppuntiFigureUI.menu`, invariante 6) per foglio A4, anteprima e superficie: la
  superficie gli dà la riga della figura (`AppuntiVisuale.figuraRiga`/`figuraDiRiga`, e nel motore
  `posizioneDi`). Righe: azioni (Modifica disegno, Mostra nell'album, Apri la fonte per le pagine
  PDF, cestino), Dimensione, Pagina (sul foglio, se libera), Didascalia, Posizione, Allineamento;
- la **posizione con tre icone** come Word e LibreOffice (fra i paragrafi, libera davanti, libera
  dietro: icone locali `figura-*` in `bin/icone-ui.js`); libera, l'allineamento si spegne;
- **✕ e ✓ in alto a destra**: le modifiche si vedono subito e il menu resta aperto; ✕ torna indietro
  con l'annulla dell'appunto finché il testo è uno di quelli scritti dal menu (la cronologia resta
  com'era), ✓ tiene. **Esc non chiude.** Un clic fuori chiude tenendo, come ✓;
- la **figura libera nella superficie** sta sopra (o sotto) le righe, col suo blocco a altezza zero,
  e si prende e si trascina come sul foglio; fra i paragrafi resta un blocco del testo;
- sul foglio A4 **niente scritta** sopra la maniglia, e col menu aperto **le frecce spostano** la
  figura (il fuoco va sulla maniglia; prima sfogliavano le pagine);
- un **clic sotto l'ultimo blocco** mette il cursore su una riga nuova sotto (prima finiva in coda
  all'ultima parola); finché non si scrive il testo non cambia.

Visto per caso, fuori da questo lavoro: a metà banco il segnale di stato della barra («●», che si
allarga di 8 px quando l'appunto diventa modificato) fa andare a capo la barra di EasyMDE, e tutto il
testo scende di 35 px alla prima modifica. La correzione riserva lo spazio del segno anche
quando è invisibile. La prova misura l'altezza con e senza il segno tra 340 e 850 px di larghezza.

## 12. Verifica di parità della Scrittura visuale

1. Integrare il `main` locale nel ramo di lavoro. Per gli elenchi, usare la stessa grammatica
   condivisa da APPUNTI, anteprima e PDF, inclusi segno, rientro e numerazione.
2. Provare i gesti nel banco su un vault sintetico. Inserire e riaprire una fonte PDF e un
   minutaggio audio o video, trascinare keyword, foto e ritagli da ALBUM, creare e modificare
   callout, tabelle e disegni. Controllare il punto di inserimento, il collegamento originale e
   l'annullamento in un passo.
3. Controllare mantenimento del cursore e della selezione quando si usano barra, tastiera, A4
   e Markdown, anche con più appunti aperti. Verificare sul disco che ogni modifica conservi
   frontmatter e blocchi intatti. Riaprire l'appunto e ripetere le verifiche.
4. Eseguire i controlli del codec, del bundle Tiptap e delle regressioni Electron. Verificare
   anche stampa, PDF e DOCX. Ripetere a mano i gesti segnalati il 18 novembre che dipendono
   dalla tastiera e dal puntatore nativi, in particolare ⌘H e la comparsa del cursore.

La campagna `prova-appunti-visuale-parita.js` copre l'evidenziazione di una keyword nella
superficie, il ritorno al testo della keyword e il blocco di codice dalla barra. Il colore di una
keyword usa gli stessi intervalli dell'anteprima. La navigazione seleziona il testo nell'editor
visuale e la toolbar condivide il comando blocco di codice con la scorciatoia.
Colore, tratto e postilla di una keyword citata si aggiornano dalla fonte senza riscrivere
l'appunto o aggiungere un passo di Annulla.

La stessa campagna prova il trascinamento di un ritaglio da ALBUM e di una keyword. Il punto di
rilascio si risolve nella superficie visuale e il codec inserisce i riferimenti originali nel
documento. Il controllo sul file verifica entrambi gli ID. Ogni trascinamento ha il suo Annulla.

Il codec degli elenchi condivide con l'anteprima il riconoscimento dei segni e dei livelli. La
superficie usa gli stessi contatori e i comandi della barra leggono la selezione visuale. Il
controllo dedicato modifica un sottoelenco e converte due paragrafi insieme, accanto a un elenco
con un segno diverso.

`prova-album-unificato.js` apre un audio sintetico da ALBUM e usa Appunta mentre un brano di testo
è selezionato nella superficie visuale. Il nuovo punto dell'elenco conserva il testo formattato
e il minutaggio. Il rimando riapre lo stesso audio alla posizione registrata.

La campagna di parità apre un PDF sintetico alla pagina citata, controlla il ritorno a capo
in uno split e prova Cita, Data ed Emoji sulla selezione della prima voce di un elenco.

Con ⌘K o il pulsante Collegamento si può inserire o cambiare un indirizzo web dalla superficie.
Il dialogo mantiene il punto di scrittura e la formattazione del testo selezionato. La prova
`prova-appunti-visuale.js` verifica anche la modifica, la rimozione e i passi di Annulla.

Sul Mac, il 26 novembre, la tastiera nativa ha trasformato un paragrafo in titolo con ⌘H,
lasciando aperta la finestra. Invio ha creato il paragrafo successivo e la digitazione è entrata
nella nuova riga.
La prova Electron conserva la selezione al ritorno dal foglio A4. Sul foglio, il testo mantiene
la posizione durante il trascinamento di un disegno libero, dopo il rilascio e con le frecce.

Passando da Markdown alla Scrittura visuale, il codec calcola il punto del cursore dopo la
sintassi di grassetto, link e codice. La mappa segue anche le voci annidate e le loro righe di
continuazione. La prova Electron verifica il doppio clic da A4 in un paragrafo formattato e il
ritorno da Markdown dopo una modifica con una selezione all'indietro in un sottoelenco.

L'incolla HTML mantiene i collegamenti HTTP, HTTPS e `mailto:` e la formattazione del testo.
La prova controlla il corpo Markdown, i caratteri speciali nell'indirizzo e l'annullamento
dell'intero incolla. Gli altri schemi conservano il testo dell'ancora.

Dopo una formula in fondo all'appunto, la sequenza → e ↓ crea una riga scrivibile con il
cursore. La prova parte da una selezione della formula, controlla il passaggio allo spazio
successivo e continua a digitare dalla nuova riga.

La prova di parità trascina anche una foto da ALBUM e riapre l'appunto salvato con il ritaglio,
la foto e la keyword. Controlla l'intestazione YAML e la sintassi del blocco che non è stato
toccato. `prova-album-unificato.js` prova Appunta e la riapertura al secondo registrato su un
audio e un video distinti. I collaudi di stampa ed esportazione hanno prodotto i file PDF e
DOCX usando gli appunti sintetici.
