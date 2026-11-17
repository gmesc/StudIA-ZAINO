'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp');
async function wait(expr){for(let n=0;n<180;n++){if(await c.val(expr))return;await c.pausa(80);}throw Error('Attesa: '+expr);}
const click=async s=>{await c.val(`document.querySelector(${JSON.stringify(s)}).scrollIntoView({block:'nearest'})`);await c.pausa(100);return c.clicca(s);};
const key=async key=>{await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key});};
async function screenshot(name){await wait(`!document.querySelector('#toast.show')`);await c.pausa(300);const shot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/zaino-percorso-'+name+'.png',Buffer.from(shot.result.data,'base64'));}
const set=(id,value)=>c.val(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
(async()=>{
 await c.collega();await wait(`!!window.zainoStudio && document.getElementById('zschedePreset')?.options.length===5`);
 const vault=await c.val('window.vault.path');assert(vault.includes('studia-zaino-prova-'));
 const ripasso=path.join(vault,'Zaini/biologia/RIPASSO'),active=path.join(ripasso,'active.json'),activeBefore=fs.existsSync(active)?fs.readFileSync(active):null;
 const initial=await c.val(`({banco:JSON.parse(JSON.stringify(bancoStato())),theme:document.documentElement.dataset.theme,storage:{...localStorage}})`);
 await c.val(`cambiaZaino('biologia',true);bancoForma('uno');bancoAssegna('A','studio')`);
 await wait(`!document.getElementById('zschedeNewButton').disabled && !document.getElementById('zschedeBack').disabled`);await click('#zschedeBack');
 assert.equal(await c.val(`bancoStrumenti().studio.nome`),'Raccoglitore');
 assert.deepEqual(await c.val(`[...document.querySelectorAll('#zragToolbar button')].filter(b=>b.getClientRects().length).map(b=>b.id)`),['zschedeNewButton','zschedeBack'],'due comandi principali sempre visibili');
 assert(await c.val(`!!document.querySelector('#zschedeNewButton svg[data-icona="plus"]')&&!!document.getElementById('zschedeNewButton').title`),'più Lucide con tooltip');
 assert(await c.val(`!!document.getElementById('zragSearchButton').closest('#zschedeLibrary')&&!document.getElementById('zragOpenReview')`),'ricerca nella vista del raccoglitore, Ripasso dalla scelta degli split');
 // Comandi della ricerca sulla stessa riga, pannello Fonti subito sotto.
 await click('#zragSearchButton');
 assert(await c.val(`document.getElementById('zragSearchButton').closest('#zragSearchToolbar') && document.getElementById('zragScopeButton').closest('#zragSearchToolbar') && !!document.querySelector('#zragScopeButton svg[data-icona="chevron-right"]')`));
 // ⚠️ Dopo il clic il puntatore della prova resta SOPRA il bottone, che quindi prende il fondo del
 // passaggio con una transizione. La prova leggeva subito e trovava il fondo ancora trasparente solo
 // perché la transizione non era partita: il 17 novembre 2026 l'ha letto a «/ 0.31» ed è caduta, e
 // lasciandola arrivare in fondo cadeva sempre (fondo del passaggio, pieno). Quello che si vuole
 // guardare è il bottone A RIPOSO: si porta via il puntatore, si aspetta la fine della transizione e
 // poi si legge. Se non è trasparente, il messaggio dice che cosa sta sotto il puntatore.
 await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});await c.pausa(150); // il tempo che la transizione di ritorno parta
 for(let i=0;i<30;i++){if(await c.val(`!document.getElementById('zragSearchButton').getAnimations().length`))break;await c.pausa(100);}
 const ricercaStile=await c.val(`(()=>{const e=document.getElementById('zragSearchButton'),s=getComputedStyle(e),h=[...document.querySelectorAll(':hover')].pop();return {bg:s.backgroundColor,green:s.color===getComputedStyle(document.getElementById('zragScopeButton')).color,animazioni:e.getAnimations().length,sottoIlPuntatore:h?h.tagName+'#'+h.id+'.'+String(h.className).slice(0,40):null};})()`);assert.match(ricercaStile.bg,/(?:, 0|\/ 0)\)$/,'il bottone della ricerca a riposo è trasparente: '+JSON.stringify(ricercaStile));
 assert(await c.val(`document.getElementById('zragSearchButton').getAttribute('aria-current')==='page'`));
 await click('#zragScopeButton');assert(await c.val(`document.getElementById('zragScope').getBoundingClientRect().top>=document.getElementById('zragSearchToolbar').getBoundingClientRect().bottom`));assert(await c.val(`(()=>{const row=document.querySelector('#zragScope label'),check=row.querySelector('input').getBoundingClientRect(),text=row.querySelector('span').getBoundingClientRect();return text.left>=check.right && text.top<check.bottom;})()`),'Checkbox e nome della fonte sulla stessa riga');await screenshot('ricerca');await click('#zragScopeButton');await click('#zschedeBack');
 await click('#zschedeNewButton');await wait(`!document.getElementById('zschedeNew').hidden`);
 const fonti=(await c.val(`window.vault.chat.sources('biologia')`)).sources;
 const voci=new Map((await c.val(`[...document.getElementById('zschedeSource').options].map(o=>[o.value,o.textContent])`)));
 for(const [interno,nome] of [['01 Botanica.pdf','Botanica.pdf'],['02 Biologia cellulare.pdf','Biologia cellulare.pdf']])assert.equal(voci.get(fonti.find(s=>s.file.endsWith(interno)).id),nome,'nome leggibile e identità invariata nel selettore Fonte');
 await click('#zschedeBack');
 const requests=path.join(path.dirname(vault),'dati/chat-requests.jsonl'),sent=()=>fs.existsSync(requests)?fs.readFileSync(requests,'utf8'):'';
 const previousState=await c.val(`window.vault.studio.state('biologia')`),old=previousState.questions.length,savedCount=previousState.questions.filter(q=>q.saved).length;
 // Sul pacchetto reale si prova la navigazione senza credenziali né invii AI.
 if(process.env.STUDIA_SOLO_NAVIGAZIONE==='1'){
  try{
   await click('#zschedeNewButton');await wait(`!document.getElementById('zschedeNew').hidden`);
   assert(await c.val(`document.getElementById('zragScopeButton').hidden&&document.getElementById('zragScopeHost').hidden`));
   const ids=await c.val(`[...document.getElementById('zschedeSource').options].map(o=>o.value)`);assert(ids.length>1);
   await set('zschedeSource',ids.at(-1));await set('zschedePreset','prerequisiti');
   await c.val(`window.zainoStudio.usaFonti({mode:'selected',sourceIds:[${JSON.stringify(ids[0])}],wikipedia:false})`);await c.pausa(150);
   assert.equal(await c.val(`document.getElementById('zragStatus').textContent`),'','la scheda non mostra messaggi sul filtro della ricerca');
   assert.deepEqual(await c.val(`[...document.getElementById('zschedeSource').options].map(o=>o.value)`),ids);assert.equal(await c.val(`document.getElementById('zschedeSource').value`),ids.at(-1));
   await click('#zschedeNewButton');assert.equal(await c.val(`document.getElementById('zschedePreset').value`),'prerequisiti');await screenshot('nuova');
   await click('#zschedeBack');await screenshot('elenco');await click('#zragSearchButton');assert(!await c.val(`document.getElementById('zragScopeButton').hidden`));
   await click('#zragScopeButton');assert(!await c.val(`document.getElementById('zragScope').hidden`));await screenshot('ricerca');await click('#zragScopeButton');
   await c.val(`bancoMostra('flashcard')`);await click('#zstudyNewButton');await c.val(`document.getElementById('zstudyUseSources').closest('details').open=true`);await click('#zstudyUseSources');
   await wait(`document.querySelector('#zstudyScopeButton span').textContent==='Fonti: 1'`);assert.equal(sent(),'','nessuna chiamata AI durante la navigazione');
  }finally{await c.val(`localStorage.clear();Object.entries(${JSON.stringify(initial.storage)}).forEach(([k,v])=>localStorage.setItem(k,v));BANCO.stato=${JSON.stringify(initial.banco)};bancoSalva();bancoDisegna()`);}
  console.log('Raccoglitore: barra stabile, fonte singola indipendente, filtro solo nella ricerca e riuso nel Ripasso senza AI OK');process.exit(0);
 }
 await c.val(`window.vault.chat.clearKey({provider:'openai'});window.vault.chat.saveSettings({provider:'openai',model:'modello-locale-di-prova'})`);
 await click('#zschedeNewButton');await wait(`!document.getElementById('zschedeNew').hidden`);const source=await c.val(`document.getElementById('zschedeSource').value`);
 assert(await c.val(`document.getElementById('zragScopeButton').hidden&&document.getElementById('zragScopeHost').hidden`),'Nuova scheda usa solo il selettore Fonte');
 const tutte=await c.val(`[...document.getElementById('zschedeSource').options].map(o=>o.value)`);assert(tutte.length>1);
 const altra=tutte.find(id=>id!==source);await set('zschedeSource',altra);
 await c.val(`window.zainoStudio.usaFonti({mode:'selected',sourceIds:[${JSON.stringify(source)}],wikipedia:false})`);
 await c.pausa(250);
 assert.deepEqual(await c.val(`[...document.getElementById('zschedeSource').options].map(o=>o.value)`),tutte,'il filtro della ricerca non limita la fonte singola della scheda');
 assert.equal(await c.val(`document.getElementById('zschedeSource').value`),altra,'il filtro della ricerca non cambia la fonte scelta per la scheda');
 await click('#zschedeNewButton');assert.equal(await c.val(`document.getElementById('zschedeSource').value`),altra,'ripremere + Scheda conserva la bozza');
 await c.val(`window.zainoStudio.usaFonti({mode:'all',sourceIds:[],wikipedia:false})`);await set('zschedeSource',source);
 await set('zschedePreset','domande');await click('#zschedeEstimate');await wait(`!!document.querySelector('#zschedeStatusConfig button') && !document.getElementById('zschedeEstimate').disabled`);
 assert.equal(await c.val(`document.getElementById('zschedeGenerate').hidden`),true);
 await screenshot('configurazione');const before=sent();await click('#zschedeStatusConfig button');assert.equal(await c.val(`document.documentElement.dataset.settings`),'1');
 await c.val(`window.vault.chat.setKey({provider:'openai',value:'chiave-finta-ux'})`);await click('#settingsClose');await wait(`document.getElementById('zschedeStatusConfig').hidden`);
 assert.equal(await c.val(`document.getElementById('zschedeSource').value`),source);assert.equal(await c.val(`document.getElementById('zschedePreset').value`),'domande');assert.equal(sent(),before);assert.equal(await c.val(`document.activeElement.id`),'zschedeEstimate');
 await click('#zschedeEstimate');await wait(`!document.getElementById('zschedeGenerate').hidden && !document.getElementById('zschedeGenerate').disabled`);await c.val(`document.getElementById('zschedeCost').open=true`);
 const tariffe=await c.val(`(()=>{const fields=[...document.querySelectorAll('.zstudio-prices label')];return fields.map(e=>({title:e.querySelector('span').textContent,label:e.querySelector('span').getBoundingClientRect().width,width:e.querySelector('input').getBoundingClientRect().width}));})()`);
 assert.deepEqual(tariffe.map(f=>f.title),['$/M input token','$/M output token']);assert(Math.abs(tariffe[0].width-tariffe[1].width)<1);assert(Math.abs(tariffe[0].width-Math.max(...tariffe.map(f=>f.label)))<2,JSON.stringify(tariffe));
 await screenshot('stima');await click('#zschedeGenerate');await wait(`!!document.querySelector('#zschedeResult article button') && !document.getElementById('zschedeNewButton').disabled`);
 const exactTitle=await c.val(`document.querySelector('#zschedeResult h4').textContent`),afterGeneration=sent();
 await click('#zschedeResult article>button:last-child');
 await wait(`!!document.querySelector('#zstudyQuestion h3') && !document.getElementById('zstudyBrowse').disabled`);
 assert.equal(await c.val(`document.querySelector('#zstudyQuestion h3').textContent`),exactTitle);assert.equal(sent(),afterGeneration);
 let state=await c.val(`window.vault.studio.state('biologia')`);const q=state.questions.find(q=>q.question===exactTitle&&q.saved);assert(q);assert.equal(state.questions.length,old+1);
 await click('#zstudyCollection');await wait(`!!document.querySelector('#zschedeCollection [data-question-id]')`);await set('zschedeKind','domanda');await set('zschedeFilter',exactTitle);
 assert(await c.val(`!!document.querySelector('#zschedeCollection [data-question-id="${q.id}"]')`));await click('#zschedeCollection [data-question-id="'+q.id+'"] button');await wait(`!!document.getElementById('zstudyAttempt')`);assert.equal(sent(),afterGeneration);
 await set('zstudyAttempt','Bozza personale da conservare');await click('#zstudyPause');assert.equal(await c.val(`document.querySelector('#zstudyQuestion h3')`),null);
 await click('#zstudyBrowse');await click('#zstudyQueueFilter [data-filter="all"]');await wait(`!!document.querySelector('#zstudyQueue [data-question-id="${q.id}"]')`);await click('#zstudyQueue [data-question-id="'+q.id+'"]');await wait(`!!document.getElementById('zstudyAttempt')`);assert.equal(await c.val(`document.getElementById('zstudyAttempt').value`),'Bozza personale da conservare');
 // Una seconda domanda sintetica rende verificabile il passaggio senza rigenerazione.
 const q2={...JSON.parse(fs.readFileSync(path.join(ripasso,'domande',q.id+'.json'),'utf8')),id:'prova-ux-seconda',question:'Seconda domanda conservata',attempts:[]};
 fs.writeFileSync(path.join(ripasso,'domande',q2.id+'.json'),JSON.stringify(q2));
 await click('#zstudyBrowse');await wait(`!!document.querySelector('#zstudyQueue [data-question-id="prova-ux-seconda"]')`);await click('#zstudyBack');
 const visited=[await c.val(`document.querySelector('#zstudyQuestion h3').textContent`)];
 while(!await c.val(`document.getElementById('zstudyNext').disabled`)){assert(visited.length<20);await click('#zstudyNext');await wait(`!document.getElementById('zstudyBrowse').disabled`);visited.push(await c.val(`document.querySelector('#zstudyQuestion h3').textContent`));}
 assert.equal(new Set(visited).size,visited.length);assert(visited.includes(q2.question));assert.equal(sent(),afterGeneration);assert.match(await c.val(`document.getElementById('zstudySession').textContent`),/tutte le domande/);
 await screenshot('ripasso');fs.unlinkSync(path.join(ripasso,'domande',q2.id+'.json'));
 await click('#zstudyCollection');await set('zschedeKind','all');await set('zschedeFilter','');
 // Il contesto attivo è una nota, anche se la fonte preselezionata era un’altra.
 await c.val(`window.zainoStudio.usaFonti({mode:'all',sourceIds:[],wikipedia:false});bancoForma('due-col');bancoAssegna('A','appunti');bancoAssegna('C','studio');notesReload()`);await wait(`NOTES.list.length>=2`);
 await c.val(`noteApriAttivo(NOTES.list.find(n=>n.title==='Fotosintesi').file);document.getElementById(noteStatoAttivo().id==='appunti2'?'notePane2':'notePane').dispatchEvent(new Event('pointerdown',{bubbles:true}))`);
 await click('#zschedeNewButton');await wait(`document.getElementById('zschedeSource').selectedOptions[0].textContent.includes('Fotosintesi')`);
 assert(await c.val(`document.getElementById('zragScopeSummary').hidden`),'La scheda usa solo la fonte scelta nel modulo');
 // Selezione trasferita esplicitamente a Ripasso e chat, nomi leggibili fuori dal menu.
 await c.val(`window.zainoStudio.usaFonti({mode:'selected',sourceIds:[${JSON.stringify(source)}],wikipedia:false});bancoMostra('flashcard')`);await click('#zstudyNewButton');await c.val(`document.getElementById('zstudyUseSources').closest('details').open=true`);await click('#zstudyUseSources');await wait(`document.querySelector('#zstudyScopeButton span').textContent==='Fonti: 1'`);
 assert.equal(await c.val(`document.getElementById('zstudyUseSources').textContent`),'Usa fonti della ricerca');
 await click('#chatBtn');await click('#zchatScopeButton');await click('#zchatUseStudySources');await wait(`document.getElementById('zchatContext').textContent.includes('Materiali della chat:')`);assert.equal(await c.val(`document.getElementById('zchatScopeCount').textContent`),'1');
 await c.val(`document.getElementById('zchatWindow').hidden=true`);
 // Scorciatoie di attività non perdono documenti. Finestra compatta, poi entrambe le palette.
 await click('#bancoBtn');await click('[data-attivita="lettura"]');assert.equal(await c.val(`bancoStato().forma`),'due-col');assert(await c.val(`bancoVisibile('fonte')&&bancoVisibile('appunti')`));
 await c.invia('Emulation.setDeviceMetricsOverride',{width:1024,height:768,deviceScaleFactor:1,mobile:false});
 await c.val(`bancoForma('quattro');bancoAssegna('D','appunti2');appuntiParalleli.open(NOTES.list.find(n=>n.title==='Cellule').file)`);
 await wait(`!!document.querySelector('#noteHost2 .ncb-more')`);
 assert(await c.val(`getComputedStyle(document.querySelector('#noteHost2 .ncb-more')).display!=='none'`));await click('#noteHost2 .ncb-more');assert.equal(await c.val(`document.querySelector('#noteHost2 .ncb-more').getAttribute('aria-expanded')`),'true');
 await key('Escape');assert.equal(await c.val(`document.querySelector('#noteHost2 .ncb-more').getAttribute('aria-expanded')`),'false');assert.equal(await c.val(`document.activeElement.classList.contains('ncb-more')`),true);await screenshot('compatto');
 await click('#bancoBtn');await click('[data-attivita="studio"]');
 await c.val(`document.getElementById('zschedeBack').click();document.getElementById('zschedeFilter').scrollIntoView({block:'center'});document.getElementById('zschedeFilter').focus()`);await key('Tab');
 assert.equal(await c.val(`document.activeElement.id`),'zschedeKind');assert.equal(await c.val(`getComputedStyle(document.activeElement).outlineStyle`),'solid');
 assert(await c.val(`['zschedeFilter','zschedeKind','zstudySearch','zstudyOrigin'].every(id=>document.getElementById(id).labels.length>0)`));
 const contrasts={};
 for(const theme of ['chiaro','scuro']){
  await c.val(`document.documentElement.dataset.theme=${JSON.stringify(theme)}`);await screenshot(theme);assert(await c.val(`document.documentElement.scrollWidth<=innerWidth`));
  contrasts[theme]=await c.val(`(()=>{const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),css=getComputedStyle(document.documentElement);function rgb(token){ctx.fillStyle=css.getPropertyValue(token).trim();ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3);}return {testo:rgb('--muted'),sfondo:rgb('--panel'),focus:rgb('--focus')};})()`);
  const luminance=rgb=>rgb.map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);
  const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  contrasts[theme].rapportoTesto=ratio(contrasts[theme].testo,contrasts[theme].sfondo);contrasts[theme].rapportoFocus=ratio(contrasts[theme].focus,contrasts[theme].sfondo);
  assert(contrasts[theme].rapportoTesto>=4.5);assert(contrasts[theme].rapportoFocus>=3);
 }
 fs.writeFileSync('/tmp/zaino-percorso-contrasto.json',JSON.stringify(contrasts,null,2));
 const fsBefore=await c.val(`document.documentElement.style.getPropertyValue('--fs')`);await c.val(`document.documentElement.style.setProperty('--fs','34px')`);
 assert(await c.val(`document.getElementById('zstudio').scrollWidth<=document.getElementById('zstudio').clientWidth+1`),'lo studio non scorre in orizzontale con testo raddoppiato');
 await c.val(`document.documentElement.style.setProperty('--fs',${JSON.stringify(fsBefore)})`);
 // Anche una domanda nuova non ancora conservata resta reperibile dopo Pausa.
 await c.val(`bancoForma('uno');bancoAssegna('A','flashcard');document.getElementById('zstudyNewButton').click()`);
 await set('zstudyTopic','luce e fotosintesi');await click('#zstudyStart');await wait(`!!document.getElementById('zstudyAttempt') && !document.getElementById('zstudyBrowse').disabled`);
 assert.equal(await c.val(`document.getElementById('zstudyNew').open`),false);
 const fresh=(await c.val(`window.vault.studio.state('biologia')`)).active;assert(fresh&&!fresh.saved);
 await set('zstudyAttempt','Bozza della domanda nuova');await click('#zstudyPause');await wait(`!document.getElementById('zstudyAttempt') && !document.getElementById('zstudyBrowse').disabled`);
 assert((await c.val(`window.vault.studio.state('biologia')`)).questions.find(x=>x.id===fresh.id).saved);
 await click('#zstudyBrowse');await click('#zstudyQueueFilter [data-filter="all"]');await wait(`!!document.querySelector('#zstudyQueue [data-question-id="${fresh.id}"]')`);await click('#zstudyQueue [data-question-id="'+fresh.id+'"]');await wait(`!!document.getElementById('zstudyAttempt')`);assert.equal(await c.val(`document.getElementById('zstudyAttempt').value`),'Bozza della domanda nuova');
 fs.unlinkSync(path.join(ripasso,'domande',fresh.id+'.json'));
 await c.val(`cambiaZaino('storia',true)`);await wait(`document.getElementById('zschedeCollectionStatus').textContent.includes('0 domande')`);assert(!(await c.val(`document.getElementById('zschedeCollection').textContent`)).includes(exactTitle));
 await c.val(`cambiaZaino('biologia',true)`);await wait(`document.getElementById('zschedeCollectionStatus').textContent.includes('${savedCount+1} domande')`);
 state=await c.val(`window.vault.studio.state('biologia')`);assert(state.questions.some(x=>x.id===q.id));
 // Il runner condivide il vault fra prove: ripristina ciò che questa prova ha creato.
 fs.unlinkSync(path.join(ripasso,'domande',q.id+'.json'));if(activeBefore)fs.writeFileSync(active,activeBefore);else fs.rmSync(active,{force:true});
 await c.val(`document.documentElement.dataset.theme=${JSON.stringify(initial.theme)};localStorage.clear();Object.entries(${JSON.stringify(initial.storage)}).forEach(([k,v])=>localStorage.setItem(k,v));BANCO.stato=${JSON.stringify(initial.banco)};bancoSalva();bancoDisegna()`);await c.invia('Emulation.clearDeviceMetricsOverride');
 console.log('percorso UI: raccolta comune, identità stabile, apertura senza AI, configurazione recuperabile, fonti, pausa, Banco compatto e isolamento OK');process.exit(0);
})().catch(async e=>{console.error(e);try{console.error(await c.val(`({schede:document.getElementById('zschedeStatus')?.textContent,ripasso:document.getElementById('zstudyStatus')?.textContent})`));}catch(_){}process.exit(1);});
