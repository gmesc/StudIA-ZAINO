/* Le figure restano ancorate al Markdown. Il dialogo lavora su una copia e
 * ogni conferma produce un solo passo Undo, senza riscrivere altri appunti. */
(function(){
 'use strict';
 const F=AppuntiFigure,E=(t,txt,cls)=>{const el=document.createElement(t);if(txt)el.textContent=txt;if(cls)el.className=cls;return el;};
 let bubble,maniglia,annullaDrag,trascinamento=false,ignoraClick=false,sessione=null;
 function via(){bubble?.remove();bubble=null;maniglia?.remove();maniglia=null;sessione=null;}
 function icon(nome,icona,fn){const b=button('',fn);b.innerHTML=UiIcone.svg(icona);b.title=nome;b.setAttribute('aria-label',nome);return b;}
 function button(nome,fn){const b=E('button',nome,'tbtn');b.type='button';b.onclick=fn;return b;}
 // Dove sta la figura rispetto al testo, con le icone di Word e di LibreOffice (prova a mano del 18 novembre).
 const POSIZIONI=[['inline','Fra i paragrafi','figura-fra-paragrafi','occupa il suo spazio e scorre col testo'],['front','Libera, davanti al testo','figura-davanti','sta dove la metti, sopra le righe'],['back','Libera, dietro al testo','figura-dietro','sta dove la metti, sotto le righe: si prende con Seleziona figure o Alt + clic']];
 function visuale(el){return !!el?.closest?.('.note-visuale');}
 /* Una figura dell'anteprima, dell'A4 o una figura LIBERA della Scrittura visuale. Nella superficie una
    figura fra i paragrafi è un blocco del testo, che si sceglie e si trascina col cursore: questi
    gestori (che ne cercano le righe nel Markdown) prendevano il clic e annullavano il trascinamento. */
 function figuraDi(t){const el=t?.closest?.('.note-host .note-visual img');if(!el)return null;if(!visuale(el))return el;return el.closest('.note-visual').dataset.layer!=='inline'&&typeof AppuntiVisuale!=='undefined'&&AppuntiVisuale.figuraRiga(el)?el:null;}
 function contestoDi(s,da){if(!s?.cur||!s.mde||!Number.isInteger(da))return null;const cm=s.mde.codemirror,v=F.leggi(cm.getValue().split('\n'),da);if(!v)return null;return {s,cm,v,file:s.cur.file,versione:s.versione,originale:cm.getValue()};}
 // La riga della figura: nell'anteprima e nell'A4 la porta il suo blocco, nella superficie la dice il motore.
 function contesto(el){
  if(visuale(el)){const x=typeof AppuntiVisuale!=='undefined'&&AppuntiVisuale.figuraRiga(el);return x?contestoDi(x.s,x.riga):null;}
  const box=el.closest('.mdb');return box?contestoDi(noteStatoDaNodo(el),+box.dataset.da):null;
 }
 function attuale(c){if(c.s.cur?.file!==c.file||c.s.versione!==c.versione||c.cm.getValue()!==c.originale)throw Error('L’appunto è cambiato. Riapri i comandi della figura.');}
 function sostituisci(c,v){
  attuale(c);c.cm.changeGeneration(true);c.cm.replaceRange(F.scrivi(v),{line:c.v.da,ch:0},{line:c.v.fine,ch:c.cm.getLine(c.v.fine).length},'+figura');noteAnteprimaRidisegna(c.s);
  // Il menu aperto su questa figura si ricorda il testo scritto, per ✕, e la ritrova ridisegnata.
  if(sessione&&sessione.s===c.s&&sessione.da===c.v.da){sessione.scritti.add(c.cm.getValue());rinfresca();}
 }
 function elimina(c){
  try{attuale(c);const fine=c.v.fine<c.cm.lastLine()?{line:c.v.fine+1,ch:0}:{line:c.v.fine,ch:c.cm.getLine(c.v.fine).length};c.cm.changeGeneration(true);c.cm.replaceRange('',{line:c.v.da,ch:0},fine,'+figura');via();noteAnteprimaRidisegna(c.s);noteHost(c.s).querySelector('.note-a4:not([hidden])')?.focus({preventScroll:true});}
  catch(e){toast(e.message,false);}
 }
 function seleziona(s,attiva){const host=noteHost(s);host.classList.toggle('note-seleziona-figure',attiva);host.querySelector('.ncb-seleziona-figure')?.setAttribute('aria-pressed',String(attiva));if(!attiva)via();}
 function installa(s){
  const host=noteHost(s);if(host.querySelector('.ncb-seleziona-figure'))return;
  const b=icon('Seleziona figure, anche dietro al testo · Esc per uscire','mouse-pointer-2',()=>{const on=!host.classList.contains('note-seleziona-figure');if(on&&!AppuntiA4.attiva(s)&&!AppuntiA4.scegli(s,'a4'))return;seleziona(s,on);});b.classList.add('ncb-seleziona-figure','no-disable');b.setAttribute('aria-pressed','false');host.querySelector('.ncb-disegno').after(b);
 }
 /* ---- Il menu della figura -------------------------------------------------
    UNO per il foglio A4, l'anteprima e la Scrittura visuale (prova a mano del 18 novembre: per la
    stessa figura c'erano due menu, con «Larghezza» qui e «Dimensione» là). Ogni modifica si vede
    subito e il menu resta aperto; in alto ✕ le annulla tutte, ✓ le tiene. Esc non lo chiude: si
    sceglie. Un clic fuori lo chiude tenendo le modifiche, come ✓. */
 function menu(el){
  via();closePops();const c=contesto(el);if(!c)return;
  const dove=el.closest('.note-a4-paper')?'a4':visuale(el)?'visuale':'anteprima';
  sessione={s:c.s,da:c.v.da,dove,el,inizio:c.cm.getValue(),scritti:new Set()};
  bubble=E('div',null,'popmenu note-figure-menu tbar-ctl');bubble.popover='manual';bubble.setAttribute('open','');bubble.setAttribute('role','dialog');bubble.setAttribute('aria-label','Aspetto della figura');
  disegnaMenu();document.body.append(bubble);bubble.showPopover();
  const r=rettangolo(el,c),b=bubble.getBoundingClientRect();bubble.style.left=Math.max(8,Math.min(r.left,innerWidth-b.width-8))+'px';bubble.style.top=Math.max(8,Math.min(r.bottom+16,innerHeight-b.height-8))+'px';
  if(conManiglia(sessione,c.v))posiziona(el,true);
  // Il pannello resta sopra alla maniglia anche quando il disegno è molto alto.
  bubble.hidePopover();bubble.showPopover();
  /* Il fuoco sulla maniglia: le frecce spostano subito la figura. ⚠️ Prima restava fuori, e le frecce
     che la scritta sopra la maniglia prometteva sfogliavano le pagine del foglio. */
  (maniglia||bubble.querySelector('input[type=range]'))?.focus({preventScroll:true});
 }
 // Nella superficie una figura fra i paragrafi si sposta col testo: niente maniglia.
 function conManiglia(x,v){return x.dove!=='visuale'||v.style.layer!=='inline';}
 function disegnaMenu(){
  const x=sessione,c=x&&contestoDi(x.s,x.da);if(!c){via();return;}
  const v=c.v,st=v.style,libera=st.layer!=='inline',suCarta=x.dove==='a4',chiave=(b,k)=>{b.dataset.chiave=k;return b;};
  // Ogni modifica parte dalla figura com'è ADESSO nel testo e passa dalle sue regole.
  function cambia(fn){const att=contestoDi(x.s,x.da);if(!att){via();return false;}try{const w={...att.v,style:{...att.v.style}};fn(w);F.aspetto(w.style);AppuntiA4.regolaFigura(w,att);sostituisci(att,w);return true;}catch(e){toast(e.message,false);return false;}}
  const testa=E('div',null,'note-figure-head'),fine=E('span',null,'note-figure-fine'),no=chiave(icon('Annulla le modifiche','x',()=>chiudiMenu(false)),'annulla'),si=chiave(icon('Applica','check',()=>chiudiMenu(true)),'applica');
  no.dataset.figuraAnnulla='';si.dataset.figuraApplica='';fine.append(no,si);testa.append(E('strong','Figura'),fine);
  const azioni=E('div',null,'tbar note-figure-riga');
  if(v.src.startsWith('album:'))azioni.append(chiave(button('Mostra nell’album',()=>{via();albumMostraCitata(v.src.slice(6));}),'album'));
  if(v.src.startsWith('_disegni/')){const m=chiave(button('Modifica disegno',()=>{via();apriDisegno(c.s,c);}),'modifica');m.title=suCarta?'Modifica disegno':'Modifica disegno · sul foglio A4';m.setAttribute('aria-label',m.title);azioni.append(m);}
  // La pagina del PDF da cui viene la figura. Nella superficie la apre il ⌘ (un clic semplice sceglie).
  const link=v.src.startsWith('fig:')&&x.el.closest('a');
  if(link)azioni.append(chiave(button('Apri la fonte',()=>{const sopra=x.dove==='visuale';via();link.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,metaKey:sopra,ctrlKey:sopra}));}),'fonte'));
  const cestino=chiave(icon('Elimina figura dall’appunto · ⌘Z per annullare','trash-2',()=>elimina(c)),'elimina');cestino.dataset.eliminaFigura='';azioni.append(cestino);
  // La dimensione in percento della colonna del testo: sul foglio A4 è la stessa misura (170 mm = 100%).
  const stima=()=>{const r=x.el.getBoundingClientRect(),w=x.el.closest('.note-visual')?.getBoundingClientRect().width;return w?r.width/w*100:60;};
  const misura=Math.max(10,Math.min(100,Math.round(suCarta&&libera&&st.a4?st.a4.larghezza/1.7:v.percento||stima())));
  const dim=E('label','Dimensione '),slider=chiave(E('input'),'dimensione'),numero=E('output',misura+'%');slider.type='range';slider.className='zaino-slider';slider.min=10;slider.max=100;slider.step=1;slider.value=misura;slider.setAttribute('aria-label','Dimensione della figura');
  slider.oninput=()=>numero.textContent=slider.value+'%';slider.onchange=()=>cambia(w=>Object.assign(w,F.dimensiona(w,+slider.value)));dim.append(slider,numero);
  const righe=[testa,azioni,dim];
  if(suCarta&&libera){
   const pos=AppuntiA4.posizione(c);
   if(pos){const label=E('label','Pagina '),n=chiave(E('input'),'pagina');n.type='number';n.min=1;n.max=AppuntiA4.pagine(c.s);n.value=pos.pagina;n.setAttribute('aria-label','Pagina della figura');n.style.width='4em';n.onchange=()=>{const pagina=Math.max(1,Math.min(+n.max,Math.trunc(+n.value)||1));if(cambia(w=>{w.style.a4={...pos,pagina};}))AppuntiA4.pagina(c.s,0,pagina-1);};label.append(n);righe.push(label);}
  }
  const did=E('label','Didascalia '),campo=chiave(E('input'),'didascalia');campo.type='text';campo.value=v.caption||'';campo.placeholder='Nessuna';campo.setAttribute('aria-label','Didascalia della figura');
  const scrivi=()=>{if(campo.value.trim()!==(v.caption||''))cambia(w=>{w.caption=campo.value.trim();});};campo.onchange=scrivi;campo.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();scrivi();}};did.append(campo);
  const posizione=E('div',null,'tbar note-figure-riga');posizione.append(E('span','Posizione','note-figure-nome'));
  for(const [k,nome,icona,spiega] of POSIZIONI){
   const b=chiave(icon(nome,icona,()=>{
    const fatto=cambia(w=>{
     if(k==='inline'){w.style.layer='inline';delete w.style.x;delete w.style.y;delete w.style.a4;return;}
     // Libera, la figura parte da dove sta: il suo allineamento diventa un posto, che poi si trascina.
     if(w.style.layer==='inline'&&w.style.x===undefined){const p=w.percento||60;w.style.x=w.style.align==='right'?100-p:w.style.align==='left'?0:(100-p)/2;w.style.y=0;}
     w.style.layer=k;
    });
    if(fatto&&k==='back'&&x.dove!=='visuale')seleziona(c.s,true);
   }),'livello-'+k);
   b.dataset.livello=k;b.title=nome+': '+spiega;b.setAttribute('aria-pressed',String(st.layer===k));posizione.append(b);
  }
  // L'allineamento vale fra i paragrafi: una figura libera sta dove la metti.
  const allinea=E('div',null,'tbar note-figure-riga');allinea.append(E('span','Allineamento','note-figure-nome'));
  for(const [k,n] of [['left','a sinistra'],['center','al centro'],['right','a destra']]){
   const b=chiave(button('',()=>cambia(w=>{w.style.align=k;})),'allinea-'+k);b.innerHTML=ZainoTipografia.iconaAllineamento(k,false);b.dataset.allinea=k;b.setAttribute('aria-label','Allinea '+n);b.title=libera?'Allinea '+n+' · solo fra i paragrafi: una figura libera sta dove la metti':'Allinea '+n;b.setAttribute('aria-pressed',String((st.align||'center')===k));b.disabled=libera;allinea.append(b);
  }
  righe.push(did,posizione,allinea);bubble.replaceChildren(...righe);
 }
 function chiudiMenu(tieni){
  const x=sessione;if(!x)return;via();
  if(!tieni)ripristina(x);
  if(x.dove==='a4')noteHost(x.s).querySelector('.note-a4:not([hidden])')?.focus({preventScroll:true});else if(x.dove==='visuale')x.s.mde.codemirror.focus();
 }
 /* ✕: il testo torna com'era quando il menu si è aperto. Si passa dall'annulla dell'appunto, un passo
    per modifica, finché il testo è uno di quelli scritti dal menu: la cronologia resta com'era, senza
    un passo «rimetti com'era» che un ⌘Z poi disferebbe. Se nel frattempo qualcun altro ha scritto (o
    l'annulla ha unito due passi), si rimettono solo le righe della figura. */
 function ripristina(x){
  const cm=x.s.mde.codemirror;
  for(let i=0;i<=x.scritti.size&&cm.getValue()!==x.inizio&&x.scritti.has(cm.getValue());i++){
   const prima=cm.getValue();noteCronologia(x.s,false);
   if(cm.getValue()!==x.inizio&&!x.scritti.has(cm.getValue())){if(cm.getValue()!==prima)noteCronologia(x.s,true);break;}
  }
  if(cm.getValue()!==x.inizio){
   const righe=x.inizio.split('\n'),prima=F.leggi(righe,x.da),ora=F.leggi(cm.getValue().split('\n'),x.da);
   if(prima&&ora){cm.changeGeneration(true);cm.replaceRange(righe.slice(prima.da,prima.fine+1).join('\n'),{line:ora.da,ch:0},{line:ora.fine,ch:cm.getLine(ora.fine).length},'+figura');}
  }
  noteAnteprimaRidisegna(x.s);
 }
 // La figura della sessione, ridisegnata: nel foglio A4, nell'anteprima o nella superficie.
 function trova(x){
  if(x.dove==='visuale')return typeof AppuntiVisuale!=='undefined'?AppuntiVisuale.figuraDiRiga(x.s,x.da):null;
  const host=noteHost(x.s),area=x.dove==='a4'?host.querySelector('.note-a4 .note-a4-paper'):host.querySelector('.editor-preview-active,.editor-preview-active-side,.md-prev');
  return area?.querySelector('.mdb[data-da="'+x.da+'"] .note-visual img')||null;
 }
 /* Dopo una modifica il menu resta: si ritrova la figura (il foglio A4 si ridisegna più tardi), si
    rimette la maniglia, si ridisegna il menu, e il fuoco torna dov'era. */
 async function rinfresca(){
  const x=sessione;if(!x)return;
  if(x.dove==='a4')await AppuntiA4.pronta(x.s);
  if(sessione!==x||trascinamento)return;
  const el=trova(x),c=el&&contestoDi(x.s,x.da);if(!c){via();return;}
  x.el=el;const fuoco=document.activeElement,angolo=maniglia?.contains(fuoco)?(fuoco.dataset.ridimensiona||'maniglia'):null,chiave=bubble?.contains(fuoco)?fuoco.dataset.chiave:null;
  maniglia?.remove();maniglia=null;if(conManiglia(x,c.v))posiziona(el,true);
  disegnaMenu();if(!bubble)return;bubble.hidePopover();bubble.showPopover();
  if(angolo)(maniglia?.querySelector('[data-ridimensiona="'+angolo+'"]')||maniglia)?.focus({preventScroll:true});
  else if(chiave)bubble.querySelector('[data-chiave="'+chiave+'"]')?.focus({preventScroll:true});
 }
 // Le coordinate sono nel foglio (x in percentuale, y in em), indipendenti
 // dallo zoom del banco. Il drag scrive una volta sola al rilascio.
 const ingombri=new Map();
 function inchiostro(c){
  const key=c.s.courseId+'/'+c.v.src;if(ingombri.has(key))return ingombri.get(key);
  let box=null;
  if(c.v.src.startsWith('_disegni/'))try{
   const id=c.v.src.match(/([0-9a-f-]{36})\.(?:png|svg)$/)?.[1],scena=id&&window.vault.disegni.leggi(c.s.courseId,id).annotazioni;
   if(scena?.segni.length){
    const limiti=scena.segni.map(s=>{const r=PdfAnnotazioni.limiti(s),p=s.spessore/2+2;return {l:r.x-p,r:r.x+r.w+p,b:r.y-p,t:r.y+r.h+p};});
    box={l:Math.max(0,Math.min(...limiti.map(r=>r.l))/scena.larghezza),r:Math.min(1,Math.max(...limiti.map(r=>r.r))/scena.larghezza),t:Math.max(0,1-Math.max(...limiti.map(r=>r.t))/scena.altezza),b:Math.min(1,1-Math.min(...limiti.map(r=>r.b))/scena.altezza)};
   }
  }catch(_){/* Le figure precedenti conservano i limiti della propria immagine. */}
  if(ingombri.size>100)ingombri.clear();ingombri.set(key,box);return box;
 }
 // La tela SVG resta intera per mantenere le coordinate e l'export; solo il
 // riquadro interattivo segue i tratti visibili, esclusi i margini trasparenti.
 function rettangolo(el,c=contesto(el)){
  const r=el.getBoundingClientRect(),ink=c&&inchiostro(c);if(!ink)return r;
  return new DOMRect(r.left+r.width*ink.l,r.top+r.height*ink.t,r.width*(ink.r-ink.l),r.height*(ink.b-ink.t));
 }
 function aggiornaManiglia(el,c){const r=rettangolo(el,c);Object.assign(maniglia.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});}
 function geometria(el,c){
  if(el.closest('.note-a4-paper'))return AppuntiA4.geometria(el,c,inchiostro(c));
  const visuale=el.closest('.note-visual'),r=visuale.getBoundingClientRect(),img=el.getBoundingClientRect(),contenuto=visuale.querySelector('.note-visual-contenuto'),scala=r.width/Math.max(1,visuale.offsetWidth),em=parseFloat(getComputedStyle(visuale).fontSize)*scala,prev=visuale.closest('.editor-preview,.md-prev,.editor-preview-side,.note-visuale'),pr=prev.getBoundingClientRect();
  const percento=c.v.percento||Math.max(10,Math.min(100,img.width/r.width*100)),ink=inchiostro(c);
  // I margini trasparenti della tela non devono bloccare il tratto visibile.
  return {visuale,contenuto,img,scala,larghezza:r.width,em,
   sinistra:ink?-ink.l*percento:0,destra:ink?100-ink.r*percento:100-percento,
   alto:Math.min(0,(pr.top-prev.scrollTop*scala+parseFloat(getComputedStyle(prev).paddingTop)*scala-r.top)/em)-(ink?.t||0)*img.height/em,
   basso:Math.max(0,(pr.top-prev.scrollTop*scala+Math.max(prev.scrollHeight,prev.clientHeight)*scala-r.top-img.height)/em)+(ink?1-ink.b:0)*img.height/em,
   v:{...c.v,style:{...c.v.style,x:c.v.style.x??((img.left-r.left)/r.width*100),y:c.v.style.y??((img.top-r.top)/em)},percento}};
 }
 function avvia(e,el,handle){
  if(e.button!==0)return;const c=contesto(el);if(!c)return;if(sessione&&(sessione.s!==c.s||sessione.da!==c.v.da))via();const g=geometria(el,c),x=e.clientX,y=e.clientY,punto=handle||el;let cambiata=false,nuova=g.v;
  e.preventDefault();e.stopPropagation();punto.setPointerCapture?.(e.pointerId);
  function move(ev){if(ev.pointerId!==e.pointerId)return;const dx=ev.clientX-x,dy=ev.clientY-y;if(!cambiata&&Math.hypot(dx,dy)<4)return;if(!cambiata){cambiata=true;trascinamento=true;g.visuale.dataset.layer=g.v.style.layer==='inline'?'front':g.v.style.layer;}nuova=F.sposta(g.v,dx,dy,g);g.visuale.dataset.libera='true';g.visuale.style.setProperty('--fig-x',nuova.style.x+'%');g.visuale.style.setProperty('--fig-y',nuova.style.y+'em');AppuntiA4.muovi(g,nuova);if(handle)aggiornaManiglia(g.a4?g.contenuto.querySelector('img'):el,c);}
  function fine(ev){annullaDrag=null;punto.removeEventListener('pointermove',move);punto.removeEventListener('pointerup',fine);punto.removeEventListener('pointercancel',fine);if(punto.hasPointerCapture?.(e.pointerId))punto.releasePointerCapture(e.pointerId);trascinamento=false;if(cambiata){ignoraClick=true;setTimeout(()=>ignoraClick=false,0);try{if(ev.type==='pointercancel'){noteAnteprimaRidisegna(c.s);rinfresca();}else sostituisci(c,nuova);}catch(err){noteAnteprimaRidisegna(c.s);toast(err.message,false);via();}if(!sessione)via();}}
  annullaDrag=()=>fine({type:'pointercancel'});punto.addEventListener('pointermove',move);punto.addEventListener('pointerup',fine);punto.addEventListener('pointercancel',fine);
 }
 function misureRidimensionamento(el,c,g){return {scala:g.scala,rapporto:g.img.height/g.img.width,ink:inchiostro(c)||{l:0,t:0,r:1,b:1}};}
 function ridimensiona(e,el,punto){
  if(e.button!==0)return;const c=contesto(el);if(!c)return;const g=geometria(el,c);if(!g.a4)return;
  e.preventDefault();e.stopPropagation();const angolo=punto.dataset.ridimensiona,x=e.clientX,y=e.clientY,m=misureRidimensionamento(el,c,g),eventi=new AbortController();let cambiata=false,nuova=g.v;
  punto.setPointerCapture(e.pointerId);
  function fine(ev){
   annullaDrag=null;eventi.abort();if(punto.hasPointerCapture(e.pointerId))punto.releasePointerCapture(e.pointerId);trascinamento=false;
   if(!cambiata)return;ignoraClick=true;setTimeout(()=>ignoraClick=false,0);
   try{if(ev.type==='pointercancel'){noteAnteprimaRidisegna(c.s);if(sessione)rinfresca();else via();}else{const m=maniglia;sostituisci(c,nuova);m?.focus({preventScroll:true});if(!sessione)AppuntiA4.riseleziona(c.s,c.v.da,m);}}
   catch(err){noteAnteprimaRidisegna(c.s);via();toast(err.message,false);}
  }
  punto.addEventListener('pointermove',ev=>{
   if(ev.pointerId!==e.pointerId)return;const dx=ev.clientX-x,dy=ev.clientY-y;if(!cambiata&&Math.hypot(dx,dy)<3)return;
   if(!cambiata){cambiata=true;trascinamento=true;}
   nuova=F.ridimensionaA4(g.v,angolo,dx,dy,m);AppuntiA4.muovi(g,nuova);aggiornaManiglia(g.contenuto.querySelector('img'),c);
  },{signal:eventi.signal});
  for(const tipo of ['pointerup','pointercancel'])punto.addEventListener(tipo,fine,{signal:eventi.signal});annullaDrag=()=>fine({type:'pointercancel'});
 }
 function posiziona(el,conMenu=false){
  if(!conMenu)via();const c=contesto(el);if(!c)return;maniglia=E('div',null,'note-figure-posizione');maniglia.tabIndex=0;maniglia.popover='manual';maniglia.setAttribute('role','group');maniglia.setAttribute('aria-label','Sposta figura: trascina o usa le frecce');document.body.append(maniglia);maniglia.showPopover();Object.assign(maniglia.style,{margin:'0',inset:'auto'});aggiornaManiglia(el,c);maniglia.onpointerdown=e=>{if(!e.target.closest('[data-ridimensiona]'))avvia(e,el,maniglia);};maniglia.ondblclick=e=>{if(e.target.closest('[data-ridimensiona]'))return;if(c.v.src.startsWith('_disegni/')){e.preventDefault();e.stopPropagation();via();apriDisegno(c.s,c);}};maniglia.onkeydown=e=>{
   if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.key.toLowerCase()==='z'){e.preventDefault();e.stopPropagation();via();noteCronologia(c.s,e.shiftKey);return;}
   if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();e.stopPropagation();const att=contesto(el);if(att)elimina(att);return;}
   if(e.target.closest('[data-ridimensiona]'))return;
   if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
   e.preventDefault();e.stopPropagation();const att=contesto(el);if(!att)return;
   const g=geometria(el,att),passo=e.shiftKey?10:1,dx=e.key==='ArrowRight'?passo:e.key==='ArrowLeft'?-passo:0,dy=e.key==='ArrowDown'?passo:e.key==='ArrowUp'?-passo:0;
   try{
    const host=el.closest('.note-host'),v=F.sposta(g.v,dx*g.scala,dy*g.scala,g),m=maniglia;sostituisci(att,v);
    // Col menu aperto la figura ridisegnata la ritrova il menu (rinfresca).
    if(g.a4){AppuntiA4.muovi(g,v);if(m?.isConnected)aggiornaManiglia(g.contenuto.querySelector('img'),att);if(!sessione)AppuntiA4.riseleziona(att.s,att.v.da,m);}
    else if(!sessione){const nuova=host.querySelector('.mdb[data-da="'+att.v.da+'"] .note-visual img');if(nuova)posiziona(nuova);else via();}
   }catch(err){toast(err.message,false);via();}
  };
  if(el.closest('.note-a4-paper'))for(const [angolo,nome]of [['nw','alto a sinistra'],['ne','alto a destra'],['sw','basso a sinistra'],['se','basso a destra']]){
   const b=button('',null);b.className='note-figure-resize';b.dataset.ridimensiona=angolo;b.title='Ridimensiona da '+nome+' · proporzioni mantenute · frecce, Maiusc per un passo maggiore';b.setAttribute('aria-label',b.title);b.onpointerdown=e=>ridimensiona(e,el,b);
   b.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();const att=contesto(el);if(!att)return;
    try{const g=geometria(el,att),passo=(e.shiftKey?10:1)*g.scala,dx=e.key==='ArrowLeft'?-passo:e.key==='ArrowRight'?passo:0,dy=e.key==='ArrowUp'?-passo:e.key==='ArrowDown'?passo:0,v=F.ridimensionaA4(g.v,angolo,dx,dy,misureRidimensionamento(el,att,g));AppuntiA4.muovi(g,v);aggiornaManiglia(g.contenuto.querySelector('img'),att);sostituisci(att,v);if(!sessione)AppuntiA4.riseleziona(att.s,att.v.da,b,angolo);}catch(err){toast(err.message,false);via();}
   };maniglia.append(b);
  }
  if(!conMenu)maniglia.focus();return maniglia;
 }
 document.addEventListener('pointerdown',e=>{
  const host=e.target.closest?.('.note-host'),area=e.target.closest?.('.note-a4,.editor-preview,.editor-preview-side,.note-visuale');
  if(e.button===0&&host&&area&&(e.altKey||host.classList.contains('note-seleziona-figure'))){
   const figure=[...area.querySelectorAll('.note-visual img')].reverse().filter(i=>i.getClientRects().length&&(!visuale(i)||figuraDi(i)));
   const el=figure.find(i=>{const r=rettangolo(i);return e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;});
   if(el){menu(el);avvia(e,el,maniglia);return;}
  }
  const el=figuraDi(e.target);if(el)avvia(e,el);
 },true);
 // Il trascinamento del browser (e del motore della superficie, fra i paragrafi) non vale per una figura che si sposta sulla pagina.
 document.addEventListener('dragstart',e=>{const v=e.target.closest?.('.note-visual');if(v&&(!visuale(v)||v.dataset.layer!=='inline'))e.preventDefault();},true);
 function apriDisegno(s,c){
  try{const id=c.v.src.match(/([0-9a-f-]{36})\.(?:png|svg)$/)[1],r=window.vault.disegni.leggi(s.courseId,id);if(r.error)throw Error(r.error);if(r.annotazioni)annota(s,c,r.annotazioni);else disegno(s,c);}catch(e){toast(e.message,false);}
 }
 /* «Modifica disegno» dal menu della figura della Scrittura visuale: la figura che comincia alla riga `riga`. */
 function modifica(s,riga){
  const cm=s?.mde?.codemirror,v=cm&&F.leggi(cm.getValue().split('\n'),riga);
  if(!s.cur||!v||!v.src.startsWith('_disegni/'))return false;
  apriDisegno(s,{s,cm,v,file:s.cur.file,versione:s.versione,originale:cm.getValue()});return true;
 }
 function annota(s,c,scena){
  s=s||noteStatoAttivo();if(!s?.cur||!s.mde){toast('Apri un appunto per annotare.',false);return;}via();mdbChiudi(true,s);
  /* ⚠️ Dalla Scrittura visuale si disegna sul foglio A4, con i margini in vista, e alla fine si torna
     a scrivere (prova a mano del 18 novembre). Prima si passava dall'anteprima di EasyMDE, che restava
     accesa dopo Applica: la superficie spariva, la copia del testo sotto la tela si stendeva per tutta
     la larghezza (righe che non andavano a capo) e la superficie le restava sotto. */
  if(typeof AppuntiVisuale!=='undefined'&&AppuntiVisuale.attiva(s)){
   if(!AppuntiA4.scegli(s,'a4'))return;
   const torna=()=>{if(AppuntiA4.scegli(s,'scrittura'))s.mde.codemirror.focus();};
   return AppuntiA4.annota(s,c,scena,torna).catch(e=>{toast(e.message,false);torna();});
  }
  if(AppuntiA4.attiva(s))return AppuntiA4.annota(s,c,scena).catch(e=>toast(e.message,false));
  const cm=s.mde.codemirror,originale=cm.getValue(),versione=s.versione,file=s.cur.file,z=s.courseId,cursor=cm.getCursor('from');
  if(!s.mde.isPreviewActive())noteAlternaAnteprima(s);
  const preview=noteHost(s).querySelector('.editor-preview-active,.editor-preview-side-active,.md-prev');
  const blocchi=[...(preview?.querySelectorAll('.mdb')||[])];
  let blocco=blocchi.find(b=>+b.dataset.a>=cursor.line);
  const elenco=blocco?.closest('ul,ol');if(elenco)blocco=elenco.querySelector('.mdb')||blocco;
  const ancora=c?.v.da??(blocco?+blocco.dataset.da:cursor.line);
  const from={line:ancora,ch:0},to=from;
  function verifica(){if(s.cur?.file!==file||s.courseId!==z||s.versione!==versione||cm.getValue()!==originale)throw Error('L’appunto è cambiato. Annulla e riapri il disegno.');}
  AppuntiAnnotaUI.apri({s,scena,verifica,ancora,figura:c?.v,preview,conferma(src,ritaglio){
   verifica();const base=c?c.v:{src,caption:'Disegno',percento:100,style:{align:'left',layer:'front',x:0,y:0}};let v={...base,src};
   // La figura stretta ai segni: la larghezza in percento della colonna, il posto in percento e in em.
   if(ritaglio){
    const p=base.percento||100,x0=base.style.x??(base.style.align==='right'?100-p:base.style.align==='center'?(100-p)/2:0),percento=Math.max(10,Math.min(100,Math.round((ritaglio.r-ritaglio.l)*p)));
    v={...v,percento,style:base.style.layer==='inline'?base.style:{...base.style,x:Math.max(-100,Math.min(100,x0+ritaglio.l*p)),y:(base.style.y||0)+ritaglio.t*(ritaglio.altezzaEm||0)}};
   }
   if(c)sostituisci(c,v);else{cm.changeGeneration(true);cm.replaceRange('\n\n'+F.scrivi(v)+'\n\n',from,to,'+disegno');noteAnteprimaRidisegna(s);}
  }});
 }
 async function disegno(s,c){
  s=s||noteStatoAttivo();if(!s?.cur||!s.mde){toast('Apri un appunto per inserire il disegno.',false);return;}
  via();mdbChiudi(true,s);const cm=s.mde.codemirror,originale=cm.getValue(),versione=s.versione,file=s.cur.file,z=s.courseId,from=cm.getCursor('from'),to=cm.getCursor('to');
  const dialog=E('dialog',null,'note-disegno-dialog zaino-modale zaino-modale-grande tbar-ctl'),bar=E('div',null,'tbar'),tela=E('div',null,'note-disegno-tela'),errore=E('output');errore.setAttribute('role','status');dialog.setAttribute('aria-label','Disegno negli appunti');let editor,busy=false;
  function verifica(){if(!dialog.open||s.cur?.file!==file||s.versione!==versione||cm.getValue()!==originale)throw Error('L’appunto è cambiato. Chiudi e riapri il disegno.');}
  // La veste di tutte le finestre (interfaccia/finestra.js, 18 novembre 2026): in alto a destra la x e la spunta, di sola icona.
  const applica=ZainoFinestra.icona(c?'Aggiorna disegno':'Inserisci disegno','check',async()=>{
   if(busy||!editor?.api)return;busy=true;applica.disabled=true;
   try{
    verifica();const scene=LimModello.scena({elements:editor.api.getSceneElements().filter(e=>!e.isDeleted),appState:{},files:{}});
    if(!scene.elements.length)throw Error('Disegna almeno un elemento.');
    if(scene.elements.some(e=>!['rectangle','diamond','ellipse','arrow','line','freedraw','text'].includes(e.type)||e.link))throw Error('Usa forme, frecce, testo o tratto libero senza collegamenti.');
    const png=await LimEditor.exportToBlob({elements:scene.elements,appState:{...editor.api.getAppState(),exportBackground:false,exportWithDarkMode:false,exportEmbedScene:true},files:{},mimeType:'image/png',maxWidthOrHeight:3200,exportPadding:16});
    const dati=await new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>ko(Error('Impossibile preparare il disegno.'));r.readAsDataURL(png);});
    const svg=await LimEditor.exportToSvg({elements:scene.elements,appState:{...editor.api.getAppState(),exportBackground:false,exportWithDarkMode:false},files:{},exportPadding:16});
    const vettore=AppuntiSvg.daDOM(svg,scene.elements);
    verifica();const salvato=window.vault.disegni.salva(z,{png:dati,vettore});if(salvato.error)throw Error(salvato.error);verifica();
    const v=c?{...c.v,src:salvato.src}:{src:salvato.src,caption:'Disegno',percento:60,style:{align:'center',layer:'inline'}};
    if(c)sostituisci(c,v);else{cm.replaceRange('\n\n'+F.scrivi(v)+'\n\n',from,to,'+disegno');noteAnteprimaRidisegna(s);}dialog.close();
   }catch(e){errore.textContent=e.message;}finally{busy=false;applica.disabled=false;}
  });
  applica.disabled=true;ZainoFinestra.barra({dentro:bar,titolo:'Disegno',chiudi:{nome:'Annulla',fn:()=>dialog.close()},conferma:applica});dialog.append(bar,tela,errore);document.body.append(dialog);dialog.showModal();ZainoFinestra.fuoco(dialog);dialog.addEventListener('close',()=>{editor?.smonta();dialog.remove();},{once:true});
  try{
   await LavagnaUI.carica();verifica();let data={elements:[],appState:{viewBackgroundColor:'#ffffff',currentItemFontFamily:2},files:{}};
   if(c){const id=c.v.src.match(/([0-9a-f-]{36})\.(?:png|svg)$/)[1],r=window.vault.disegni.leggi(z,id);if(r.error)throw Error(r.error);const blob=new Blob([Uint8Array.from(atob(r.dati.split(',')[1]),c=>c.charCodeAt(0))],{type:'image/png'});data=await LimEditor.loadFromBlob(blob,null,null);LimModello.scena(data);verifica();}
   editor=LavagnaUI.montaEditor(tela,bar,{data:{...data,scrollToContent:true},ready:()=>{applica.disabled=false;},onChange:()=>{},link:()=>{}});
  }catch(e){errore.textContent=e.message;}
 }
 document.addEventListener('click',e=>{if(ignoraClick){e.preventDefault();e.stopImmediatePropagation();return;}const el=figuraDi(e.target);if(el&&visuale(el)&&(e.metaKey||e.ctrlKey))return;if(el){e.preventDefault();e.stopImmediatePropagation();menu(el);}else if(!trascinamento&&(bubble||maniglia)&&!bubble?.contains(e.target)&&!maniglia?.contains(e.target))via();},true);
 document.addEventListener('dblclick',e=>{const el=figuraDi(e.target),c=el&&contesto(el);if(c&&c.v.src.startsWith('_disegni/')){e.preventDefault();e.stopImmediatePropagation();apriDisegno(c.s,c);}},true);
 document.addEventListener('contextmenu',e=>{const el=figuraDi(e.target);if(el){e.preventDefault();e.stopImmediatePropagation();menu(el);}},true);
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&annullaDrag){e.preventDefault();annullaDrag();return;}
  // Esc non chiude il menu della figura: si sceglie ✕ o ✓ (prova a mano del 18 novembre).
  if(e.key==='Escape'&&sessione){e.preventDefault();e.stopImmediatePropagation();return;}
  // Le frecce spostano la figura del menu anche quando il fuoco è su un suo bottone; non nei campi.
  if(sessione&&maniglia&&e.key.startsWith('Arrow')&&!maniglia.contains(e.target)&&!e.target.closest?.('input,textarea,select,[contenteditable=true]')){maniglia.onkeydown(e);return;}
  if(e.key==='Escape'&&(bubble||maniglia)){e.preventDefault();e.stopImmediatePropagation();via();return;}if(e.key==='Escape'){const s=noteStatoAttivo();if(s&&noteHost(s).classList.contains('note-seleziona-figure')){e.preventDefault();e.stopImmediatePropagation();seleziona(s,false);}}},true);window.addEventListener('resize',()=>{annullaDrag?.();via();});document.addEventListener('scroll',()=>{if(trascinamento)return;if(!sessione){via();return;}if(maniglia&&sessione.el.isConnected)aggiornaManiglia(sessione.el);},true);
 window.AppuntiFigureUI={installa,seleziona,annota,disegno,menu,posiziona,rettangolo,chiudi:via,modifica,elimina:(s,riga)=>{const cm=s?.mde?.codemirror,v=cm&&F.leggi(cm.getValue().split('\n'),riga);if(s?.cur&&v)elimina({s,cm,v,file:s.cur.file,versione:s.versione,originale:cm.getValue()});}};
}());
