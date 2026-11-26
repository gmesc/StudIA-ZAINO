'use strict';
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(e){for(let i=0;i<120;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+e);}
(async()=>{
 await c.collega();await wait("typeof EvidenzeAppunti!=='undefined'&&zainoAttivo()==='biologia'");await c.partiPulito();
 const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'));const precedenti=await c.val('evidenzeApi().leggi(corsoAttivo()).evidenze');let origine,dest;const errori=[];
 try{
  const dati=await c.val(`(()=>{const n=notesApi().save('biologia',null,{title:'Origine revisione'},'I mitocondri producono energia.');const ev=evidenzeApi().aggiungi(corsoAttivo(),{appunto:n.file,exact:'mitocondri',prefix:'I ',suffix:' producono energia.',tratto:'overlay',colore:'#ffeb3b'}).evidenza;const d=notesApi().save('biologia',null,{title:'Destinazione revisione'},kwMarkdown(ev));evidenzeApi().aggiungi(corsoAttivo(),{materiale:'01 Botanica.pdf',pagina:1,exact:'botanica'});notesReload();evidenzeCarica();bancoForma('due-col');bancoAssegna('A','appunti');bancoAssegna('C','keyword');noteOpen(n.file,NOTES);AppuntiA4.scegli(NOTES,'scrittura');evidenzeDisegna();return {origine:n.file,dest:d.file,id:ev.id};})()`);({origine,dest}=dati);
  await wait("!!document.querySelector('.note-evidenza')");
  const colore=await c.val("getComputedStyle(document.querySelector('.note-evidenza')).backgroundColor");if(colore!=='rgb(255, 235, 59)')errori.push('Saturazione APPUNTI: '+colore+'; atteso rgb(255, 235, 59)');
  await c.clicca('[data-kw-origine=fonti]');
  if(!await c.val("document.querySelector('[data-kw-origine=fonti]').getAttribute('aria-pressed')==='true'&&document.querySelector('[data-kw-origine=appunti]').getAttribute('aria-pressed')==='false'&&[...document.querySelectorAll('.kwchip')].every(b=>!kwDaId(b.dataset.kw).appunto)"))errori.push('FONTI non esclude APPUNTI');
  await c.val(`noteOpen(${q(dest)},NOTES)`);
  const bancoOrigine=`noteStati().find(s=>s.cur?.file===${q(origine)})`;
  const origineVisibile=`s&&s!==NOTES&&bancoVisibile(s.id)&&noteHost(s).getBoundingClientRect().width>0`;
  for(const vista of ['A4','F9']){
   if(vista==='A4')await c.clicca('#noteHost .note-viste [data-note-vista="a4"]');
   else{
    await c.clicca('#noteHost .note-viste [data-note-vista="scrittura"]');
    for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'F9',code:'F9',windowsVirtualKeyCode:120});
   }
   const selettore=vista==='A4'?'.note-a4':'.editor-preview-active-side';
   const link=`#noteHost ${selettore} a.evlink`;
   await wait(`!!document.querySelector(${q(link)})?.getClientRects().length`);
   await c.clicca(link);
   const inAnteprima=vista==='A4'?"AppuntiA4.attiva(s)&&!!noteHost(s).querySelector('.note-a4-paper')":"s.mde.isPreviewActive()&&!!noteHost(s).querySelector('.editor-preview-active')";
   await wait(`(()=>{const s=${bancoOrigine};return ${origineVisibile}&&${inAnteprima};})()`);
   A(await c.val(`NOTES.cur?.file===${q(dest)}&&bancoVisibile(NOTES.id)&&!!document.querySelector(${q(link)})?.getClientRects().length`),`Il rimando da ${vista} lascia visibile l’appunto di partenza`);
   console.log(`✓ Rimando da ${vista}: origine in anteprima in un altro banco`);
   if(vista==='A4'){
    const chiudi=await c.val(`noteEl('noteClose',${bancoOrigine}).id`);
    await c.clicca('#'+chiudi);
    await wait(`!(${bancoOrigine})`);
   }
  }
  const icone=await c.val(`(()=>{const pv=noteHost(noteStati().find(s=>s.cur?.file===${q(origine)})).querySelector('.editor-preview-active'),w=document.createTreeWalker(pv,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const i=n.textContent.indexOf('mitocondri');if(i<0)continue;const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+10);const sel={range:r,testo:'mitocondri'},misura=id=>[...document.querySelectorAll(id+' .ctx-cal .ui-icon')].map(e=>{const s=getComputedStyle(e);return {w:s.width,h:s.height,tratto:s.strokeWidth,riquadro:!!e.closest('.callout-icona')};});selBarraApri(sel);const fonti=misura('#selBarra');selMenuApri(100,100,sel);const appunti=misura('#selMenu');selMenuChiudi();return {fonti,appunti};}})()`);
  // ⚠️ Due misure, non più una: dal 12 novembre 2026 le icone dei RIQUADRI nei menu di selezione
  // sono a 22 px con tratto 2,5 (appunti/strumenti.css, «.callout-icona .ui-icon»), mentre il
  // comando che non è un riquadro resta a 18 px con tratto 1,75. Uguali in FONTI e in APPUNTI:
  // è l'uguaglianza fra i due menu ciò che questa riga protegge, più le due misure dichiarate.
  // Se la regola cambia ancora, il messaggio dice che cosa si è misurato.
  A(icone.fonti.length>0);A.deepEqual(icone.fonti,icone.appunti);A(icone.appunti.some(i=>i.riquadro)&&icone.appunti.every(i=>i.riquadro?i.w==='22px'&&i.h==='22px'&&i.tratto==='2.5px':i.w==='18px'&&i.h==='18px'&&i.tratto==='1.75px'),'icone nei menu di selezione: '+JSON.stringify(icone.appunti));
  A.deepEqual(errori,[]);console.log('✓ Colore pieno come FONTI, filtro esclusivo e origine in un altro banco in anteprima');
 }finally{
  await c.val("noteStati().filter(s=>s.mde).forEach(s=>{if(s.mde.isSideBySideActive())s.mde.toggleSideBySide();AppuntiA4.scegli(s,'scrittura');});noteMolla();KW.origini={fonti:true,appunti:true}");const N=require('../../lib/appunti');for(const f of [origine,dest])if(f)N.remove(vault,'biologia',f);require('../../lib/evidenze').salva(vault,'biologia',precedenti);await c.val('notesReload();evidenzeCarica();evidenzeDisegna()');c.ws().close();
 }
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
