'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{unzipSync,strFromU8}=require('fflate'),c=require('./cdp'),q=JSON.stringify;
async function wait(s){for(let i=0;i<160;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+s);}
async function click(nome){const s=(nome==='Copia oggetto'?'.presenta-bubble':'#presentaPane')+' [aria-label='+q(nome)+']';await wait(`!!document.querySelector(${q(s)})&&!document.querySelector(${q(s)}).disabled`);await c.val(`document.querySelector(${q(s)}).scrollIntoView({block:'center'})`);await c.clicca(s);await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');}
(async()=>{
 await c.collega();await wait(`typeof AppuntiTabelleUI!=='undefined'&&zainoAttivo()==='biologia'`);const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),memoria:{...localStorage}})`);let file2;const marker=path.join(path.dirname(vault),'dati/dialogo-salvataggio.json');let file,doc;
 try{
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Tabelle di prova'},'Prima della tabella.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait('!!NOTES.cur&&!!NOTES.mde');
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  const centro=await c.val(`(()=>{const d=document.querySelector('.note-tabella-dialog'),r=d.getBoundingClientRect();return {dx:Math.abs((r.left+r.right)/2-innerWidth/2),dy:Math.abs((r.top+r.bottom)/2-innerHeight/2),barra:d.firstElementChild.textContent,tabs:[...d.querySelectorAll('[role=tab]')].map(e=>e.textContent),tooltip:d.querySelector('textarea').title};})()`);A(centro.dx<2&&centro.dy<2,JSON.stringify(centro));A(centro.barra.includes('+ Riga')&&centro.barra.includes('Stile'));A.deepEqual(centro.tabs,['Testo','Bordi','Colore','Allineamenti','Colonne']);A(centro.tooltip.includes('Markdown'));
  await c.val(`[...document.querySelectorAll('.note-tabella-bar button')].find(b=>b.textContent==='Stile').click()`);await wait(`!!document.querySelector('.note-tabella-presets:popover-open')`);
  await c.clicca('.note-tabella-presets [aria-label="Leggibile"]');
  A.equal(await c.val('document.querySelectorAll(".note-tabella-dialog").length'),1,'il campione di stile non apre un secondo editor');await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Font"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog .presenta-lista-caratteri')`);
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-dialog .presenta-font-opzione').length`),await c.val('Object.keys(PresentaModello.CARATTERI).length'));
  await c.clicca('.note-tabella-dialog [aria-label="Atkinson Hyperlegible Next"]');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="bordi"]').click();(()=>{const s=document.querySelector('.note-tabella-dialog [aria-label="Bordi"]');s.value='grid';s.dispatchEvent(new Event('change'));const w=document.querySelector('.note-tabella-dialog [aria-label="Spessore"]');w.value=2;w.dispatchEvent(new Event('change'));})()`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="testo"]').click()`);
  await c.invia('Emulation.setDeviceMetricsOverride',{width:800,height:650,deviceScaleFactor:1,mobile:false});const stretta=await c.val(`(()=>{const d=document.querySelector('.note-tabella-dialog'),r=d.getBoundingClientRect();return {dx:Math.abs((r.left+r.right)/2-innerWidth/2),dy:Math.abs((r.top+r.bottom)/2-innerHeight/2),larga:d.scrollWidth>d.clientWidth,alto:r.top,basso:r.bottom<=innerHeight};})()`);A(stretta.dx<2&&stretta.dy<2&&!stretta.larga&&stretta.alto>=0&&stretta.basso,JSON.stringify(stretta));await c.invia('Emulation.clearDeviceMetricsOverride',{});
  fs.writeFileSync('/private/tmp/zaino-tabella-editor.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`(()=>{const x=document.querySelector('.note-tabella-celle textarea');x.value='Intestazione modificata';x.dispatchEvent(new Event('input'));[...document.querySelectorAll('.note-tabella-dialog button')].find(x=>x.textContent==='Applica').click();})()`);
  A((await c.val('NOTES.mde.value()')).includes('Intestazione modificata'));
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);await wait(`!!document.querySelector('#noteHost .note-tabella')`);
  await c.val(`document.querySelector('#noteHost .note-tabella td').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  await c.val(`[...document.querySelectorAll('.note-tabella-dialog button')].find(x=>x.textContent==='+ Riga sotto').click();[...document.querySelectorAll('.note-tabella-dialog button')].find(x=>x.textContent==='Applica').click()`);
  await wait(`document.querySelectorAll('#noteHost .note-tabella tr').length===4`);
  /* Versione 2 dal dialogo: colore della cella attiva dalla tavolozza, copiato a tutta la riga,
     e larghezza di una colonna con l'altra che si adatta. Il file diventa versione 2; anteprima
     e DOCX (più sotto) devono mostrarlo. */
  await c.val(`document.querySelector('#noteHost .note-tabella td').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  await c.val(`document.querySelectorAll('.note-tabella-celle textarea')[2].focus();document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);
  await wait(`!!document.querySelector('.note-tabella-cella-attiva')`);
  A.match(await c.val(`document.querySelector('.note-tabella-cella-attiva strong').textContent`),/riga 2, colonna 1/);
  await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog [data-colore="#000000"]')`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-colore="#000000"]').click()`);
  await wait(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[2]).backgroundColor==='rgb(0, 0, 0)'`);
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[2]).color`),'rgb(255, 255, 255)','su un fondo scuro il testo diventa il bianco della tavolozza, da solo');
  A.match(await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Testo della cella"]').textContent`),/white|Bianco/i,'il testo automatico ha un nome della tavolozza, non «≈ zinc-50»');
  await c.val(`[...document.querySelectorAll('.note-tabella-dialog button')].find(x=>x.textContent==='Uguale a tutta la riga').click()`);
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[3]).backgroundColor`),'rgb(0, 0, 0)','tutta la riga');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colonne"]').click();(()=>{const x=document.querySelector('.note-tabella-dialog [aria-label="Larghezza della colonna 1 in percentuale"]');x.value='30';x.dispatchEvent(new Event('change'));})()`);
  await wait(`document.querySelector('.note-tabella-dialog [aria-label="Larghezza della colonna 2 in percentuale"]').value==='70'`);
  await c.val(`(()=>{document.querySelectorAll('.note-tabella-celle textarea')[3].focus();const x=document.querySelector('.note-tabella-dialog [aria-label="Allinea colonna"]');x.value='right';x.dispatchEvent(new Event('change'));})()`);
  await wait(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[3]).textAlign==='right'`);
  await c.val(`document.querySelectorAll('.note-tabella-celle textarea')[2].focus();document.querySelector('.note-tabella-dialog [data-sezione="allineamenti"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog [aria-label="Orizzontale"]')`);
  await c.val(`(()=>{const x=document.querySelector('.note-tabella-dialog [aria-label="Orizzontale"]');x.value='center';x.dispatchEvent(new Event('change'));})()`);
  await wait(`getComputedStyle(document.querySelectorAll('.note-tabella-celle textarea')[2]).textAlign==='center'`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colonne"]').click()`);
  A.match(await c.val(`document.querySelector('.note-tabella-celle').style.gridTemplateColumns`),/30fr.*70fr/,'la griglia del dialogo mostra le proporzioni');
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);await wait(`!!document.querySelector('.note-tabella-cella-attiva')`);
  fs.writeFileSync('/private/tmp/zaino-tabella-v2.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`[...document.querySelectorAll('.note-tabella-dialog button')].find(x=>x.textContent==='Applica').click()`);
  await wait(`!document.querySelector('.note-tabella-dialog[open]')`);
  const v2=await c.val(`(()=>{const r=NOTES.mde.value().split('\\n'),i=r.indexOf('\x60\x60\x60zaino-tabella');return AppuntiTabelle.leggi(r,i).tabella;})()`);
  A.equal(v2.version,2);A.deepEqual(v2.widths,[30,70]);A.equal(v2.cells[1][0].background,'#000000');A.equal(v2.cells[1][0].color,'#ffffff');A.deepEqual(v2.aligns,[null,'right']);A.equal(v2.cells[1][0].align,'center');A.equal(v2.cells[1][1].background,'#000000');A.equal(v2.cells[0][0],null);
  await wait(`!!document.querySelector('#noteHost .note-tabella col')`);
  A.equal(await c.val(`document.querySelector('#noteHost .note-tabella col').style.width`),'30%');
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella tr')[1].querySelector('td')).backgroundColor`),'rgb(0, 0, 0)','l’anteprima mostra il colore della cella');
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella tr')[1].querySelectorAll('td')[1]).textAlign`),'right','l’anteprima allinea la colonna');
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella tr')[1].querySelector('td')).textAlign`),'center','e la cella vince sulla colonna');
  await c.val(`bancoAssegna('A','presenta')`);await wait(`!!document.querySelector('#presentaPane [aria-label=Documento]')`);await click('Documento');await click('Nuova presentazione');await wait(`document.querySelector('#uiModal[open]')`);await c.val(`document.getElementById('umInput').value='Tabella da copiare';document.getElementById('umOk').click()`);await wait('!!ZainoPresenta.documento');doc=await c.val('ZainoPresenta.documento.id');
  await click('Inserisci');await click('Aggiungi tabella');await c.clicca('.presenta-tabella-dialog [aria-label="Applica tabella"]');
  await c.val(`(()=>{const d=ZainoPresenta.documento,s=d.stacks[0].slides[0],b=s.blocks.find(b=>b.type==='table');ZainoPresenta.modifica({tipo:'blocco',slideId:s.id,blockId:b.id,block:{...b,table:[['Corpo','Valore'],['**Terra**','12']],style:{...b.style,color:'#123456',fontFamily:'georgia',fontSize:24,align:'center',italic:true}}});window.__tabClip=navigator.clipboard;Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__tabCopia=t;}}});})()`);
  await wait(`!document.querySelector('#presentaPane [aria-label="Comandi dell’oggetto"]').disabled`);await c.val(`document.querySelector('#presentaPane [aria-label="Comandi dell’oggetto"]').focus()`);await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'c',code:'KeyC',modifiers:4,windowsVirtualKeyCode:67});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'c',code:'KeyC',modifiers:4,windowsVirtualKeyCode:67});await wait('!!window.__tabCopia');
  const copied=await c.val('AppuntiTabelle.leggi(window.__tabCopia.split("\\n")).tabella');A.equal(copied.style.color,'#123456');A.equal(copied.style.font,'Georgia,"Times New Roman",serif');A.equal(copied.style.size,24);
  await c.val(`bancoAssegna('A','appunti');(()=>{const d=new DataTransfer();d.setData('text/plain',window.__tabCopia);document.querySelector('#noteHost .editor-preview').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));})()`);
  await wait(`document.querySelectorAll('#noteHost .note-tabella').length===2`);
  A.equal(await c.val(`getComputedStyle(document.querySelectorAll('#noteHost .note-tabella')[1].querySelector('td')).textAlign`),'center');
  const exporte=await c.val('documentoAppuntoDocx(NOTES)');A(JSON.stringify(exporte).includes('123456'));
  const dest='/private/tmp/zaino-tabelle-prova.docx';fs.writeFileSync(marker,JSON.stringify({filePath:dest}));A.equal(await c.val('salvaDocx(NOTES)'),dest);
  const zip=unzipSync(fs.readFileSync(dest)),xml=strFromU8(zip['word/document.xml']);A(xml.includes('123456'));A(xml.includes('Atkinson Hyperlegible Next'));A(xml.includes('w:sz="12"'),'bordi 2px conservati');A(xml.includes('Georgia'));A(xml.includes('<w:gridCol w:w="2891"/>')&&xml.includes('<w:gridCol w:w="6747"/>'),'colonne di Word al 30 e al 70%');A(/w:fill="000000"/.test(xml),'la cella nera arriva in Word');A(xml.includes('w:val="center"'));A(xml.includes('Terra'));A(xml.includes('<w:tbl>'));A(xml.includes('w:val="36"'),'dimensione 24px → 18pt');
  fs.writeFileSync(marker,JSON.stringify({filePath:'/private/tmp/zaino-tabelle-prova.pdf'}));A.equal(await c.val(`salvaPdf('appunto',NOTES)`),'/private/tmp/zaino-tabelle-prova.pdf');
  const raw=await c.val('NOTES.mde.value()');await c.val('noteSave(false,NOTES)');await wait('!NOTES.dirty');await c.val(`noteOpen(${q(file)},NOTES)`);await wait(`NOTES.mde.value().trim()===${q(raw.trim())}`);
  /* Le correzioni chieste provando il dialogo (17 novembre), in un dialogo a parte che si chiude
     con Annulla: il file non cambia. Gesti per nome di bottone, come li legge l'utente. */
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);await wait(`!!document.querySelector('#noteHost .note-tabella td')`);
  const primaDialogo=await c.val('NOTES.mde.value()');
  await c.val(`document.querySelector('#noteHost .note-tabella td').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  const bott=n=>`[...document.querySelectorAll('.note-tabella-dialog button')].find(x=>x.textContent===${q(n)})`,aree=`document.querySelectorAll('.note-tabella-celle textarea')`;
  for(const n of ['+ Riga sopra','+ Riga sotto','+ Colonna a sinistra','+ Colonna a destra'])A(await c.val('!!'+bott(n)),'il bottone dice dove aggiunge: '+n);
  // 3. «+ Riga sopra» mette la riga nuova SOPRA la cella attiva, e la riga nuova diventa attiva.
  /* ⚠️ Un clic vero, non .focus(): se la finestra di prova non ha il fuoco (un'altra campagna
     l'ha appena chiusa), .focus() non manda l'evento e la cella attiva resta quella di prima. */
  await c.clicca('.note-tabella-celle label:nth-child(3) textarea');
  const prima3=await c.val(`(()=>{const a=${aree};return {n:a.length,v:a[2].value,attiva:document.activeElement===a[2]};})()`);A(prima3.attiva,'il clic attiva la terza casella');
  await c.val(bott('+ Riga sopra')+'.click()');
  const dopo3=await c.val(`(()=>{const a=${aree};return {n:a.length,attiva:document.activeElement.dataset.riga,vuota:a[2].value,giu:a[4].value};})()`);
  A.deepEqual(dopo3,{n:prima3.n+2,attiva:'1',vuota:'',giu:prima3.v},'riga sopra: '+q(dopo3));
  // 6. Niente «Togli colore»: si toglie col campione «Senza colore» della tavolozza.
  await c.val(`${aree}[4].focus();document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);await wait(`!!document.querySelector('.note-tabella-cella-attiva')`);
  A.equal(await c.val('!!'+bott('Togli colore')),false,'il bottone «Togli colore» non c’è più');
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-tabella-cella-attiva .presenta-campo>span')].map(x=>x.textContent)`),['Testo','Sfondo'],'7: un solo Testo e un solo Sfondo, niente «Fondo»');
  A.equal(await c.val(`getComputedStyle(${aree}[4]).backgroundColor`),'rgb(0, 0, 0)','la cella nera di prima');
  await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').click()`);await wait(`!!document.querySelector('.zaino-palette-azioni [data-colore="none"]')`);
  const senza=await c.val(`(()=>{const b=document.querySelector('.zaino-palette-azioni [data-colore="none"]');return {testo:b.textContent,riga:getComputedStyle(b,'::before').backgroundImage};})()`);
  A(senza.testo==='Senza colore'&&/linear-gradient/.test(senza.riga)&&/220, 38, 38/.test(senza.riga),'il campione «Senza colore» è bianco con la diagonale rossa: '+q(senza));
  fs.writeFileSync('/private/tmp/zaino-tabella-senza-colore.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`document.querySelector('.zaino-palette-azioni [data-colore="none"]').click()`);
  await wait(`getComputedStyle(${aree}[4]).backgroundColor!=='rgb(0, 0, 0)'`);
  A.notEqual(await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').value`),'#000000','il campione mostra il colore che la cella ha adesso (quello della tabella), non più il nero');
  /* ⚠️ Il bianco automatico non resta appiccicato: era bianco sul nero, e «Senza colore» lo toglie;
     di nuovo nero (bianco da solo), poi un fondo chiaro della tavolozza: il bianco se ne va ancora. */
  const testoCella=()=>c.val(`document.querySelector('.note-tabella-dialog [aria-label="Testo della cella"]').value`);
  A.notEqual(await testoCella(),'#ffffff','«Senza colore» porta via anche il testo bianco messo da solo');
  const sceglie=async sel=>{await c.val(`document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').click()`);await wait(`!!document.querySelector('.zaino-palette button[data-colore]')`);await c.val(sel+'.click()');};
  await sceglie(`document.querySelector('.zaino-palette-azioni [data-colore="#000000"]')`);await wait(`getComputedStyle(${aree}[4]).backgroundColor==='rgb(0, 0, 0)'`);
  A.equal(await testoCella(),'#ffffff','sul nero il testo diventa bianco da solo');
  await sceglie(`[...document.querySelectorAll('.zaino-palette .zaino-tailwind button[data-colore], .zaino-palette button[data-colore^="#"]')].filter(b=>b.dataset.colore!=='#ffffff').sort((x,y)=>AppuntiTabelle.contrasto(y.dataset.colore,'#000000')-AppuntiTabelle.contrasto(x.dataset.colore,'#000000'))[0]`);
  await wait(`getComputedStyle(${aree}[4]).backgroundColor!=='rgb(0, 0, 0)'`);
  A.notEqual(await testoCella(),'#ffffff','su un fondo chiaro il bianco automatico se ne va');
  A.notEqual(await c.val(`getComputedStyle(${aree}[4]).color`),'rgb(255, 255, 255)','e la casella non scrive bianco su chiaro');
  // 7. I colori dell'intestazione solo quando si lavora sull'intestazione.
  A(await c.val('!!'+bott('Uguale a tutta la tabella')),'nel corpo: tutta la tabella');
  await c.val(`${aree}[0].focus()`);await wait(`!!${bott('Uguale a tutta l’intestazione')}`);
  A.equal(await c.val('!!'+bott('Uguale a tutta la tabella')),false,'nell’intestazione il comando dice «intestazione»');
  // 1. Gli allineamenti in una sezione loro, con riga e colonna dalla cella attiva.
  await c.val(`${aree}[4].focus();document.querySelector('.note-tabella-dialog [data-sezione="allineamenti"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog [aria-label="Verticale"]')`);
  await c.val(`(()=>{const x=document.querySelector('.note-tabella-dialog [aria-label="Orizzontale"]');x.value='right';x.dispatchEvent(new Event('change'));})()`);
  await c.val(bott('Uguale a tutta la riga')+'.click()');
  A.equal(await c.val(`getComputedStyle(${aree}[5]).textAlign`),'right','uguale a tutta la riga');
  // 4. Le tendine alte come i campioni di colore e scritte normali.
  const tendina=await c.val(`(()=>{const s=getComputedStyle(document.querySelector('.note-tabella-dialog [aria-label="Orizzontale"]'));return {h:s.height,t:s.textTransform,w:parseFloat(s.width)};})()`);
  A(tendina.t==='none'&&tendina.w<250,'tendina: '+q(tendina));
  fs.writeFileSync('/private/tmp/zaino-tabella-allineamenti.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  // 2 e 5. Un solo «Allinea colonna»; la nota di «Colonne uguali» sulla riga del bottone.
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colonne"]').click()`);await wait(`!!document.querySelector('.note-tabella-dialog [aria-label="Allinea colonna"]')`);
  A.equal(await c.val(`document.querySelectorAll('.note-tabella-dialog select[aria-label^="Allinea colonna"]').length`),1,'un solo comando per allineare la colonna');
  const nota=await c.val(`(()=>{const b=${bott('Colonne uguali')}.getBoundingClientRect(),n=document.querySelector('.note-tabella-uguali .note-tabella-nota').getBoundingClientRect();return Math.abs((b.top+b.bottom)/2-(n.top+n.bottom)/2);})()`);
  A(nota<2,'la nota è sulla riga del bottone: scarto '+nota);
  fs.writeFileSync('/private/tmp/zaino-tabella-colonne.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click()`);
  const alte=await c.val(`[document.querySelector('.note-tabella-dialog [aria-label="Sfondo della cella"]').getBoundingClientRect().height,(()=>{document.querySelector('.note-tabella-dialog [data-sezione="bordi"]').click();const h=document.querySelector('.note-tabella-dialog [aria-label="Bordi"]').getBoundingClientRect().height;document.querySelector('.note-tabella-dialog [data-sezione="colore"]').click();return h;})()]`);
  A.equal(alte[0],alte[1],'4: le tendine sono alte come i campioni di colore');
  fs.writeFileSync('/private/tmp/zaino-tabella-colore.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(bott('Annulla')+'.click()');await wait(`!document.querySelector('.note-tabella-dialog[open]')`);
  A.equal(await c.val('NOTES.mde.value()'),primaDialogo,'Annulla non tocca il file');
  /* ⚠️ Una tabella con un campo che questo codice non conosce (qui le altezze di una ZAINO più
     recente) si RIFIUTA a schermo, col sorgente a vista, e non si perde: l'appunto si salva e la
     tabella resta com'era, byte per byte (ADMIN, 18 novembre). */
  const futura='\x60\x60\x60zaino-tabella\n{"version":2,"rows":[["A","B"],["1","2"]],"header":true,"style":{},"heights":[null,12]}\n\x60\x60\x60';
  file2=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Tabella di una ZAINO più recente'},'Prima.\\n\\n'+${q(futura)}+'\\n\\nDopo.');notesReload();noteOpen(r.file,NOTES);return r.file;})()`);
  await wait(`!!NOTES.cur&&NOTES.cur.file===${q(file2)}&&!!NOTES.mde`);
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);
  await wait(`[...document.querySelectorAll('#noteHost .editor-preview [role=alert]')].some(x=>x.textContent.includes('Tabella non leggibile'))`);
  const avviso=await c.val(`(()=>{const a=[...document.querySelectorAll('#noteHost .editor-preview [role=alert]')].find(x=>x.textContent.includes('Tabella non leggibile'));return {testo:a.textContent,sorgente:a.nextElementSibling?.tagName+'|'+a.nextElementSibling?.textContent.includes('heights'),tabelle:document.querySelectorAll('#noteHost .editor-preview .note-tabella').length};})()`);
  A.match(avviso.testo,/«heights».*ZAINO più recente/,'anteprima: dice il campo e che serve una ZAINO più recente');A.equal(avviso.sorgente,'PRE|true','col sorgente a vista');A.equal(avviso.tabelle,0,'e nessuna tabella monca');
  await c.val(`AppuntiA4.scegli(NOTES,'a4')`);await wait(`[...document.querySelectorAll('#noteHost .note-a4-paper')].some(p=>p.textContent.includes('Tabella non leggibile'))`);
  A.match(await c.val(`[...document.querySelectorAll('#noteHost .note-a4-paper')].map(p=>p.textContent).join(' ')`),/«heights».*ZAINO più recente/,'A4: lo stesso avviso sul foglio');
  await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);await wait(`!AppuntiA4.attiva(NOTES)&&!NOTES.mde.isPreviewActive()`);
  A(await c.val(`document.querySelector('#noteHost .CodeMirror').textContent.includes('"heights":[null,12]')`),'Scrittura in Markdown: il sorgente intatto a vista');
  // Si scrive altrove nell'appunto e si salva: la tabella resta com'era, byte per byte.
  await c.val(`(()=>{const cm=NOTES.mde.codemirror,u=cm.lastLine();cm.replaceRange('Dopo, cambiato.',{line:u,ch:0},{line:u,ch:cm.getLine(u).length});})()`);
  await c.val('noteSave(false,NOTES)');await wait('!NOTES.dirty');
  const suDisco=fs.readFileSync(path.join(require('../../lib/appunti').dir(vault,'biologia'),file2),'utf8');
  A(suDisco.includes(futura)&&suDisco.includes('Dopo, cambiato.'),'l’appunto si salva e la tabella sconosciuta resta intatta');
  fs.writeFileSync('/private/tmp/zaino-tabella-futura.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  console.log('✓ Tabelle: crea/modifica in anteprima, righe sopra/sotto, sezioni Colore e Allineamenti, senza colore, copia PRESENTA con stile, incolla, riapertura e PDF/DOCX reali; una tabella con un campo sconosciuto si rifiuta a schermo e resta intatta');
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
