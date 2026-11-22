'use strict';
const P=require('../../lib/presentazioni');
/* TUNING › Layout (il tipo interno resta «disposizione»): le tre di PRESENTA come preinstallate da clonare
   soltanto; nuovo, clona, modifica ed elimina per quelli dell'utente; un errore di zona detto e la spunta
   spenta; e il layout salvato che compare nella scheda «Disposizione» di PRESENTA e sposta davvero i
   riquadri della slide. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp'),q=JSON.stringify;
const F='document.querySelector(".tuning-finestra[open]")';
async function wait(e,n=160){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(70);}throw Error('Attesa '+e+' · '+await c.val('(document.querySelector(".tuning-finestra[open] output")?.textContent||document.querySelector(".tuning-stato")?.textContent||"")+" · galleria: "+(document.querySelector(".tuning-gallery")?.textContent||"").slice(0,200)'));}
async function puntaEPremi(e,nome){await wait('!!('+e+')&&!('+e+').disabled');await c.val('('+e+').scrollIntoView({block:"center",behavior:"instant"})');
 const r=await c.val('(()=>{const e='+e+',r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:e.contains(document.elementFromPoint(x,y)),hit:document.elementFromPoint(x,y)?.outerHTML?.slice(0,160)};})()');
 if(!r.ok)throw Error(nome+' coperto: '+r.hit);for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});}
// Per testo, o per aria-label se il bottone è di sola icona (la x e la spunta della testata).
const bottone=nome=>'[...(document.querySelector(".tuning-menu:popover-open")||'+F+'||document).querySelectorAll("button")].find(b=>(b.textContent.trim()||b.getAttribute("aria-label"))==='+q(nome)+'&&b.getClientRects().length)';
const premi=nome=>puntaEPremi(bottone(nome),nome);
const tessera=nome=>'[...document.querySelectorAll(".tuning-card")].find(t=>t.querySelector("strong")?.textContent==='+q(nome)+')';
async function menu(nome){await puntaEPremi(tessera(nome)+'?.querySelector("[aria-haspopup=menu]")','… di '+nome);await wait('!!document.querySelector(".tuning-menu:popover-open")');return c.val('[...document.querySelectorAll(".tuning-menu:popover-open button")].map(b=>b.textContent)');}
async function chiudiMenu(){await c.val('document.querySelector(".tuning-menu:popover-open")?.hidePopover()');await wait('!document.querySelector(".tuning-menu")');}
const campo=nome=>F+'.querySelector(\'[aria-label="'+nome+'"]\')';
async function imposta(nome,valore){await c.val('(()=>{const i='+campo(nome)+';if(!i)throw Error("Campo non trovato: '+nome+'");if(i.type==="checkbox")i.checked='+q(valore)+';else i.value='+q(valore)+';i.dispatchEvent(new Event("input",{bubbles:true}));i.dispatchEvent(new Event("change",{bubbles:true}));})()');}
const voce=nome=>'ZainoPreset.elenco("disposizione").find(v=>v.nome==='+q(nome)+')';
let conferme=0;const dialoghi=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening'){conferme++;c.invia('Page.handleJavaScriptDialog',{accept:true});}};
// La spunta salva e CHIUDE; il «salvato» lo dice la galleria.
async function salva(){await c.val('document.querySelector(".tuning-stato").textContent=""');await premi('Salva layout');await wait('!'+F+'&&document.querySelector(".tuning-stato").textContent==="Layout salvato."');}
(async()=>{
 await c.collega();await wait('!!window.ZainoTuning&&!!window.ZainoPresenta');const impostazioni=await c.impostazioniPrima();/* le Impostazioni come le si è trovate (cancelletto del 19 novembre 2026) */const v=await c.val('vault.path');A(v.includes('studia-zaino-prova-'),'la prova gira sul vault sintetico');
 const filePrima=await c.val('vault.stili.presetLeggi("disposizione").testo??null'),banco=await c.val('bancoStato()');let docId=null;
 await c.invia('Page.enable');c.ws().on('message',dialoghi);
 try{
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
  await c.val('ZainoTuning.apri("disposizione")');await wait('document.querySelector(".tuning-tipi [data-tipo=disposizione]")?.getAttribute("aria-pressed")==="true"');
  await wait('document.querySelectorAll(".tuning-card").length===3');
  A.equal(await c.val('document.querySelector(".tuning-tipi [data-tipo=disposizione]").textContent'),'Layout','il bottone del tipo si chiama «Layout»');
  A.deepEqual(await c.val('[...document.querySelectorAll(".tuning-card strong")].map(s=>s.textContent)'),['Immagine a sinistra','Testo a sinistra','Immagine sopra'],'le tre della scheda «Disposizione», nello stesso ordine');
  A(await c.val('[...document.querySelectorAll(".tuning-card")].every(t=>t.querySelector(".tuning-card-info").textContent==="Preinstallato"&&t.querySelectorAll(".presenta-schema-modello i").length===4&&t.querySelectorAll(".presenta-schema-modello i[data-media=true]").length===1)'),'ogni tessera ha lo schema dei riquadri, con l’immagine distinta');
  A.equal(await c.val('document.querySelector(".tuning-conteggio").textContent'),'3 layout');
  A.deepEqual(await menu('Immagine sopra'),['Clona']);await chiudiMenu();
  A.match(await c.val('(()=>{try{ZainoPreset.salva("disposizione",{id:"image-top",nome:"Immagine sopra",valore:ZainoPreset.elenco("disposizione")[2].valore});return "salvata";}catch(e){return e.message;}})()'),/non si modificano/);
  A.match(await c.val('(()=>{try{ZainoPreset.elimina("disposizione","image-left");return "eliminata";}catch(e){return e.message;}})()'),/non si eliminano/);

  // Nuova: zone in percentuali; una zona fuori dalla slide spegne «Salva» e lo dice.
  await premi('Nuovo layout');await wait('!!'+F);A.equal(await c.val(campo('Nome del layout')+'.value'),'Layout personale');
  A.equal(await c.val(F+'.querySelector(".media-head strong").textContent'),'Layout · Layout personale');
  A.deepEqual(await c.val('[...'+F+'.querySelectorAll(".media-head button")].map(b=>[b.getAttribute("aria-label"),b.textContent.trim(),!!b.querySelector("svg")])'),[['Righelli','',true],['Guide magnetiche','',true],['Chiudi','',true],['Salva layout','',true]],'x e spunta di sola icona');
  await premi('Righelli');A(await c.val(F+'.querySelectorAll("canvas.zaino-righello").length===2'));
  const traguardo=await c.val(`(()=>{const d=${F},h=d.querySelector('.zaino-righello[data-asse=y]').getBoundingClientRect(),r=d.querySelector('.presenta-schema-modello').getBoundingClientRect();return {da:{x:h.left+6,y:r.y+r.height/2},a:{x:r.x+r.width*.5,y:r.y+r.height/2}};})()`);
  for(const [type,p] of [['mousePressed',traguardo.da],['mouseMoved',traguardo.a],['mouseReleased',traguardo.a]])await c.invia('Input.dispatchMouseEvent',{type,button:'left',buttons:type==='mouseReleased'?0:1,clickCount:1,...p});
  await wait(F+'.querySelector(".zaino-guida[data-asse=x]")');await imposta('Testi · X','50.5');A.equal(await c.val(campo('Testi · X')+'.value'),'50','il bordo si aggancia alla guida');
  await premi('Guide magnetiche');A.equal(await c.val(bottone('Guide magnetiche')+'.getAttribute("aria-pressed")'),'false');
  await imposta('Testi · X','50');await imposta('Testi · larghezza','60');
  await wait(F+'.querySelector("output").textContent.includes("esce dalla slide")');A(await c.val(bottone('Salva layout')+'.disabled'),'un layout sbagliato non si salva');
  await imposta('Testi · larghezza','43');await imposta('Spazio fra gli oggetti','43.2');
  A(await c.val(F+'.querySelectorAll(".squig-anteprima .presenta-schema-modello i").length===4'),'anteprima con lo schema');
  A.equal(await c.val('Math.round(parseFloat('+F+'.querySelectorAll(".squig-anteprima .presenta-schema-modello i")[2].style.left))'),50,'l’anteprima segue i campi');
  await salva();A.deepEqual(await c.val(voce('Layout personale')+'.valore'),{titolo:{x:7,y:6,width:86,height:18},immagini:{x:7,y:29,width:40,height:59},testi:{x:50,y:29,width:43,height:59},spazio:6});
  await wait('!!'+tessera('Layout personale'));A.equal(await c.val(tessera('Layout personale')+'.querySelector(".tuning-card-info").textContent'),'Personale');

  // Clona un preinstallato e spegne la zona delle immagini: le immagini vanno coi testi.
  await menu('Immagine sopra');await premi('Clona');await wait('!!'+F);A.equal(await c.val(campo('Nome del layout')+'.value'),'Immagine sopra (copia)');
  await imposta('Zona per le immagini',false);A(await c.val(campo('Immagini · X')+'.disabled'),'senza zona propria i campi delle immagini si spengono');
  await salva();A.equal(await c.val(voce('Immagine sopra (copia)')+'.valore.immagini'),null);

  // Modifica di una dell'utente: menu completo, il titolo scende.
  A.deepEqual(await menu('Layout personale'),['Modifica','Clona','Rinomina','Elimina']);await premi('Modifica');await wait('!!'+F);
  await imposta('Titolo · Y','10');await salva();A.equal(await c.val(voce('Layout personale')+'.valore.titolo.y'),10);
  const id=await c.val(voce('Layout personale')+'.id');
  await c.clicca('#settingsClose');

  // PRESENTA: la disposizione salvata è nella scheda «Disposizione», col suo nome, e sposta i riquadri.
  await c.val("cambiaZaino('biologia',true);bancoForma('uno');bancoAssegna('A','presenta')");await wait('!!document.querySelector(\'#presentaPane [aria-label="PRESENTAZIONE"]\')');
  await c.val('void ZainoPresenta.nuova()');await wait('document.getElementById("uiModal").hasAttribute("open")');
  await c.val(`document.getElementById('umInput').value='Prova delle disposizioni';document.getElementById('umOk').click()`);await wait('!!ZainoPresenta.documento');docId=await c.val('ZainoPresenta.documento.id');
  await c.clicca('#presentaPane [aria-label="Nuova slide"]');await wait('!!document.querySelector(".presenta-scelta-modello[open]")');await c.clicca('.presenta-scelta-modello [data-modello=colonne]');
  await wait('ZainoPresenta.documento.stacks.length===2');const sid=await c.val('ZainoPresenta.slideSelezionata');
  await c.val('ZainoPresenta.selezionaOggetto("@disposizione")');await wait('!!document.querySelector(\'#presentaPane [data-disposizione='+q(id)+']\')');
  A.equal(await c.val('document.querySelector(\'#presentaPane [data-disposizione='+q(id)+']\').textContent'),'Layout personale');
  /* Dal 18 novembre 2026 la sezione si chiama LAYOUT e mostra tutti i layout di TUNING: i tre preinstallati e quelli dell'utente. */
  A.equal(await c.val('document.querySelectorAll("#presentaPane [data-disposizione]").length'),5,'i tre preinstallati e i due layout dell’utente');
  A.equal(await c.val('[...document.querySelectorAll("#presentaPane [data-disposizione]")].filter(b=>!["image-left","text-left","image-top"].includes(b.dataset.disposizione)).length'),2,'le due dell’utente');
  // L'ordine: i preinstallati, poi «Sistema la slide» come ultima tessera fissa, poi quelli dell'utente.
  A.deepEqual(await c.val('[...document.querySelectorAll("#presentaPane .presenta-layout-compatti .presenta-stili-galleria>.presenta-stile-tessera>.tbtn")].map(b=>b.dataset.disposizione||b.getAttribute("aria-label")).slice(0,4)'),['image-left','text-left','image-top','Sistema la slide'],'i preinstallati, poi «Sistema la slide», poi quelli dell’utente');
  const atteso=await c.val('(()=>{const s=ZainoPresenta.documento.stacks.flatMap(p=>p.slides).find(s=>s.id==='+q(sid)+');return PresentaModello.disponi(s,'+voce('Layout personale')+'.valore);})()');
  await c.clicca('#presentaPane [data-disposizione='+q(id)+']');
  await wait('ZainoPresenta.documento.stacks.flatMap(p=>p.slides).find(s=>s.id==='+q(sid)+').blocks.find(b=>b.type==="title").style.box.y===10');
  A.deepEqual(await c.val('ZainoPresenta.documento.stacks.flatMap(p=>p.slides).find(s=>s.id==='+q(sid)+').blocks.map(b=>({id:b.id,box:b.style.box}))'),atteso,'i riquadri sono quelli della disposizione salvata in TUNING');
  // La scheda guardata, non solo misurata: una foto per tema (/private/tmp/zaino-tuning-preset/).
  const tema0=await c.val('document.documentElement.dataset.theme');fs.mkdirSync('/private/tmp/zaino-tuning-preset',{recursive:true});
  for(const tema of ['chiaro','scuro']){await c.val('document.documentElement.dataset.theme='+q(tema));await c.pausa(300);fs.writeFileSync('/private/tmp/zaino-tuning-preset/dopo-'+tema+'-presenta-disposizione.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));}
  await c.val('document.documentElement.dataset.theme='+q(tema0));
  // Eliminata in TUNING, sparisce dalla scheda senza ricaricare.
  await c.val('ZainoPreset.elimina("disposizione",'+q(id)+')');await wait('!document.querySelector(\'#presentaPane [data-disposizione='+q(id)+']\')');

  // Elimina dall'interfaccia, con conferma.
  await c.val('ZainoTuning.apri("disposizione")');await wait('!!'+tessera('Immagine sopra (copia)'));
  await menu('Immagine sopra (copia)');conferme=0;await premi('Elimina');await c.clicca('.zaino-conferma [aria-label=Elimina]');await wait('!'+voce('Immagine sopra (copia)'));await wait('!'+tessera('Immagine sopra (copia)'));
  console.log('✓ TUNING › Layout: preinstallati solo da clonare; nuovo, clona, modifica, elimina; x e spunta; zona sbagliata detta; scheda «Disposizione» di PRESENTA che lo usa.');
 }finally{await c.impostazioniRimetti(impostazioni).catch(()=>{});
  c.ws().off('message',dialoghi);
  await c.val('document.querySelectorAll(".tuning-finestra").forEach(d=>{d.close();d.remove();});document.querySelector(".tuning-menu")?.remove()');
  await c.val('vault.stili.presetSalva("disposizione",'+q(filePrima)+'??JSON.stringify({formato:"zaino-preset",versione:1,tipo:"disposizione",voci:[]},null,1)+"\\n")');
  if(await c.val('!document.getElementById("settingsModal").hidden'))await c.clicca('#settingsClose');
  try{await c.val('ZainoPresenta.chiudi()');await c.val(`BANCO.stato=${q(banco)};bancoSalva();bancoDisegna()`);}catch(_){}
  if(docId)fs.rmSync(P.directory(v,'biologia',docId),{recursive:true,force:true});
  await c.invia('Emulation.clearDeviceMetricsOverride');
 }
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
