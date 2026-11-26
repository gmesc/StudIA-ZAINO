/* Il menu a bolla: UN elenco per tutte le tendine di ZAINO.
 *
 * Che cosa fa. Un <select> resta com'è — il campo chiuso, il suo `value`, il suo `change`, le sue
 * etichette, il suo `disabled` — e cambia solo ciò che si APRE: al posto dell'elenco nativo del
 * sistema, una bolla dell'app (`.popmenu`, popover) con le voci come `role="menuitemradio"`, quindi
 * fondo verde e spunta dalla regola unica di comandi.css. Il modulo non disegna niente di suo.
 *
 * ⚠️ Perché il <select> non viene nascosto e sostituito da un bottone. Era la prima pista, ed è
 * stata scartata misurando: nell'app ogni contesto veste i SUOI select (altezza, corpo, maiuscolo,
 * larghezza, `:has(select[hidden])`, il gemello trasparente dentro `.tendina`), decine di ascoltatori
 * e 45 prove leggono `.value` e il rettangolo del select, e la barra di PRESENTA conta i pixel. Un
 * bottone al posto del select avrebbe dovuto ricopiare tutte quelle regole contesto per contesto —
 * la trappola ④, settanta volte. Tenendo il select come campo chiuso non si sposta un pixel e non si
 * riscrive un ascoltatore: si toglie solo l'elenco nativo, che è l'unica parte fuori dal vestito
 * dell'app (e l'unica che non sa mostrare la voce scelta in verde, un peso nel suo peso, una voce
 * «non disponibile»).
 *
 * Com'è fatto. Sopra, le funzioni PURE, provate in Node (test/menu-bolla.js): quali voci esistono,
 * quale è scelta, dove va il fuoco con frecce / Inizio / Fine / lettera digitata, dove si posa la
 * bolla, che cosa succede a un valore scelto che non è più disponibile. Sotto, il cablaggio: un solo
 * ascoltatore sul documento, non uno per superficie — un select nuovo, creato da chiunque, apre la
 * bolla senza che nessuno debba ricordarsene.
 *
 * Contenuti dinamici. Le voci si leggono dal select QUANDO SI APRE, mai prima: ciò che l'app ha
 * tolto o nascosto (`hidden`) non si mostra. Un valore in uso che non è più fra i disponibili non
 * sparisce in silenzio: `opzioni()` lo tiene in elenco, spento e marcato «non disponibile», finché
 * non se ne sceglie un altro. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ZainoMenu=factory();})(typeof window==='undefined'?this:window,function(){
 'use strict';
 const NON_DISPONIBILE=' · non disponibile';
 const uguale=(a,b)=>String(a)===String(b);

 /* Le opzioni di una scelta che DIPENDE da un'altra (il font → i suoi pesi): i valori disponibili,
    più quello in uso se non è fra loro. Chi riempie un select dipendente passa da qui, così il
    valore perso si vede — nel campo chiuso e nella bolla — invece di diventare un campo vuoto.
    `nomeDi(valore)` dà il testo di ogni voce; `scelto` null, undefined o '' vuol dire «nessuno». */
 function opzioni(disponibili,scelto,nomeDi=String){
  const voci=disponibili.map(v=>({valore:v,testo:nomeDi(v)}));
  if(scelto==null||scelto===''||disponibili.some(v=>uguale(v,scelto)))return voci;
  const persa={valore:scelto,testo:nomeDi(scelto)+NON_DISPONIBILE,spenta:true,persa:true};
  /* Fra numeri (i pesi) la voce persa sta al suo posto nella scala; altrimenti in testa. */
  const numeri=typeof scelto==='number'&&disponibili.every(v=>typeof v==='number');
  const dove=numeri?voci.filter(x=>x.valore<scelto).length:0;
  voci.splice(dove,0,persa);return voci;
 }

 /* Che cosa mostra la bolla, date le opzioni com'erano nel select all'apertura: ogni opzione è
    {valore,testo,nascosta?,spenta?,scelta?,gruppo?,stile?}. Una voce nascosta non esiste — salvo
    quella IN USO, che si mostra spenta: nasconderla direbbe che non c'è niente di scelto.
    `indice` è la posizione nel select, e serve a scrivere la scelta senza confondere due voci con
    lo stesso valore. */
 function elenco(grezze){
  const voci=[];let scelta=-1;
  grezze.forEach((o,indice)=>{
   if(o.nascosta&&!o.scelta)return;
   const voce={indice,valore:o.valore,testo:o.testo,spenta:!!(o.spenta||o.nascosta)};
   if(o.gruppo)voce.gruppo=o.gruppo;if(o.stile)voce.stile=o.stile;
   if(o.nascosta&&!String(o.testo).endsWith(NON_DISPONIBILE))voce.testo=o.testo+NON_DISPONIBILE;
   if(o.scelta&&scelta<0)scelta=voci.length;
   voci.push(voce);
  });
  return {voci,scelta};
 }

 /* Dove va il fuoco con un tasto di movimento; null se il tasto non muove. Frecce col giro, come
    nei menu a bolla che l'app ha già (font, tratto); le voci spente si saltano. Da nessuna voce
    (-1) la freccia in giù va alla prima e quella in su all'ultima. */
 function passo(voci,i,tasto){
  const vive=voci.map((v,k)=>v.spenta?-1:k).filter(k=>k>=0);if(!vive.length)return null;
  const qui=vive.indexOf(i);
  if(tasto==='ArrowDown'){if(qui>=0)return vive[(qui+1)%vive.length];const dopo=vive.find(k=>k>i);return dopo===undefined?vive[0]:dopo;}
  if(tasto==='ArrowUp'){if(qui>=0)return vive[(qui-1+vive.length)%vive.length];const prima=vive.filter(k=>k<i);return i<0||!prima.length?vive[vive.length-1]:prima[prima.length-1];}
  if(tasto==='Home'||tasto==='PageUp')return vive[0];
  if(tasto==='End'||tasto==='PageDown')return vive[vive.length-1];
  return null;
 }

 /* La lettera digitata, come in un select nativo: le lettere battute di seguito (entro `PAUSA` ms)
    fanno una parola e si va alla prima voce che comincia così; la stessa lettera ripetuta passa alla
    voce successiva con quell'iniziale. Accenti e maiuscole non contano. `stato` è {testo,quando} e
    torna aggiornato; `i` è la voce da cui si parte, e non cambia se niente combacia. */
 const PAUSA=700;
 const piana=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 function digita(voci,i,stato,carattere,ora){
  const c=piana(carattere);if(!c)return {i,stato};
  const seguito=!!stato&&ora-stato.quando<=PAUSA,testo=seguito?stato.testo+c:c,nuovo={testo,quando:ora};
  const ripetuta=testo.length>1&&[...testo].every(x=>x===testo[0]),cerco=ripetuta?testo[0]:testo;
  const n=voci.length,combacia=k=>!voci[k].spenta&&piana(voci[k].testo).startsWith(cerco);
  /* Una parola che cresce resta sulla voce dov'è, se combacia ancora; una lettera sola (nuova o
     ripetuta) cerca dalla voce dopo. */
  const da=testo.length>1&&!ripetuta?Math.max(i,0):i+1;
  for(let p=0;p<n;p++){const k=((da+p)%n+n)%n;if(combacia(k))return {i:k,stato:nuovo};}
  return {i,stato:nuovo};
 }

 /* Dove si posa la bolla: sotto l'ancora e allineata a sinistra, come le bolle dell'app; sopra se
    sotto non ci sta e sopra c'è più posto; mai fuori dalla finestra, e con un'altezza massima così
    un elenco lungo scorre invece di uscire. Tutto in pixel della finestra. */
 function posto(ancora,misura,finestra,{margine=8,stacco=4}={}){
  const sotto=finestra.height-ancora.bottom-stacco-margine,sopra=ancora.top-stacco-margine;
  const su=misura.height>sotto&&sopra>sotto,spazio=Math.max(su?sopra:sotto,0),alta=Math.min(misura.height,spazio);
  const largo=Math.min(misura.width,finestra.width-2*margine);
  return {left:Math.max(margine,Math.min(ancora.left,finestra.width-largo-margine)),top:su?ancora.top-stacco-alta:ancora.bottom+stacco,maxHeight:spazio,sopra:su};
 }

 const api={opzioni,elenco,passo,digita,posto,NON_DISPONIBILE,PAUSA};
 if(typeof document==='undefined')return api;

 /* ---- Il cablaggio ---------------------------------------------------------------------------
    Vale per OGNI <select> a tendina dell'app (non `multiple`, non a elenco): nessuna superficie
    deve chiamare niente. Un select che deve restare nativo lo dichiara con `data-menu-nativo` e una
    riga di perché. */
 const E=(tag,testo,classe)=>{const e=document.createElement(tag);if(testo)e.textContent=testo;if(classe)e.className=classe;return e;};
 const tendina=s=>s instanceof HTMLSelectElement&&!s.multiple&&s.size<=1&&!s.hasAttribute('data-menu-nativo');
 const nome=s=>s.getAttribute('aria-label')||s.labels?.[0]?.textContent.trim()||s.title||'Scelta';
 function grezze(s){return [...s.options].map(o=>({valore:o.value,testo:o.label||o.textContent,nascosta:o.hidden,spenta:o.disabled||!!o.parentElement.disabled,scelta:o.selected,
  gruppo:o.parentElement instanceof HTMLOptGroupElement?o.parentElement.label:'',stile:o.getAttribute('style')||''}));}
 let aperta=null;
 function chiudi(){if(aperta?.bolla.matches(':popover-open'))aperta.bolla.hidePopover();}
 /* La scelta si scrive nel select e parte da lì: `input` e poi `change`, che risalgono, come dopo
    un gesto sull'elenco nativo. Chi ascolta non sa che l'elenco è cambiato. */
 function scegli(s,voce){
  if(voce.spenta)return;chiudi();if(!s.isConnected||s.disabled)return;
  if(s.selectedIndex===voce.indice)return;
  s.selectedIndex=voce.indice;s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));
 }
 function apri(s){
  if(s.disabled||!s.isConnected)return;
  s.dispatchEvent(new Event('zaino-menu-aperto'));
  const {voci,scelta}=elenco(grezze(s));if(!voci.length)return;
  chiudi();
  /* ⚠️ `tbar-ctl`: la bolla ha UNA scala, quella dei controlli grandi, dovunque si apra. Senza, le
     voci prendevano la scala di dove la bolla veniva appesa — 40 px nel dialogo delle tabelle, 27 nel
     corpo della pagina — e quaranta tendine avevano il campo alto 40 e le voci alte 27 (giro di tutte
     le superfici, 17 novembre 2026). 40 è la scala che l'utente ha guardato e approvato, ed è quella
     dei menu a bolla che l'app aveva già (font, tratto, stile del paragrafo). */
  const bolla=E('div',null,'popmenu presenta-menu menu-bolla tbar-ctl'),lista=E('div',null,'menu-bolla-voci');bolla.popover='auto';lista.setAttribute('role','menu');lista.setAttribute('aria-label',nome(s));
  const asse=s.dataset.menuAllineamento,tipo=s.parentElement.dataset.tipo,icona=tipo==='bordi'?window.ZainoTipografia.iconaBordi:tipo==='freccia'?window.ZainoTipografia.iconaFreccia:null;
  if(icona){lista.classList.add('menu-bolla-bordi');lista.setAttribute('aria-orientation','horizontal');}
  if(asse){bolla.classList.add('presenta-menu-allineamento');lista.className='tbar';lista.setAttribute('role','group');}
  let gruppo='';
  const bottoni=voci.map((voce,k)=>{
   /* Il titolo di un gruppo (<optgroup>) è la testatina dei menu contestuali dell'app, `.ctx-head`:
      la sua regola, nel monolite, ha due portatori (`.ctxmenu` e `.menu-bolla`). */
   if(voce.gruppo&&voce.gruppo!==gruppo){const t=E('div',voce.gruppo,'ctx-head');t.setAttribute('role','presentation');lista.append(t);}gruppo=voce.gruppo||'';
   const b=E('button',null,'tbtn');b.type='button';b.dataset.valore=voce.valore;
   if(voce.spenta)b.setAttribute('aria-disabled','true');
   /* Lo stile scritto sull'opzione (il peso nel suo peso, un font nel suo disegno) l'elenco nativo
      di macOS lo ignorava: qui si vede. */
   if(asse){
    b.setAttribute('aria-pressed',String(k===scelta));b.title=nome(s)+' · '+voce.testo;b.setAttribute('aria-label',b.title);
    b.innerHTML=window.ZainoTipografia.iconaAllineamento(voce.valore,asse==='verticale');
   }else{
    b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(k===scelta));
    if(icona){b.innerHTML=icona(voce.valore);b.title=voce.testo;b.setAttribute('aria-label',voce.testo);}
    else{const testo=E('span',voce.testo);if(voce.stile)testo.style.cssText=voce.stile;b.append(testo);}
   }
   b.onclick=()=>scegli(s,voce);lista.append(b);return b;});
  bolla.append(lista);
  /* ⚠️ Dove si appende. Dentro un <dialog> modale la bolla deve stare NEL dialogo: fuori sarebbe
     inerte, cioè visibile e sorda ai clic. Dentro un popover (le bolle e i pannelli di PRESENTA)
     deve stare NEL popover: un popover «auto» chiude gli altri che non lo contengono, e la bolla di
     scrittura di PRESENTA si toglie a ogni pressione fuori da sé.
     Nei banchi con tema proprio la bolla eredita i colori dal banco. */
  const radice=s.closest('dialog,[popover],[data-tema-banco]');(radice||document.body).append(bolla);
  const a=s.getBoundingClientRect();bolla.style.minWidth=Math.ceil(a.width)+'px';bolla.showPopover();
  const q=bolla.getBoundingClientRect(),p=posto(a,{width:q.width,height:q.height},{width:innerWidth,height:innerHeight});
  Object.assign(bolla.style,{left:p.left+'px',top:p.top+'px',maxHeight:p.maxHeight+'px'});
  const fuoco=k=>{if(k==null||k<0)return;bottoni[k].focus({preventScroll:true});bottoni[k].scrollIntoView({block:'nearest'});};
  const mia=aperta={bolla,per:s,voci,bottoni,fuoco,battuto:null},etichetta=s.getAttribute('aria-label');s.setAttribute('aria-expanded','true');
  bolla.addEventListener('toggle',e=>{if(e.newState!=='closed')return;
   /* Il fuoco torna al campo, ma solo se era rimasto nella bolla: chi ha chiuso cliccando un altro
      campo deve restare lì. */
   const dentro=bolla.contains(document.activeElement)||document.activeElement===document.body||!document.activeElement;
   bolla.remove();s.removeAttribute('aria-expanded');if(aperta===mia)aperta=null;
   /* ⚠️ Chi ascolta il `change` può aver RIFATTO il pannello (il dialogo delle tabelle e PRESENTA
      ridisegnano i campi a ogni scelta): il select di prima non c'è più, e il fuoco cadrebbe nel
      vuoto. Lo prende il suo erede, cioè il select con lo stesso id o lo stesso nome nello stesso posto. */
   const dove=radice?.isConnected?radice:document,erede=s.isConnected?s:s.id&&dove.querySelector('select#'+CSS.escape(s.id))||etichetta&&[...dove.querySelectorAll('select')].find(x=>x.getAttribute('aria-label')===etichetta);
   if(dentro&&erede&&!erede.disabled)erede.focus({preventScroll:true});});
  fuoco(scelta>=0?scelta:passo(voci,-1,'ArrowDown'));
 }
 /* ⚠️ Due tempi, e tutti e due servono. Sul MOUSEDOWN, in cattura, si ferma l'elenco nativo: è lì, non
    sul click, che Chromium lo apre (e il fuoco, che il preventDefault toglie, si rimette a mano). La
    bolla si apre invece sul CLICK: un popover aperto sul mousedown lo richiude da sé il rilascio dello
    stesso clic, che per lui è «un clic fuori» (visto rosso in prova-menu-bolla.js: la bolla non c'era).
    Un secondo clic sul campo a bolla aperta la chiude e basta. ⚠️ Che fosse aperta si guarda al
    MOUSEDOWN, prima che il rilascio la chiuda, e non con un tempo: una pausa «non riaprire per 400 ms»
    mangiava anche il clic di chi la riapre subito (visto rosso nella stessa prova). */
 const colpita=e=>{const s=e.button===0&&e.target instanceof Element&&e.target.closest('select');return s&&tendina(s)&&!s.disabled?s:null;};
 let premuto=null,eraAperta=false;
 document.addEventListener('mousedown',e=>{const s=premuto=colpita(e);if(!s)return;eraAperta=aperta?.per===s;e.preventDefault();s.focus({preventScroll:true});},true);
 /* Solo il clic nato sul campo apre: quello che un'etichetta gira al suo select gli dà il fuoco e
    basta, come ha sempre fatto. */
 document.addEventListener('click',e=>{const s=colpita(e),mio=s&&s===premuto;premuto=null;if(!mio)return;
  if(eraAperta){chiudi();return;}
  apri(s);
 },true);
 /* La tastiera, in cattura sulla FINESTRA: prima di ogni scorciatoia dell'app.
    Sul campo, i tasti che aprivano l'elenco nativo aprono la bolla; le lettere restano al select, che
    da chiuso sceglie già da sé la voce con quell'iniziale.
    ⚠️ Dentro la bolla i tasti si fermano QUI. Le scorciatoie dell'app risparmiano chi scrive in un
    <select> (cinque guardie le esentano per nome), ma a bolla aperta il fuoco sta su una voce, che
    select non è: senza questo, le frecce avrebbero spostato anche l'oggetto scelto in PRESENTA e una
    lettera avrebbe fatto partire un comando. Invio, Spazio ed Esc non hanno bisogno di arrivare a
    nessuno: premere un bottone e chiudere un popover sono azioni del browser. */
 window.addEventListener('keydown',e=>{
  const s=e.target;
  if(s instanceof HTMLSelectElement){if(!tendina(s)||e.ctrlKey||e.metaKey||!['ArrowDown','ArrowUp',' ','Enter','F4'].includes(e.key))return;e.preventDefault();e.stopPropagation();apri(s);return;}
  if(!aperta||!(s instanceof Element)||!aperta.bolla.contains(s))return;
  e.stopPropagation();const {voci,bottoni,fuoco}=aperta,qui=bottoni.indexOf(document.activeElement);
  if(e.key==='Tab'){e.preventDefault();chiudi();return;}
  const orizzontale=aperta.per.dataset.menuAllineamento||['bordi','freccia'].includes(aperta.per.parentElement?.dataset.tipo);
  const tasto=orizzontale?({ArrowLeft:'ArrowUp',ArrowRight:'ArrowDown'}[e.key]||e.key):e.key;
  const k=passo(voci,qui,tasto);if(k!=null){e.preventDefault();fuoco(k);return;}
  if(e.key.length===1&&e.key!==' '&&!e.ctrlKey&&!e.metaKey&&!e.altKey){const r=digita(voci,qui,aperta.battuto,e.key,e.timeStamp);aperta.battuto=r.stato;e.preventDefault();fuoco(r.i);}
 },true);
 for(const tipo of ['keyup','keypress'])window.addEventListener(tipo,e=>{if(aperta&&e.target instanceof Element&&aperta.bolla.contains(e.target)&&e.key!=='Enter'&&e.key!==' ')e.stopPropagation();},true);
 return Object.assign(api,{apri,chiudi,tendina});
});
