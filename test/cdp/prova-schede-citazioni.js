'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp');
const q=JSON.stringify;
async function wait(expr){for(let n=0;n<150;n++){if(await c.val(expr))return;await c.pausa(100);}throw Error('Attesa: '+expr);}
const click=sel=>c.val(`document.querySelector(${q(sel)}).click()`);
async function hover(sel){await c.val(`document.querySelector(${q(sel)}).scrollIntoView({block:'nearest'})`);const p=await c.val(`(()=>{const r=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',...p});await c.pausa(300);}
(async()=>{
 await c.collega();await wait(`!!window.zainoStudio && !!document.getElementById('zschedeKind')`);
 const vault=await c.val('window.vault.path');assert(vault.includes('studia-zaino-prova-'));
 const initial=await c.val(`({banco:bancoStato(),tema:document.documentElement.dataset.theme,storage:{...localStorage}})`);
 await c.val(`cambiaZaino('biologia',true);bancoForma('uno');bancoAssegna('A','studio')`);
 assert(!await c.val(`!!document.querySelector('#zschedeLibrary h2')`),'nessun titolo Raccoglitore ripetuto nel tab');
 await click('#zschedeNewButton');
 assert(!await c.val(`!!document.querySelector('#zschedeNew>summary,#zschedeNew>h2')`),'nessuna fascia Nuova scheda che chiude il modulo');
 const source=(await c.val(`window.vault.chat.sources('biologia')`)).sources.find(s=>s.file.endsWith('01 Botanica.pdf'));assert(source);
 const cache=path.join(vault,'Zaini/biologia/_lavorazione/rag/schede',source.id+'-domande.json'),old=fs.existsSync(cache)?fs.readFileSync(cache):null;
 const pagina={sourceId:source.id,revision:source.revision,file:source.file,kind:'pdf',page:1,chunkId:'uno',quote:'Botanica - pagina 1',offset:0,quoteComplete:true};
 const card={version:1,preset:'domande',sourceId:source.id,revision:source.revision,file:source.file,createdAt:new Date().toISOString(),provider:'prova',model:'sintetico',covered:3,total:3,partial:false,sources:[pagina,{...pagina,chunkId:'due',quote:'Seconda prova.'},{...pagina,chunkId:'tre',page:2,quote:'Botanica - pagina 2'}],items:[{title:'Come utilizzano la luce le piante?',text:'La luce permette la fotosintesi.\n**Prerequisiti:** energia.',refs:['uno','due','tre','tre']}]};
 fs.mkdirSync(path.dirname(cache),{recursive:true});fs.writeFileSync(cache,JSON.stringify(card));
 const noteDir=path.join(vault,'Zaini/biologia/APPUNTI'),notePrima=new Set(fs.readdirSync(noteDir));
 try{
  await c.val(`document.getElementById('zschedeKind').value='scheda';document.getElementById('zschedeFilter').value='Botanica.pdf Domande per capire';`);await click('#zschedeBack');
  // Il ritorno rilegge il disco in modo asincrono: non basta un articolo della vista precedente.
  const apriScheda='#zschedeCollection .zstudio-card-open[aria-label="Apri Domande per capire: Botanica.pdf"]';
  await wait(`document.querySelectorAll('#zschedeCollection article').length===1 && !!document.querySelector(${q(apriScheda)}) && !document.querySelector(${q(apriScheda)}).disabled && !document.getElementById('zschedeNewButton').disabled`);
  await c.clicca(apriScheda);await wait(`!!document.querySelector('#zschedeResult article') && !document.getElementById('zschedeNewButton').disabled`);
  assert.equal(await c.val(`document.querySelector('#zschedeResult article').firstElementChild.tagName`),'H4');
  assert.deepEqual(await c.val(`[...document.querySelectorAll('#zschedeResult article .zchat-citation')].map(b=>b.textContent)`),['Botanica.pdf · p. 1','Botanica.pdf · p. 2']);
  const evidenze=await c.val('JSON.stringify(EVIDENZE.elenco)');
  // Il rimando deve conservare la selezione anche riusando un PDF già aperto:
  // il cambio di banco adatta subito la pagina, poi arriva il ResizeObserver.
  await c.val(`bancoForma('uno');bancoAssegna('A','fonte');openPdf('01 Botanica.pdf',1,'Botanica',true)`);
  await wait(`!!PDFJS.doc&&!!PDFJS.viewer.getPageView(0)?.textLayer?.div?.querySelector('.endOfContent')`);
  await c.val('pdfZoomAdatta(true)');await wait(`PDFJS.viewer.currentScaleValue==='page-width'&&!PDFJS.viewer.getPageView(0).textLayer.div.hidden`);await c.pausa(120);
  await c.val(`bancoForma('uno');bancoAssegna('A','studio')`);await c.pausa(120);
  for(const pagina of [1,2]){
   await c.val(`document.querySelectorAll('#zschedeResult article .zchat-citation')[${pagina-1}].click()`);
   await wait(`ANTEPRIMA.file==='01 Botanica.pdf'&&PDFJS.viewer.currentPageNumber===${pagina}&&getSelection().toString()==='Botanica - pagina ${pagina}'`);
   await c.pausa(200);assert.equal(await c.val('getSelection().toString()'),'Botanica - pagina '+pagina,'selezione stabile dopo il disegno delle pagine');
   assert(await c.val(`document.getElementById('pdfFrame').contains(getSelection().anchorNode)`),'selezione nel PDF, non nel testo della scheda');
   await c.val(`bancoForma('uno');bancoAssegna('A','studio')`);
  }
  assert.equal(await c.val('JSON.stringify(EVIDENZE.elenco)'),evidenze,'nessuna sottolineatura salvata dal richiamo');
  assert.equal(await c.val(`document.querySelector('#zschedeResult article>button:last-child').textContent`),'Rispondi');
  assert.deepEqual(await c.val(`[...document.querySelectorAll('#zschedeResult>button')].map(b=>b.textContent)`),['Crea appunti da domanda','Rigenera…']);
  assert(await c.val(`(()=>{const ref=document.createElement('button');ref.className='tbtn acc';ref.textContent='Verifica risposta';document.getElementById('zschedeResult').append(ref);const a=getComputedStyle(ref),ok=[...document.querySelectorAll('#zschedeResult>button,#zschedeResult article>button:last-child')].every(b=>{const s=getComputedStyle(b);return s.backgroundColor===a.backgroundColor&&s.color===a.color&&s.fontSize===a.fontSize&&s.fontWeight===a.fontWeight;});ref.remove();return ok;})()`));
  // In lettura H4 resta un titolo relativo al contenuto, non alla misura della finestra.
  const titolo=await c.val(`(()=>{const t=document.querySelector('#zschedeResult h4');return {titolo:parseFloat(getComputedStyle(t).fontSize),testo:parseFloat(getComputedStyle(t.parentElement).fontSize)};})()`);
  assert(Math.abs(titolo.titolo-titolo.testo*1.2)<.05,'H4 mantiene la gerarchia 1,2em nella scala di lettura: '+JSON.stringify(titolo));
  const shot=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/tmp/zaino-scheda-citazioni.png',Buffer.from(shot.result.data,'base64'));
  await click('#zschedeResult>button');await wait(`noteStatoAttivo().cur?.title?.startsWith('Domande per capire')`);
  const body=await c.val(`noteStatoAttivo().mde.value()`);assert(body.startsWith('###### Domande per capire'));assert(body.includes('\n\n[Botanica.pdf · p. 1](pdf:01#p=1'));assert(body.includes('\n\n[Botanica.pdf · p. 2](pdf:01#p=2'));assert(!body.includes('[¹]'));
  await c.pausa(120); // noteOpen termina il montaggio e il posizionamento del cursore.
  await c.val(`(()=>{const s=noteStatoAttivo();if(!s.mde.isPreviewActive())s.mde.togglePreview();getSelection().removeAllRanges();})()`);
  await wait(`!!noteHost(noteStatoAttivo()).querySelector('.editor-preview-active a.plink[data-source-testo]')`);
  await c.val(`noteHost(noteStatoAttivo()).querySelector('.editor-preview-active a.plink[data-source-testo]').click()`);
  await wait(`PDFJS.viewer.currentPageNumber===1&&getSelection().toString()==='Botanica - pagina 1'`);
  await c.pausa(200);assert.equal(await c.val('getSelection().toString()'),'Botanica - pagina 1');
  assert(await c.val(`document.getElementById('pdfFrame').contains(getSelection().anchorNode)`),'anche la copia negli appunti richiama il testo nel PDF');
  await c.val(`bancoForma('uno');bancoAssegna('A','studio');document.getElementById('zschedeBack').click();zainoNavAggiorna()`);
  // Le schede salvate aggiungono la propria raccolta alle quattro sezioni dei materiali.
  await wait(`['appunti','mappe','fonti','media','schede'].every(s=>document.querySelectorAll('#zainoNav .zs-raccolta[data-sezione="'+s+'"]').length===1)`);
  for(const sezione of ['appunti','mappe','fonti','media']){
   const base='#zainoNav [data-sezione="'+sezione+'"]';
   if(await c.val(`document.querySelector(${q(base+' .zs-collapse')}).getAttribute('aria-expanded')==='true'`))await click(base+' .zs-collapse');
   assert(await c.val(`(()=>{const e=document.querySelector(${q(base)});return !e.querySelector('.zs-azioni').getClientRects().length&&!e.querySelector('.zs-collapse .zs-n').getClientRects().length;})()`));
   await click(base+' .zs-collapse');assert(await c.val(`document.querySelector(${q(base+' .zs-azioni')}).getClientRects().length>0`));
  }
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:0,y:0});await c.pausa(300);
   assert(await c.val(`(()=>{const e=document.createElement('span');e.style.background='transparent';e.style.color='var(--teal-strong)';document.body.append(e);const t=getComputedStyle(e),verde=t.color,b=getComputedStyle(document.querySelector('#zschedeBack')),s=getComputedStyle(document.querySelector('#zainoNav [data-znav="ordina"]')),ok=b.backgroundColor===t.backgroundColor;document.querySelector('#zainoNav').append(e);e.style.color='var(--znav-azione)';const m=getComputedStyle(e).color,ok2=ok&&s.color===m&&verde!==m;e.remove();return ok2;})()`));
   await hover('#zragSearchButton');assert(await c.val(`(()=>{const e=document.createElement('button');e.className='tbtn acc';e.style.background='var(--comando-hover)';document.body.append(e);const a=getComputedStyle(e),b=getComputedStyle(document.getElementById('zragSearchButton')),ok=a.backgroundColor===b.backgroundColor&&a.color===b.color;e.remove();return ok;})()`));
  }
 }finally{
  if(old)fs.writeFileSync(cache,old);else fs.rmSync(cache,{force:true});
  await c.val(`noteFlush();cambiaZaino('storia',true)`);
  for(const file of fs.readdirSync(noteDir))if(file.startsWith('Scheda AI ')&&!notePrima.has(file))fs.rmSync(path.join(noteDir,file));
  require('../../lib/appunti').reindex(vault,'biologia');await c.val(`cambiaZaino('biologia',true)`);
  await c.val(`noteFlush();document.documentElement.dataset.theme=${q(initial.tema)};localStorage.clear();Object.entries(${q(initial.storage)}).forEach(([k,v])=>localStorage.setItem(k,v));BANCO.stato=${q(initial.banco)};bancoSalva();bancoDisegna();document.getElementById('zschedeFilter').value='';document.getElementById('zschedeKind').value='all';document.getElementById('zschedeBack').click()`);
 }
 console.log('schede-citazioni UI: H4/H6, rimandi unici per pagina, copia leggibile, azioni e sidebar nei due temi OK');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
