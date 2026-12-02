/* Comandi dell'editor Markdown, condivisi dai nove banchi. */
(function(){
 'use strict';
 let worker,richiesta=0;const inviati=new Set();const attese=new Map();
 const elenchiPerBanco=new WeakMap();
 function fermaOrtografia(){
  worker?.terminate();worker=null;inviati.clear();
  for(const p of attese.values()){clearTimeout(p.timer);p.reject(Error('Controllo ortografico non disponibile'));}
  attese.clear();
 }
 async function ortografia(dati){
  if(dati.parole){
   const parole=dati.parole.filter(p=>!AppuntiDizionari.parolaPersonale(p));
   if(!parole.length)return [];
   dati={...dati,parole};
  }else if(dati.parola && AppuntiDizionari.parolaPersonale(dati.parola))return [];
  const dizionari=await AppuntiDizionari.carica(dati.lingua,inviati);
  if(!worker){
   worker=new Worker('assets/appunti/vendor/ortografia-worker.js');
   worker.onmessage=({data})=>{const p=attese.get(data.id);if(!p)return;attese.delete(data.id);clearTimeout(p.timer);data.errore?p.reject(Error(data.errore)):p.resolve(data.risultato);};
   worker.onerror=fermaOrtografia;
  }
  return new Promise((resolve,reject)=>{const id=++richiesta;attese.set(id,{resolve,reject,timer:setTimeout(fermaOrtografia,15000)});worker.postMessage({...dati,id,dizionari});dizionari.forEach(d=>inviati.add(d.id));});
 }
 function bottone(nome,icona,fn){const b=document.createElement('button');b.type='button';b.className='tbtn no-disable';b.title=nome;b.setAttribute('aria-label',nome);b.innerHTML=UiIcone.svg(icona);b.onclick=fn;return b;}
 function popup(ancora,nome,contestuale=false){
  document.querySelectorAll('.note-strumenti-menu:popover-open').forEach(e=>e.hidePopover());
  const p=document.createElement('div');p.className='note-strumenti-menu';p.popover=contestuale?'manual':'auto';p.setAttribute('role','dialog');p.setAttribute('aria-label',nome);
  const r=ancora.getBoundingClientRect?ancora.getBoundingClientRect():ancora;
  function posiziona(){
   p.style.left=Math.max(8,Math.min(r.left,innerWidth-p.offsetWidth-8))+'px';
   const sotto=r.bottom+6,sopra=r.top-p.offsetHeight-6;
   p.style.top=Math.max(8,Math.min(sotto+p.offsetHeight<=innerHeight-8?sotto:sopra,innerHeight-p.offsetHeight-8))+'px';
  }
  const fuoco=document.activeElement;
  const fuori=e=>{if(!p.contains(e.target))p.hidePopover();};
  const esc=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();p.hidePopover();if(fuoco?.isConnected)fuoco.focus({preventScroll:true});}};
  document.body.append(p);p.showPopover();posiziona();
  // Il popover automatico si chiude al rilascio dello stesso clic destro che lo apre.
  if(contestuale){document.addEventListener('pointerdown',fuori,true);document.addEventListener('keydown',esc,true);}
  const misura=new ResizeObserver(posiziona);misura.observe(p);
  p.addEventListener('toggle',()=>{if(!p.matches(':popover-open')){misura.disconnect();document.removeEventListener('pointerdown',fuori,true);document.removeEventListener('keydown',esc,true);p.remove();}});return p;
 }
 /* Il menu dei suggerimenti per una parola segnata, sotto il rettangolo `r`. Uno solo per l'editor
    Markdown e per la Scrittura visuale (AppuntiVisuale): cambia solo chi scrive la correzione.
    `attuale()` dice se il testo è ancora quello del clic; `segui(chiudi,invalidato)` aggancia chi
    chiude il menu (scorrere, modificare) e rende chi lo sgancia; `applica(t)` scrive la parola. */
 async function suggerimenti(r,parola,{attuale,segui,applica}){
  const linguaScelta=AppuntiDizionari.lingua(),valido=()=>attuale()&&AppuntiDizionari.lingua()===linguaScelta&&!AppuntiDizionari.parolaPersonale(parola);
  const fuoco=document.activeElement,p=popup(r,'Suggerimenti ortografici',true);
  const proposte=document.createElement('div'),aggiungi=document.createElement('button');
  proposte.textContent='Suggerimenti…';proposte.setAttribute('aria-busy','true');
  aggiungi.type='button';aggiungi.textContent='Aggiungi «'+parola+'» al dizionario personale';
  p.append(proposte,document.createElement('hr'),aggiungi);
  p.tabIndex=-1;p.focus({preventScroll:true});
  const chiudi=()=>{if(p.matches(':popover-open'))p.hidePopover();};
  const invalidato=()=>{if(!valido())chiudi();};
  aggiungi.onclick=()=>{
   if(!valido()){chiudi();return;}
   try{AppuntiDizionari.aggiungiParola(parola);}
   catch(e){toast('Impossibile salvare il termine nel dizionario personale.',false);return;}
   chiudi();if(fuoco?.isConnected)fuoco.focus({preventScroll:true});
  };
  const sgancia=segui(chiudi,invalidato);window.addEventListener('zaino:ortografia',invalidato);
  p.addEventListener('toggle',()=>{if(!p.matches(':popover-open')){sgancia();window.removeEventListener('zaino:ortografia',invalidato);}});
  try{
   const elenco=await ortografia({lingua:linguaScelta,parola});
   if(!p.matches(':popover-open')||!valido()){chiudi();return;}
   proposte.replaceChildren();proposte.removeAttribute('aria-busy');
   if(!elenco.length)proposte.textContent='Nessun suggerimento per «'+parola+'»';
   for(const t of elenco){
    const b=document.createElement('button');b.type='button';b.textContent=t;
    b.onclick=()=>{chiudi();if(valido())applica(t);};proposte.append(b);
   }
   if(document.activeElement===p)p.querySelector('button')?.focus({preventScroll:true});
  }catch(err){if(p.matches(':popover-open')){proposte.removeAttribute('aria-busy');proposte.textContent=err.message;}}
 }
 function testoScrivibile(s){
  if(!s.cur||AppuntiAnnotaUI.aperta(s))return false;
  if(!AppuntiA4.scegli(s,'scrittura'))return false;
  if(s.mde.isPreviewActive())s.mde.togglePreview();return true;
 }
 function paragrafo(cm,line){
  const testo=cm.getLine(line),token=cm.getTokenTypeAt({line,ch:Math.max(1,testo.search(/\S/)+1)})||'';
  const base={line,fine:line,livello:0,testo,codice:/comment|code/.test(token)};
  if(base.codice)return base;
  if(/^ {0,3}(?:=+|-+)\s*$/.test(testo)&&line>0&&/header/.test(token))return paragrafo(cm,line-1);
  const atx=/^ {0,3}(#{1,6})(?:\s+|$)(.*)$/.exec(testo);
  if(atx)return {...base,livello:atx[1].length,testo:atx[2].replace(/\s+#+\s*$/,'')};
  const sotto=cm.getLine(line+1)||'';
  if(testo.trim()&&/^ {0,3}(?:=+|-+)\s*$/.test(sotto)&&/header/.test(cm.getTokenTypeAt({line,ch:testo.length})||''))
   return {...base,fine:line+1,livello:sotto.trim()[0]==='='?1:2};
  return base;
 }
 function titoli(cm){
  const out=[];for(let line=0;line<cm.lineCount();line++){
   const h=paragrafo(cm,line);if(h.livello){out.push(h);line=h.fine;}
  }return out;
 }
 /* ---- L'ORDINE DELLA BARRA (richiesta dell'utente, 17 novembre 2026, sullo screenshot numerato) ------------------------
    Dopo annulla/ripeti, quattro SEZIONI divise dalla barretta verticale, i bottoni di ognuna in ordine:
      1. testo        Font · Peso · Stile del paragrafo · Grassetto · Corsivo · Codice
      2. struttura    Elenchi (con la tendina del segno) · Riquadro · Citazione · Tabella
      3. inserimenti  Annota · Seleziona figure · Emoji
      4. rimandi      Cita il punto · Materiali · Collegamento · Data
    poi «Come si scrive». Le barrette di EasyMDE fra annulla/ripeti e la guida si tolgono e si rifanno: sono quelle del vecchio
    raggruppamento. Un bottone che non c'è (o che arriva dopo) si salta, e quelli che questo elenco non conosce restano dov'erano. */
 const pesoPerBanco=new WeakMap();
 const SEZIONI_BARRA=[
  ['.ncb-carattere','.note-peso','.note-interlinea','.note-stile-testo','.bold','.italic','.code'],
  ['.note-elenchi','.note-elenco-marcatore','.ncb-callout','.quote','.ncb-tabella'],
  ['.ncb-disegno','.ncb-seleziona-figure','.ncb-emoji'],
  ['.ncb-cita','.ncb-mat','.link','.ncb-data']
 ];
 function riordinaBarra(bar){
  const redo=bar.querySelector(':scope > .ncb-redo'),guida=bar.querySelector(':scope > .ncb-guida'),sep=bar.querySelector(':scope > i.separator');
  if(!redo||!sep)return;
  const modello=sep.cloneNode(true),vecchi=[];
  for(let e=redo.nextElementSibling;e&&e!==guida;e=e.nextElementSibling)if(e.matches('i.separator'))vecchi.push(e);
  vecchi.forEach(e=>e.remove());
  const nodi=[];
  for(const sezione of SEZIONI_BARRA){const bottoni=sezione.map(c=>bar.querySelector(':scope > '+c)).filter(Boolean);if(bottoni.length)nodi.push(modello.cloneNode(true),...bottoni);}
  if(guida)nodi.push(modello.cloneNode(true));
  redo.after(...nodi);
 }
 function installa(s){
  const cm=s.mde.codemirror,host=noteHost(s),bar=host.querySelector('.editor-toolbar');
  if(host.querySelector('.note-stile-testo'))return;
  const selettore=document.createElement('button');selettore.type='button';selettore.className='note-stile-testo no-disable';selettore.setAttribute('aria-label','Stile del paragrafo');selettore.title='Stile del paragrafo';selettore.setAttribute('aria-haspopup','menu');selettore.setAttribute('aria-expanded','false');
  const nomeStile=n=>n?'# '+n+' · '+(n===1?'Titolo':'Sottotitolo '+(n-1)):'¶ Testo';
  bar.querySelector('.heading').replaceWith(selettore);
  const vociInterlinea=[...ZainoTipografia.valoriInterlinea,[1.55,'Predefinita · 1,55']].sort((a,b)=>a[0]-b[0]);
  let versioneMenu;
  const interlinea=ZainoTipografia.scegliInterlinea('Interlinea dell’appunto',AppuntiCarattere.interlinea(s.cur)??1.55,valore=>{
   const attuale=versioneMenu===undefined||versioneMenu===s.versione;versioneMenu=undefined;
   if(!s.cur||!attuale){AppuntiCarattere.applica(s,host);return;}
   s.cur.interlinea=valore===1.55?'':String(valore);
   AppuntiCarattere.applica(s,host);cm.refresh();
   if(AppuntiA4.attiva(s))AppuntiA4.aggiorna(s);
   noteSave(true,s);
  },vociInterlinea);
  // Il menu comune intercetta mouse e tastiera sul documento durante la cattura.
  interlinea.querySelector('select').addEventListener('zaino-menu-aperto',()=>{versioneMenu=s.versione;});
  interlinea.classList.add('note-interlinea');selettore.before(interlinea);
  AppuntiCarattere.applica(s,host);
  const formati=AppuntiFormatiInline, campoPeso=document.createElement('select');
  const mac=typeof TastiNomi!=='undefined'&&TastiNomi.suMac(navigator);
  const mod=mac?'Cmd':'Ctrl';
  campoPeso.setAttribute('aria-label','Peso del testo selezionato');
  campoPeso.setAttribute('aria-keyshortcuts',(mac?'Meta':'Control')+'+Alt+P');
  const boxPeso=ZainoTipografia.veste(campoPeso,'peso');
  boxPeso.classList.add('note-peso');
  bar.querySelector('.ncb-carattere').after(boxPeso);
  function pesoNelMarkdown(){
   const da=cm.getCursor('from'),a=cm.getCursor('to');
   const valori=new Set();
   for(let line=da.line;line<=a.line;line++){
    const testo=cm.getLine(line),x=line===da.line?da.ch:0,y=line===a.line?a.ch:testo.length;
    const tratti=formati.intervalli(testo).filter(r=>r.tipo==='zainoPeso'&&r.da<=y&&x<=r.a);
    if(!tratti.some(r=>r.da<=x&&y<=r.a))valori.add(null);
    for(const r of tratti)valori.add(r.v);
   }
   return valori.size>1?'misto':valori.values().next().value??null;
  }
  let mostrato, versionePeso;
  function aggiornaPeso(){
   campoPeso.disabled=!s.cur||cm.getOption('readOnly');
   const valore=window.AppuntiVisuale?.attiva(s)?AppuntiVisuale.statoPeso(s):pesoNelMarkdown();
   const font=AppuntiCarattere.id(s.cur),chiave=font+':'+valore;
   if(chiave===mostrato)return;
   mostrato=chiave;
   ZainoTipografia.aggiornaPesi(campoPeso,font,valore==='misto'?null:valore,'Peso');
   campoPeso.options[0].label='Peso · dal testo';
   if(valore==='misto'){
    const misto=new Option('Pesi misti','misto',false,true);misto.disabled=true;
    campoPeso.prepend(misto);campoPeso.value='misto';ZainoTipografia.aggiornaScelta(campoPeso);
   }
  }
  function formatoMarkdown(tipo,valore){
   if(!testoScrivibile(s)||cm.getOption('readOnly'))return;
   const da=cm.getCursor('from'),a=cm.getCursor('to'),interventi=[];
   if(tipo==='underline'){
    const attivo=da.line===a.line&&formati.intervalli(cm.getLine(da.line)).some(r=>r.tipo===tipo&&r.da<=da.ch&&a.ch<=r.a);
    valore=attivo?null:true;
   }
   for(let line=da.line;line<=a.line;line++){
    const riga=cm.getLine(line);
    if(paragrafo(cm,line).codice)continue;
    const prefisso=/^[ 	]*(?:>[ 	]*)*(?:(?:#{1,6}|[-+*]|\d+[.)])[ 	]+)?(?:\[[ xX]\][ 	]+)?/.exec(riga)[0].length;
    const x=Math.max(prefisso,line===da.line?da.ch:0),y=line===a.line?a.ch:riga.length;
    if(x>y||x===y&&cm.somethingSelected())continue;
    const d=ZainoMarkdownCodec.modificaFormato(riga,x,y,tipo,valore,{leggiRimando:RimandiSintassi.leggi});
    if(d)interventi.push({line,...d});
   }
   if(!interventi.length)return;
   cm.operation(()=>{
    for(const r of interventi)cm.replaceRange(r.testo,{line:r.line,ch:r.inizio},{line:r.line,ch:r.fine},'+formato');
    const primo=interventi[0],ultimo=interventi.at(-1);
    cm.setSelection({line:primo.line,ch:primo.da},{line:ultimo.line,ch:ultimo.a});
   });
   cm.focus();
  }
  campoPeso.addEventListener('zaino-menu-aperto',()=>{versionePeso=s.versione;aggiornaPeso();});
  // ⌥ può cambiare il carattere prodotto (per esempio in π). Entrambi gli editor leggono il tasto fisico.
  host.addEventListener('keydown',e=>{
   const comando=mac?e.metaKey&&!e.ctrlKey:e.ctrlKey&&!e.metaKey;
   if(e.code!=='KeyP'||!comando||!e.altKey||e.shiftKey||e.isComposing||
      !e.target.closest?.('.CodeMirror,.zv-doc')||AppuntiA4.attiva(s)||AppuntiAnnotaUI.aperta(s))return;
   aggiornaPeso();
   if(campoPeso.disabled)return;
   e.preventDefault();e.stopPropagation();
   if(e.repeat)return;
   if(!boxPeso.getClientRects().length)bar.querySelector('.ncb-more')?.click();
   if(boxPeso.getClientRects().length)ZainoMenu.apri(campoPeso);
  },true);
  campoPeso.addEventListener('change',()=>{
   const v=formati.peso(campoPeso.value);
   if(s.cur&&versionePeso===s.versione){
    if(window.AppuntiVisuale?.attiva(s)){
     if(testoScrivibile(s))AppuntiVisuale.peso(s,v);
    }else formatoMarkdown('zainoPeso',v);
   }
   mostrato=null;aggiornaPeso();
  });
  pesoPerBanco.set(s,aggiornaPeso);
  cm.on('cursorActivity',aggiornaPeso);cm.on('changes',aggiornaPeso);
  aggiornaPeso();
  function livello(line){return paragrafo(cm,line).livello;}
  function intervallo(){const a=cm.getCursor('from'),b=cm.getCursor('to');return {da:a.line,a:b.line-(b.ch===0&&b.line>a.line?1:0)};}
  function stato(){selettore.disabled=!s.cur;const r=intervallo(),v=livello(r.da);let uguale=true;for(let i=r.da;i<=r.a;i++)if(livello(i)!==v)uguale=false;selettore.value=uguale?String(v):'misto';selettore.innerHTML=UiIcone.svg('pilcrow');selettore.title='Stile del paragrafo: '+(uguale?nomeStile(v):'Stili diversi');}
  function applica(n){
   const r=intervallo();if(!testoScrivibile(s)){stato();return;}
   const blocchi=new Map();for(let line=r.da;line<=r.a;line++){const h=paragrafo(cm,line);if(!h.codice)blocchi.set(h.line,h);}
   cm.operation(()=>{for(const h of [...blocchi.values()].reverse()){
    cm.replaceRange((n?'#'.repeat(n)+' ':'')+h.testo,{line:h.line,ch:0},{line:h.fine,ch:cm.getLine(h.fine).length},'stile');
   }});cm.focus();stato();
  }
  function apriStili(){
   const versione=s.versione,originale=cm.getValue(),selezione=cm.listSelections();
   const p=popup(selettore,'Stile del paragrafo');p.classList.add('note-stili-menu');p.setAttribute('role','menu');
   selettore.setAttribute('aria-expanded','true');
   p.addEventListener('toggle',()=>{if(!p.matches(':popover-open'))selettore.setAttribute('aria-expanded','false');});
   for(let i=0;i<=6;i++){
    const b=document.createElement('button');b.type='button';b.dataset.livello=i;b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(selettore.value===String(i)));
    b.innerHTML='<span class="note-stile-anteprima">'+nomeStile(i)+'</span>';
    b.querySelector('.note-stile-anteprima').style.fontSize=i?'calc(var(--tit-'+i+') * .8)':(parseFloat(getComputedStyle(cm.getWrapperElement()).fontSize)*.8)+'px';
    b.onclick=()=>{p.hidePopover();if(s.versione!==versione||originale!==cm.getValue())return;cm.setSelections(selezione);applica(i);};p.append(b);
   }
   const bottoni=[...p.querySelectorAll('button')];
   p.addEventListener('keydown',e=>{
    const n=bottoni.indexOf(document.activeElement);let prossimo;
    if((e.key==='Enter'||e.key===' ')&&n>=0){e.preventDefault();e.stopPropagation();bottoni[n].click();return;}
    if(e.key==='ArrowDown')prossimo=(n+1)%bottoni.length;
    if(e.key==='ArrowUp')prossimo=(n+bottoni.length-1)%bottoni.length;
    if(e.key==='Home')prossimo=0;if(e.key==='End')prossimo=bottoni.length-1;
    if(prossimo!==undefined){e.preventDefault();bottoni[prossimo].focus();}
    if(e.key==='Escape'){e.preventDefault();p.hidePopover();selettore.focus();}
    if(e.key==='Tab')p.hidePopover();
   });
   (bottoni.find(b=>b.getAttribute('aria-checked')==='true')||bottoni[0]).focus();
  }
  selettore.onclick=apriStili;
  selettore.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();apriStili();}});
  cm.on('cursorActivity',stato);cm.on('changes',stato);
  /* ---- ELENCHI: un bottone solo per puntato e numerato (richiesta dell'utente, 17 novembre 2026) --------------------
     Il bottone ha l'icona dell'elenco puntato e apre un menu a scelta unica (puntato · numerato); scegliere lo stesso tipo
     di nuovo lo toglie, come facevano i due bottoni di prima. Quando le righe sono un elenco PUNTATO, sulla stessa riga
     della barra compare una tendina col segno in uso (pallino o trattino) e il chevron. La logica sta in
     appunti/elenchi.js; qui il cablaggio. Il segno scelto si ricorda per i prossimi elenchi.
     Componenti dell'app, niente di disegnato: il comando è un .tbtn di sola icona come «Sommario»; il menu è quello di
     «Stile del paragrafo» (.note-stili-menu, menuitemradio con fondo verde e spunta); la tendina è un bottone-menu con
     .menu-chevron come la lingua dell'ortografia. */
  const Elenchi=window.AppuntiElenchi;let ultimoSegno='pallino';
  const elenchi=bottone('Elenchi: puntato, numerato o da spuntare','list',()=>apriElenchi());elenchi.classList.add('note-elenchi');elenchi.setAttribute('aria-haspopup','menu');elenchi.setAttribute('aria-expanded','false');
  const marcatore=document.createElement('button');marcatore.type='button';marcatore.className='tbtn note-elenco-marcatore no-disable';marcatore.hidden=true;marcatore.setAttribute('aria-haspopup','menu');marcatore.setAttribute('aria-expanded','false');marcatore.onclick=()=>apriSegno();
  bar.querySelector('.unordered-list')?.replaceWith(elenchi);bar.querySelector('.ordered-list')?.remove();elenchi.after(marcatore);
  const sparse=r=>{const v=[];for(let i=r.da;i<=r.a;i++)v[i]=cm.getLine(i);return v;};
  const tutte=()=>cm.getValue().split('\n');
  function scrivi(nuove,vecchie){cm.operation(()=>{for(let i=0;i<nuove.length;i++)if(nuove[i]!==vecchie[i])cm.replaceRange(nuove[i],{line:i,ch:0},{line:i,ch:vecchie[i].length},'elenco');});}
  function elencoAttuale(){
   const visuale=window.AppuntiVisuale?.statoElenco(s);if(visuale)return visuale;
   const r=intervallo(),v=sparse(r),tipo=Elenchi.tipoDi(v,r.da,r.a);
   return {tipo,segno:tipo==='ul'?Elenchi.segnoDi(v,r.da,r.a):null};
  }
  function statoElenchi(){
   const {tipo,segno}=s.cur?elencoAttuale():{tipo:null,segno:null};
   elenchi.disabled=!s.cur;elenchi.classList.toggle('active',tipo==='ul'||tipo==='ol'||tipo==='spunta');elenchi.dataset.elenco=tipo||'';
   const visuale=window.AppuntiVisuale?.attiva(s);
   const nome=visuale?'Elenchi: puntato o numerato':'Elenchi: puntato, numerato o da spuntare';
   const tastiElenco=visuale?'⌘L · ⌘⌥L':'⌘L · ⌘⌥L · ⌘⇧L';
   elenchi.title=(typeof tasti==='function'?tasti:x=>x)(nome+' ('+tastiElenco+')');
   elenchi.setAttribute('aria-label',nome);
   const prefisso=mod==='Cmd'?'Meta':'Control';
   elenchi.setAttribute('aria-keyshortcuts',prefisso+'+L '+prefisso+'+Alt+L'+(visuale?'':' '+prefisso+'+Shift+L'));
   marcatore.hidden=tipo!=='ul';if(segno)ultimoSegno=segno;
   if(tipo!=='ul'){/* nascosta, la tendina non porta niente del segno di prima: titolo e contenuto di un elenco che non c'è più sarebbero uno stato fantasma */marcatore.replaceChildren();marcatore.removeAttribute('title');marcatore.removeAttribute('aria-label');delete marcatore.dataset.segno;}
   if(tipo==='ul'){marcatore.replaceChildren();const g=document.createElement('span');g.className='note-elenco-segno';g.dataset.segno=segno;g.setAttribute('aria-hidden','true');marcatore.append(g);marcatore.insertAdjacentHTML('beforeend','<span class="menu-chevron" aria-hidden="true"></span>');marcatore.dataset.segno=segno;marcatore.title='Segno dell’elenco: '+segno;marcatore.setAttribute('aria-label',marcatore.title);}
  }
  function menuScelta(ancora,nome,voci,attuale,scegli){
   const versione=s.versione,originale=cm.getValue(),visuale=!!window.AppuntiVisuale?.attiva(s),selezione=cm.listSelections(),p=popup(ancora,nome);p.classList.add('note-stili-menu','note-elenchi-menu');p.setAttribute('role','menu');ancora.setAttribute('aria-expanded','true');
   p.addEventListener('toggle',()=>{if(!p.matches(':popover-open'))ancora.setAttribute('aria-expanded','false');});
   for(const [valore,testo,segno] of voci){
    const b=document.createElement('button');b.type='button';b.dataset.valore=valore;b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(attuale===valore));
    if(segno){const g=document.createElement('span');g.className='note-elenco-segno';g.dataset.segno=segno;g.setAttribute('aria-hidden','true');b.append(g);}
    b.append(document.createTextNode(testo));
    b.onclick=()=>{
     p.hidePopover();
     if(s.versione!==versione||originale!==cm.getValue()||visuale!==!!window.AppuntiVisuale?.attiva(s))return;
     if(!visuale)cm.setSelections(selezione);
     scegli(valore);
    };p.append(b);
   }
   const bottoni=[...p.querySelectorAll('button')];
   p.addEventListener('keydown',e=>{
    const n=bottoni.indexOf(document.activeElement);let prossimo;
    if((e.key==='Enter'||e.key===' ')&&n>=0){e.preventDefault();e.stopPropagation();bottoni[n].click();return;}
    if(e.key==='ArrowDown')prossimo=(n+1)%bottoni.length;if(e.key==='ArrowUp')prossimo=(n+bottoni.length-1)%bottoni.length;
    if(prossimo!==undefined){e.preventDefault();bottoni[prossimo].focus();}
    if(e.key==='Escape'){e.preventDefault();p.hidePopover();ancora.focus();}
    if(e.key==='Tab')p.hidePopover();
   });
   (bottoni.find(b=>b.getAttribute('aria-checked')==='true')||bottoni[0]).focus();
  }
  function apriElenchi(){
   const voci=[['ul','Elenco puntato'],['ol','Elenco numerato']];
   if(!window.AppuntiVisuale?.attiva(s))voci.push(['spunta','Lista da spuntare']);
   menuScelta(elenchi,'Elenchi',voci,elencoAttuale().tipo,applicaElenco);
  }
  function apriSegno(){
   menuScelta(marcatore,'Segno dell’elenco',[['pallino','Pallino','pallino'],['trattino','Trattino','trattino']],elencoAttuale().segno,segno=>{
    if(!testoScrivibile(s)){statoElenchi();return;}
    ultimoSegno=segno;
    if(window.AppuntiVisuale?.attiva(s))AppuntiVisuale.segnoElenco(s,Elenchi.SEGNO[segno]);
    else{
     const q=intervallo(),prima=tutte();let linea=q.da;for(let i=q.da;i<=q.a;i++)if(Elenchi.leggi(prima[i])){linea=i;break;}
     scrivi(Elenchi.cambiaSegno(prima,linea,segno),prima);cm.focus();
    }
    statoElenchi();
   });
  }
  /* ⌘L e ⌘⌥L (Ctrl fuori dal Mac): le scorciatoie della guida dei tasti fanno quello che fa il menu — lo stesso
     Elenchi.applica, il segno ricordato, e lo stesso tipo di nuovo toglie l'elenco — e il suggerimento del bottone le
     nomina (cancelletto del 18 novembre 2026). ⚠️ Prima restavano i comandi di EasyMDE: su un elenco a trattini ⌘L
     rimetteva il pallino invece di togliere l'elenco, e il suggerimento non diceva più la scorciatoia. */
  function applicaElenco(t,fuoco=true){
   if(!s.cur||!testoScrivibile(s))return;
   if(window.AppuntiVisuale?.attiva(s)){
    if(t==='spunta')return;
    AppuntiVisuale.elenco(s,t,Elenchi.SEGNO[ultimoSegno]);
   }
   else{
    const q=intervallo(),prima=tutte();scrivi(Elenchi.applica(prima,q.da,q.a,t,ultimoSegno),prima);
    if(fuoco)cm.focus();
   }
   statoElenchi();
  }
  elenchiPerBanco.set(s,{applica:applicaElenco,aggiorna:statoElenchi});
  cm.setOption('extraKeys',Object.assign({},cm.getOption('extraKeys')||{},{[mod+'-U']:()=>formatoMarkdown('underline'),[mod+'-L']:()=>applicaElenco('ul',false),[mod+'-Alt-L']:()=>applicaElenco('ol',false),['Shift-'+mod+'-L']:()=>applicaElenco('spunta',false)}));
  /* Tab e Maiusc+Tab su una voce d'elenco: la voce diventa figlia della sorella sopra, rientrando fino alla colonna del
     suo testo (3 spazi sotto «1. »), o torna al livello della madre — Elenchi.rientra, la regola con cui si legge
     l'elenco, la stessa di Obsidian (cancelletto del 18 novembre 2026). ⚠️ Il Tab di EasyMDE rientrava sempre di 2 spazi,
     che sotto un numero non fanno più una figlia. Si cambia solo il rientro: il cursore resta sul suo testo. Fuori da un
     elenco resta il comando di prima. */
  const chiavi=cm.getOption('extraKeys')||{};
  function rientroDaTastiera(verso,prima){return ed=>{
   const r=intervallo(),righe=tutte(),nuove=s.cur?Elenchi.rientra(righe,r.da,r.a,verso):null;
   if(!nuove)return typeof prima==='function'?prima(ed):prima?ed.execCommand(prima):undefined;
   if(!testoScrivibile(s))return;
   ed.operation(()=>{for(let i=r.da;i<nuove.length;i++)if(nuove[i]!==righe[i])ed.replaceRange(/^[ \t]*/.exec(nuove[i])[0],{line:i,ch:0},{line:i,ch:/^[ \t]*/.exec(righe[i])[0].length},'elenco');});
   statoElenchi();
  };}
  cm.setOption('extraKeys',Object.assign({},chiavi,{Tab:rientroDaTastiera(1,chiavi.Tab),'Shift-Tab':rientroDaTastiera(-1,chiavi['Shift-Tab'])}));
  cm.on('cursorActivity',statoElenchi);cm.on('changes',statoElenchi);cm.on('focus',statoElenchi);statoElenchi();
  const sommario=bottone('Indice dell’appunto','list-ordered',()=>{
   const elenco=titoli(cm),versione=s.versione,originale=cm.getValue(),p=popup(sommario,'Indice dell’appunto');
   if(!elenco.length)p.textContent='Aggiungi un titolo per navigare nell’appunto.';
   for(const h of elenco){const b=document.createElement('button');b.type='button';b.textContent='#'.repeat(h.livello)+' '+h.testo;b.style.paddingLeft=(h.livello-1)*12+8+'px';b.onclick=()=>{p.hidePopover();if(s.versione!==versione||originale!==cm.getValue()||!testoScrivibile(s))return;cm.setCursor(h.line,0);cm.scrollIntoView({line:h.line,ch:0},80);cm.focus();};p.append(b);}
   p.querySelector('button')?.focus();
  });sommario.classList.add('note-sommario');bar.append(sommario);
  const lingua=AppuntiDizionari.installa(bar);
  let timer,giro=0,segni=[];
  function pulisci(){segni.forEach(m=>m.clear());segni=[];}
  async function controlla(){
   const turno=++giro;clearTimeout(timer);pulisci();if(!lingua.value||!s.cur)return;
   const versione=s.versione,contenuto=cm.getValue(),vista=cm.getViewport(),parole=[];
   for(let line=vista.from;line<vista.to;line++)for(const m of cm.getLine(line).matchAll(/\p{L}+(?:['’]\p{L}+)*/gu)){
    if(m[0].length<2||m[0].length>100||/comment|link|url|string|code/.test(cm.getTokenTypeAt({line,ch:m.index+1})||''))continue;
    parole.push({testo:m[0],da:{line,ch:m.index},a:{line,ch:m.index+m[0].length}});
   }
   try{const errori=new Set(await ortografia({lingua:lingua.value,parole:[...new Set(parole.map(p=>p.testo))]}));
    if(turno!==giro||versione!==s.versione||contenuto!==cm.getValue())return;
    cm.operation(()=>{for(const p of parole)if(errori.has(p.testo))segni.push(cm.markText(p.da,p.a,{className:'note-errore-ortografico',title:'Clic destro per i suggerimenti'}));});
   }catch(e){if(turno===giro)toast(e.message,false);}
  }
  function programma(){++giro;clearTimeout(timer);timer=setTimeout(controlla,350);}
  window.addEventListener('zaino:ortografia',programma);
  cm.on('changes',programma);cm.on('viewportChange',programma);
  window.EvidenzeAppunti?.installa(s);
  // L'evento CodeMirror precede il suo menu nativo e il textarea temporaneo.
  // preventDefault impedisce che competano con il bubble al primo clic destro.
  cm.on('contextmenu',async(_cm,e)=>{
   if(window.EvidenzeAppunti?.menu(s,e))return;
   selMenuChiudi();selBarraChiudi();
   const pos=cm.coordsChar({left:e.clientX,top:e.clientY}),mark=cm.findMarksAt(pos).find(m=>m.className==='note-errore-ortografico');if(!mark)return;
   const range=mark.find();if(!range||!s.cur)return;
   e.preventDefault();e.stopPropagation();
   const parola=cm.getRange(range.from,range.to),versione=s.versione,originale=cm.getValue();
   const nodo=e.target.closest?.('.note-errore-ortografico'),r=nodo?nodo.getBoundingClientRect():cm.charCoords(range.from,'window');
   suggerimenti(r,parola,{
    attuale:()=>s.versione===versione&&cm.getValue()===originale,
    segui:(chiudi,invalidato)=>{cm.on('changes',invalidato);cm.on('scroll',chiudi);return()=>{cm.off('changes',invalidato);cm.off('scroll',chiudi);};},
    applica:t=>{if(!testoScrivibile(s))return;cm.replaceRange(t,range.from,range.to,'correzione');cm.focus();}
   });
  });
  cm.getWrapperElement().addEventListener('paste',e=>{
   if(e.defaultPrevented||!s.cur||AppuntiAnnotaUI.aperta(s))return;
   const html=e.clipboardData?.getData('text/html'),plain=e.clipboardData?.getData('text/plain')||'';
   if(!html||plain.startsWith('```zaino-tabella')||e.shiftKey)return;
   const doc=new DOMParser().parseFromString(html,'text/html');
   const immagini=doc.querySelectorAll('img');
   immagini.forEach(n=>n.replaceWith(doc.createTextNode(n.alt||'[Immagine]')));
   doc.querySelectorAll('script,style,iframe,object,embed,svg,meta,link').forEach(n=>n.remove());
   for(const a of doc.querySelectorAll('a'))if(!/^(https?:|mailto:)/i.test(a.getAttribute('href')||''))a.removeAttribute('href');
   const md=AppuntiHtmlMarkdown.turndown(doc.body);if(!md.trim())return;
   e.preventDefault();e.stopPropagation();cm.replaceSelection(md,'end','incolla');cm.focus();
   if(immagini.length)toast('Incollato il testo. Per le immagini usa ALBUM.');
  },true);
  riordinaBarra(bar);
  // Anche nei banchi già montati, il gruppo di chiusura segue tutti gli strumenti.
  bar.append(bar.querySelector('.tbspazio'),bar.querySelector('.notectl-fine'));
  stato();programma();
 }
 // ortografia e suggerimenti servono anche alla Scrittura visuale (visuale-ui.js).
 window.AppuntiStrumenti={installa,titoli,ortografia,suggerimenti,
  elenco:(s,tipo)=>elenchiPerBanco.get(s)?.applica(tipo),
  aggiornaPeso:s=>pesoPerBanco.get(s)?.(),
  aggiornaElenchi:s=>elenchiPerBanco.get(s)?.aggiorna()};
 for(const s of noteStati())if(s.mde)installa(s);
})();
