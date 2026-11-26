'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp'),q=JSON.stringify;
const pronto="!!document.querySelector('#noteHost .note-a4-paper')&&document.querySelector('#noteHost .note-a4').getAttribute('aria-busy')!=='true'",img='#noteHost .note-a4-figure img';
async function wait(e){for(let i=0;i<160;i++){if(await c.val(e))return;await c.pausa(70);}throw Error('Attesa: '+e);}
// CDP richiede anche button:left durante il drag per mantenere la cattura.
async function mouse(type,p,buttons=0){await c.invia('Input.dispatchMouseEvent',{type,...p,button:'left',buttons,clickCount:type==='mouseMoved'?0:1});}
async function key(key,modifiers=0){await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key,modifiers,windowsVirtualKeyCode:key==='Escape'?27:key==='ArrowRight'?39:90});}
const figura=()=>c.val("AppuntiFigure.leggi(NOTES.mde.value().split('\\n'),0)");
const box=()=>c.val(`AppuntiFigureUI.rettangolo(document.querySelector(${q(img)})).toJSON()`);
(async()=>{
 await c.collega();await wait("typeof AppuntiA4!=='undefined'&&zainoAttivo()==='biologia'");await c.partiPulito();const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'));const stato=await c.val('({banco:bancoStato(),attivo:BANCO.attivo,storage:{...localStorage}})'),marker=path.join(path.dirname(vault),'dati/dialogo-salvataggio.json');let file;
 try{
  file=await c.val("(()=>{const n=notesApi().save('biologia',null,{title:'Maniglie A4'},'Paragrafo da conservare.\\n\\nSecondo paragrafo.');notesReload();bancoForma('due-col');bancoAssegna('A','appunti');noteOpen(n.file,NOTES);AppuntiA4.scegli(NOTES,'a4');return n.file;})()");await wait(pronto);
  await c.val('AppuntiA4.pagina(NOTES,0,0)');await c.clicca('#noteHost [aria-label="Adatta il foglio al banco"]');
  await c.clicca('#noteHost .ncb-disegno');await wait("!!document.querySelector('#noteHost .note-annota-foglio svg')");await c.clicca('#noteHost [data-tool=freccia]');
  const r=await c.val("document.querySelector('#noteHost .note-annota-foglio svg').getBoundingClientRect().toJSON()"),a={x:r.x+r.width*.2,y:r.y+r.height*.1},b={x:r.x+r.width*.5,y:r.y+r.height*.2};
  await mouse('mousePressed',a,1);await mouse('mouseMoved',b,1);await mouse('mouseReleased',b);await c.clicca('.pdf-segni-bubble-head button');await c.clicca('#noteHost [data-applica-disegno]');await wait(pronto);await wait(`document.querySelector(${q(img)})?.naturalWidth>0`);
  await c.val(`AppuntiFigureUI.menu(document.querySelector(${q(img)}))`);
  A.equal(await c.val("document.querySelectorAll('.note-figure-posizione [data-ridimensiona]').length"),4,'quattro maniglie A4');
  A(await c.val("['figura-fra-paragrafi','figura-davanti','figura-dietro'].every(k=>!!document.querySelector('.note-figure-menu [data-livello] [data-icona='+k+']'))&&![...document.querySelectorAll('.note-figure-menu [data-livello]')].some(b=>b.textContent.trim())"),'la posizione con le icone, senza testo');
  A(await c.val("!!document.querySelector('[data-elimina-figura] [data-icona=trash-2]')"),'cestino disponibile');
  const originale=await c.val('NOTES.mde.value()'),iniziale=await box(),prima=await figura();
  let h=await c.val("document.querySelector('[data-ridimensiona=se]').getBoundingClientRect().toJSON()"),da={x:h.x+h.width/2,y:h.y+h.height/2},aumenta={x:da.x+iniziale.width*.5,y:da.y+iniziale.height*.5};
  await mouse('mousePressed',da,1);await mouse('mouseMoved',aumenta,1);const live=await box();
  A(live.width>iniziale.width*1.4,'il disegno cambia misura durante il gesto');A(Math.abs(live.x-iniziale.x)<1&&Math.abs(live.y-iniziale.y)<1,'angolo opposto fermo');A(Math.abs(live.width/live.height-iniziale.width/iniziale.height)<.02,'proporzioni conservate');A.equal(await c.val('NOTES.mde.value()'),originale,'nessuna scrittura parziale durante il gesto');
  await mouse('mouseReleased',aumenta);await wait(pronto);const ingrandita=await figura(),mdGrande=await c.val('NOTES.mde.value()');A(ingrandita.style.a4.larghezza>prima.style.a4.larghezza*1.4,'salva anche ingrandimenti oltre la tela al 100%');
  await key('z',4);await wait(pronto);A.equal(await c.val('NOTES.mde.value()'),originale,'un solo Undo annulla il ridimensionamento');await key('z',12);await wait(pronto);A.equal(await c.val('NOTES.mde.value()'),mdGrande);
  await c.val(`AppuntiFigureUI.posiziona(document.querySelector(${q(img)}))`);await key('ArrowRight');await wait(pronto);const mossa=await figura();A.equal(mossa.style.a4.larghezza,ingrandita.style.a4.larghezza,'spostare un disegno ingrandito conserva la larghezza fisica');A(mossa.style.a4.x>ingrandita.style.a4.x);
  await key('z',4);await wait(pronto);A.equal(await c.val('NOTES.mde.value()'),mdGrande);
  // Si ingrandisce dalla barra A4 e si prova il clic sulla figura al nuovo zoom.
  await c.val("bancoZoom(bancoBloccoDi('appunti'))");await wait(pronto);
  const statoZoom=`(()=>{
    const foglio=document.querySelector('#noteHost .note-a4-paper'),vista=foglio?.closest('.note-a4');
    const campo=document.querySelector('#noteHost [aria-label="Zoom A4 in percentuale"]');
    const pulsante=document.querySelector('#noteHost [aria-label="Ingrandisci il foglio A4"]');
    return {campo:campo?.value,scala:foglio?new DOMMatrixReadOnly(foglio.style.transform).a:null,
      adattato:document.querySelector('#noteHost [aria-label="Adatta il foglio al banco"]')?.getAttribute('aria-pressed'),
      occupato:vista?.getAttribute('aria-busy'),immagine:document.querySelector(${q(img)})?.naturalWidth,
      ingrandisciDisabilitato:pulsante?.disabled};
  })()`;
  await c.clicca('#noteHost [aria-label="Adatta il foglio al banco"]');
  await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  const base=await c.val(statoZoom);A(base.scala>0&&base.adattato==='true','zoom iniziale: '+q(base));
  await c.clicca('#noteHost [aria-label="Ingrandisci il foglio A4"]');
  try{
   await wait(`(()=>{const s=${statoZoom};return s.occupato!=='true'&&s.immagine>0&&s.adattato==='false'&&Math.abs(s.scala-${base.scala+.25})<.001&&+s.campo===${Math.round(base.scala*100+25)};})()`);
  }catch(e){throw Error('Zoom A4 dopo il clic: '+q(await c.val(statoZoom)),{cause:e});}
  A.deepEqual((await figura()).style.a4,ingrandita.style.a4,'tutto banco e zoom lasciano intatte le misure fisiche');
  // Lo scroll chiude la bolla: il puntatore arriva sulla figura dopo lo scroll necessario a raggiungerla.
  await c.val(`document.querySelector(${q(img)}).scrollIntoView({block:'center',inline:'center',behavior:'instant'})`);
  await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
  await c.clicca(img);
  const dietro='.note-figure-menu:popover-open [aria-label="Dietro al testo"]';
  try{
   await wait(`!!document.querySelector(${q(dietro)})?.getClientRects().length`);
  }catch(e){
   const clic=await c.val(`(()=>{const r=document.querySelector(${q(img)})?.getBoundingClientRect();if(!r)return null;
    const x=Math.round(r.left+r.width/2),y=Math.round(r.top+r.height/2),hit=document.elementFromPoint(x,y);
    return {x,y,elemento:hit?.localName,classe:hit?.getAttribute('class'),bolla:!!document.querySelector('.note-figure-menu:popover-open')};})()`);
   throw Error('Comandi della figura dopo il clic: '+q(clic),{cause:e});
  }
  await c.clicca(dietro);
  await wait(`${pronto}&&!!document.querySelector('#noteHost .note-a4-figure[data-layer="back"]')`);
  const livello=await figura();A.equal(livello.style.layer,'back','il clic sposta la figura dietro al testo');
  A.deepEqual(livello.style.a4,ingrandita.style.a4,'cambiare livello conserva le dimensioni ottenute con le maniglie');
  await c.val(`AppuntiFigureUI.posiziona(document.querySelector(${q(img)}))`);h=await c.val("document.querySelector('[data-ridimensiona=nw]').getBoundingClientRect().toJSON()");da={x:h.x+h.width/2,y:h.y+h.height/2};const primaEsc=await c.val('NOTES.mde.value()');
  await mouse('mousePressed',da,1);await mouse('mouseMoved',{x:da.x+30,y:da.y+20},1);await key('Escape');await mouse('mouseReleased',{x:da.x+30,y:da.y+20});await wait(pronto);A.equal(await c.val('NOTES.mde.value()'),primaEsc,'Esc annulla il gesto senza alterare il documento');
  await c.val(`AppuntiFigureUI.posiziona(document.querySelector(${q(img)}));document.querySelector('[data-ridimensiona=se]').focus({preventScroll:true})`);await key('ArrowRight',8);await wait(pronto);A((await figura()).style.a4.larghezza>ingrandita.style.a4.larghezza,'maniglia utilizzabile da tastiera');A.equal(await c.val('document.activeElement.dataset.ridimensiona'),'se','focus conservato sulla maniglia dopo il ridisegno');await key('z',4);await wait(pronto);A.equal(await c.val('NOTES.mde.value()'),primaEsc,'Undo anche dal focus della maniglia');
  // La stessa geometria arriva al documento destinato al PDF, senza maniglie.
  const html=await c.val('AppuntiA4.documento(NOTES)'),dimensioni=await figura();A(!html.includes('note-figure-resize'));A(html.includes('width: '+dimensioni.style.a4.larghezza+'mm'),'larghezza fisica nel PDF');
  fs.writeFileSync(marker,JSON.stringify({filePath:'/private/tmp/zaino-maniglie-a4.pdf'}));A.equal(await c.val("salvaPdf('appunto',NOTES)"),'/private/tmp/zaino-maniglie-a4.pdf');
  const schermo=await c.val(`(()=>{const p=document.querySelector('#noteHost .note-a4-paper').getBoundingClientRect(),r=AppuntiFigureUI.rettangolo(document.querySelector(${q(img)})),mm=210/p.width;return {l:(r.left-p.left)*mm,t:(r.top-p.top)*mm,r:(r.right-p.left)*mm,b:(r.bottom-p.top)*mm};})()`);
  const stampato=await c.val(`(async()=>{pdfjsAvvia();const task=pdfjsLib.getDocument({data:Uint8Array.from(atob(${q(fs.readFileSync('/private/tmp/zaino-maniglie-a4.pdf').toString('base64'))}),c=>c.charCodeAt(0))}),pdf=await task.promise,p=await pdf.getPage(1),view=p.getViewport({scale:2}),canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);const ctx=canvas.getContext('2d');await p.render({canvasContext:ctx,viewport:view}).promise;const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;let l=canvas.width,t=canvas.height,r=0,b=0;for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){const i=(y*canvas.width+x)*4,R=pixels[i],G=pixels[i+1],B=pixels[i+2];if(G>R*1.8&&B>R*1.8&&G>50&&G<200&&B<200){l=Math.min(l,x);t=Math.min(t,y);r=Math.max(r,x);b=Math.max(b,y);}}await task.destroy();const mm=25.4/144;return {l:l*mm,t:t*mm,r:r*mm,b:b*mm};})()`);
  for(const lato of ['l','t','r','b'])A(Math.abs(stampato[lato]-schermo[lato])<2,'tratti nel PDF alla stessa posizione e dimensione della vista: '+lato+' '+JSON.stringify({stampato,schermo}));
  await c.val(`AppuntiFigureUI.menu(document.querySelector(${q(img)}))`);const primaElimina=await c.val('NOTES.mde.value()'),asset=path.join(vault,'Zaini/biologia/APPUNTI',dimensioni.src);A(fs.existsSync(asset));
  await c.clicca('[data-elimina-figura]');await wait("document.querySelector('#noteHost .note-a4').getAttribute('aria-busy')!=='true'");const eliminato=await c.val('NOTES.mde.value()');A(!eliminato.includes('_disegni/'));A(eliminato.includes('Paragrafo da conservare.')&&eliminato.includes('Secondo paragrafo.'));A(fs.existsSync(asset),'eliminazione dal documento non cancella il file condiviso');
  await key('z',4);await wait(pronto);A.equal(await c.val('NOTES.mde.value()'),primaElimina,'Undo ripristina il disegno con misure e livello');
  await c.val(`AppuntiFigureUI.menu(document.querySelector(${q(img)}))`);fs.writeFileSync('/private/tmp/zaino-a4-maniglie.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
  console.log('✓ A4: cestino annullabile, icona livelli, maniglie proporzionali, anteprima live, zoom, Esc e geometria PDF');
 }finally{await c.val("AppuntiAnnotaUI.chiudi(NOTES);AppuntiFigureUI.chiudi();bancoZoomTorna();AppuntiA4.pagina(NOTES,0,0);document.querySelector('#noteHost [aria-label=\"Adatta il foglio al banco\"]').click();AppuntiA4.scegli(NOTES,'scrittura');noteMolla()");if(file)require('../../lib/appunti').remove(vault,'biologia',file);if(fs.existsSync(marker))fs.unlinkSync(marker);await c.val(`localStorage.clear();for(const[k,v]of Object.entries(${q(stato.storage)}))localStorage.setItem(k,v);BANCO.stato=${q(stato.banco)};BANCO.attivo=${q(stato.attivo)};bancoDisegna();notesReload()`);c.ws().close();}
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
