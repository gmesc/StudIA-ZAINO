'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp');
const P=require('../../lib/presentazioni');
const q=JSON.stringify;
async function wait(expr,client=c){for(let n=0;n<120;n++){if(await client.val(expr))return;await c.pausa(100);}throw Error('Attesa: '+expr+'; menu aperti: '+JSON.stringify(await client.val(`[...document.querySelectorAll(':popover-open')].map(e=>({classe:e.className,testo:e.textContent}))`)));}
// Una tessera del menu dei colori: il menu scorre, quindi prima la si porta in vista.
async function tessera(sel){await c.val(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:'nearest',behavior:'instant'})`);await c.clicca(sel);}
async function click(nome){
 let menuMiniature=false;
 if(/^(Riga [1-4]|Colonna [1-4]|(Alto|Centro|Basso) (sinistra|centro|destra))$/.test(nome)&&!await c.val('!!document.querySelector(".presenta-posizione-popup:popover-open")'))await click('Posizione');
 // Le voci del menu «Documento» hanno nomi corti (Nuova, Salva, Chiudi…): si cercano DENTRO il menu, che il gesto prima apre.
 const voceDocumento=['Nuova','Rinomina','Salva','Esporta HTML','Elimina','Chiudi'].includes(nome);if(voceDocumento)await click('PRESENTAZIONE');
 // Le voci di «+ Inserisci» hanno nomi corti (Testo, Forma, Tabella…) che nel pannello sono anche altro — «Testo» è una scheda —:
 // si chiamano «Inserisci › Testo» e si cercano DENTRO il menu, che il gesto prima apre.
 const voceInserisci=nome.startsWith('Inserisci › ');if(voceInserisci){await click('Inserisci');nome=nome.slice(12);}
 let sel=((voceInserisci||voceDocumento)?'#presentaPane .presenta-voci-menu':'#presentaPane')+' [aria-label='+JSON.stringify(nome)+']';
 // Il menu dei colori comune (ZainoPalette.apri) sta nel body, non dentro #presentaPane: le sue tessere si cercano lì quando è aperto.
 if(!await c.val(`!!document.querySelector(${q(sel)})`)&&await c.val(`!!document.querySelector('.zaino-palette:popover-open [aria-label=${JSON.stringify(nome)}]')`))sel='.zaino-palette:popover-open [aria-label='+JSON.stringify(nome)+']';
 const allineamento='.presenta-menu-allineamento:popover-open [aria-label='+q(nome)+']';
 if(await c.val(`!!document.querySelector(${q(allineamento)})`))sel=allineamento;
 if(nome!=='Altri comandi di testo'&&await c.val(`!!document.querySelector(${q(sel)})?.closest('.presenta-tipografia-popup:not(:popover-open)')`))await click('Altri comandi di testo');
 if(['Nuovo approfondimento','Duplica slide','Stato successivo animato','Copia stile','Incolla stile','Elimina slide'].includes(nome)){
  await c.val('document.querySelector(".presenta-scaletta [aria-pressed=true]").scrollIntoView({block:"center",behavior:"instant"});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const r=await c.val('(()=>{const e=document.querySelector(".presenta-scaletta [aria-pressed=true]"),r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()');
  /* ⚠️ LA SONDA DEL MENU DELLE MINIATURE (cancelletto del 19 novembre 2026: dopo «Duplica slide» il menu restava aperto e
     l'attesa scadeva, 4 corse su 11 sul ramo, 1 su 9 su main). Un menu che resta aperto dopo un clic su una sua voce vuol dire
     che il comando non è partito: invece di chiuderlo, la prova registra quante volte il menu nasce dal clic destro e dove
     arrivano pressione, rilascio e clic, e se cade lo dice. */
  await c.val(`(()=>{const s=window.__sondaMenu={menu:0,eventi:[]};s.oss?.disconnect();s.oss=new MutationObserver(m=>{for(const r of m)for(const n of r.addedNodes)if(n.nodeType===1&&(n.matches('.popmenu')&&n.querySelector('.presenta-voci-menu')))s.menu++;});s.oss.observe(document.getElementById('presentaPane'),{childList:true,subtree:true});
   if(!window.__sondaAscolta){window.__sondaAscolta=true;for(const t of ['pointerdown','pointerup','pointermove','mousedown','mouseup','click','contextmenu'])window.addEventListener(t,e=>{const z=window.__sondaMenu;if(!z)return;const b=e.target.closest?.('button');z.eventi.push({t,tasto:e.button,tasti:e.buttons,x:Math.round(e.clientX),y:Math.round(e.clientY),su:b?.getAttribute('aria-label')||e.target.tagName,bersaglio:!!e.target.closest?.('[data-bersaglio]'),menu:z.menu,ms:Math.round(performance.now())});},true);}})()`);
  for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,...r,button:'right',buttons:type==='mousePressed'?2:0,clickCount:1});await wait(`!!document.querySelector(${q(sel)})?.closest(':popover-open')`);
  menuMiniature=true;
 }
 await c.val(`document.querySelector(${q(sel)}).scrollIntoView({block:'center',behavior:'instant'});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);try{await wait(`(()=>{const e=document.querySelector(${q(sel)});if(!e||e.disabled)return false;const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));})()`);}
 catch(e){
  // ⚠️ «Attesa scaduta» da sola non dice perché il bersaglio non si può cliccare (17 novembre 2026,
  // «Modifica stile 1»): si aggiunge che cosa gli sta sopra, se è spento, e che cosa sta sotto il puntatore.
  throw Error('«'+nome+'» non si può cliccare: '+JSON.stringify(await c.val(`(()=>{const e=document.querySelector(${q(sel)});if(!e)return {assente:true};const d=n=>n?n.tagName+'.'+String(n.className).slice(0,50)+(n.getAttribute('aria-label')?'['+n.getAttribute('aria-label')+']':''):null,r=e.getBoundingClientRect(),h=[...document.querySelectorAll(':hover')].pop();return {spento:!!e.disabled,rettangolo:[Math.round(r.left),Math.round(r.top),Math.round(r.width),Math.round(r.height)],finestra:[innerWidth,innerHeight],sopra:d(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)),sottoIlPuntatore:d(h),dialoghi:[...document.querySelectorAll('dialog[open]')].map(x=>String(x.className).slice(0,40))};})()`))+' · '+e.message);
 }
 if(menuMiniature)await c.val(`(()=>{const e=document.querySelector(${q(sel)}),r=e.getBoundingClientRect();e.dataset.bersaglio='1';window.__sondaMenu.prima={x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),menu:window.__sondaMenu.menu,ms:Math.round(performance.now())};})()`);
 const punto=await c.clicca(sel);await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 if(menuMiniature){
  /* Il comando è partito se il menu si chiude (ogni voce chiude il menu prima di fare). Se no, la sonda parla. */
  try{await wait(`!document.querySelector('.presenta-voci-menu')?.closest(':popover-open')`);}
  catch(_){const altriProcessi=await c.invia('Target.getTargets',{}).then(r=>r.result?.targetInfos?r.result.targetInfos.filter(t=>t.type==='iframe').length:'n/d '+JSON.stringify(r.error||'').slice(0,60),()=>'n/d');throw Error('«'+nome+'»: il menu delle miniature è rimasto aperto dopo il clic, il comando non è partito. Sonda: '+JSON.stringify(await c.val(`(()=>{const z=window.__sondaMenu,e=document.querySelector('[data-bersaglio]'),r=e?.getBoundingClientRect(),sotto=document.elementFromPoint(${punto.x},${punto.y});return {punto:${q(punto)},prima:z.prima,dopo:e?{x:Math.round(r.x),y:Math.round(r.y),w:Math.round(r.width),h:Math.round(r.height),collegato:e.isConnected,nelMenuAperto:!!e.closest(':popover-open')}:'il bersaglio non c’è più',menuNatiDalClicDestro:z.menu,eventi:z.eventi.slice(-16),sullAnteprima:(()=>{const f=document.querySelector('#presentaPane iframe.presenta-anteprima')?.getBoundingClientRect();return !!f&&${punto.x}>=f.left&&${punto.x}<=f.right&&${punto.y}>=f.top&&${punto.y}<=f.bottom;})(),sotto:sotto?(sotto.closest('button')?.getAttribute('aria-label')||sotto.tagName+'.'+String(sotto.className).slice(0,40)):null,sottoEBersaglio:!!sotto?.closest('[data-bersaglio]'),fuoco:document.hasFocus(),ora:Math.round(performance.now()),riquadriInAltriProcessi:${q(altriProcessi)}};})()`)));}
  await c.val(`document.querySelectorAll('[data-bersaglio]').forEach(e=>delete e.dataset.bersaglio)`);
 }
 if(nome==='Scegli un’animazione')await wait('!!document.querySelector(".presenta-galleria-animazioni[open]")');
 if(nome==='Nuova slide'){await wait('!!document.querySelector(".presenta-scelta-modello[open]")');await c.clicca('.presenta-scelta-modello [data-modello=vuota]');}
}

async function doppioClicBlocco(){
 const id=await c.val('ZainoPresenta.bloccoSelezionato'),sel='section.present .presenta-slide [data-block-id="'+id+'"]';
 await c.val('document.querySelector("#presentaPane iframe").scrollIntoView({block:"center",behavior:"instant"})');
 await frameWait('document.querySelector(".reveal").dataset.modificaPronta==="true"&&document.querySelector(".reveal").dataset.bloccato==="false"');
 const bersaglio=`(()=>{const b=document.querySelector(${q(sel)});if(!b)return null;const r=b.getBoundingClientRect();for(const k of [.5,.15,.85]){const x=r.left+r.width*k,y=r.top+r.height/2;if(document.elementFromPoint(x,y)?.closest('[data-block-id]')===b)return {x,y};}return null;})()`;
 await frameWait(bersaglio);const p=await frameVal(bersaglio);
 const f=await c.val('(()=>{const e=document.querySelector("#presentaPane iframe"),r=e.getBoundingClientRect();return {x:r.x,y:r.y,k:r.width/e.clientWidth};})()');
 for(const n of [1,2])for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:f.x+p.x*f.k,y:f.y+p.y*f.k,button:'left',buttons:type==='mousePressed'?1:0,clickCount:n});
}
async function doppioClicTesto(){await doppioClicBlocco();await frameWait('!!document.querySelector("[contenteditable=true]")');}

async function scrivi(nome,valore){
 if(nome==='Titolo della slide'){
  const titolo=await c.val("PresentaModello.trova(ZainoPresenta.documento,ZainoPresenta.slideSelezionata).slide.blocks.find(b=>b.type==='title')?.id");
  if(titolo)await c.val('ZainoPresenta.selezionaOggetto('+q(titolo)+')');else await click('Inserisci › Titolo');
  await doppioClicTesto();
  await frameVal('(()=>{const e=document.querySelector("[contenteditable=true]"),r=document.createRange();r.selectNodeContents(e);getSelection().removeAllRanges();getSelection().addRange(r);})()');
  await frameClient.invia('Input.insertText',{text:valore});await click('Termina scrittura');return;
 }
 if(nome==='Testo · Markdown e formule'){
  // Un blocco Markdown esistente deve conservare la formula quando si riapre sul foglio.
  await c.val(`(()=>{const z=ZainoPresenta,s=PresentaModello.trova(z.documento,z.slideSelezionata).slide,b=s.blocks.find(b=>b.id===z.bloccoSelezionato),blocco={...b,markdown:${q(valore)}};delete blocco.richText;z.modifica({tipo:'blocco',slideId:s.id,blockId:b.id,block:blocco},{struttura:true});})()`);return;
 }
 const tipo=await c.val(`document.querySelector('#presentaPane [aria-label='+${q(JSON.stringify(nome))}+']')?.tagName`);
 if(tipo==='BUTTON'){await click(nome);await wait('!!document.querySelector(".presenta-input-popup:popover-open")');}
 await c.val(`(()=>{const e=document.querySelector('.presenta-input-popup [aria-label='+${q(JSON.stringify(nome))}+']')||document.querySelector('#presentaPane [aria-label='+${q(JSON.stringify(nome))}+']');e.value=${q(valore)};e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 if(tipo==='BUTTON')await c.clicca('.presenta-input-popup [aria-label="Chiudi campo"]');
}
async function cicloRighelli(n){await click('Righelli');for(let i=0;i<n;i++)await click('Cambia griglia di riferimento');}

const WS=require('ws');let frameClient=null;const clients=[];
async function collegaTarget(target){
 const ws=new WS(target.webSocketDebuggerUrl,{perMessageDeflate:false});await new Promise((ok,ko)=>{ws.on('open',ok);ws.on('error',ko);});let id=0;const attesi=new Map();ws.on('message',raw=>{const m=JSON.parse(raw);if(m.id&&attesi.has(m.id)){attesi.get(m.id)(m);attesi.delete(m.id);}});
 const invia=(method,params)=>new Promise(resolve=>{const n=++id;attesi.set(n,resolve);ws.send(JSON.stringify({id:n,method,params}));});
 const client={id:target.id,ws,invia,val:async expression=>{const r=await invia('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw Error(JSON.stringify(r.result.exceptionDetails));return r.result.result.value;}};clients.push(client);ws.on('message',raw=>{const m=JSON.parse(raw);if(m.method==='Network.loadingFailed'||m.method==='Log.entryAdded')console.log('frame-network',JSON.stringify(m.params));});await invia('Network.enable',{});await invia('Log.enable',{});return client;
}
async function frameVal(expr){
 const targets=await (await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json(),url=await c.val('document.querySelector("#presentaPane iframe").src');
 const target=targets.find(t=>t.type==='iframe'&&t.url===url);assert(target,'iframe isolato presente');if(frameClient?.id!==target.id)frameClient=await collegaTarget(target);return frameClient.val(expr);
}
async function frameWait(expr){for(let n=0;n<80;n++){if(await frameVal(expr))return;await c.pausa(100);}console.log(await frameVal('({errore:document.body.dataset.errore,pronto:document.querySelector(".reveal").dataset.pronto,fonts:document.fonts.status,classi:document.querySelector(".reveal").className,audio:document.querySelector("audio")?.outerHTML})'));throw Error('Anteprima: '+expr);}
async function trascinaOggetto(blockId,ridimensiona=false,{dx=24,dy=16,modificatori=0}={}){
 await c.val('document.querySelector("#presentaPane iframe").scrollIntoView({block:"center",behavior:"instant"});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 const iframe=await c.val('(()=>{const f=document.querySelector("#presentaPane iframe"),r=f.getBoundingClientRect();return {x:r.x,y:r.y,k:r.width/f.clientWidth};})()');
 const r=await frameVal(`(()=>{const b=document.querySelector('[data-block-id="'+${q(blockId)}+'"]'),e=${ridimensiona?'b.querySelector(".presenta-maniglia")':'b'},r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+Math.min(16,r.height/2)};})()`);
 const x=iframe.x+r.x*iframe.k,y=iframe.y+r.y*iframe.k;
 await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1,modifiers:modificatori});await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
 await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:x+dx,y:y+dy,button:'left',buttons:1,modifiers:modificatori});
 await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:x+dx,y:y+dy,button:'left',clickCount:1,modifiers:modificatori});await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
}
async function riordinaMiniature(da,a,dentro=false){
 const pos=await c.val(`(()=>{const d=document.querySelector('[data-slide-id="'+${q(da)}+'"]'),t=document.querySelector('[data-slide-id="'+${q(a)}+'"]');d.scrollIntoView({block:'center',behavior:'instant'});const r=d.getBoundingClientRect(),s=t.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,dx:s.x+s.width/2,dy:${dentro?'s.y+s.height/2':'s.bottom-8'}};})()`);
 let data;const ascolta=raw=>{const m=JSON.parse(raw);if(m.method==='Input.dragIntercepted')data=m.params.data;};c.ws().on('message',ascolta);await c.invia('Input.setInterceptDrags',{enabled:true});
 try{
  await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:pos.x,y:pos.y});await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x:pos.x,y:pos.y,button:'left',buttons:1,clickCount:1});
  for(let i=1;i<=8&&!data;i++){await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:pos.x+(pos.dx-pos.x)*i/8,y:pos.y+(pos.dy-pos.y)*i/8,button:'left',buttons:1});await c.pausa(40);}
  for(let i=0;i<20&&!data;i++)await c.pausa(50);assert(data,'trascinamento nativo della miniatura avviato');
  for(const type of ['dragEnter','dragOver','drop'])await c.invia('Input.dispatchDragEvent',{type,x:pos.dx,y:pos.dy,data});
 }finally{await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:pos.dx,y:pos.dy,button:'left',buttons:0,clickCount:1});await c.invia('Input.setInterceptDrags',{enabled:false});c.ws().off('message',ascolta);}
}
(async()=>{
 await c.collega();await c.invia('Page.enable');await c.invia('Runtime.enable');await c.invia('Log.enable');c.ws().on('message',raw=>{const m=JSON.parse(raw);if(m.method==='Log.entryAdded'&&m.params.entry.level==='error')console.log('rete',m.params.entry.text);if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')console.log('renderer',m.params.args.map(a=>a.value));if(m.method==='Runtime.exceptionThrown')console.log('eccezione',JSON.stringify(m.params));});await wait('!!window.ZainoPresenta');await c.val(`window.__erroriPresenta=[];window.addEventListener('message',e=>{if(e.data?.presenta&&e.data.tipo==='errore')window.__erroriPresenta.push(e.data.error);});`);const v=await c.val('window.vault.path');assert(v.includes('studia-zaino-prova-'));
 const raccoltaPrima=await c.val('JSON.stringify(ZainoRaccolta.leggi())');const banco=await c.val('bancoStato()');let id;const albumProva=new Set(),materialiProva=new Map();
 const albumPrima=new Set(require('../../lib/album').elenco(v,'biologia').voci.map(x=>x.id));
 try{
  await c.val("cambiaZaino('biologia',true);bancoForma('due-col');bancoAssegna('A','presenta');bancoAssegna('C','gobbo')");
  await wait('!!document.getElementById("presentaDocumenti").closest(".bhead")');
  assert(!await c.val('!!document.querySelector("#presentaPane #presentaDocumenti")'),'PRESENTA: selettore nella testata, assente dalla toolbar');
  assert(!await c.val(`!!document.querySelector('#gobboPane').closest('.blocco').querySelector('[data-proietta]')`),'le note private non offrono la proiezione generica');
  await wait('!!document.querySelector(\'#presentaPane [aria-label="PRESENTAZIONE"]\')');
  assert(await c.val(`['presenta','gobbo'].every(k=>[...document.querySelector('.bsel').options].some(o=>o.value===k))`));
  // BARRA E MENU «DOCUMENTO» (richieste dell'utente, 17 novembre 2026): il bottone «Presenta» non sta più nella barra — resta solo il
  // play dell'intestazione del banco —, e le voci del menu non ripetono «presentazione».
  {await click('PRESENTAZIONE');const m=await c.val(`({voci:[...document.querySelectorAll('#presentaPane .presenta-voci-menu button')].map(b=>b.getAttribute('aria-label')),testi:[...document.querySelectorAll('#presentaPane .presenta-voci-menu button')].map(b=>b.textContent.trim().toLowerCase()),barra:[...document.querySelectorAll('#presentaPane .presenta-bar > *')].map(e=>(e.getAttribute('aria-label')||e.textContent).trim()),play:!!document.querySelector('.bhead [aria-label="Presenta le slide a schermo intero"]')})`);
   assert.deepEqual(m.voci,['Nuova','Rinomina','Salva','Esporta HTML','Elimina','Chiudi'],'voci del menu Documento');assert(m.testi.every(t=>!/presentazione/.test(t)),'nessuna voce ripete «presentazione»: '+JSON.stringify(m.testi));
   assert(!m.barra.some(n=>/^presenta\b/i.test(n)),'il bottone «Presenta» non sta più nella barra: '+JSON.stringify(m.barra));assert(m.play,'resta il play dell’intestazione del banco');await c.val('document.querySelector("#presentaPane .presenta-voci-menu").closest("[popover]").hidePopover()');}
  const precedente=await c.val('ZainoPresenta.documento?.id');
  await click('Nuova');await wait('document.getElementById("uiModal").hasAttribute("open")');
  await c.val(`document.getElementById('umInput').value='Lezione della foglia';document.getElementById('umOk').click()`);await wait('!!ZainoPresenta.documento&&ZainoPresenta.documento.id!=='+q(precedente));id=await c.val('ZainoPresenta.documento.id');
  await scrivi('Titolo della slide','Una foglia al sole');
  await c.val(`document.querySelector('.presenta-stato').click();bancoAttivaBlocco('A')`);
  assert(await c.val(`(()=>{const b=document.querySelector('.presenta-slide-mini[aria-pressed="true"]'),s=getComputedStyle(b);return s.outlineStyle==='none'&&s.backgroundColor!=='rgba(0, 0, 0, 0)';})()`),'miniatura selezionata: solo highlight, senza cornice verde');
  assert.equal(await c.val(`document.querySelector('#zs-presenta .znumero').textContent`),'1','presentazione collegata allo split');
  await c.val(`bancoAssegna('A','album')`);
  assert.equal(await c.val(`document.querySelectorAll('#zs-presenta .attivo, #zs-presenta .znumero').length`),0,'presentazione nascosta senza indicatori residui');
  await c.val(`bancoAssegna('A','presenta')`);

  assert(await c.val('(()=>{const r=document.querySelector(".presenta-tipografia");return r.scrollWidth<=r.clientWidth+1;})()'),'la riga font stretta non taglia comandi e non richiede scroll orizzontale');
  // Riduzione, menu annidati, tastiera e ritorno dei medesimi controlli nella riga.
  await c.val('window.__rigaFont=document.querySelector(".presenta-tipografia");window.__campiFont=[...__rigaFont.querySelectorAll("input,select")];__rigaFont.style.maxWidth="115px"');
  await wait('!document.querySelector(".presenta-altri").hidden');await click('Altri comandi di testo');
  assert(await c.val('(()=>{const p=document.querySelector(".presenta-tipografia-popup"),r=p.getBoundingClientRect();return p.matches(":popover-open")&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;})()'),'bubble dentro la finestra');
  fs.writeFileSync('/private/tmp/presenta-overflow-menu.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await click('Carattere');await wait('!!document.querySelector(".presenta-menu-caratteri:popover-open")');
  assert.deepEqual(await c.sceltaVisibile('.presenta-menu-caratteri:popover-open'),{chiaro:true,scuro:true},'PRESENTA: la voce del font in uso si vede, chiaro e scuro');
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert(await c.val('document.querySelector(".presenta-tipografia-popup").matches(":popover-open")'),'Escape chiude prima il menu figlio');
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  assert(await c.val('!document.querySelector(".presenta-tipografia-popup").matches(":popover-open")&&document.activeElement.classList.contains("presenta-altri")'),'Escape chiude Altri e restituisce il focus');
  await click('Posizione');await wait('!!document.querySelector(".presenta-posizione-popup:popover-open")');
  for(let n=0;n<2;n++)for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await click('Altri comandi di testo');await c.clicca('.presenta-stato');
  assert(await c.val('!document.querySelector(".presenta-tipografia-popup").matches(":popover-open")'),'clic esterno chiude Altri');
  await click('Altri comandi di testo');
  await c.val('__rigaFont.style.maxWidth="";bancoForma("uno");bancoAssegna("A","presenta")');
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1900,height:1100,deviceScaleFactor:1,mobile:false});
  await wait('document.querySelector(".presenta-altri").hidden');
  assert(await c.val('__campiFont.every(e=>e.isConnected&&!e.closest(".presenta-tipografia-popup"))'),'i controlli originali tornano nella riga senza copie');
  const distanzaColore=await c.val(`(()=>{
   const posizione=__rigaFont.querySelector('[aria-label="Posizione"]').getBoundingClientRect();
   const colore=__rigaFont.nextElementSibling.querySelector('.zaino-colore').getBoundingClientRect();
   return {spazio:colore.left-posizione.right,dislivello:Math.abs(colore.bottom-posizione.bottom)};
  })()`);
  assert(distanzaColore.spazio>=0&&distanzaColore.spazio<=10&&distanzaColore.dislivello<1,'dopo lo split il colore torna accanto ai campi del titolo');
  fs.writeFileSync('/private/tmp/presenta-overflow-largo.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.invia('Emulation.clearDeviceMetricsOverride');await c.val('bancoForma("due-col");bancoAssegna("A","presenta");bancoAssegna("C","gobbo")');
  // L’avviso segue la slide corrente, anche quando Reveal riusa il documento compilato.
  const provaAvviso=await c.val('({slide:ZainoPresenta.documento.stacks[0].slides[0].id,titolo:ZainoPresenta.documento.stacks[0].slides[0].blocks[0]})');
  await c.val(`ZainoPresenta.modifica({tipo:'blocco',slideId:${q(provaAvviso.slide)},blockId:${q(provaAvviso.titolo.id)},block:{...${q(provaAvviso.titolo)},style:{fontSize:54,box:{x:7,y:7,width:86,height:2}}}},{struttura:true});ZainoPresenta.modifica({tipo:'aggiungiSlide',slideId:${q(provaAvviso.slide)},direzione:'destra'},{struttura:true})`);
  await wait('!document.querySelector("#presentaPane .presenta-aiuto").hidden');
  const slideVuota=await c.val('ZainoPresenta.documento.stacks[1].slides[0].id');
  for(const [sid,avverti]of [[slideVuota,false],[provaAvviso.slide,true]]){
   const sel='.presenta-slide-mini[data-slide-id="'+sid+'"]';await c.val(`document.querySelector(${q(sel)}).scrollIntoView({block:'center',behavior:'instant'})`);await c.clicca(sel);
   await frameWait(`document.querySelector('section.present .presenta-slide')?.querySelectorAll('.presenta-blocco').length===${avverti?1:0}`);
   await wait(`document.querySelector('#presentaPane .presenta-aiuto').hidden===${!avverti}`);
  }
  await click('Sfondo');assert(!await c.val('document.querySelector("#presentaPane .presenta-aiuto").hidden'),'l’avviso riguarda la slide intera e resta cambiando tab');
  // Atkinson supera la propria riga di pochi pixel, ma resta dentro il riquadro: nessun taglio.
  await c.val(`ZainoPresenta.modifica({tipo:'blocco',slideId:${q(provaAvviso.slide)},blockId:${q(provaAvviso.titolo.id)},block:{...${q(provaAvviso.titolo)},richText:[{text:'Tabelle'}],markdown:'Tabelle',style:{fontFamily:'atkinson',fontSize:54,box:{x:7,y:7,width:24.775,height:11.25}}}},{struttura:true})`);
  await wait('document.querySelector("#presentaPane .presenta-aiuto").hidden');
  assert(await frameVal('(()=>{const b=document.querySelector("[data-slot=title]"),c=b.querySelector(".presenta-contenuto");return b.scrollHeight<=b.clientHeight+1&&c.scrollHeight>c.clientHeight+1;})()'),'il titolo entra nel riquadro anche se le metriche interne superano la riga');
  // A 110 anche il riquadro esterno conta la discendente vuota del font: le lettere entrano.
  await c.val(`ZainoPresenta.modifica({tipo:'blocco',slideId:${q(provaAvviso.slide)},blockId:${q(provaAvviso.titolo.id)},block:{...${q(provaAvviso.titolo)},richText:[{text:'Tabelle'}],markdown:'Tabelle',style:{fontFamily:'atkinson',fontSize:110,box:{x:7,y:6,width:86,height:18}}}},{struttura:true})`);
  await frameWait('getComputedStyle(document.querySelector("[data-slot=title]")).fontSize==="110px"');
  assert(await frameVal('(()=>{const b=document.querySelector("[data-slot=title]");return b.scrollHeight>b.clientHeight+1;})()'),'riproduce il falso allarme delle metriche nel contenitore esterno');
  await wait('document.querySelector("#presentaPane .presenta-aiuto").hidden');
  await c.val(`ZainoPresenta.modifica({tipo:'blocco',slideId:${q(provaAvviso.slide)},blockId:${q(provaAvviso.titolo.id)},block:{...${q(provaAvviso.titolo)},richText:[{text:'Tabelle'}],markdown:'Tabelle',style:{fontFamily:'atkinson',fontSize:110,box:{x:7,y:6,width:86,height:8}}}},{struttura:true})`);
  await wait('!document.querySelector("#presentaPane .presenta-aiuto").hidden');
  await c.val(`ZainoPresenta.modifica({tipo:'blocco',slideId:${q(provaAvviso.slide)},blockId:${q(provaAvviso.titolo.id)},block:${q(provaAvviso.titolo)}},{struttura:true});ZainoPresenta.modifica({tipo:'eliminaSlide',slideId:${q(slideVuota)}},{struttura:true})`);
  await wait('document.querySelector("#presentaPane .presenta-aiuto").hidden');
  await click('Inserisci › Testo');await scrivi('Testo · Markdown e formule','La clorofilla cattura la luce. Formula: \\(x^2\\)');
  await frameVal('window.__privatoRicevuto=false;window.addEventListener("message",e=>{if(JSON.stringify(e.data).includes("NOTA_PRIVATA_UI"))window.__privatoRicevuto=true})');
  await click('Appunti privati');
  await scrivi('Appunti del presentatore · privati','NOTA_PRIVATA_UI · Chiedere un esempio alla classe.');
  await c.val('document.querySelector(".presenta-appunti").hidePopover();ZainoPresenta.flush()');await frameWait('document.querySelector(".presenta-slide")?.textContent.includes("clorofilla")');
  await frameWait('!!document.querySelector(".katex")');
  await cicloRighelli(1);
  await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');
  assert.equal(await frameVal('document.querySelectorAll(".presenta-guide-fisse").length'),1,'il righello mostra le guide anche senza trascinare');
  await cicloRighelli(3);
  await frameWait('!document.querySelector(".presenta-guide-fisse")');
  assert(await frameVal('!!document.querySelector(".katex")'),'matematica effettivamente renderizzata');assert(await frameVal('document.querySelector(".reveal").clientHeight>100'),'anteprima visibile');
  assert(!await frameVal('document.body.innerHTML.includes("NOTA_PRIVATA_UI")'));assert.equal(await frameVal('typeof window.vault'),'undefined');assert.equal(await frameVal('window.__privatoRicevuto'),false,'nessuna nota privata neppure nei metadati dei messaggi');
  // I payload vengono dai produttori reali del drag, poi il ricevitore del pannello li risolve.
  const png=await c.val(`(()=>{const a=document.createElement('canvas');a.width=400;a.height=260;const g=a.getContext('2d');g.fillStyle='#f3f6ed';g.fillRect(0,0,400,260);g.fillStyle='#527c42';g.beginPath();g.ellipse(200,118,106,64,-.5,0,Math.PI*2);g.fill();g.strokeStyle='#d7e8bf';g.lineWidth=4;g.beginPath();g.moveTo(112,165);g.lineTo(286,70);g.moveTo(166,134);g.lineTo(159,84);g.moveTo(211,110);g.lineTo(244,140);g.stroke();return a.toDataURL('image/png').split(',')[1];})()`);
  const aid=await c.val(`(()=>{const r=window.vault.album.salva('biologia',{origine:'foto',materiale:'foglia.png',didascalia:'Foglia sintetica',dati:'data:image/png;base64,${png}'});fotoAggiorna();return r.voce.id;})()`);if(!albumPrima.has(aid))albumProva.add(aid);
  await wait(`!!document.querySelector('#fotoLista [data-id="'+${q(aid)}+'"]')`);
  const drag=await c.val(`(()=>{const dt=new DataTransfer();document.querySelector('#fotoLista [data-id="'+${q(aid)}+'"]').dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));return dt.getData('application/x-studia-lim');})()`);assert(drag);
  await c.val(`(()=>{const dt=new DataTransfer();dt.setData('application/x-studia-lim',${q(drag)});document.getElementById('presentaPane').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));})()`);
  await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==="image")');await c.val('ZainoPresenta.flush()');
  await frameWait('document.querySelector("img")?.naturalWidth>0');await wait('document.querySelector(".presenta-mini img")?.naturalWidth>0');
  await click('Layout');await click('Immagine a sinistra');await click('Sfondo');await click('Nuovo colore dello sfondo');await click('yellow-100');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].background'),'#fef9c3');
  assert.deepEqual(await c.val(`(()=>{const b=document.querySelector('[aria-label="Nuovo colore dello sfondo"]');return [b.textContent,b.querySelector('.zaino-campione')?.style.backgroundColor]})()`),['yellow-100','rgb(254, 249, 195)']);
  const imageId=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").id');
  const textId=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").id');
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box.x'),7);
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").style.box.x'),53);
  await frameWait('getComputedStyle(document.querySelector(".presenta-slide")).backgroundColor==="rgb(254, 249, 195)"');
  const altriPrima=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.filter(b=>b.type!=="image")');
  await trascinaOggetto(imageId);await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box.x>7');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.filter(b=>b.type!=="image")'),altriPrima,'il gesto conserva esattamente gli altri oggetti');
  const spostata=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box');
  await click('Annulla nella presentazione');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box.x'),7);
  await click('Ripeti nella presentazione');await frameWait('document.querySelector(".reveal").dataset.modificaPronta==="true" && !!document.querySelector(".presenta-maniglia")');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box'),spostata);
  await trascinaOggetto(imageId,true);await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box.width>40');
  await click('Titolo');await click('Allineamento del testo');await click('Allineamento del testo · Centro');
  // Campi brevi e comandi immagine allineati: la didascalia si modifica davvero nel popup.
  await click('Immagine');assert.equal(await c.val('document.querySelectorAll(".presenta-proprieta-foglio input[type=text],.presenta-proprieta-foglio textarea").length'),0);assert(await c.val(`(()=>{const box=document.querySelector('.presenta-immagine-comandi').getBoundingClientRect();return ['Sostituisci immagine','Ritaglia immagine'].every(n=>{const r=document.querySelector('[aria-label="'+n+'"]').getBoundingClientRect();return r.width>0&&r.left>=box.left&&r.right<=box.right+1;});})()`));
  await scrivi('Didascalia','Foglia sintetica · prova');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").caption'),'Foglia sintetica · prova');
  await click('Annulla nella presentazione');await click('Didascalia');await click('Testo');
  assert(await c.val(`!document.querySelector('.presenta-input-popup:popover-open')&&document.querySelector('#presentaPane [aria-label="Testo"]').getAttribute('aria-pressed')==='true'`),'clic fuori chiude il campo e cambia tab con un solo gesto');
  await click('Riga 2');assert.equal(await c.val('document.querySelectorAll(".presenta-posizioni [data-cella][aria-pressed=true]").length'),3);
  await click('Colonna 1');assert.equal(await c.val('document.querySelectorAll(".presenta-posizioni [data-cella][aria-pressed=true]").length'),3);
  await cicloRighelli(3);await click('Guide magnetiche');assert.equal(await c.val(`document.querySelector('[aria-label="Guide magnetiche"]').getAttribute('aria-pressed')`),'true');await click('Guide magnetiche');
  await click('Testo');await click('Posizione');assert.equal(await c.val('document.querySelectorAll(".presenta-posizioni [data-cella]").length'),16);
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await wait('!document.querySelector(".presenta-posizione-popup:popover-open")');
  assert.equal(await c.val(`document.querySelector('#presentaPane [aria-label="Testo"]').getAttribute('aria-pressed')`),'true','Escape chiude prima la griglia e conserva l’oggetto');
  await click('Riga 2');assert.equal(await c.val('document.querySelectorAll(".presenta-posizioni [data-cella][aria-pressed=true]").length'),4);
  await cicloRighelli(1);await click('Testo');await click('Posizione');assert.equal(await c.val('document.querySelectorAll(".presenta-posizioni [data-cella]").length'),9);
  await click('Sfondo');assert.equal(await c.val('document.querySelectorAll('+q('.presenta-campi [aria-label="Titolo della slide"]')+').length'),0);
  assert(!await c.val('!!document.querySelector(".presenta-proprieta-foglio>.presenta-colori>span")'),'Sfondo senza titolo ripetuto');
  await click('Nuovo colore dello sfondo');await click('sky-500');await click('Nuovo colore dello sfondo');await click('Bianco');
  // Niente più ultimo colore né slot personali (18 novembre 2026): il colore scelto dalla palette va nei COLORI RECENTI del menu comune.
  assert.equal(await c.val('JSON.parse(localStorage.getItem("zaino.colori.recenti"))[0]'),'#0ea5e9','il colore scelto dalla palette va nei recenti');
  assert(!await c.val('document.querySelector("#presentaPane [aria-label=Bianco]")'),'nel pannello rimane la tavolozza');
  assert(await c.val('parseFloat(getComputedStyle(document.querySelector("#presentaPane iframe")).outlineWidth)>0'),'cornice sullo sfondo bianco anche con zoom ridotto');
  assert.equal(await c.val('document.querySelectorAll(\'.presenta-slot-colori,#presentaPane [aria-label^="Usa colore"]\').length'),0,'niente slot dei colori personali');
  // «Nuovo colore» apre il menu dei colori comune: pipetta, titoletto «Recenti:», 11 tessere, la prima è il colore appena usato.
  await click('Nuovo colore dello sfondo');await wait('!!document.querySelector(".zaino-palette:popover-open")');
  const menu=await c.val(`(()=>{const p=document.querySelector('.zaino-palette:popover-open');return {pipetta:!!p.querySelector('[data-pipetta]'),titolo:p.querySelector('.zaino-recenti-titolo')?.textContent,recenti:[...p.querySelectorAll('[data-recente]')].map(b=>b.dataset.colore||'')};})()`);
  assert.deepEqual({...menu,recenti:menu.recenti.slice(0,1)},{pipetta:true,titolo:'Recenti:',recenti:['#0ea5e9']});assert.equal(menu.recenti.length,8);
  await tessera('.zaino-palette:popover-open [aria-label="rose-500"]');await wait('ZainoPresenta.documento.stacks[0].slides[0].background==="#f43f5e"');
  assert.deepEqual(await c.val('JSON.parse(localStorage.getItem("zaino.colori.recenti")).slice(0,2)'),['#f43f5e','#0ea5e9'],'l’ultimo colore usato va in testa');
  await click('Nuovo colore dello sfondo');await wait('!!document.querySelector(".zaino-palette:popover-open")');await tessera('.zaino-palette:popover-open [data-recente][data-colore="#0ea5e9"]');
  await wait('ZainoPresenta.documento.stacks[0].slides[0].background==="#0ea5e9"');assert.deepEqual(await c.val('JSON.parse(localStorage.getItem("zaino.colori.recenti")).slice(0,2)'),['#0ea5e9','#f43f5e'],'un recente usato torna in testa');

  // Sfondi veri: risorse indipendenti dai blocchi, non una grande immagine spostabile.
  const Fsfondo=require('../fixtures/presentazioni');
  const gifId=await c.val(`(()=>{const r=window.vault.album.salva('biologia',{origine:'foto',materiale:'sfondo.gif',didascalia:'Sfondo animato',dati:'data:image/gif;base64,${Fsfondo.gif.toString('base64')}'});fotoAggiorna();return r.voce.id;})()`);if(!albumPrima.has(gifId))albumProva.add(gifId);
  const videoDir=path.join(v,'Zaini/biologia/MATERIALI/Video');fs.mkdirSync(videoDir,{recursive:true});const videoFile=path.join(videoDir,'04 Sfondo.webm');materialiProva.set(videoFile,fs.existsSync(videoFile)?fs.readFileSync(videoFile):null);fs.writeFileSync(videoFile,Fsfondo.video);
  const blocchiPrimaSfondo=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks');
  const scegliSfondo=async(label)=>{
   const prima=await c.val('ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia?.assetId');
   await click('Album dello zaino');await wait('!!document.querySelector(".presenta-album-sfondi[open]")');
   await c.clicca('.presenta-album-sfondi [aria-label='+q(label)+']');
   await wait('!!document.querySelector(".presenta-album-vista img,.presenta-album-vista video")');
   await c.clicca('.presenta-album-sfondi [aria-label="Usa come sfondo"]');
   await wait('!!ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia&&ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia.assetId!=='+q(prima));
  };
  await scegliSfondo('Immagine · Foglia sintetica');
  await frameWait(`!!document.querySelector('section.present[data-background-image^="presenta://"]')&&getComputedStyle(document.querySelector('section.present>.presenta-slide')).backgroundColor==='rgba(0, 0, 0, 0)'`);
  await frameWait(`(()=>{const s=document.querySelector('.slide-background.present .slide-background-content');return !!s&&getComputedStyle(s).backgroundImage.includes('presenta://');})()`);
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks'),blocchiPrimaSfondo);
  await c.val(`(()=>{const e=document.querySelector('[aria-label="Visualizzazione sfondo"]');e.value='contain';e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await frameWait(`document.querySelector('section.present').dataset.backgroundSize==='contain'`);fs.writeFileSync('/private/tmp/presenta-sfondo-immagine.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await scegliSfondo('Immagine · Sfondo animato');await c.val('ZainoPresenta.flush()');
  const gifAsset=await c.val('ZainoPresenta.documento.assets[ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia.assetId]');assert.equal(gifAsset.mimeType,'image/gif');assert.deepEqual(fs.readFileSync(path.join(P.directory(v,'biologia',id),gifAsset.path)),Fsfondo.gif,'GIF originale conservata senza conversione in immagine statica');
  await frameWait(`(()=>{const el=document.querySelector('section.present');return el.dataset.backgroundImage?.endsWith('.gif')&&document.querySelector('.slide-background.present .slide-background-content').style.backgroundImage.includes('.gif');})()`);
  await scegliSfondo('Video · 04 Sfondo.webm');
  await frameWait(`(()=>{const m=document.querySelector('.slide-background.present video');return !!m&&m.readyState>=2&&m.paused&&m.muted&&m.loop;})()`);
  await click('Audio dello sfondo');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia.muted'),false);await click('Audio dello sfondo');
  await click('Modifica tratto video');await wait('!!document.querySelector(".presenta-clip-dialog .presenta-clip-sfondo")');
  await c.val(`(()=>{const e=document.querySelector('.presenta-clip-dialog [aria-label="Riproduzione"]');e.value='bounce';e.dispatchEvent(new Event('change'));})()`);
  await c.clicca('.presenta-clip-dialog [aria-label="Applica tratto video"]');await wait('ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia.clip?.mode==="bounce"');
  assert.equal(await c.val('ZainoPresenta.documento.schemaVersion'),7);await click('Annulla nella presentazione');

  await c.val('document.querySelector(".presenta-sfondo-comandi").scrollIntoView({block:"center",behavior:"instant"})');fs.writeFileSync('/private/tmp/presenta-sfondo-video.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));{const prova=await c.val(`(()=>{const e=document.querySelector('.presenta-sfondo-comandi [aria-label="Prova sfondo"]');return e&&{visibile:e.textContent.trim(),etichetta:e.getAttribute('aria-label'),titolo:e.title};})()`);
  assert(prova,'il bottone di prova dello sfondo c’è');assert.equal(prova.visibile,'Prova','il testo A SCHERMO del bottone è «Prova», non «Prova sfondo»');
  assert.equal(prova.etichetta,'Prova sfondo','il nome accessibile dice che cosa prova, per chi non vede il contesto');assert.equal(prova.titolo,'Prova sfondo');}
  await click('Prova sfondo');await wait(`document.querySelector('.presenta-prova-animazioni')?.dataset.pronto==='true'`);
  const urlSfondo=await c.val('document.querySelector(".presenta-prova-animazioni iframe").src'),targetsSfondo=await (await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json();
  const playerSfondo=await collegaTarget(targetsSfondo.find(t=>t.type==='iframe'&&t.url===urlSfondo&&t.id!==frameClient.id));
  await wait(`(()=>{const m=document.querySelector('.slide-background.present video');return !!m&&m.readyState>=2&&!m.paused&&m.muted&&m.loop;})()`,playerSfondo);
  await c.clicca('.presenta-prova-animazioni [aria-label="Chiudi prova"]');await wait('!document.querySelector(".presenta-prova-animazioni")');
  await click('Rimuovi sfondo dalla slide');assert(!await c.val('ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia'));await click('Annulla nella presentazione');assert.equal(await c.val('ZainoPresenta.documento.assets[ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia.assetId].kind'),'video');await click('Rimuovi sfondo dalla slide');

  await click('Nuovo colore dello sfondo');await wait('!!document.querySelector(".zaino-palette:popover-open")');await tessera('.zaino-palette:popover-open [data-recente][data-colore="#0ea5e9"]');await click('Copia stile');await wait('!document.querySelector(".presenta-voci-menu")?.closest(":popover-open")');await click('Sfondo');await click('Nuovo colore dello sfondo');await click('Nero');await click('Incolla stile');await wait('ZainoPresenta.documento.stacks[0].slides[0].background==="#0ea5e9"');
  assert.equal(await c.val('getComputedStyle(document.querySelector("#presentaPane iframe")).outlineWidth'),'0px','nessuna cornice sullo sfondo colorato');
  await click('Testo');await click('Allineamento del testo');await click('Allineamento del testo · Destra');
  await frameWait(`getComputedStyle(document.querySelector('[data-block-id="'+${q(textId)}+'"]')).textAlign==="right"`);
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="title").style.align'),'center','il testo non cambia l’allineamento del titolo');
  await click('Nuovo colore del testo');await click('slate-800');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").style.color'),'#1e293b');
  assert(!await c.val('document.querySelector("#presentaPane [aria-label=Automatico]")'));
  await click('Alto destra');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").style.box.y'),7);
  const layoutProva=await c.val('bancoStato()');await c.val('bancoForma("uno");bancoAssegna("A","presenta")');await click('Layout');await click('Immagine a sinistra');await click('Sfondo');await click('Testo');
  await c.val('document.querySelector("#presentaPane iframe").scrollIntoView({block:"start",behavior:"instant"});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  await c.val('ZainoPresenta.flush()');await wait('!document.querySelector("#toast")?.classList.contains("show")');await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:20,y:20});await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');assert(await c.val('(()=>{const f=document.querySelector("#presentaPane iframe"),p=f.parentElement;return f.clientWidth>0 && f.clientWidth<=p.clientWidth+1 && f.clientHeight<=p.clientHeight+1 && Math.abs(f.clientWidth/f.clientHeight-16/9)<.01})()'),'anteprima contenuta nello spazio sopra le impostazioni e proporzioni conservate');assert(await frameVal('(()=>{const r=document.querySelector(".slides").getBoundingClientRect();return Math.abs(r.width-innerWidth)<2 && Math.abs(r.height-innerHeight)<2})()'),'Reveal riempie davvero il frame senza margini laterali');const foglioShot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/private/tmp/presenta-sul-foglio.png',Buffer.from(foglioShot.result.data,'base64'));
  await click('Sfondo');
  await c.val(`document.querySelector('[aria-label="Nuovo colore dello sfondo"]').scrollIntoView({block:"center",behavior:"instant"});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))`);
  assert(await c.val(`(()=>{const r=document.querySelector('[aria-label="Nuovo colore dello sfondo"]').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})()`),'il «Nuovo colore» dello sfondo è visibile');
  const slotsShot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/private/tmp/presenta-slot-visibili.png',Buffer.from(slotsShot.result.data,'base64'));
  await click('Nuovo colore dello sfondo');const paletteShot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/private/tmp/presenta-colori-personali.png',Buffer.from(paletteShot.result.data,'base64'));await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await wait('!document.querySelector(".presenta-palette:popover-open")');
  await c.val(`BANCO.stato=${q(layoutProva)};bancoSalva();bancoDisegna()`);

  await click('Immagine');await c.val('document.querySelector("#presentaPane iframe").scrollIntoView({block:"start",behavior:"instant"});new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');
  const altezzaPrima=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box.height');
  await frameVal(`document.querySelector('[data-block-id="'+${q(imageId)}+'"]').dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))`);await wait('!!document.querySelector(\'.presenta-bubble:popover-open [aria-label="Adatta riquadro al contenuto"]\')');await click('Adatta riquadro al contenuto');
  await wait('Math.abs(ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box.height-'+altezzaPrima+')>.1');
  await frameWait('document.querySelector(".reveal").dataset.modificaPronta==="true"');
  // Una slide precedente a Sul foglio conserva i pixel degli altri oggetti quando si trascina.
  await c.val('ZainoPresenta.modifica({tipo:"slide",slideId:ZainoPresenta.documento.stacks[0].slides[0].id,layout:"text-image"},{struttura:true})');
  await frameWait('document.querySelector(".presenta-slide").dataset.layout==="text-image" && document.querySelector(".reveal").dataset.bloccato==="false"');
  const titoloPrima=await frameVal('(()=>{const r=document.querySelector("[data-slot=title]").getBoundingClientRect();return {x:r.x,y:r.y};})()');
  await trascinaOggetto(imageId);await wait('ZainoPresenta.documento.stacks[0].slides[0].layout==="free"');await frameWait('document.querySelector(".presenta-slide").dataset.layout==="free" && document.querySelector(".reveal").dataset.modificaPronta==="true"');
  const titoloDopo=await frameVal('(()=>{const r=document.querySelector("[data-slot=title]").getBoundingClientRect();return {x:r.x,y:r.y};})()');
  assert(Math.abs(titoloPrima.x-titoloDopo.x)<2&&Math.abs(titoloPrima.y-titoloDopo.y)<2,'conversione della griglia senza spostare il titolo');
  // Un salvataggio tra pressione e rilascio non deve far perdere il cambio di oggetto.
  const tabTesto='#presentaPane [data-oggetto-id="'+textId+'"]';
  const puntoTesto=await c.val(`(()=>{const s=ZainoPresenta.documento.stacks[0].slides[0],b=s.blocks.find(b=>b.id===${q(textId)});ZainoPresenta.modifica({tipo:'blocco',slideId:s.id,blockId:b.id,block:{...b,style:{...b.style,fontFamily:'zaino'}}});const e=document.querySelector(${q(tabTesto)});e.scrollIntoView({block:'center',behavior:'instant'});const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,revision:ZainoPresenta.documento.revision,dirty:ZainoPresenta.daSalvare,hit:e.contains(document.elementFromPoint(x,y)),selezionato:document.querySelector('#presentaPane [data-oggetto-id][aria-pressed=true]')?.dataset.oggettoId};})()`);
  assert(puntoTesto.dirty&&puntoTesto.hit,'modifica non salvata e tab Testo raggiungibile prima della pressione');assert.equal(puntoTesto.selezionato,imageId,'il gesto deve cambiare davvero la selezione dall’immagine al testo');
  await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x:puntoTesto.x,y:puntoTesto.y,button:'left',buttons:1,clickCount:1});
  try{
   await c.val('ZainoPresenta.flush()');
   const salvato=await c.val(`({revision:ZainoPresenta.documento.revision,hit:document.querySelector(${q(tabTesto)}).contains(document.elementFromPoint(${puntoTesto.x},${puntoTesto.y}))})`);
   assert(salvato.revision>puntoTesto.revision,'la revisione aumenta mentre il mouse è premuto');assert(salvato.hit,'il tab Testo resta sotto il punto di rilascio durante il salvataggio');
  }finally{await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:puntoTesto.x,y:puntoTesto.y,button:'left',buttons:0,clickCount:1});}
  await wait(`document.querySelector(${q(tabTesto)})?.getAttribute('aria-pressed')==='true' && document.querySelector('.presenta-proprieta-foglio')?.dataset.voce==='text'`);
  // Stili reali: campo -> modello -> iframe isolato -> salvataggio/riapertura.
  await click('Carattere');await click('Georgia');
  await click('Grassetto');await click('Corsivo');await click('Sottolineato');
  await frameWait(`(()=>{const b=document.querySelector('[data-block-id="'+${q(textId)}+'"]'),s=getComputedStyle(b.querySelector('.presenta-contenuto'));return s.fontFamily.includes('Georgia')&&s.fontWeight==='700'&&s.fontStyle==='italic'&&getComputedStyle(b).getPropertyValue('--sottolineato-testo')==='underline';})()`);
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="title").style.fontFamily'),undefined);
  const misureFont=await c.val(`(()=>{const a=document.querySelector('#presentaPane [aria-label="Carattere"]').getBoundingClientRect(),b=document.querySelector('#presentaPane [aria-label="Dimensione testo"]').getBoundingClientRect();return [a.height,b.height,a.y,b.y];})()`);assert.equal(misureFont[0],misureFont[1]);assert.equal(misureFont[2],misureFont[3]);
  // La galleria applica un effetto solo alla conferma, con tempi espliciti.
  const animazioniPrima=await c.val('ZainoPresenta.documento.stacks[0].slides[0].animations');
  await c.val('document.querySelector(".presenta-animazioni").scrollIntoView({block:"center",behavior:"instant"})');await c.clicca('.presenta-animazioni>summary');await click('Scegli un’animazione');
  assert.equal(await c.val('document.querySelectorAll(".presenta-effetto-card").length'),38);
  await c.val('document.querySelector(".presenta-effetto-card[data-effetto=draw]").scrollIntoView({block:"center",behavior:"instant"})');await c.clicca('.presenta-effetto-card[data-effetto="draw"]');assert(await c.val(`document.querySelector('.presenta-galleria-animazioni [aria-label="Applica all’oggetto"]').disabled`),'effetto incompatibile spiegato e non applicabile');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].animations'),animazioniPrima,'guardare i campioni non cambia il documento');
  assert(await c.val(`(()=>{const b=document.querySelector('.presenta-galleria-animazioni [aria-label="Applica all’oggetto"]').getBoundingClientRect(),g=document.querySelector('.presenta-galleria-effetti');return b.bottom<=innerHeight&&g.scrollHeight>g.clientHeight;})()`),'conferma visibile mentre scorre il catalogo');
  fs.writeFileSync('/private/tmp/presenta-galleria-animazioni.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  const vistaGalleria=await c.val('({width:innerWidth,height:innerHeight})');await c.invia('Emulation.setDeviceMetricsOverride',{width:700,height:700,deviceScaleFactor:1,mobile:false});
  await c.val(`document.querySelector('.presenta-galleria-animazioni [aria-label="Rivedi esempio"]').scrollIntoView({block:"end",behavior:"instant"})`);
  assert(await c.val('(()=>{const e=document.querySelector(".presenta-galleria-animazioni"),r=e.getBoundingClientRect();return e.scrollWidth<=e.clientWidth+1&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight;})()'),'galleria e azioni raggiungibili nella finestra stretta');
  fs.writeFileSync('/private/tmp/presenta-galleria-stretta.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.invia('Emulation.setDeviceMetricsOverride',{...vistaGalleria,deviceScaleFactor:1,mobile:false});await c.val('document.querySelector(".presenta-galleria-animazioni").scrollTop=0');


  await c.val('document.querySelector(".presenta-effetto-card[data-effetto=fade-up]").scrollIntoView({block:"center",behavior:"instant"})');await c.clicca('.presenta-effetto-card[data-effetto="fade-up"]');await c.clicca('.presenta-galleria-animazioni [aria-label="Applica all’oggetto"]');
  await frameWait(`!!document.querySelector('[data-block-id="'+${q(textId)}+'"] .fragment[data-effetto="fade-up"][data-fragment-index="0"]')`);
  await c.val(`(()=>{const e=document.querySelector('.presenta-azione [aria-label="Durata (s)"]');e.value='1.2';e.dispatchEvent(new Event('change'));})()`);
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].animations[0].duration'),1.2);
  await click('Scegli un’animazione');await c.val('document.querySelector(".presenta-effetto-card[data-effetto=pulse]").scrollIntoView({block:"center",behavior:"instant"})');await c.clicca('.presenta-effetto-card[data-effetto="pulse"]');await c.clicca('.presenta-galleria-animazioni [aria-label="Applica all’oggetto"]');
  await c.val(`(()=>{const e=document.querySelectorAll('.presenta-azione [aria-label="Avvio"]')[1];e.value='after';e.dispatchEvent(new Event('change'));})()`);
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].animations.map(a=>a.step)'),[1,1],'Dopo il precedente mantiene lo stesso clic');
  assert(await c.val(`Array.from(document.querySelectorAll('.presenta-azione')).every(row=>row.scrollWidth<=row.clientWidth+1)`),'animazioni senza tagli nello split');
  assert(await c.val(`Array.from(document.querySelectorAll('.presenta-azione :is(input,select)')).every(e=>{const s=getComputedStyle(e);return parseFloat(s.paddingTop)+parseFloat(s.paddingBottom)+parseFloat(s.lineHeight)<=e.clientHeight;})`),'Avvio, Durata e Attesa contengono il testo senza tagli verticali');
  await c.val('document.querySelector(".presenta-animazioni").scrollIntoView({block:"end",behavior:"instant"})');
  fs.writeFileSync('/private/tmp/presenta-animazioni-compatte.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await click('Prova la slide');await wait('document.querySelector(".presenta-prova-animazioni")?.dataset.pronto==="true"');
  const targetsProva=await (await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json(),targetProva=targetsProva.find(t=>t.type==='iframe'&&t.id!==frameClient.id);assert(targetProva,'frame per provare le animazioni');const prova=await collegaTarget(targetProva);
  assert.equal(await prova.val('document.querySelector("section.present .presenta-animazione").classList.contains("visible")'),false);
  await c.clicca('.presenta-prova-animazioni [aria-label="Avanti"]');await wait('document.querySelector("section.present .presenta-animazione").classList.contains("visible")',prova);
  await c.clicca('.presenta-prova-animazioni [aria-label="Ricomincia"]');await wait('!document.querySelector("section.present .presenta-animazione").classList.contains("visible")',prova);
  await c.clicca('.presenta-prova-animazioni [aria-label="Chiudi prova"]');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].animations.length'),2,'la prova non modifica gli effetti');
  await click('Rimuovi effetto 2');await click('Rimuovi effetto 1');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].animations'),animazioniPrima);
  await click('Annulla nella presentazione');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].animations.length'),animazioniPrima.length+1);await click('Ripeti nella presentazione');await c.clicca('.presenta-animazioni>summary');
  /* STILE (18 novembre 2026): via il campo del font di tutte le slide (il font si sceglie in TESTO) e «Stili della community…»;
     restano «Applica a» e «Apri TUNING». */
  await click('Stile');assert.deepEqual(await c.val(`[...document.querySelectorAll('.presenta-stili-controlli>*')].map(e=>e.tagName==='LABEL'?e.firstElementChild.textContent:e.textContent.trim())`),['Applica a','Apri TUNING'],'STILE: solo «Applica a» e «Apri TUNING»');
  await click('Testo');
  const contaOggetti=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.length');
  await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');
  await frameVal(`document.querySelector('[data-block-id="'+${q(textId)}+'"]').focus()`);
  await frameClient.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'d',code:'KeyD',modifiers:4,windowsVirtualKeyCode:68});await frameClient.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'d',code:'KeyD',modifiers:4,windowsVirtualKeyCode:68});
  await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.length==='+String(contaOggetti+1));
  await click('Annulla nella presentazione');await click('Testo');
  assert.equal(await c.val(`(()=>{const e=document.querySelector('#presentaPane textarea'),k=new KeyboardEvent('keydown',{key:'Backspace',bubbles:true,cancelable:true});e.dispatchEvent(k);return k.defaultPrevented;})()`),false,'cancellare nel campo di testo non elimina l’oggetto');
  // Escape funziona anche quando il fuoco è nel pannello delle proprietà.
  await c.val(`document.querySelector('#presentaPane [aria-label="Dimensione testo"]').focus()`);
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await frameWait(`!document.querySelector('.presenta-blocco[data-selezionato="true"]')`);assert(!await c.val(`!!document.querySelector(".presenta-bubble:popover-open")`));
  await click('Testo');await frameVal('document.activeElement.blur()');
  for(const type of ['keyDown','keyUp'])await frameClient.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await frameWait(`!document.querySelector('.presenta-blocco[data-selezionato="true"]')`);
  assert.equal(await c.val("document.querySelector('.presenta-tabs [aria-label=\"Comandi dell’oggetto\"]')"),null);
  await trascinaOggetto(textId,false,{dx:0,dy:0});
  await wait('!!document.querySelector(".presenta-bubble:popover-open")');
  assert.equal(await c.val('ZainoPresenta.bloccoSelezionato'),textId);
  await click('Copia oggetto');
  await c.val(`document.querySelector('.presenta-scaletta [aria-label="Nuova slide"]').scrollIntoView({block:"center"})`);await c.clicca('.presenta-scaletta [aria-label="Nuova slide"]');await wait('!!document.querySelector(".presenta-scelta-modello[open]")');
  await c.clicca('.presenta-scelta-modello [data-modello=colonne]');
  assert.equal(await c.val('ZainoPresenta.documento.stacks[1].slides[0].blocks.length'),3);
  await click('Inserisci › Incolla oggetto');assert.equal(await c.val('ZainoPresenta.documento.stacks[1].slides[0].blocks.at(-1).markdown'),'La clorofilla cattura la luce. Formula: \\(x^2\\)');
  assert.equal(await c.val('ZainoPresenta.documento.stacks[1].slides[0].blocks.at(-1).style.fontFamily'),'georgia');
  await click('Annulla nella presentazione');assert.equal(await c.val('ZainoPresenta.documento.stacks[1].slides[0].blocks.length'),3);await click('Annulla nella presentazione');assert.equal(await c.val('ZainoPresenta.documento.stacks.length'),1);await click('Testo');
  await click('Immagine');await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');await click('Ritaglia immagine');
  await wait('!!document.querySelector(".presenta-ritaglio-dialog[open]") && document.querySelector(".presenta-ritaglio-editor img").naturalWidth>0');
  await click('1:1');await c.clicca('.presenta-area-ritaglio');
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',modifiers:1,windowsVirtualKeyCode:39});
  fs.writeFileSync('/private/tmp/presenta-ritaglio-reale.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await click('Applica ritaglio');
  const ritaglioSalvato=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").crop');assert(ritaglioSalvato);assert(Math.abs(ritaglioSalvato.width*ritaglioSalvato.aspect/ritaglioSalvato.height-1)>.001,'il bordo cambia le proporzioni del ritaglio');
  await frameWait('!!document.querySelector(".presenta-immagine-ritagliata image") && document.querySelector(".reveal").dataset.bloccato==="false"');
  assert((await frameVal('document.querySelector(".presenta-immagine-ritagliata image").getAttribute("href")')).startsWith('presenta:'));
  await click('Ritaglia immagine');await wait('document.querySelector(".presenta-ritaglio-editor img").naturalWidth>0');
  // La veste di tutte le finestre (18 novembre 2026): la cornice comune e, in alto a destra, la x e la spunta di sola icona.
  assert.deepEqual(await c.val(`(()=>{const d=document.querySelector('.presenta-ritaglio-dialog'),bar=d.firstElementChild;return {modale:d.classList.contains('zaino-modale'),destra:[...bar.querySelectorAll(':scope>.tbtn')].slice(-2).map(b=>b.querySelector('svg')?.dataset.icona+(b.textContent.trim()?' '+b.textContent.trim():'')+(b.classList.contains('zaino-annulla')?' rossa':''))};})()`),{modale:true,destra:['x rossa','check']},'il ritaglio ha la veste delle finestre');
  await click('16:9');await click('Annulla ritaglio');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").crop'),ritaglioSalvato);
  await click('Ritaglia immagine');await wait('document.querySelector(".presenta-ritaglio-editor img").naturalWidth>0');await click('Rimuovi ritaglio');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").crop'),undefined);await click('Annulla nella presentazione');
  const geometriaSalvata=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box');

  const audioDir=path.join(v,'Zaini/biologia/MATERIALI/Audio');fs.mkdirSync(audioDir,{recursive:true});const audioFile=path.join(audioDir,'03 Tono.wav');materialiProva.set(audioFile,fs.existsSync(audioFile)?fs.readFileSync(audioFile):null);fs.writeFileSync(audioFile,require('../fixtures/presentazioni').audio());
  await c.val("AlbumSpazio.scegli('audio');AlbumSpazio.aggiorna()");await wait(`!!document.querySelector('[data-album-media="03 Tono.wav"]')`);
  const audioDrag=await c.val(`(()=>{const dt=new DataTransfer();document.querySelector('[data-album-media="03 Tono.wav"]').dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));return dt.getData('application/x-studia-presenta-media');})()`);assert(audioDrag);
  await c.val(`(()=>{const dt=new DataTransfer();dt.setData('application/x-studia-presenta-media',${q(audioDrag)});document.getElementById('presentaPane').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));})()`);
  await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==="audio")');await c.val('ZainoPresenta.flush()');await frameWait('!!document.querySelector("audio")');await frameWait('document.querySelector("audio").muted===true');await frameWait('document.querySelector(".reveal").dataset.pronto==="true"');
  await click('Inserisci › Dallo zaino');await wait('!!document.querySelector(".presenta-materiali[open]")');assert(await c.val(`document.querySelector('.presenta-materiali').textContent.includes('Foglia sintetica')`));
  /* Gesti 2 (19 novembre 2026): la finestra è larga, ogni voce sta su una riga, col nome un po' più grande della fonte; il nome
     si taglia coi puntini e il suggerimento dice tutto. */
  const vociZaino=await c.val(`(()=>{const d=document.querySelector('.presenta-materiali[open]');return {largo:Math.round(d.getBoundingClientRect().width),voci:[...d.querySelectorAll('.lim-menu-voce')].map(b=>{const n=b.querySelector('.presenta-materiale-nome'),f=b.querySelector('.presenta-materiale-fonte'),r=[...b.children].map(e=>e.getBoundingClientRect()).filter(q=>q.width>0);return {voce:b.getAttribute('aria-label'),unaRiga:r.length>0&&Math.max(...r.map(q=>q.top))<Math.min(...r.map(q=>q.bottom)),nome:n?parseFloat(getComputedStyle(n).fontSize):null,fonte:f?parseFloat(getComputedStyle(f).fontSize):null,puntini:!!n&&getComputedStyle(n).textOverflow==='ellipsis'&&getComputedStyle(n).whiteSpace==='nowrap',suggerimento:b.title.startsWith(b.getAttribute('aria-label'))};})};})()`);
  assert(vociZaino.largo>=600&&vociZaino.voci.length&&vociZaino.voci.every(v=>v.unaRiga&&v.nome>13&&(v.fonte===null||v.fonte<v.nome)&&v.puntini&&v.suggerimento),'«Inserisci dallo zaino»: finestra larga, voci su una riga, nome più grande della fonte, coi puntini e il suggerimento: '+JSON.stringify(vociZaino));await c.val(`document.querySelector('.presenta-materiali [aria-label="Chiudi inserimento"]').click()`);
  await click('Nuova slide');await scrivi('Titolo della slide','Secondo argomento');await click('Nuovo approfondimento');await scrivi('Titolo della slide','Dettaglio verticale');await c.val('ZainoPresenta.flush()');
  assert.equal(await c.val('PresentaModello.posizioni(ZainoPresenta.documento).length'),3);assert.equal(await c.val('ZainoPresenta.documento.stacks[1].slides.length'),2);
  const ordinePrima=await c.val('ZainoPresenta.documento.stacks.map(s=>s.slides.map(s=>s.id))');await riordinaMiniature(ordinePrima[0][0],ordinePrima[1][0]);await wait('ZainoPresenta.documento.stacks[0].slides[0].id==='+q(ordinePrima[1][0]));assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides.length'),2);await click('Annulla nella presentazione');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks.map(s=>s.slides.map(s=>s.id))'),ordinePrima);
  await riordinaMiniature(ordinePrima[0][0],ordinePrima[1][0],true);await wait('ZainoPresenta.documento.stacks.length===1');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides.map(s=>s.id)'),[ordinePrima[1][0],...ordinePrima[0],...ordinePrima[1].slice(1)]);
  await c.val('ZainoPresenta.flush()');assert.equal(JSON.parse(fs.readFileSync(P.file(v,'biologia',id))).stacks.length,1);
  await click('Annulla nella presentazione');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks.map(s=>s.slides.map(s=>s.id))'),ordinePrima);

  await click('Duplica slide');await wait('PresentaModello.posizioni(ZainoPresenta.documento).length===4');assert.equal(await c.val('PresentaModello.posizioni(ZainoPresenta.documento).length'),4);await click('Annulla nella presentazione');assert.equal(await c.val('PresentaModello.posizioni(ZainoPresenta.documento).length'),3);await click('Ripeti nella presentazione');assert.equal(await c.val('PresentaModello.posizioni(ZainoPresenta.documento).length'),4);await click('Annulla nella presentazione');
  await c.val('ZainoPresenta.flush()');await click('Chiudi');await wait('!ZainoPresenta.documento');
  await c.val(`ZainoPresenta.apri(${q(id)})`);assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").style.fontFamily'),'georgia');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box'),geometriaSalvata);assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").crop'),ritaglioSalvato);assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].notes.markdown'),'NOTA_PRIVATA_UI · Chiedere un esempio alla classe.');
  await click('Audio');await c.val(`(()=>{const e=document.querySelector('#presentaPane [aria-label="Fine (secondi)"]');e.value='.8';e.dispatchEvent(new Event('change'));})()`);await frameWait('document.querySelector("audio")?.getAttribute("src")?.endsWith("#t=0,0.8")');
  await click('Usa media intero');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="audio").end'),undefined);
  // La selezione delle parole attraversa iframe, menu del padre, disco e riapertura.
  await click('Testo');await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');
  const geometrieTesto=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.map(b=>b.style?.box)');
  await frameVal(`document.querySelector('[data-testo-id="'+${q(textId)}+'"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true,cancelable:true}))`);
  await wait(`!!document.querySelector('[aria-label="Carattere delle parole"]')`);
  assert.equal(await c.val(`getComputedStyle(document.querySelector('[aria-label="Corsivo sulle parole"]')).fontStyle`),'italic');
  assert.equal(await c.val(`getComputedStyle(document.querySelector('[aria-label="Sottolineato sulle parole"]')).textDecorationLine`),'underline');
  await cicloRighelli(1);await click('Testo');await doppioClicTesto();await frameWait('!!document.querySelector("[contenteditable=true]")');assert(await frameVal('!!document.querySelector(".presenta-guide-fisse")'),'guide conservate durante la scrittura');fs.writeFileSync('/private/tmp/presenta-guide-reali.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));await cicloRighelli(3);await click('Testo');await doppioClicTesto();await frameWait('!!document.querySelector("[contenteditable=true]")');

  await frameVal(`(()=>{const el=document.querySelector('[data-testo-id="'+${q(textId)}+'"]'),n=el.firstChild.firstChild,r=document.createRange();r.setStart(n,3);r.setEnd(n,13);const s=getSelection();s.removeAllRanges();s.addRange(r);document.dispatchEvent(new Event('selectionchange'));})()`);
  await wait(`!!document.querySelector('[aria-label="Carattere delle parole"]')`);
  await c.val('document.querySelector(".presenta-corpo").dispatchEvent(new Event("scroll"));new Promise(r=>requestAnimationFrame(r))');
  assert(await c.val('!!document.querySelector(".presenta-bubble:popover-open")'),'il menu di scrittura rimane disponibile dopo lo scorrimento');
  await click('Carattere delle parole');
  assert(await c.val(`![...document.querySelectorAll('.presenta-lista-caratteri [role=menuitemradio]')].some(b=>['ZAINO','Arial'].includes(b.getAttribute('aria-label')))`),'i font ritirati non sono tra le scelte');
  await click('Atkinson Hyperlegible');
  await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").richText?.some(n=>n.text==="clorofilla"&&n.style?.fontFamily==="atkinson")');
  const opzioniPeso=`[...document.querySelector('[aria-label="Peso delle parole"]').options].filter(o=>!o.disabled).map(o=>+o.value)`;
  await wait(`JSON.stringify(${opzioniPeso})==='[400,700]'`);
  assert.equal(await c.val(`document.querySelector('[aria-label="Carattere delle parole"]').textContent`),'Atkinson Hyperlegible');
  assert(await c.val(`(()=>{const a=document.querySelector('[aria-label="Carattere delle parole"]').getBoundingClientRect(),b=document.querySelector('[aria-label="Dimensione delle parole"]').getBoundingClientRect();return Math.abs(a.height-b.height)<1&&Math.abs(a.y-b.y)<1;})()`),'altezza e allineamento del bubble uguali');
  await click('Collegamento delle parole');await wait('document.getElementById("uiModal").hasAttribute("open")');await c.val(`document.getElementById('umInput').value='https://example.org/lezione';document.getElementById('umOk').click()`);await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").richText.some(n=>n.link==="https://example.org/lezione")');
  await click('Grassetto sulle parole');await click('Colore delle parole');await click('teal-700');
  await frameWait(`(()=>{const ns=[...document.querySelector('[data-testo-id="'+${q(textId)}+'"]').children],n=ns.find(n=>n.textContent==='clorofilla');return n&&getComputedStyle(n).fontFamily.includes('Atkinson')&&getComputedStyle(n).color==='rgb(15, 118, 110)';})()`);
  await click('Carattere delle parole');await click('Atkinson Hyperlegible Next');
  await wait(`JSON.stringify(${opzioniPeso})==='[200,300,400,500,600,700,800]'`);
  await click('Peso delle parole');
  await wait(`!!document.querySelector('.menu-bolla:popover-open [data-valore="300"]')`);
  await c.clicca('.menu-bolla:popover-open [data-valore="300"]');
  await frameWait(`(()=>{const n=[...document.querySelectorAll('[data-testo-id="'+${q(textId)}+'"] span')].find(n=>n.textContent==='clorofilla');return n&&getComputedStyle(n).fontWeight==='300'&&getComputedStyle(n).fontFamily.includes('Next');})()`);
  assert.equal(await c.val(`document.querySelector('[aria-label="Peso delle parole"]').value`),'300');
  assert.equal(await c.val(`document.querySelector('[aria-label="Grassetto sulle parole"]').getAttribute('aria-pressed')`),'false');
  for(const stile of ['normal','italic'])for(const peso of [200,300,400,500,600,700,800])assert(await frameVal(`document.fonts.load('${stile} ${peso} 32px "Atkinson Hyperlegible Next"').then(f=>f.length===1&&f[0].status==='loaded')`));
  assert(await frameVal(`document.fonts.load('32px "TestMe Sans Alternate"').then(f=>f.length===1)`));
  fs.writeFileSync('/private/tmp/presenta-parole-selezionate.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  const testoRicco=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").richText');
  assert.equal(testoRicco[0].style,undefined);assert(testoRicco.some(n=>n.latex==='x^2'));assert.equal(testoRicco.find(n=>n.text==='clorofilla').style.bold,false);
  await c.val('ZainoPresenta.flush()');assert.deepEqual(JSON.parse(fs.readFileSync(P.file(v,'biologia',id))).stacks[0].slides[0].blocks.find(b=>b.type==='text').richText,testoRicco);
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.map(b=>b.style?.box)'),geometrieTesto);
  for(const type of ['keyDown','keyUp'])await frameClient.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await frameWait('!document.querySelector("[contenteditable=true]") && document.querySelector(".reveal").dataset.bloccato==="false"');
  await c.val(`ZainoPresenta.apri(${q(id)})`);await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").richText'),testoRicco);
  assert(await frameVal('!!document.querySelector(".katex")'));
  await click('Testo');await doppioClicTesto();await frameWait('!!document.querySelector("[contenteditable=true]")');
  await frameClient.invia('Input.insertText',{text:' Fine della spiegazione.'});
  await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").richText.some(n=>n.text?.includes("Fine della spiegazione"))');
  await click('Termina scrittura');await frameWait('!document.querySelector("[contenteditable=true]")');
  await click('Annulla nella presentazione');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").richText'),testoRicco);
  await click('Ripeti nella presentazione');await c.val('ZainoPresenta.flush()');
  fs.writeFileSync('/private/tmp/presenta-parole-reale.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  assert(!await c.val(`document.querySelector('#presentaPane [aria-label="Modifica testo"],#presentaPane [aria-label="Scrivi sul foglio"]')`),'la scrittura avviene direttamente sul blocco');
  // Stili annullabili e proposta di disposizione che non modifica nulla prima di Applica.
  const primaStile=await c.val('ZainoPresenta.documento.stacks');
  await click('Stile');
  assert.deepEqual(await c.val('[...document.querySelectorAll(".presenta-stile-tessera[data-stile-id]")].map(e=>e.dataset.stileId).sort()'),await c.val('ZainoRaccolta.elenco("slide").map(r=>r.id).sort()'),'la galleria offre tutti gli stili visibili, compresi quelli Squig');
  // Niente tessere «Personale 1…6» (gli slot vuoti) né la matita che le modificava: nella galleria solo gli stili della raccolta di TUNING.
  assert.deepEqual(await c.val('[document.querySelectorAll("[data-slot-stile]").length,[...document.querySelectorAll(".presenta-stili-galleria .presenta-stile-nome")].filter(n=>/^Personale \\d|^Crea stile/.test(n.textContent)).length,document.querySelectorAll(".presenta-stile-modifica").length]'),[0,0,0],'nessuna tessera «Personale» e nessuna matita');
  assert(await c.val('(()=>{const g=document.querySelector(".presenta-stili-galleria"),p=document.querySelector(".presenta-lavoro");return g.scrollWidth>g.clientWidth&&p.scrollWidth<=p.clientWidth+1;})()'),'la galleria scorre dentro il pannello');
  assert(await c.val('(()=>{const f=document.querySelector(".presenta-stili-controlli .tbtn").getBoundingClientRect(),s=document.querySelector(".presenta-stili-controlli select").getBoundingClientRect();return f.height===s.height&&f.width<=201;})()'),'campi compatti con altezza comune');
  // Uno stile fatto in TUNING (qui scritto nella raccolta come lo scrive TUNING) compare nella galleria, si applica e si toglie.
  await c.val(`(()=>{const d=ZainoPresenta.documento,{nome,...stile}=PresentaModello.temaPersonale({...ZainoStili.slide(d,d.stacks[0].slides[0]),nome:'Scienze',sfondo:'#e0f2fe'});ZainoRaccolta.cambia({tipo:'salva',id:'prova-scienze',pacchetto:{formato:'zaino-stile',versione:1,tipo:'slide',nome,stile}});})()`);
  await wait(`[...document.querySelectorAll('.presenta-stili-galleria .presenta-stile-pronto')].some(b=>b.getAttribute('aria-label')==='Scienze')`);
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile,'salvare il tema non modifica la slide');
  await c.val(`(()=>{const e=document.querySelector('[aria-label="Applica lo stile a"]');e.value='tutte';e.dispatchEvent(new Event('change'));})()`);
  await click('Scienze');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].background'),'#e0f2fe');
  assert(await c.val('ZainoPresenta.documento.stacks.every(p=>p.slides.every(s=>s.background==="#e0f2fe"))'));
  assert.equal(await c.val(`document.querySelector('[aria-label="Applica lo stile a"]').value`),'tutte','ambito conservato dopo il ridisegno');
  await click('Annulla nella presentazione');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile);
  await click('Stile');await c.val(`(()=>{const e=document.querySelector('[aria-label="Applica lo stile a"]');e.value='slide';e.dispatchEvent(new Event('change'));})()`);
  await c.val(`ZainoRaccolta.cambia({tipo:'elimina',id:'prova-scienze'})`);await wait(`![...document.querySelectorAll('.presenta-stili-galleria .presenta-stile-pronto')].some(b=>b.getAttribute('aria-label')==='Scienze')`);
  await c.val('document.querySelector(".presenta-stili-galleria").scrollLeft=0;document.querySelector(".presenta-stili-compatti").scrollIntoView({block:"center",behavior:"instant"})');
  fs.writeFileSync('/private/tmp/presenta-stile-compatto.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  const layoutCompatto=await c.val('bancoStato()');await c.val('bancoForma("uno");bancoAssegna("A","presenta")');await wait('!document.querySelector("#toast")?.classList.contains("show")');
  for(const tab of ['Stile','Layout','Testo','Titolo','Immagine','Righelli']){
   await click(tab);await c.val('document.querySelector(".presenta-campi").scrollTop=0;new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
   assert(await c.val(`(()=>{const tabs=document.querySelector('.presenta-tabs').getBoundingClientRect(),p=document.querySelector('.presenta-proprieta-foglio').firstElementChild.getBoundingClientRect();return p.top-tabs.bottom>=0&&p.top-tabs.bottom<=12;})()`),tab+' con opzioni vicine ai tab');
   assert(await c.val('(()=>{const p=document.querySelector(".presenta-lavoro");return p.scrollWidth<=p.clientWidth+1;})()'),tab+' senza overflow orizzontale');
   assert(await c.val('(()=>{const p=document.querySelector(".presenta-lavoro"),c=document.querySelector(".presenta-campi");return getComputedStyle(p).borderLeftWidth==="1px"&&p.getBoundingClientRect().bottom>=c.getBoundingClientRect().bottom;})()'),'il separatore prosegue fino sotto le proprietà');
   if(tab==='Stile')assert(await c.val('(()=>{const g=document.querySelector(".presenta-stili-galleria").getBoundingClientRect(),c=document.querySelector(".presenta-stili-controlli").getBoundingClientRect();return g.left>c.right&&Math.abs(g.top-c.top)<2;})()'),'galleria affiancata nello split largo');
   if(['Testo','Titolo'].includes(tab)){
    const misure=await c.val(`(()=>{
     const barra=document.querySelector('.presenta-tipografia'),lato=parseFloat(getComputedStyle(barra).getPropertyValue('--tb-h'));
     return [...barra.querySelectorAll('.tipo-allineamento>.tbtn,.presenta-posizione-campo>.tbtn')].map(b=>{
      const r=b.getBoundingClientRect(),i=b.querySelector('svg').getBoundingClientRect();
      return {w:r.width,h:r.height,lato,centrata:Math.abs(r.left+r.right-i.left-i.right)<=1&&Math.abs(r.top+r.bottom-i.top-i.bottom)<=1,etichette:b.textContent.trim()};
     });
    })()`);
    assert.equal(misure.length,3,'Allineamento, posizione verticale e posizione sulla slide');
    assert(misure.every(m=>m.w>0&&Math.abs(m.w-m.lato)<.5&&Math.abs(m.h-m.lato)<.5&&m.centrata&&!m.etichette),JSON.stringify(misure));
    assert(await c.val('document.querySelector(".presenta-interlinea").getBoundingClientRect().width<=161'),'interlinea compatta');
    assert(!await c.val("document.querySelector('.presenta-blocco-editor .presenta-campo-breve')"),'titolo e testo si modificano con il doppio clic sul foglio');
   }
   if(['Testo','Titolo','Immagine'].includes(tab))assert(await c.val(`(()=>{const a=document.querySelector('#presentaPane [aria-label="Carattere"]').getBoundingClientRect();return ['Grassetto','Corsivo','Sottolineato','Posizione'].every(n=>{const b=document.querySelector('#presentaPane [aria-label="'+n+'"]').getBoundingClientRect();return b.width===0||a.width===0||Math.abs(b.bottom-a.bottom)<1&&Math.abs(b.height-a.height)<1;});})()`) ,'formati e posizione nella riga del font');
   fs.writeFileSync('/private/tmp/presenta-'+tab.toLowerCase()+'-largo.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
   if(tab==='Titolo'){
    await click('Posizione');
    const celle=await c.val(`[...document.querySelectorAll('.presenta-posizione-popup:popover-open .presenta-posizioni .tbtn')].map(b=>{
     const r=b.getBoundingClientRect(),lato=parseFloat(getComputedStyle(b).getPropertyValue('--tb-h'));
     return [r.width,r.height,lato];
    })`);
    assert(celle.length>0&&celle.every(([w,h,lato])=>Math.abs(w-lato)<.5&&Math.abs(h-lato)<.5),JSON.stringify(celle));
    fs.writeFileSync('/private/tmp/presenta-posizione-bubble.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
    for(let n=0;n<2;n++)for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
   }
  }
  await c.val(`BANCO.stato=${q(layoutCompatto)};bancoSalva();bancoDisegna()`);await click('Stile');
  await click('Lavagna');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].background'),'#0f172a');
  await click('Annulla nella presentazione');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile);
  /* LAYOUT (era «Disposizione», 18 novembre 2026): la struttura di STILE — «Applica a» e «Apri TUNING» a sinistra, la galleria che
     scorre coi layout di TUNING —, e in fondo la bacchetta di «Sistema la slide», grande quanto una tessera. */
  await click('Layout');assert.deepEqual(await c.val(`[...document.querySelectorAll('.presenta-layout-compatti .presenta-stili-controlli>*')].map(e=>e.tagName==='LABEL'?e.firstElementChild.textContent:e.textContent.trim())`),['Applica a','Apri TUNING'],'LAYOUT: solo «Applica a» e «Apri TUNING»');
  assert.deepEqual(await c.val(`[...document.querySelectorAll('.presenta-layout-compatti [data-disposizione]')].map(b=>b.getAttribute('aria-label'))`),['Immagine a sinistra','Testo a sinistra','Immagine sopra'],'i tre layout preinstallati di TUNING');
  assert(await c.val('(()=>{const b=document.querySelector(".presenta-layout-compatti .presenta-bacchetta").getBoundingClientRect(),c=document.querySelector(".presenta-layout-compatti .presenta-stile-pronto").getBoundingClientRect();return Math.abs(b.width-c.width)<1&&Math.abs(b.height-c.height)<1;})()'),'la bacchetta è grande quanto una tessera');
  /* La bacchetta ha il NOME sotto come le altre tessere (cancelletto del 19 novembre 2026): intero, nel corpo dei nomi, e l'icona
     nello spazio dello schema. Foto in /private/tmp/zaino-presenta-bacchetta.png. */
  {const t=await c.val(`(()=>{const b=document.querySelector('.presenta-layout-compatti .presenta-bacchetta'),n=b.querySelector('.presenta-stile-nome'),a=document.querySelector('.presenta-layout-compatti .presenta-stile-pronto'),na=a.querySelector('.presenta-stile-nome'),i=b.querySelector('.presenta-bacchetta-icona'),s=a.querySelector('.presenta-schema-modello');return {nome:n?.textContent,intero:!!n&&n.scrollWidth<=n.clientWidth+1,corpo:n&&getComputedStyle(n).fontSize===getComputedStyle(na).fontSize&&getComputedStyle(n).fontWeight===getComputedStyle(na).fontWeight,sotto:!!n&&!!i&&n.getBoundingClientRect().top>=i.getBoundingClientRect().bottom,spazio:!!i&&Math.round(i.getBoundingClientRect().height)===Math.round(s.getBoundingClientRect().height),larga:Math.round(b.getBoundingClientRect().width)};})()`);
   assert.deepEqual({...t,larga:undefined},{nome:'Sistema la slide',intero:true,corpo:true,sotto:true,spazio:true,larga:undefined},'la bacchetta col nome sotto, intero, nel corpo e nel peso delle altre tessere: '+JSON.stringify(t));
   const r=await c.val(`(async()=>{document.querySelector('.presenta-layout-compatti .presenta-bacchetta').scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});await new Promise(q=>requestAnimationFrame(()=>requestAnimationFrame(q)));const r=document.querySelector('.presenta-layout-compatti').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:1};})()`);fs.writeFileSync('/private/tmp/zaino-presenta-bacchetta.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png',clip:r})).result.data,'base64'));}await click('Sistema la slide');await wait('!!document.querySelector(".presenta-sistema-dialog[open]")');
  /* «Sistema la slide» sta sulla superficie del modale grande, quella del dialogo delle tabelle (richiesta
     dell'utente del 17 novembre 2026): titoletto, la slide intera e centrata con un filo di margine. Dalla
     sera dello stesso giorno la superficie è quella delle finestre Squig e Drawably: Annulla e Applica di sola
     icona a destra nella barra del titolo, niente piede. Le misure si confrontano più sotto con quelle
     dell'editor delle tabelle. */
  const SUPERFICIE=sel=>`(()=>{const d=document.querySelector(${q(sel)}),s=getComputedStyle(d),r=d.getBoundingClientRect(),t=d.querySelector(':scope>.tbar>strong'),b0=d.querySelector(':scope>.tbar'),bs=getComputedStyle(b0);return {padding:s.paddingTop+' '+s.paddingLeft,bordo:s.borderTopWidth+' '+s.borderTopStyle+' '+s.borderTopColor,fondo:s.backgroundColor,larga:Math.round(r.width),centrato:Math.abs((r.left+r.right)/2-innerWidth/2)<1,titolo:getComputedStyle(t).fontSize+' '+getComputedStyle(t).fontWeight,barra:bs.borderBottomWidth+' '+bs.paddingBottom,raggio:s.borderTopLeftRadius,alta:Math.round(r.height),piede:!!d.querySelector(':scope>.note-tabella-piede'),bottoni:[...b0.querySelectorAll(':scope>.tbtn')].filter(b=>b.querySelector('svg')&&!b.textContent.trim()).map(b=>Math.round(b.getBoundingClientRect().width)+'×'+Math.round(b.getBoundingClientRect().height)+' a '+Math.round(r.right-b.getBoundingClientRect().right))};})()`;
  const superficieSistema=await c.val(SUPERFICIE('.presenta-sistema-dialog'));
  const slideSistema=await c.val(`(()=>{const d=document.querySelector('.presenta-sistema-dialog'),r=d.getBoundingClientRect(),f=d.querySelector('iframe').getBoundingClientRect();return {classi:d.classList.contains('zaino-modale')&&!d.classList.contains('presenta-materiali'),titolo:d.querySelector('.tbar>strong').textContent,margine:Math.round(Math.min(f.left-r.left,r.right-f.right)),dentro:f.top>r.top&&f.bottom<r.bottom&&r.bottom<=innerHeight,rapporto:Math.round(f.width/f.height*100)/100,centrata:Math.abs((f.left+f.right)/2-(r.left+r.right)/2)<1,ordine:[...d.children].map(e=>e.tagName)};})()`);
  assert.deepEqual(slideSistema,{classi:true,titolo:'Sistema la slide',margine:slideSistema.margine,dentro:true,rapporto:1.78,centrata:true,ordine:['DIV','IFRAME']},'Sistema la slide: titoletto con le icone, slide intera e centrata, niente piede');assert(slideSistema.margine>=13,'un filo di margine attorno alla slide: '+slideSistema.margine);
  fs.mkdirSync('/private/tmp/zaino-menu-bolla/presenta',{recursive:true});
  for(const tema of ['scuro','chiaro']){await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(500);fs.writeFileSync('/private/tmp/zaino-menu-bolla/presenta/'+tema+'-sistema-la-slide.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));}
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile);await c.clicca('[aria-label="Annulla proposta"]');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile);
  await click('Sistema la slide');await wait('!!document.querySelector(".presenta-sistema-dialog[open]")');await c.clicca('[aria-label="Applica disposizione"]');
  assert.notDeepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile);await click('Annulla nella presentazione');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile);
  /* «Sistema la slide» anche nel menu «…» della miniatura (18 novembre 2026), dopo «Incolla stile», con la stessa icona della tessera:
     apre la stessa finestra. */
  await c.val(`document.querySelector('#presentaPane .presenta-scaletta [aria-label^="Comandi della slide"]').click()`);await wait(`!!document.querySelector('.presenta-voci-menu [aria-label="Sistema la slide"]')?.closest(':popover-open')`);
  assert.deepEqual(await c.val(`(()=>{const m=document.querySelector('.presenta-voci-menu [aria-label="Sistema la slide"]').closest('.presenta-voci-menu'),v=[...m.querySelectorAll('.tbtn')].map(b=>b.getAttribute('aria-label')),i=v.indexOf('Sistema la slide');return [v[i-1],m.querySelector('[aria-label="Sistema la slide"] svg')?.dataset.icona];})()`),['Incolla stile','bacchetta'],'nel menu «…», dopo «Incolla stile», con l’icona bacchetta');
  await c.clicca('.presenta-voci-menu [aria-label="Sistema la slide"]');await wait('!!document.querySelector(".presenta-sistema-dialog[open]")');await c.clicca('[aria-label="Annulla proposta"]');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks'),primaStile);
  await click('Layout');assert.equal(await c.val(`document.querySelector('.presenta-layout-compatti .presenta-bacchetta svg')?.dataset.icona`),'bacchetta','la tessera ha la stessa icona della voce di menu');
  await click('Audio');await click('Scegli e prova il frammento');
  await wait(`!!document.querySelector('.presenta-clip-dialog[open]') && !document.querySelector('[aria-label="Inizio del frammento"]').disabled`);
  assert.deepEqual(await c.val(`(()=>{const d=document.querySelector('.presenta-clip-dialog'),bar=d.firstElementChild;return {modale:d.classList.contains('zaino-modale'),destra:[...bar.querySelectorAll(':scope>.tbtn')].slice(-2).map(b=>b.querySelector('svg')?.dataset.icona+(b.textContent.trim()?' '+b.textContent.trim():'')+(b.classList.contains('zaino-annulla')?' rossa':''))};})()`),{modale:true,destra:['x rossa','check']},'il frammento ha la veste delle finestre');
  await c.val(`(()=>{const a=document.querySelector('[aria-label="Inizio del frammento"]'),b=document.querySelector('[aria-label="Fine del frammento"]');a.value='.2';b.value='.6';b.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await c.clicca('[aria-label="Prova il frammento"]');await c.clicca('[aria-label="Pausa frammento"]');await c.clicca('[aria-label="Applica frammento"]');
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="audio").start'),.2);
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="audio").end'),.6);await click('Annulla nella presentazione');
  // Trasporto reale dalla sidebar principale; la raccolta resta intatta.
  await c.val('zainoNavAggiorna()');await wait(`!!document.querySelector('#zainoNav [data-file="album:'+${q(aid)}+'"]')`);
  const primaDrop=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.length');
  await c.val(`(()=>{const el=document.querySelector('#zainoNav [data-file="album:'+${q(aid)}+'"]'),dt=new DataTransfer();el.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));if(!dt.getData('application/x-studia-presenta-media'))throw Error('Trasporto media assente');document.getElementById('presentaPane').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));el.dispatchEvent(new DragEvent('dragend',{bubbles:true,dataTransfer:dt}));})()`);
  await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.length==='+String(primaDrop+1));await click('Annulla nella presentazione');
  // Selezione multipla: allinea in una sola operazione senza cambiare testo o immagini.
  await click('Testo');await frameWait('document.querySelector(".reveal").dataset.bloccato==="false"');
  const primaGruppo=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks');
  await trascinaOggetto(imageId,false,{dx:0,dy:0,modificatori:8});
  await wait(`!!document.querySelector('#presentaPane [aria-label="Allinea in alto"]')`);await click('Allinea in alto');
  assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box.y'),await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").style.box.y'));
  await click('Annulla nella presentazione');assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks'),primaGruppo);
  await click('Duplica selezionati');assert.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.length'),primaGruppo.length+2);await click('Annulla nella presentazione');
  await click('Immagine');await click('Sostituisci immagine');await wait('!!document.querySelector(".presenta-materiali[open] .lim-menu-voce")');
  await c.clicca('.presenta-materiali[open] .lim-menu-voce');await wait('!ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").crop');
  assert.deepEqual(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="image").style.box'),primaGruppo.find(b=>b.type==='image').style.box);await click('Annulla nella presentazione');
  await click('Inserisci › Forma');await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==="shape")');
  await c.val(`(()=>{const e=document.querySelector('select[aria-label="Forma"]');e.value='ellipse';e.dispatchEvent(new Event('change'));})()`);await frameWait('!!document.querySelector(".presenta-forma ellipse")');
  await click('Annulla nella presentazione');await click('Annulla nella presentazione');
  await click('Inserisci › Tabella');await wait('!!document.querySelector(".presenta-tabella-dialog[open]")');
  /* L'editor delle tabelle di PRESENTA è QUELLO di APPUNTI (appunti/tabelle-ui.js): stesso dialogo, stessa
     superficie di «Sistema la slide», e TUTTE le sue impostazioni: la slide conserva la tabella nel formato
     degli appunti (la logica è provata in test/tabelle-presenta.js; qui il cablaggio). */
  const TD='.presenta-tabella-dialog',editorTabella=await c.val(`(()=>{const d=document.querySelector(${q(TD)}),testi=s=>[...d.querySelectorAll(s)].map(e=>e.getAttribute('aria-label')||e.textContent.trim());
   const sezione=n=>{d.querySelector('[data-sezione="'+n+'"]').click();return testi('.note-tabella-opzioni :is(.presenta-campo>span:first-child:not([aria-hidden=true]),.note-tabella-titoletto,[data-formato],select,button[aria-haspopup])');};
   return {stesso:d.classList.contains('note-tabella-dialog'),nome:d.getAttribute('aria-label'),schede:testi('[role=tab]'),barra:testi('.note-tabella-bar>*'),intestazione:!!d.querySelector('.note-tabella-intestazione'),tabella:sezione('tabella'),testo:sezione('testo'),colore:sezione('colore'),celle:d.querySelectorAll('.note-tabella-celle textarea').length,pallini:d.querySelectorAll('.note-tabella-pallino').length,limite:d.querySelector('.note-tabella-celle textarea').maxLength};})()`);
  assert.deepEqual(editorTabella,{stesso:true,nome:'Modifica tabella nella slide',schede:['Tabella','Testo','Bordi','Colore'],barra:['Tabella','Stile','Comandi della tabella','','Annulla','Applica'],intestazione:true,tabella:['Altezza','Larghezza'],
   testo:['Font','Font','Peso','Peso','Dimensione','Grassetto','Corsivo','Sottolineato','Codice','Interlinea','Allineamento del testo','Posizione nella cella'],colore:['Testo','Testo della cella','Sfondo','Sfondo della cella'],celle:4,pallini:5,limite:2000},
   'in PRESENTA lo stesso dialogo con TUTTI i comandi di APPUNTI: Stile, Bordi, intestazione, misure, Codice, posizione nella cella, colori di cella, il pallino dell’angolo');
  assert.deepEqual(await c.val(SUPERFICIE(TD)),{...superficieSistema,bottoni:superficieSistema.bottoni},'«Sistema la slide» e l’editor delle tabelle stanno sulla stessa superficie');
  await c.val(`(()=>{const e=document.querySelector(${q(TD+' [aria-label="Riga 1 · Colonna 1"]')});e.value='Organismo';e.dispatchEvent(new Event('input'));})()`);
  await c.val(`document.querySelector(${q(TD+' [data-sezione="testo"]')}).click()`);await c.clicca(TD+' [data-formato="bold"]');
  await c.clicca(TD+' .note-tabella-pallino[data-asse="riga"][data-i="1"]');await c.val(`document.querySelector(${q(TD+' [data-sezione="tabella"]')}).click()`);
  await c.clicca(TD+' .note-tabella-attorno [data-dove="dopo"]');
  /* L'altezza della riga scelta: in una slide il campo è in PIXEL del foglio (negli appunti in millimetri),
     e ciò che si scrive è ciò che la slide disegna. La conversione è provata in Node; qui il cablaggio. */
  assert.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(TD)}),e=d.querySelector('[aria-label="Altezza in pixel"]');return {campo:!!e,millimetri:!!d.querySelector('[aria-label="Altezza in millimetri"]'),unita:e?.closest('label').querySelector('.note-tabella-unita').textContent,passo:e?.step,minimo:+e?.min>20,massimo:e?.max};})()`),{campo:true,millimetri:false,unita:'px',passo:'1',minimo:true,massimo:'566'},'in PRESENTA l’altezza si scrive in pixel');
  await c.val(`(()=>{const e=document.querySelector(${q(TD+' [aria-label="Altezza in pixel"]')});e.value='10';e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  assert.match(await c.val(`document.querySelector(${q(TD+' output')}).textContent`),/^Altezza troppo bassa: almeno \d+ px,/,'un’altezza troppo bassa si dice in pixel, non in millimetri');
  await c.val(`(()=>{const e=document.querySelector(${q(TD+' [aria-label="Altezza in pixel"]')});e.value='80';e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  // Un'impostazione che prima PRESENTA non conservava: i bordi a griglia e un colore di cella.
  await c.val(`(()=>{const d=document.querySelector(${q(TD)});d.querySelector('[data-sezione="bordi"]').click();const e=d.querySelector('select[aria-label="Bordi"]');e.value='grid';e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  for(const tema of ['scuro','chiaro']){await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(500);fs.writeFileSync('/private/tmp/zaino-menu-bolla/presenta/'+tema+'-editor-tabella.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));}
  const primaTabella=await c.val('JSON.stringify(ZainoPresenta.documento.stacks)');
  await c.clicca(TD+' .note-tabella-bar [aria-label="Applica"]');await frameWait('document.querySelector(".presenta-slide table th")?.textContent==="Organismo"');
  const bloccoTabella=await c.val(`(()=>{const b=ZainoPresenta.documento.stacks.flatMap(s=>s.slides).flatMap(s=>s.blocks).find(b=>b.type==='table'&&b.table[0][0]==='Organismo');return {righe:b.table.length,colonne:b.table[0].length,bold:b.style?.bold,box:!!b.style?.box};})()`);
  assert.deepEqual(bloccoTabella,{righe:3,colonne:2,bold:true,box:bloccoTabella.box},'celle, riga nuova e grassetto arrivano al blocco');
  /* La parte ricca sta nel campo «tabella», la presentazione passa in versione 2, e la slide la disegna:
     ogni cella ha il bordo a destra, che col solo filetto sotto le righe non c'era. */
  assert.deepEqual(await c.val(`(()=>{const d=ZainoPresenta.documento,b=d.stacks.flatMap(s=>s.slides).flatMap(s=>s.blocks).find(b=>b.type==='table'&&b.table[0][0]==='Organismo');return {versione:d.schemaVersion,tabella:b.tabella};})()`),{versione:2,tabella:{version:2,style:{borderMode:'grid'},heights:[null,null,21.17]}},'bordi a griglia e altezza della riga arrivano al blocco e portano la presentazione in versione 2');
  await frameWait(`(()=>{const c=document.querySelector('.presenta-slide table td');return !!c&&getComputedStyle(c).borderRightStyle==='solid'&&parseFloat(getComputedStyle(c).borderRightWidth)>0;})()`);
  assert.equal(await frameVal(`Math.round(document.querySelectorAll('.presenta-slide table tr')[2].offsetHeight)`),80,'scritti 80 px, la riga sulla slide è alta 80 px');
  /* ⚠️ Tutto ciò che si è fatto nel dialogo è UN passo: un solo Annulla riporta la slide a prima. */
  await click('Annulla nella presentazione');assert.equal(await c.val('JSON.stringify(ZainoPresenta.documento.stacks)'),primaTabella,'un solo Annulla toglie testo, riga, grassetto e bordi insieme');
  assert.equal(await c.val('ZainoPresenta.documento.schemaVersion'),1,'tolta la tabella ricca, la presentazione torna versione 1');
  await click('Ripeti nella presentazione');await frameWait('document.querySelector(".presenta-slide table th")?.textContent==="Organismo"');assert.equal(await c.val('ZainoPresenta.documento.schemaVersion'),2);
  /* Il disco: salvata e riletta, la tabella ricca torna indietro (le liste bianche mangiano i campi nuovi). */
  await c.val('ZainoPresenta.flush()');{const sulDisco=require('../../lib/presentazioni').leggi(await c.val('vault.path'),'biologia',await c.val('ZainoPresenta.documento.id')),b=sulDisco.stacks.flatMap(p=>p.slides).flatMap(x=>x.blocks).find(b=>b.type==='table'&&b.tabella);
   assert.deepEqual({versione:sulDisco.schemaVersion,tabella:b?.tabella},{versione:2,tabella:{version:2,style:{borderMode:'grid'},heights:[null,null,21.17]}},'dal disco torna la tabella ricca');}
  await click('Tabella');
  assert(await c.val(`(()=>{const e=document.querySelector('#presentaPane [aria-label="Modifica la tabella"]'),a=e.getBoundingClientRect(),b=document.querySelector('#presentaPane [aria-label="Carattere"]').getBoundingClientRect();return e.parentElement.classList.contains('presenta-tipografia')&&a.width<180&&(b.width===0||Math.abs(a.bottom-b.bottom)<1&&Math.abs(a.height-b.height)<1);})()`),'«Modifica» compatto nella riga del font');
  const layoutTabella=await c.val('bancoStato()');await c.val('bancoForma("uno");bancoAssegna("A","presenta");document.querySelector(".presenta-proprieta-foglio").scrollIntoView({block:"end",behavior:"instant"})');
  fs.writeFileSync('/private/tmp/presenta-tabella-compatta.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await doppioClicBlocco();assert.equal(await c.val(`document.querySelector('#presentaPane [aria-label="Modifica la tabella"]').textContent.trim()`),'Modifica','il bottone dice «Modifica»');await wait('!!document.querySelector(".presenta-tabella-dialog[open]")');assert.equal(await c.val(`document.querySelector('.presenta-tabella-dialog [aria-label="Riga 1 · Colonna 1"]').value`),'Organismo','riaperto, l’editor mostra la tabella della slide');await c.clicca('.presenta-tabella-dialog .note-tabella-pallino[data-asse="riga"][data-i="2"]');assert.equal(await c.val(`(()=>{document.querySelector('.presenta-tabella-dialog [data-sezione="tabella"]').click();return document.querySelector('.presenta-tabella-dialog [aria-label="Altezza in pixel"]').value;})()`),'80','scritto 80, riaperto, si legge 80');await c.clicca('.presenta-tabella-dialog .note-tabella-bar [aria-label="Annulla"]');
  await c.val(`BANCO.stato=${q(layoutTabella)};bancoSalva();bancoDisegna()`);
  await click('Annulla nella presentazione');await click('Annulla nella presentazione');
  // La disposizione cambia; il DOM dell'editor e la bozza restano gli stessi.
  await c.val(`window.__presentaPane=document.getElementById('presentaPane');bancoForma('quattro');bancoScambia('A','D');bancoForma('due-col');bancoMostra('presenta')`);
  assert(await c.val('window.__presentaPane===document.getElementById("presentaPane")'));assert.equal(await c.val('ZainoPresenta.documento.id'),id);
  await c.val(`bancoForma('due-col');bancoAssegna('A','presenta');bancoAssegna('C','gobbo')`);
  await scrivi('Titolo della slide','Ultima battuta prima del cambio');await c.val("cambiaZaino('storia',true)");await wait('zainoAttivo()==="storia" && !ZainoPresenta.documento');
  assert.equal(JSON.parse(fs.readFileSync(P.file(v,'biologia',id))).stacks[0].slides[0].title,'Ultima battuta prima del cambio');
  await c.val("cambiaZaino('biologia',true)");await wait('!!ZainoPresenta.documento');assert.equal(await c.val('ZainoPresenta.documento.id'),id);
  await c.val(`(()=>{const d=ZainoPresenta.documento,assetId=Object.keys(d.assets).find(k=>d.assets[k].kind==='video');ZainoPresenta.modifica({tipo:'sfondoMedia',slideId:d.stacks[1].slides[0].id,backgroundMedia:{assetId,fit:'cover',muted:true,loop:true}},{struttura:true});})()`);
  await c.val(`(()=>{const tela=document.createElement('canvas');tela.width=320;tela.height=180;tela.getContext('2d').fillRect(0,0,320,180);ZainoPresenta.modifica({tipo:'sfondoPersonale',slideId:ZainoPresenta.documento.stacks[0].slides[0].id,sfondo:{nome:'Sfondo pubblico',dati:tela.toDataURL(),larghezza:320,altezza:180,modo:'immagine',adatta:'contain',passo:128}},{struttura:true});})()`);
  await c.val('ZainoPresenta.presenta()');await wait('!!ZainoPresenta.regia');
  await wait('document.querySelector("#gobboPane .gobbo-note")?.textContent.includes("NOTA_PRIVATA_UI")');
  const sid=await c.val('ZainoPresenta.regia.stato.sessionId');
  const target=(await (await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json()).find(t=>t.type==='page'&&t.url.endsWith('/presentazioni-player/index.html'));assert(target);const pubblico=await collegaTarget(target);
  assert.equal(await pubblico.val('typeof ZainoSfondi.esigi'),'function');await wait('!!document.querySelector(".presenta-carta")',pubblico);assert(await pubblico.val('(async()=>{const i=document.querySelector(".presenta-carta");await i.decode();return i.naturalWidth===320&&getComputedStyle(i).objectFit==="contain";})()'),'sfondo personale decodificato nel player pubblico');
  assert.equal(await pubblico.val('typeof window.vault'),'undefined');assert(!await pubblico.val('document.documentElement.outerHTML.includes("NOTA_PRIVATA_UI")'));
  assert(await pubblico.val(`(()=>{const s=document.querySelector('section.present>.presenta-slide'),b=document.querySelector('.slide-background.present:not(.stack)');return getComputedStyle(s).backgroundColor===getComputedStyle(b).backgroundColor;})()`),'anche il player nativo estende lo sfondo al viewport');
  await wait('!!document.querySelector(".presenta-immagine-ritagliata image")',pubblico);
  assert(await pubblico.val(`(async()=>{const e=document.querySelector('.presenta-immagine-ritagliata image'),img=new Image();img.src=e.getAttribute('href');await img.decode();return img.naturalWidth>0;})()`),'la sorgente del ritaglio si decodifica nel player pubblico');
  await pubblico.val('document.querySelector("audio").play()');assert.equal(await pubblico.val('document.querySelector("audio").paused'),false);

  assert((await c.val(`window.vault.presentazioni.comando({azione:'sessione',corso:'biologia',sessionId:${q(sid)},comando:'avanti'})`)).ok);
  await wait('ZainoPresenta.regia?.stato.h===1');assert.equal(await pubblico.val('document.querySelector(\"audio\").paused'),true);assert.equal(await c.val('document.querySelector("#gobboPane .gobbo-titolo").textContent'),'Secondo argomento');await wait(`(()=>{const m=document.querySelector('section.present[data-background-video]').slideBackgroundElement.querySelector('video');return m.readyState>=2&&!m.paused&&m.muted&&m.loop;})()`,pubblico);
  assert((await c.val(`window.vault.presentazioni.comando({azione:'sessione',corso:'biologia',sessionId:${q(sid)},comando:'approfondisci'})`)).ok);await wait('ZainoPresenta.regia?.stato.v===1');assert(await pubblico.val(`document.querySelector('.slide-background video').paused`),'video di sfondo fermato entrando nell’approfondimento');
  // La tastiera della finestra pubblica e GOBBO confermano le stesse coordinate.
  const quanteSlide=await c.val('ZainoPresenta.documento.stacks.map(p=>p.slides.length)');
  async function frecciaPubblica(codice,key,h,v){for(const type of ['keyDown','keyUp'])await pubblico.invia('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:codice});await wait(`ZainoPresenta.regia?.stato.h===${h}&&ZainoPresenta.regia?.stato.v===${v}`);}
  await frecciaPubblica(37,'ArrowLeft',0,0);await frecciaPubblica(39,'ArrowRight',1,0);await frecciaPubblica(38,'ArrowUp',0,quanteSlide[0]-1);
  await pubblico.val(`document.querySelector('.controls .navigate-down').click()`);await wait('ZainoPresenta.regia?.stato.h===1&&ZainoPresenta.regia?.stato.v===0');await frecciaPubblica(40,'ArrowDown',1,1);
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);
   const stile=await c.val(`(()=>{const b=getComputedStyle(document.querySelector('#presentaPane [aria-label="Inserisci"]')),r=getComputedStyle(document.querySelector('#limPane .tbtn'));return {altezza:b.height,riferimento:r.height,font:b.fontSize,fontRiferimento:r.fontSize,angoli:b.borderRadius};})()`);
   assert.equal(stile.altezza,stile.riferimento);assert.equal(stile.font,stile.fontRiferimento);assert.equal(stile.angoli,'0px');
   const shot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/private/tmp/zaino-presenta-'+tema+'.png',Buffer.from(shot.result.data,'base64'));
  }await c.val(`document.documentElement.dataset.theme='chiaro'`);
  assert.deepEqual(await c.val('window.__erroriPresenta'),[],'nessun errore nascosto durante le interazioni');
  const screenshot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/private/tmp/zaino-presenta-editor.png',Buffer.from(screenshot.result.data,'base64'));
  assert((await c.val(`window.vault.presentazioni.comando({azione:'sessione',corso:'biologia',sessionId:${q(sid)},comando:'chiudi'})`)).ok);await wait('!ZainoPresenta.regia');
  // La regia si svuota prima della chiusura nativa: non lasciare al test successivo il target morente.
  let playerChiuso=false;for(let n=0;n<120;n++){const targets=await (await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json();if(!targets.some(t=>t.id===target.id)){playerChiuso=true;break;}await c.pausa(100);}assert(playerChiuso,'finestra pubblica davvero chiusa');
  await c.val('ZainoPresenta.chiudi()');
  assert.equal(await c.val('document.getElementById("presentaDocumenti").closest(".tendina").querySelector(".tlab").textContent'),'Apri una presentazione…','chiudere il documento aggiorna subito il selettore nella testata');
  console.log('✓ PRESENTA e GOBBO: tab contestuali, colori dal menu comune coi recenti, titolo/testo indipendenti, miniature e riordino nativo, stile, adatta riquadro, media, autosave, riapertura, player e note private');
 }finally{
  await c.val('vault.stili.raccoltaSalva('+q(raccoltaPrima)+')');
  fs.writeFileSync('/private/tmp/presenta-ultimo-stato.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  try{await c.val('ZainoPresenta.chiudi()');await c.val(`BANCO.stato=${q(banco)};bancoSalva();bancoDisegna()`);}catch(_){}
  if(id)fs.rmSync(P.directory(v,'biologia',id),{recursive:true,force:true});
  // Le immagini possono essere deduplicate: elimina solo gli ID creati dalla prova.
  for(const aid of albumProva){const r=require('../../lib/album').rimuovi(v,'biologia',aid,{insisti:true});assert(r.tolto,r.error);}
  for(const [file,prima] of materialiProva){if(prima)fs.writeFileSync(file,prima);else fs.rmSync(file,{force:true});}
  await c.val('fotoAggiorna();AlbumSpazio.aggiorna();zainoNavAggiorna()');
  for(const cl of clients)cl.ws.close();c.ws()?.close();
 }
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
