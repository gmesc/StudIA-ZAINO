#!/bin/bash
# Una campagna di prove UI alla volta sulla macchina, qualunque porta usi.
#
# ⚠️ Perché esiste. La porta di debug dice solo «questo numero è libero»: due chat con due
# porte diverse lanciano due app di prova insieme, e la guida (§6.1, regola 3) dice che cosa
# succede — si rubano il fuoco, si rallentano a vicenda, e le attese scritte per una macchina
# scarica scadono. Il 16 novembre 2026, con tre chat al lavoro, ogni suite intera della sera
# aveva due rosse DIVERSE (pretext, presenta-editor, figure-dimensioni, studio-zaino), tutte
# verdi da sole; una chat ha poi dichiarato di aver lanciato una corsa sopra la suite di
# un'altra. «Controlla la porta dell'altro prima di partire» era una regola da ricordare:
# questo la fa rispettare ai due runner.
#
# Si usa con `. bin/lucchetto-prove.sh` e poi `prendi_lucchetto`; il rilascio va nel trap
# d'uscita del runner (`lascia_lucchetto`). Il lucchetto è una cartella, perché `mkdir` o
# riesce o fallisce, senza vie di mezzo; dentro c'è il PID di chi lo tiene, e un lucchetto il
# cui PID non esiste più si considera abbandonato.
LUCCHETTO="${STUDIA_LUCCHETTO:-/tmp/studia-campagna-prove.lock}"
MIO_LUCCHETTO=''
prendi_lucchetto() {
  local attesa=0 pid massimo="${STUDIA_ATTESA_LUCCHETTO:-1800}"
  while ! mkdir "$LUCCHETTO" 2>/dev/null; do
    pid="$(cat "$LUCCHETTO/pid" 2>/dev/null || true)"
    if [ -n "$pid" ] && ! kill -0 "$pid" 2>/dev/null; then
      echo "  lucchetto abbandonato dal PID $pid, che non esiste più: lo tolgo"
      rm -rf "$LUCCHETTO"; continue
    fi
    if [ "$attesa" -eq 0 ]; then echo "  un'altra campagna di prove è in corso (PID ${pid:-ancora ignoto}): aspetto che finisca"; fi
    if [ "$attesa" -ge "$massimo" ]; then echo "✗ dopo $attesa secondi l'altra campagna non è finita: rinuncio"; return 1; fi
    sleep 5; attesa=$((attesa+5))
  done
  echo "$$" > "$LUCCHETTO/pid"; MIO_LUCCHETTO=1
  if [ "$attesa" -gt 0 ]; then echo "  l'altra campagna è finita dopo $attesa secondi: parto"; fi
  return 0
}
lascia_lucchetto() {
  if [ -n "$MIO_LUCCHETTO" ]; then rm -rf "$LUCCHETTO"; MIO_LUCCHETTO=''; fi
}
