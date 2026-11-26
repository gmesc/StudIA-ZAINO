'use strict';
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(e){for(let i=0;i<180;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+e);}
(async()=>{
 await c.collega();await wait("typeof AppuntiStrumenti!=='undefined'&&zainoAttivo()==='biologia'");await c.partiPulito();
 const prima=await c.val('({...localStorage})'),temaPrima=await c.val('root.dataset.theme'),vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'));let file;
 try{
 file=await c.val(`(()=>{const n=notesApi().save('biologia',null,{title:'Strumenti editor'},'Una parola importante nel paragrafo.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(n.file,NOTES);return n.file;})()`);
 await wait("!!document.querySelector('#noteHost .note-stile-testo')");
 const interlinea='#noteHost .note-interlinea';
 const menuInterlinea='.menu-bolla:popover-open [aria-label="Interlinea dell’appunto"]';
 const sceltaInterlinea=menuInterlinea+' [aria-checked=true]';
 for(const [tema,scelta] of [['chiaro','1.55'],['scuro','1.6']]){
  await c.val(`if(root.dataset.theme!==${q(tema)})document.querySelector('#themeToggle').click()`);
  const misura=await c.val(`(()=>{
   const campo=document.querySelector(${q(interlinea)}),b=campo.querySelector('.tbtn'),s=getComputedStyle(b);
   return {larghezza:campo.offsetWidth,minimo:parseFloat(s.getPropertyValue('--tb-min')),
    icona:b.querySelector('svg').getBoundingClientRect().width,testo:b.querySelector('span').getClientRects().length,bordo:s.borderLeftWidth};
  })()`);
  A.deepEqual(misura,{larghezza:misura.minimo,minimo:misura.minimo,icona:15,testo:0,bordo:'0px'},'Interlinea nella barra compatta, tema '+tema);
  await c.clicca(interlinea+' select');
  await wait(`!!document.querySelector(${q(sceltaInterlinea)})`);
  A.deepEqual(await c.val(`(()=>{
   const b=document.querySelector(${q(sceltaInterlinea)}),s=getComputedStyle(b,'::before');
   return [b.dataset.valore,s.visibility,s.maskImage!=='none'];
  })()`),[scelta,'visible',true],'La bolla mostra la spunta sul valore in uso');
  if(tema==='chiaro'){
   await c.clicca(menuInterlinea+' button[data-valore="1.6"]');
   await wait("NOTES.cur.interlinea==='1.6' && document.getElementById('noteHost').style.getPropertyValue('--interlinea-appunto')==='1.6'");
  }else await c.val(`document.querySelector(${q(menuInterlinea)}).closest('[popover]').hidePopover()`);
 }
 for(const [banco,globale,colore] of [['scuro','chiaro','rgb(94, 234, 212)'],['chiaro','scuro','rgb(15, 118, 110)']]){
  const pulsante='document.querySelector(\'[data-tema-appunti="appunti"]\')';
  await c.val(`if(root.dataset.theme!==${q(globale)})document.querySelector('#themeToggle').click();${pulsante}.click()`);
  try{
   await c.clicca(interlinea+' select');
   await wait(`!!document.querySelector(${q(sceltaInterlinea)})`);
   A.deepEqual(await c.val(`(()=>{
    const banco=${pulsante}.closest('.blocco'),voce=document.querySelector(${q(sceltaInterlinea)});
    return [banco.dataset.temaBanco,getComputedStyle(voce).color];
   })()`),[banco,colore],'La scelta segue il tema di APPUNTI con ZAINO in '+globale);
  }finally{
   await c.val(`document.querySelector(${q(menuInterlinea)})?.closest('[popover]').hidePopover();${pulsante}.click()`);
  }
 }
 await c.val(`if(root.dataset.theme!==${q(temaPrima)})document.querySelector('#themeToggle').click()`);
 console.log('✓ Interlinea con sola icona nella barra e valore 1,6 selezionato nella bolla in chiaro e scuro');
 const visualePrima=await c.val('AppuntiVisuale.abilitato()');
 await c.val("AppuntiVisuale.imposta(true);AppuntiA4.scegli(NOTES,'scrittura')");
 try{
  await wait('AppuntiVisuale.attiva(NOTES)');
  A.equal(await c.val(`(()=>{
   const s=getComputedStyle(document.querySelector('#noteHost .zv-doc'));
   return Math.round(parseFloat(s.lineHeight)/parseFloat(s.fontSize)*100)/100;
  })()`),1.6,'Scrittura visuale applica l’interlinea dell’appunto');
 }finally{await c.val('AppuntiVisuale.imposta('+q(visualePrima)+')');}
 await c.clicca('#noteHost .note-stile-testo');
 A.equal(await c.val("document.querySelectorAll('.note-stili-menu:popover-open [data-livello]').length"),7);
 await c.clicca('.note-stili-menu:popover-open [data-livello="0"]');
 for(let n=1;n<=6;n++){
  await c.val(`(()=>{document.querySelector('#noteHost .note-stile-testo').click();document.querySelector('.note-stili-menu:popover-open [data-livello="${n}"]').click();})()`);
  A.equal(await c.val("NOTES.mde.codemirror.getLine(0)"),'#'.repeat(n)+' Una parola importante nel paragrafo.');
 }
 await c.val("NOTES.mde.codemirror.undo()");A.match(await c.val('NOTES.mde.value()'),/^##### /);
 await c.clicca('#noteHost [aria-label="Indice dell’appunto"]');await wait("!!document.querySelector('.note-strumenti-menu button')");await c.clicca('.note-strumenti-menu button');
 A.equal(await c.val('NOTES.mde.codemirror.getCursor().line'),0);
 await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.setValue(${q('Prima.\n\nSeconda frase **importante** da correggere.')});})()`);
 await c.clicca('#noteHost [data-note-vista=a4]');await wait("!!document.querySelector('#noteHost .note-a4-paper strong')&&document.querySelector('#noteHost .note-a4').getAttribute('aria-busy')!=='true'");
 const punto=await c.val("(()=>{const r=document.querySelector('#noteHost .note-a4-paper strong').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()");
 for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,...punto,button:'left',clickCount:2});
 A.equal(await c.val('AppuntiA4.attiva(NOTES)'),false);const cursor=await c.val('NOTES.mde.codemirror.getCursor()');A.equal(cursor.line,2);A(cursor.ch>10,'cursore nella parola, oltre inizio paragrafo');
 await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.setValue('');const dt=new DataTransfer();dt.setData('text/html','<h2>Titolo</h2><p>Un <strong>testo</strong> con <a href="https://example.org">fonte</a>.</p><script>alert(1)</script>');cm.getInputField().dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt}));})()`);
 const md=await c.val('NOTES.mde.value()');A.match(md,/## Titolo/);A.match(md,/\*\*testo\*\*/);A.match(md,/\[fonte\]\(https:\/\/example.org\)/);A(!md.includes('alert'));
 await c.val("NOTES.mde.codemirror.setValue('La conoscienza offre conoscenza.')");await c.clicca('#noteHost .note-lingua');await c.clicca('.note-dizionari-menu [data-lingua=it]');
 await wait("!!document.querySelector('#noteHost .note-errore-ortografico')");A.equal(await c.val("document.querySelector('#noteHost .note-errore-ortografico').textContent"),'conoscienza');
 const r=await c.val("document.querySelector('#noteHost .note-errore-ortografico').getBoundingClientRect().toJSON()");
 for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x+r.width/2,y:r.y+r.height/2,button:'right',clickCount:1});
 await wait("[...document.querySelectorAll('.note-strumenti-menu button')].some(b=>b.textContent==='conoscenza')");
 await c.val("[...document.querySelectorAll('.note-strumenti-menu button')].find(b=>b.textContent==='conoscenza').click()");A.match(await c.val('NOTES.mde.value()'),/La conoscenza/);
 await c.val("NOTES.mde.codemirror.undo()");A.match(await c.val('NOTES.mde.value()'),/conoscienza/);
 // I comandi di stile conservano caratteri letterali e ignorano il codice.
 await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.setValue(${q('C# #\n\n```js\nconst x = 1;\n```')});cm.setSelection({line:0,ch:0},{line:4,ch:3});document.querySelector('#noteHost .note-stile-testo').click();document.querySelector('.note-stili-menu:popover-open [data-livello="3"]').click();})()`);
 A.match(await c.val('NOTES.mde.value()'),/^### C# #/);
 A.match(await c.val('NOTES.mde.value()'),/```js\nconst x = 1;\n```/);
 await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.setValue(${q('Titolo storico\n==============')});cm.setCursor(0,0);document.querySelector('#noteHost .note-stile-testo').click();document.querySelector('.note-stili-menu:popover-open [data-livello="2"]').click();})()`);
 A.equal(await c.val('NOTES.mde.value()'),'## Titolo storico');
 await c.val('NOTES.mde.codemirror.undo()');A.equal(await c.val('NOTES.mde.value()'),'Titolo storico\n==============');
 console.log('✓ Titoli H1–H6, sommario, cursore A4, incolla strutturato, dizionario locale, suggerimenti e Undo');
 }finally{await c.val(`noteMolla();if(root.dataset.theme!==${q(temaPrima)})document.querySelector('#themeToggle').click();localStorage.clear();Object.entries(${q(prima)}).forEach(([k,v])=>localStorage.setItem(k,v));window.dispatchEvent(new Event('zaino:ortografia'));`);if(file)require('../../lib/appunti').remove(vault,'biologia',file);await c.val('notesReload()');c.ws().close();}
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
