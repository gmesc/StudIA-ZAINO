'use strict';
const P=require('../../lib/presentazioni');
/* LA VESTE DI SQUIG PER TUTTE LE FINESTRE (richiesta dell'utente del 17 novembre 2026: «tutti i modali […] devono avere lo
   stile uguale ai modali 'Componente squig' e 'componente drawably': angoli arrotondati e bottoni con le icone annulla e usa
   in alto a destra. Questo stile deve essere lo stile di default per tutte le finestre, per esempio anche quella di
   'IMPOSTAZIONI'»).
   La cornice è UNA (interfaccia/finestra.css, .zaino-modale) e la barra del titolo pure (interfaccia/finestra.js,
   ZainoFinestra.barra). La prova apre ogni finestra, nel tema chiaro e in quello scuro, e la confronta col riferimento — la
   finestra «Componenti Squig» — misurata nello stesso giro: angoli, bordo, fondo, margini, velo, la barra del titolo (prima
   nella finestra, alta uguale, col filetto), il titolo, e in alto a destra la x (sola icona, 40×40, .zaino-annulla) e la
   spunta, agli stessi pixel dal bordo. Una finestra senza «conferma» ha la sola x, dove il riferimento ha la spunta.
   In più: la scheda accesa del dialogo delle tabelle si distingue dalle altre; e il titolo è SEMPRE nel corpo del riferimento
   (17 px), anche a finestra stretta (390 px): la barra su una riga, niente che esca dalla barra, il titolo che non copre la x,
   e un titolo che non ci sta tagliato coi puntini, col nome intero nel suggerimento al passaggio del puntatore (decisione
   dell'utente del 19 novembre 2026, gesti 2: annulla «a finestra stretta si rimpicciolisce»).
   Foto di ogni finestra nei due temi in /private/tmp/zaino-finestre/. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp'),q=JSON.stringify;
const FOTO='/private/tmp/zaino-finestre';
async function wait(e,che,n=150){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+(che||e));}
const MISURA=sel=>`(()=>{const d=document.querySelector(${q(sel)});if(!d)return null;const s=getComputedStyle(d),r=d.getBoundingClientRect(),bar=d.firstElementChild,bs=getComputedStyle(bar),br=bar.getBoundingClientRect(),t=bar.querySelector(':scope>strong'),x=bar.querySelector('.zaino-annulla'),ok=x?.nextElementSibling;
 const velo=d.tagName==='DIALOG'?getComputedStyle(d,'::backdrop').backgroundColor:getComputedStyle(d.closest('.zaino-modale-velo')||d.parentElement).backgroundColor;
 const ico=b=>{if(!b)return null;const q=b.getBoundingClientRect();return {icona:b.querySelector('svg')?.dataset.icona||null,testo:b.textContent.trim(),misura:Math.round(q.width)+'×'+Math.round(q.height),destra:Math.round(r.right-q.right),sopra:Math.round(q.top-r.top)};};
 return {raggio:s.borderRadius,bordo:s.borderTopWidth+' '+s.borderTopStyle+' '+s.borderTopColor,fondo:s.backgroundColor,margine:s.padding,velo,
  barra:{tbar:bar.classList.contains('tbar'),alta:Math.round(br.height),filetto:bs.borderBottomWidth+' '+bs.borderBottomStyle+' '+bs.borderBottomColor},
  titolo:t?[getComputedStyle(t).fontSize,getComputedStyle(t).fontWeight].join(' '):null,tagliato:!!t&&t.scrollWidth>t.clientWidth+1,puntini:!!t&&getComputedStyle(t).textOverflow==='ellipsis',barraLarga:Math.round(br.width),x:ico(x),conferma:ok&&ok.matches('.tbtn')?ico(ok):null,
  dentro:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
  /* Gesti 2: il titolo e il contenuto hanno lo stesso margine. Il contenuto è ciò che si vede fuori dalla barra (testi, campi,
     bottoni, immagini): il titolo comincia dove comincia il più a sinistra; l'ultima icona in alto a destra (la spunta, o la x)
     finisce allo stesso margine dal bordo destro (un contenuto più corto della riga, come una fila di bottoni, non conta). */
  margini:(()=>{const tr=t?.getBoundingClientRect(),foglie=[...d.querySelectorAll('*')].filter(e=>!bar.contains(e)&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden'&&!e.closest('[popover],[hidden],template')&&(e.matches('input,select,textarea,button,img,canvas,iframe,video,hr')||[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))).map(e=>e.getBoundingClientRect()).filter(q=>q.width>0&&q.height>0&&q.bottom>r.top&&q.top<r.bottom&&q.right>r.left&&q.left<r.right);
   if(!tr||!foglie.length)return null;const sx=Math.min(...foglie.map(q=>Math.max(q.left,r.left))),dx=Math.max(...foglie.map(q=>Math.min(q.right,r.right)));
   const ultima=[...bar.querySelectorAll(':scope>.tbtn')].pop();
   return {titolo:Math.round(tr.left-sx),x:ultima?Math.round((r.right-ultima.getBoundingClientRect().right)-(sx-r.left)):null,contenuto:[Math.round(sx-r.left),Math.round(r.right-dx)]};})()};})()`;
async function foto(nome,sel){fs.mkdirSync(FOTO,{recursive:true});const r=await c.val(`(()=>{const r=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:Math.max(0,r.x-16),y:Math.max(0,r.y-16),width:Math.min(innerWidth,r.width+32),height:Math.min(innerHeight,r.height+32),scale:1};})()`);const f=await c.invia('Page.captureScreenshot',{format:'png',clip:r});fs.writeFileSync(path.join(FOTO,nome+'.png'),Buffer.from(f.result.data,'base64'));}
const call=o=>c.val(`vault.presentazioni.comando(${q({corso:'biologia',...o})})`);
const S={};
/* Le finestre: come si aprono, che cosa le chiude, se hanno una conferma. `sel` è la finestra (il <dialog>, o la carta di un
   velo <div>). Le finestre dell'app che non si possono aprire qui sono dette nella consegna. */
const FINESTRE=[
 {nome:'Componenti Squig',sel:'.squig-dialog:not(.drawably-dialog)[open]',conferma:true,apri:'void ZainoSquigUI.apri()'},
 {nome:'Componenti Drawably',sel:'.drawably-dialog[open]',conferma:true,apri:'void ZainoDrawablyUI.apri()'},
 {nome:'Tabella (APPUNTI)',sel:'.note-tabella-dialog[open]',conferma:true,prima:appunto,apri:`document.querySelector('#noteHost .ncb-tabella').click()`},
 {nome:'Disegno (PRESENTA)',sel:'.presenta-disegno-dialog[open]',conferma:true,prima:presenta,apri:`(()=>{document.querySelector('#presentaPane [aria-label="Inserisci"]').click();document.querySelector('.presenta-voci-menu [aria-label="Disegno"]').click();})()`},
 {nome:'Nuova slide',sel:'.presenta-scelta-modello[open]',conferma:false,prima:presenta,apri:`document.querySelector('#presentaPane .presenta-scaletta [aria-label="Nuova slide"]').click()`},
 {nome:'Scegli un’animazione',sel:'.presenta-galleria-animazioni[open]',conferma:true,prima:testo,apri:`document.querySelector('#presentaPane [aria-label="Scegli un’animazione"]').click()`},
 {nome:'Prova la slide',sel:'.presenta-prova-animazioni[open]',conferma:false,prima:testo,apri:`document.querySelector('#presentaPane [aria-label="Prova la slide"]').click()`},
 {nome:'Inserisci dallo zaino (menu della LIM)',sel:'.lim-menu.presenta-materiali[open]',conferma:false,prima:presenta,apri:`(()=>{document.querySelector('#presentaPane [aria-label="Inserisci"]').click();document.querySelector('.presenta-voci-menu [aria-label="Dallo zaino"]').click();})()`},
 {nome:'Disegno (APPUNTI)',sel:'.note-disegno-dialog[open]',conferma:true,prima:appunto,apri:'void AppuntiFigureUI.disegno(NOTES)'},
 {nome:'Scarica dizionari',sel:'dialog.note-dizionari-dialog[open]',conferma:false,prima:appunto,apri:`document.querySelector('#noteHost .note-lingua').click()`,dopo:`document.querySelector('.note-dizionari-menu [data-dizionari-azione=scarica]').click()`},
 {nome:'Abbina i dizionari',sel:'dialog.note-dizionari-dialog[open]',conferma:true,prima:appunto,apri:`document.querySelector('#noteHost .note-lingua').click()`,dopo:`document.querySelector('.note-dizionari-menu [data-dizionari-azione=abbina]').click()`},
 {nome:'Promemoria',sel:'#promemoriaDialog[open]',conferma:false,apri:`document.getElementById('promemoriaBtn').click()`},
 // Il memo e la Citazione si aprono dalla loro strada vera (gesti 2: il fuoco all'apertura lo mette chi apre la finestra).
 {nome:'Comandi degli appunti (memo)',sel:'#noteMemoDialog[open]',conferma:false,prima:appunto,apri:`(()=>{const cm=NOTES.mde.codemirror;cm.focus();cm.setCursor(cm.lineCount(),0);cm.replaceSelection('\\n/memo');return noteComandoRapido(cm,NOTES);})()`},
 {nome:'Citazione PDF',sel:'#citazioneDialog[open]',conferma:false,apri:`(async()=>{const r=await window.vault.citazioni.crea('biologia','01 Botanica.pdf',1,'');if(r.error)throw Error(r.error);void window.citazioneZainoApri(r.rimando,null,{});return 1;})()`},
 {nome:'Carica sfondo',sel:'dialog.tuning-sfondo[open]',conferma:true,apri:`ZainoSfondiUI.apri({tipo:'mappa',valore:null,conferma:async()=>{}})`},
 {nome:'Stili della community',sel:'dialog.stili-community[open]',conferma:true,prima:presenta,apri:`(()=>{const d=ZainoPresenta.documento,s=d.stacks[0].slides[0];ZainoStiliUI.apri({tipo:'slide',nome:'Stile slide',stile:ZainoStili.slide(d,s),destinazione:'Prova delle finestre',valido:()=>true,applica:()=>{}});})()`},
 {nome:'Impostazioni',sel:'#settingsModal:not([hidden])>.media-card',conferma:false,apri:`(()=>{const b=document.getElementById('settingsBtn');b.hidden=false;b.click();})()`,chiudi:`document.getElementById('settingsClose').click()`},
 {nome:'Una domanda (askText)',sel:'#uiModal[open]>.um-card',conferma:true,apri:`void askText('Titolo della prova','valore')`,chiudi:`document.getElementById('umCancel').click()`},
 {nome:'I tuoi riquadri',sel:'#riquadriModal:not([hidden])>.guida-card',conferma:false,apri:'riquadriApri()',chiudi:`document.getElementById('riquadriClose').click()`},
 {nome:'Come si scrive in StudIA (guida)',sel:'#guidaModal:not([hidden])>.guida-card',conferma:false,apri:'apriGuida()',chiudi:`document.getElementById('guidaClose').click()`},
 {nome:'Crediti e licenze',sel:'#creditsModal:not([hidden])>.guida-card',conferma:false,apri:'apriCrediti()',chiudi:`document.getElementById('creditsClose').click()`},
 {nome:'Dashboard costi',sel:'#costsModal:not([hidden])>.media-card',conferma:false,apri:`document.getElementById('openCosts').click()`,chiudi:`document.getElementById('costsClose').click()`},
 {nome:'Sistema la slide',sel:'.presenta-sistema-dialog[open]',conferma:true,prima:presenta,apri:`(()=>{[...document.querySelectorAll('#presentaPane .presenta-tabs .tbtn')].find(b=>b.textContent.trim()==='Layout').click();})()`,dopo:`document.querySelector('#presentaPane .presenta-bacchetta').click()`},
];
async function appunto(){await c.val(`(()=>{bancoForma('uno');bancoAssegna('A','appunti');if(NOTES.cur?.file!==${q(S.nota)})noteOpen(${q(S.nota)},NOTES);})()`);await wait('!!NOTES.cur&&!!NOTES.mde&&!!document.querySelector("#noteHost .note-lingua")','l’appunto');}
async function presenta(){
 await c.val("bancoForma('uno');bancoAssegna('A','presenta')");await wait("!!document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')",'PRESENTA');
 if(!S.doc){const r=await call({azione:'crea',title:'Finestre di prova'});A(r.ok,r.error);S.doc=r.documento.id;}
 if((await c.val('ZainoPresenta.documento?.id'))!==S.doc){await c.val(`ZainoPresenta.apri(${q(S.doc)})`);await wait(`ZainoPresenta.documento?.id===${q(S.doc)}`,'la presentazione di prova');}
}
// Le animazioni sono degli oggetti, non del titolo: un blocco di testo, inserito una volta e scelto.
async function testo(){
 await presenta();
 if(!S.testo){await c.val(`(()=>{document.querySelector('#presentaPane [aria-label="Inserisci"]').click();document.querySelector('.presenta-voci-menu [aria-label="Testo"]').click();})()`);await wait('ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==="text")','il blocco di testo');await chiudi();S.testo=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="text").id');}
 await c.val(`ZainoPresenta.selezionaOggetto(${q(S.testo)})`);await wait(`!!document.querySelector('#presentaPane [aria-label="Scegli un’animazione"]')`,'il pannello delle animazioni');
}
async function chiudi(){await c.val(`(()=>{document.querySelectorAll('[popover]:popover-open').forEach(p=>{try{p.hidePopover();}catch(e){}});document.querySelectorAll('dialog[open]').forEach(d=>d.close());})()`);await c.pausa(150);}
(async()=>{
 await c.collega();await wait(`!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`,'l’app pronta',200);
 const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'),'solo sullo zaino di prova: '+vault);await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),attivo:BANCO.attivo,tema:document.documentElement.dataset.theme||'',memoria:{...localStorage}})`);
 const esiti={},err=[];
 try{
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
  S.nota=await c.val(`(()=>{const r=notesApi().save('biologia',null,{title:'Finestre'},'Testo.');notesReload();return r.file;})()`);
  // Un'immagine nell'album: senza media né parole chiave «Inserisci dallo zaino» mostra solo un avviso, e la finestra non c'è.
  S.album=await c.val(`(()=>{const k=document.createElement('canvas');k.width=64;k.height=36;k.getContext('2d').fillRect(0,0,64,36);const r=window.vault.album.salva('biologia',{origine:'foto',materiale:'finestre.png',didascalia:'Finestre',dati:k.toDataURL('image/png')});try{fotoAggiorna();}catch(e){}return r.voce.id;})()`);
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(200);esiti[tema]={};
   for(const f of FINESTRE){
    try{
     await chiudi();if(f.prima)await f.prima();await c.val(f.apri);if(f.dopo){await c.pausa(300);await c.val(f.dopo);}
     await wait(`!!document.querySelector(${q(f.sel)})`,'la finestra «'+f.nome+'»',100);await c.pausa(350);
     esiti[tema][f.nome]=await c.val(MISURA(f.sel));await foto(tema+'-'+f.nome.replace(/[^\wàèéìòù]+/gi,'-').toLowerCase(),f.sel);
     /* IL FUOCO (gesti 2, «Sì, ovunque»): all'apertura sulla finestra, mai su un campo né sulla x; un Tab porta al primo campo
        del contenuto, fuori dalla barra del titolo. */
     const chi=`(()=>{const d=document.querySelector(${q(f.sel)}),a=document.activeElement,bar=d.firstElementChild;return {finestra:a===d,dentro:!!a&&a!==d&&d.contains(a),nellaBarra:!!a&&bar.contains(a),che:a?(a.getAttribute('aria-label')||a.id||a.tagName+'.'+String(a.className).slice(0,30)):null,
      campi:[...d.querySelectorAll('input:not([type=hidden]),select,textarea,button,a[href],summary,iframe,[tabindex]:not([tabindex="-1"])')].some(e=>!bar.contains(e)&&!e.disabled&&e.getClientRects().length)};})()`;
     esiti[tema][f.nome].fuoco=await c.val(chi);
     for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
     esiti[tema][f.nome].tab=await c.val(chi);
     /* A FINESTRA STRETTA (gesti 2 del 19 novembre 2026: il titolo resta a 17 px): la finestra larga 390 px; la barra su una riga,
        niente che ne esca, il titolo che non copre la x e nel corpo di prima; se è tagliato, coi puntini, e col nome intero
        nel suggerimento quando ci passa sopra il puntatore VERO. Poi la finestra torna com'era. */
     await c.val(`(async()=>{const d=document.querySelector(${q(f.sel)});d.dataset.provaLarga=d.style.width;d.dataset.provaMin=d.style.minWidth;d.dataset.provaAlta=d.firstElementChild.getBoundingClientRect().height;d.style.width='390px';d.style.minWidth='0';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return 1;})()`);
     const stretta=await c.val(`(()=>{const d=document.querySelector(${q(f.sel)}),bar=d.firstElementChild,br=bar.getBoundingClientRect(),t=bar.querySelector(':scope>strong'),x=bar.querySelector('.zaino-annulla'),tr=t.getBoundingClientRect();
      const fuori=[...bar.children].filter(e=>{const r=e.getBoundingClientRect();return r.width>0&&(r.left<br.left-1||r.right>br.right+1);}).map(e=>e.getAttribute('aria-label')||e.tagName);
      return {tagliato:t.scrollWidth>t.clientWidth+1,puntini:getComputedStyle(t).textOverflow==='ellipsis',font:getComputedStyle(t).fontSize+' '+getComputedStyle(t).fontWeight,unaRiga:br.height<=Number(d.dataset.provaAlta)+1,fuori,sopra:!!x&&tr.right>x.getBoundingClientRect().left+1,intero:t.textContent.trim(),punto:{x:Math.round(tr.left+Math.min(tr.width/2,40)),y:Math.round(tr.top+tr.height/2)}};})()`);
     if(stretta.tagliato){await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',...stretta.punto});await c.pausa(80);stretta.suggerimento=await c.val(`document.querySelector(${q(f.sel)}).firstElementChild.querySelector(':scope>strong').title`);await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});}
     await c.val(`(()=>{const d=document.querySelector(${q(f.sel)});d.style.width=d.dataset.provaLarga;d.style.minWidth=d.dataset.provaMin;delete d.dataset.provaLarga;delete d.dataset.provaMin;delete d.dataset.provaAlta;return 1;})()`);
     esiti[tema][f.nome].stretta=stretta;
     if(f.chiudi){await c.val(f.chiudi);await wait(`!document.querySelector(${q(f.sel)})`,'«'+f.nome+'» si chiude');}
     if(f.nome==='Tabella (APPUNTI)'){
      // La scheda accesa si distingue (fondo e segno dei comandi premuti), le altre no.
      const schede=await c.val(`[...document.querySelectorAll('.note-tabella-dialog .note-tabella-sezioni>[role=tab]')].map(b=>[b.getAttribute('aria-selected'),getComputedStyle(b).backgroundColor,getComputedStyle(b).color])`);
      const accesa=schede.filter(s=>s[0]==='true'),spente=schede.filter(s=>s[0]!=='true');
      if(accesa.length!==1||spente.some(s=>s[1]===accesa[0][1]&&s[2]===accesa[0][2]))err.push(tema+' · tabelle: la scheda accesa non si distingue: '+q(schede));
      const atteso=await c.val(`(()=>{const i=document.createElement('i');i.style.background='var(--comando-selezionato-bg)';document.body.append(i);const v=getComputedStyle(i).backgroundColor;i.remove();return v;})()`);
      if(accesa[0]?.[1]!==atteso)err.push(tema+' · tabelle: la scheda accesa ha '+accesa[0]?.[1]+' invece di --comando-selezionato-bg '+atteso);
     }
    }catch(e){err.push(tema+' · '+f.nome+': non aperta — '+String(e.message||e).slice(0,200));}
   }
   await chiudi();
   const rif=esiti[tema]['Componenti Squig'];A(rif&&rif.x&&rif.conferma,'il riferimento: '+q(rif));
   for(const f of FINESTRE){
    const m=esiti[tema][f.nome];if(!m)continue;const dove=tema+' · '+f.nome+': ';
    for(const k of ['raggio','bordo','fondo','margine','velo'])if(m[k]!==rif[k])err.push(dove+k+' '+q(m[k])+' invece di '+q(rif[k]));
    /* Il titolo: quello del riferimento, a ogni larghezza (17 px, 700). Tagliato solo coi puntini. */
    if(m.titolo!==rif.titolo)err.push(dove+'titolo '+q(m.titolo)+' invece di '+q(rif.titolo)+' (barra '+m.barraLarga+' px)');
    if(m.tagliato&&!m.puntini)err.push(dove+'il titolo è tagliato senza i puntini');
    const s=m.stretta;if(s){
     if(s.font!==rif.titolo)err.push(dove+'a 390 px il titolo è '+q(s.font)+' invece di '+q(rif.titolo));
     if(!s.unaRiga||s.fuori.length||s.sopra)err.push(dove+'a 390 px la barra deve stare su una riga, senza niente che ne esca e col titolo che non copre la x: '+q(s));
     if(s.tagliato&&(!s.puntini||s.suggerimento!==s.intero))err.push(dove+'a 390 px il titolo tagliato deve avere i puntini e il nome intero nel suggerimento: '+q(s));}
    if(m.margini&&(Math.abs(m.margini.titolo)>1||(m.margini.x!==null&&Math.abs(m.margini.x)>1)))err.push(dove+'il titolo e la x non hanno il margine del contenuto: '+q(m.margini));
    if(!m.fuoco.finestra)err.push(dove+'all’apertura il fuoco è su '+q(m.fuoco.che)+' invece che sulla finestra');
    if(m.tab.campi&&(!m.tab.dentro||m.tab.nellaBarra))err.push(dove+'un Tab dalla finestra deve portare al primo campo del contenuto, non a '+q(m.tab.che));
    if(!m.barra.tbar||m.barra.alta!==rif.barra.alta||m.barra.filetto!==rif.barra.filetto)err.push(dove+'barra del titolo '+q(m.barra)+' invece di '+q(rif.barra));
    if(!m.dentro)err.push(dove+'esce dallo schermo');
    if(!m.x)err.push(dove+'manca la x (.zaino-annulla)');
    else{const ultimo=f.conferma?m.conferma:m.x,attesoUltimo=rif.conferma;
     if(m.x.icona!=='x'||m.x.testo||m.x.misura!==rif.x.misura)err.push(dove+'la x non è come quella del riferimento: '+q(m.x));
     if(f.conferma&&(!m.conferma||m.conferma.icona!=='check'||m.conferma.testo||m.conferma.misura!==rif.conferma.misura))err.push(dove+'la spunta non è come quella del riferimento: '+q(m.conferma));
     if(!f.conferma&&m.conferma)err.push(dove+'senza conferma deve avere la sola x: '+q(m.conferma));
     if(ultimo&&(ultimo.destra!==attesoUltimo.destra||ultimo.sopra!==attesoUltimo.sopra))err.push(dove+'in alto a destra non come il riferimento: '+q(ultimo)+' invece di '+q(attesoUltimo));}
   }
  }
  /* La domanda (askText) con la sola tastiera: un Tab porta al campo, Invio conferma; Esc annulla anche col fuoco sulla finestra. */
  const tasto=async(key,code,vk)=>{for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk});};
  await c.val(`void (window.__domanda=askText('Titolo della prova','valore'))`);await wait(`!!document.querySelector('#uiModal[open]')`,'la domanda');
  await tasto('Tab','Tab',9);const campo=await c.val(`document.activeElement.id`);await c.invia('Input.insertText',{text:'scritto'});await tasto('Enter','Enter',13);
  const confermato=await c.val(`Promise.race([window.__domanda,new Promise(r=>setTimeout(()=>r('nessuna risposta'),1000))])`);
  await c.val(`void (window.__domanda=askText('Titolo della prova','valore'))`);await wait(`!!document.querySelector('#uiModal[open]')`,'la domanda');await tasto('Escape','Escape',27);
  const annullato=await c.val(`Promise.race([window.__domanda,new Promise(r=>setTimeout(()=>r('nessuna risposta'),1000))])`);
  await c.val(`(()=>{if(document.querySelector('#uiModal[open]'))document.getElementById('umCancel').click();delete window.__domanda;return 1;})()`);
  if(campo!=='umInput'||confermato!=='scritto'||annullato!==null)err.push('la domanda con la tastiera: Tab porta a '+q(campo)+', Invio dà '+q(confermato)+', Esc dà '+q(annullato)+' (attesi umInput, «scritto», null)');
  // Dove porta il primo Tab dalla finestra, finestra per finestra (tema chiaro): lo riporta la consegna.
  console.log('  primo Tab: '+FINESTRE.map(f=>f.nome+' → '+(esiti.chiaro[f.nome]?.tab?.che??'—')).join(' · '));
  A.deepEqual(err,[],'ogni finestra ha la veste di Squig, nei due temi');
  console.log('✓ La veste di Squig: '+FINESTRE.length+' finestre nei due temi come «Componenti Squig» (angoli, bordo, fondo, margini, velo, barra, x e spunta in alto a destra); la scheda accesa delle tabelle si distingue · foto in '+FOTO);
 }finally{
  await chiudi().catch(()=>{});
  await c.val(`(async()=>{try{await ZainoPresenta.flush();}catch(e){}try{ZainoPresenta.chiudi();}catch(e){}try{noteMolla();}catch(e){}
   if(${q(prima.tema)})document.documentElement.dataset.theme=${q(prima.tema)};else delete document.documentElement.dataset.theme;
   localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};BANCO.attivo=${q(prima.attivo)};bancoDisegna();return true;})()`).catch(e=>console.log('⚠️ ripristino: '+e.message));
  if(S.doc)fs.rmSync(P.directory(vault,'biologia',S.doc),{recursive:true,force:true});
  if(S.nota)try{require('../../lib/appunti').remove(vault,'biologia',S.nota);}catch(e){}
  if(S.album)try{require('../../lib/album').rimuovi(vault,'biologia',S.album,{insisti:true});}catch(e){}
  await c.invia('Emulation.clearDeviceMetricsOverride');
  const avvio=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait(`performance.timeOrigin!==${avvio}&&!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`,'l’app ricaricata',200);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
