'use strict';
/* LA VESTE DI SQUIG PER TUTTE LE FINESTRE (richiesta dell'utente del 17 novembre 2026: «tutti i modali […] devono avere lo
   stile uguale ai modali 'Componente squig' e 'componente drawably': angoli arrotondati e bottoni con le icone annulla e usa
   in alto a destra. Questo stile deve essere lo stile di default per tutte le finestre, per esempio anche quella di
   'IMPOSTAZIONI'»).
   La cornice è UNA (interfaccia/finestra.css, .zaino-modale) e la barra del titolo pure (interfaccia/finestra.js,
   ZainoFinestra.barra). La prova apre ogni finestra, nel tema chiaro e in quello scuro, e la confronta col riferimento — la
   finestra «Componenti Squig» — misurata nello stesso giro: angoli, bordo, fondo, margini, velo, la barra del titolo (prima
   nella finestra, alta uguale, col filetto), il titolo, e in alto a destra la x (sola icona, 40×40, .zaino-annulla) e la
   spunta, agli stessi pixel dal bordo. Una finestra senza «conferma» ha la sola x, dove il riferimento ha la spunta.
   In più: la scheda accesa del dialogo delle tabelle si distingue dalle altre; nessun titolo è tagliato; e a finestra stretta
   (390 px) il titolo di ogni finestra sta intero nel corpo delle testate (decisione dell'utente del 19 novembre 2026).
   Foto di ogni finestra nei due temi in /private/tmp/zaino-finestre/. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp'),q=JSON.stringify;
const FOTO='/private/tmp/zaino-finestre';
async function wait(e,che,n=150){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+(che||e));}
const MISURA=sel=>`(()=>{const d=document.querySelector(${q(sel)});if(!d)return null;const s=getComputedStyle(d),r=d.getBoundingClientRect(),bar=d.firstElementChild,bs=getComputedStyle(bar),br=bar.getBoundingClientRect(),t=bar.querySelector(':scope>strong'),x=bar.querySelector('.zaino-annulla'),ok=x?.nextElementSibling;
 const velo=d.tagName==='DIALOG'?getComputedStyle(d,'::backdrop').backgroundColor:getComputedStyle(d.closest('.zaino-modale-velo')||d.parentElement).backgroundColor;
 const ico=b=>{if(!b)return null;const q=b.getBoundingClientRect();return {icona:b.querySelector('svg')?.dataset.icona||null,testo:b.textContent.trim(),misura:Math.round(q.width)+'×'+Math.round(q.height),destra:Math.round(r.right-q.right),sopra:Math.round(q.top-r.top)};};
 return {raggio:s.borderRadius,bordo:s.borderTopWidth+' '+s.borderTopStyle+' '+s.borderTopColor,fondo:s.backgroundColor,margine:s.padding,velo,
  barra:{tbar:bar.classList.contains('tbar'),alta:Math.round(br.height),filetto:bs.borderBottomWidth+' '+bs.borderBottomStyle+' '+bs.borderBottomColor},
  titolo:t?[getComputedStyle(t).fontSize,getComputedStyle(t).fontWeight].join(' '):null,tagliato:!!t&&t.scrollWidth>t.clientWidth+1,barraLarga:Math.round(br.width),testate:getComputedStyle(document.documentElement).getPropertyValue('--tb-fs').trim(),x:ico(x),conferma:ok&&ok.matches('.tbtn')?ico(ok):null,
  dentro:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight};})()`;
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
 {nome:'Comandi degli appunti (memo)',sel:'#noteMemoDialog[open]',conferma:false,apri:`document.getElementById('noteMemoDialog').showModal()`},
 {nome:'Citazione PDF',sel:'#citazioneDialog[open]',conferma:false,apri:`document.getElementById('citazioneDialog').showModal()`},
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
 await c.val("bancoForma('uno');bancoAssegna('A','presenta')");await wait("!!document.querySelector('#presentaPane [aria-label=Documento]')",'PRESENTA');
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
     /* A FINESTRA STRETTA (decisione dell'utente del 19 novembre 2026, «Si rimpicciolisce»): la finestra larga 390 px, il titolo
        intero nel corpo delle testate, la barra su una riga, il titolo che non copre la x. Poi la finestra torna com'era. */
     esiti[tema][f.nome].stretta=await c.val(`(async()=>{const d=document.querySelector(${q(f.sel)}),prima=d.style.width,primaMin=d.style.minWidth,altaLarga=d.firstElementChild.getBoundingClientRect().height;d.style.width='390px';d.style.minWidth='0';await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const bar=d.firstElementChild,t=bar.querySelector(':scope>strong'),x=bar.querySelector('.zaino-annulla'),bs=getComputedStyle(bar),esito={tagliato:t.scrollWidth>t.clientWidth+1,font:getComputedStyle(t).fontSize,unaRiga:bar.getBoundingClientRect().height<=altaLarga+1,sopra:!!x&&t.getBoundingClientRect().right>x.getBoundingClientRect().left+1};
      d.style.width=prima;d.style.minWidth=primaMin;return esito;})()`);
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
    /* Il titolo: quello del riferimento; sotto i 400 px di barra quello delle testate (--tb-fs della radice), per tutte. */
    const titoloAtteso=m.barraLarga<=400?m.testate+' 700':rif.titolo;if(m.titolo!==titoloAtteso)err.push(dove+'titolo '+q(m.titolo)+' invece di '+q(titoloAtteso)+' (barra '+m.barraLarga+' px)');
    if(m.tagliato)err.push(dove+'il titolo è tagliato');
    const s=m.stretta;if(s&&(s.tagliato||s.font!==m.testate||!s.unaRiga||s.sopra))err.push(dove+'a 390 px il titolo deve stare intero, nel corpo delle testate ('+m.testate+'), su una riga e senza coprire la x: '+q(s));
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
  A.deepEqual(err,[],'ogni finestra ha la veste di Squig, nei due temi');
  console.log('✓ La veste di Squig: '+FINESTRE.length+' finestre nei due temi come «Componenti Squig» (angoli, bordo, fondo, margini, velo, barra, x e spunta in alto a destra); la scheda accesa delle tabelle si distingue · foto in '+FOTO);
 }finally{
  await chiudi().catch(()=>{});
  await c.val(`(async()=>{try{await ZainoPresenta.flush();}catch(e){}try{ZainoPresenta.chiudi();}catch(e){}try{noteMolla();}catch(e){}
   if(${q(prima.tema)})document.documentElement.dataset.theme=${q(prima.tema)};else delete document.documentElement.dataset.theme;
   localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};BANCO.attivo=${q(prima.attivo)};bancoDisegna();return true;})()`).catch(e=>console.log('⚠️ ripristino: '+e.message));
  if(S.doc)fs.rmSync(path.join(vault,'Zaini/biologia/PRESENTAZIONI',S.doc),{recursive:true,force:true});
  if(S.nota)try{require('../../lib/appunti').remove(vault,'biologia',S.nota);}catch(e){}
  if(S.album)try{require('../../lib/album').rimuovi(vault,'biologia',S.album,{insisti:true});}catch(e){}
  await c.invia('Emulation.clearDeviceMetricsOverride');
  const avvio=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait(`performance.timeOrigin!==${avvio}&&!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`,'l’app ricaricata',200);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
