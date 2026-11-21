'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp'),q=JSON.stringify;
const W='document.querySelector(".tuning-finestra>iframe")?.contentWindow';
async function wait(e){for(let i=0;i<160;i++){if(await c.val(e))return;await c.pausa(70);}throw Error('Attesa '+e+' · '+await c.val('(document.querySelector(".tuning-finestra>iframe")?.contentDocument.getElementById("demoErrore")?.textContent||document.querySelector(".tuning-stato")?.textContent)'));}
async function click(sel){await wait('!!document.querySelector('+q(sel)+')');await c.val('document.querySelector('+q(sel)+').scrollIntoView({block:"center",behavior:"instant"})');await c.clicca(sel);}
async function premi(nome){const e='[...(document.querySelector(".tuning-menu:popover-open")||document.querySelector(".tuning-finestra[open]")||document).querySelectorAll("button")].find(b=>(b.textContent.trim()||b.getAttribute("aria-label"))==='+q(nome)+')';await wait(e+'&&!'+e+'.disabled');await c.val(e+'.scrollIntoView({block:"center",behavior:"instant"})');const r=await c.val('(()=>{const e='+e+',r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:e.contains(document.elementFromPoint(x,y)),hit:document.elementFromPoint(x,y)?.outerHTML};})()');if(!r.ok){await foto('tuning-errore');throw Error(nome+' coperto: '+r.hit);}for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});}
async function menu(id){await click('.tuning-card[data-stile-id="'+id+'"] [aria-haspopup=menu]');await wait('!!document.querySelector(".tuning-menu:popover-open")');}
async function pronto(){await wait('!!'+W+'?.ZainoTuningAmbiente');await wait('!document.querySelector(".tuning-finestra [data-attendi-editor]").disabled');}
async function apri(id){await menu(id);await premi('Modifica');await pronto();}
async function clona(id){await menu(id);await premi('Clona');await pronto();}
const NOME='document.querySelector(\'.tuning-finestra [aria-label="Nome dello stile"]\')',dalNome=n=>'ZainoRaccolta.elenco(null,true).find(r=>r.pacchetto.nome==='+JSON.stringify(n)+')';
async function input(selector,value){await c.val('(()=>{const i='+W+'.document.querySelector('+q(selector)+');if(!i)throw Error("Campo non trovato");i.value='+q(String(value))+';i.dispatchEvent(new Event("input",{bubbles:true}));i.dispatchEvent(new Event("change",{bubbles:true}));})()');}
// La spunta salva e CHIUDE (come in «Componenti Squig»); il «salvato» lo dice la galleria.
async function salva(){await c.val('document.querySelector(".tuning-stato").textContent=""');await premi('Salva stile');await wait('!document.querySelector(".tuning-finestra")&&document.querySelector(".tuning-stato").textContent==="Stile salvato."');}
async function scarta(esc=false){let n=0;const l=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening'){n++;c.invia('Page.handleJavaScriptDialog',{accept:true});}};c.ws().on('message',l);try{if(esc){for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});}else await premi('Chiudi');await wait('!document.querySelector(".tuning-finestra")');}finally{c.ws().off('message',l);}return n;}
async function rifiutaChiusura(){
 let conferme=0;const listener=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening'){conferme++;c.invia('Page.handleJavaScriptDialog',{accept:false});}};
 c.ws().on('message',listener);
 try{await premi('Chiudi');for(let n=0;n<30&&!conferme;n++)await c.pausa(50);A.equal(conferme,1,'Annulla/Ripeti richiede conferma prima di scartare');await wait('!!document.querySelector(".tuning-finestra[open]")');}
 finally{c.ws().off('message',listener);}
}
async function cronologia(tasto){await c.val(W+'.document.getElementById("presentaPane").dispatchEvent(new KeyboardEvent("keydown",{key:'+q(tasto)+',metaKey:true,bubbles:true,cancelable:true}))');}
const riga=id=>'ZainoRaccolta.elenco(null,true).find(r=>r.id==='+q(id)+')';
async function foto(nome){await c.pausa(300);fs.writeFileSync('/private/tmp/zaino-'+nome+'.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));}
async function reload(){const t=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait('performance.timeOrigin!=='+t+'&&!!window.ZainoTuning&&!!window.ZainoPresenta');}
(async()=>{
 await c.collega();await c.invia('Page.enable');await wait('!!window.ZainoTuning&&!!window.ZainoPresenta');A((await c.val('vault.path')).includes('studia-zaino-prova-'));
 const raccoltaPrima=await c.val('JSON.stringify(ZainoRaccolta.leggi())');
 const prima=await c.val('({...localStorage})'),materiale=await c.val('JSON.stringify({vista:MAPPA.vista,presenta:ZainoPresenta.documento})');
 try{
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});await click('#settingsBtn');await click('[data-tab=tuning]');await wait('document.querySelectorAll(".tuning-card").length>=5');
  A(await c.val('[...document.querySelectorAll("#tuningPane button")].some(b=>b.textContent==="Nuovo stile")'));
  // Un preinstallato si CLONA soltanto (come tabelle e layout), si esporta e si nasconde; non si modifica né si elimina.
  await menu('mappa-lavagna');A.deepEqual(await c.val('[...document.querySelectorAll(".tuning-menu button")].map(b=>b.textContent)'),['Clona','Esporta','Nascondi']);await premi('Nascondi');A(!await c.val('!!document.querySelector("#mAspetto [data-stile-id=mappa-lavagna]")'));
  await c.val('(()=>{const s=document.querySelector(".tuning-filtri select");s.value="nascosti";s.dispatchEvent(new Event("change"));})()');await menu('mappa-lavagna');await premi('Mostra');await c.val('(()=>{const s=document.querySelector(".tuning-filtri select");s.value="visibili";s.dispatchEvent(new Event("change"));})()');await foto('tuning-gallery');
  A.match(await c.val('(()=>{try{ZainoRaccolta.cambia({tipo:"salva",id:"mappa-lavagna",pacchetto:{...'+riga('mappa-lavagna')+'.pacchetto,nome:"Altro nome"}});return "salvato";}catch(e){return e.message;}})()'),/non si modificano: clonalo/,'la raccolta rifiuta di cambiare un preinstallato');
  const lavagna=await c.val(riga('mappa-lavagna')+'.pacchetto'),quanti=await c.val('ZainoRaccolta.elenco(null,true).length');
  await clona('mappa-lavagna');
  // Testata: x e spunta di SOLA ICONA come «Componenti Squig»; «Carica sfondo…» sta nelle impostazioni (18 novembre 2026).
  A.deepEqual(await c.val('[...document.querySelectorAll(".tuning-finestra .media-head button")].filter(b=>!b.hidden).map(b=>[b.getAttribute("aria-label")||b.textContent,b.textContent.trim(),!!b.querySelector("svg")])'),[['Chiudi','',true],['Salva stile','',true]]);
  // La copia si chiama «… (copia)», e finché non la salvi non c'è: chiudere chiede se scartarla.
  A.equal(await c.val(NOME+'.value'),lavagna.nome+' (copia)');A.equal(await scarta(true),1,'una copia mai salvata chiede conferma');A(await c.val('!settingsModal.hidden&&document.querySelector(".tuning-tipi [data-tipo=mappa]").getAttribute("aria-pressed")==="true"'),'D6 Esc conserva Mappe');A.equal(await c.val('ZainoRaccolta.elenco(null,true).length'),quanti,'scartata, la copia non entra nella raccolta');
  await clona('mappa-lavagna');A.equal(await c.val(W+'.ZainoTuningAmbiente.demo.nodi.length'),7);A.equal(await c.val(W+'.document.querySelectorAll("#mappaSvg image").length'),2);await input('[data-aspetto=raggio]',18);await foto('tuning-mappa');await salva();
  const mia=await c.val(dalNome(lavagna.nome+' (copia)')+'?.id');A(mia,'la copia salvata è nella raccolta');A.equal(await c.val(riga(mia)+'.pacchetto.stile.raggio'),18);A.deepEqual(await c.val(riga('mappa-lavagna')+'.pacchetto'),lavagna,'il preinstallato resta com’era');
  await menu(mia);A.deepEqual(await c.val('[...document.querySelectorAll(".tuning-menu button")].map(b=>b.textContent)'),['Modifica','Clona','Esporta','Nascondi','Elimina'],'uno stile dell’utente: Modifica ed Elimina');await c.val('document.querySelector(".tuning-menu:popover-open")?.hidePopover()');
  // Aperto da fuori (ZainoTuning.apri, «Personalizza in TUNING»), un preinstallato dà la sua copia, col primo nome libero.
  await c.val('ZainoTuning.apri("mappa","mappa-lavagna")');await pronto();A.equal(await c.val(NOME+'.value'),lavagna.nome+' (copia) 2');A.equal(await scarta(),1);
  await apri(mia);
  /* L'errore del demo è un TESTO d'errore: --err-ink, come figure.css, tabelle.css e la chat, chiaro e
     scuro, e diverso dal testo normale. Prima usava --accent, mai definito, e usciva nel colore del testo. */
  for(const tema of ['chiaro','scuro']){
   const errore=await c.val(`(()=>{const w=${W},d=w.document,e=d.getElementById('demoErrore'),tema0=d.documentElement.dataset.theme;d.documentElement.dataset.theme=${JSON.stringify(tema)};e.textContent='Errore di prova';
    const p=d.createElement('i');p.style.color='var(--err-ink)';d.body.append(p);const r={testo:w.getComputedStyle(e).color,rosso:w.getComputedStyle(p).color,normale:w.getComputedStyle(d.body).color};p.remove();e.textContent='';d.documentElement.dataset.theme=tema0;return r;})()`);
   A(errore.testo===errore.rosso&&errore.testo!==errore.normale,'l’errore del demo di TUNING è in --err-ink ('+tema+'): '+JSON.stringify(errore));
  }
  await input('[data-aspetto=raggio]',20);
  let accetta=false;const conferma=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening')c.invia('Page.handleJavaScriptDialog',{accept:accetta});};c.ws().on('message',conferma);await premi('Chiudi');A(await c.val('!!document.querySelector(".tuning-finestra[open]")'));accetta=true;await premi('Chiudi');c.ws().off('message',conferma);await wait('!document.querySelector(".tuning-finestra")');A.equal(await c.val(riga(mia)+'.pacchetto.stile.raggio'),18);
  await click('.tuning-tipi [data-tipo=navbar]');const steps=await c.val(riga('navbar-steps')+'.pacchetto');await clona('navbar-steps');await wait(W+'.document.querySelectorAll(".presenta-slide-mini").length===3');
  // La navbar si prova su un giro: una slide principale e due di approfondimento (18 novembre 2026).
  A.equal(await c.val(W+'.ZainoPresenta.documento.stacks.length'),1);await input('[aria-label="Diametro dei cerchi"]',48);await foto('tuning-navbar');await salva();
  const nav=await c.val(dalNome(steps.nome+' (copia)')+'?.id');A.equal(await c.val(riga(nav)+'.pacchetto.stile.grafica.markerSize'),48);A.deepEqual(await c.val(riga('navbar-steps')+'.pacchetto'),steps);
  // Riaperto: un cambio annullato con Annulla è ancora un cambio per la guardia; scartarlo lascia la raccolta com'era.
  await apri(nav);await wait(W+'.document.querySelectorAll(".presenta-slide-mini").length===3');await input('[aria-label="Diametro dei cerchi"]',30);
  await cronologia('z');await wait(W+'.document.querySelector(\'[aria-label="Diametro dei cerchi"]\').value==="48"');await rifiutaChiusura();
  await cronologia('y');await wait(W+'.document.querySelector(\'[aria-label="Diametro dei cerchi"]\').value==="30"');A.equal(await scarta(),1);A.equal(await c.val(riga(nav)+'.pacchetto.stile.grafica.markerSize'),48);
  await click('.tuning-tipi [data-tipo=slide]');const leggibile=await c.val(riga('slide-leggibile')+'.pacchetto');await clona('slide-leggibile');await wait(W+'.document.querySelectorAll(".presenta-slide-mini").length===9');await input('[aria-label="Dimensione testo"]',68);await foto('tuning-slide');for(const width of [700,390,1400]){await c.invia('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false});await c.pausa(80);A(await c.val('document.querySelector(".tuning-finestra").scrollWidth<=innerWidth+1'));}await salva();
  A.equal(await c.val(dalNome(leggibile.nome+' (copia)')+'.pacchetto.stile.titolo'),68);A.deepEqual(await c.val(riga('slide-leggibile')+'.pacchetto'),leggibile);
  A.equal(await c.val('JSON.stringify({vista:MAPPA.vista,presenta:ZainoPresenta.documento})'),materiale,'la demo non modifica i materiali aperti');
  const root=(await c.invia('DOM.getDocument')).result.root.nodeId,nodeId=(await c.invia('DOM.querySelector',{nodeId:root,selector:'#tuningFile'})).result.nodeId;await c.invia('DOM.setFileInputFiles',{nodeId,files:[path.resolve(__dirname,'../../App/guida-zaino/download/stili/bosco.zaino-stile.json')]});await wait('ZainoRaccolta.elenco("mappa").some(r=>r.pacchetto.nome==="Bosco")');const id=await c.val('ZainoRaccolta.elenco("mappa").find(r=>r.pacchetto.nome==="Bosco").id');
  await menu(id);A.deepEqual(await c.val('[...document.querySelectorAll(".tuning-menu button")].map(b=>b.textContent)'),['Modifica','Clona','Esporta','Nascondi','Elimina']);
  const listener=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening')c.invia('Page.handleJavaScriptDialog',{accept:true});};c.ws().on('message',listener);await premi('Elimina');c.ws().off('message',listener);await wait('!'+riga(id));
  for(const width of [700,390,1400]){await c.invia('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await c.pausa(80);A(await c.val('document.getElementById("tuningPane").scrollWidth<=innerWidth+1'));}
  await click('#settingsClose');await reload();A.equal(await c.val(riga(mia)+'.pacchetto.stile.raggio'),18);A.equal(await c.val(riga(nav)+'.pacchetto.stile.grafica.markerSize'),48);A.deepEqual(await c.val(riga('mappa-lavagna')+'.pacchetto'),lavagna);A(!await c.val(riga(id)));
  console.log('✓ TUNING: menu per tile allineato ai preset, preinstallati solo da clonare (anche da ZainoTuning.apri), x e spunta di sola icona, importati eliminabili; editor reali su demo 3×3 e 7 nodi/2 immagini; salvataggio, isolamento materiali, visibilità e riavvio.');
  /* GESTI 2, punto 8: il testo delle anteprime delle mappe è disegnato DENTRO il suo riquadro fin dal primo momento. Prima la
     scala della tessera era un transform arrivato dopo, e il testo restava impaginato per la scala di prima: più grande e
     spostato a destra, fuori dal riquadro, finché qualcos'altro non lo reimpaginava. La prova fotografa il riquadro del nodo
     «Foresta» della prima tessera e cerca dove stanno i pixel scuri del testo: il loro centro deve stare al centro del riquadro. */
  // Le Impostazioni si riaprono e la scheda TUNING si sceglie nello stesso gesto, a 1440×900: è lì che la sonda lo vedeva sempre.
  await c.val(`(()=>{if(!document.getElementById('settingsModal').hidden)document.getElementById('settingsClose').click();return 1;})()`);await wait(`document.getElementById('settingsModal').hidden`);
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await c.val(`(()=>{document.getElementById('settingsBtn').click();document.querySelector('#settingsModal .set-tab[data-tab=tuning]').click();return 1;})()`);
  await wait('document.querySelectorAll("#tuningPane .tuning-campione g.mnodo").length>0');await c.pausa(300);
  const nodo=await c.val(`(()=>{const r=document.querySelector('#tuningPane .tuning-campione g.mnodo[data-id="a"] rect').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,scale:3};})()`);
  const fotoNodo=(await c.invia('Page.captureScreenshot',{format:'png',clip:nodo})).result.data;
  const testoNodo=await c.val(`(async()=>{const i=new Image();i.src='data:image/png;base64,${fotoNodo}';await i.decode();const k=document.createElement('canvas');k.width=i.width;k.height=i.height;const g=k.getContext('2d');g.drawImage(i,0,0);const d=g.getImageData(0,0,k.width,k.height).data;let n=0,sx=0,sy=0;
   for(let y=3;y<k.height-3;y++)for(let x=3;x<k.width-3;x++){const o=(y*k.width+x)*4;if(d[o]*.3+d[o+1]*.59+d[o+2]*.11<90){n++;sx+=x;sy+=y;}}
   return {pixel:n,dx:n?Math.round(sx/n-k.width/2):null,dy:n?Math.round(sy/n-k.height/2):null,riquadro:[k.width,k.height]};})()`);
  if(!(testoNodo.pixel>20&&Math.abs(testoNodo.dx)<=4&&Math.abs(testoNodo.dy)<=4))fs.writeFileSync('/private/tmp/zaino-tuning-nodo.png',Buffer.from(fotoNodo,'base64'));
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});await c.val(`document.getElementById('settingsClose').click()`);await wait(`document.getElementById('settingsModal').hidden`);
  /* ⚠️ Il controllo dei pixel qui sopra NON l'ho visto rosso dentro questa prova: il testo «vecchio» lo mostrava la sonda (una
     foto della tessera a 3× subito dopo la prima apertura delle Impostazioni nell'app appena partita), non questa sequenza.
     Resta come guardia. Il meccanismo che la sonda ha mostrato si controlla qui: la scala è uno zoom (che fa reimpaginare il
     testo dell'SVG), non un transform. */
  A.deepEqual(await c.val(`(()=>{const k=document.querySelector('#tuningPane .tuning-campione'),d=k.firstElementChild,s=getComputedStyle(d);return {transform:s.transform,zoomComeScala:Math.abs(parseFloat(s.zoom)-parseFloat(k.style.getPropertyValue('--tuning-scala')))<.001};})()`),{transform:'none',zoomComeScala:true},'la scala dell’anteprima è uno zoom, non un transform');
  A.ok(testoNodo.pixel>20&&Math.abs(testoNodo.dx)<=4&&Math.abs(testoNodo.dy)<=4,'il testo «Foresta» dell’anteprima sta al centro del suo riquadro (foto in /private/tmp/zaino-tuning-nodo.png): '+JSON.stringify(testoNodo));
  /* GESTI 2 (19 novembre 2026): l'avviso della copia di TUNING nel vault RESTA finché non lo si chiude (prima era un toast di
     3,4 s, ed è sfuggito all'utente al primo avvio vero); dice tutto in un avviso solo; un toast arrivato dopo gli sale sopra e
     non lo cancella; la x lo chiude. */
  await c.val(`avvisoTuning({copiati:['raccolta.json','preset-tabella.json'],illeggibili:['preset-disposizione.json'],diversi:[]})`);
  await c.val(`toast('Un altro avviso',true)`);await c.pausa(400);
  const avviso=()=>c.val(`(()=>{const a=document.getElementById('avvisoFermo'),t=document.getElementById('toast');return {visibile:!!a&&a.classList.contains('show')&&getComputedStyle(a).opacity==='1',righe:a?a.querySelectorAll('p').length:0,x:!!a?.querySelector('.zaino-annulla'),toastSopra:!!a&&!!t&&t.classList.contains('show')?t.getBoundingClientRect().bottom<=a.getBoundingClientRect().top:null};})()`);
  A.deepEqual(await avviso(),{visibile:true,righe:2,x:true,toastSopra:true},'l’avviso di TUNING e, sopra, il toast arrivato dopo');
  await c.pausa(4500);const dopo=await avviso();A.deepEqual([dopo.visibile,dopo.righe],[true,2],'dopo 5 s l’avviso di TUNING è ancora lì');
  await c.clicca('#avvisoFermo .zaino-annulla');await wait(`!document.getElementById('avvisoFermo')&&!document.documentElement.dataset.avvisoFermo`);
 }finally{await c.val('vault.stili.raccoltaSalva('+q(raccoltaPrima)+')');await c.invia('Emulation.clearDeviceMetricsOverride');await c.val('localStorage.clear();Object.entries('+q(prima)+').forEach(([k,v])=>localStorage.setItem(k,v))');await reload();}
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
