#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
LAVORO=$(mktemp -d /tmp/studia-zaino-prova-XXXXXX)
PORTA=${STUDIA_PORTA:-8999}
PID_APP=''
# ⚠️ L'app di prova non deve credersi NASCOSTA quando un'altra finestra la copre. Chromium
# segna «hidden» una finestra coperta per intero; il motore delle animazioni di PRESENTA
# (anime.js, pauseOnDocumentHidden) allora si mette in pausa, e una prova che aspetta la fine
# di un'animazione scade — a corse alterne, secondo che cosa c'è davanti sullo schermo di chi
# sta lavorando. Misurato il 16 novembre 2026 in prova-pretext.js: «visibilita: hidden,
# motore.pausa: true». Queste opzioni valgono solo per l'esemplare di prova.
VISIBILE='--disable-features=CalculateNativeWinOcclusion,MacWebContentsOcclusion --disable-backgrounding-occluded-windows --disable-renderer-backgrounding'
# ⚠️ Le barre di scorrimento seguono il Mac, non l'app: con un mouse collegato macOS le tiene sempre
# visibili, e ogni colonna che scorre perde una quindicina di pixel. Il 17 novembre 2026 le prove di
# PRESENTA sono passate la mattina e cadute tutte un'ora dopo, sullo stesso codice e anche su quello
# vecchio: nel frattempo era stato collegato un mouse, e nella riga della tipografia (larga 588 px,
# sul filo) «Dimensione testo» finiva nel menu «…». Le barre si fissano in sovrimpressione per il solo
# lancio, col dominio degli argomenti di Cocoa: nessuna impostazione del Mac viene toccata.
BARRE='-AppleShowScrollBars WhenScrolling'
# La cartella resta disponibile finché l’istanza che l’ha aperta non è uscita.
. bin/lucchetto-prove.sh
trap 'if [ -n "$PID_APP" ]; then kill "$PID_APP" 2>/dev/null || true; wait "$PID_APP" 2>/dev/null || true; fi; rm -rf "$LAVORO"; lascia_lucchetto' EXIT
# ⚠️ Un TERM o un Ctrl-C devono passare dall'uscita ordinata qui sopra: senza questa riga il
# segnale chiude lo script e l'app di prova resta viva sulla porta (successo il 16 novembre).
trap 'exit 143' INT TERM
# Prima di ogni altra cosa: se un'altra campagna è in corso, si aspetta che finisca.
prendi_lucchetto
if lsof -nP -iTCP:"$PORTA" -sTCP:LISTEN >/dev/null 2>&1; then echo 'Porta di prova occupata'; exit 1; fi
mkdir -p "$LAVORO/dati" "$LAVORO/vault"
node - "$LAVORO" <<'JS'
const fs=require('fs'),path=require('path'),dir=process.argv[2],v=path.join(dir,'vault');
(async()=>{
require('./lib/zaini').crea(v,'Biologia');require('./lib/zaini').crea(v,'Storia');
require('./lib/appunti').save(v,'biologia',null,{title:'Fotosintesi'},'La fotosintesi converte la luce solare in energia chimica.');
require('./lib/appunti').save(v,'biologia',null,{title:'Cellule'},'Le cellule contengono organelli.');
const {PDFDocument,StandardFonts}=require('pdf-lib');
for(const titolo of ['Botanica','Biologia cellulare']){
 const doc=await PDFDocument.create(),font=await doc.embedFont(StandardFonts.Helvetica);
 for(let n=1;n<=3;n++)doc.addPage().drawText(titolo+' - pagina '+n,{x:40,y:700,font,size:18});
 const file=path.join(dir,titolo+'.pdf');fs.writeFileSync(file,await doc.save());
 const pdfDir=path.join(v,'Zaini/biologia/MATERIALI/PDF');fs.mkdirSync(pdfDir,{recursive:true});
 fs.copyFileSync(file,path.join(pdfDir,(titolo==='Botanica'?'01 ':'02 ')+titolo+'.pdf'));
}
if(process.env.STUDIA_RAG_MODEL){
 const M=require('./lib/rag-modello');if(!M.pronto(process.env.STUDIA_RAG_MODEL))throw Error('Modello della prova non pronto');
 const models=path.join(dir,'dati','rag-model');fs.mkdirSync(models,{recursive:true});
 fs.cpSync(path.resolve(process.env.STUDIA_RAG_MODEL),path.join(models,M.REV),{recursive:true,mode:fs.constants.COPYFILE_FICLONE});
}
fs.mkdirSync(path.join(v,'Corsi','corso-nascosto'),{recursive:true});
fs.writeFileSync(path.join(dir,'dati','config.json'),JSON.stringify({vaultPath:v,onboardingFatto:true}));
})().catch(e=>{console.error(e);process.exitCode=1;});
JS
./node_modules/.bin/electron test/electron-chat-app.js --user-data-dir="$LAVORO/dati" --remote-debugging-port="$PORTA" $VISIBILE $BARRE > "$LAVORO/app.log" 2>&1 &
PID_APP=$!
for _ in $(seq 1 40); do if curl -sf "http://127.0.0.1:$PORTA/json/version" >/dev/null; then break; fi; sleep 0.25; done
# Registro delle prove sullo zaino «biologia» fabbricato qui. Mantieni l’ordine
# delle campagne e iscrivi in questo elenco le nuove prove che usano questa fixture.
# `prova-squig.js` apre la tessera Squig e scarta dal dialogo di TUNING.
# `prova-lim.js` apre dalla testata le lavagnate salvate e applica l’interlinea dalla barra.
PROVE=(prova-appunti-pesi.js prova-promemoria.js prova-appunti-stili-callout.js prova-appunti-revisione.js prova-appunti-dizionari.js prova-appunti-keyword.js prova-appunti-ortografia-ui.js prova-appunti-dizionario-personale.js prova-banco-dizionario.js prova-appunti-strumenti.js prova-appunti-elenchi.js prova-proiezione-spot.js prova-appunti-figure-dimensioni.js prova-appunti-a4-gesti.js prova-proiezione-laser.js prova-appunti-a4.js prova-appunti-evidenze-pdf.js prova-fonti-multipli.js prova-figure-movimento.js prova-appunti-annotazioni.js prova-fonti-toolbar.js prova-pdf-annotazioni.js prova-appunti-multipli.js prova-fonti-sottolineature-layout.js prova-ui-allineamenti.js prova-presenta-cronologia.js prova-pretext.js prova-mappe-bordi.js prova-drawably.js prova-squig.js prova-squig-colonna.js prova-tuning.js prova-tuning-preset.js prova-tuning-disposizioni.js prova-tuning-sfondi.js prova-tuning-impaginazione.js prova-tuning-righelli.js prova-stili-community.js prova-appunti-cursore.js prova-mappe-video.js prova-palette.js prova-aspetto-mappe.js prova-lim.js prova-presentazione.js prova-presenta-fondazioni.js prova-presenta-fonti.js prova-presenta-editor.js prova-presenta-elenco.js prova-presenta-controlli.js prova-presenta-righelli.js prova-presenta-navbar-bubble.js prova-presenta-elementi.js prova-citazioni-zaini.js prova-sicurezza.js prova-sicurezza-impostazioni.js prova-album-unificato.js prova-topbar-zaino.js prova-chat-zaino.js prova-chat-stile.js prova-gruppi-fonti.js prova-callout-bolla.js prova-editor-pari.js prova-appunti-reattivi.js prova-appunti-asincroni.js prova-spostamento-split.js prova-banco-riduzione.js prova-cronologia-citazioni.js prova-chat-fonti.js prova-rag-download.js prova-costi-zaini.js prova-sidebar-schede.js prova-studio-zaino.js prova-indice-adattivo.js prova-rag-locale.js prova-percorso-studio.js prova-studio-essenziale.js prova-ripasso-elenco.js prova-schede-citazioni.js prova-chiusura-split.js prova-toolbar-essenziali.js prova-gerarchia-sidebar.js prova-indicatori-materiali.js prova-appunti-docx.js prova-appunti-tabelle.js prova-menu-bolla.js prova-menu-bolla-app.js prova-tabelle-celle-incolla.js prova-appunti-font.js prova-chevron.js prova-campi.js prova-sidebar-azioni.js prova-appunti-resa.js prova-appunti-disegni.js prova-appunti-banchi-reattivi.js prova-appunti-visuale.js prova-appunti-visuale-parita.js prova-stampa.js prova-crediti.js prova-finestre.js prova-impostazioni-pannello.js)
# Un sottoinsieme mirato: bash bin/prova-zaino.sh prova-callout-bolla.js
if [ "$#" -gt 0 ]; then PROVE=("$@"); fi
KO=0
for p in "${PROVE[@]}"; do
  echo ""
  echo "── $p ───────────────────────────────────────────"
  if ! STUDIA_PORTA="$PORTA" node "test/cdp/$p"; then KO=$((KO+1)); fi
done
if [ "$KO" -ne 0 ]; then cat "$LAVORO/app.log"; echo ""; echo "✗ $KO prove fallite"; exit 1; fi
echo ""
echo "✓ le prove dello zaino sono verdi"
