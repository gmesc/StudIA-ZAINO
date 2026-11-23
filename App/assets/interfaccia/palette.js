/* Una sola griglia Tailwind per i diversi editor, con la palette locale già inclusa. */
(function(){
 'use strict';const C=PresentaColori,E=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};let aperto;
 /* I COLORI RECENTI (richiesta dell'utente del 18 novembre 2026): uno solo per tutta ZAINO, in localStorage. La prima
    lettura raccoglie i vecchi posti (PresentaColori.recentiDaiVecchi); poi ogni colore scelto — dalla griglia, da un
    recente, dalla pipetta — va in testa. */
 const CHIAVE='zaino.colori.recenti';
 function recenti(){
  try{const v=localStorage.getItem(CHIAVE);if(v!=null)return C.recenti(JSON.parse(v));}catch(_){return [];}
  const vecchio=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch(_){return null;}};
  const r=C.recentiDaiVecchi({annotazioni:vecchio('zaino.pdfsegni.colori'),presenta:vecchio('studia.presenta.colori')});try{localStorage.setItem(CHIAVE,JSON.stringify(r));}catch(_){}return r;
 }
 function ricorda(v){if(!/^#[a-f0-9]{6}$/i.test(v||''))return;try{localStorage.setItem(CHIAVE,JSON.stringify(C.recenti(recenti(),v)));}catch(_){}}
 /* La griglia Tailwind. Con `recenti` (un elenco), in testa il titoletto «Colori recenti» e una riga di 11 tessere
    GRANDI, DISTANTI e INCOLONNATE come quelle dei colori (stessa griglia, stesse colonne); le vuote sono spente. */
 function griglia({valore,onSelect,recenti:usati,nessuno,pipetta}){
  const g=E('div',null,'zaino-tailwind');g.setAttribute('role','group');g.setAttribute('aria-label','Palette Tailwind');
  if(usati){
   const intestazione=E('div',null,'zaino-recenti-intestazione');
   if(pipetta)intestazione.append(pipetta);
   intestazione.append(E('span','Colori recenti','zaino-recenti-titolo'));g.append(intestazione);
   for(const [v,n] of [['none',nessuno||'Senza colore'],['#ffffff','Bianco'],['#000000','Nero']]){
    const b=E('button',null,'tbtn'),sw=E('i',null,'zaino-campione');
    b.type='button';b.dataset.fisso='';b.dataset.colore=v;b.disabled=v==='none'&&!nessuno;
    b.title=b.disabled?'Impossibile rendere l’oggetto invisibile.':n;b.setAttribute('aria-label',n);
    b.setAttribute('aria-pressed',String(!b.disabled&&valore?.toLowerCase()===v));
    if(v!=='none')sw.style.backgroundColor=v;
    b.append(sw);b.onclick=()=>onSelect(v);g.append(b);
   }
   for(let i=0;i<C.RECENTI;i++){const v=usati[i],b=E('button',null,'tbtn zaino-recente');b.type='button';b.dataset.recente=String(i);b.disabled=!v;b.title=v?'Colore recente '+(i+1)+' · '+C.etichetta(v)+' · '+v:'Colore recente '+(i+1)+' · ancora vuoto';b.setAttribute('aria-label',b.title);
    if(v){b.dataset.colore=v;b.setAttribute('aria-pressed',String(valore?.toLowerCase()===v));const sw=E('i',null,'zaino-campione');sw.style.backgroundColor=v;b.append(sw);b.onclick=()=>onSelect(v);}g.append(b);}
  }
  g.append(E('span'));for(const n of C.gradazioni)g.append(E('span',String(n),'zaino-gradazione'));
  let famiglia='';const pulsanti=[];
  for(const c of C.palette){
   if(c.famiglia!==famiglia){famiglia=c.famiglia;g.append(E('span',famiglia,'zaino-famiglia'));}
   const b=E('button',null,'tbtn'),sw=E('i',null,'zaino-campione');b.type='button';b.title=c.id+' · '+c.hex;b.setAttribute('aria-label',c.id);b.setAttribute('aria-pressed',String(valore?.toLowerCase()===c.hex));b.dataset.colore=c.hex;sw.style.backgroundColor=c.hex;b.append(sw);b.onclick=()=>onSelect(c.hex);g.append(b);pulsanti.push(b);
  }
  const attivo=pulsanti.find(b=>b.getAttribute('aria-pressed')==='true')||pulsanti[0];for(const b of pulsanti)b.tabIndex=b===attivo?0:-1;
  g.onkeydown=e=>{const i=pulsanti.indexOf(document.activeElement);if(i<0)return;const n=pulsanti.length;let j;if(e.key==='ArrowRight')j=Math.min(n-1,i+1);else if(e.key==='ArrowLeft')j=Math.max(0,i-1);else if(e.key==='ArrowDown')j=Math.min(n-1,i+11);else if(e.key==='ArrowUp')j=Math.max(0,i-11);else if(e.key==='Home')j=0;else if(e.key==='End')j=n-1;else return;e.preventDefault();pulsanti[i].tabIndex=-1;pulsanti[j].tabIndex=0;pulsanti[j].focus();};
  return g;
 }
 function campione(b,valore){b.value=valore;b.dataset.colore=valore;const nome=valore==='none'?'Nessuno':C.etichetta(valore),sw=E('i',null,'zaino-campione');sw.style.backgroundColor=valore==='none'?'transparent':valore;b.replaceChildren(sw,E('span',nome));b.title=nome+(valore==='none'?'':' · '+valore)+' · palette Tailwind';}
 function chiudi(focus=true){if(!aperto)return false;const p=aperto;aperto=null;if(p.matches(':popover-open'))p.hidePopover();p.ancora?.setAttribute('aria-expanded','false');p.remove();if(focus&&p.ancora?.getBoundingClientRect().width)p.ancora.focus({preventScroll:true});return true;}
 /* Il CORPO del menu dei colori, lo stesso ovunque (richiesta dell'utente del 18 novembre 2026: «collegali tutti allo
    stesso codice»): le azioni di chi lo apre (Automatico, Senza bordo…), «Nessuno»,
    Bianco e Nero, la pipetta e i colori recenti nella griglia. `apri` lo mette in un popover; la bolla della navbar di PRESENTA lo
    mette nel suo riquadro. azioni: [[testo, fn, premuto?, titolo?]]. prima(): chiude chi lo contiene prima della pipetta. */
 function contenuto({nome,valore,nessuno,azioni=[],onSelect,valido=()=>true,prima=()=>{}}){
  const box=E('div',null,'zaino-palette-corpo'),bar=E('div',null,'tbar zaino-palette-azioni');
  if(nome){box.setAttribute('role','group');box.setAttribute('aria-label',nome);}
  const scegli=v=>{ricorda(v);onSelect(v);};
  const pick=E('button',null,'tbtn');pick.innerHTML='<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 5 3-3a2.8 2.8 0 0 1 4 4l-3 3M12 4l8 8M14 6 4 16l-2 6 6-2L18 10M5 15l4 4"/></svg>';pick.type='button';pick.dataset.pipetta='';pick.title='Preleva un colore dallo schermo · Esc annulla';pick.setAttribute('aria-label','Pipetta: preleva un colore dallo schermo');
  pick.disabled=!window.EyeDropper;if(pick.disabled)pick.title='Pipetta non disponibile in questa versione del browser';
  pick.onclick=async()=>{prima();try{const r=await new EyeDropper().open();if(valido())scegli(r.sRGBHex);}catch(e){if(e.name!=='AbortError')window.toast?.('Impossibile prelevare il colore: '+e.message,false);}};
  // Ogni bottone ha il suo nome accessibile (come i bottoni di PRESENTA): «Nero», «Automatico», «Senza bordo»…
  for(const [testo,fn,premuto,titolo]of azioni){const b=E('button',testo,'tbtn');b.type='button';b.setAttribute('aria-label',testo);if(premuto!==undefined)b.setAttribute('aria-pressed',String(!!premuto));if(titolo)b.title=titolo;b.onclick=fn;bar.append(b);}
  if(azioni.length)box.append(bar);
  box.append(griglia({valore,nessuno,onSelect:scegli,recenti:recenti(),pipetta:pick}));return box;
 }
 function apri({ancora,nome,valore,nessuno,onSelect,valido=()=>true,azioni=[]}){
  chiudi(false);const r=ancora.getBoundingClientRect(),p=E('div',null,'popmenu zaino-palette tbar-ctl');p.popover='auto';p.ancora=ancora;p.setAttribute('role','dialog');p.setAttribute('aria-label',nome);ancora.setAttribute('aria-expanded','true');ancora.dataset.palette='true';
  const corpo=contenuto({valore,nessuno,valido,prima:()=>chiudi(false),azioni:azioni.map(([t,fn,...x])=>[t,()=>{chiudi();if(valido())fn();},...x]),onSelect:v=>{chiudi();if(valido())onSelect(v);}});
  const g=corpo.querySelector('.zaino-tailwind');p.append(corpo);(ancora.closest('dialog[open]')||document.body).append(p);aperto=p;p.showPopover();const b=p.getBoundingClientRect();p.style.left=Math.max(8,Math.min(r.left,innerWidth-b.width-8))+'px';p.style.top=Math.max(8,Math.min(r.bottom+4,innerHeight-b.height-8))+'px';p.addEventListener('toggle',e=>{if(e.newState==='closed'){if(aperto===p)aperto=null;if(aperto?.ancora!==ancora)ancora.setAttribute('aria-expanded','false');p.remove();}});const scelto=g.querySelector('.zaino-gradazione~[tabindex="0"]')||g.querySelector('[tabindex="0"]');scelto?.focus({preventScroll:true});scelto?.scrollIntoView({block:'nearest'});
  p.addEventListener('keydown',e=>e.stopPropagation());
 }
 // Escape appartiene allo strato più alto: anche gli altri gestori su window
 // devono aspettare il prossimo tasto, altrimenti chiuderebbero il pannello sotto.
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&aperto){e.preventDefault();e.stopImmediatePropagation();chiudi();}},true);
 window.ZainoPalette={griglia,contenuto,apri,campione,chiudi,recenti,aperta:()=>!!aperto};window.addEventListener('resize',()=>chiudi(false));
}());
