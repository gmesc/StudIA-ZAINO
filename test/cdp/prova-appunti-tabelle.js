'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{unzipSync,strFromU8}=require('fflate'),c=require('./cdp'),q=JSON.stringify;
async function wait(s){for(let i=0;i<160;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+s);}
// Gli allineamenti stanno tutti nella scheda Testo: il bottone del menu e poi la voce.
async function allinea(nome,voce){await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="testo"]').click()`);await c.clicca('.note-tabella-dialog select[aria-label='+q(nome)+']');
 await wait(`!!document.querySelector('.note-tabella-dialog [aria-label="${nome} · ${voce}"]')`);await c.val(`document.querySelector('.note-tabella-dialog [aria-label="${nome} · ${voce}"]').click()`);}
async function click(nome){const s=(nome==='Copia oggetto'?'.presenta-bubble':'#presentaPane')+' [aria-label='+q(nome)+']';await wait(`!!document.querySelector(${q(s)})&&!document.querySelector(${q(s)}).disabled`);await c.val(`document.querySelector(${q(s)}).scrollIntoView({block:'center'})`);await c.clicca(s);await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');}
(async()=>{
 await c.collega();await wait(`typeof AppuntiTabelleUI!=='undefined'&&zainoAttivo()==='biologia'`);const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),memoria:{...localStorage}})`);let file2;const marker=path.join(path.dirname(vault),'dati/dialogo-salvataggio.json');let file,doc;
 try{
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Tabelle di prova'},'Prima della tabella.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait('!!NOTES.cur&&!!NOTES.mde');
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  const centro=await c.val(`(()=>{const d=document.querySelector('.note-tabella-dialog'),r=d.getBoundingClientRect();return {dx:Math.abs((r.left+r.right)/2-innerWidth/2),dy:Math.abs((r.top+r.bottom)/2-innerHeight/2),barra:d.firstElementChild.textContent,tabs:[...d.querySelectorAll('[role=tab]')].map(e=>e.textContent),tooltip:d.querySelector('textarea').title};})()`);A(centro.dx<2&&centro.dy<2,JSON.stringify(centro));A(centro.barra.includes('Stile')&&!centro.barra.includes('+'),'la barra: il titolo e Stile; aggiungere sta nel menu Tabella');A.deepEqual(centro.tabs,['Tabella','Testo','Bordi','Colore'],'gli allineamenti stanno nella scheda Testo');A(centro.tooltip.includes('Markdown'));
  await c.val(`[...document.querySelectorAll('.note-tabella-bar button')].find(b=>b.textContent==='Stile').click()`);await wait(`!!document.querySelector('.note-tabella-presets:popover-open')`);
  await c.clicca('.note-tabella-presets [aria-label="Leggibile"]');
  A.equal(await c.val('document.querySelectorAll(".note-tabella-dialog").length'),1,'il campione di stile non apre un secondo editor');await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="testo"]').click();document.querySelector('.note-tabella-dialog [aria-label="Font"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog .presenta-lista-caratteri')`);
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-dialog .presenta-font-opzione').length`),await c.val('Object.keys(PresentaModello.CARATTERI).length'));
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  const font='.note-tabella-dialog[open] button[aria-label="Font"]';
  await wait(`document.activeElement===document.querySelector(${q(font)})&&!document.querySelector('.presenta-menu-caratteri:popover-open')`);
  const anello=await c.val(`(()=>{const b=document.activeElement,s=getComputedStyle(b);return [b.matches(':focus-visible'),s.outlineStyle,s.outlineWidth,s.outlineOffset];})()`);
  A.deepEqual(anello,[true,'solid','2px','-2px'],'Esc riporta il focus dentro i bordi del campo Font');
  const cella=await c.val(`(()=>{const t=document.querySelector('.note-tabella-celle textarea');t.focus();const s=getComputedStyle(t);return [s.outlineStyle,s.outlineWidth,s.outlineOffset];})()`);
  A.deepEqual(cella,['solid','2px','-2px'],'la cella di testo mantiene visibili tutti i lati del focus');
  await c.clicca(font);
  await c.clicca('.note-tabella-dialog [aria-label="Atkinson Hyperlegible Next"]');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="bordi"]').click();(()=>{const s=document.querySelector('.note-tabella-dialog [aria-label="Bordi"]');s.value='grid';s.dispatchEvent(new Event('change'));const w=document.querySelector('.note-tabella-dialog [aria-label="Spessore"]');w.value=2;w.dispatchEvent(new Event('change'));})()`);
  // WebKit su macOS può saltare i pulsanti senza tabindex esplicito.
  const campiNelTab=()=>c.val(`[...document.querySelectorAll('.note-tabella-opzioni button[aria-haspopup][tabindex="0"]')].map(b=>b.getAttribute('aria-label'))`);
  A.deepEqual(await campiNelTab(),['Tratto','Colore dei bordi']);
  await c.val("document.querySelector('.note-tabella-dialog [data-sezione=colore]').click()");
  A.deepEqual(await campiNelTab(),['Testo della cella','Sfondo della cella']);
  await c.val("document.querySelector('.note-tabella-dialog [data-sezione=bordi]').click()");
  /* Il tratto: un menu a bolla con le anteprime (era una tendina di parole). ⚠️ La distanza fra i
     tratti sta sulla riga, PRIMA dello spessore, non più nella bolla; col tratto continuo è spenta:
     più chiara del 40% e non si clicca. «Colore» e non «Colore dei bordi»; tratto, distanza e
     spessore vicini ma MAI uno sopra l'altro (sesta e settima tornata, 18 novembre). */
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-opzioni select[aria-label="Tratto"]').length`),0,'il tratto non è più una tendina');
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-tabella-opzioni .presenta-tipografia>*')].map(x=>x.firstChild.textContent)`),['Bordi','Tratto','Distanza','Spessore','Colore'],'la distanza prima dello spessore');
  const spenta=await c.val(`(()=>{const l=document.querySelector('.note-tabella-distanza'),s=getComputedStyle(l);return [l.querySelector('input').disabled,s.opacity,s.pointerEvents,l.querySelector('.note-tabella-unita').textContent];})()`);
  A.deepEqual(spenta,[true,'0.6','none','px'],'col continuo la distanza è spenta, più chiara e non cliccabile');
  const accosto=await c.val(`(()=>{const b=s=>document.querySelector(s).getBoundingClientRect();return [b('.note-tabella-dialog [aria-label="Tratto"]').left-b('.note-tabella-dialog select[aria-label="Bordi"]').right,b('.note-tabella-distanza').left-b('.note-tabella-dialog [aria-label="Tratto"]').right,b('.note-tabella-spessore').left-b('.note-tabella-distanza').right];})()`);
  A.deepEqual(accosto.map(Math.round),[-1,-1,-1],'Bordi, Tratto, Distanza e Spessore condividono un bordo di 1 px');
  await c.clicca('.note-tabella-dialog [aria-label="Tratto"]');await wait(`!!document.querySelector('.note-tabella-menu-tratto:popover-open')`);
  const tratti=await c.val(`[...document.querySelectorAll('.note-tabella-menu-tratto [role=menuitemradio]')].map(b=>{const l=getComputedStyle(b.querySelector('.note-tabella-linea'));return b.textContent+'|'+b.getAttribute('aria-checked')+'|'+(l.borderTopStyle!=='none'?l.borderTopStyle+' '+l.borderTopWidth:l.backgroundImage.slice(0,9));})`);
  A.deepEqual(tratti,['Continuo|true|solid 2px','Tratteggiato|false|dashed 2px','Puntinato|false|dotted 2px'],'tre voci, ognuna con la sua linea allo spessore della tabella');
  A.deepEqual(await c.sceltaVisibile('.note-tabella-menu-tratto:popover-open'),{chiaro:true,scuro:true},'tratto: il fondo e la spunta dei menu, e la linea dopo la spunta, chiaro e scuro');
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-menu-tratto input').length`),0,'nella bolla solo i tratti');
  await c.clicca('.note-tabella-menu-tratto [aria-label="Tratto · Tratteggiato"]');
  await wait(`!document.querySelector('.note-tabella-distanza input').disabled&&!document.querySelector('.note-tabella-distanza').classList.contains('disattivo')`);
  A.equal(await c.val(`!!document.querySelector('.note-tabella-menu-tratto:popover-open')&&document.querySelector('.note-tabella-menu-tratto [aria-checked=true]').textContent`),'Tratteggiato','il menu resta aperto sul tratto scelto, e la distanza si accende');
  const bordoInterno=".note-tabella-cella textarea[data-riga='1'][data-colonna='1'] + .note-tabella-bordo";
  A.deepEqual(await c.val(`(()=>{const b=getComputedStyle(document.querySelector(${q(bordoInterno)}));return [b.borderBottomStyle,b.borderBottomWidth,b.borderTopWidth,b.borderLeftWidth];})()`),['dashed','2px','0px','0px'],'la griglia editabile mostra il tratto sui lati condivisi una sola volta');
  fs.writeFileSync('/private/tmp/zaino-tabella-tratto.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await wait(`!document.querySelector('.note-tabella-menu-tratto')&&!!document.querySelector('.note-tabella-dialog[open]')`);
  await c.val(`(()=>{const i=document.querySelector('[aria-label="Distanza fra i tratti in pixel"]');i.value='5';i.dispatchEvent(new Event('input'));})()`);
  A.match(await c.val(`getComputedStyle(document.querySelector('.note-tabella-dialog [aria-label="Tratto"] .note-tabella-linea')).backgroundImage`),/repeating-linear-gradient.*6px.*11px/,'il bottone mostra il tratto di 6 px a passo 11');
  A.match(await c.val(`getComputedStyle(document.querySelector(${q(bordoInterno)})).backgroundImage`),/repeating-linear-gradient.*6px.*11px/,'la distanza si aggiorna anche nella griglia editabile');
  // L'unità dentro il campo, subito dopo il numero; le frecce a vista, che cambiano il valore.
  const unita=await c.val(`(()=>{const v=document.querySelector('.note-tabella-spessore'),i=v.querySelector('input'),u=v.querySelector('.note-tabella-unita').getBoundingClientRect(),r=i.getBoundingClientRect(),c=document.createElement('canvas').getContext('2d'),st=getComputedStyle(i);c.font=st.font;const fine=r.left+parseFloat(st.paddingLeft)+parseFloat(st.borderLeftWidth)+c.measureText(i.value).width;return {scarto:u.left-fine,dentro:u.right<r.right-14,fil:i.parentElement===v,frecce:getComputedStyle(i,'::-webkit-inner-spin-button').appearance};})()`);
  A(unita.scarto>=0&&unita.scarto<8&&unita.dentro&&unita.fil&&unita.frecce==='auto','«px» subito dopo il numero, dentro il campo, e le freccine native di «Dimensione»: '+q(unita));
  await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Spessore"]').focus()`);await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowUp',code:'ArrowUp',windowsVirtualKeyCode:38});A.equal(await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Spessore"]').value`),'2.5','il campo nativo sale di mezzo pixel');
  await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowDown',code:'ArrowDown',windowsVirtualKeyCode:40});A.equal(await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Spessore"]').value`),'2','e scende');
  A.equal(await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Colore dei bordi"]').closest('label').firstChild.textContent`),'Colore');
  fs.writeFileSync('/private/tmp/zaino-tabella-bordi.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="testo"]').click()`);
  await c.invia('Emulation.setDeviceMetricsOverride',{width:800,height:650,deviceScaleFactor:1,mobile:false});const stretta=await c.val(`(()=>{const d=document.querySelector('.note-tabella-dialog'),r=d.getBoundingClientRect();return {dx:Math.abs((r.left+r.right)/2-innerWidth/2),dy:Math.abs((r.top+r.bottom)/2-innerHeight/2),larga:d.scrollWidth>d.clientWidth,alto:r.top,basso:r.bottom<=innerHeight};})()`);A(stretta.dx<2&&stretta.dy<2&&!stretta.larga&&stretta.alto>=0&&stretta.basso,JSON.stringify(stretta));await c.invia('Emulation.clearDeviceMetricsOverride',{});
  fs.writeFileSync('/private/tmp/zaino-tabella-editor.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`(()=>{const x=document.querySelector('.note-tabella-celle textarea');x.value='Intestazione modificata';x.dispatchEvent(new Event('input'));document.querySelector('.note-tabella-dialog .note-tabella-bar [aria-label="Applica"]').click();})()`);
  A((await c.val('NOTES.mde.value()')).includes('Intestazione modificata'));
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);await wait(`!!document.querySelector('#noteHost .note-tabella')`);
  const resa=await c.val(`(()=>{const d=document.querySelector('#noteHost .note-tabella td'),st=getComputedStyle(d);return {tratto:d.dataset.tratto.replace(/#\\w{6}/,'#colore'),bordo:st.borderBottomWidth,sfondo:st.backgroundImage.includes('repeating-linear-gradient')};})()`);
  A.deepEqual(resa,{tratto:'dashed 2 #colore right bottom left',bordo:'0px',sfondo:true},'l’anteprima disegna i tratti a distanza come sfondo');
  await c.val(`document.querySelector('#noteHost .note-tabella td').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click();document.querySelector('.note-tabella-dialog .note-tabella-pallino[aria-label="Riga 1"]').click();document.querySelector('.note-tabella-dialog .note-tabella-attorno [data-dove="dopo"]').click();document.querySelector('.note-tabella-dialog .note-tabella-bar [aria-label="Applica"]').click()`);
  await wait(`document.querySelectorAll('#noteHost .note-tabella tr').length===4`);
  /* Versione 2 dal dialogo: colore della cella attiva dalla tavolozza, copiato a tutta la riga,
     e larghezza di una colonna con l'altra che si adatta. Il file diventa versione 2; anteprima
     e DOCX (più sotto) devono mostrarlo. */
  await c.val(`document.querySelector('#noteHost .note-tabella td').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  /* ⚠️ Un clic vero sulla cella, poi si aspetta che sia lei l'attiva: con un `focus()` dal programma
     subito dopo l'apertura, una corsa su quattro (18 novembre, dopo il lucchetto delle prove) il
     dialogo vedeva ancora la prima cella, che riceve il fuoco da sé quando si apre. */
  const seconda='.note-tabella-celle textarea[data-riga="1"][data-colonna="0"]';
  await c.clicca(seconda);await wait(`document.querySelector(${q(seconda)}).classList.contains('attiva')`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);
  await wait(`!!document.querySelector('.note-tabella-cella-attiva')`);
  // Nella scheda Colore nessun titoletto: i colori valgono per la scelta (qui la cella col contorno).
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-dialog .note-tabella-cella.attiva').length`),1);
  await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog [data-colore="#000000"]')`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-colore="#000000"]').click()`);
  await wait(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[2]).backgroundColor==='rgb(0, 0, 0)'`);
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[2]).color`),'rgb(255, 255, 255)','su un fondo scuro il testo diventa il bianco della tavolozza, da solo');
  A.match(await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Testo della cella"]').textContent`),/white|Bianco/i,'il testo automatico ha un nome della tavolozza, non «≈ zinc-50»');
  /* Il pallino della riga la sceglie (prima c'era «Applica a · riga», che copiava i colori della cella): il nero
     dato di nuovo vale per tutte le sue celle. */
  await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Riga 2"]');
  /* ⚠️ Il nero si prende DALLA TAVOLOZZA: ora anche il campione «Sfondo della cella» porta data-colore="#000000". */
  await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog .zaino-palette [data-colore="#000000"]')`);await c.val(`document.querySelector('.note-tabella-dialog .zaino-palette [data-colore="#000000"]').click()`);
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[3]).backgroundColor`),'rgb(0, 0, 0)','tutta la riga: '+await c.val(`JSON.stringify({pallini:[...document.querySelectorAll('.note-tabella-pallino[aria-pressed=true]')].map(p=>p.getAttribute('aria-label')),ambito:document.querySelector('.note-tabella-dialog [aria-label="Applica a"] svg')?.dataset.ambito,fondi:[...document.querySelectorAll('.note-tabella-celle textarea')].map(a=>getComputedStyle(a).backgroundColor)})`));
  /* ⚠️ Le celle si scelgono con un clic vero, non con .focus(): senza il fuoco del sistema l'evento di fuoco non arriva. */
  await c.clicca('.note-tabella-celle textarea[data-riga="1"][data-colonna="0"]');await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click();const w=document.querySelector('.note-tabella-dialog [aria-label="Larghezza in percentuale"]');w.value='30';w.dispatchEvent(new Event('input'))`);
  await c.clicca('.note-tabella-celle textarea[data-riga="1"][data-colonna="1"]');await wait(`document.querySelector('.note-tabella-dialog [aria-label="Larghezza in percentuale"]').value==='70'`).catch(async e=>{throw Error(e.message+' · '+await c.val(`JSON.stringify({larghezza:document.querySelector('.note-tabella-dialog [aria-label="Larghezza in percentuale"]').value,titolo:document.querySelector('.note-tabella-opzioni strong')?.textContent,scelte:[...document.querySelectorAll('.note-tabella-cella.attiva textarea')].map(a=>a.getAttribute('aria-label')),pallini:[...document.querySelectorAll('.note-tabella-pallino[aria-pressed=true]')].map(p=>p.getAttribute('aria-label')),colonne:document.querySelector('.note-tabella-celle').style.gridTemplateColumns,msg:document.querySelector('.note-tabella-dialog>output').textContent,fuoco:document.hasFocus(),attivo:document.activeElement?.getAttribute('aria-label')})`));});
  await c.val(`document.querySelector('.note-tabella-dialog .note-tabella-pallino[aria-label="Colonna 2"]').click()`);
  await allinea('Allineamento del testo','Destra');
  await wait(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[3]).textAlign==='right'`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click()`);
  await c.clicca('.note-tabella-celle textarea[data-riga="1"][data-colonna="0"]');await c.val(`const h=document.querySelector('.note-tabella-dialog [aria-label="Altezza in millimetri"]');h.value='12';h.dispatchEvent(new Event('input'))`);
  await wait(`document.querySelector('.note-tabella-dialog [aria-label="Altezza in millimetri"]').value==='12'`);
  A(await c.val(`document.querySelector('.note-tabella-celle textarea[data-riga="1"][data-colonna="0"]').parentElement.getBoundingClientRect().height>=12*96/25.4-1`),'l’altezza si vede subito nella griglia, senza premere niente');
  await c.val(`document.querySelector('.note-tabella-dialog .note-tabella-pallino[aria-label="Riga 2"]').click()`);await allinea('Allineamento del testo','Centro');
  await wait(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[2]).textAlign==='center'&&getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[3]).textAlign==='center'`).catch(async e=>{throw Error(e.message+' · '+await c.val(`JSON.stringify({pallini:[...document.querySelectorAll('.note-tabella-pallino[aria-pressed=true]')].map(p=>p.getAttribute('aria-label')),scelte:[...document.querySelectorAll('.note-tabella-cella.attiva textarea')].map(a=>a.getAttribute('aria-label')),allinea:[...document.querySelectorAll('.note-tabella-celle textarea')].map(a=>getComputedStyle(a).textAlign),fuoco:document.hasFocus()})`));});
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click()`);
  A.match(await c.val(`document.querySelector('.note-tabella-celle').style.gridTemplateColumns`),/30fr.*70fr/,'la griglia del dialogo mostra le proporzioni');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);await wait(`!!document.querySelector('.note-tabella-cella-attiva')`);
  fs.writeFileSync('/private/tmp/zaino-tabella-v2.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`document.querySelector('.note-tabella-dialog .note-tabella-bar [aria-label="Applica"]').click()`);
  await wait(`!document.querySelector('.note-tabella-dialog[open]')`);
  const v2=await c.val(`(()=>{const r=NOTES.mde.value().split('\\n'),i=r.indexOf('\x60\x60\x60zaino-tabella');return AppuntiTabelle.leggi(r,i).tabella;})()`);
  A.equal(v2.version,2);A.deepEqual(v2.widths,[30,70]);A.equal(v2.cells[1][0].background,'#000000');A.equal(v2.cells[1][0].color,'#ffffff');A.deepEqual(v2.aligns,[null,'right']);A.equal(v2.cells[1][0].align,'center');A.equal(v2.cells[1][1].background,'#000000');A.equal(v2.cells[0][0],null);A.deepEqual(v2.heights,[null,12,null,null],'l’altezza della riga 2 nel file');
  await wait(`!!document.querySelector('#noteHost .note-tabella col')`);
  A.equal(await c.val(`document.querySelector('#noteHost .note-tabella col').style.width`),'30%');A.equal(await c.val(`document.querySelectorAll('#noteHost .note-tabella tr')[1].style.height`),'12mm','l’anteprima dà alla riga la sua altezza');
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella tr')[1].querySelector('td')).backgroundColor`),'rgb(0, 0, 0)','l’anteprima mostra il colore della cella');
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella tr')[2].querySelectorAll('td')[1]).textAlign`),'right','l’anteprima allinea la colonna');
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella tr')[1].querySelectorAll('td')[1]).textAlign`),'center','e la riga scelta dopo vale su tutte le sue celle');
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella tr')[1].querySelector('td')).textAlign`),'center','e la cella vince sulla colonna');
  await c.val(`bancoAssegna('A','presenta')`);await wait(`!!document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')`);await click('PRESENTAZIONE');await click('Nuova');await wait(`document.querySelector('#uiModal[open]')`);await c.val(`document.getElementById('umInput').value='Tabella da copiare';document.getElementById('umOk').click()`);await wait('!!ZainoPresenta.documento');doc=await c.val('ZainoPresenta.documento.id');
  await click('Inserisci');await click('Tabella');await c.clicca('.presenta-tabella-dialog .note-tabella-bar [aria-label="Applica"]');
  await c.val(`(()=>{const d=ZainoPresenta.documento,s=d.stacks[0].slides[0],b=s.blocks.find(b=>b.type==='table');ZainoPresenta.modifica({tipo:'blocco',slideId:s.id,blockId:b.id,block:{...b,table:[['Corpo','Valore'],['**Terra**','12']],style:{...b.style,color:'#123456',fontFamily:'georgia',fontSize:24,align:'center',italic:true}}});window.__tabClip=navigator.clipboard;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__tabCopia=t;}}});})()`);
  await wait(`!document.querySelector('#presentaPane [data-oggetto-id][aria-pressed=true]').disabled`);await c.val(`document.querySelector('#presentaPane [data-oggetto-id][aria-pressed=true]').focus()`);await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'c',code:'KeyC',modifiers:4,windowsVirtualKeyCode:67});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'c',code:'KeyC',modifiers:4,windowsVirtualKeyCode:67});await wait('!!window.__tabCopia');
  const copied=await c.val('AppuntiTabelle.leggi(window.__tabCopia.split("\\n")).tabella');A.equal(copied.style.color,'#123456');A.equal(copied.style.font,'Georgia,"Times New Roman",serif');A.equal(copied.style.size,24);
  await c.val(`bancoAssegna('A','appunti');(()=>{const d=new DataTransfer();d.setData('text/plain',window.__tabCopia);document.querySelector('#noteHost .editor-preview').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));})()`);
  await wait(`document.querySelectorAll('#noteHost .note-tabella').length===2`);
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella')[1].querySelector('td')).textAlign`),'center');
  const exporte=await c.val('documentoAppuntoDocx(NOTES)');A(JSON.stringify(exporte).includes('123456'));
  const dest='/private/tmp/zaino-tabelle-prova.docx';fs.writeFileSync(marker,JSON.stringify({filePath:dest}));A.equal(await c.val('salvaDocx(NOTES)'),dest);
  const zip=unzipSync(fs.readFileSync(dest)),xml=strFromU8(zip['word/document.xml']);A(xml.includes('123456'));A(xml.includes('Atkinson Hyperlegible Next'));A(xml.includes('w:sz="12"'),'bordi 2px conservati');A(xml.includes('w:val="dashed"'),'il DOCX ritrova il tratteggio dei tratti a distanza');A(xml.includes('Georgia'));A(xml.includes('<w:gridCol w:w="2891"/>')&&xml.includes('<w:gridCol w:w="6747"/>'),'colonne di Word al 30 e al 70%');A(/w:fill="000000"/.test(xml),'la cella nera arriva in Word');A(xml.includes('w:val="center"'));A(xml.includes('Terra'));A(xml.includes('<w:tbl>'));A(/<w:trHeight w:val="680" w:hRule="atLeast"\/>/.test(xml),'in Word la riga è alta almeno 12 mm');A(xml.includes('w:val="36"'),'dimensione 24px → 18pt');
  fs.writeFileSync(marker,JSON.stringify({filePath:'/private/tmp/zaino-tabelle-prova.pdf'}));A.equal(await c.val(`salvaPdf('appunto',NOTES)`),'/private/tmp/zaino-tabelle-prova.pdf');
  const raw=await c.val('NOTES.mde.value()');await c.val('noteSave(false,NOTES)');await wait('!NOTES.dirty');await c.val(`noteOpen(${q(file)},NOTES)`);await wait(`NOTES.mde.value().trim()===${q(raw.trim())}`);
  /* Le correzioni chieste provando il dialogo (17 novembre), in un dialogo a parte che si chiude
     con Annulla: il file non cambia. Gesti per nome di bottone, come li legge l'utente. */
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);await wait(`!!document.querySelector('#noteHost .note-tabella td')`);
  const primaDialogo=await c.val('NOTES.mde.value()');
  await c.val(`document.querySelector('#noteHost .note-tabella td').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  const bott=n=>`[...document.querySelectorAll('.note-tabella-dialog button')].find(x=>x.textContent===${q(n)}||!x.textContent.trim()&&x.getAttribute('aria-label')===${q(n)})`,aree=`document.querySelectorAll('.note-tabella-celle textarea')`;
  // 3. Il «+» sopra la riga scelta mette la riga nuova SOPRA, e la riga nuova resta scelta.
  /* ⚠️ Un clic vero, non .focus(): se la finestra di prova non ha il fuoco (un'altra campagna
     l'ha appena chiusa), .focus() non manda l'evento e la cella attiva resta quella di prima. */
  await c.clicca('.note-tabella-celle textarea[data-riga="1"][data-colonna="0"]');
  const prima3=await c.val(`(()=>{const a=${aree};return {n:a.length,v:a[2].value,attiva:document.activeElement===a[2]};})()`);A(prima3.attiva,'il clic attiva la terza casella');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click()`);await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Riga 2"]');await c.clicca('.note-tabella-dialog .note-tabella-attorno [data-dove="prima"]');
  const dopo3=await c.val(`(()=>{const a=${aree};return {n:a.length,attiva:[...document.querySelectorAll('.note-tabella-pallino[aria-pressed=true]')].map(p=>p.getAttribute('aria-label')).join(),vuota:a[2].value,giu:a[4].value};})()`);
  // La riga nuova resta SCELTA col suo pallino (dal 17 novembre la cella attiva è solo quella scelta con un clic).
  A.deepEqual(dopo3,{n:prima3.n+2,attiva:'Riga 2',vuota:'',giu:prima3.v},'riga sopra: '+q(dopo3));
  // 6. Niente «Togli colore»: si toglie col campione «Senza colore» della tavolozza.
  await c.val(`${aree}[4].scrollIntoView({block:'center'})`);await c.clicca('.note-tabella-celle .note-tabella-cella:has(> textarea[data-riga="2"][data-colonna="0"]) textarea');await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);await wait(`!!document.querySelector('.note-tabella-cella-attiva')`);
  A.equal(await c.val('!!'+bott('Togli colore')),false,'il bottone «Togli colore» non c’è più');
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-tabella-cella-attiva .presenta-campo>span')].map(x=>x.textContent)`),['Testo','Sfondo'],'7: un solo Testo e un solo Sfondo, niente «Fondo»');
  A.equal(await c.val(`getComputedStyle(${aree}[4]).backgroundColor`),'rgb(0, 0, 0)','la cella nera di prima');
  await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').click()`);await wait(`!!document.querySelector('.zaino-tailwind [data-fisso][data-colore="none"]')`);
  const senza=await c.val(`(()=>{const b=document.querySelector('.zaino-tailwind [data-fisso][data-colore="none"]');return {testo:b.getAttribute('aria-label'),riga:getComputedStyle(b.firstElementChild,'::after').borderTopStyle};})()`);
  A(senza.testo==='Senza colore'&&senza.riga==='solid','il campione «Senza colore» è bianco con la diagonale rossa: '+q(senza));
  fs.writeFileSync('/private/tmp/zaino-tabella-senza-colore.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`document.querySelector('.zaino-tailwind [data-fisso][data-colore="none"]').click()`);
  await wait(`getComputedStyle(${aree}[4]).backgroundColor!=='rgb(0, 0, 0)'`);
  A.notEqual(await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').value`),'#000000','il campione mostra il colore che la cella ha adesso (quello della tabella), non più il nero');
  /* ⚠️ Il bianco automatico non resta appiccicato: era bianco sul nero, e «Senza colore» lo toglie;
     di nuovo nero (bianco da solo), poi un fondo chiaro della tavolozza: il bianco se ne va ancora. */
  const testoCella=()=>c.val(`document.querySelector('.note-tabella-dialog [aria-label="Testo della cella"]').value`);
  A.notEqual(await testoCella(),'#ffffff','«Senza colore» porta via anche il testo bianco messo da solo');
  const sceglie=async sel=>{await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').click()`);await wait(`!!document.querySelector('.zaino-palette button[data-colore]')`);await c.val(sel+'.click()');};
  await sceglie(`document.querySelector('.zaino-tailwind [data-fisso][data-colore="#000000"]')`);await wait(`getComputedStyle(${aree}[4]).backgroundColor==='rgb(0, 0, 0)'`);
  A.equal(await testoCella(),'#ffffff','sul nero il testo diventa bianco da solo');
  await sceglie(`[...document.querySelectorAll('.zaino-palette .zaino-tailwind button[data-colore], .zaino-palette button[data-colore^="#"]')].filter(b=>b.dataset.colore!=='#ffffff').sort((x,y)=>AppuntiTabelle.contrasto(y.dataset.colore,'#000000')-AppuntiTabelle.contrasto(x.dataset.colore,'#000000'))[0]`);
  await wait(`getComputedStyle(${aree}[4]).backgroundColor!=='rgb(0, 0, 0)'`);
  A.notEqual(await testoCella(),'#ffffff','su un fondo chiaro il bianco automatico se ne va');
  A.notEqual(await c.val(`getComputedStyle(${aree}[4]).color`),'rgb(255, 255, 255)','e la casella non scrive bianco su chiaro');
  /* 7. Nella scheda Colore niente «Applica a» (richiesta dell'utente del 17 novembre 2026, sera: i pallini e la
     scelta delle celle bastano). */
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-opzioni .note-tabella-applica').length`),0,'nessun «Applica a»');
  /* 1. Gli allineamenti tutti nella scheda Testo (prova a mano del 17 novembre). Senza un numero scelto
     valgono per TUTTA la tabella e tolgono quelli propri di colonne e celle: ⚠️ prima la tabella
     diceva una cosa e una colonna o una cella allineata prima un'altra, e niente sembrava funzionare. */
  await c.val(`document.querySelector('.note-tabella-dialog .note-tabella-pallino[aria-label="Colonna 2"]').click()`);await allinea('Allineamento del testo','Destra');
  /* Un clic su una cella la SCEGLIE (e l'allineamento varrebbe per lei sola): per tutta la tabella si preme il
     pallino dell'angolo. */
  await c.clicca('.note-tabella-celle textarea[data-riga="2"][data-colonna="0"]');await wait(`!!document.querySelector('.note-tabella-allineamenti [aria-label="Allineamento del testo"]')`);
  await c.clicca('.note-tabella-dialog .note-tabella-pallino[data-asse="tabella"]');await wait(`document.querySelector('.note-tabella-dialog .note-tabella-pallino[data-asse="tabella"]').getAttribute('aria-pressed')==='true'`);
  await allinea('Allineamento del testo','Centro');
  A.deepEqual(await c.val(`[...${aree}].map(x=>getComputedStyle(x).textAlign).filter((v,k,a)=>a.indexOf(v)===k)`),['center'],'tutta la tabella al centro, anche la colonna e le celle allineate prima');
  const blocchi=await c.val(`[...document.querySelectorAll('.note-tabella-opzioni .note-tabella-cella-attiva>strong')].map(x=>x.textContent)`);
  /* La scheda Testo è UN blocco senza titoletto (richiesta dell'utente del 17 novembre 2026: via «Tutta la
     tabella» e via il font della cella). Ciò che questa riga proteggeva resta: niente «Nel testo della cella»,
     e un solo giro di Grassetto/Corsivo/Sottolineato/Codice. */
  A.deepEqual(blocchi,[],'la scheda Testo: nessun titoletto');
  A.deepEqual(await c.val(`(()=>{const b=[...document.querySelectorAll('.note-tabella-opzioni .note-tabella-cella-attiva')];return [b.length,document.querySelectorAll('.note-tabella-opzioni [data-formato]').length,[...b[0].querySelectorAll('.presenta-campo>span:first-child,.note-tabella-titoletto')].map(x=>x.innerText?.trim()).filter(Boolean)];})()`),[1,4,['Font','Peso','Dimensione']],'un blocco solo, i formati una volta, niente «Applica a»');
  /* ⚠️ L'allineamento nella STESSA riga di font e interlinea, a destra (prova a mano del 18 novembre). */
  const rigaTesto=await c.val(`(()=>{const d=document.querySelector('.note-tabella-opzioni'),y=s=>Math.round(d.querySelector(s).getBoundingClientRect().bottom);return {font:y('.presenta-carattere .tbtn'),interlinea:y('.presenta-interlinea select'),allinea:y('[aria-label="Allineamento del testo"]'),titolo:!!d.querySelector('.note-tabella-allineamenti .note-tabella-titoletto'),formati:[...d.querySelectorAll('.presenta-formati .tbtn')].map(b=>b.textContent)};})()`);
  A(Math.abs(rigaTesto.font-rigaTesto.allinea)<2&&Math.abs(rigaTesto.interlinea-rigaTesto.allinea)<2,'allineamento sulla riga del font: '+q(rigaTesto));A.equal(rigaTesto.titolo,false);
  await c.val(`document.querySelector('.note-tabella-opzioni select[aria-label=Interlinea]').focus()`);
  for(const [modifiers,atteso] of [[0,'Allineamento del testo'],[0,'Posizione nella cella'],[8,'Allineamento del testo'],[8,'Interlinea']]){
   for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers});
   A.equal(await c.val(`document.activeElement.getAttribute('aria-label')`),atteso,'ordine del focus nella scheda Testo');
  }
  const geometria=await c.val(`(()=>{const gruppo=document.querySelector('.note-tabella-opzioni'),campo=gruppo.querySelector('.tipo-interlinea'),bottoni=[...gruppo.querySelectorAll('.note-tabella-allineamenti select')];return {larghezza:campo.offsetWidth,frecce:[campo.firstElementChild,...bottoni].map(b=>getComputedStyle(b).backgroundImage),quadrati:bottoni.length===2&&bottoni.every(b=>b.offsetWidth===b.offsetHeight)};})()`);
  A.deepEqual(geometria,{larghezza:74,frecce:['none','none','none'],quadrati:true});
  A.deepEqual(rigaTesto.formati,['G','C','S','<>'],'il codice dopo il sottolineato');
  await c.val(`document.querySelector('.note-tabella-dialog [data-formato=code]').click()`);
  A.match(await c.val(`getComputedStyle(${aree}[0]).fontFamily`),/monospace/,'<> mette tutta la tabella a spaziatura fissa');
  await c.val(`document.querySelector('.note-tabella-dialog [data-formato=code]').click()`);A.doesNotMatch(await c.val(`getComputedStyle(${aree}[0]).fontFamily`),/monospace/,'e la toglie');

  fs.writeFileSync('/private/tmp/zaino-tabella-allineamenti.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  // 2. Gli allineamenti non stanno più altrove: niente scheda Allineamenti, niente «Allinea colonna».
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click()`);await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Colonna 1"]');await wait(`!!document.querySelector('.note-tabella-attorno [data-dove="prima"]')`);
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-tabella-dialog [data-sezione]')].map(x=>x.textContent)`),['Tabella','Testo','Bordi','Colore'],'quattro schede');
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-opzioni select').length`),0,'nella scheda Tabella nessun allineamento');
  /* ⚠️ La colonna scelta: UN riquadro sopra le sue celle, non un bordo per cella (tratti irregolari). */
  const cornice=await c.val(`(()=>{const k=document.querySelector('.note-tabella-selezione').getBoundingClientRect(),celle=[...document.querySelectorAll('.note-tabella-celle textarea[data-colonna="0"]')].map(x=>x.parentElement),r=celle.map(x=>x.getBoundingClientRect());
    return {k:[k.left,k.top,k.right,k.bottom],u:[Math.min(...r.map(x=>x.left)),Math.min(...r.map(x=>x.top)),Math.max(...r.map(x=>x.right)),Math.max(...r.map(x=>x.bottom))],ombre:celle.map(x=>getComputedStyle(x).boxShadow+'|'+getComputedStyle(x).outlineStyle).filter(v=>v!=='none|none')};})()`);
  A(cornice.k.every((v,k)=>Math.abs(v-cornice.u[k])<1.5),'il riquadro copre esattamente la colonna: '+q(cornice));A.deepEqual(cornice.ombre,[],'e le celle non disegnano un bordo loro');
  const bottoniUnioni=()=>c.val(`[...document.querySelectorAll('.note-tabella-cella-attiva .tbtn')].filter(b=>['Fondi','Separa'].includes(b.textContent)).map(b=>[b.textContent,b.disabled])`);
  A.deepEqual(await bottoniUnioni(),[['Fondi',false],['Separa',true]],'colonna contigua con Fondi attivo');
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-opzioni .note-tabella-titoletto').length`),0);
  /* ⚠️ La misura del dialogo non cambia con la scheda né con la scelta (prova a mano del 18 novembre):
     stesso riquadro, griglia allo stesso posto, opzioni che non scorrono a questa larghezza. */
  const misure=[],etichette=[];
  for(const sez of ['tabella','testo','bordi','colore'])for(const conScelta of [true,false]){
   await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="${sez}"]').click()`);
   if(!conScelta)await c.clicca('.note-tabella-celle textarea[data-riga="1"][data-colonna="1"]');else if(!(await c.val(`!!document.querySelector('.note-tabella-pallino[aria-pressed="true"]')`)))await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Colonna 1"]');
   etichette.push(...await c.val(`[...document.querySelectorAll('.note-tabella-opzioni :is(.presenta-campo,.note-tabella-applica)')].filter(x=>x.getClientRects().length&&x.firstElementChild?.innerText?.trim()&&x.firstElementChild.nextElementSibling).map(x=>{const l=x.firstElementChild.getBoundingClientRect(),f=x.firstElementChild.nextElementSibling.getBoundingClientRect();return Math.abs(l.left-f.left)<1.5&&l.bottom<=f.top+1?null:${q(sez)}+': '+x.firstElementChild.textContent+' '+Math.round(l.left)+'/'+Math.round(f.left)+' '+Math.round(l.bottom)+'/'+Math.round(f.top);}).filter(Boolean)`));
   misure.push(await c.val(`(()=>{const d=document.querySelector('.note-tabella-dialog').getBoundingClientRect(),o=document.querySelector('.note-tabella-opzioni');return ${q(sez+(conScelta?'+scelta':''))}+'|'+Math.round(d.top)+'|'+Math.round(d.height)+'|'+Math.round(document.querySelector('.note-tabella-celle').getBoundingClientRect().top)+'|'+(o.scrollHeight>o.clientHeight+1?'scorre '+o.scrollHeight+'>'+o.clientHeight:'');})()`));}
  /* ⚠️ Ogni etichetta sta SOPRA il suo campo e si muove con lui (chiarimento dell'utente del 18
     novembre: «quando sposti i campi sposta anche la scritta "Colore"»): stesso bordo sinistro, e il
     fondo dell'etichetta non oltre la cima del campo. Vale per i campi e per i gruppi coi titoletti. */
  A.deepEqual(etichette,[],'ogni etichetta sopra il suo campo, in ogni scheda');
  /* ⚠️ Rigore visivo (prova a mano del 18 novembre, sedici ritagli): UNA forma per tipo, quella
     dell'app, e nessun controllo sopra un altro.
     - Campo numerico = quello di «Dimensione»: freccine NATIVE (niente frecce disegnate a mano),
       l'unità dentro il campo.
     - Ogni controllo che apre un menu ha il chevron delle tendine-campo dell'app (interfaccia/
       tendine.css, `--menu-chevron`): stessa immagine, misura e distanza dal bordo di un <select>
       FUORI dal dialogo (#lessonSelect, la topbar); nessun triangolo pieno «▾».
     - Nessun controllo copre un altro (Peso stava sotto Dimensione, chevron coperto). */
  const forme=[];
  for(const sez of ['tabella','testo','bordi','colore']){
   await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="${sez}"]').click()`);await c.pausa(60);
   forme.push(...await c.val(`(()=>{const sez=${q(sez)},d=document.querySelector('.note-tabella-opzioni'),err=[],nome=e=>e.getAttribute('aria-label')||e.textContent.trim().slice(0,20);
    const chev=e=>{const s=getComputedStyle(e);return [s.backgroundImage,s.backgroundSize,s.backgroundPosition].join(' | ');},RIF=chev(document.getElementById('lessonSelect'));
    for(const i of d.querySelectorAll('input[type=number]')){const sp=getComputedStyle(i,'::-webkit-inner-spin-button').appearance;if(sp!=='auto')err.push(sez+': '+nome(i)+' senza le freccine native ('+sp+')');if(!i.parentElement.matches('.note-tabella-valore')||!i.parentElement.querySelector(':scope>.note-tabella-sovrimpresso .note-tabella-unita'))err.push(sez+': '+nome(i)+' senza l’unità nel campo');}
    if(d.querySelector('.note-tabella-frecce'))err.push(sez+': frecce disegnate a mano');
    for(const m of d.querySelectorAll('select,button[aria-haspopup=menu],button[aria-haspopup=true]')){if(m.closest('.tipo-interlinea,.tipo-allineamento,.tipo-bordi')){if(getComputedStyle(m).backgroundImage!=='none')err.push(sez+': chevron sul comando a icona '+nome(m));continue;}if(chev(m)!==RIF)err.push(sez+': '+nome(m)+' ha un altro chevron: '+chev(m).slice(0,40));if(/[▾▼]/.test(m.textContent)||/[▾▼]/.test(getComputedStyle(m,'::after').content))err.push(sez+': '+nome(m)+' ha un triangolo pieno');}
    const ctl=[...d.querySelectorAll('input:not([type=checkbox]),select,button')].filter(e=>e.getClientRects().length);
    for(let i=0;i<ctl.length;i++)for(let j=i+1;j<ctl.length;j++){const a=ctl[i],b=ctl[j];if(a.contains(b)||b.contains(a))continue;const r=a.getBoundingClientRect(),t=b.getBoundingClientRect(),w=Math.min(r.right,t.right)-Math.max(r.left,t.left),h=Math.min(r.bottom,t.bottom)-Math.max(r.top,t.top);if(w>1.5&&h>1.5)err.push(sez+': '+nome(a)+' e '+nome(b)+' si sovrappongono di '+Math.round(w)+' px');}
    return err;})()`));
  }
  A.deepEqual(forme,[],'una forma per tipo, quella dell’app, e niente sovrapposizioni');
  /* «Stile» nella barra apre una bolla: ha lo stesso chevron degli altri menu. E nei bottoni-menu il
     testo lascia al chevron i 16 px del rientro condiviso. */
  const bottoniMenu=[];
  for(const sez of ['tabella','testo','bordi','colore']){await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="${sez}"]').click()`);await c.pausa(60);bottoniMenu.push(...await c.val(`(()=>{const RIF=(e=>{const s=getComputedStyle(e);return [s.backgroundImage,s.backgroundSize,s.backgroundPosition].join(' | ');})(document.getElementById('lessonSelect'));
    return [...document.querySelectorAll('.note-tabella-dialog .presenta-carattere>button[aria-haspopup],.note-tabella-dialog button.apre-menu')].filter(b=>b.getClientRects().length).map(b=>{const s=getComputedStyle(b);return (b.getAttribute('aria-label')||b.textContent.trim())+': '+([s.backgroundImage,s.backgroundSize,s.backgroundPosition].join(' | ')===RIF?'chevron':'SENZA chevron')+', '+s.paddingRight;});})()`));}
  A.deepEqual(bottoniMenu.filter(x=>!x.endsWith(': chevron, 16px')),[],'ogni bottone-menu del dialogo, «Stile» compreso, col chevron e lo spazio per lui: '+q(bottoniMenu));
  /* ⚠️ UN fondo per i campi bordati su cui si agisce (settima prova a mano, ADMIN): <select>, campi,
     bottoni-menu e campioni di colore hanno il fondo dei campi dell'app (--campo-fondo, = --bg), lo
     stesso di un campo delle Impostazioni. Prima nella stessa riga convivevano bianco e grigio. */
  const fondi=[];
  for(const sez of ['tabella','testo','bordi','colore']){await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="${sez}"]').click()`);await c.pausa(60);
   fondi.push(...await c.val(`(()=>{const RIF=getComputedStyle(document.querySelector('.set-body input[type=text]')).backgroundColor;
    return [...document.querySelectorAll('.note-tabella-opzioni :is(select,input[type=number],.presenta-carattere>.tbtn,.presenta-allineamento>.tbtn,.zaino-colore)')].filter(e=>e.getClientRects().length).map(e=>{const f=getComputedStyle(e).backgroundColor;return f===RIF?null:${q(sez)}+': '+(e.getAttribute('aria-label')||e.tagName)+' '+f+' invece di '+RIF;}).filter(Boolean);})()`));}
  A.deepEqual(fondi,[],'ogni campo bordato col fondo dei campi dell’app');
  // E quel chevron è l'icona dell'app: Lucide «chevron-down» col tratto di UiIcone, non un disegno a parte.
  const icona=await c.val(`(()=>{const v=decodeURIComponent(getComputedStyle(document.documentElement).getPropertyValue('--menu-chevron')),u=UiIcone.svg('chevron-down');return {path:/d=['"]m6 9 6 6 6-6['"]/.test(v)&&u.includes('d="m6 9 6 6 6-6"'),tratto:(v.match(/stroke-width=['"]([\d.]+)/)||[])[1]===(u.match(/stroke-width="([\d.]+)/)||[])[1],griglia:/viewBox=["']0 0 24 24["']/.test(v)};})()`);
  A.deepEqual(icona,{path:true,tratto:true,griglia:true},'il chevron dei menu è l’icona chevron-down di UiIcone');
  A.equal(new Set(misure.map(m=>m.split('|').slice(1).join('|'))).size,1,'il dialogo ha una misura sola: '+q(misure));
  await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Colonna 1"]');await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click()`);
  fs.writeFileSync('/private/tmp/zaino-tabella-colonne.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);
  const alte=await c.val(`[document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').getBoundingClientRect().height,(()=>{document.querySelector('.note-tabella-dialog [data-sezione="bordi"]').click();const h=document.querySelector('.note-tabella-dialog [aria-label="Bordi"]').getBoundingClientRect().height;document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click();return h;})()]`);
  A.equal(alte[0],alte[1],'4: le tendine sono alte come i campioni di colore');
  fs.writeFileSync('/private/tmp/zaino-tabella-colore.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  /* Il menu «Tabella»: trascinare il pallino di una riga la sposta col suo testo; Alt + frecce sul
     pallino di una colonna la sposta da tastiera. Gesti veri: mouse e tasti via CDP. */
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click()`);await wait(`!!document.querySelector('.note-tabella-celle .note-tabella-pallino')`);
  const righe=()=>c.val(`(()=>{const a=${aree},n=+getComputedStyle(document.querySelector('.note-tabella-celle')).gridTemplateColumns.split(' ').length-1;return [...a].filter((_,k)=>k%n===0).map(x=>x.value);})()`);
  /* ⚠️ Un testo diverso in ogni riga, e un pallino VISIBILE: con le righe vuote un trascinamento
     mancato dava lo stesso elenco e la prova passava; e il pallino dell'ultima riga, nella griglia
     che scorre, poteva stare fuori vista (il clic cadeva altrove). */
  await c.val(`(()=>{const g=document.querySelector('.note-tabella-celle');g.scrollTop=0;[...g.querySelectorAll('textarea[data-colonna="0"]')].forEach((x,k)=>{x.value='R'+k;x.dispatchEvent(new Event('input'));});})()`);
  const primaDrag=await righe();
  const pd=await c.val(`(()=>{const p=[...document.querySelectorAll('.note-tabella-pallino[data-asse="riga"]')],a=p[2].getBoundingClientRect(),b=p[1].getBoundingClientRect();return {x:a.left+a.width/2,y:a.top+a.height/2,ty:b.top+b.height/2};})()`);
  await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:pd.x,y:pd.y});await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x:pd.x,y:pd.y,button:'left',buttons:1,clickCount:1});
  for(let k=1;k<=8;k++){await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:pd.x,y:pd.y+(pd.ty-pd.y)*k/8,button:'left',buttons:1});await c.pausa(30);}
  await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:pd.x,y:pd.ty,button:'left',buttons:0,clickCount:1});await c.pausa(150);
  const dopoDrag=await righe();
  A.deepEqual(dopoDrag,[primaDrag[0],primaDrag[2],primaDrag[1],...primaDrag.slice(3)],'trascinata, la terza riga diventa la seconda: '+q(dopoDrag));
  A.equal(await c.val(`document.querySelector('.note-tabella-pallino[aria-pressed="true"]').getAttribute('aria-label')`),'Riga 2','la riga spostata resta scelta');
  const intestazioni=()=>c.val(`[...${aree}].slice(0,2).map(x=>x.value)`),primaTasti=await intestazioni();
  await c.val(`document.querySelector('.note-tabella-pallino[aria-label="Colonna 1"]').focus()`);
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39,modifiers:1});await c.pausa(120);
  A.deepEqual(await intestazioni(),primaTasti.slice().reverse(),'Alt + → sposta la colonna da tastiera');
  A.equal(await c.val('document.activeElement.getAttribute("aria-label")'),'Colonna 2','e il fuoco segue il pallino');
  // Fondi e Separa sulla riga scelta: le celle diventano una sola, il testo resta tutto.
  await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Riga 3"]');await c.val(bott('Fondi')+'.click()');
  const fusa=await c.val(`(()=>{const a=[...document.querySelectorAll('.note-tabella-celle textarea[data-riga="2"]')];return {n:a.length,span:a[0].parentElement.style.gridColumn,testo:a[0].value};})()`);
  A(fusa.n===1&&/span 2/.test(fusa.span),'Fondi: la riga 3 è una cella sola: '+q(fusa));
  await c.val(bott('Separa')+'.click()');A.equal(await c.val(`document.querySelectorAll('.note-tabella-celle textarea[data-riga="2"]').length`),2,'Separa: di nuovo due celle');
  // «In basso» si vede: il testo sta in fondo alla sua cella.
  await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Riga 2"]');await allinea('Posizione nella cella','In basso');
  const basso=await c.val(`(()=>{const a=document.querySelector('.note-tabella-celle textarea[data-riga="1"][data-colonna="1"]'),b=a.parentElement.getBoundingClientRect(),r=a.getBoundingClientRect();return {sotto:b.bottom-r.bottom,sopra:r.top-b.top};})()`);
  A(basso.sotto<4&&basso.sopra>8,'«In basso» posa il testo in fondo alla cella: '+q(basso));
  // ⚠️ Con la colonna scelta dal suo numero l'allineamento vale SUBITO per tutta la colonna (prima solo la cella attiva).
  await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Colonna 1"]');await allinea('Allineamento del testo','Destra');
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-tabella-celle textarea[data-colonna="0"]')].map(x=>getComputedStyle(x).textAlign).filter((v,k,a)=>a.indexOf(v)===k)`),['right'],'tutta la colonna a destra, senza «Applica a» (la tabella era al centro: un valore nuovo)');
  A.equal(await c.val(`getComputedStyle(document.querySelector('.note-tabella-celle textarea[data-riga="1"][data-colonna="1"]')).textAlign`),'center','e il resto resta com’era');
  // Una cella fuori dalla colonna sostituisce la scelta. Le due icone mostrano i valori di quella cella.
  const cellaMisure='.note-tabella-celle textarea[data-riga="1"][data-colonna="1"]';
  await c.clicca(cellaMisure);
  await wait(`document.querySelector(${q(cellaMisure)})?.classList.contains('attiva')`);
  const sceltaCella=await c.val(`(()=>{const d=document.querySelector('.note-tabella-dialog[open]');
   return {celle:[...d.querySelectorAll('.note-tabella-cella.attiva textarea')].map(e=>e.getAttribute('aria-label')),
    pallini:d.querySelectorAll('.note-tabella-pallino[aria-pressed=true]').length,
    valori:[...d.querySelectorAll('.note-tabella-allineamenti select')].map(e=>e.value),
    titoletti:d.querySelectorAll('.note-tabella-allineamenti .note-tabella-titoletto').length};
  })()`);
  A.deepEqual(sceltaCella,{celle:['Riga 2 · Colonna 2'],pallini:0,valori:['center','end'],titoletti:0},'clic fuori dalla colonna: solo la cella è scelta e le icone ne mostrano l’allineamento');
  /* ⚠️ L'altezza minima (sesta tornata, 18 novembre): una riga di testo più 1 mm sopra e 1 sotto.
     Sotto, il campo lo dice (prima ignorava in silenzio, e sotto i 10 mm l'anteprima non cambiava);
     al minimo la riga è alta proprio così e il testo ci sta; un font più grande la alza, e lo dice. */
  await c.clicca('.note-tabella-dialog [data-sezione="tabella"]');
  const altezza=`document.querySelector('.note-tabella-dialog [aria-label="Altezza in millimetri"]')`,messaggio=`document.querySelector('.note-tabella-dialog>output').textContent`;
  A(!/\(/.test(await c.val(`[...document.querySelectorAll('.note-tabella-misura>span:first-child')].map(x=>x.textContent).join()`)),'le etichette senza l’unità fra parentesi');
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-tabella-misura .note-tabella-unita')].map(x=>x.textContent)`),['mm','%'],'l’unità dentro i campi');
  await c.val(`(()=>{const i=${altezza};i.value='5';i.dispatchEvent(new Event('input'));})()`);
  const troppoBassa=await c.val(`({msg:${messaggio},rosso:${altezza}.getAttribute('aria-invalid')})`);
  A.match(troppoBassa.msg,/troppo bassa: almeno [\d,]+ mm/,'5 mm: il dialogo dice il minimo');A.equal(troppoBassa.rosso,'true');
  const minimo=parseFloat(troppoBassa.msg.match(/almeno ([\d,]+)/)[1].replace(',','.'));A(minimo<10,'il minimo sta sotto i 10 mm: '+minimo);
  await c.val(`(()=>{const i=${altezza};i.value=${q(String(minimo))};i.dispatchEvent(new Event('input'));})()`);
  const giusta=await c.val(`(()=>{const a=document.querySelector('.note-tabella-celle textarea[data-riga="1"][data-colonna="1"]');return {msg:${messaggio},rosso:${altezza}.getAttribute('aria-invalid'),alta:a.parentElement.getBoundingClientRect().height,sta:a.scrollHeight<=a.clientHeight+1};})()`);
  A.equal(giusta.msg,'');A.equal(giusta.rosso,'false');A(Math.abs(giusta.alta-minimo*96/25.4)<=2.5,'al minimo la riga è alta proprio così: '+q(giusta)+' vs '+minimo*96/25.4);A(giusta.sta,'e il testo ci sta');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="testo"]').click();(()=>{const i=document.querySelector('.note-tabella-dialog [aria-label="Dimensione"]');i.value='40';i.dispatchEvent(new Event('change'));})()`);
  A.match(await c.val(messaggio),/Riga 2 alzata a [\d,]+ mm: col testo più grande/,'un font più grande alza la riga, e lo dice');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="tabella"]').click()`);A(+(await c.val(`${altezza}.value`))>minimo,'il campo mostra l’altezza nuova');
  fs.writeFileSync('/private/tmp/zaino-tabella-menu.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(bott('Annulla')+'.click()');await wait(`!document.querySelector('.note-tabella-dialog[open]')`);
  A.equal(await c.val('NOTES.mde.value()'),primaDialogo,'Annulla non tocca il file');
  /* ⚠️ Una tabella con un campo che questo codice non conosce (qui una `rotazione` di una ZAINO
     più recente: sul ramo del menu le altezze sono note) si RIFIUTA a schermo, col sorgente a vista, e non si perde: l'appunto si salva e la
     tabella resta com'era, byte per byte (ADMIN, 18 novembre). */
  const futura='\x60\x60\x60zaino-tabella\n{"version":2,"rows":[["A","B"],["1","2"]],"header":true,"style":{},"rotazione":90}\n\x60\x60\x60';
  file2=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Tabella di una ZAINO più recente'},'Prima.\\n\\n'+${q(futura)}+'\\n\\nDopo.');notesReload();noteOpen(r.file,NOTES);return r.file;})()`);
  await wait(`!!NOTES.cur&&NOTES.cur.file===${q(file2)}&&!!NOTES.mde`);
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);
  await wait(`[...document.querySelectorAll('#noteHost .editor-preview [role=alert]')].some(x=>x.textContent.includes('Tabella non leggibile'))`);
  const avviso=await c.val(`(()=>{const a=[...document.querySelectorAll('#noteHost .editor-preview [role=alert]')].find(x=>x.textContent.includes('Tabella non leggibile'));return {testo:a.textContent,sorgente:a.nextElementSibling?.tagName+'|'+a.nextElementSibling?.textContent.includes('rotazione'),tabelle:document.querySelectorAll('#noteHost .editor-preview .note-tabella').length};})()`);
  A.match(avviso.testo,/«rotazione».*ZAINO più recente/,'anteprima: dice il campo e che serve una ZAINO più recente');A.equal(avviso.sorgente,'PRE|true','col sorgente a vista');A.equal(avviso.tabelle,0,'e nessuna tabella monca');
  await c.val(`AppuntiA4.scegli(NOTES,'a4')`);await wait(`[...document.querySelectorAll('#noteHost .note-a4-paper')].some(p=>p.textContent.includes('Tabella non leggibile'))`);
  A.match(await c.val(`[...document.querySelectorAll('#noteHost .note-a4-paper')].map(p=>p.textContent).join(' ')`),/«rotazione».*ZAINO più recente/,'A4: lo stesso avviso sul foglio');
  await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);await wait(`!AppuntiA4.attiva(NOTES)&&!NOTES.mde.isPreviewActive()`);
  A(await c.val(`document.querySelector('#noteHost .CodeMirror').textContent.includes('"rotazione":90')`),'Scrittura in Markdown: il sorgente intatto a vista');
  // Si scrive altrove nell'appunto e si salva: la tabella resta com'era, byte per byte.
  await c.val(`(()=>{const cm=NOTES.mde.codemirror,u=cm.lastLine();cm.replaceRange('Dopo, cambiato.',{line:u,ch:0},{line:u,ch:cm.getLine(u).length});})()`);
  await c.val('noteSave(false,NOTES)');await wait('!NOTES.dirty');
  const suDisco=fs.readFileSync(path.join(require('../../lib/appunti').dir(vault,'biologia'),file2),'utf8');
  A(suDisco.includes(futura)&&suDisco.includes('Dopo, cambiato.'),'l’appunto si salva e la tabella sconosciuta resta intatta');
  fs.writeFileSync('/private/tmp/zaino-tabella-futura.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  console.log('✓ Tabelle: crea/modifica in anteprima, righe sopra/sotto, Colore, allineamenti nella scheda Testo (tabella, riga o colonna), selezione con un riquadro solo, senza colore, copia PRESENTA con stile, incolla, riapertura e PDF/DOCX reali; una tabella con un campo sconosciuto si rifiuta a schermo e resta intatta');
 }finally{
  await c.invia('Emulation.clearDeviceMetricsOverride',{});
  await c.val(`(()=>{if(window.__tabClip)Object.defineProperty(navigator,'clipboard',{configurable:true,value:window.__tabClip});document.querySelectorAll('.note-tabella-dialog').forEach(d=>d.close());if(NOTES.mde?.isPreviewActive())NOTES.mde.togglePreview();noteMolla();localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);
  if(doc){await c.val('ZainoPresenta.chiudi()');await c.val(`vault.presentazioni.comando({azione:'elimina',corso:'biologia',id:${q(doc)}})`);}
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);
  if(file2)require('../../lib/appunti').remove(vault,'biologia',file2);
  if(fs.existsSync(marker))fs.unlinkSync(marker);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
