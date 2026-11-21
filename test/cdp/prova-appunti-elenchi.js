'use strict';
/* ELENCHI nella barra degli APPUNTI (richieste dell'utente, 17 novembre 2026):
   · un bottone solo («Elenchi», icona dell'elenco puntato) al posto dei due di prima; apre un menu a scelta unica
     (puntato · numerato) e scegliere lo stesso tipo di nuovo lo toglie;
   · scelto «puntato», sulla stessa riga della barra compare la tendina del segno (pallino o trattino) col chevron,
     che mostra il segno in uso; scegliere cambia il segno di tutto l'elenco;
   · il sommario si chiama «Indice dell'appunto» e ha l'icona dell'elenco numerato;
   · la RESA: il pallino cambia a ogni livello (pieno, vuoto a bordo spesso, vuoto a bordo fine), il trattino resta lo
     stesso, i numeri dei livelli si compongono con un punto (contatori annidati).
   La logica sta in appunti/elenchi.js (test/appunti-elenchi.js); qui il cablaggio e i pixel. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify,fs=require('node:fs');
async function wait(e){for(let i=0;i<180;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+e);}
const valore=()=>c.val('NOTES.mde.codemirror.getValue()');
async function seleziona(testo,da,a){await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.setValue(${q(testo)});cm.setSelection({line:${da},ch:0},{line:${a},ch:cm.getLine(${a}).length});cm.focus();})()`);await c.pausa(150);}
async function scegli(selBottone,valoreVoce){await c.clicca(selBottone);await wait("!!document.querySelector('.note-elenchi-menu:popover-open')");await c.clicca('.note-elenchi-menu:popover-open [data-valore='+q(valoreVoce)+']');await c.pausa(200);}
(async()=>{
 await c.collega();await wait("typeof AppuntiStrumenti!=='undefined'&&typeof AppuntiElenchi!=='undefined'&&zainoAttivo()==='biologia'");await c.partiPulito();
 const prima=await c.val('({tema:document.documentElement.dataset.theme,memoria:{...localStorage}})'),vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'));let file,file2;
 try{
  file=await c.val(`(()=>{const n=notesApi().save('biologia',null,{title:'Elenchi '+Date.now()},'uno\\ndue');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(n.file,NOTES);return n.file;})()`);
  await wait("!!document.querySelector('#noteHost .note-elenchi')&&NOTES.mde&&NOTES.cur");await c.pausa(300);
  await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.focus();cm.setCursor(0,0);})()`);await c.pausa(200);
  // 1. Un bottone solo, e l'indice.
  A(await c.val(`!document.querySelector('#noteHost .editor-toolbar .unordered-list')&&!document.querySelector('#noteHost .editor-toolbar .ordered-list')`),'i due bottoni di prima non ci sono più');
  A.equal(await c.val(`document.querySelector('#noteHost .note-elenchi svg').dataset.icona`),'list','Elenchi ha l’icona dell’elenco puntato');
  A.equal(await c.val(`document.querySelector('#noteHost .note-sommario svg').dataset.icona`),'list-ordered','Indice ha l’icona dell’elenco numerato');
  A.equal(await c.val(`document.querySelector('#noteHost .note-sommario').title`),'Indice dell’appunto');
  A(await c.val(`document.querySelector('#noteHost .note-elenco-marcatore').hidden`),'senza un elenco puntato la tendina del segno non c’è');
  // 2. Puntato: menu a scelta unica, righe con il pallino, tendina sulla stessa riga della barra.
  await seleziona('uno\ndue',0,1);
  await c.clicca('#noteHost .note-elenchi');await wait("!!document.querySelector('.note-elenchi-menu:popover-open')");
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-elenchi-menu:popover-open [role=menuitemradio]')].map(b=>b.dataset.valore+':'+b.getAttribute('aria-checked'))`),['ul:false','ol:false','spunta:false'],'due voci a scelta unica, nessuna scelta');
  await c.clicca('.note-elenchi-menu:popover-open [data-valore=ul]');await c.pausa(250);
  A.equal(await valore(),'* uno\n* due','puntato: pallino, il segno di prima');
  const g=await c.val(`(()=>{const m=document.querySelector('#noteHost .note-elenco-marcatore'),e=document.querySelector('#noteHost .note-elenchi'),r=x=>x.getBoundingClientRect();return {visibile:!m.hidden,segno:m.querySelector('.note-elenco-segno')?.dataset.segno,chevron:!!m.querySelector('.menu-chevron'),stessaRiga:Math.abs((r(m).top+r(m).height/2)-(r(e).top+r(e).height/2))<=2,dopo:r(m).left>=r(e).right-1,testo:m.textContent.trim()};})()`);
  A(g.visibile&&g.chevron&&g.stessaRiga&&g.dopo,'la tendina compare sulla stessa riga, dopo Elenchi, col chevron: '+q(g));A.equal(g.segno,'pallino','la tendina mostra il pallino');A.equal(g.testo,'','e solo il segno, senza parole');
  // 3. Il segno: trattino per tutto l'elenco.
  await c.clicca('#noteHost .note-elenco-marcatore');await wait("!!document.querySelector('.note-elenchi-menu:popover-open')");
  A.deepEqual(await c.val(`[...document.querySelectorAll('.note-elenchi-menu:popover-open [role=menuitemradio]')].map(b=>b.dataset.valore+':'+b.getAttribute('aria-checked'))`),['pallino:true','trattino:false']);
  await c.clicca('.note-elenchi-menu:popover-open [data-valore=trattino]');await c.pausa(250);
  A.equal(await valore(),'+ uno\n+ due','trattino: «+», che non cambia la resa degli appunti scritti a mano con «-» e «*»');
  A.equal(await c.val(`document.querySelector('#noteHost .note-elenco-marcatore .note-elenco-segno').dataset.segno`),'trattino','la tendina mostra il trattino');
  // 4. Numerato: toglie la tendina, numera; lo stesso tipo di nuovo lo toglie.
  await seleziona('uno\ndue',0,1);await scegli('#noteHost .note-elenchi','ol');
  A.equal(await valore(),'1. uno\n2. due');A(await c.val(`document.querySelector('#noteHost .note-elenco-marcatore').hidden`),'su un numerato la tendina del segno non c’è');
  await scegli('#noteHost .note-elenchi','ol');A.equal(await valore(),'uno\ndue','lo stesso tipo di nuovo toglie l’elenco');
  // 5. Il segno scelto si ricorda per l'elenco nuovo.
  await scegli('#noteHost .note-elenchi','ul');A.equal(await valore(),'+ uno\n+ due','il prossimo puntato parte col trattino scelto');
  // Il segno scelto si ricorda finché l'app è aperta: lo si rimette a «pallino», com'era, per chi gira dopo.
  await c.clicca('#noteHost .note-elenco-marcatore');await wait("!!document.querySelector('.note-elenchi-menu:popover-open')");await c.clicca('.note-elenchi-menu:popover-open [data-valore=pallino]');await c.pausa(200);
  // 5b. ⌘L e ⌘⌥L fanno quello che fa il menu, e il suggerimento le nomina come la guida dei tasti (cancelletto del 18 novembre 2026).
  const tastoL=async mod=>{for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'l',code:'KeyL',modifiers:mod,windowsVirtualKeyCode:76});await c.pausa(250);};
  A.equal(await c.val(`document.querySelector('#noteHost .note-elenchi').title`),'Elenchi: puntato, numerato o da spuntare (⌘L · ⌘⌥L · ⌘⇧L)','il suggerimento nomina le scorciatoie');
  A.equal(await c.val(`document.querySelector('#noteHost .note-elenchi').getAttribute('aria-label')`),'Elenchi: puntato, numerato o da spuntare','il nome accessibile resta senza tasti (stanno in aria-keyshortcuts)');
  await seleziona('uno\ndue',0,1);await tastoL(4);A.equal(await valore(),'* uno\n* due','⌘L: puntato');
  await tastoL(4);A.equal(await valore(),'uno\ndue','⌘L di nuovo: lo toglie');
  await seleziona('uno\ndue',0,1);await tastoL(12);A.equal(await valore(),'- [ ] uno\n- [ ] due','⌘⇧L crea la lista da spuntare');await tastoL(12);
  await tastoL(5);A.equal(await valore(),'1. uno\n2. due','⌘⌥L: numerato');
  await seleziona('+ uno\n+ due',0,1);await tastoL(4);A.equal(await valore(),'uno\ndue','⌘L su un elenco a trattini lo toglie, come il menu (EasyMDE rimetteva il pallino)');
  // 5c. Tab e Maiusc+Tab su una voce: rientro fino alla colonna del testo della sorella sopra (3 spazi sotto «1. »), la regola
  //     di Obsidian con cui l'anteprima legge l'elenco; uno spazio solo non fa una figlia (cancelletto del 18 novembre 2026).
  const tab=async mod=>{for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',modifiers:mod,windowsVirtualKeyCode:9});await c.pausa(250);};
  await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.setValue('1. uno\\n2. due\\n3. tre');cm.setCursor(1,5);cm.focus();})()`);await c.pausa(150);
  await tab(0);A.equal(await valore(),'1. uno\n   2. due\n3. tre','Tab sotto «1. »: tre spazi, non i due di EasyMDE');
  A.deepEqual(await c.val('NOTES.mde.codemirror.getCursor()'),{line:1,ch:8,sticky:null},'il cursore resta sul suo testo');
  const annidata=await c.val(`renderNoteMd(NOTES.mde.codemirror.getValue(),{mappa:false})`);A.equal(annidata,'<ol><li>uno<ol><li>due</li></ol></li><li>tre</li></ol>','e l’anteprima la legge figlia');
  await tab(8);A.equal(await valore(),'1. uno\n2. due\n3. tre','Maiusc+Tab la riporta al suo livello');
  A.equal(await c.val(`renderNoteMd('1. uno\\n 2. due\\n3. tre',{mappa:false})`),'<ol><li>uno</li><li>due</li><li>tre</li></ol>','uno spazio rimasto (dopo una cancellazione) non fa una sotto-voce');
  await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.setValue('testo');cm.setCursor(0,0);cm.focus();})()`);await c.pausa(150);await tab(0);
  A.equal(await valore(),'  testo','fuori da un elenco Tab resta quello dell’editor');
  // 6. LA RESA: livelli del pallino, trattino, numeri composti.
  const html=await c.val(`renderNoteMd(${q('* a\n  * b\n    * c\n      * d\n+ t\n  + u\n1. n\n   1. m\n   2. p\n2. q\n   1. r')},{mappa:false})`);
  const pix=await c.val(`(()=>{const k=document.createElement('div');k.className='editor-preview';k.style.cssText='position:fixed;left:0;top:0;width:400px;z-index:-1';k.innerHTML=${q(html)};document.body.append(k);
   const st=(el)=>{const s=getComputedStyle(el,'::before');return {bg:s.backgroundColor,bw:s.borderTopWidth+'|'+s.borderLeftWidth,bs:s.borderTopStyle,w:s.width,h:s.height,c:s.content};};
   const uls=[...k.querySelectorAll('ul:not(.el-trattino)')],out={niv:uls.map(u=>st(u.querySelector(':scope>li'))),trat:[...k.querySelectorAll('ul.el-trattino')].map(u=>st(u.querySelector(':scope>li'))),num:[...k.querySelectorAll('ol')].map(o=>st(o.querySelector(':scope>li'))),ink:getComputedStyle(k).color,nesting:k.querySelectorAll('ul ul ul ul').length};k.remove();return out;})()`);
  const pieno=e=>e.bg!=='rgba(0, 0, 0, 0)'&&e.bw==='0px|0px',vuoto=(e,sp)=>e.bg==='rgba(0, 0, 0, 0)'&&e.bw===sp+'px|'+sp+'px'&&e.bs==='solid';
  A.equal(pix.nesting,1,'l’elenco è annidato su quattro livelli');
  A(pieno(pix.niv[0]),'livello 1: pallino pieno '+q(pix.niv[0]));A(vuoto(pix.niv[1],2),'livello 2: pallino vuoto a bordo spesso '+q(pix.niv[1]));A(vuoto(pix.niv[2],1),'livello 3: pallino vuoto a bordo fine '+q(pix.niv[2]));A(pieno(pix.niv[3]),'livello 4: si ricomincia dal pieno '+q(pix.niv[3]));
  A.equal(pix.trat.length,2);for(const t of pix.trat)A(t.bg==='rgba(0, 0, 0, 0)'&&t.bs==='solid'&&t.bw.startsWith('2px')&&parseFloat(t.w)>6,'il trattino resta un trattino a ogni livello '+q(t));
  A(/^counters\(el,\s*"\."\)\s*"\."$/.test(pix.num[0].c),'il primo livello è «1.» (col punto): '+pix.num[0].c);
  A(pix.num.slice(1).every(n=>/^counters\(el,\s*"\."\)$/.test(n.c)),'dal secondo livello i numeri si compongono con un punto, senza punto finale: '+q(pix.num.map(n=>n.c)));
  // Una voce VUOTA occupa la sua riga (prima l'anteprima la saltava, e con lei il numero).
  const vuote=await c.val(`(()=>{const k=document.createElement('div');k.className='editor-preview';k.style.cssText='position:fixed;left:0;top:0;width:400px;z-index:-1';k.innerHTML=renderNoteMd(${q('1. a\n2.\n3. c')},{mappa:false});document.body.append(k);const lis=[...k.querySelectorAll('li')],r=lis.map(l=>l.getBoundingClientRect()),o={n:lis.length,h:r.map(x=>Math.round(x.height)),passo:[r[1].top-r[0].top,r[2].top-r[1].top].map(Math.round)};k.remove();return o;})()`);
  A.equal(vuote.n,3,'tre voci, anche con la vuota in mezzo');A(vuote.h[1]>=10,'la voce vuota occupa la sua riga: '+q(vuote));A(Math.abs(vuote.passo[0]-vuote.passo[1])<=2,'le righe sono equidistanti, nessuna saltata: '+q(vuote));
  // I numeri scritti nel file (2, 3, 4…) non contano sotto il primo livello: il markup non porta nessun «start» annidato.
  const htmlNum=await c.val(`renderNoteMd(${q('1. ewrwe\n   2. erewrwer\n      3. dftrter\n5. dsgffgdsfg')},{mappa:false})`);
  A(!/start=/.test(htmlNum),'nessun start sotto il primo livello: '+htmlNum);
 if(process.env.ZAINO_FOTO_GESTI){
  await seleziona('- [ ] Rileggere il capitolo\n- [x] Preparare gli appunti\n\n* La foresta\n  * Alberi\n    * Conifere\n      * Abete',0,0);
  await c.val('if(!NOTES.mde.isPreviewActive())NOTES.mde.togglePreview()');await wait("document.querySelector('#noteHost .editor-preview li')");
  await c.fotoGesti('elenchi');await c.val('NOTES.mde.togglePreview()');
 }
  const foto=await c.invia('Page.captureScreenshot',{format:'png'});fs.writeFileSync('/private/tmp/zaino-appunti-elenchi.png',Buffer.from(foto.result.data,'base64'));
  /* Sul FOGLIO A4 i numeri degli elenchi e il primo carattere di un paragrafo non si tagliano (prova a mano del 17 novembre
     2026: «il piede dei numeri 1 ... perde un pezzo, come se venisse croppato dal margine sinistro della pagina»). L'area
     di testo taglia sopra, sotto e a destra, e a sinistra lascia il margine della pagina (appunti/a4.css): si misura
     l'inchiostro di ogni numero (Courier, fino a «100.») contro il bordo sinistro di ciò che si vede. ⚠️ Il font del numero
     si compone dalle proprietà singole: lo shorthand `font` di uno pseudo-elemento torna vuoto, e misurava col font di
     riserva (la prima versione di questo controllo era verde anche sul CSS che tagliava). */
  await c.val('noteMolla()');
  file2=await c.val(`(()=>{const n=notesApi().save('biologia',null,{title:'Elenchi A4 '+Date.now(),font:'courier'},${q('1 litro, x 1\n\n1. Primo\n2. Secondo\n   1. Sotto\n\n98. Novantotto\n99. Novantanove\n100. Cento')});notesReload();noteOpen(n.file,NOTES);return n.file;})()`);
  await wait(`!!NOTES.cur&&NOTES.cur.file===${q(file2)}&&!!NOTES.mde`);await c.val(`AppuntiA4.scegli(NOTES,'a4')`);
  await wait(`!!document.querySelector('#noteHost .note-a4-paper .note-a4-flow li')`);await c.val('document.fonts.ready');await c.pausa(400);
  const a4=await c.val(`(()=>{const area=document.querySelector('#noteHost .note-a4-paper .note-a4-content'),ar=area.getBoundingClientRect(),scala=ar.width/area.offsetWidth,st=getComputedStyle(area),m=/inset\\(0px 0px 0px -([\\d.]+)px\\)/.exec(st.clipPath),visibile=ar.left-(m?+m[1]:0)*scala,tela=document.createElement('canvas').getContext('2d'),out=[];
   for(const li of area.querySelectorAll('li')){const s=getComputedStyle(li,'::before'),n=[...li.parentElement.children].indexOf(li)+(+(getComputedStyle(li.parentElement).getPropertyValue('--inizio'))||1),testo=li.parentElement.parentElement.closest('li')?'1.1':n+'.';tela.font=[s.fontStyle,s.fontWeight,s.fontSize,s.fontFamily].join(' ');const t=tela.measureText(testo),lr=li.getBoundingClientRect();out.push(Math.round((lr.left-(parseFloat(s.marginRight)+t.width+t.actualBoundingBoxLeft)*scala-visibile)*10)/10);}
   const p=area.querySelector('p'),r=document.createRange(),tn=[...p.childNodes].find(x=>x.nodeType===3);r.setStart(tn,0);r.setEnd(tn,1);{const ps=getComputedStyle(p);tela.font=[ps.fontStyle,ps.fontWeight,ps.fontSize,ps.fontFamily].join(' ');}const k=tela.measureText('1');
   return {overflow:st.overflow,clip:st.clipPath,numeri:out,uno:Math.round((r.getBoundingClientRect().left-k.actualBoundingBoxLeft*scala-visibile)*10)/10};})()`);
A(a4.numeri.length===6&&a4.numeri.every(x=>x>=0),'sul foglio A4 i numeri degli elenchi non si tagliano a sinistra: '+q(a4));
  A(a4.uno>=0,'e nemmeno il primo carattere di un paragrafo: '+q(a4));
  await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);
  console.log('✓ Elenchi: un bottone, segno pallino/trattino, numerato e toglie, Indice con l’icona numerata, livelli del pallino e numeri composti; sul foglio A4 numeri e primo carattere interi');
 }finally{
  await c.val(`(()=>{document.querySelectorAll('.note-elenchi-menu:popover-open').forEach(p=>p.hidePopover());document.documentElement.dataset.theme=${q(prima.tema)};localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);})()`);
  await c.val('noteMolla()');// ⚠️ prima si chiude l'appunto: aperto, l'autosalvataggio rimetterebbe il file appena tolto
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);
  if(file2)require('../../lib/appunti').remove(vault,'biologia',file2);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
