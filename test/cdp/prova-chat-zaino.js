'use strict';
const assert=require('assert');
const fs=require('fs');
const path=require('path');
const c=require('./cdp');
const q=JSON.stringify;let prima,backup;const originali=[];
async function aspetta(expr,diagnosi){const end=Date.now()+10000;while(Date.now()<end){if(await c.val(expr))return;await c.pausa(100);}
 if(diagnosi)console.error('  stato alla scadenza: '+JSON.stringify(await c.val(diagnosi)));
 throw new Error('Attesa scaduta: '+expr);}
async function click(sel){
 // ⚠️ Prima si aspetta che ci SIA. La navigazione dello zaino si disegna dopo
 // che `chatBtn` esiste, e il click arrivava a volte su un elenco ancora vuoto:
 // una corsa su otto moriva in `null.scrollIntoView` o in un'attesa scaduta su
 // `NOTES.mde`, cioè dicendo un sintomo diverso dalla stessa causa. La guardia
 // sta QUI e non sulla singola chiamata: i click di questa prova sono venti.
 // Lo streaming può già mostrare la risposta mentre i suoi comandi sono ancora
 // disabilitati. Un click in quel momento non parte e sporca le prove successive.
 await aspetta(`(()=>{const b=document.querySelector(${JSON.stringify(sel)});return !!b&&!b.disabled;})()`);
 const dove=()=>c.val(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});if(!e)return '';const r=e.getBoundingClientRect();return [Math.round(r.top),Math.round(r.left),Math.round(r.height)].join(',');})()`);
 for(let i=0,prima=await dove();i<25;i++){await c.pausa(100);const ora=await dove();if(ora&&ora===prima)break;prima=ora;}
 await c.val(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({block:'center'})`);await c.pausa(80);return c.clicca(sel);}
async function testo(id, value){await c.val(`(()=>{const el=document.getElementById(${JSON.stringify(id)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('input',{bubbles:true}));return true;})()`);}
async function scegli(id,value){if(id==='zainoSelect'){await c.clicca('#zainoScegli');await aspetta(`!!document.querySelector('#zainiMenu[open] [data-zaino-scegli="${value}"]')`);await c.clicca('[data-zaino-scegli="'+value+'"]');return;}await c.val(`(()=>{const el=document.getElementById(${JSON.stringify(id)});el.value=${JSON.stringify(value)};el.dispatchEvent(new Event('change',{bubbles:true}));return true;})()`);}
async function verificaRipristino(primo, secondo, zoom2){
 const fonte1=`ANTEPRIMA.file==='01 Botanica.pdf'&&ANTEPRIMA.page===2&&PDFJS.viewer?.getPageView(1)?.renderingState===3`;
 const fonte2=`FONTE2.file==='02 Biologia cellulare.pdf'&&FONTE2.page===3&&!FONTE2.caricando&&FONTE2.viewer?.getPageView(2)?.renderingState===3`;
 const note=`NOTES.cur?.file===${q(primo)}&&appuntiParalleli.stato.cur?.file===${q(secondo)}`;
 // Allo scadere distingue appunti riaperti, PDF riconosciuti e pagine disegnate.
 await aspetta(`zainoAttivo()==='biologia'&&(${note})&&(${fonte1})&&(${fonte2})`, `({zaino:zainoAttivo(),
   note:[NOTES.cur?.file,appuntiParalleli.stato.cur?.file],visibilita:document.visibilityState,
   fonte:{file:ANTEPRIMA.file,pagina:ANTEPRIMA.page,doc:!!PDFJS.doc,
     disegno:PDFJS.viewer?.getPageView(1)?.renderingState,messaggio:document.querySelector('#pdfHost')?.dataset.stato},
   fonte2:{file:FONTE2.file,pagina:FONTE2.page,doc:!!FONTE2.doc,caricando:FONTE2.caricando,
     disegno:FONTE2.viewer?.getPageView(2)?.renderingState}})`);
 assert.equal(await c.val('FONTE2.viewer.currentScaleValue'),zoom2);
}
(async()=>{
 await c.collega();await aspetta(`!!document.getElementById('chatBtn') && !!zainoAttivo()`);
 const vault=await c.val('window.vault.path');assert(vault.includes('studia-zaino-prova-'));
 prima=await c.val(`({zaino:zainoAttivo(),storage:{...localStorage},tema:document.documentElement.dataset.theme})`);
 await c.partiPulito();assert(await c.val('contenitoreMolla()!==false'),'documenti iniziali salvati prima del backup');
 backup=fs.mkdtempSync(path.join(require('os').tmpdir(),'zaino-chat-backup-'));
 const paths=['.studia/chat-profili.json',...['biologia','storia'].flatMap(z=>['APPUNTI','CHAT','Costi','_fonti-ai.json','_lettura.json'].map(f=>'Zaini/'+z+'/'+f))].map(f=>path.join(vault,f));
 paths.push(...['config.json','chat-requests.jsonl','voce-requests.jsonl'].map(f=>path.join(path.dirname(vault),'dati',f)));
 for(const [i,file] of paths.entries()){const esiste=fs.existsSync(file),copia=path.join(backup,String(i));if(esiste)fs.cpSync(file,copia,{recursive:true});originali.push({file,copia,esiste});}
 await c.val(`cambiaZaino('biologia',true)`);await aspetta(`zainoAttivo()==='biologia' && !ZNAV.carico`);
 assert.equal(await c.val('typeof EasyMDE'),'function');
 await click('.zn-appunto');await aspetta(`!!NOTES.mde && !!NOTES.cur`,`({voci:document.querySelectorAll('.zn-appunto').length,mde:typeof NOTES!=='undefined'&&!!NOTES.mde,cur:typeof NOTES!=='undefined'&&!!NOTES.cur,strumento:document.querySelector('.bsel')?.value})`);
 assert.equal(await c.val('modoAttivo()'),'zaino');await c.val(`cambiaModo('corso')`);assert.equal(await c.val('modoAttivo()'),'zaino');
 assert.deepEqual(await c.val('window.vault.course.list()'),[]);
 assert.equal((await c.val(`window.vault.course.create('Non deve esistere')`)).ok,false);
 assert.equal((await c.val(`window.vault.notes.save('corso-nascosto',null,{title:'Vietato'},'No')`)).ok,false);
 await click('#settingsBtn');await click('[data-tab="utente"]');
 assert.equal(await c.val(`!!document.getElementById('voceBox').closest('.zchat-legacy')`),false);
 await aspetta(`document.getElementById('zchatProfileEdit').options.length===3`);
 assert(await c.val(`(()=>{const s=document.getElementById('zchatProfileEdit').getBoundingClientRect();return ['New','Clone','Delete'].every(id=>Math.abs(document.getElementById('zchatProfile'+id).getBoundingClientRect().bottom-s.bottom)<2);})()`));
 assert((await c.val(`document.getElementById('zchatProfileFields').textContent`)).includes('Preferisco affrontare un concetto...'));
 const profileShot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/studia-zaino-profilo.png',Buffer.from(profileShot.result.data,'base64'));
 await click('#zchatProfileClone');await aspetta(`document.getElementById('zchatProfileEdit').options.length===4`);
 await testo('zchatProfileName','Profilo di prova');await click('#zchatProfileForm button[type=submit]');
 await aspetta(`document.getElementById('zchatProfileStatus').textContent.includes('salvat')`);
 assert((await c.val('window.vault.chat.profiles()')).profiles.some(p=>p.nome==='Profilo di prova'));
 await click('[data-tab="ai"]');await scegli('zchatSettingsProvider','openai');
 await testo('zchatKeyInput','chiave-finta-della-prova');await click('#zchatKeySave');
 await aspetta(`document.getElementById('zchatSettingsModel').options.length>1`);
 await scegli('zchatSettingsModel','modello-locale-di-prova');await c.pausa(150);
 assert.equal((await c.val('window.vault.chat.settings()')).model,'modello-locale-di-prova');
 await click('#settingsClose');await click('#chatBtn');
 await aspetta(`!document.getElementById('zchatInput').disabled`);
 assert.deepEqual(await c.val(`[...document.querySelectorAll('#zchatHandle button')].map(e=>e.id)`),['zchatNew','zchatScopeButton','zchatSettings','zchatCollapse','zchatClose']);
 assert.equal(await c.val(`document.querySelectorAll('#zchatHandle select').length`),1);
 assert.equal(await c.val(`document.querySelectorAll('#zchatProfile,#zchatProvider,#zchatModel,#zchatSession').length`),0);
 const dataDir=path.join(path.dirname(vault),'dati');
 const requests=()=>fs.readFileSync(path.join(dataDir,'chat-requests.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 await testo('zchatInput','Che cosa è la fotosintesi?');await click('#zchatSend');
 await aspetta(`document.querySelectorAll('.zchat-message-assistant').length===1`);
 assert.equal(await c.val(`document.querySelector('.zchat-markdown strong')?.textContent`),'fotosintesi');
 assert(requests().at(-1).messages.at(-1).content.includes('luce solare'));
 let sessions=await c.val(`window.vault.chat.list('biologia')`);assert.equal(sessions.sessions.length,1);
 const id=sessions.sessions[0].id;assert(fs.existsSync(path.join(vault,'Zaini','biologia','CHAT',id+'.md')));
 assert.match(sessions.sessions[0].title,/\d{2}\/\d{2}\/\d{4}/);
 // Il test non altera gli appunti di sistema della persona.
 await c.val(`Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async text=>{window.__chatCopia=text;}})`);
 await click('.zchat-copy');await aspetta(`!!window.__chatCopia`);
 assert((await c.val('window.__chatCopia')).includes('fotosintesi'));
 await click('.zchat-speak');await aspetta(`document.getElementById('zchatStatus').textContent!=='Preparo la lettura…'`);
 assert(fs.readFileSync(path.join(dataDir,'voce-requests.jsonl'),'utf8').includes('fotosintesi'));
 await click('#zchatCollapse');
 assert(await c.val(`document.getElementById('zchatWindow').classList.contains('is-collapsed')`));
 assert(await c.val(`document.getElementById('zchatMessages').hidden`));
 await click('#zchatCollapse');assert.equal(await c.val(`document.querySelectorAll('.zchat-message-assistant').length`),1);
 const nota=path.join(vault,'Zaini','biologia','APPUNTI');
 const file=fs.readdirSync(nota).find(n=>n.toLowerCase().includes('fotosintesi')&&n.endsWith('.md'));
 fs.appendFileSync(path.join(nota,file),'\nLa clorofilla assorbe energia luminosa.\n');
 await testo('zchatInput','Cosa fa la clorofilla?');await click('#zchatSend');
 await aspetta(`document.querySelectorAll('.zchat-message-assistant').length===2`);
 assert(requests().at(-1).messages.at(-1).content.includes('assorbe energia luminosa'));
 await click('.zchat-branch');await aspetta(`document.querySelectorAll('.zchat-message-assistant').length===1`);
 sessions=(await c.val(`window.vault.chat.list('biologia')`)).sessions;
 assert.equal(sessions.length,2);
 const branchId=sessions.find(s=>s.id!==id).id;
 const branch=(await c.val(`window.vault.chat.read('biologia',${JSON.stringify(branchId)})`)).session;
 assert.equal(branch.parentId,id);assert.equal(branch.messages.length,2);
 assert.equal((await c.val(`window.vault.chat.read('biologia',${JSON.stringify(id)})`)).session.messages.length,4);
 await click('#zchatClose');await aspetta(`document.getElementById('zchatRenameDialog').open`);
 assert.match(await c.val(`document.getElementById('zchatRenameInput').value`),/\d{2}\/\d{2}\/\d{4}/);
 await testo('zchatRenameInput','La luce e le piante');await click('#zchatRenameSave');
 await aspetta(`document.getElementById('zchatWindow').hidden`);
 assert.equal((await c.val(`window.vault.chat.read('biologia',${JSON.stringify(branchId)})`)).session.title,'La luce e le piante');
 await click('#chatBtn');await aspetta(`document.querySelectorAll('.zchat-history-item').length===2`);
 assert.equal(await c.val(`document.querySelectorAll('.zchat-message').length`),0);
 await click(`.zchat-history-item[data-session-id="${id}"]`);
 await aspetta(`document.querySelectorAll('.zchat-message-assistant').length===2`);
 await click('#zchatNew');await aspetta(`document.getElementById('zchatRenameDialog').open`);
 await click('#zchatRenameDefault');await aspetta(`document.querySelectorAll('.zchat-history-item').length===2`);
 await click(`.zchat-history-item[data-session-id="${id}"]`);
 await testo('zchatInput','Risposta lenta per cambio zaino');await click('#zchatSend');
 await aspetta(`!document.getElementById('zchatStop').hidden`);
 await scegli('zainoSelect','storia');await aspetta(`zainoAttivo()==='storia' && document.querySelectorAll('.zchat-message').length===0`);
 assert.equal((await c.val(`window.vault.chat.list('storia')`)).sessions.length,0);
 await c.pausa(250);await scegli('zainoSelect','biologia');await aspetta(`document.querySelectorAll('.zchat-history-item').length===2`);
 assert.equal((await c.val(`window.vault.chat.read('biologia',${JSON.stringify(id)})`)).session.status,'error');
 await c.val('location.reload()');await c.pausa(1000);await c.collega();await aspetta(`!!document.getElementById('chatBtn')`);await click('#chatBtn');
 await aspetta(`document.querySelectorAll('.zchat-history-item').length===2`);
 await click(`.zchat-history-item[data-session-id="${branchId}"]`);
 await aspetta(`document.querySelectorAll('.zchat-message-assistant').length===1`);
 await click('#zchatSettings');await aspetta(`document.querySelector('.set-tab[data-tab="ai"]').getAttribute('aria-selected')==='true' || document.querySelector('.set-pane[data-pane="ai"]').classList.contains('active')`);
 await click('#settingsClose');
 const shot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync(process.env.STUDIA_SCREENSHOT||'/tmp/studia-zaino-chat.png',Buffer.from(shot.result.data,'base64'));
 // Quattro materiali reali: i menu chiamano l'allocazione dell'istanza libera.
 await click('#zchatClose');await aspetta(`document.getElementById('zchatRenameDialog').open`);
 await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
 await aspetta(`document.getElementById('zchatWindow').hidden`);
 await c.val(`bancoForma('quattro');for(const blocco of ['A','B','C','D'])bancoAssegna(blocco,'')`);
 for(const [blocco,tipo] of [['A','fonte'],['C','appunti'],['B','fonte'],['D','appunti']]){
  await c.val(`(()=>{const s=document.querySelector('.bsel[data-blocco="${blocco}"]');s.value='${tipo}';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 }
 await aspetta(`bancoVisibile('appunti2') && !!appuntiParalleli.stato.mde`);
 assert.deepEqual(await c.val(`Object.fromEntries(bancoBlocchiVisibili().map(b=>[b,bancoStrumentoIn(b)]))`),{A:'fonte',B:'fonte2',C:'appunti',D:'appunti2'});
 assert(!(await c.val(`Array.from(document.querySelectorAll('.bsel option')).map(o=>o.textContent).join(' ')`)).match(/Confronto|Compara/));
 const primo=await c.val('NOTES.cur.file');
 const secondo=await c.val(`NOTES.list.find(n=>n.file!==NOTES.cur.file).file`);
 await c.val('NOTES.mde.codemirror.focus()');
 assert(await c.val(`!!document.getElementById('noteSelect2').closest('.bhead')`),'il selettore è nella testata del secondo split');
 await scegli('noteSelect2',secondo);await aspetta(`appuntiParalleli.stato.cur?.file===${JSON.stringify(secondo)}`);
 assert.equal(await c.val('NOTES.cur.file'),primo,'scegliere nel secondo split conserva il documento del primo');
 assert.equal(await c.val(`document.querySelector('#noteSelect2 option[value='+JSON.stringify(NOTES.cur.file)+']').disabled`),false,'l’appunto aperto nel primo split resta selezionabile per trasferirlo');
 // Il focus può passare alla fonte: Appunta conserva l'ultimo editor usato.
 await c.val('appuntiParalleli.stato.mde.codemirror.focus()');
 await click('#pdfDoc');await aspetta(`!!document.querySelector('#pdfDocPop .pd-voce[data-doc="01 Botanica.pdf"]')`);
 await click('#pdfDocPop .pd-voce[data-doc="01 Botanica.pdf"]');await aspetta(`!!PDFJS.doc && ANTEPRIMA.file==='01 Botanica.pdf'`);
 assert.equal(await c.val('noteStatoAttivo()===appuntiParalleli.stato'),true);
 const primoPrima=fs.readFileSync(path.join(nota,primo),'utf8');
 assert.equal(await c.val("noteInserisci('Citazione destinata al secondo riquadro.')"),true);
 await aspetta('!appuntiParalleli.stato.dirty');
 assert(fs.readFileSync(path.join(nota,secondo),'utf8').includes('Citazione destinata al secondo riquadro.'));
 assert.equal(fs.readFileSync(path.join(nota,primo),'utf8'),primoPrima);
 for(let i=0;i<2;i++){
  await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'j',code:'KeyJ',modifiers:4,windowsVirtualKeyCode:74});
  await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'j',code:'KeyJ',modifiers:4,windowsVirtualKeyCode:74});
  await aspetta(`AppuntiA4.attiva(appuntiParalleli.stato)===${i===0}`);
  assert.equal(await c.val(`AppuntiA4.attiva(NOTES)`),false);
 }
 assert.equal(await c.val('appuntiParalleli.stato.mde.codemirror.hasFocus()'),true);

 await click('#pdf2Doc');await aspetta(`!!document.querySelector('#pdfDocPop .pd-voce[data-fonte2="02 Biologia cellulare.pdf"]')`);
 await click('#pdfDocPop .pd-voce[data-fonte2="02 Biologia cellulare.pdf"]');await aspetta(`!!FONTE2.doc && FONTE2.file==='02 Biologia cellulare.pdf' && !FONTE2.caricando`);
 assert.equal(await c.val('ANTEPRIMA.file'),'01 Botanica.pdf');
 // Il selettore rispetta il segno di lettura delle prove precedenti. La prova
 // dei due comandi Avanti parte dalla pagina 1 in entrambi i lettori.
 await c.val(`vaiAPagina(1);FONTE2.viewer.currentPageNumber=1`);
 await aspetta(`ANTEPRIMA.page===1&&FONTE2.page===1`);
 await click('#pdfNext');await aspetta(`ANTEPRIMA.page===2`);
 await click('#pdf2Next');await aspetta(`FONTE2.page===2`);await click('#pdf2Next');await aspetta(`FONTE2.page===3`);
 assert.equal(await c.val('ANTEPRIMA.page'),2);
 await click('#pdf2ZoomIn');await c.pausa(200);
 const zoom2=await c.val('FONTE2.viewer.currentScaleValue');
 await c.val(`NOTES.mde.value(NOTES.mde.value()+'\\nPrimo appunto aggiornato dal riquadro sinistro.');appuntiParalleli.stato.mde.value(appuntiParalleli.stato.mde.value()+'\\nSecondo appunto aggiornato dal riquadro destro.');`);
 await click('#chatBtn');await testo('zchatInput','Leggi primo e secondo appunto aggiornato');await click('#zchatSend');
 await aspetta(`document.querySelectorAll('.zchat-message-assistant').length===1`);
 const richiesta=requests().at(-1).messages.at(-1).content;
 assert(richiesta.includes('Primo appunto aggiornato dal riquadro sinistro.')&&richiesta.includes('Secondo appunto aggiornato dal riquadro destro.'));
 assert.equal(await c.val('appuntiParalleli.stato.dirty'),false);
 assert(fs.readFileSync(path.join(nota,primo),'utf8').includes('Primo appunto aggiornato'));
 assert(fs.readFileSync(path.join(nota,secondo),'utf8').includes('Secondo appunto aggiornato'));
 await click('#zchatClose');await aspetta(`document.getElementById('zchatRenameDialog').open`);await click('#zchatRenameDefault');
 await scegli('zainoSelect','storia');await aspetta(`zainoAttivo()==='storia'`);
 assert.equal(await c.val('appuntiParalleli.stato.cur'),null);assert.equal(await c.val('FONTE2.file'),'');
 await scegli('zainoSelect','biologia');await verificaRipristino(primo,secondo,zoom2);
 await c.val('location.reload()');await c.pausa(1000);await c.collega();
 await verificaRipristino(primo,secondo,zoom2);
 const splitShot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/studia-zaino-split.png',Buffer.from(splitShot.result.data,'base64'));
 console.log('OK: chat essenziale, cronologia, nome/data, ramo, copia/TTS, markdown, profili/modelli; due note e due PDF, salvataggio, isolamento e ripristino.');
})().catch(async e=>{console.error(e);try{console.error(await c.val(`({profile:document.getElementById('zchatProfileStatus')?.textContent,ai:document.getElementById('zchatAIStatus')?.textContent,chat:document.getElementById('zchatStatus')?.textContent})`));const r=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/studia-zaino-failure.png',Buffer.from(r.result.data,'base64'));}catch(_){}process.exitCode=1;}).finally(async()=>{
 try{
  if(prima){
   // Nessun editor conserva una copia modificata mentre si ripristinano i file.
   await c.val(`document.getElementById('zchatStop').click()`);await aspetta(`document.getElementById('zchatStop').hidden`);
   await c.val(`if(contenitoreMolla()===false)throw Error('Ripristino chat: documento non salvato');closePops()`);
   for(const {file,copia,esiste} of originali){fs.rmSync(file,{recursive:true,force:true});if(esiste)fs.cpSync(copia,file,{recursive:true});}
   await c.val(`localStorage.clear();Object.entries(${q(prima.storage)}).forEach(([k,v])=>localStorage.setItem(k,v));window.__chatRipristino=true;location.reload()`);
   await aspetta(`!window.__chatRipristino && typeof zainoAttivo==='function' && zainoAttivo()===${q(prima.zaino)} && !!document.getElementById('chatBtn')`);
   await c.val(`document.documentElement.dataset.theme=${q(prima.tema)}`);
  }
  if(backup)fs.rmSync(backup,{recursive:true,force:true});
 }catch(e){console.error('Ripristino chat:',e);process.exitCode=1;}
 process.exit(process.exitCode||0);
});
