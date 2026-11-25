'use strict';
/* UN SOLO CHEVRON in tutta ZAINO (decisione dell'utente, 18 novembre 2026: «Uno solo ovunque»).
   Tutto ciò che apre un menu o una tendina porta lo stesso chevron: l'icona Lucide «chevron-down» di
   UiIcone (stesso disegno, stesso tratto), 10 px (scelta dell'utente sul confronto 8,5–12: 12 era troppo
   grande nella testata dei banchi), nel colore --muted del tema.
   Il disegno sta in DUE variabili di interfaccia/tendine.css — --menu-chevron (l'immagine, rifatta da
   interfaccia/toolbar.js a ogni cambio di tema) e --menu-chevron-misura — e i posti la portano in tre
   modi: sfondo (<select>, bottoni-menu bordati, `.apre-menu`), `.tendina::after`, e
   `<span class="menu-chevron">` dove prima c'era un SVG o un «▾».
   La prova percorre i posti (Impostazioni, testate e barre del banco, appunti, FONTI, MEDIA, ALBUM, LIM,
   dialogo delle tabelle, editor TUNING) nel tema chiaro e in quello scuro, e confronta ogni chevron col token;
   poi cerca chevron FUORI dal token: un SVG chevron-down, un «▾», un ::after con un disegno suo; e il
   verso opposto: nessun bottone di sola icona che apre un menu ha il chevron. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(s){for(let i=0;i<160;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+s);}
const ESAME=`((w)=>{
 const {document,UiIcone}=w,getComputedStyle=(...a)=>w.getComputedStyle(...a);
 const root=getComputedStyle(document.documentElement),tok=root.getPropertyValue('--menu-chevron').trim(),mis=root.getPropertyValue('--menu-chevron-misura').trim(),err=[];
 const colore=v=>{const d=document.createElement('i');d.style.color=v;document.body.append(d);const x=getComputedStyle(d).color;d.remove();return x;};
 const svgTok=decodeURIComponent(tok.replace(/^url\\(["']?/,'').replace(/["']?\\)$/,'').replace(/^data:image\\/svg\\+xml,/,'')),u=UiIcone.svg('chevron-down');
 if(!/d=["']m6 9 6 6 6-6["']/.test(svgTok)||!u.includes('d="m6 9 6 6 6-6"'))err.push('token: non è l’icona chevron-down di UiIcone: '+svgTok.slice(0,90));
 if((svgTok.match(/stroke-width=["']([\\d.]+)/)||[])[1]!==(u.match(/stroke-width="([\\d.]+)/)||[])[1])err.push('token: tratto diverso da UiIcone');
 const tratto=(svgTok.match(/stroke=["']([^"']+)["']/)||[])[1];if(colore(tratto)!==colore(root.getPropertyValue('--muted').trim()))err.push('token: colore '+tratto+' invece di --muted '+root.getPropertyValue('--muted').trim());
 if(mis!=='10px')err.push('token: misura '+mis);
 const norm=s=>String(s).replace(/^url\\((["']?)(.*)\\1\\)$/,'$2'),T=norm(tok),nome=e=>(e.id?'#'+e.id:'')+(e.getAttribute('aria-label')?'['+e.getAttribute('aria-label')+']':'')||e.className||e.tagName,posti={sfondo:0,after:0,span:0};
 /* Il rientro riserva quattro pixel al bordo, dieci al chevron e due fra freccia e testo. */
 const spazio='16px',misure=w.__misureChevron||(w.__misureChevron={});
 const sfondo=(e,etichetta)=>{const s=getComputedStyle(e);posti.sfondo++;if(norm(s.backgroundImage)!==T)err.push(etichetta+': sfondo diverso dal token');else if(s.backgroundSize!==mis+' '+mis)err.push(etichetta+': misura '+s.backgroundSize);
  if(s.paddingRight!==spazio)err.push(etichetta+': rientro destro '+s.paddingRight+' invece di '+spazio+' (il testo passa sotto il chevron)');
  const r=e.getBoundingClientRect();if(r.width)misure[etichetta]=Math.round(r.width);};
 for(const e of document.querySelectorAll('select:not([multiple]):is(:not([size]),[size="1"])')){if(e.closest('.tipo-interlinea,.tipo-allineamento,.tipo-bordi,.tipo-freccia')){if(getComputedStyle(e).backgroundImage!=='none')err.push(nome(e)+': chevron su comando a icona');}else sfondo(e,'select '+nome(e));}
 for(const e of document.querySelectorAll('.presenta-carattere>button.tbtn,button.apre-menu'))sfondo(e,'bottone-menu '+nome(e));
 for(const e of document.querySelectorAll('.tendina')){const a=getComputedStyle(e,'::after');posti.after++;if(norm(a.backgroundImage)!==T||a.maskImage!=='none'||a.width!==mis||a.height!==mis||a.content!=='""')err.push('tendina '+nome(e)+': ::after '+[a.content,a.backgroundImage.slice(0,30),a.maskImage.slice(0,30),a.width,a.height].join(' | '));}
 for(const e of document.querySelectorAll('.menu-chevron')){const s=getComputedStyle(e),r=e.getBoundingClientRect();posti.span++;if(norm(s.backgroundImage)!==T||s.width!==mis||s.height!==mis)err.push('span '+nome(e.parentElement)+': '+[s.backgroundImage.slice(0,30),s.width,s.height].join(' | '));}
 // Fuori dal token: nessun altro disegno per «apre un menu».
 for(const b of document.querySelectorAll('[aria-haspopup]:not([aria-haspopup=false]):not([aria-haspopup=dialog])')){
  if(b.querySelector('svg[data-icona="chevron-down"]'))err.push(nome(b)+': SVG chevron-down fuori dal token');
  if(/[▾▼⌄]/.test(b.textContent))err.push(nome(b)+': triangolo di testo «'+b.textContent.trim().slice(0,20)+'»');}
 for(const b of document.querySelectorAll('.tbtn,button,.tendina'))if(/[▾▼⌄]/.test(getComputedStyle(b,'::after').content)||/[▾▼⌄]/.test(getComputedStyle(b,'::before').content))err.push(nome(b)+': triangolo in un pseudo-elemento');
 /* Il verso opposto (decisione dell'utente: «No, solo quelli con testo»): un bottone di SOLA ICONA che
    apre un menu (¶, «…», le icone delle barre) NON ha il chevron. Fuori da questa regola, e detti: le
    anteprime-campo senza parole (allineamenti, tratto) e l'ordine dell'album, il cui unico segno è il
    chevron stesso — casi di mezzo che l'utente vede a parte. */
 const testo=b=>[...b.childNodes].filter(n=>!(n.nodeType===1&&n.matches('svg,.menu-chevron'))).map(n=>n.textContent).join('').trim();
 for(const b of document.querySelectorAll('button[aria-haspopup]:not([aria-haspopup=false]):not([aria-haspopup=dialog])')){
  if(testo(b)||b.matches('.presenta-allineamento>.tbtn,.note-tabella-tratto .tbtn,#albumOrdine'))continue;
  if(b.querySelector('.menu-chevron')||norm(getComputedStyle(b).backgroundImage)===T)err.push(nome(b)+': bottone di sola icona col chevron');}
 // Solo divisori fra due comandi sulla stessa riga. I controlli che vanno a capo restano indipendenti.
 for(const sep of document.querySelectorAll('.tbsep,.msep,.ctx-cals__sep,.editor-toolbar i.separator')){
  const r=sep.getBoundingClientRect();if(!r.width||!r.height)continue;
  for(const [b,prima] of [[sep.previousElementSibling,true],[sep.nextElementSibling,false]]){
   if(!b?.matches('button,select,.tendina'))continue;
   const t=b.getBoundingClientRect();if(!t.width||t.bottom<=r.top||t.top>=r.bottom)continue;
   if(Math.abs(prima?r.left-t.right:t.left-r.right)>1)err.push(nome(b)+': spazio accanto al divisore');
  }
 }
 return {err,posti,misure};})`;
(async()=>{
 await c.collega();await wait(`typeof UiIcone!=='undefined'&&typeof AppuntiTabelleUI!=='undefined'&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`);const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),tema:document.documentElement.dataset.theme,memoria:{...localStorage}})`);let file;
 try{
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Chevron'},'Testo.');notesReload();bancoForma('quattro');bancoAssegna('A','appunti');bancoAssegna('B','fonte');bancoAssegna('C','album');bancoAssegna('D','lim');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait('!!NOTES.cur&&!!NOTES.mde&&!!document.querySelector("#noteHost .note-lingua")');await c.pausa(400);
  // I posti che devono esserci, ognuno col suo modo di portare il chevron.
  const attesi=['#pdfDoc .menu-chevron','#plScegli .menu-chevron','#albumOrdine .menu-chevron','#noteHost .note-lingua .menu-chevron','.bhead .tendina','#settingsModal select'];
  A.deepEqual(await c.val(`${q(attesi)}.filter(s=>!document.querySelector(s))`),[],'ogni posto della mappa ha il suo chevron dal token');
  const esiti={};
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(200);
   const r=await c.val(`${ESAME}(window)`);esiti[tema]=r;
   await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
   for(const sez of ['testo','bordi']){await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="${sez}"]').click()`);await c.pausa(80);const d=await c.val(`${ESAME}(window)`);esiti[tema].err.push(...d.err.map(x=>'dialogo '+sez+': '+x));
    if(process.env.CHEVRON_FOTO&&sez==='bordi'){const r=await c.val(`(()=>{const l=document.querySelector('.note-tabella-dialog select[aria-label="Bordi"]').closest('label')||document.querySelector('.note-tabella-dialog select[aria-label="Bordi"]'),r=l.getBoundingClientRect();return {x:r.x-12,y:r.y-12,width:r.width+24,height:r.height+24,scale:2};})()`);const f=await c.invia('Page.captureScreenshot',{format:'png',clip:r});require('node:fs').writeFileSync(process.env.CHEVRON_FOTO+'-'+tema+'-bordi.png',Buffer.from(f.result.data,'base64'));}}
   await c.val(`document.querySelectorAll('.note-tabella-dialog').forEach(d=>d.close())`);await wait(`!document.querySelector('.note-tabella-dialog[open]')`);
  }
  /* Si apre «Tratto dei riquadri» nell'editor Mappe. L'iframe prende il tema al suo avvio. */
  {const scheda=await c.val(`document.querySelector('#settingsModal .set-tab[aria-selected="true"]')?.dataset.tab||'utente'`),chiuse=await c.val(`document.getElementById('settingsModal').hidden`);
   const G='#tuningPane',F='.tuning-finestra[open]>iframe',S='select[aria-label="Tratto dei riquadri"]';
   const W=`document.querySelector(${q(F)})?.contentWindow`,campo=`(${W}?.document.querySelector(${q(S)}))`;
   try{
    if(chiuse)await c.val(`document.getElementById('settingsBtn').click()`);
    await wait(`!document.getElementById('settingsModal').hidden`);
    await c.clicca('#settingsModal .set-tab[data-tab=tuning]');await wait(`!!document.querySelector('${G} .tuning-tipi [data-tipo=mappa]')`);
    await c.clicca(`${G} .tuning-tipi [data-tipo=mappa]`);
    const carta=`${G} .tuning-card .tuning-apri`;
    await wait(`!!document.querySelector(${q(carta)})`);
    A(await c.val(`!document.querySelector('${G} select')`),'la galleria TUNING non ha tendine');
    for(const tema of ['chiaro','scuro']){
     await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(200);
     const galleria=await c.val(`${ESAME}(window)`);esiti[tema].err.push(...galleria.err.map(x=>'TUNING · galleria: '+x));
     await c.clicca(carta);
     await wait(`!!${W}?.ZainoTuningAmbiente&&!!${campo}?.getBoundingClientRect().width`);
     A.equal(await c.val(`${W}.document.documentElement.dataset.theme`),tema,'l’editor Mappe eredita il tema');
     const d=await c.val(`${ESAME}(${W})`);esiti[tema].err.push(...d.err.map(x=>'TUNING · Mappe: '+x));
     A(d.misure['select [Tratto dei riquadri]']>0,'controllato il chevron nel campo visibile «Tratto dei riquadri»');
     if(process.env.CHEVRON_FOTO){const r=await c.val(`(()=>{const s=${campo},l=s.closest('label')||s,r=l.getBoundingClientRect(),f=document.querySelector(${q(F)}).getBoundingClientRect();return {x:f.x+r.x-12,y:f.y+r.y-12,width:r.width+24,height:r.height+24,scale:2};})()`);const f=await c.invia('Page.captureScreenshot',{format:'png',clip:r});require('node:fs').writeFileSync(process.env.CHEVRON_FOTO+'-'+tema+'-tuning-tratto.png',Buffer.from(f.result.data,'base64'));}
     await c.val(`document.querySelector(${q(F)}).parentElement.close()`);await wait(`!document.querySelector('.tuning-finestra')`);
    }
   }finally{
    await c.val(`document.querySelector(${q(F)})?.parentElement.close()`);
    await c.val(`document.querySelector(${q('#settingsModal .set-tab[data-tab='+scheda+']')})?.click()`);
    if(chiuse)await c.val(`document.getElementById('settingsClose').click()`);
   }}
  if(process.env.CHEVRON_MISURE)require('node:fs').writeFileSync(process.env.CHEVRON_MISURE,JSON.stringify(await c.val('window.__misureChevron'),null,1));
  A.deepEqual(esiti.chiaro.err,[],'tema chiaro: un solo chevron');A.deepEqual(esiti.scuro.err,[],'tema scuro: un solo chevron');
  A(esiti.chiaro.posti.sfondo>0&&esiti.chiaro.posti.after>0&&esiti.chiaro.posti.span>=4,'la prova ha davvero guardato i tre modi: '+q(esiti.chiaro.posti));
  console.log('✓ Un solo chevron in tutta ZAINO, tema chiaro e scuro: '+q(esiti.chiaro.posti)+' posti, tutti dal token (icona di UiIcone, 10 px, --muted)');
 }finally{
  await c.val(`(()=>{document.querySelectorAll('.note-tabella-dialog').forEach(d=>d.close());document.documentElement.dataset.theme=${q(prima.tema)};noteMolla();localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
