'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{unzipSync,strFromU8}=require('fflate'),c=require('./cdp'),q=JSON.stringify;
async function wait(expr){for(let i=0;i<200;i++){if(await c.val(expr))return;await c.pausa(100);}throw Error('Attesa: '+expr+' '+JSON.stringify(await c.val(`({errore:document.querySelector('.note-disegno-dialog output')?.textContent,md:NOTES.mde?.value(),figure:[...document.querySelectorAll('#noteHost .note-visual')].map(e=>({testo:e.outerHTML.slice(0,400),parent:e.parentElement.className})),preview:NOTES.mde?.isPreviewActive()})`)));}
(async()=>{
 await c.collega();await wait(`typeof AppuntiFigureUI!=='undefined'&&zainoAttivo()==='biologia'`);const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();const prima=await c.val('({banco:bancoStato(),memoria:{...localStorage}})');let file;
 const marker=path.join(path.dirname(vault),'dati/dialogo-salvataggio.json');
 try{
  file=await c.val(`(()=>{const n=notesApi().save('biologia',null,{title:'Disegni modificabili'},'Testo prima.\\n\\nTesto che deve restare leggibile sotto la figura.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(n.file,NOTES);return n.file;})()`);
  await wait('!!NOTES.mde&&!!NOTES.cur');await c.val(`(async()=>{await LavagnaUI.carica();window.__montaDisegno=LimEditor.monta;LimEditor.monta=(...args)=>{const r=__montaDisegno(...args);window.__disegnoAppunto=r;return r;};AppuntiFigureUI.disegno(NOTES);})()`);
  await wait(`!!window.__disegnoAppunto?.api&&!document.querySelector('.note-disegno-dialog .tbar button:last-child').disabled`);
  await c.val(`__disegnoAppunto.api.setActiveTool({type:'rectangle'})`);
  const punto=await c.val(`(()=>{const r=document.querySelector('.note-disegno-tela').getBoundingClientRect();return {x:r.left+r.width*.35,y:r.top+r.height*.4};})()`);
  await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',...punto,button:'left',buttons:1,clickCount:1});await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:punto.x+200,y:punto.y+100,button:'left',buttons:1});await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:punto.x+200,y:punto.y+100,button:'left',clickCount:1});await wait('__disegnoAppunto.api.getSceneElements().length===1');
  await c.clicca('.note-disegno-dialog .App-menu__left .active-color');await wait('ZainoPalette.aperta()');
  A(await c.val("!!document.querySelector('.note-disegno-dialog .zaino-palette:popover-open')"));
  await c.val("document.querySelector('.zaino-palette [aria-label=\"violet-500\"]').scrollIntoView({block:'nearest'})");await c.clicca('.zaino-palette [aria-label="violet-500"]');
  await wait("__disegnoAppunto.api.getSceneElements()[0].strokeColor==='#8b5cf6'");
  await c.val(`__disegnoAppunto.api.updateScene({elements:[...__disegnoAppunto.api.getSceneElements(),...LimEditor.converti([{type:'text',x:20,y:20,text:'Idea e collegamenti',fontSize:20,fontFamily:5}])],captureUpdate:LimEditor.CaptureUpdateAction.IMMEDIATELY})`);
  await c.val(`document.querySelector('.note-disegno-dialog .tbar button:last-child').click()`);await wait(`!document.querySelector('.note-disegno-dialog')`);
  const body=await c.val('NOTES.mde.value()'),id=/(_disegni\/[0-9a-f-]+\.svg)/.exec(body)[1];A(body.includes('zaino-figura'));
  const origine=fs.readFileSync(path.join(vault,'Zaini/biologia/APPUNTI',id));fs.writeFileSync('/private/tmp/zaino-disegno-originale.svg',origine);A(origine.toString().startsWith('<svg '));A(origine.toString().includes('#8b5cf6'),'colore Tailwind nel vettoriale esportato');A(origine.toString().includes('@font-face'));A(origine.toString().includes('data:font/woff2'));A(origine.toString().includes('Idea e collegamenti'));A(fs.readFileSync(path.join(vault,'Zaini/biologia/APPUNTI',id.replace(/\.svg$/,'.png'))).includes(Buffer.from('application/vnd.excalidraw+json')));
  await c.val(`if(!NOTES.mde.isPreviewActive())noteAlternaAnteprima(NOTES)`);await wait(`document.querySelector('#noteHost .note-visual img')?.naturalWidth>0`);
  await c.val(`document.querySelector('#noteHost .note-visual img').click()`);await wait(`!!document.querySelector('.note-figure-menu[open]')`);
  await c.val(`[...document.querySelectorAll('.note-figure-menu button')].find(b=>b.dataset.livello==='back').click()`);await wait(`!!document.querySelector('#noteHost .note-visual[data-layer=back]')`);
  await c.val(`document.querySelector('#noteHost .note-visual img').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`);await wait(`!!document.querySelector('.note-disegno-dialog')&&__disegnoAppunto?.api?.getSceneElements().length===2`);
  await c.val(`(()=>{const api=__disegnoAppunto.api,nuovo=LimEditor.converti([{type:'arrow',x:100,y:100,width:120,height:80,points:[[0,0],[120,80]]}]);api.updateScene({elements:[...api.getSceneElements(),...nuovo],captureUpdate:LimEditor.CaptureUpdateAction.IMMEDIATELY});document.querySelector('.note-disegno-dialog .tbar button:last-child').click();})()`);await wait(`!document.querySelector('.note-disegno-dialog')`);
  A.notEqual(await c.val('NOTES.mde.value()'),body);A(fs.readFileSync(path.join(vault,'Zaini/biologia/APPUNTI',id)).equals(origine),'versione originale conservata per Undo');
  await c.val(`document.querySelector('#noteHost .note-visual img').click()`);await wait(`!!document.querySelector('.note-figure-menu')`);
  A.equal(await c.val("document.querySelectorAll('.note-figure-menu [data-allineamento]').length"),0,'comandi di allineamento rimossi dal menu');
  await c.val(`document.querySelector('#noteHost .note-visual img').click();(()=>{const s=document.querySelector('.note-figure-menu input');s.value=45;s.dispatchEvent(new Event('change'));})()`);
  await wait(`NOTES.mde.value().includes('|45%')`);
  const primaDrag=await c.val('NOTES.mde.value()');
  await c.val(`document.querySelector('#noteHost .note-visual img').click();AppuntiFigureUI.posiziona(document.querySelector('#noteHost .note-visual img'))`);
  const drag=await c.val(`(()=>{const r=document.querySelector('.note-figure-posizione').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,target:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.outerHTML};})()`);
  await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x:drag.x,y:drag.y,button:'left',clickCount:1});await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:drag.x-45,y:drag.y+35,button:'left',buttons:1});await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:drag.x-45,y:drag.y+35,button:'left',clickCount:1});
  A(drag.target.includes('note-figure-posizione'),'maniglia raggiungibile col mouse');await wait(`!!document.querySelector('#noteHost .note-visual[data-libera="true"]')`);const dopoDrag=await c.val('NOTES.mde.value()');A.notEqual(dopoDrag,primaDrag);A(dopoDrag.includes('"x":'));
  await c.val('NOTES.mde.codemirror.undo();noteAnteprimaRidisegna(NOTES)');A.equal(await c.val('NOTES.mde.value()'),primaDrag,'un Undo annulla solo lo spostamento');await c.val('NOTES.mde.codemirror.redo();noteAnteprimaRidisegna(NOTES)');A.equal(await c.val('NOTES.mde.value()'),dopoDrag);
  const posizione=await c.val(`(()=>{const e=document.querySelector('#noteHost .note-visual');return {x:+e.dataset.x,y:+e.dataset.y,img:e.querySelector('img').getBoundingClientRect().toJSON()};})()`);A(posizione.x<55);A(posizione.y>0);A(Math.abs(posizione.img.left+posizione.img.width/2-(drag.x-45))<2);A(Math.abs(posizione.img.top+posizione.img.height/2-(drag.y+35))<2);
  // Il rilascio del drag sopprime il click nello stesso giro di eventi; il gesto successivo avviene dopo.
  await c.val('new Promise(r=>setTimeout(r,0))');
  await c.val(`document.querySelector('#noteHost .note-visual img').click();AppuntiFigureUI.posiziona(document.querySelector('#noteHost .note-visual img'))`);await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});await wait(`+document.querySelector('#noteHost .note-visual').dataset.x<${posizione.x}`);await c.val('AppuntiFigureUI.chiudi()');
  const dati=await c.val('documentoAppuntoDocx(NOTES)');A(JSON.stringify(dati).includes('"layer":"back"'));
  fs.writeFileSync(marker,JSON.stringify({filePath:'/private/tmp/zaino-disegni-prova.docx'}));A.equal(await c.val('salvaDocx(NOTES)'),'/private/tmp/zaino-disegni-prova.docx');
  const zip=unzipSync(fs.readFileSync('/private/tmp/zaino-disegni-prova.docx')),xml=strFromU8(zip['word/document.xml']);A(xml.includes('wp:anchor'));A(xml.includes('behindDoc="1"'));A(xml.includes('wp:posOffset'));A(!xml.includes('<wp:align>right</wp:align>'));A(Object.keys(zip).some(k=>k.endsWith('.svg')));A(Object.keys(zip).some(k=>k.endsWith('.png')));A(xml.includes('asvg:svgBlip'));
  fs.writeFileSync(marker,JSON.stringify({filePath:'/private/tmp/zaino-disegni-prova.pdf'}));A.equal(await c.val(`salvaPdf('appunto',NOTES)`),'/private/tmp/zaino-disegni-prova.pdf');
  // Stessi controlli anche su una foto dell'album.
  await c.val(`(()=>{const cv=document.createElement('canvas');cv.width=160;cv.height=100;cv.getContext('2d').fillRect(0,0,160,100);const r=vault.album.salva('biologia',{origine:'foto',materiale:'Figura di prova.png',dati:cv.toDataURL('image/png')});if(r.error)throw Error(r.error);noteInserisci('![Foto](album:'+r.voce.id+')',NOTES);})()`);await wait(`document.querySelectorAll('#noteHost .note-visual').length===2`);
  await c.val(`document.querySelectorAll('#noteHost .note-visual img')[1].click()`);await c.val(`[...document.querySelectorAll('.note-figure-menu button')].find(b=>b.dataset.livello==='front').click()`);await wait(`!!document.querySelector('#noteHost .note-visual[data-layer=front]')`);await c.val(`document.querySelector('.note-figure-menu [data-figura-applica]').click()`);
  const fotoDrag=await c.val(`(()=>{const img=document.querySelector('#noteHost .note-visual[data-layer=front] img'),r=img.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,target:document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.tagName};})()`);A.equal(fotoDrag.target,'IMG');
  await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x:fotoDrag.x,y:fotoDrag.y,button:'left',clickCount:1});await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:fotoDrag.x+25,y:fotoDrag.y+20,button:'left',buttons:1});await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:fotoDrag.x+25,y:fotoDrag.y+20,button:'left',clickCount:1});await wait(`!!document.querySelector('#noteHost .note-visual[data-layer=front][data-libera=true]')`);
  console.log('✓ Disegno Excalidraw: mouse reale, SVG con PNG modificabile, riapertura, freccia aggiunta, dimensioni/livelli, foto e PDF/DOCX');
 }finally{
  await c.val(`(()=>{document.querySelector('.note-disegno-dialog')?.close();AppuntiFigureUI.chiudi();if(window.__montaDisegno)LimEditor.monta=__montaDisegno;noteMolla();localStorage.clear();for(const[k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);if(fs.existsSync(marker))fs.unlinkSync(marker);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
