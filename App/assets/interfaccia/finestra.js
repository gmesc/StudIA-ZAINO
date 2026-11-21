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
 /* Il titolo tagliato coi puntini (finestra.css: sempre 17 px) dice il nome intero nel suggerimento, al passaggio del
    puntatore, in TUTTE le finestre: anche in quelle scritte in HTML e in quelle che cambiano titolo mentre sono aperte. Un
    suggerimento che la finestra mette da sé (la Citazione, col nome completo della fonte) non si tocca. */
 document.addEventListener('pointerover',e=>{
  const t=e.target instanceof Element&&e.target.closest('.zaino-modale>.tbar:first-child>strong');if(!t)return;
  const mio=t.hasAttribute('data-titolo-intero');if(t.hasAttribute('title')&&!mio)return;
  if(t.scrollWidth>t.clientWidth+1){t.title=t.textContent.trim();t.setAttribute('data-titolo-intero','');}
  else if(mio){t.removeAttribute('title');t.removeAttribute('data-titolo-intero');}
 },true);
 /* IL FUOCO ALL'APERTURA VA ALLA FINESTRA, mai a un campo né a un bottone (decisione dell'utente del 19 novembre 2026, gesti 2:
    «Sì, ovunque»; il modello sono gli editor di TUNING). Si clicca nel campo prima di scrivere.
    ⚠️ DA CHE PARTE STA UN PANNELLO NUOVO (decisione dell'utente, gesti 2). Il fuoco automatico in un campo c'è SOLO dove il
    pannello esiste per scrivere o per cercare:
    - le cinque ricerche: «Cerca nel corso», «Cerca nel documento», «Cerca nell'album», le emoji, «Cita un materiale»;
    - «Modifica testo» e i campi brevi di PRESENTA;
    - la chat.
    Nelle finestre e in tutti gli altri pannelli (anche a comparsa: «Crea uno zaino», il menu dei righelli…) il fuoco va al
    contenitore, con ZainoFinestra.fuoco. I menu e le liste mettono il fuoco sulla loro voce, come vuole il disegno dei menu. Il browser, da solo, mette il
    fuoco sul primo elemento della finestra, cioè quasi sempre sulla x della barra: e Invio la premeva.
    Chi usa solo la tastiera arriva al primo campo con UN Tab: dalla finestra il Tab salta i comandi della barra del titolo e
    va al primo elemento del contenuto (o a quello segnato `data-primo-campo`). Maiusc+Tab fa il giro normale. */
 const FOCALIZZABILI='input:not([type=hidden]),select,textarea,button,a[href],summary,iframe,[tabindex]:not([tabindex="-1"]),[contenteditable=""],[contenteditable=true]';
 function fuoco(f){if(!f)return;f.tabIndex=-1;f.setAttribute('data-fuoco-finestra','');f.focus({preventScroll:true});}
 function primoCampo(f){
  const segnato=f.querySelector('[data-primo-campo]');if(segnato&&segnato.getClientRects().length)return segnato;
  return [...f.querySelectorAll(FOCALIZZABILI)].find(e=>!e.closest('.zaino-modale>.tbar:first-child')&&!e.disabled&&!e.closest('[hidden],[inert]')&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden')||null;
 }
 document.addEventListener('keydown',e=>{
  if(e.key!=='Tab'||e.shiftKey||e.altKey||e.ctrlKey||e.metaKey)return;
  const f=document.activeElement;if(!(f instanceof Element)||!f.hasAttribute('data-fuoco-finestra'))return;
  const p=primoCampo(f);if(!p)return;e.preventDefault();p.focus();
  // come il Tab del browser: un campo di testo raggiunto col Tab ha il suo testo selezionato
  if(p.matches('input:is([type=text],[type=search],[type=url],[type=email],[type=number],:not([type])),textarea'))p.select?.();
 },true);
 function chiediConferma(titolo,messaggio,azione){
  return new Promise(resolve=>{
   const d=document.createElement('dialog'),testo=document.createElement('p');
   d.className='zaino-modale tbar-ctl zaino-conferma';d.setAttribute('aria-label',titolo);testo.textContent=messaggio;
   const fine=ok=>{if(d.open)d.close();d.remove();resolve(ok);};
   d.append(barra({titolo,chiudi:{nome:'Annulla',fn:()=>fine(false)},conferma:{nome:azione,fn:()=>fine(true)}}).barra,testo);
   d.addEventListener('cancel',e=>{e.preventDefault();fine(false);});
   document.body.append(d);d.showModal();fuoco(d);
  });
 }
 window.ZainoFinestra={barra,icona,fuoco,chiediConferma};
})();
