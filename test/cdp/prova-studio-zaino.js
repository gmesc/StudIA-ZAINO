'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp');
async function wait(expr){for(let n=0;n<180;n++){if(await c.val(expr))return;await c.pausa(100);}throw Error('Attesa: '+expr);}
const click=sel=>c.val(`document.querySelector(${JSON.stringify(sel)}).click()`);
const set=(id,value)=>c.val(`(()=>{const e=document.getElementById(${JSON.stringify(id)});e.value=${JSON.stringify(value)};e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
(async()=>{
 await c.collega();await wait(`typeof zainoAttivo==='function' && zainoAttivo()==='biologia' && !!window.vault.studio`);
 const vault=await c.val('window.vault.path');assert(vault.includes('studia-zaino-prova-'));
 const initial=await c.val(`({banco:bancoStato(),tema:document.documentElement.dataset.theme,storage:{...localStorage},zaino:zainoAttivo()})`);
 // La prova genera appunti, schede, domande, costi e due fonti: ripristina anche se un'asserzione fallisce.
 const backup=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'studia-studio-fixture-'));
 const fixtures=['APPUNTI','RIPASSO','Costi','_lavorazione/rag','_fonti-ai.json','MATERIALI/03 Fonte completa.txt','MATERIALI/PDF/04 Pagine bianche.pdf'].map(f=>path.join(vault,'Zaini/biologia',f));
 fixtures.push(path.join(path.dirname(vault),'dati/config.json'));
 const presenti=fixtures.map((f,i)=>{if(!fs.existsSync(f))return false;fs.cpSync(f,path.join(backup,String(i)),{recursive:true});return true;});
 try{
 await c.val(`window.vault.chat.setKey({provider:'openai',value:'chiave-finta-della-prova'})`);await c.val(`window.vault.chat.saveSettings({provider:'openai',model:'modello-locale-di-prova'})`);
 await c.val('location.reload()');await c.pausa(800);await c.collega();await wait(`!!document.getElementById('zstudio')`);
 assert.equal(await c.val(`!!document.querySelector('#studioPane #zragIndexOptions')`),false,'La spiegazione dell’indice vive solo in AI locale');
 assert.equal(await c.val(`document.getElementById('zschede').tagName`),'SECTION','Le schede sono la superficie principale sempre visibile');
 assert(await c.val(`document.getElementById('zstudio').firstElementChild.id==='zschede' && !document.getElementById('zschedeRead')`));
 await c.val(`bancoMostra('studio');document.getElementById('zragSearch').open=true`);await wait(`bancoVisibile('studio')`);assert.equal(await c.val(`!!document.querySelector('#zchatWindow #zstudio')`),false);await set('zragQuery','energia');await c.val(`document.getElementById('zragForm').requestSubmit()`);
 await wait(`document.querySelectorAll('#zragResults article').length>0`);assert(/Ricerca (lessicale|ibrida)/.test(await c.val(`document.getElementById('zragStatus').textContent`)));
 await wait(`document.getElementById('zschedePreset').options.length===5`);await click('#zschedeBack');await click('#zschedeNewButton');await wait(`!document.getElementById('zschedeNew').hidden`);assert.equal(await c.val(`!document.getElementById('zschedeNew').hidden`),true);
 await click('#zschedeEstimate');await wait(`!document.getElementById('zschedeGenerate').hidden`);assert((await c.val(`document.getElementById('zschedeTokens').textContent`)).includes('token'));
 await click('#zschedeGenerate');await wait(`document.querySelectorAll('#zschedeResult article').length===1`);
 assert.equal(await c.val(`document.querySelector('#zschedeResult strong').textContent`),'Energia cellulare');
 await wait(`document.querySelectorAll('#zschedeCollection article').length===1 && !document.getElementById('zschedeNewButton').disabled`);
 await click('#zschedeBack');await set('zschedeFilter','inesistente');assert.equal(await c.val(`document.querySelectorAll('#zschedeCollection article').length`),0);await set('zschedeFilter','Sintesi');
 await c.val(`document.getElementById('zschedeResult').replaceChildren()`);await click('#zschedeCollection button');await wait(`!!document.querySelector('#zschedeResult article')`);
 assert.deepEqual(await c.val(`[...document.querySelectorAll('#zschedeResult .zstudio-card-text strong')].map(e=>e.textContent)`),['Concetti:','Prerequisiti:','Esempi:']);
 // Il raccoglitore resta generale anche quando la ricerca ammette una sola fonte.
 const firstCard=(await c.val(`window.vault.studio.cards('biologia')`)).cards[0],other=(await c.val(`window.vault.chat.sources('biologia')`)).sources.find(s=>s.kind==='appunto'&&s.id!==firstCard.sourceId);assert(other);
 await click('#zschedeBack');await click('#zschedeNewButton');await wait(`!document.getElementById('zschedeNew').hidden`);await set('zschedeSource',other.id);await set('zschedePreset','concetti');await click('#zschedeEstimate');await wait(`!document.getElementById('zschedeGenerate').hidden && !document.getElementById('zschedeGenerate').disabled`);await click('#zschedeGenerate');
 await wait(`document.getElementById('zschedeCollectionStatus').textContent.includes('2 schede') && !document.getElementById('zschedeNewButton').disabled`);
 await set('zschedeFilter','');assert.equal(await c.val(`document.querySelectorAll('#zschedeCollection article').length`),2);
 await click('#zschedeBack');await click('#zragSearchButton');await click('#zragScopeButton');await click('#zragScope input');await click('#zragScope [data-source-id="'+other.id+'"]');await click('#zragScopeButton');
 assert(await c.val(`document.getElementById('zschedeSource').options.length>1`),'il filtro della ricerca non limita la scheda');assert.equal(await c.val(`document.querySelectorAll('#zschedeCollection article').length`),2);await click('#zschedeBack');
 await set('zschedeFilter',firstCard.file);assert.equal(await c.val(`document.querySelectorAll('#zschedeCollection article').length`),1);
 const requests=path.join(path.dirname(vault),'dati/chat-requests.jsonl'),sent=fs.readFileSync(requests,'utf8');
 await click('#zschedeCollection .zstudio-card-open');await wait(`!!document.querySelector('#zschedeResult article') && !document.getElementById('zschedeNewButton').disabled`);assert.equal(fs.readFileSync(requests,'utf8'),sent,'Aprire una scheda salvata non chiama il provider');
 await click('#zschedeBack');await click('#zragSearchButton');await click('#zragScopeButton');await click('#zragScope input');await click('#zragScopeButton');await click('#zschedeBack');
 // Una modifica esterna aggiorna il raccoglitore aperto; la stima non rigenera.
 const cached=(await c.val(`window.vault.studio.cards('biologia')`)).cards.find(c=>c.preset==='sintesi');
 const sourceFile=path.join(vault,'Zaini/biologia',cached.file),original=fs.readFileSync(sourceFile),cacheFile=path.join(vault,'Zaini/biologia/_lavorazione/rag/schede',cached.sourceId+'-'+cached.preset+'.json'),before=fs.readFileSync(cacheFile,'utf8');
 try{
  fs.appendFileSync(sourceFile,'\nNuovo paragrafo di prova: energia conservata nei legami chimici.\n');
  await wait(`document.getElementById('zschedeCollection').textContent.includes('Fonte modificata')`);
  await c.val(`[...document.getElementById('zschedeSource').options].find(o=>o.value===${JSON.stringify(cached.sourceId)}).remove()`);
  await click('#zschedeBack');await click('#zschedeCollection .zstudio-card-open');await wait(`!document.getElementById('zschedeNewButton').disabled`);await click('#zschedeResult .zstudio-card-regenerate');await wait(`!document.getElementById('zschedeGenerate').hidden && !document.getElementById('zschedeGenerate').disabled`);
  assert.equal(fs.readFileSync(cacheFile,'utf8'),before,'Mostrare la stima non deve chiamare il provider o modificare la scheda');
  const voce=await c.val(`({id:document.getElementById('zschedeSource').value,nome:document.getElementById('zschedeSource').selectedOptions[0].textContent})`);
  assert.equal(voce.id,cached.sourceId);assert(!voce.nome.includes('/')&&!/^\d+ /.test(voce.nome),'anche la voce reinserita durante Rigenera mostra il nome leggibile');
  assert((await c.val(`document.getElementById('zschedeEstimateText').textContent`)).includes(cached.file.split('/').pop()));
  await click('#zschedeGenerate');await wait(`!document.getElementById('zschedeNewButton').disabled && document.getElementById('zschedeCollection').textContent.includes('Aggiornata') && !document.getElementById('zschedeCollection').textContent.includes('Fonte modificata')`);
  assert.notEqual(fs.readFileSync(cacheFile,'utf8'),before,'La conferma rigenera la scheda');
 }finally{fs.writeFileSync(sourceFile,original);}
 await click('#zschedeResult>button');await wait(`document.getElementById('zragStatus').textContent.includes('conservata')`);
 assert(fs.readdirSync(path.join(vault,'Zaini','biologia','APPUNTI')).some(f=>f.startsWith('Scheda AI')));
 const note=await c.val(`({title:noteStatoAttivo().cur.title,body:noteStatoAttivo().mde.value()})`);assert(note.title.startsWith('Sintesi — '));assert(note.body.startsWith('### '+note.title+'\n'));assert(note.body.includes('**Prerequisiti:**'));
 // Integrazione: la copia RAG usa anche la cronologia aggiunta dalla demo.
 const copied=await c.val(`noteStatoAttivo().mde.value()`);
 await c.val(`(()=>{const cm=noteStatoAttivo().mde.codemirror;cm.replaceRange(' Verifica cronologia RAG.',{line:cm.lastLine(),ch:cm.getLine(cm.lastLine()).length},undefined,'prova-merge');})()`);
 assert((await c.val(`noteStatoAttivo().mde.value()`)).endsWith('Verifica cronologia RAG.'));
 await c.val(`noteHost(noteStatoAttivo()).querySelector('.ncb-undo').click()`);assert.equal(await c.val(`noteStatoAttivo().mde.value()`),copied);
 await c.val(`noteHost(noteStatoAttivo()).querySelector('.ncb-redo').click()`);assert((await c.val(`noteStatoAttivo().mde.value()`)).endsWith('Verifica cronologia RAG.'));
 await c.val(`noteHost(noteStatoAttivo()).querySelector('.ncb-undo').click()`);assert.equal(await c.val(`noteStatoAttivo().mde.value()`),copied);
 assert.equal(await c.val(`document.getElementById('zragOpenReview')`),null);
 await click('#zstudyQueueFilter [data-filter="all"]');
 for(const theme of ['chiaro','scuro']){
  await c.val(`document.documentElement.dataset.theme=${JSON.stringify(theme)}`);
  await click('#zschedeBack');await click('#zragSearchButton');assert.match(await c.val(`getComputedStyle(document.getElementById('zragSearchButton')).backgroundColor`),/(?:, 0|\/ 0)\)$/);
 }
 await c.val(`document.documentElement.dataset.theme='chiaro'`);
 await c.val(`document.getElementById('zchatWindow').hidden=true;bancoMostra('flashcard')`);await wait(`bancoVisibile('flashcard')`);
 assert.equal(await c.val(`document.getElementById('zinterroga').tagName`),'SECTION');
 assert.equal(await c.val(`document.getElementById('zstudyCancel').hidden`),true);
 const sources=(await c.val(`window.vault.chat.sources('biologia')`)).sources,selected=sources.find(s=>s.file.includes('Fotosintesi'));
 await click('#zstudyScopeButton');await wait(`document.querySelectorAll('#zstudyScope input').length>1`);
 await click('#zstudyScope input');await click('#zstudyScope [data-source-id="'+selected.id+'"]');await click('#zstudyScopeButton');
 const contoFonti=(await c.val(`window.vault.chat.sources('biologia')`)).sources.length;await wait(`document.querySelector('#zragScopeButton span').textContent==='Fonti: ${contoFonti}'`);
 await c.val(`document.getElementById('zstudyNew').open=true`);await set('zstudyTopic','fotosintesi');await click('#zstudyStart');await wait(`!!document.querySelector('#zstudyQuestion h3')`);
 assert.equal(await c.val(`document.querySelector('#zstudyQuestion h3').textContent`),'Quale processo converte la luce?');
 assert(!(await c.val(`document.getElementById('zstudyQuestion').textContent`)).includes('Risposta attesa e criteri'));
 await wait(`!document.getElementById('zstudyScopeButton').disabled`);
 await set('zstudyAttempt','Bozza da preservare');
 await click('#zstudyScopeButton');await click('#zstudyScope [data-source-id="'+selected.id+'"]');await wait(`!document.querySelector('#zstudyQuestion h3')`);
 assert.equal(await c.val(`document.getElementById('zstudyQueue').hidden`),true);
 await click('#zstudyScope [data-source-id="'+selected.id+'"]');await wait(`!!document.getElementById('zstudyAttempt')`);
 assert.equal(await c.val(`document.getElementById('zstudyAttempt').value`),'Bozza da preservare');await click('#zstudyScopeButton');
 await set('zstudyAttempt','La fotosintesi.');await c.val(`document.querySelector('#zstudyQuestion form').requestSubmit()`);await wait(`document.getElementById('zstudyQuestion').textContent.includes('Il tentativo è coerente') && document.getElementById('zstudyCancel').hidden`);
 // Il conteggio cambia prima che Conserva finisca di aggiornare il raccoglitore: attendere anche i comandi abilitati.
 await c.val(`[...document.querySelectorAll('#zstudyQuestion button')].find(b=>b.textContent==='Conserva nel ripasso').click()`);await wait(`document.getElementById('zstudyCount').textContent.startsWith('1 domanda') && document.getElementById('zstudyCancel').hidden`);
 await c.val(`[...document.querySelectorAll('#zstudyQuestion button')].find(b=>b.textContent.startsWith('buono')).click()`);await wait(`document.getElementById('zstudyQuestion').textContent.includes('prossimo:')`);
 const state=await c.val(`window.vault.studio.state('biologia')`),q=state.questions.find(q=>q.saved);assert(q);assert.equal(q.attempts.length,1);assert.equal(q.esito,'buono');assert.deepEqual(q.scope.sourceIds,[selected.id]);assert(q.sources.every(s=>s.sourceId===selected.id));
 const costs=fs.readFileSync(path.join(vault,'Zaini/biologia/Costi/usage.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 assert(costs.some(r=>r.operation==='Scheda: Sintesi'&&r.sourceIds.length===1),'Le schede registrano il materiale elaborato');
 assert.deepEqual(costs.filter(r=>r.operation==='Ripasso').at(-1).sourceIds,[selected.id],'La valutazione resta attribuita alla fonte della domanda');
 await c.val(`window.vault.rag.reset('biologia')`);assert.equal((await c.val(`window.vault.studio.state('biologia')`)).questions.find(x=>x.id===q.id).attempts.length,1);
 await c.val('location.reload()');await c.pausa(800);await c.collega();await wait(`!!document.getElementById('zstudyBrowse') && typeof bancoMostra==='function'`);await c.val(`bancoMostra('flashcard')`);await c.val(`window.zainoRipasso.refresh()`);await wait(`document.getElementById('zstudyQuestion').textContent.includes('Il tentativo è coerente') && document.getElementById('zstudyCancel').hidden`);
 assert.equal(await c.val(`document.querySelector('#zstudyScopeButton span').textContent`),'Fonti: 1');
 await click('#zstudyQueueFilter [data-filter="all"]');
 for(const theme of ['chiaro','scuro']){
  await c.val(`document.documentElement.dataset.theme=${JSON.stringify(theme)}`);
  for(const [nav,ids] of [['zstudyNewButton',['zstudyTopic','zstudyStart']],['zstudyBrowse',['zstudySearch','zstudyOrigin']]]){
   await click('#'+nav);
   // I campi mantengono lo standard dei controlli; il testo di lettura ha una scala indipendente.
   const layout=await c.val(`(()=>{return ${JSON.stringify(ids)}.map(id=>{const e=document.getElementById(id),s=getComputedStyle(e);return {id,height:e.getBoundingClientRect().height,expected:e.tagName==='BUTTON'?parseFloat(s.getPropertyValue('--tb-h')):parseFloat(s.getPropertyValue("--ctl-h")),radius:s.borderRadius};});})()`);
   for(const e of layout){assert(Math.abs(e.height-e.expected)<1.2,JSON.stringify(e));assert.equal(e.radius,'0px');}
   await click('#zstudyBack');
  }
  await click('#zstudyRetry');
  assert(await c.val(`document.getElementById('zstudyAttempt').getBoundingClientRect().height>parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--ctl-h'))*2`),'Il tentativo offre più righe per scrivere');
 }
 await c.val(`document.documentElement.dataset.theme='chiaro'`);
 const shot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/private/tmp/zaino-rag-ripasso.png',Buffer.from(shot.result.data,'base64'));
 // Fonte lunga: nessun invio prima della stima, tariffa sconosciuta esplicita e Stop operativo.
 const grande=path.join(vault,'Zaini/biologia/MATERIALI','03 Fonte completa.txt'),flagLocale=path.join(path.dirname(vault),'dati/rag-runtime-finto'),flagPrima=fs.existsSync(flagLocale)?fs.readFileSync(flagLocale):null;let sourceLong;
 try{
  fs.writeFileSync(grande,Array.from({length:1000},(_,i)=>'CONTENUTO_INTERO '+i+': la respirazione cellulare trasforma energia chimica in ATP.').join('\n'));
  sourceLong=(await c.val(`window.vault.chat.sources('biologia')`)).sources.find(s=>s.file.endsWith('03 Fonte completa.txt'));assert(sourceLong);
  await c.val(`bancoForma('uno');bancoAssegna('A','studio')`);await click('#zschedeBack');await click('#zschedeNewButton');await wait(`!document.getElementById('zschedeNewButton').disabled`);
  await set('zschedeSource',sourceLong.id);await set('zschedePreset','domande');
  await c.val(`window.vault.chat.saveSettings({provider:'openai',model:'tariffa-sconosciuta-di-prova'})`);
  const reqBefore=fs.readFileSync(requests,'utf8');await click('#zschedeEstimate');await wait(`!document.getElementById('zschedeNewButton').disabled`);
  assert((await c.val(`document.getElementById('zschedePrice').textContent`)).includes('Costo monetario non disponibile'));
  assert(await c.val(`document.getElementById('zschedeGenerate').disabled`));assert.equal(fs.readFileSync(requests,'utf8'),reqBefore);
  await set('zschedeInputPrice','2');await set('zschedeOutputPrice','10');assert(!await c.val(`document.getElementById('zschedeGenerate').disabled`));
  assert((await c.val(`document.getElementById('zschedePrice').textContent`)).includes('USD'));
  const shotPrice=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/zaino-fonte-intera-stima.png',Buffer.from(shotPrice.result.data,'base64'));
  await click('#zschedeGenerate');await wait(`document.getElementById('zschedeStatus').textContent.includes('Analisi della fonte:')`);
  assert(await c.val(`!document.getElementById('zschedeCancel').hidden&&!document.getElementById('zschedeCancel').disabled`));await click('#zschedeCancel');
  await wait(`document.getElementById('zschedeCancel').hidden`);assert.equal((await c.val(`window.vault.studio.card('biologia',${JSON.stringify(sourceLong.id)},'domande')`)).card,null);
  fs.writeFileSync(flagLocale,'1');
  await click('#zschedeEstimate');await wait(`!document.getElementById('zschedeNewButton').disabled`);
  assert((await c.val(`document.getElementById('zschedeEstimateText').textContent`)).includes('AI locale'));
  await click('#zschedeGenerate');await wait(`document.getElementById('zschedeStatus').textContent.includes('Ricerca locale dei doppioni:')`);await click('#zschedeCancel');
  await wait(`document.getElementById('zschedeCancel').hidden`);assert.equal((await c.val(`window.vault.studio.card('biologia',${JSON.stringify(sourceLong.id)},'domande')`)).card,null);
  await click('#zschedeGenerate');await wait(`!document.getElementById('zschedeNewButton').disabled&&document.querySelector('#zschedeResult h3').textContent.includes('Fonte completa.txt')`);
  const full=(await c.val(`window.vault.studio.card('biologia',${JSON.stringify(sourceLong.id)},'domande')`)).card;
  assert(full.parts>1);assert.equal(full.covered,full.total);assert.equal(full.items.length,full.parts);
  assert(full.sources.at(-1).text.includes('CONTENUTO_INTERO 999'));
  assert.equal(full.dedup.mode,'local');assert.equal(full.dedup.embedded,full.parts);assert.equal(full.dedup.cloudCalls,0);assert(full.dedup.savedCalls>0);
  assert((await c.val(`document.getElementById('zschedeResult').textContent`)).includes('verifiche cloud: 0 anziché'));
  const shotLocal=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/zaino-duplicati-locali-risultato.png',Buffer.from(shotLocal.result.data,'base64'));
 }finally{
  if(flagPrima)fs.writeFileSync(flagLocale,flagPrima);else fs.rmSync(flagLocale,{force:true});fs.rmSync(grande,{force:true});if(sourceLong)fs.rmSync(path.join(vault,'Zaini/biologia/_lavorazione/rag/schede',sourceLong.id+'-domande.json'),{force:true});
  await c.val(`window.vault.chat.saveSettings({provider:'openai',model:'modello-locale-di-prova'})`);
 }
 // La lettura di una scheda precedente riclassifica le pagine bianche senza nuove richieste AI.
 const {PDFDocument}=require('pdf-lib'),pdfBianco=await PDFDocument.create();pdfBianco.addPage();pdfBianco.addPage().drawText('La respirazione cellulare produce energia.');
 const fBianco=path.join(vault,'Zaini/biologia/MATERIALI/PDF','04 Pagine bianche.pdf');fs.writeFileSync(fBianco,await pdfBianco.save());
 /* ⚠️ L'identità della fonte nuova si CHIEDE ALL'APP, non la si calcola qui. Una fonte nuova riceve un
    identificativo a caso da chi sincronizza per primo: se lo fa anche questo processo, due scrittori partono
    dallo stesso registro, danno due identificativi alla stessa fonte e vince chi scrive per ultimo. Quando
    vinceva l'app la scheda scritta qui sotto restava orfana («Fonte non disponibile · analisi parziale») e
    la prova cadeva: due volte in dodici corse, il 17 novembre 2026. */
 const S=require('../../lib/schede-zaino'),sBianco=(await c.val(`window.vault.chat.sources('biologia')`)).sources.find(s=>s.file.endsWith('04 Pagine bianche.pdf')),pBianco=await S.prepara(vault,'biologia',sBianco.id,'sintesi');
 const {chunks,...infoBianco}=pBianco,cBianco={...infoBianco,version:1,partial:true,createdAt:new Date().toISOString(),provider:'prova',model:'finto',sources:chunks,items:[{title:'Energia',text:'La respirazione produce energia.',refs:[chunks[0].chunkId]}]};delete cBianco.readingVersion;delete cBianco.blankPages;
 fs.writeFileSync(path.join(vault,'Zaini/biologia/_lavorazione/rag/schede',sBianco.id+'-sintesi.json'),JSON.stringify(cBianco));const nessunaAi=fs.readFileSync(requests,'utf8');
 await click('#zschedeBack');await wait(`document.getElementById('zschedeCollection').textContent.includes('Pagine bianche.pdf')`);
 /* Un rosso qui deve dire che cosa ha trovato. ⚠️ Il 17 novembre 2026 è caduto due volte in dodici corse
    e l'asserzione nuda non lasciava né la riga a schermo né la scheda sul disco: ci sono volute dodici corse
    per leggere «Fonte non disponibile». Gli identificativi dicono subito se la fonte è stata rinominata sotto. */
 {const riga=await c.val(`document.querySelector('#zschedeCollection [aria-label="Apri Sintesi: Pagine bianche.pdf"]').parentElement.textContent`),su=JSON.parse(fs.readFileSync(path.join(vault,'Zaini/biologia/_lavorazione/rag/schede',sBianco.id+'-sintesi.json'),'utf8')),inventario=(await c.val(`window.vault.chat.sources('biologia')`)).sources;
  assert(riga.includes('analisi completa'),'la scheda riletta è «analisi completa»: riga «'+riga+'» · sul disco '+JSON.stringify({partial:su.partial,readingVersion:su.readingVersion,blankPages:su.blankPages,unreadChunks:su.unreadChunks,warnings:su.warnings,revision:su.revision})+' · piano della prova '+JSON.stringify({fonte:sBianco.revision,piano:pBianco.revision,partial:pBianco.partial,warnings:pBianco.warnings})+' · identificativo della scheda '+sBianco.id+', nell’inventario dell’app ora '+JSON.stringify(inventario.filter(s=>s.file.endsWith('04 Pagine bianche.pdf')).map(s=>s.id)));}
 await click('#zschedeCollection [aria-label="Apri Sintesi: Pagine bianche.pdf"]');await wait(`document.getElementById('zschedeResult').textContent.includes('Pagine bianche: 1.')`);
 assert((await c.val(`document.getElementById('zschedeResult').textContent`)).includes('analisi completa'));assert(!(await c.val(`document.getElementById('zschedeResult').textContent`)).includes('analisi parziale'));assert.equal(fs.readFileSync(requests,'utf8'),nessunaAi);
 const shotBlank=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/zaino-scheda-pagine-bianche.png',Buffer.from(shotBlank.result.data,'base64'));
 console.log('studio UI: ricerca, stima, scheda, copia, Banco, tentativo, esito, persistenza e cache indipendente OK');
 }finally{
  await c.val(`(async()=>{await window.vault.studio.cancel();await window.vault.rag.cancel('index');})()`);
  await wait(`document.getElementById('zschedeCancel').hidden && document.getElementById('zstudyCancel').hidden`);
  await c.val(`(async()=>{noteFlush();noteStati().forEach(noteSvuota);await cambiaZaino('storia',true);await window.vault.rag.watch(null);})()`);
  for(const [i,f] of fixtures.entries()){fs.rmSync(f,{recursive:true,force:true});if(presenti[i]){fs.mkdirSync(path.dirname(f),{recursive:true});fs.cpSync(path.join(backup,String(i)),f,{recursive:true});}}
  fs.rmSync(backup,{recursive:true,force:true});
  await c.val(`document.documentElement.dataset.theme=${JSON.stringify(initial.tema)};localStorage.clear();Object.entries(${JSON.stringify(initial.storage)}).forEach(([k,v])=>localStorage.setItem(k,v));cambiaZaino(${JSON.stringify(initial.zaino)},true);BANCO.stato=${JSON.stringify(initial.banco)};bancoSalva();bancoDisegna();location.reload()`);
  await c.pausa(800);
  await wait(`!!window.zainoStudio && zainoAttivo()===${JSON.stringify(initial.zaino)} && document.getElementById('zschedePreset')?.options.length===5`);
 }
 process.exit(0);
})().catch(async e=>{console.error(e);try{console.error(await c.val(`({rag:document.getElementById('zragStatus')?.textContent,studio:document.getElementById('zstudyStatus')?.textContent,chat:document.getElementById('zchatStatus')?.textContent})`));}catch(_){}process.exit(1);});
