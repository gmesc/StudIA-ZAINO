/* interfaccia/finestra.js — la barra del titolo delle finestre di ZAINO (la veste di Squig, interfaccia/finestra.css).
   Richiesta dell'utente del 17 novembre 2026: angoli arrotondati e, in alto a destra, le icone Annulla e conferma — per
   tutte le finestre. Ogni finestra costruita in JS prende la barra da qui, così sono tutte collegate allo stesso codice:
   il titolo, i comandi della finestra (`prima`), lo spazio, la x e la spunta. La x è .zaino-annulla (rossa al passaggio);
   senza `conferma` la finestra ha la sola x.
   `chiudi` e `conferma` sono {nome, fn} oppure un bottone già fatto (PRESENTA usa il suo, che gestisce gli errori);
   `prima`: i comandi della finestra subito dopo il titolo; `destra`: quelli a destra, prima della x;
   `dentro`: la barra già creata da riempire (le finestre che la tengono in una variabile). */
(function(){
 'use strict';
 function icona(nome,simbolo,fn){const e=document.createElement('button');e.type='button';e.className='tbtn';UiIcone.imposta(e,simbolo,nome);e.setAttribute('aria-label',nome);if(fn)e.onclick=fn;return e;}
 const bottone=(v,simbolo)=>!v?null:v instanceof Element?v:icona(v.nome,simbolo,v.fn);
 /** @returns {{barra:HTMLElement,titolo:HTMLElement,chiudi:HTMLButtonElement|null,conferma:HTMLButtonElement|null}} */
 function barra({titolo,chiudi,conferma,prima=[],destra=[],dentro}){
  const bar=dentro||document.createElement('div');bar.classList.add('tbar','zaino-modale-barra');
  const t=titolo instanceof Element?titolo:document.createElement('strong');if(!(titolo instanceof Element))t.textContent=titolo;
  const x=bottone(chiudi,'x'),ok=bottone(conferma,'check'),spazio=document.createElement('span');spazio.className='tbspazio';
  x?.classList.add('zaino-annulla');bar.append(t,...prima.filter(Boolean),spazio,...destra.filter(Boolean),...[x,ok].filter(Boolean));
  return {barra:bar,titolo:t,chiudi:x,conferma:ok};
 }
 window.ZainoFinestra={barra,icona};
})();
