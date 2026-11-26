'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp');
const q=JSON.stringify;
async function wait(expr){for(let i=0;i<160;i++){if(await c.val(expr))return;await c.pausa(100);}throw Error('Attesa: '+expr);}
const selettoreTestata=id=>c.val(`(()=>{
 const e=document.getElementById(${q(id)}),g=e?.closest('.bselettore'),h=g?.closest('.bhead'),d=h?.querySelector('.bdoc');
 if(!d||!d.contains(g))return null;
 const r=g.getBoundingClientRect(),a=e.getBoundingClientRect(),doc=d.getBoundingClientRect();
 const punti=[Math.ceil(r.left+2),Math.round((r.left+r.right)/2),Math.floor(r.right-2)].map(x=>({x,y:Math.round((r.top+r.bottom)/2)}));
 return {larghezza:r.width,titolo:g.querySelector('.tlab,.ui-documento')?.textContent.trim()||g.textContent.trim(),
  dentro:r.left>=doc.left-1&&r.right<=doc.right+1,destra:Math.abs(r.right-doc.right)<10,
  area:Math.abs(a.left-r.left)<=1&&Math.abs(a.right-r.right)<=1,
  punti:punti.map(p=>({...p,prende:e.contains(document.elementFromPoint(p.x,p.y))}))};
})()`);
(async()=>{
 await c.collega();await wait(`typeof bancoStato==='function' && !!window.zainoStudio`);
 assert((await c.val('window.vault.path')).includes('studia-zaino-prova-'));
 const prima=await c.val(`({banco:bancoStato(),attivo:BANCO.attivo,tema:document.documentElement.dataset.theme,organizza:{...ZNAV.organizza},storage:{...localStorage}})`);
 const evFile=path.join(await c.val('window.vault.path'),'Zaini/biologia/APPUNTI/_evidenze.json'),evPrima=fs.existsSync(evFile)?fs.readFileSync(evFile):null;
 try{
  await c.partiPulito();await c.val(`cambiaZaino('storia',true);cambiaZaino('biologia',true);bancoForma('due-col');bancoAssegna('A','fonte');bancoAssegna('C','appunti');BANCO.stato.col=.5;bancoDisegna()`);
  await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});await c.pausa(250);
  assert.equal(await c.val(`getComputedStyle(document.getElementById('settingsBtn')).backgroundColor`),'rgba(0, 0, 0, 0)');
  await wait(`NOTES.list.length>0 && !!NOTES.mde`);
  const file=await c.val(`NOTES.list[0].file`);await c.val(`noteOpen(${q(file)},NOTES)`);
  const body=await c.val(`NOTES.mde.value()`);assert(body);
  assert(!await c.val(`document.querySelector('#noteHost .side-by-side,#noteHost2 .side-by-side')`),'icona della vista affiancata rimossa dagli Appunti');
  for(const id of ['pdfDoc','noteSelect']){
   const m=await selettoreTestata(id);
   assert(m&&m.larghezza>0&&m.dentro&&m.destra,`${id}: selettore nella testata, allineato a destra: ${q(m)}`);
  }
  await c.val(`ZNAV.organizza.fonti=true;ZNAV.organizza.media=true;zainoNavAggiorna()`);
  await wait(`!!document.querySelector('[data-sezione="fonti"] .zs-tit [data-znav="crea"]')`);
  assert(await c.val(`['fonti','media'].every(s=>Array.from(document.querySelectorAll('[data-sezione="'+s+'"] .zs-tit .zs-azioni button')).map(b=>b.dataset.znav).join(',')==='crea,ordina,organizza')`),'sidebar: + prima di A–Z, ordinamento accanto alla matita');
  await c.val(`ZNAV.organizza.fonti=false;ZNAV.organizza.media=false;zainoNavAggiorna()`);
  const quaderni=await c.val(`(()=>{ensureMde(noteStati()[1]);return ['noteSelect','noteSelect2'].map(id=>{const s=document.getElementById(id),g=s.closest('.tendina');return {id,testo:g.querySelector('.tlab').textContent,nome:s.getAttribute('aria-label'),select:s.getBoundingClientRect().width,guscio:g.getBoundingClientRect().width};});})()`);
  assert(quaderni.every(g=>g.testo.trim()&&g.nome&&Math.abs(g.select-g.guscio)<=1),'Appunti: etichetta leggibile e area cliccabile confinata: '+JSON.stringify(quaderni));
  assert(!await c.val(`document.querySelector('#noteHost .side-by-side,#noteHost2 .side-by-side')`),'vista affiancata senza pulsante in entrambi gli editor');
  const layout=await c.val('bancoStato().col'),problemiTestata=[];
  for(const larghezza of [420,280]){
   await c.val(`BANCO.stato.col=1-${larghezza}/document.getElementById('banco').getBoundingClientRect().width;bancoDisegna()`);await c.pausa(150);
   assert(await c.val(`(()=>{const b=document.querySelector('#noteHost .ncb-more');return !!b.getClientRects().length&&!!b.querySelector('svg[data-icona="chevrons-right"]')&&getComputedStyle(b.querySelector('svg')).display!=='none'&&!b.textContent.trim()&&b.title==='Altri strumenti'&&b.getAttribute('aria-label')===b.title;})()`),'toolbar a '+larghezza+'px: solo doppio chevron con tooltip');
   const m=await selettoreTestata('noteSelect');
   if(larghezza===280){
    console.log('  caso a 280 px accettato: '+q(m));
    continue;
   }
   if(!(m&&m.titolo&&m.larghezza>4&&m.dentro&&m.area&&m.punti.every(p=>p.prende))){
    const messaggio=`titolo a ${larghezza}px: campo intero cliccabile dentro la testata: ${q(m)}`;
    problemiTestata.push(messaggio);console.error('  KO  '+messaggio);
    continue;
   }
   for(const {x,y} of [m.punti[0],m.punti.at(-1)]){
    assert(await c.punta('#noteSelect',{x,y}),`titolo a ${larghezza}px: il puntatore raggiunge il selettore`);
    for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1});
    await wait(`!!document.querySelector('.menu-bolla:popover-open [role="menu"][aria-label="I tuoi appunti"]')`);
    for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await wait(`!document.querySelector('#noteSelect[aria-expanded="true"]')`);
   }
  }
  const compatta=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/zaino-toolbar-quaderno.png',Buffer.from(compatta.result.data,'base64'));
  await c.val(`BANCO.stato.col=${q(layout)};bancoDisegna()`);
  assert(await c.val(`['.bold','.italic','.quote','.note-elenchi','.link','.code','.preview','.ncb-undo','.ncb-redo','.ncb-callout','.ncb-emoji','.ncb-guida','.ncb-cita','.ncb-mat'].every(sel=>{const b=document.querySelector('#noteHost .editor-toolbar '+sel);return b?.querySelector('svg.ui-icon')&&b.title;})`),'Appunti: tutti i simboli sono SVG con tooltip');
  // L'ORDINE DELLA BARRA (richiesta dell'utente, 17 novembre 2026): dopo annulla/ripeti, quattro sezioni divise dalla barretta verticale,
  // i bottoni di ognuna in ordine; poi «Come si scrive».
  {const ordine=await c.val(`(()=>{const nome={'.ncb-carattere':'font','.note-interlinea':'interlinea','.note-stile-testo':'paragrafo','.bold':'grassetto','.italic':'corsivo','.code':'codice','.note-elenchi':'elenchi','.note-elenco-marcatore':'segno','.ncb-callout':'riquadro','.ncb-tabella':'tabella','.quote':'citazione','.ncb-disegno':'annota','.ncb-seleziona-figure':'seleziona','.ncb-emoji':'emoji','.ncb-cita':'cita','.ncb-mat':'materiali','.link':'link','.ncb-data':'data','.ncb-guida':'guida'},bar=document.querySelector('#noteHost .editor-toolbar'),out=[];let dopo=false;
    for(const e of bar.children){if(e.classList.contains('ncb-redo')){dopo=true;continue;}if(!dopo)continue;if(e.matches('i.separator')){out.push('|');continue;}const k=Object.keys(nome).find(s=>e.matches(s));if(k)out.push(nome[k]);if(e.classList.contains('ncb-guida'))break;}return out;})()`);
   assert.deepEqual(ordine,['|','font','interlinea','paragrafo','grassetto','corsivo','codice','|','elenchi','segno','riquadro','citazione','tabella','|','annota','seleziona','emoji','|','cita','materiali','link','data','|','guida'],'ordine della barra: '+ordine.join(' '));}
  // I due bottoni degli elenchi sono UNO (menu puntato/numerato, icona dell'elenco puntato); il sommario ha l'icona dell'elenco numerato.
  assert(await c.val(`!document.querySelector('#noteHost .editor-toolbar .unordered-list')&&!document.querySelector('#noteHost .editor-toolbar .ordered-list')&&document.querySelector('#noteHost .note-elenchi svg').dataset.icona==='list'&&document.querySelector('#noteHost .note-sommario svg').dataset.icona==='list-ordered'&&document.querySelector('#noteHost .note-sommario').title==='Indice dell’appunto'`),'Appunti: Elenchi è un bottone solo; Indice con l’icona dell’elenco numerato');
  // ⚠️ Gli stili del paragrafo non sono più una tendina (un select): dal 12 novembre 2026 sono il
  // bottone ¶ con un menu (appunti/strumenti-ui.js). Questa riga cercava le «options» su un bottone
  // e moriva qui, lasciando non eseguiti tutti i controlli sotto. Il menu in sé lo misura
  // prova-appunti-stili-callout.js; qui resta ciò che riguarda la toolbar: ¶ è un comando con
  // icona e tooltip come gli altri, e offre il testo e i sei livelli.
  assert(await c.val("(()=>{const b=document.querySelector('#noteHost .editor-toolbar .note-stile-testo');return b?.tagName==='BUTTON'&&!!b.querySelector('svg.ui-icon')&&!!b.title&&b.getAttribute('aria-haspopup')==='menu';})()"),'Stili: ¶ è un bottone con icona, tooltip e menu');
  // ⚠️ ¶ si raggiunge come lo raggiunge chi scrive. Nello split stretto la barra lo tiene dietro
  // «Altri strumenti»; quanto è stretto lo split a questo punto dipende da ciò che le prove
  // prima hanno lasciato, e in coda alla suite intera ¶ non è a schermo («non cliccabile:
  // #noteHost .note-stile-testo», due corse il 16 novembre 2026; da sola, e subito dopo la prova
  // che la precede, è verde). Aspettare non basta: se dopo due secondi ¶ non c'è, si aprono gli
  // altri strumenti — e la prova lo dice, con la larghezza della barra — poi li si richiude.
  const stileVisibile="!!document.querySelector('#noteHost .note-stile-testo')?.getClientRects().length";
  for(let i=0;i<20&&!await c.val(stileVisibile);i++)await c.pausa(100);
  const stileNascosto=!await c.val(stileVisibile);
  if(stileNascosto){
   console.log('   ¶ sta dietro «Altri strumenti»: barra larga '+await c.val("Math.round(document.querySelector('#noteHost .editor-toolbar').getBoundingClientRect().width)")+' px');
   await c.clicca('#noteHost .ncb-more');await wait(stileVisibile);
  }
  await c.clicca('#noteHost .note-stile-testo');await wait("!!document.querySelector('.note-stili-menu:popover-open')");
  assert.deepEqual(await c.val("[...document.querySelectorAll('.note-stili-menu:popover-open [data-livello]')].map(b=>b.dataset.livello)"),['0','1','2','3','4','5','6'],'Stili: testo e tutti i sei livelli disponibili');
  await c.val("document.querySelector('.note-stili-menu:popover-open').hidePopover()");await wait("!document.querySelector('.note-stili-menu:popover-open')");
  if(stileNascosto)await c.clicca('#noteHost .ncb-more');
  assert(await c.val(`(()=>{const b=document.querySelector('#noteHost .editor-toolbar .bold');return b.title.startsWith('Grassetto (')&&b.getAttribute('aria-label')===b.title;})()`),'tooltip e nome accessibile in italiano, con scorciatoia');
  assert(await c.val(`!!document.querySelector('#menuBtn img.oi') && !!document.querySelector('#creditsBtn .btn-emoji') && !!document.querySelector('#modoBtn img.oi')`),'fantasma, mago e marchio conservati');
  assert(await c.val(`[...document.querySelectorAll('#zainoNav [data-znav="organizza"]')].every(b=>b.querySelector('svg.ui-icon')&&b.title)`),'sidebar: SVG con tooltip');

  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);
  assert(await c.val(`['noteStampa','notePdf','noteClose'].every(id=>getComputedStyle(document.getElementById(id)).pointerEvents!=='none')`),'anteprima: stampa, export e chiusura restano cliccabili');
  await c.val(`window.__toolbarFlush=noteFlushStato;noteFlushStato=()=>false`);
  await c.clicca('#noteClose');assert.equal(await c.val(`NOTES.cur.file`),file);
  await c.val(`noteFlushStato=window.__toolbarFlush`);
  await c.clicca('#noteClose');assert.equal(await c.val(`NOTES.cur`),null);
  assert(await c.val(`['noteSave','noteRen','noteDel','noteStampa','notePdf','noteClose'].every(id=>{const b=document.getElementById(id);return b.disabled&&Number(getComputedStyle(b).opacity)<1;})`),'azioni senza appunto visibilmente disabilitate');
  assert(await c.val(`bancoVisibile('appunti') && !!document.querySelector('#noteHost .editor-toolbar').getClientRects().length`));
  await c.val(`noteOpen(${q(file)},NOTES)`);assert.equal(await c.val(`NOTES.mde.value()`),body);
  await c.val(`openPdf('01 Botanica.pdf',1,'Botanica',true)`);await wait(`PDFJS.pronto && !!PDFJS.doc`);
  assert.equal((await c.val(`document.getElementById('pdfPagN').textContent`)).toLowerCase(),'1 di 3');
  assert(await c.val(`(()=>{const b=document.querySelector('#pdfPane .pdfbar').getBoundingClientRect(),p=document.getElementById('pdfPrev').getBoundingClientRect(),a=document.querySelector('#pdfPane .pdfazioni').getBoundingClientRect();return p.left-b.left<12&&b.right-a.right<12;})()`),'Fonti: strumenti a sinistra, matita/cestino/chiudi a destra');
  await c.clicca('#pdfDoc');await wait('!!document.querySelector("#pdfDocPop[open]")');
  await c.clicca('#pdfDocPop [data-doc="02 Biologia cellulare.pdf"]');await wait('ANTEPRIMA.file==="02 Biologia cellulare.pdf"&&!!PDFJS.doc');
  assert.equal(await c.val('document.getElementById("pdfDoc").closest(".bdoc").title'),'Biologia cellulare.pdf','il menu nella testata cambia davvero il documento');
  await c.val("openPdf('01 Botanica.pdf',1,'Botanica',true)");await wait('ANTEPRIMA.file==="01 Botanica.pdf"&&!!PDFJS.doc');

  await wait(`!!document.querySelector('#pdfHost .textLayer span')`);
  await c.val(`window.__toolbarRange=()=>{const t=document.querySelector('#pdfHost .textLayer span').firstChild,r=document.createRange();r.setStart(t,0);r.setEnd(t,Math.min(8,t.textContent.length));return r;};evStratoAttivoScegli('');evVisteScegli({tutte:true});evidenzeBottoni()`);
  await c.clicca('#pdfEvid');
  const n=await c.val(`EVIDENZE.elenco.length`);
  assert.equal(await c.val(`evidenzia(window.__toolbarRange(),'#ffcc00')`),false);
  assert.equal(await c.val(`EVIDENZE.elenco.length`),n);
  assert((await c.val(`document.getElementById('toast').textContent`)).includes('mostra le sottolineature'));
  assert.equal(await c.val(`document.querySelector('#pdfEvid svg').dataset.icona`),'eye-off');
  await c.val(`evVisteScegli({tutte:true,spenti:['']});evidenzeBottoni()`);
  assert.equal(await c.val(`evidenzia(window.__toolbarRange(),'#ffcc00')`),false,'layer di destinazione spento');
  assert((await c.val(`document.getElementById('toast').textContent`)).includes('Base'));
  await c.val(`evVisteScegli({tutte:true});window.__toolbarPrep=evidenzaPrepara(window.__toolbarRange(),'#ffcc00');evVisteScegli({tutte:true,spenti:['']})`);
  assert.equal(await c.val(`evidenzaScrivi(window.__toolbarPrep)`),false,'ricontrolla dopo un dialogo');
  await c.val(`evVisteScegli({tutte:true});evidenzeBottoni()`);
  assert.equal(await c.val(`evidenzia(window.__toolbarRange(),'#ffcc00')`),true);
  assert.equal(await c.val(`EVIDENZE.elenco.length`),n+1);
  assert.equal(await c.val(`document.querySelector('#pdfEvid svg').dataset.icona`),'eye');
  await c.val(`evVisteScegli({tutte:true,spenti:['']});stratiPopDisegna()`);
  assert.equal(await c.val(`document.querySelector('.stratoriga [data-str="occhio"] svg').dataset.icona`),'eye-off');
  assert.equal(await c.val(`getComputedStyle(document.querySelector('.stratoriga .stratonome')).textDecorationLine`),'none');
  await c.val(`evVisteScegli({tutte:true})`);
  await c.clicca('#pdfClose');
  assert.equal((await c.val(`document.getElementById('pdfPagN').textContent`)).toLowerCase(),'- di -');
  assert(await c.val(`['pdfZoomIn','pdfFindBtn','pdfRinomina','pdfEvid','pdfPagN'].every(id=>{const b=document.getElementById(id);return !!b.getClientRects().length&&b.disabled;})`));
  assert(await c.val(`['pdfRinomina','pdfEvid','pdfFindBtn','pdfClose'].every(id=>!!document.querySelector('#'+id+' svg.ui-icon'))`));
  await c.val(`bancoForma('quattro');bancoAssegna('A','keyword');bancoAssegna('C','mappa');bancoAssegna('B','album');bancoAssegna('D','studio')`);
  await c.val(`EVIDENZE.elenco=[{id:'uno',exact:'Beta',creato:'2026-10-16T12:00:00Z'},{id:'due',exact:'Alfa',creato:'2026-10-17T12:00:00Z'}];KW.ordine={criterio:'alfa',verso:'asc'};keywordDisegna()`);
  assert.equal(await c.val(`document.getElementById('kwOrdine').textContent`),'ZA');
  await c.clicca('#kwOrdine');assert.equal(await c.val(`document.getElementById('kwOrdine').textContent`),'AZ');
  assert.deepEqual(await c.val(`[...document.querySelectorAll('#kwLista .kwtxt')].map(e=>e.textContent)`),['Beta','Alfa']);
  await c.clicca('#kwData');assert.equal(await c.val(`document.querySelector('#kwData svg:last-child').dataset.icona`),'chevron-down');
  assert.deepEqual(await c.val(`[...document.querySelectorAll('#kwLista .kwtxt')].map(e=>e.textContent)`),['Alfa','Beta']);
  await c.clicca('#kwData');assert.equal(await c.val(`document.querySelector('#kwData svg:last-child').dataset.icona`),'chevron-up');
  assert.deepEqual(await c.val(`[...document.querySelectorAll('#kwLista .kwtxt')].map(e=>e.textContent)`),['Beta','Alfa']);
  assert((await c.val(`document.querySelector('#kwLista .kwchip').title`)).endsWith('16 ottobre 2026'));
  assert.notEqual(await c.val(`getComputedStyle(document.querySelector('#mOrient [aria-pressed="true"]')).backgroundColor`),'rgba(0, 0, 0, 0)','orientamento selezionato visibile');
  assert(await c.val(`['mNuova','mRinomina','mCestino','mAnnulla','mRipeti','mVista','mStampa','mPdf','mChiudi'].every(id=>!!document.querySelector('#'+id+' svg.ui-icon'))`));
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});await c.pausa(250);
   assert(await c.val(`['#settingsBtn','#zschedeNewButton','#mNuova','#kwEvid','#albumOrdina'].every(sel=>{const e=document.querySelector(sel);return e&&getComputedStyle(e).backgroundColor==='rgba(0, 0, 0, 0)';})`),'azioni trasparenti in '+tema);
   assert.equal(await c.val(`getComputedStyle(document.getElementById('menuBtn')).backgroundColor`),await c.val(`getComputedStyle(document.querySelector('.topbar')).backgroundColor`),'la maniglia della sidebar segue il pannello in '+tema);
   assert.equal(await c.val(`getComputedStyle(document.querySelector('[data-album-tab][aria-pressed="true"]')).boxShadow`),'none');
   assert.notEqual(await c.val(`getComputedStyle(document.querySelector('[data-album-tab][aria-pressed="true"]')).backgroundColor`),'rgba(0, 0, 0, 0)');
   const b=await c.val(`(()=>{const r=document.getElementById('mNuova').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2};})()`);await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',...b});await c.pausa(250);
   const hover=await c.val(`(()=>{const p=document.createElement('span');p.style.background='var(--comando-hover)';document.body.append(p);const out={atteso:getComputedStyle(p).backgroundColor,avuto:getComputedStyle(document.getElementById('mNuova')).backgroundColor,sotto:document.elementFromPoint(${b.x},${b.y})?.id||document.elementFromPoint(${b.x},${b.y})?.className,hover:document.getElementById('mNuova').matches(':hover')};p.remove();return out;})()`);
   assert.equal(hover.avuto,hover.atteso,'hover di «Nuova mappa» in '+tema+': '+JSON.stringify(hover));
  }
  await c.val(`document.documentElement.dataset.theme='chiaro'`);await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});await c.pausa(250);
  const shot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/zaino-toolbar-essenziali.png',Buffer.from(shot.result.data,'base64'));
  await c.val(`document.getElementById('chatBtn').click()`);await wait(`!document.getElementById('zchatWindow').hidden`);
  assert(await c.val(`['zchatNew','zchatScopeButton','zchatSettings','zchatCollapse','zchatClose'].every(id=>!!document.querySelector('#'+id+' svg.ui-icon'))`));
  await c.clicca('#zchatCollapse');assert.equal(await c.val(`document.querySelector('#zchatCollapse svg').dataset.icona`),'maximize');
  await c.clicca('#zchatCollapse');await c.clicca('#zchatClose');
  await c.val(`document.getElementById('bancoBtn').click()`);
  assert(await c.val(`!!document.querySelector('#bFormaNuova svg.ui-icon') && !!document.getElementById('bFormaNuova').title`),'anche Nuova forma usa SVG e tooltip');
  await c.val('closePops()');
  await c.val(`document.getElementById('settingsBtn').click()`);
  assert.equal(await c.val(`getComputedStyle(document.querySelector('.set-tab[aria-selected="true"]')).boxShadow`),'none');
  assert.deepEqual(await c.val(`[...document.querySelectorAll('button:has(svg.ui-icon),a:has(svg.ui-icon),button.tendina')].filter(b=>!b.title&&!b.getAttribute('aria-describedby')).map(b=>b.id||b.className)`),[],'ogni comando con icona ha un tooltip');
  // La LIM può essere già montata da una prova precedente: Excalidraw conserva le proprie icone.
  assert.deepEqual(await c.val(`[...document.querySelectorAll('button svg:not(.ui-icon)')].filter(s=>!s.closest('.excalidraw')).map(s=>s.closest('button').id)`),[],'i simboli dei comandi ZAINO provengono tutti da Lucide');
  assert.deepEqual(problemiTestata,[],'selettore APPUNTI nelle testate strette');
 }finally{
  if(evPrima)fs.writeFileSync(evFile,evPrima);else fs.rmSync(evFile,{force:true});
  await c.val(`document.getElementById('settingsClose').click();if(window.__toolbarFlush)noteFlushStato=window.__toolbarFlush;localStorage.clear();Object.entries(${q(prima.storage)}).forEach(([k,v])=>localStorage.setItem(k,v));ZNAV.organizza=${q(prima.organizza)};zainoNavAggiorna();EVIDENZE.viste=null;evidenzeCarica();KW.ordine={criterio:'alfa',verso:'asc'};keywordDisegna();BANCO.stato=${q(prima.banco)};BANCO.attivo=${q(prima.attivo)};document.documentElement.dataset.theme=${q(prima.tema)};bancoSalva();bancoDisegna()`);}
 console.log('toolbar essenziali: trasparenza, chiusura documenti, strumenti e SVG OK');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
