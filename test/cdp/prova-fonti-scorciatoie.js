'use strict';
// Con un vault biologia fittizio, intercetta la sola uscita verso la clipboard
// di sistema. L'incolla attraversa il normale evento dell'editor.
const assert = require('node:assert/strict');
const c = require('./cdp');
const q = JSON.stringify;
async function aspetta(expr) {
  for(let i=0;i<100;i++){
    if(await c.val('Boolean('+expr+')')) return;
    await c.pausa(80);
  }
  throw Error(expr+' '+JSON.stringify(await c.val("({pdf:ANTEPRIMA.file, page:PDFJS.viewer?.currentPageNumber, span:!!document.querySelector('#pdfFrame .textLayer span'), nome:NOTES.cur?.file, doc:document.querySelector('#noteHost .zv-doc')?.textContent, vista:noteHost(NOTES)?.dataset.noteVista, banchi:bancoStato()})")));
}

async function seleziona(lunga, destro=false){
  const testo=await c.val(`(() => {
    const layer=document.querySelector('#pdfFrame .page[data-page-number="1"] .textLayer');
    const spans=[...layer.querySelectorAll('span')].filter(s=>s.firstChild?.nodeType===3);
    const r=document.createRange();
    r.selectNodeContents(spans[0]);
    if(${lunga}) r.setEndAfter(spans.at(-1));
    else r.setEnd(spans[0].firstChild,4);
    document.activeElement?.blur();
    getSelection().removeAllRanges(); getSelection().addRange(r);
    const b=r.getClientRects()[0];
    spans[0].dispatchEvent(new MouseEvent(${destro}?'contextmenu':'mouseup',{
      bubbles:true,cancelable:true,button:${destro}?2:0,clientX:b.x+1,clientY:b.y+1
    }));
    return testoSelezionePdf(r);
  })()`);
  await aspetta(destro?'selMenuAperto()':'selBarraAperta()');
  return testo;
}
async function tasti(lettera,shift=false){
  for(const type of ['rawKeyDown','keyUp']) await c.invia('Input.dispatchKeyEvent',{
    type,modifiers:(process.platform==='darwin'?4:2)+(shift?8:0),key:shift?lettera.toUpperCase():lettera,code:'Key'+lettera.toUpperCase(),
    windowsVirtualKeyCode:lettera.toUpperCase().charCodeAt(0)
  });
}
async function prova(){
  await c.collega();
  assert.match(await c.val('vault.path'),/studia-zaino-prova-/);
  assert.equal(await c.val('zainoAttivo()'),'biologia');
  await c.partiPulito();
  const file=await c.val(`(()=>{
    AppuntiVisuale.imposta(true);
    bancoForma('due-col'); bancoAssegna('A','fonte'); bancoAssegna('C','appunti');
    const n=notesApi().save('biologia',null,{title:'Scelte del lettore'},'Prima. Dopo.');
    notesReload(); noteOpen(n.file,NOTES); AppuntiA4.scegli(NOTES,'scrittura');
    openPdf('01 Botanica.pdf',1,'Botanica');
    navigator.clipboard.writeText=async t=>{window.__copiato=t};
    return n.file;
  })()`);
  await aspetta("document.querySelector('#pdfFrame .textLayer span') && document.querySelector('#noteHost .zv-doc p')");
  const stato=()=>c.val('NOTES.mde.value()');
  await c.val(`(()=>{
    const p=document.querySelector('#noteHost .zv-doc p'),r=document.createRange();r.setStart(p.firstChild,6);r.collapse(true);
    AppuntiVisuale.seleziona(NOTES,r);
  })()`);
  const iniziale=await stato(),breve=await seleziona(false);
  await tasti('c'); await aspetta('!selBarraAperta()');
  assert.equal(await c.val('__copiato'),breve);assert.equal(await stato(),iniziale);
  console.log('  ok  Mod+C copia solo il testo');

  await seleziona(false);
  assert.equal(await c.val(`(() => {
    const d=new DataTransfer(), e=new ClipboardEvent('copy',{bubbles:true,cancelable:true,clipboardData:d});
    document.body.dispatchEvent(e);
    return e.defaultPrevented && d.types.length===1 && d.getData('text/plain')===SELMENU.testo;
  })()`),true);
  console.log('  ok  il comando Copia del menu nativo usa solo testo');
  await seleziona(false,true);
  await c.clicca('#selMenu [data-az="cita-pdf"]');
  await aspetta("window.__copiato.includes('zaino-pdf:')");
  await c.val(`(()=>{
    const doc=document.querySelector('#noteHost .zv-doc');doc.focus();
    const d=new DataTransfer();d.setData('text/plain',__copiato);
    doc.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:d}));
  })()`);
  await aspetta("document.querySelector('#noteHost blockquote a[data-zref]')");
  const href=await c.val("document.querySelector('#noteHost blockquote a').dataset.zref");
  assert.equal(await c.val("document.querySelector('#noteHost blockquote em').textContent"),breve);
  assert((await stato()).includes(href));
  assert(await c.val('noteSave(true,NOTES)!==false'));
  await c.val(`notesReload();noteOpen(${q(file)},NOTES);AppuntiA4.scegli(NOTES,'scrittura')`);
  await aspetta("document.querySelector('#noteHost blockquote a[data-zref]')");
  await c.val("document.querySelector('#noteHost blockquote a').dispatchEvent(new MouseEvent('click',{bubbles:true,metaKey:true}))");
  await aspetta("document.getElementById('citazioneDialog').open && getSelection().toString()==="+q(breve));
  await c.clicca('#citazioneChiudi');
  console.log('  ok  citazione incollata in Visuale, salvata, riaperta e seguita fino al passaggio');

  await c.val("appuntaStileScegli('definizione');appuntaCitaScegli(true);evidenzeColoreScegli('#aabb33')");
  await seleziona(false,true); await tasti('c',true);
  await aspetta("NOTES.mde.value().includes('[!definizione]') && NOTES.mde.value().includes('(pdf:')");
  console.log('  ok  Mod+Shift+C usa il riquadro e il rimando PDF selezionati');

  await c.val("appuntaCitaScegli(false);appuntaStileScegli('nota')");
  const lunga=await seleziona(true);
  assert(await c.val('EvidenzeAncoraggio.parolePiene('+q(lunga)+').length>3'));
  for(const [shift,tratto] of [[false,'overlay'],[true,'sotto']]){
    if(shift)await seleziona(true,true);
    const prima=await stato();
    await tasti('e',shift);
    await aspetta('EVIDENZE.elenco.some(e=>e.tratto==='+q(tratto)+" && e.colore==='#aabb33' && e.exact.length>15)");
    const ev=await c.val('EVIDENZE.elenco.find(e=>e.tratto==='+q(tratto)+" && e.colore==='#aabb33' && e.exact.length>15)");
    const adesso=await stato();
    assert.equal(adesso.split('[!nota]').length,prima.split('[!nota]').length+1);
    assert.equal(adesso.split('(ev:'+ev.id+')').length,prima.split('(ev:'+ev.id+')').length+1);
    assert.equal(adesso.split('(pdf:').length,prima.split('(pdf:').length);
    console.log('  ok  '+(shift?'Mod+Shift+E sottolinea':'Mod+E evidenzia')+' una frase lunga e la inserisce nello stile scelto');
  }
  assert.equal(await c.val(`document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'e',ctrlKey:!TASTI_MAC,metaKey:TASTI_MAC,bubbles:true,cancelable:true}))`),true);
  console.log('  ok  a bolla chiusa il tasto resta libero');
}
prova().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)});
