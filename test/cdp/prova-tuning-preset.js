'use strict';
/* TUNING › Tabelle: preinstallati protetti (solo «Clona»), nuovo, clona, modifica ed elimina per quelli
   dell'utente, l'editor composto dai campi dell'app (x e spunta di sola icona, «Allineamento» prima di
   «Posizione nella cella»), il punto d'ingresso ZainoTuning.apri('tabella'), la guardia sulle modifiche
   non salvate e il file che sopravvive al ricaricamento. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
const F='document.querySelector(".tuning-finestra[open]")';
async function wait(e,n=160){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(70);}throw Error('Attesa '+e+' · '+await c.val('(document.querySelector(".tuning-finestra[open] output")?.textContent||document.querySelector(".tuning-stato")?.textContent||"")+" · galleria: "+(document.querySelector(".tuning-gallery")?.textContent||"").slice(0,200)'));}
async function puntaEPremi(e,nome){await wait('!!('+e+')&&!('+e+').disabled');await c.val('('+e+').scrollIntoView({block:"center",behavior:"instant"})');
 const r=await c.val('(()=>{const e='+e+',r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:e.contains(document.elementFromPoint(x,y)),hit:document.elementFromPoint(x,y)?.outerHTML?.slice(0,160)};})()');
 if(!r.ok)throw Error(nome+' coperto: '+r.hit);for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});}
// Un bottone per nome (il testo, o l'aria-label dei bottoni di sola icona), nel livello più alto aperto: il menu, poi la finestra dell'editor, poi la pagina.
const bottone=nome=>'[...(document.querySelector(".tuning-menu:popover-open")||'+F+'||document).querySelectorAll("button")].find(b=>(b.textContent.trim()||b.getAttribute("aria-label"))==='+q(nome)+'&&b.getClientRects().length)';
const premi=nome=>puntaEPremi(bottone(nome),nome);
const tessera=nome=>'[...document.querySelectorAll(".tuning-card")].find(t=>t.querySelector("strong")?.textContent==='+q(nome)+')';
async function menu(nome){await puntaEPremi(tessera(nome)+'?.querySelector("[aria-haspopup=menu]")','… di '+nome);await wait('!!document.querySelector(".tuning-menu:popover-open")');return c.val('[...document.querySelectorAll(".tuning-menu:popover-open button")].map(b=>b.textContent)');}
async function chiudiMenu(){await c.val('document.querySelector(".tuning-menu:popover-open")?.hidePopover()');await wait('!document.querySelector(".tuning-menu")');}
const campo=nome=>F+'.querySelector(\'[aria-label="'+nome+'"]\')';
async function imposta(nome,valore){await c.val('(()=>{const i='+campo(nome)+';if(!i)throw Error("Campo non trovato: '+nome+'");if(i.type==="checkbox")i.checked='+q(valore)+';else i.value='+q(valore)+';i.dispatchEvent(new Event("input",{bubbles:true}));i.dispatchEvent(new Event("change",{bubbles:true}));})()');}
const voce=nome=>'ZainoPreset.elenco("tabella").find(v=>v.nome==='+q(nome)+')';
let accetta=true,conferme=0;
const dialoghi=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening'){conferme++;c.invia('Page.handleJavaScriptDialog',{accept:accetta});}};
// La spunta salva e CHIUDE; il «salvato» lo dice la galleria.
async function salva(){await c.val('document.querySelector(".tuning-stato").textContent=""');await premi('Salva stile');await wait('!'+F+'&&document.querySelector(".tuning-stato").textContent==="Stile salvato."');}
async function reload(){const t=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait('performance.timeOrigin!=='+t+'&&!!window.ZainoTuning');}
(async()=>{
 await c.collega();await wait('!!window.ZainoTuning');const impostazioni=await c.impostazioniPrima();/* le Impostazioni come le si è trovate (cancelletto del 19 novembre 2026) */A((await c.val('vault.path')).includes('studia-zaino-prova-'),'la prova gira sul vault sintetico');
 const filePrima=await c.val('vault.stili.presetLeggi("tabella").testo??null');
 await c.invia('Page.enable');c.ws().on('message',dialoghi);
 try{
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
  // Il punto d'ingresso per il bottone STILE del dialogo delle tabelle: apre IMPOSTAZIONI › TUNING › Tabelle.
  await c.val('ZainoTuning.apri("tabella")');await wait('document.querySelector("[data-tab=tuning]")?.getAttribute("aria-selected")==="true"');
  await wait('document.querySelector(".tuning-tipi [data-tipo=tabella]")?.getAttribute("aria-pressed")==="true"');
  await wait('document.querySelectorAll(".tuning-card").length===5');
  A.deepEqual(await c.val('[...document.querySelectorAll(".tuning-card strong")].map(s=>s.textContent)'),['Semplice','Griglia','Intestazione scura','Tratteggiata','Codice']);
  A(await c.val('[...document.querySelectorAll(".tuning-card .tuning-card-info")].every(s=>s.textContent==="Preinstallato")'));
  A(await c.val('document.querySelectorAll(".tuning-card .tuning-campione table.note-tabella").length===5'),'ogni tessera mostra la tabella vera, disegnata da AppuntiTabelle.html');
  // Importa, Carica sfondo e «Mostra» sono degli stili della community: qui non ci sono.
  A.deepEqual(await c.val('["Carica sfondo…","Importa stile…"].map(t=>[...document.querySelectorAll("#tuningPane .tuning-toolbar button")].some(b=>b.textContent===t&&b.getClientRects().length))'),[false,false]);
  A(!await c.val('!!document.querySelector(".tuning-filtri select")?.getClientRects().length'));

  // Un preinstallato: si clona e basta. Né l'interfaccia né il modulo lo lasciano modificare o eliminare.
  A.deepEqual(await menu('Griglia'),['Clona']);await chiudiMenu();
  A.match(await c.val('(()=>{try{ZainoPreset.salva("tabella",{id:"griglia",nome:"Griglia",valore:{}});return "salvato";}catch(e){return e.message;}})()'),/non si modificano/);
  A.match(await c.val('(()=>{try{ZainoPreset.elimina("tabella","griglia");return "eliminato";}catch(e){return e.message;}})()'),/non si eliminano/);

  // Nuovo: l'editor si apre su una bozza col primo preinstallato; diventa un preset solo con «Salva stile».
  await premi('Nuovo stile');await wait('!!'+F);A.equal(await c.val(campo('Nome dello stile')+'.value'),'Tabella personale');
  // Testata: x e spunta di SOLA ICONA, in quest'ordine, come «Componenti Squig»; nessun bottone di testo.
  A.deepEqual(await c.val('[...'+F+'.querySelectorAll(".media-head button")].map(b=>({nome:b.getAttribute("aria-label"),testo:b.textContent.trim(),icona:!!b.querySelector("svg"),tbtn:b.classList.contains("tbtn")}))'),[{nome:'Chiudi',testo:'',icona:true,tbtn:true},{nome:'Salva stile',testo:'',icona:true,tbtn:true}]);
  // «Allineamento» sta subito prima di «Posizione nella cella», nella stessa riga.
  // Due righe (18 novembre 2026): i bordi con la posizione del testo, poi i colori; «Allineamento» prima di «Posizione nella cella».
  A.deepEqual(await c.val('[...'+campo('Posizione nella cella')+'.closest(".squig-riga").children].map(e=>e.querySelector("select[data-menu-allineamento]")?.getAttribute("aria-label")||e.querySelector("span")?.textContent)'),['Bordi','Tratto','Spessore','Distanza','Allineamento','Posizione nella cella']);
  A(!await c.val(voce('Tabella personale')),'la bozza non è ancora un preset');
  A(await c.val(F+'.querySelector(".squig-anteprima table.note-tabella")!==null'),'anteprima con la tabella vera');
  await imposta('Bordi','grid');await imposta('Spessore','2');
  A(await c.val(F+'.querySelector(".squig-anteprima td").style.border.startsWith("2px")'),'l’anteprima segue i campi');
  await salva();A.deepEqual(await c.val(voce('Tabella personale')+'.valore'),{borderMode:'grid',borderStyle:'solid',borderWidth:2,borderColor:'#a3a3a3'});
  await wait('!!'+tessera('Tabella personale'));A.equal(await c.val(tessera('Tabella personale')+'.querySelector(".tuning-card-info").textContent'),'Personale');

  // Clona un preinstallato: nome unico, valore del preinstallato.
  await menu('Griglia');await premi('Clona');await wait('!!'+F);A.equal(await c.val(campo('Nome dello stile')+'.value'),'Griglia (copia)');await salva();
  A.deepEqual(await c.val(voce('Griglia (copia)')+'.valore'),await c.val('ZainoPreset.elenco("tabella").find(v=>v.id==="griglia").valore'));
  // Un nome già usato si rifiuta e si dice: niente doppioni.
  await menu('Griglia (copia)');await premi('Clona');await wait('!!'+F);A.equal(await c.val(campo('Nome dello stile')+'.value'),'Griglia (copia) 2');
  await imposta('Nome dello stile','griglia');await premi('Salva stile');await wait(F+'?.querySelector("output").textContent.includes("Esiste già")');A(await c.val('!!'+F),'un salvataggio rifiutato lascia aperta la finestra');
  accetta=true;conferme=0;await premi('Chiudi');await c.clicca('.zaino-conferma [aria-label=Scarta]');await wait('!document.querySelector(".tuning-finestra")');

  // Modifica di uno dell'utente: menu completo, campi diversi, guardia sulle modifiche non salvate.
  A.deepEqual(await menu('Tabella personale'),['Modifica','Clona','Rinomina','Elimina']);await premi('Modifica');await wait('!!'+F);
  await imposta('Tratto','dashed');await imposta('Distanza','5');await imposta('Testo come codice',true);
  await puntaEPremi(campo('Sfondo'),'Sfondo');await wait('!!document.querySelector(".zaino-palette:popover-open")');await puntaEPremi('document.querySelector(\'.zaino-palette:popover-open [data-colore="#ffffff"]\')','Bianco');
  await wait(campo('Sfondo')+'.value==="#ffffff"');
  await puntaEPremi(campo('Allineamento'),'Allineamento');await puntaEPremi('document.querySelector(\'.presenta-menu-allineamento [aria-label="Allineamento · Centro"]\')','Centro');
  await wait(F+'.querySelector(".squig-anteprima td").style.textAlign==="center"');
  await puntaEPremi(campo('Posizione nella cella'),'Posizione nella cella');await puntaEPremi('document.querySelector(\'.presenta-menu-allineamento [aria-label="Posizione nella cella · In basso"]\')','In basso');
  accetta=false;conferme=0;await premi('Chiudi');await c.clicca('.zaino-conferma [aria-label=Annulla]');A(await c.val('!!'+F));
  conferme=0;await salva();A.deepEqual(await c.val(voce('Tabella personale')+'.valore'),{background:'#ffffff',borderMode:'grid',borderStyle:'dashed',borderWidth:2,borderColor:'#a3a3a3',borderGap:5,code:true,align:'center',verticalAlign:'bottom'});
  A.equal(conferme,0,'salvato: si chiude senza domande');

  // Elimina, con conferma.
  await menu('Tabella personale');accetta=true;await premi('Elimina');await c.clicca('.zaino-conferma [aria-label=Elimina]');await wait('!'+voce('Tabella personale'));await wait('!'+tessera('Tabella personale'));

  // La galleria regge le finestre strette, e il file sopravvive al ricaricamento.
  for(const width of [700,390,1400]){await c.invia('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});await c.pausa(80);A(await c.val('document.getElementById("tuningPane").scrollWidth<=innerWidth+1'),'TUNING senza scorrimento orizzontale a '+width);}
  await c.clicca('#settingsClose');await reload();A(await c.val('!!'+voce('Griglia (copia)')));A(!await c.val(voce('Tabella personale')));
  /* Il file sta nel VAULT, in TUNING/ accanto a Zaini/ (decisione dell'utente del 18 novembre 2026: «Tutta la raccolta»), e non
     nel profilo dell'app: qui il vault e il profilo sono quelli sintetici della prova (bin/prova-zaino.sh, vault/ e dati/). */
  {const fs=require('node:fs'),path=require('node:path'),v=await c.val('vault.path'),nelVault=path.join(v,'TUNING','preset-tabella.json'),nelProfilo=path.join(path.dirname(v),'dati','tuning','preset-tabella.json');
   A(fs.existsSync(nelVault)&&fs.readFileSync(nelVault,'utf8').includes('Griglia (copia)'),'gli stili delle tabelle stanno nel vault: '+nelVault);A(!fs.existsSync(nelProfilo),'e non nel profilo: '+nelProfilo);}
  console.log('✓ TUNING › Tabelle: preinstallati solo da clonare; nuovo, clona, modifica, elimina; nomi unici; guardia; ZainoTuning.apri("tabella"); file dopo il ricaricamento.');
 }finally{await c.impostazioniRimetti(impostazioni).catch(()=>{});
  c.ws().off('message',dialoghi);
  await c.val('document.querySelectorAll(".tuning-finestra").forEach(d=>{d.close();d.remove();});document.querySelector(".tuning-menu")?.remove()');
  // Il file torna com'era: se non c'era, una raccolta senza voci (i preinstallati non stanno nel file).
  await c.val('vault.stili.presetSalva("tabella",'+q(filePrima)+'??JSON.stringify({formato:"zaino-preset",versione:1,tipo:"tabella",voci:[]},null,1)+"\\n")');
  await c.invia('Emulation.clearDeviceMetricsOverride');if(await c.val('!document.getElementById("settingsModal").hidden'))await c.clicca('#settingsClose');
 }
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
