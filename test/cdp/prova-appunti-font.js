'use strict';
/* Il font dell'appunto (prova a mano del 18 novembre): un bottone nella barra, la scelta salvata
   nell'intestazione, e il font che arriva dovunque: Scrittura in Markdown, anteprima, tabelle senza
   un font loro (anche nel dialogo), foglio A4, PDF e DOCX. Senza scelta: Atkinson Hyperlegible.
   Scegliere di nuovo il predefinito toglie la chiave. Nello split stretto il bottone sta dietro
   «Altri strumenti». */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{unzipSync,strFromU8}=require('fflate'),c=require('./cdp'),q=JSON.stringify,L=require('../../lib/appunti');
async function wait(s){for(let i=0;i<160;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+s);}
const primo=f=>f.split(',')[0].replace(/["']/g,'').trim();
(async()=>{
 await c.collega();await wait(`typeof AppuntiCarattere!=='undefined'&&zainoAttivo()==='biologia'`);const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),memoria:{...localStorage}})`),marker=path.join(path.dirname(vault),'dati/dialogo-salvataggio.json');let file;
 const suDisco=()=>fs.readFileSync(path.join(L.dir(vault,'biologia'),file),'utf8');
 const fontDi=sel=>c.val(`getComputedStyle(document.querySelector(${q(sel)})).fontFamily`);
 try{
  const tabella='\x60\x60\x60zaino-tabella\n{"version":1,"rows":[["Organulo","Funzione"],["Mitocondrio","ATP"]],"header":true,"style":{}}\n\x60\x60\x60';
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Font di prova'},'Una frase da leggere.\\n\\n'+${q(tabella)});notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait(`!!NOTES.cur&&NOTES.cur.file===${q(file)}&&!!NOTES.mde`);
  const originale=suDisco();A(!/\nfont:/.test(originale));
  // 1. Senza scelta: Atkinson Hyperlegible, il font dell'app, nella scrittura e nell'anteprima.
  A.equal(primo(await fontDi('#noteHost .CodeMirror')),'Atkinson Hyperlegible','Scrittura in Markdown: Atkinson Hyperlegible senza scelta');
  const b='#noteHost .editor-toolbar .ncb-carattere';
  A(await c.val(`!!document.querySelector('${b} svg[data-icona="type"]')&&document.querySelector('${b}').title.includes('Atkinson Hyperlegible')`),'il bottone nella barra, con la sua icona e il font in uso');
  // 2. Il menu: tutto il catalogo, ogni voce nel suo font, il segno sul font in uso.
  await c.clicca(b);await wait(`!!document.querySelector('.note-carattere-menu:popover-open')`);
  const voci=await c.val(`[...document.querySelectorAll('.note-carattere-menu [role=menuitemradio]')].map(v=>v.dataset.font+'|'+v.getAttribute('aria-checked')+'|'+(getComputedStyle(v).fontFamily.replace(/["']/g,'').replace(/,\\s*/g,',')===PresentaModello.CARATTERI[v.dataset.font].css.replace(/["']/g,'')))`);
  A.deepEqual(voci.map(v=>v.split('|')[0]),await c.val('Object.keys(PresentaModello.CARATTERI)'),'lo stesso catalogo delle tabelle e di PRESENTA');
  A.deepEqual(voci.filter(v=>v.includes('|true|')).map(v=>v.split('|')[0]),['atkinson'],'segnato il font in uso');A(voci.every(v=>v.endsWith('|true')),'famiglie con anteprima errata: '+voci.filter(v=>!v.endsWith('|true')).join(', '));
  A.deepEqual(await c.sceltaVisibile('.note-carattere-menu'),{chiaro:true,scuro:true},'la voce del font in uso si vede: il fondo della scelta, chiaro e scuro');
  /* ⚠️ Il menu è la lista dei font di PRESENTA e del dialogo delle tabelle (ZainoTipografia), non un
     vestito suo: le voci hanno le sue classi, e nessun foglio di stile ha regole «note-carattere». */
  const vestito=await c.val(`({voci:[...document.querySelectorAll('.note-carattere-menu [role=menuitemradio]')].every(v=>v.matches('.tbtn.presenta-font-opzione')&&!!v.querySelector('.presenta-font-esempio')),lista:!!document.querySelector('.note-carattere-menu.presenta-menu-caratteri>.presenta-lista-caratteri'),
    proprie:[...document.styleSheets].flatMap(f=>{try{return [...f.cssRules];}catch(e){return [];}}).map(r=>r.selectorText||'').filter(t=>t.includes('note-carattere'))})`);
  A.deepEqual(vestito,{voci:true,lista:true,proprie:[]},'il menu del font è il componente dell’app, senza CSS suo');
  fs.writeFileSync('/private/tmp/zaino-font-menu.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.clicca('.note-carattere-menu [data-font="georgia"]');
  await wait(`document.getElementById('noteHost').dataset.fontAppunto==='georgia'&&!NOTES.dirty`);await wait(`!NOTES.salvataggioInCorso`);
  for(let i=0;i<40&&!suDisco().includes('font: "georgia"');i++)await c.pausa(100);
  A(suDisco().includes('\nfont: "georgia"\n'),'la scelta è nell’intestazione del file');
  A.equal(suDisco().split('---\n\n')[1],originale.split('---\n\n')[1],'il testo non si tocca');
  // 3. Dovunque: scrittura, anteprima, tabella senza font suo.
  A.equal(primo(await fontDi('#noteHost .CodeMirror')),'Georgia','Scrittura in Markdown in Georgia');
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);await wait(`!!document.querySelector('#noteHost .editor-preview .note-tabella')`);
  A.equal(primo(await fontDi('#noteHost .editor-preview p')),'Georgia','anteprima in Georgia');A.equal(primo(await fontDi('#noteHost .editor-preview .note-tabella td')),'Georgia','la tabella senza font suo prende quello dell’appunto');
  await c.val(`document.querySelector('#noteHost .note-tabella td').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
  await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="testo"]').click()`);
  A.equal(await c.val(`document.querySelector('.note-tabella-dialog .presenta-carattere .tbtn').textContent`),'Georgia','il dialogo propone il font dell’appunto');
  A.equal(primo(await fontDi('.note-tabella-celle textarea')),'Georgia','e le celle lo mostrano');
  await c.val(`document.querySelector('.note-tabella-dialog .note-tabella-bar [aria-label="Annulla"]').click()`);await wait(`!document.querySelector('.note-tabella-dialog[open]')`);
  // 4. Foglio A4, PDF e DOCX.
  await c.val(`AppuntiA4.scegli(NOTES,'a4')`);await wait(`!!document.querySelector('#noteHost .note-a4-paper .note-a4-flow p')`);
  A.equal(primo(await fontDi('#noteHost .note-a4-paper .note-a4-flow p')),'Georgia','il foglio A4 in Georgia');
  fs.writeFileSync('/private/tmp/zaino-font-a4.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);
  const pdf='/private/tmp/zaino-font-prova.pdf';fs.writeFileSync(marker,JSON.stringify({filePath:pdf}));A.equal(await c.val(`salvaPdf('appunto',NOTES)`),pdf);
  A(fs.readFileSync(pdf).toString('latin1').includes('Georgia'),'il PDF ha Georgia fra i suoi font');
  A.equal((await c.val('documentoAppuntoDocx(NOTES)')).font,'Georgia','il DOCX prende il font dell’appunto');
  const docx='/private/tmp/zaino-font-prova.docx';fs.writeFileSync(marker,JSON.stringify({filePath:docx}));A.equal(await c.val('salvaDocx(NOTES)'),docx);
  const zip=unzipSync(fs.readFileSync(docx));A(strFromU8(zip['word/styles.xml']).includes('w:ascii="Georgia"'),'Word: il font del documento è Georgia');
  const corpo=strFromU8(zip['word/document.xml']);A(corpo.includes('w:ascii="Georgia"')&&!corpo.includes('Helvetica'),'e la tabella senza font suo è in Georgia anche in Word');
  // Scrittura visuale: la superficie prende lo stesso font (visuale.css legge --font-documento).
  await c.val(`AppuntiVisuale.imposta(true);AppuntiA4.scegli(NOTES,'scrittura')`);await wait(`!!document.querySelector('#noteHost .zv-doc p')`);
  A.equal(primo(await fontDi('#noteHost .zv-doc p')),'Georgia','Scrittura visuale in Georgia');
  await c.val('AppuntiVisuale.imposta(false)');await c.pausa(150);
  // 5. Il predefinito toglie la chiave: il file torna quello di prima, salvo la data.
  await c.clicca(b);await wait(`!!document.querySelector('.note-carattere-menu:popover-open')`);await c.clicca('.note-carattere-menu [data-font="atkinson"]');
  for(let i=0;i<40&&suDisco().includes('\nfont:');i++)await c.pausa(100);
  A(!suDisco().includes('\nfont:'),'scelto il predefinito, la chiave non c’è più');A.equal(suDisco().replace(/modificato: "[^"]*"/,''),originale.replace(/modificato: "[^"]*"/,''),'e il file è quello di prima');
  A.equal(primo(await fontDi('#noteHost .CodeMirror')),'Atkinson Hyperlegible');
  // 6. Nello split stretto (sotto 480 px) il bottone sta dietro «Altri strumenti», come gli altri secondari.
  await c.val(`bancoForma('due-col');bancoAssegna('A','fonte');bancoAssegna('C','appunti');BANCO.stato.col=1-420/document.getElementById('banco').getBoundingClientRect().width;bancoDisegna()`);await c.pausa(200);
  await wait(`!!document.querySelector('#noteHost .ncb-more')?.getClientRects().length`);
  A.equal(await c.val(`document.querySelector('${b}').getClientRects().length`),0,'stretto: il bottone è nascosto');
  await c.clicca('#noteHost .ncb-more');A(await c.val(`document.querySelector('${b}').getClientRects().length>0`),'«Altri strumenti» lo mostra');await c.clicca('#noteHost .ncb-more');
  console.log('✓ Font dell’appunto: bottone nella barra (dietro «Altri strumenti» nello stretto), Atkinson Hyperlegible senza scelta, Georgia in scrittura, anteprima, tabella e suo dialogo, A4, PDF e DOCX; il predefinito toglie la chiave');
 }finally{
  await c.val(`(()=>{document.querySelectorAll('.note-tabella-dialog').forEach(d=>d.close());document.querySelectorAll('.note-carattere-menu').forEach(m=>m.remove());if(NOTES.mde?.isPreviewActive())NOTES.mde.togglePreview();if(AppuntiA4.attiva(NOTES))AppuntiA4.scegli(NOTES,'scrittura');AppuntiVisuale.imposta(false);noteMolla();localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);
  if(file)L.remove(vault,'biologia',file);
  if(fs.existsSync(marker))fs.unlinkSync(marker);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
