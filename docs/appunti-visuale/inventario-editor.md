# Inventario dei contatti fra APPUNTI e il motore dell’editor

> Generato da `node bin/inventario-editor-appunti.js`: non si ritocca a mano, si rigenera.
> Analisi lessicale (vedi la testata del programma): righe di commento escluse, ogni occorrenza
> attribuita alla funzione dichiarata più vicina sopra di lei.

## Totali

| famiglia | occorrenze nel codice JS | nel CSS del monolite |
| --- | ---: | ---: |
| Istanza EasyMDE (s.mde) | 72 | 0 |
| API EasyMDE | 132 | 0 |
| CodeMirror · testo e coordinate | 105 | 0 |
| CodeMirror · cursore e selezione | 47 | 0 |
| CodeMirror · cronologia | 10 | 0 |
| CodeMirror · scorrimento e geometria | 33 | 0 |
| CodeMirror · eventi e opzioni | 28 | 0 |
| CodeMirror · fuoco | 21 | 0 |
| DOM del motore (classi EasyMDE/CodeMirror) | 40 | 79 |
| Mappa dei blocchi .mdb | 60 | 10 |
| **totale** | **548** | **89** |

Funzioni (o blocchi) che toccano il motore: **116**, in **15** file.

## Per file

| file | occorrenze JS | CSS | funzioni |
| --- | ---: | ---: | ---: |
| `App/StudIA.html` | 274 | 89 | 56 |
| `App/assets/appunti/a4.js` | 46 | 0 | 8 |
| `App/assets/appunti/annotazioni-ui.js` | 10 | 0 | 2 |
| `App/assets/appunti/figure-ui.js` | 39 | 0 | 9 |
| `App/assets/appunti/scrivibile.js` | 2 | 0 | 1 |
| `App/assets/appunti/strumenti-ui.js` | 45 | 0 | 11 |
| `App/assets/appunti/tabelle-ui.js` | 14 | 0 | 3 |
| `App/assets/banco/materiali.js` | 6 | 0 | 2 |
| `App/assets/banco/presentazione.js` | 43 | 0 | 10 |
| `App/assets/banco/proiezione-contenuti.js` | 2 | 0 | 1 |
| `App/assets/chat/schede-ripasso.js` | 3 | 0 | 1 |
| `App/assets/evidenze/appunti-ui.js` | 37 | 0 | 7 |
| `App/assets/fonti/annotazioni-ui.js` | 1 | 0 | 1 |
| `App/assets/interfaccia/toolbar.js` | 1 | 0 | 1 |
| `App/assets/rimandi/citazioni-ui.js` | 25 | 0 | 3 |

## Per funzione

Primitive usate, con le righe. La riga della funzione è quella della sua dichiarazione.

| file | funzione (riga) | primitive | righe |
| --- | --- | --- | --- |
| `App/StudIA.html` | `noteScriviAlCursore` (7509) | codemirror.focus, mde, mde.codemirror ×2, replaceSelection | 7512, 7514, 7515 |
| `App/StudIA.html` | `fotoSostituisciInserimento` (7555) | getValue, mde, mde.codemirror, setValue ×2 | 7572, 7574, 7575, 7586, 7590 |
| `App/StudIA.html` | `albumBolla` (7666) | mde | 7674 |
| `App/StudIA.html` | `albumMenu` (7683) | mde | 7696 |
| `App/StudIA.html` | `albumElimina` (7819) | coordsChar, mde, mde.codemirror, setCursor | 8016, 8017 |
| `App/StudIA.html` | `playerAppunta` (8553) | cm.focus, getSelection, mde ×2, mde.codemirror, replaceSelection | 8558, 8563, 8566, 8567, 8568 |
| `App/StudIA.html` | `scriveraDaTastiera` (8585) | CodeMirror | 8590 |
| `App/StudIA.html` | `closePdf` (8731) | codemirror.refresh, mde, mde.codemirror | 8848 |
| `App/StudIA.html` | `openCalloutMenu` (9153) | mde, mde.codemirror | 9157 |
| `App/StudIA.html` | `insertCallout` (9159) | cm.focus, getCursor, getSelection, mde, mde.codemirror, replaceSelection, setCursor | 9160, 9162, 9164, 9167, 9168 |
| `App/StudIA.html` | `calloutBollaApri` (9200) | cursorCoords | 9205 |
| `App/StudIA.html` | `noteCollegaCallout` (9232) | cm.on('blur', cm.on('inputRead', cm.on('mousedown', getCursor, getLine ×2 | 9237, 9245, 9246, 9247, 9253, 9254 |
| `App/StudIA.html` | `calloutInserisci` (9271) | getCursor, mde, mde.codemirror, replaceRange | 9272, 9274, 9275 |
| `App/StudIA.html` | `renderNoteMd` (9306) | "mdb", data-da, mdb | 9312, 9367 |
| `App/StudIA.html` | `insertEmoji` (9441) | codemirror.focus, mde, mde.codemirror ×2, replaceSelection | 9444, 9446, 9447 |
| `App/StudIA.html` | `foglioAppunto` (9787) | mde, mde.value | 9790, 9791 |
| `App/StudIA.html` | `inserisciLink` (10341) | cm.focus, getSelection, mde, mde.codemirror, replaceSelection | 10347, 10348, 10349, 10350, 10351 |
| `App/StudIA.html` | `barreSeparatori` (10435) | editor-toolbar ×2 | 10439 |
| `App/StudIA.html` | `noteRicorda` (12313) | getCursor, getScrollInfo, mde, mde.codemirror, mde.value | 12314, 12315, 12317, 12318 |
| `App/StudIA.html` | `noteChiudiPopup` (12341) | mde, mde.codemirror | 12342 |
| `App/StudIA.html` | `noteMolla` (12356) | mde, mde.value | 12358 |
| `App/StudIA.html` | `openEditor` (12367) | codemirror.refresh, mde, mde.codemirror | 12372 |
| `App/StudIA.html` | `closeEditor` (12374) | mde, mde.value | 12376 |
| `App/StudIA.html` | `noteComandoRapido` (12391) | getCursor, getLine, getOption, getTokenTypeAt, listSelections, replaceRange ×2, somethingSelected | 12392, 12394, 12397, 12403, 12406 |
| `App/StudIA.html` | `ensureMde` (12410) | cm.on('change', cm.on('changes', cm.on('cursorActivity', cm.on('keydown', codemirror.focus ×2, editor-preview, editor-toolbar ×4, getOption, mde ×4, mde.codemirror, replaceSelection ×2, setOption | 12412, 12416, 12431, 12438, 12439, 12445, 12448, 12451 … (17) |
| `App/StudIA.html` | `noteCronologiaComandi` (12501) | historySize, mde, mde.codemirror | 12502, 12503 |
| `App/StudIA.html` | `noteCronologia` (12511) | cm.focus, cm[az], historySize, mde, mde.codemirror, mde.isPreviewActive | 12512, 12514, 12515, 12516, 12518 |
| `App/StudIA.html` | `mdbChiudi` (12540) | data-da, data-edit, getLine ×2, getRange, lineCount, mdb ×2, mde, mde.codemirror, replaceRange | 12543, 12544, 12545, 12547, 12549, 12550, 12552, 12553 |
| `App/StudIA.html` | `noteAnteprimaRidisegna` (12563) | editor-preview-active, editor-preview-active-side, mdb, mde, mde.value | 12565, 12568, 12569, 12571 |
| `App/StudIA.html` | `mdbPuntoCliccato` (12584) | data-da, getLine, getRange, lineCount, mde, mde.codemirror | 12586, 12587, 12598, 12599, 12600 |
| `App/StudIA.html` | `mdbApri` (12611) | data-da, data-edit, getLine, getRange, lineCount, mdb-edit, mde, mde.codemirror | 12613, 12614, 12616, 12617, 12618, 12619, 12622 |
| `App/StudIA.html` | `mdbVicino` (12655) | data-da ×2, data-edit ×2, mdb ×6 | 12658, 12659, 12663, 12672, 12676, 12681, 12683, 12684 |
| `App/StudIA.html` | `figMisuraOra` (12724) | mde, mde.value | 12726, 12727 |
| `App/StudIA.html` | `figMenuApri` (12757) | data-da, mdb, mde | 12759, 12761, 12762 |
| `App/StudIA.html` | `figRidimensiona` (12804) | data-da, getLine, getRange, lineCount, mdb, mde, mde.codemirror, replaceRange | 12806, 12807, 12808, 12809, 12810, 12814, 12821 |
| `App/StudIA.html` | `noteAlternaAnteprima` (12869) | codemirror.focus, codemirror.refresh, mde.codemirror ×2, mde.isPreviewActive, mde.togglePreview | 12872, 12873, 12875 |
| `App/StudIA.html` | `noteAlternaVista` (12877) | codemirror.focus, codemirror.refresh, mde, mde.codemirror ×2, mde.isPreviewActive, mde.togglePreview | 12881, 12902 |
| `App/StudIA.html` | `noteInvito` (12920) | mde, mde.value ×2 | 12922, 12923, 12932 |
| `App/StudIA.html` | `noteCaricaCorpo` (12937) | clearHistory, mde, mde.codemirror, mde.value | 12939, 12941 |
| `App/StudIA.html` | `noteTrasferisci` (12954) | codemirror.focus, codemirror.refresh, codemirror.scrollTo ×2, getHistory, getScrollInfo, listSelections, mde, mde.codemirror ×7, mde.value ×2, setHistory, setSelections | 12955, 12960, 12963, 12969, 12973, 12974 |
| `App/StudIA.html` | `noteOpen` (12977) | cm.focus, cm.refresh, cm.scrollIntoView, cm.scrollTo, getCursor, mde, mde.value, setCursor | 12987, 13006, 13010, 13011, 13015 |
| `App/StudIA.html` | `rigaVaiAlSegno` (13057) | cm.scrollIntoView, lineCount, mde, mde.codemirror, setCursor | 13059, 13060, 13061, 13064, 13068 |
| `App/StudIA.html` | `rigaSegna` (13073) | getCursor, mde, mde.codemirror | 13075, 13079 |
| `App/StudIA.html` | `noteVaiAlPunto` (13119) | cm.focus, cm.scrollIntoView, getValue ×2, mde, mde.codemirror ×3, posFromIndex ×2, setSelection | 13126, 13130, 13131, 13134, 13135, 13138, 13139 |
| `App/StudIA.html` | `noteNew` (13193) | mde, mde.value | 13204 |
| `App/StudIA.html` | `noteAppend` (13424) | mde | 13430 |
| `App/StudIA.html` | `noteSalvaRispostaAI` (13555) | cm.scrollTo, getCursor, getLine, getScrollInfo, getValue, lastLine, mde, mde.codemirror, mde.value, replaceRange, setCursor | 13557, 13565, 13570, 13572, 13574, 13575 |
| `App/StudIA.html` | `noteInserisci` (13579) | cm.scrollIntoView, getLine, lastLine ×2, mde, mde.codemirror, replaceRange, setCursor | 13581, 13588, 13589, 13590, 13591 |
| `App/StudIA.html` | `noteSave` (13614) | mde, mde.value ×2 | 13618, 13622, 13632 |
| `App/StudIA.html` | `noteDelete` (13650) | getOption, mde, mde.codemirror, setOption ×2 | 13662, 13663, 13666 |
| `App/StudIA.html` | `noteRename` (13724) | mde, mde.value | 13762 |
| `App/StudIA.html` | `selMenuApri` (14268) | editor-preview, editor-preview-side | 14287 |
| `App/StudIA.html` | `evMappaDi` (14725) | mde.value | 14727 |
| `App/StudIA.html` | `evidenzeStile` (14862) | editor-preview, editor-preview-side | 14887 |
| `App/StudIA.html` | `kwNegliAppunti` (15379) | mde | 15383 |
| `App/StudIA.html` | `bancoDopoLayout` (18639) | codemirror.refresh, mde, mde.codemirror | 18648 |
| `App/assets/appunti/a4.js` | `installa` (14) | EasyMDEContainer, codemirror.focus ×2, codemirror.on('changes', codemirror.refresh, data-da ×2, dataset.da ×2, editor-toolbar ×2, indexFromPos, mdb ×2, mde.codemirror ×6, mde.isPreviewActive ×2, mde.togglePreview, posFromIndex, setCursor ×2 | 17, 25, 28, 29, 32 |
| `App/assets/appunti/a4.js` | `scegli` (35) | codemirror.refresh, mde.codemirror, mde.isPreviewActive, mde.togglePreview | 37, 40 |
| `App/assets/appunti/a4.js` | `aggiorna` (73) | data-da, mdb | 76 |
| `App/assets/appunti/a4.js` | `prepara` (87) | dataset.da ×2, mdb, mde.value | 88, 96, 114 |
| `App/assets/appunti/a4.js` | `muovi` (138) | dataset.da | 140 |
| `App/assets/appunti/a4.js` | `annota` (149) | getValue, mde.codemirror | 150 |
| `App/assets/appunti/a4.js` | `verifica` (151) | changeGeneration, data-da, getLine, getValue, replaceRange ×2 | 151, 157, 162 |
| `App/assets/appunti/a4.js` | `pagine` (189) | mde | 191 |
| `App/assets/appunti/annotazioni-ui.js` | `chiudi` (19) | cm.refresh, setOption | 19 |
| `App/assets/appunti/annotazioni-ui.js` | `apri` (22) | 'mdb', data-da, editor-toolbar, getOption, getValue, mdb, mde.codemirror, setOption | 24, 32, 34, 35, 44 |
| `App/assets/appunti/figure-ui.js` | `contesto` (10) | dataset.da, getValue ×2, mdb, mde.codemirror | 10 |
| `App/assets/appunti/figure-ui.js` | `attuale` (11) | getValue | 11 |
| `App/assets/appunti/figure-ui.js` | `sostituisci` (12) | changeGeneration, getLine, replaceRange | 12 |
| `App/assets/appunti/figure-ui.js` | `elimina` (13) | changeGeneration, getLine, lastLine, replaceRange | 14 |
| `App/assets/appunti/figure-ui.js` | `geometria` (69) | editor-preview, editor-preview-side | 71 |
| `App/assets/appunti/figure-ui.js` | `posiziona` (105) | data-da, editor-preview, editor-preview-side, mdb | 116, 129 |
| `App/assets/appunti/figure-ui.js` | `annota` (141) | dataset.da, editor-preview-active, editor-preview-side-active, getCursor, getValue, mdb ×2, mde, mde.codemirror, mde.isPreviewActive | 142, 144, 145, 146, 147, 149, 150 |
| `App/assets/appunti/figure-ui.js` | `verifica` (152) | changeGeneration, getValue, replaceRange | 152, 155 |
| `App/assets/appunti/figure-ui.js` | `disegno` (158) | getCursor ×2, getValue, mde, mde.codemirror | 159, 160 |
| `App/assets/appunti/figure-ui.js` | `verifica` (162) | getValue, replaceRange | 162, 175 |
| `App/assets/appunti/scrivibile.js` | `marcaVoci` (119) | "mdb", data-da | 129 |
| `App/assets/appunti/strumenti-ui.js` | `testoScrivibile` (38) | mde.isPreviewActive, mde.togglePreview | 41 |
| `App/assets/appunti/strumenti-ui.js` | `paragrafo` (43) | getLine ×2, getTokenTypeAt ×2 | 44, 50, 51 |
| `App/assets/appunti/strumenti-ui.js` | `titoli` (55) | lineCount | 56 |
| `App/assets/appunti/strumenti-ui.js` | `installa` (60) | editor-toolbar, mde.codemirror | 61 |
| `App/assets/appunti/strumenti-ui.js` | `intervallo` (67) | getCursor ×2 | 67 |
| `App/assets/appunti/strumenti-ui.js` | `applica` (69) | cm.focus, getLine, replaceRange | 73, 74 |
| `App/assets/appunti/strumenti-ui.js` | `apriStili` (76) | cm.focus, cm.on('changes', cm.on('cursorActivity', cm.scrollIntoView, getValue ×4, listSelections, setCursor, setSelections | 77, 85, 102, 104, 106 |
| `App/assets/appunti/strumenti-ui.js` | `controlla` (112) | getLine, getTokenTypeAt, getValue ×2 | 114, 115, 116, 120 |
| `App/assets/appunti/strumenti-ui.js` | `programma` (124) | cm.on('changes', cm.on('contextmenu', cm.on('viewportChange', coordsChar, getRange, getValue | 126, 130, 133, 136 |
| `App/assets/appunti/strumenti-ui.js` | `attuale` (139) | getValue | 139 |
| `App/assets/appunti/strumenti-ui.js` | `invalidato` (141) | cm.focus ×2, cm.off('changes', cm.off('scroll', cm.on('changes', cm.on('scroll', mde, replaceRange, replaceSelection | 142, 143, 151, 166, 172 |
| `App/assets/appunti/tabelle-ui.js` | `apri` (6) | dataset.da, getCursor ×3, getLine, getValue, mde, mde.codemirror | 7, 9, 10, 12, 14 |
| `App/assets/appunti/tabelle-ui.js` | `mostra` (33) | getValue, replaceRange | 39, 40 |
| `App/assets/appunti/tabelle-ui.js` | `incolla` (47) | editor-toolbar, mde, mde.codemirror, replaceSelection | 48, 50 |
| `App/assets/banco/materiali.js` | `layout` (50) | codemirror.refresh, mde, mde.codemirror | 53 |
| `App/assets/banco/materiali.js` | `focus` (57) | codemirror.focus, mde, mde.codemirror | 57 |
| `App/assets/banco/presentazione.js` | `testo` (13) | editor-preview-active, editor-preview-active-side | 13 |
| `App/assets/banco/presentazione.js` | `scrolls` (17) | CodeMirror, editor-preview | 18 |
| `App/assets/banco/presentazione.js` | `zoom` (23) | cm.scrollTo, getScrollInfo, mde, mde?.codemirror | 25, 29 |
| `App/assets/banco/presentazione.js` | `schermoIntero` (76) | getScrollInfo, lineAtHeight, mde ×4, mde.codemirror, mde.isPreviewActive, mde.togglePreview, mde.toggleSideBySide, mde?.codemirror, mde?.isPreviewActive, mde?.isSideBySideActive | 80, 81, 82 |
| `App/assets/banco/presentazione.js` | `allinea` (97) | dataset.da, mdb | 97 |
| `App/assets/banco/presentazione.js` | `ripristinaIntero` (102) | codemirror.refresh, mde, mde.codemirror, mde.isPreviewActive, mde.isSideBySideActive, mde.togglePreview, mde.toggleSideBySide | 107 |
| `App/assets/banco/presentazione.js` | `ancoraDom` (115) | mdb | 116 |
| `App/assets/banco/presentazione.js` | `allineaDom` (119) | mdb | 119 |
| `App/assets/banco/presentazione.js` | `apriProiezione` (189) | mde, mde.isPreviewActive ×2, mde.isSideBySideActive, mde.togglePreview, mde.toggleSideBySide | 199, 200, 201 |
| `App/assets/banco/presentazione.js` | `libera` (208) | mde, mde.isPreviewActive, mde.isSideBySideActive, mde.togglePreview, mde.toggleSideBySide | 211, 212 |
| `App/assets/banco/proiezione-contenuti.js` | `copia` (8) | 'mdb', dataset.da | 15 |
| `App/assets/chat/schede-ripasso.js` | `start` (349) | getSelection, mde, mde?.codemirror | 353 |
| `App/assets/evidenze/appunti-ui.js` | `valida` (6) | mde.value | 8 |
| `App/assets/evidenze/appunti-ui.js` | `menu` (10) | coordsChar, getCursor ×2, getRange, getValue, indexFromPos ×3, listSelections, mde.codemirror, somethingSelected | 12, 13, 14, 15, 17, 20 |
| `App/assets/evidenze/appunti-ui.js` | `superficie` (24) | editor-preview, editor-preview-side | 26 |
| `App/assets/evidenze/appunti-ui.js` | `superfici` (31) | editor-preview-active, editor-preview-active-side | 32 |
| `App/assets/evidenze/appunti-ui.js` | `disegnaStato` (34) | getValue, mde, mde?.codemirror, posFromIndex ×2 | 35, 41, 46 |
| `App/assets/evidenze/appunti-ui.js` | `installa` (51) | cm.on('changes', cm.on('scroll', mde.codemirror | 52, 53, 57 |
| `App/assets/evidenze/appunti-ui.js` | `vai` (60) | cm.focus, cm.scrollIntoView, getValue, mde, mde.codemirror, mde.isPreviewActive, mde.togglePreview, mde.value, posFromIndex ×4, setSelection | 63, 70, 74, 76 |
| `App/assets/fonti/annotazioni-ui.js` | `scroll` (205) | CodeMirror | 228 |
| `App/assets/interfaccia/toolbar.js` | `appunti` (4) | editor-toolbar | 7 |
| `App/assets/rimandi/citazioni-ui.js` | `inserisciMarkdown` (59) | dataset.da, editor-preview-active, editor-preview-active-side, getCursor ×2, mdb, mde, mde.codemirror ×3, setCursor | 61, 63, 66, 67, 75 |
| `App/assets/rimandi/citazioni-ui.js` | `apriOrigine` (84) | editor-preview-active ×2, getCursor, mde ×2, mde.codemirror, mde.isPreviewActive, mde.togglePreview, mde?.codemirror, mde?.isPreviewActive, setCursor | 87, 97, 98 |
| `App/assets/rimandi/citazioni-ui.js` | `pagina` (148) | getCursor, mde, mde.codemirror | 173, 175 |

## Funzioni-ponte del monolite: chiamanti e prove

«Chiamanti» = righe che la invocano, dichiarazione esclusa; «prove» = file di `test/` e `test/cdp/` che la nominano (un indizio di copertura, non una garanzia).

| funzione | riga | chiamanti | dove | prove che la nominano |
| --- | ---: | ---: | --- | --- |
| `ensureMde` | 12410 | 7 | `App/StudIA.html`×6, `banco/materiali.js`×1 | `cdp/prova-appunti-md.js`, `cdp/prova-callout-bolla.js`, `cdp/prova-riquadri-stili.js`, `cdp/prova-tendine.js`, `cdp/prova-toolbar-essenziali.js` |
| `renderNoteMd` | 9306 | 9 | `App/StudIA.html`×7, `appunti/a4.js`×1, `appunti/annotazioni-ui.js`×1 | `appunti-destinazione.js`, `split-materiali.js`, `cdp/prova-appunti-md.js`, `cdp/prova-appunti-stili-callout.js`, `cdp/prova-citazioni-zaini.js`, `cdp/prova-import.js`, `cdp/prova-keyword.js`, `cdp/prova-riquadri-stili.js`, `cdp/prova-stampa.js` |
| `noteCaricaCorpo` | 12937 | 3 | `App/StudIA.html`×3 | `cdp/prova-callout-bolla.js`, `cdp/prova-spostamento-split.js` |
| `noteSave` | 13614 | 9 | `App/StudIA.html`×8, `banco/materiali.js`×1 | `appunti-autosalvataggio.js`, `split-materiali.js`, `cdp/prova-appunti-asincroni.js`, `cdp/prova-appunti-barra.js`, `cdp/prova-appunti-multipli.js`, `cdp/prova-appunti-reattivi.js`, `cdp/prova-appunti-tabelle.js`, `cdp/prova-editor-pari.js`, `cdp/prova-misura-immagine.js`, `cdp/prova-palette.js`, `cdp/prova-spostamento-split.js`, `cdp/prova-toolbar-essenziali.js` |
| `noteFlushStato` | 12325 | 9 | `App/StudIA.html`×7, `banco/materiali.js`×2 | `appunti-autosalvataggio.js`, `split-materiali.js`, `cdp/prova-appunti-a4.js`, `cdp/prova-appunti-annotazioni.js`, `cdp/prova-appunti-asincroni.js`, `cdp/prova-callout-bolla.js`, `cdp/prova-citazioni-zaini.js`, `cdp/prova-presentazione.js`, `cdp/prova-spostamento-split.js`, `cdp/prova-toolbar-essenziali.js` |
| `noteInserisci` | 13579 | 2 | `App/StudIA.html`×2 | `split-materiali.js`, `cdp/prova-appunti-annotazioni.js`, `cdp/prova-appunti-disegni.js`, `cdp/prova-chat-zaino.js` |
| `noteScriviAlCursore` | 7509 | 2 | `App/StudIA.html`×1, `rimandi/citazioni-ui.js`×1 | **nessuna** |
| `noteTrasferisci` | 12954 | 1 | `App/StudIA.html`×1 | **nessuna** |
| `noteOpen` | 12977 | 11 | `App/StudIA.html`×8, `banco/materiali.js`×1, `evidenze/appunti-ui.js`×1, `rimandi/citazioni-ui.js`×1 | `split-materiali.js`, `cdp/prova-album-trascina.js`, `cdp/prova-album-unificato.js`, `cdp/prova-appunti-a4-gesti.js`, `cdp/prova-appunti-a4.js`, `cdp/prova-appunti-annotazioni.js`, `cdp/prova-appunti-asincroni.js`, `cdp/prova-appunti-cursore.js`, `cdp/prova-appunti-disegni.js`, `cdp/prova-appunti-dizionari.js`, `cdp/prova-appunti-docx.js`, `cdp/prova-appunti-figure-dimensioni.js`, `cdp/prova-appunti-keyword.js`, `cdp/prova-appunti-multipli.js`, `cdp/prova-appunti-ortografia-ui.js`, `cdp/prova-appunti-reattivi.js`, `cdp/prova-appunti-revisione.js`, `cdp/prova-appunti-stili-callout.js`, `cdp/prova-appunti-strumenti.js`, `cdp/prova-appunti-tabelle.js`, `cdp/prova-appunto-riga.js`, `cdp/prova-callout-bolla.js`, `cdp/prova-citazioni-zaini.js`, `cdp/prova-cronologia-citazioni.js`, `cdp/prova-editor-pari.js`, `cdp/prova-figure-movimento.js`, `cdp/prova-gerarchia-sidebar.js`, `cdp/prova-gruppi-fonti.js`, `cdp/prova-indicatori-materiali.js`, `cdp/prova-keyword.js`, `cdp/prova-note.js`, `cdp/prova-palette.js`, `cdp/prova-presentazione.js`, `cdp/prova-proiezione-laser.js`, `cdp/prova-proiezione-spot.js`, `cdp/prova-promemoria.js`, `cdp/prova-sbircia.js`, `cdp/prova-schede-citazioni.js`, `cdp/prova-spostamento-split.js`, `cdp/prova-toolbar-essenziali.js` |
| `noteRicorda` | 12313 | 5 | `App/StudIA.html`×5 | `appunti-autosalvataggio.js` |
| `noteCronologia` | 12511 | 4 | `App/StudIA.html`×2, `appunti/a4.js`×1, `appunti/figure-ui.js`×1 | `cdp/prova-citazioni-zaini.js` |
| `noteCronologiaComandi` | 12501 | 4 | `App/StudIA.html`×4 | **nessuna** |
| `noteAnteprimaRidisegna` | 12563 | 17 | `App/StudIA.html`×6, `appunti/a4.js`×1, `appunti/figure-ui.js`×7, `appunti/tabelle-ui.js`×2, `rimandi/citazioni-ui.js`×1 | `cdp/prova-appunti-annotazioni.js`, `cdp/prova-appunti-disegni.js`, `cdp/prova-citazioni-zaini.js`, `cdp/prova-evidenza-appunto.js`, `cdp/prova-misura-immagine.js` |
| `noteAlternaAnteprima` | 12869 | 3 | `App/StudIA.html`×1, `appunti/a4.js`×1, `appunti/figure-ui.js`×1 | `cdp/prova-appunti-annotazioni.js`, `cdp/prova-appunti-cursore.js`, `cdp/prova-appunti-disegni.js`, `cdp/prova-appunti-tabelle.js`, `cdp/prova-figure-movimento.js`, `cdp/prova-toolbar-essenziali.js` |
| `noteAlternaVista` | 12877 | 1 | `App/StudIA.html`×1 | **nessuna** |
| `mdbChiudi` | 12540 | 30 | `App/StudIA.html`×18, `appunti/a4.js`×3, `appunti/figure-ui.js`×2, `appunti/tabelle-ui.js`×2, `banco/presentazione.js`×2, `rimandi/citazioni-ui.js`×3 | `appunti-autosalvataggio.js`, `appunti-destinazione.js` |
| `mdbApri` | 12611 | 2 | `App/StudIA.html`×2 | **nessuna** |
| `mdbVicino` | 12655 | 1 | `App/StudIA.html`×1 | **nessuna** |
| `mdbPuntoCliccato` | 12584 | 2 | `App/StudIA.html`×1, `appunti/a4.js`×1 | **nessuna** |
| `noteComandoRapido` | 12391 | 1 | `App/StudIA.html`×1 | **nessuna** |
| `noteDataOdierna` | 12385 | 2 | `App/StudIA.html`×2 | **nessuna** |
| `noteVaiAlPunto` | 13119 | 1 | `App/StudIA.html`×1 | `cdp/prova-lente-punto.js` |
| `rigaVaiAlSegno` | 13057 | 1 | `App/StudIA.html`×1 | **nessuna** |
| `rigaSegna` | 13073 | 1 | `App/StudIA.html`×1 | **nessuna** |
| `noteSalvaRispostaAI` | 13555 | 1 | `chat/ui.js`×1 | **nessuna** |
| `insertEmoji` | 9441 | 2 | `App/StudIA.html`×2 | `appunti-destinazione.js` |
| `noteCollegaCallout` | 9232 | 1 | `App/StudIA.html`×1 | `split-materiali.js` |
| `fotoSostituisciInserimento` | 7555 | 1 | `App/StudIA.html`×1 | `appunti-destinazione.js` |
| `noteInvito` | 12920 | 1 | `App/StudIA.html`×1 | `cdp/prova-callout-bolla.js` |
| `noteSvuota` | 12347 | 4 | `App/StudIA.html`×3, `banco/materiali.js`×1 | `split-materiali.js`, `cdp/prova-appunti-asincroni.js`, `cdp/prova-appunti-multipli.js`, `cdp/prova-appunto-riga.js`, `cdp/prova-callout-bolla.js`, `cdp/prova-presentazione.js`, `cdp/prova-spostamento-split.js`, `cdp/prova-studio-zaino.js` |

## Moduli UMD toccati da APPUNTI

| modulo | righe che lo usano | metodi usati | prove che lo nominano |
| --- | ---: | --- | --- |
| `AppuntiSalvataggio` | 5 | attuale, completa, inizia | `appunti-autosalvataggio.js`, `split-materiali.js` |
| `RimandiSintassi` | 24 | citazionePdfZaino, leggi, link, normalizzaCitazioni, numeroDi, scriviCap, scriviEv, scriviPdf, scriviPdfZaino, scriviVideo, trovaSelezione | `anteprima.js`, `appunti-destinazione.js`, `citazioni-zaini.js`, `lim.js`, `presentazioni-fonti.js`, `rimandi.js`, `risposte-ai.js`, `cdp/prova-citazioni-zaini.js`, `cdp/prova-gruppi-fonti.js`, `cdp/prova-lim.js`, `cdp/prova-presenta-fonti.js` |
| `AppuntiA4` | 26 | aggiorna, annota, attiva, documento, geometria, installa, muovi, pagina, pagine, posizione, regolaFigura, riseleziona, scegli, stampa | `split-materiali.js`, `cdp/prova-appunti-a4-gesti.js`, `cdp/prova-appunti-a4.js`, `cdp/prova-appunti-dizionari.js`, `cdp/prova-appunti-figure-dimensioni.js`, `cdp/prova-appunti-keyword.js`, `cdp/prova-appunti-ortografia-ui.js`, `cdp/prova-appunti-revisione.js`, `cdp/prova-appunti-strumenti.js`, `cdp/prova-chat-zaino.js`, `cdp/prova-cronologia-citazioni.js`, `cdp/prova-editor-pari.js`, `cdp/prova-proiezione-laser.js`, `cdp/prova-promemoria.js` |
| `AppuntiScrivibile` | 3 | marcaVoci, posSorgente | `scrivibile.js` |
| `AppuntiFigure` | 5 | html, inizio, leggi, scrivi | `appunti-figure.js`, `aspetto-svg.js`, `cdp/prova-appunti-a4-gesti.js`, `cdp/prova-appunti-a4.js`, `cdp/prova-appunti-figure-dimensioni.js` |
| `AppuntiFigureUI` | 7 | annota, chiudi, installa, posiziona, seleziona | `cdp/prova-appunti-a4-gesti.js`, `cdp/prova-appunti-a4.js`, `cdp/prova-appunti-annotazioni.js`, `cdp/prova-appunti-disegni.js`, `cdp/prova-appunti-figure-dimensioni.js`, `cdp/prova-figure-movimento.js` |
| `AppuntiTabelle` | 4 | daPresenta, html, leggi, scrivi | `appunti-tabelle.js`, `cdp/prova-appunti-tabelle.js` |
| `AppuntiTabelleUI` | 2 | apri | `cdp/prova-appunti-tabelle.js`, `cdp/prova-palette.js` |
| `AppuntiSegno` | 1 | dove | **nessuna** |
| `AppuntiStrumenti` | 1 | installa | `cdp/prova-appunti-ortografia-ui.js`, `cdp/prova-appunti-stili-callout.js`, `cdp/prova-appunti-strumenti.js` |
| `AppuntiAnnotaUI` | 11 | aperta, apri, chiudi, primaDiUscire | `split-materiali.js`, `cdp/prova-appunti-a4-gesti.js`, `cdp/prova-appunti-a4.js`, `cdp/prova-appunti-annotazioni.js`, `cdp/prova-appunti-figure-dimensioni.js` |
| `AppuntiCitazione` | 3 | blocco, componi, letterale | `appunti-md.js` |
| `EvidenzeAppunti` | 6 | vai, valida | `cdp/prova-appunti-keyword.js`, `cdp/prova-appunti-revisione.js` |
| `AppuntiImporta` | 3 | accetta, daTesto, tipoDalNome | `cartelle-fonti.js`, `importa-testi.js` |
| `AppuntiDocumento` | 1 | valida | `appunti-docx.js` |
| `AppuntiExportDOM` | 1 | leggi | **nessuna** |
| `AppuntiRiquadri` | 4 | icone, simbolo, stile | `riquadri.js` |
| `AppuntiElenco` | 8 | PERSONALE, noteDove, noteEtichetta, noteEtichettaAltrove, noteGroups, noteInChapter, noteMateriale, noteStessoLezione | **nessuna** |
| `UiToolbar` | 1 | appunti | `split-materiali.js` |

Escluse dal conto: 6 righe di commento che nominano una primitiva; 8 occorrenze di `data-da`/`data-edit`/classi omonime che appartengono alla mappa concettuale o ai gesti PDF.
