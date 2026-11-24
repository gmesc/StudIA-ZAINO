/* I comandi seguono lo strumento quando si sposta nel banco. Nessun appunto
   viene copiato su disco: la proiezione è una vista temporanea di sola lettura. */
(function(){
 'use strict';
 const L=window.BancoLettura,api=window.vault?.presentazione;
 let proiezione=null,intero=null,pop=null,barra=null,timerBarra=null,aprendo=false;
 const testuali=new Set([...BancoMateriali.istanze('appunti'),'studio','flashcard']);
 const $=s=>document.querySelector(s),perId=id=>window.bancoElemento(id);
 function blocco(id){return perId(id)?.closest('.blocco');}
 function chiave(id){return 'studia.lettura.'+window.corsoAttivo()+'.'+id;}
 function percentuale(id){if(intero?.id===id)return intero.zoom;try{return L.scala(localStorage.getItem(chiave(id))||100);}catch(_){return 100;}}
 function nota(id){return window.noteStati().find(s=>s.id===id);}
 function testo(id){const el=perId(id),s=nota(id);if(s&&window.AppuntiA4?.attiva(s))return el?.querySelector('.note-a4');return el?.querySelector('.editor-preview-active,.editor-preview-active-side,.zstudio-banco')||el;}
 // Ingrandire un altro banco parcheggia il documento nel magazzino, senza
 // chiuderlo. La finestra pubblica conserva l'ultimo quadro fino al ritorno.
 function temporaneamenteNascosta(p){const prima=window.bancoZoomLeggi?.();return !!(prima&&window.BancoForme.bloccoCon(prima,p.id));}
 function scrolls(id){const el=perId(id);if(!el)return [];
  return [...el.querySelectorAll('.note-a4,.editor-preview,.CodeMirror-scroll,.zstudio-banco,#pdfFrame,#pdf2Frame,.fonte-extra-frame')].map(e=>({e,x:e.scrollLeft,y:e.scrollTop}));
 }
 function ripristinaScroll(r){r.forEach(s=>{if(s.e.isConnected){s.e.scrollLeft=s.x;s.e.scrollTop=s.y;}});}
 function avvisa(e){if(typeof window.toast==='function')window.toast(e?.message||String(e),false);}
 function button(nome,icona,fn){const e=document.createElement('button');e.type='button';e.className='tbtn';e.title=nome;e.setAttribute('aria-label',nome);e.innerHTML=UiIcone.svg(icona);e.onclick=fn;return e;}
 function zoom(id,n,salva=true){
  const el=perId(id),body=el?.closest('.bcorpo');if(!body)return;
  const s=nota(id),cm=s?.mde?.codemirror,info=cm?.getScrollInfo(),r=testo(id),a=r&&ancoraDom(r);
  n=L.scala(n);body.style.setProperty('--lettura-scala',n/100);
  if(intero?.id===id)intero.zoom=n;
  else if(salva)try{localStorage.setItem(chiave(id),String(n));}catch(_){}
  cm?.refresh();if(info)cm.scrollTo(info.left,info.top);
  if(a)requestAnimationFrame(()=>allineaDom(r,a));
  if(pop?.dataset.strumento===id)aggiornaMisura(pop,n);
  if(intero?.id===id)aggiornaMisura(barra,n);
 }
 function aggiornaMisura(host,n){if(!host)return;const v=host.querySelector('output');if(v)v.textContent=n+'%';const meno=host.querySelector('[data-meno]'),piu=host.querySelector('[data-piu]');if(meno)meno.disabled=n<=75;if(piu)piu.disabled=n>=300;}
 function misura(host,id){
  const meno=button('Riduci il testo','minus',()=>zoom(id,L.passo(percentuale(id),-1)));meno.dataset.meno='';
  const output=document.createElement('output');output.setAttribute('aria-label','Dimensione del testo');
  const piu=button('Ingrandisci il testo','plus',()=>zoom(id,L.passo(percentuale(id),1)));piu.dataset.piu='';
  host.append(meno,output,piu,button('Ripristina il testo al 100%','rotate-ccw',()=>zoom(id,100)));aggiornaMisura(host,percentuale(id));
 }
 function dimensione(id,b){
  if(pop){pop.remove();pop=null;}
  pop=document.createElement('div');pop.className='lettura-pop';pop.setAttribute('popover','auto');pop.setAttribute('role','group');pop.setAttribute('aria-label','Dimensione del testo');pop.dataset.strumento=id;
  const row=document.createElement('div');row.className='tbar';pop.append(row);misura(row,id);document.body.append(pop);pop.showPopover();
  const r=b.getBoundingClientRect();pop.style.top=Math.min(innerHeight-pop.offsetHeight-8,r.bottom+4)+'px';pop.style.left=Math.max(8,Math.min(innerWidth-pop.offsetWidth-8,r.right-pop.offsetWidth))+'px';
 }
 // La scelta appartiene a questa vista di Appunti e la segue quando cambia posto.
 const temiAppunti=new Map();
 function temaAppunti(id){return temiAppunti.get(id)||document.documentElement.dataset.theme;}
 function aggiornaTemaAppunti(id,b){
  const pannello=b.closest('.blocco'),tema=temaAppunti(id),scuro=tema==='scuro';
  if(temiAppunti.has(id))pannello.dataset.temaBanco=tema;
  else delete pannello.dataset.temaBanco;
  const nome='Passa al tema '+(scuro?'chiaro':'scuro')+' in questo banco Appunti';
  b.setAttribute('aria-label',nome);
  UiIcone.imposta(b,scuro?'sun':'moon',nome);
 }
 function pulsanteTemaAppunti(id){
  const b=document.createElement('button');b.type='button';b.className='chiptoggle tbtn';b.dataset.temaAppunti=id;
  b.onclick=()=>{
   const tema=AspettoStanza.altroTema(temaAppunti(id));
   if(tema===document.documentElement.dataset.theme)temiAppunti.delete(id);
   else temiAppunti.set(id,tema);
   aggiornaTemaAppunti(id,b);
   if(proiezione?.id===id)gestoAggiornato(proiezione);
  };
  return b;
 }
 function controlli(){
  if(!window.BANCO?.stato)return;
  document.querySelectorAll('.blocco .blettura').forEach(e=>e.remove());
  document.querySelectorAll('.blocco[data-proiezione]').forEach(e=>delete e.dataset.proiezione);
  document.querySelectorAll('.blocco[data-tema-banco]').forEach(e=>delete e.dataset.temaBanco);
  window.bancoBlocchiVisibili().forEach(b=>{
   const id=window.bancoStrumentoIn(b),el=perId(id),h=el?.closest('.blocco')?.querySelector('.bhead');if(!h)return;
   const row=document.createElement('span');row.className='blettura';row.setAttribute('role','group');row.setAttribute('aria-label','Lettura e presentazione');
   if(BancoMateriali.tipo(id)==='appunti')row.append(pulsanteTemaAppunti(id));
   if(testuali.has(id)){const z=button('Dimensione del testo','type',()=>dimensione(id,z));z.dataset.lettura='';row.append(z);zoom(id,percentuale(id),false);}
   const f=button('Schermo intero (Esc per uscire)','maximize',()=>schermoIntero(id));f.dataset.intero='';row.append(f);
   // GOBBO contiene le note private. PRESENTA proietta il deck, mai l'editor.
   if(!window.bancoStrumento(id)?.privato){
    const p=button(id==='presenta'?'Presenta le slide a schermo intero':proiezione?.id===id?'Chiudi la finestra di proiezione':'Apri finestra di proiezione',id==='presenta'?'play':'external-link',()=>proiezione?.id===id?chiudiProiezione():apriProiezione(id));p.dataset.proietta='';p.setAttribute('aria-pressed',String(proiezione?.id===id));row.append(p);
   }h.append(row);
   const tema=row.querySelector('[data-tema-appunti]');if(tema)aggiornaTemaAppunti(id,tema);
   if(proiezione?.id===id)el.closest('.blocco').dataset.proiezione='1';
  });
  if(proiezione&&(!blocco(proiezione.id)&&!temporaneamenteNascosta(proiezione)||proiezione.zaino!==window.corsoAttivo()))chiudiProiezione();
  if(intero&&(!blocco(intero.id)||intero.zaino!==window.corsoAttivo()))esciIntero();
 }
 function mostraBarra(){if(!barra)return;delete barra.dataset.nascosta;clearTimeout(timerBarra);timerBarra=setTimeout(()=>{if(barra&&!barra.matches(':focus-within,:hover')&&!document.querySelector(':popover-open,dialog[open]'))barra.dataset.nascosta='1';},2200);}
 function vai(id,verso){
  const s=nota(id);if(s&&window.AppuntiA4?.attiva(s)){AppuntiA4.pagina(s,verso);return;}
  const v=id==='fonte'?window.PDFJS?.viewer:id==='fonte2'?window.FONTE2?.viewer:window.FontiMultipli?.get(id)?.stato.viewer;
  if(v){v.currentPageNumber=Math.max(1,Math.min(v.pagesCount,v.currentPageNumber+verso));return;}
  if(id==='flashcard'&&verso>0){const next=$('#zstudyNext');if(next&&!next.hidden&&!next.disabled){next.click();return;}}
  const e=testo(id);if(!e)return;const top=e.getBoundingClientRect().top;
  const nodes=[...e.querySelectorAll('h1,h2,h3,h4,article')].filter(n=>n.getClientRects().length);
  const n=verso>0?nodes.find(n=>n.getBoundingClientRect().top>top+30):nodes.reverse().find(n=>n.getBoundingClientRect().top<top-10);
  if(n)n.scrollIntoView({block:'start'});else e.scrollBy({top:verso*e.clientHeight*.8});
 }
 async function schermoIntero(id){
  if(intero){await esciIntero();return;}
  const b=blocco(id);if(!b)return;pop?.hidePopover();window.closePops?.();
  const s=nota(id),v=id==='fonte'?window.PDFJS?.viewer:id==='fonte2'?window.FONTE2?.viewer:window.FontiMultipli?.get(id)?.stato.viewer;
  const scala=percentuale(id),letturaPrima=testo(id),ancoraPrima=letturaPrima&&ancoraDom(letturaPrima),linea=s?.mde?.codemirror.lineAtHeight(s.mde.codemirror.getScrollInfo().top,'local');
  intero={id,zaino:window.corsoAttivo(),scroll:scrolls(id),focus:document.activeElement,tabindex:perId(id).getAttribute('tabindex'),note:s,noteFile:s?.cur?.file,preview:s?.mde?.isPreviewActive(),side:s?.mde?.isSideBySideActive(),scala,zoom:b.dataset.scalaBanco==='75'?100:Math.max(200,scala),pdf:v&&{v,documento:v.pdfDocument,scala:v.currentScaleValue,pagina:v.currentPageNumber},mappa:id==='mappa'?{file:window.MAPPA?.mia?.file,registro:window.MAPPA?.registro,z:{...window.MAPPA?.z}}:null};
  if(s?.mde&&!window.AppuntiA4?.attiva(s)){window.mdbChiudi?.(true,s);if(intero.side)s.mde.toggleSideBySide();if(!s.mde.isPreviewActive())s.mde.togglePreview();}
  document.documentElement.dataset.presentazione='1';b.dataset.presentazione='1';
  perId(id).querySelectorAll(':scope > .tbar,:scope > header,:scope > .panehead').forEach(e=>e.dataset.presentazioneToolbar='1');
  barra=document.createElement('div');barra.className='presentazione-bar tbar';barra.setAttribute('role','toolbar');barra.setAttribute('aria-label','Presentazione');
  const nome=document.createElement('span');nome.className='presentazione-titolo';nome.textContent=titolo(id);barra.append(nome);
  barra.append(button('Passaggio precedente','chevron-left',()=>vai(id,-1)),button('Passaggio successivo','chevron-right',()=>vai(id,1)));
  if(testuali.has(id))misura(barra,id);
  if(v){const pref=id==='fonte'?'pdf':id==='fonte2'?'pdf2':window.FontiMultipli.get(id).prefisso;[['Riduci','minus','ZoomOut'],['Adatta alla larghezza','move-horizontal','ZoomLvl'],['Ingrandisci','plus','ZoomIn']].forEach(([t,i,suffisso])=>barra.append(button(t,i,()=>{if(suffisso==='ZoomLvl')v.currentScaleValue='page-width';else $('#'+pref+suffisso)?.click();})));}
  if(id==='mappa')barra.append(button('Adatta la mappa alla finestra','maximize-2',()=>$('#mAdatta')?.click()));
  if(!window.bancoStrumento(id)?.privato)barra.append(button(id==='presenta'?'Presenta le slide':'Apri finestra di proiezione','external-link',()=>apriProiezione(id)));
  barra.append(button('Esci dallo schermo intero (Esc)','x',esciIntero));
  b.append(barra);barra.addEventListener('focusout',mostraBarra);barra.addEventListener('pointerleave',mostraBarra);mostraBarra();
  perId(id).setAttribute('tabindex','-1');perId(id).focus({preventScroll:true});window.bancoDopoLayout?.();
  if(testuali.has(id)){
   zoom(id,intero.zoom,false);const corrente=intero;
   const allinea=()=>{if(intero!==corrente)return;const e=testo(id);if(s&&!corrente.preview&&!corrente.side){const n=[...e.querySelectorAll('.mdb')].find(n=>Number(n.dataset.da)<=linea&&Number(n.dataset.a)>=linea);n?.scrollIntoView({block:'start'});}else allineaDom(e,ancoraPrima);};
   requestAnimationFrame(allinea);setTimeout(allinea,400);
  }
  const r=await api?.intero(true);if(r?.error){avvisa(r.error);ripristinaIntero();}
 }
 function ripristinaIntero(){
  if(!intero)return;const prima=intero;intero=null;clearTimeout(timerBarra);barra?.remove();barra=null;
  delete document.documentElement.dataset.presentazione;document.querySelectorAll('[data-presentazione],[data-presentazione-toolbar]').forEach(e=>{delete e.dataset.presentazione;delete e.dataset.presentazioneToolbar;});
  const s=prima.note,stesso=prima.zaino===window.corsoAttivo();
  const el=perId(prima.id);if(el){if(prima.tabindex==null)el.removeAttribute('tabindex');else el.setAttribute('tabindex',prima.tabindex);}
  if(stesso&&s?.cur?.file===prima.noteFile&&s?.mde){if(s.mde.isPreviewActive()!==prima.preview)s.mde.togglePreview();if(s.mde.isSideBySideActive()!==prima.side)s.mde.toggleSideBySide();s.mde.codemirror.refresh();}
  zoom(prima.id,stesso?prima.scala:percentuale(prima.id),false);window.bancoDopoLayout?.();
  function ripristina(){if(!stesso||intero||prima.zaino!==window.corsoAttivo())return;if(prima.mappa&&prima.mappa.file===window.MAPPA?.mia?.file&&prima.mappa.registro===window.MAPPA?.registro){window.MAPPA.z={...prima.mappa.z};window.mappaApplicaZoom();}if(prima.pdf&&prima.pdf.documento===prima.pdf.v.pdfDocument){try{prima.pdf.v.currentScaleValue=prima.pdf.scala;prima.pdf.v.currentPageNumber=prima.pdf.pagina;}catch(_){}}ripristinaScroll(prima.scroll);}
  requestAnimationFrame(ripristina);let attesa;const adatta=()=>{clearTimeout(attesa);attesa=setTimeout(ripristina,120);};window.addEventListener('resize',adatta);setTimeout(()=>{window.removeEventListener('resize',adatta);ripristina();},900);
  if(stesso&&prima.focus?.isConnected)prima.focus.focus({preventScroll:true});
 }
 async function esciIntero(){ripristinaIntero();await api?.intero(false);}
 function titolo(id){return blocco(id)?.querySelector('.bdoc')?.title||window.bancoStrumento(id)?.nome||'Proiezione';}
 function ancoraDom(el){
  const nodes=[...el.querySelectorAll('.mdb,p,li,h1,h2,h3,h4,summary')].filter(n=>n.getClientRects().length);
  return L.ancora(nodes.map((n,i)=>{const r=n.getBoundingClientRect();return {id:i,top:r.top,height:r.height};}),el.getBoundingClientRect().top+16);
 }
 function allineaDom(el,a){if(!a)return;const n=[...el.querySelectorAll('.mdb,p,li,h1,h2,h3,h4,summary')].filter(n=>n.getClientRects().length)[Number(a.id)];if(n){const r=n.getBoundingClientRect();el.scrollTop+=L.posizione({top:r.top,height:r.height},a)-el.getBoundingClientRect().top-16;}}
 function corniceArea(p,area){
  if(!p.box){
   const box=document.createElement('div');box.className='proiezione-area';
   const comandi=document.createElement('div');comandi.className='proiezione-area-comandi';
   const impostazioni=button('Impostazioni del puntatore e dello spot','settings',()=>p.menuLaser(impostazioni));impostazioni.className='proiezione-laser-setting';impostazioni.setAttribute('aria-haspopup','dialog');impostazioni.setAttribute('aria-expanded','false');
   const maniglia=document.createElement('button');maniglia.type='button';maniglia.textContent='Area proiettata';
   maniglia.title='Trascina per spostare l’inquadratura; usa le frecce quando il pulsante è selezionato. Dentro l’area: tieni premuto il tasto destro per usare il puntatore. L’ingranaggio ne regola forma, spot e durata.';
   comandi.append(impostazioni,maniglia);box.append(comandi);document.body.append(box);p.box=box;
   let presa=null;
   maniglia.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();presa={x:e.clientX,y:e.clientY,punto:{...p.punto}};maniglia.setPointerCapture(e.pointerId);});
   maniglia.addEventListener('pointermove',e=>{if(!presa||!p.area||!p.ritaglio)return;
    sposta((e.clientX-presa.x)/(p.area.width-p.ritaglio.width||1),(e.clientY-presa.y)/(p.area.height-p.ritaglio.height||1),presa.punto);
   });
   maniglia.addEventListener('pointerup',()=>presa=null);maniglia.addEventListener('lostpointercapture',()=>presa=null);
   maniglia.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(!d)return;e.preventDefault();sposta(d[0]*.05,d[1]*.05,p.punto);});
   function sposta(x,y,base){p.punto={x:Math.max(0,Math.min(1,base.x+x)),y:Math.max(0,Math.min(1,base.y+y))};p.dirty=true;}
  }
  p.box.hidden=false;Object.assign(p.box.style,{left:area.x+'px',top:area.y+'px',width:area.width+'px',height:area.height+'px'});
 }
 async function aggiornaProiezione(p){
  if(proiezione!==p)return;
  p.timer=null;
  const el=perId(p.id),b=blocco(p.id);if(p.zaino!==window.corsoAttivo()||!b&&!temporaneamenteNascosta(p)){await chiudiProiezione();return;}
  if(!b||b.hidden||!b.getClientRects().length){if(p.box)p.box.hidden=true;p.fermaLaser?.(true);p.dirty=true;p.timer=setTimeout(()=>aggiornaProiezione(p),250);return;}
  try{
   let quadro={sessione:p.sessione,titolo:titolo(p.id),tema:temaAppunti(p.id)==='scuro'?'dark':'light'};
   const target=testuali.has(p.id)?testo(p.id):el.querySelector('#pdfFrame,#pdf2Frame,.fonte-extra-frame,#mappaSvg,.lim-editor')||el;
   const r=target.getBoundingClientRect(),misure=[r.x,r.y,r.width,r.height].join(',');
   if(r.width<2||r.height<2){if(p.box)p.box.hidden=true;p.fermaLaser?.(true);p.dirty=true;p.timer=setTimeout(()=>aggiornaProiezione(p),100);return;}
   if(!p.dirty&&p.misure===misure){p.timer=setTimeout(()=>aggiornaProiezione(p),250);return;}
   p.dirty=false;p.misure=misure;
   const bordo=b.getBoundingClientRect(),x=Math.ceil(Math.max(r.x+2,bordo.left+4)),y=Math.ceil(Math.max(r.y+2,bordo.top+4));
   const area=L.rettangolo({x,y,width:Math.min(r.x+target.clientWidth-2,bordo.right-4)-x,height:Math.min(r.y+target.clientHeight-2,bordo.bottom-4)-y},{width:innerWidth,height:innerHeight});
   const crop=L.inquadratura(area,p.vista,p.punto);if(p.ritaglio&&JSON.stringify(p.ritaglio)!==JSON.stringify(crop))p.fermaLaser?.(true);p.area=area;p.ritaglio=crop;corniceArea(p,p.ritaglio);
   if(testuali.has(p.id)){
    const reso=ProiezioneContenuti.clone(target);
    quadro={...quadro,tipo:'clone',html:reso.html,layout:{x:r.x-p.ritaglio.x,y:r.y-p.ritaglio.y,width:p.ritaglio.width,height:p.ritaglio.height}};
   }else{
    const viewer=p.id==='fonte'?window.PDFJS?.viewer:p.id==='fonte2'?window.FONTE2?.viewer:window.FontiMultipli?.get(p.id)?.stato.viewer;
    if(viewer?.pdfDocument){
     const immagine=await ProiezioneContenuti.pdf(viewer,target,p.ritaglio,p.vista,p);
     if(p.annullato||proiezione!==p)return;
     const pagina=[...target.querySelectorAll('.page')].find(e=>{const r=e.getBoundingClientRect();return r.bottom>p.ritaglio.y&&r.top<p.ritaglio.y+p.ritaglio.height;});
     const n=Number(pagina?.dataset.pageNumber)||viewer.currentPageNumber,sorgente=p.id==='fonte'?window.ANTEPRIMA:p.id==='fonte2'?window.FONTE2:window.FontiMultipli.get(p.id).stato;
     const spans=[...(pagina?.querySelectorAll('.textLayer span')||[])].filter(e=>{const r=e.getBoundingClientRect();return r.bottom>p.ritaglio.y&&r.top<p.ritaglio.y+p.ritaglio.height&&r.right>p.ritaglio.x&&r.left<p.ritaglio.x+p.ritaglio.width;});
     const chiave=sorgente.file+'#'+n;
     if(p.fonteChiave!==chiave){const f=await window.vault.citazioni.crea(p.zaino,sorgente.file,n,'');if(f.error)throw Error(f.error);p.fonteChiave=chiave;p.fonteLink=f.rimando;}
     quadro={...quadro,tipo:'pdf',immagine,fonte:{titolo:FontiNomi.visibile(sorgente.file)+'; p. '+n,link:p.fonteLink,testo:spans.map(e=>e.textContent).join(' ').slice(0,100000)}};
    }else if(p.id==='mappa'){
     const immagine=await ProiezioneContenuti.mappa(target,p.ritaglio,p.vista,p);
     if(p.annullato||proiezione!==p)return;
     quadro={...quadro,tipo:'mappa',immagine};
    }else if(p.id==='lim'){quadro={...quadro,tipo:'lavagna',immagine:await window.ZainoLim.editor.immagine(p.ritaglio,p.vista)};}else quadro={...quadro,tipo:'immagine',area:p.ritaglio};
   }
   // I pochi pannelli catturati come screenshot non devono incorporare il laser
   // locale: il pubblico riceve già lo stesso gesto sul proprio livello SVG.
   let risposta;try{
    if(quadro.tipo==='immagine'){
     p.visibilitaLaser?.(false);
     // capturePage legge il fotogramma del compositore: la sola modifica CSS
     // non basta, deve prima essere stato dipinto un fotogramma senza laser.
     await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    }
    risposta=await api.aggiorna(quadro);
   }finally{p.visibilitaLaser?.(true);}
   if(risposta.error)throw Error(risposta.error);if(risposta.chiusa){if(proiezione===p){libera(p);proiezione=null;controlli();}return;}
  }catch(e){if(proiezione!==p||p.annullato)return;avvisa(e);await chiudiProiezione();return;}
  if(proiezione===p)p.timer=setTimeout(()=>aggiornaProiezione(p),p.dirty?16:250);
 }
 async function apriProiezione(id){
  if(window.bancoStrumento(id)?.privato){avvisa('Questo pannello contiene note private e non si proietta.');return;}
  if(id==='presenta'){try{await window.ZainoPresenta?.presenta();}catch(e){avvisa(e);}return;}
  if(aprendo)return;if(!api){avvisa('La proiezione richiede l’app desktop.');return;}
  if(proiezione?.id===id)return;aprendo=true;
  try{
   if(proiezione)await chiudiProiezione();const r=await api.apri({corso:window.corsoAttivo()});if(r.error)throw Error(r.error);
   proiezione={id,zaino:window.corsoAttivo(),sessione:r.sessione,vista:r.vista,punto:{x:0,y:0},html:null,md:null,dirty:true};
   const p=proiezione,s=nota(id);
   p.smontaLaser=ProiezioneLaser.collega(p,api);
   if(s?.mde&&!window.AppuntiA4?.attiva(s)){
    p.nota={s,file:s.cur?.file,preview:s.mde.isPreviewActive(),side:s.mde.isSideBySideActive()};
    window.mdbChiudi?.(true,s);if(p.nota.side)s.mde.toggleSideBySide();if(!s.mde.isPreviewActive())s.mde.togglePreview();
   }
   p.observer=new MutationObserver(()=>p.dirty=true);p.observer.observe(perId(id),{subtree:true,childList:true,attributes:true,characterData:true});
   p.observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
   controlli();aggiornaProiezione(proiezione);
  }catch(e){avvisa(e);}finally{aprendo=false;}
 }
 function libera(p){
  clearTimeout(p.timer);p.annullato=true;p.smontaLaser?.();p.render?.cancel();p.observer?.disconnect();p.box?.remove();
  const n=p.nota,s=n?.s;
  if(s?.mde&&s.cur?.file===n.file&&p.zaino===window.corsoAttivo()&&s.mde.isPreviewActive()&&!n.preview){
   s.mde.togglePreview();if(n.side&&!s.mde.isSideBySideActive())s.mde.toggleSideBySide();
  }
 }
 async function chiudiProiezione(){const p=proiezione;proiezione=null;if(p)libera(p);controlli();await api?.chiudi();}
 function gestoAggiornato(p){p.dirty=true;if(p.timer){clearTimeout(p.timer);p.timer=setTimeout(()=>aggiornaProiezione(p),16);}}
 function avvia(){
  controlli();window.addEventListener('banco-layout',controlli);
  new MutationObserver(()=>{
   document.querySelectorAll('.blettura [data-tema-appunti]').forEach(b=>aggiornaTemaAppunti(b.dataset.temaAppunti,b));
   if(proiezione)gestoAggiornato(proiezione);
  }).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  api?.onVista(d=>{const p=proiezione;if(p?.sessione===d.sessione){
   if(d.ancora&&p.area)p.punto=L.ancoraVista(p.area,p.vista,p.punto,d.vista,d.ancora);
   p.vista=d.vista;gestoAggiornato(p);
  }});
  api?.onSposta(d=>{const p=proiezione;if(p?.sessione!==d.sessione||!p.area)return;
   const mosso=L.spostaVista(p.area,p.vista,p.punto,d.dx,d.dy);p.punto=mosso.punto;gestoAggiornato(p);
   // Alla fine del ritaglio si continua nel documento: dalla LIM non serve
   // tornare al portatile per raggiungere il passaggio successivo.
   const el=perId(p.id),target=testuali.has(p.id)?testo(p.id):el.querySelector('#pdfFrame,#pdf2Frame,.fonte-extra-frame,#mappaSvg,.lim-editor');
   if(p.id==='mappa'){
    const matrice=target?.getScreenCTM();if(matrice&&window.MAPPA?.z){MAPPA.z.x-=mosso.resto.x/matrice.a;MAPPA.z.y-=mosso.resto.y/matrice.d;window.mappaApplicaZoom();}
   }else if(p.id==='lim'&&window.ZainoLim.editor.api){const a=window.ZainoLim.editor.api,s=a.getAppState();a.updateScene({appState:{scrollX:s.scrollX-mosso.resto.x/s.zoom.value,scrollY:s.scrollY-mosso.resto.y/s.zoom.value}});}else if(target){target.scrollLeft+=mosso.resto.x;target.scrollTop+=mosso.resto.y;}
  });
  api?.onChiusa(d=>{if(proiezione?.sessione===d.sessione){libera(proiezione);proiezione=null;controlli();}});
  api?.onUscita(ripristinaIntero);
  window.addEventListener('pointermove',e=>{if(intero&&e.clientY<56)mostraBarra();});
  window.addEventListener('studia:lim-disegno',()=>{if(proiezione?.id==='lim')proiezione.dirty=true;});
  document.addEventListener('input',()=>{if(proiezione)proiezione.dirty=true;},true);
  document.addEventListener('scroll',()=>{if(proiezione)proiezione.dirty=true;},true);
  document.addEventListener('selectionchange',()=>{if(proiezione)proiezione.dirty=true;});
  window.addEventListener('keydown',e=>{if(!intero)return;if(e.key==='Tab')mostraBarra();if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();esciIntero();}},true);
 }
 window.BancoPresentazione={zoom,percentuale,schermoIntero,esciIntero,apriProiezione,chiudiProiezione,controlli,stato:()=>({intero:intero?.id||'',proiezione:proiezione?.id||''})};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',avvia);else avvia();
}());
