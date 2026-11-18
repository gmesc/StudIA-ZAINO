'use strict';
/* TUNING › l'impaginazione dei cinque editor (mappe, slide, navbar, tabelle, layout), richieste dell'utente del
   18 novembre 2026:
   · l'AREA DELLE IMPOSTAZIONI sta nello stesso posto in tutti: in basso, alta --tuning-impostazioni (la misura delle
     MAPPE, che ci stanno intere), fino al bordo destro della finestra; sopra, l'anteprima, da bordo a bordo;
   · «Nome e autore» (o «Nome») è chiuso all'apertura, e la licenza non si chiede più (quella che c'è resta);
   · MAPPE: Adatta, Annulla e Ripeti di sola icona nell'angolo in alto a sinistra della mappa; il testo dei nodi e
     dei legami e lo stile delle linee nell'area delle impostazioni; niente titoletto «Stile e sfondo»;
   · SLIDE: la colonna delle miniature alta quanto tutta la sezione, senza spazio a sinistra; niente avviso fisso;
   · NAVBAR: senza colonna delle miniature, si vede SOLO la navbar, e Indietro e Avanti girano su una slide principale
     e due di approfondimento;
   · TABELLE su due righe, LAYOUT su tre, coi campi incolonnati. */
const A=require('node:assert/strict'),fs=require('node:fs'),c=require('./cdp'),q=JSON.stringify;
const F='document.querySelector(".tuning-finestra[open]")',W='document.querySelector(".tuning-finestra>iframe")?.contentWindow';
async function wait(e,n=200){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(70);}throw Error('Attesa '+e);}
async function premi(nome){const e='[...(document.querySelector(".tuning-menu:popover-open")||'+F+'||document).querySelectorAll("button")].find(b=>(b.textContent.trim()||b.getAttribute("aria-label"))==='+q(nome)+'&&b.getClientRects().length)';
 await wait('!!('+e+')&&!('+e+').disabled');const r=await c.val('(()=>{const e='+e+',r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:e.contains(document.elementFromPoint(x,y))};})()');
 if(!r.ok)throw Error(nome+' coperto');for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});}
// Un clic vero dentro l'iframe della demo: le coordinate sono quelle della finestra.
async function premiDentro(sel){const r=await c.val('(()=>{const f=document.querySelector(".tuning-finestra>iframe"),o=f.getBoundingClientRect(),e=f.contentDocument.querySelector('+q(sel)+'),r=e.getBoundingClientRect();return {x:o.x+r.x+r.width/2,y:o.y+r.y+r.height/2};})()');for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});}
async function scarta(){await c.val(F+'.querySelector("[aria-label=Chiudi]").click()');await wait('!document.querySelector(".tuning-finestra")');}
async function apri(tipo,id){
 await c.val('document.querySelector(".tuning-tipi [data-tipo='+tipo+']").click()');await wait('document.querySelectorAll(".tuning-card").length>0');
 const card=id?'.tuning-card[data-stile-id="'+id+'"]':'.tuning-card';await wait('!!document.querySelector('+q(card)+')');
 await c.val('document.querySelector('+q(card+' [aria-haspopup=menu]')+').click()');await premi('Clona');await wait('!!'+F);
 if(['mappa','slide','navbar'].includes(tipo)){await wait('!!'+W+'?.ZainoTuningAmbiente');await wait('!document.querySelector(".tuning-finestra [data-attendi-editor]").disabled');}
 await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await c.pausa(200);
}
// Le misure, in coordinate della finestra: l'area delle impostazioni (.tuning-impostazioni, o schede + campi di PRESENTA), l'anteprima, le miniature.
const misure=()=>c.val(`(()=>{const f=document.querySelector('.tuning-finestra'),fr=f.querySelector(':scope>iframe'),o=fr?fr.getBoundingClientRect():{x:0,y:0},d=fr?fr.contentDocument:f;
 const R=e=>{if(!e||!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return {x:o.x+r.x,y:o.y+r.y,w:r.width,h:r.height,r:o.x+r.right,b:o.y+r.bottom};};
 const imp=d.querySelector('.tuning-impostazioni'),schede=d.querySelector('.presenta-lavoro>.presenta-tabs'),campi=d.querySelector('.presenta-lavoro>.presenta-campi');
 let area=R(imp),scorre=imp?imp.scrollHeight-imp.clientHeight:null;if(schede){const a=R(schede),b=R(campi);area={x:a.x,y:a.y,w:a.w,h:b.b-a.y,r:a.r,b:b.b};}
 const id=f.querySelector('.tuning-identita');
 return {H:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tuning-impostazioni')),vw:innerWidth,vh:innerHeight,area,scorre,
  identita:{aperta:id.open,sommario:id.querySelector('summary').textContent,campi:[...id.querySelectorAll('input')].map(i=>i.getAttribute('aria-label'))},output:f.querySelector(':scope>output').textContent,
  // Nella slide e nella navbar l'anteprima è la prima riga del lavoro, sopra le schede.
  anteprima:schede?{...R(d.querySelector('.presenta-lavoro')),b:R(schede).y}:R(d.querySelector('.mtela')||d.querySelector('.squig-anteprima')),scaletta:R(d.querySelector('.presenta-navigazione')),
  mini:R(d.querySelector('.presenta-slide-mini')),iframe:fr?{y:o.y,b:o.bottom}:null};})()`);
const vicino=(a,b,m)=>A(Math.abs(a-b)<=1.5,m+': '+a+' invece di '+b);
async function foto(nome){fs.writeFileSync('/private/tmp/zaino-'+nome+'.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));}
(async()=>{
 await c.collega();await c.invia('Page.enable');await wait('!!window.ZainoTuning&&!!window.ZainoPresenta');A((await c.val('vault.path')).includes('studia-zaino-prova-'),'la prova gira sul vault sintetico');
 const raccoltaPrima=await c.val('JSON.stringify(ZainoRaccolta.leggi())'),dialoghi=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening')c.invia('Page.handleJavaScriptDialog',{accept:true});};c.ws().on('message',dialoghi);
 try{
  await c.val('document.getElementById("settingsBtn").click()');await c.val('document.querySelector("[data-tab=tuning]").click()');await wait('document.querySelectorAll(".tuning-card").length>=3');
  for(const [larga,alta]of [[1440,900],[1180,800]]){
   await c.invia('Emulation.setDeviceMetricsOverride',{width:larga,height:alta,deviceScaleFactor:1,mobile:false});
   const cime={};
   for(const [tipo,id]of [['mappa','mappa-lavagna'],['slide','slide-leggibile'],['navbar','navbar-steps'],['tabella'],['disposizione']]){
    await apri(tipo,id);const m=await misure(),dove=tipo+' a '+larga+'×'+alta;
    // L'area delle impostazioni: in fondo, alta H, fino al bordo destro; a sinistra dal bordo (la slide: dalla colonna delle miniature).
    A(m.area,'area delle impostazioni ('+dove+')');vicino(m.area.h,m.H,'altezza dell’area delle impostazioni, '+dove);vicino(m.area.b,m.vh,'l’area tocca il fondo, '+dove);vicino(m.area.r,m.vw,'e il bordo destro, '+dove);
    vicino(m.area.x,tipo==='slide'?m.scaletta.r:0,'il bordo sinistro dell’area, '+dove);cime[tipo]=m.area.y;
    // L'anteprima: sopra l'area, fino al bordo destro.
    vicino(m.anteprima.r,m.vw,'l’anteprima arriva al bordo destro, '+dove);vicino(m.anteprima.b,m.area.y,'e scende fino all’area delle impostazioni, '+dove);if(tipo!=='slide')vicino(m.anteprima.x,0,'e parte dal bordo sinistro, '+dove);
    // «Nome e autore» chiuso, senza licenza.
    A.deepEqual(m.identita,{aperta:false,sommario:['tabella','disposizione'].includes(tipo)?'Nome':'Nome e autore',campi:tipo==='tabella'?['Nome dello stile']:tipo==='disposizione'?['Nome del layout']:['Nome dello stile','Autore']},'riquadro del nome, '+dove);
    A.equal(m.output,'','nessun avviso fisso sotto la testata, '+dove);
    if(larga===1440)await foto('tuning-impaginazione-'+tipo);
    if(tipo==='mappa'){
     // A 1440 px le impostazioni delle mappe (la misura di riferimento) ci stanno intere; più stretta, l'area scorre.
     if(larga===1440)A.equal(m.scorre,0,'le impostazioni delle mappe, la misura di riferimento, ci stanno intere ('+dove+')');
     const angolo=await c.val(`(()=>{const d=${W}.document,a=d.querySelector('.tuning-angolo'),t=d.querySelector('.mtela'),ra=a.getBoundingClientRect(),rt=t.getBoundingClientRect();return {dentro:t.contains(a),dx:ra.x-rt.x,dy:ra.y-rt.y,bottoni:[...a.querySelectorAll('button')].map(b=>[b.getAttribute('aria-label'),b.textContent.trim(),!!b.querySelector('svg')]),barra:!!d.querySelector('.mtoolbar'),titoletto:!!d.querySelector('#mAspetto summary'),leve:[...d.querySelectorAll('.tuning-impostazioni [data-vista]')].map(e=>e.closest('label').firstChild.textContent)};})()`);
     A(angolo.dentro&&angolo.dx>=0&&angolo.dx<=12&&angolo.dy>=0&&angolo.dy<=12,'Adatta, Annulla e Ripeti nell’angolo in alto a sinistra della mappa: '+q(angolo));
     A.deepEqual(angolo.bottoni,[['Adatta alla finestra','',true],['Annulla','',true],['Ripeti','',true]],'di sola icona');
     A(!angolo.barra&&!angolo.titoletto,'niente barra sopra la mappa né titoletto «Stile e sfondo»');A.deepEqual(angolo.leve,['Testo dei nodi','Testo dei legami','Stile delle linee']);
     if(larga===1440){
      // Il cursore cambia la mappa; Annulla, dall'angolo, la rimette com'era e il cursore lo segue.
      const prima=await c.val(W+'.MAPPA.vista.fsNodo');await c.val(`(()=>{const i=${W}.document.querySelector('[data-vista=fsNodo]');i.value=18;i.dispatchEvent(new Event('change',{bubbles:true}));})()`);A.equal(await c.val(W+'.MAPPA.vista.fsNodo'),18);
      await premiDentro('.tuning-angolo [aria-label=Annulla]');A.equal(await c.val(W+'.MAPPA.vista.fsNodo'),prima,'Annulla dall’angolo');A.equal(await c.val(W+'.document.querySelector("[data-vista=fsNodo]").value'),String(prima),'il cursore segue Annulla');
      await premiDentro('.tuning-angolo [aria-label=Ripeti]');A.equal(await c.val(W+'.MAPPA.vista.fsNodo'),18,'Ripeti dall’angolo');
     }
    }
    if(tipo==='slide'){
     vicino(m.scaletta.y,m.iframe.y,'le miniature partono dall’alto della sezione, '+dove);vicino(m.scaletta.b,m.vh,'e arrivano in fondo, '+dove);vicino(m.scaletta.x,0,'senza spazio a sinistra, '+dove);A(m.mini.x-m.scaletta.x<=9,'la prima miniatura è al bordo della colonna, '+dove+': '+(m.mini.x-m.scaletta.x));
     A.equal(await c.val(W+'.document.querySelector(".presenta-anteprima").dataset.ritaglio'),'slide');
    }
    if(tipo==='navbar'){
     A.equal(m.scaletta,null,'senza la colonna delle miniature, '+dove);
     // Solo la navbar: il ritaglio visibile dell'anteprima contiene il riquadro della navbar e sta nell'area dell'anteprima.
     const v=await c.val(`(()=>{const w=${W},f=w.document.querySelector('.presenta-anteprima'),r=f.getBoundingClientRect(),cl=f.style.clipPath.match(/[\\d.]+/g).map(Number),pos=w.PresentaModello.posizioni(w.ZainoPresenta.documento).find(p=>p.slide.id===w.ZainoPresenta.slideSelezionata),b=pos.slide.blocks.find(x=>x.type==='navbar').style.box,l=w.document.querySelector('.presenta-lavoro').getBoundingClientRect(),s=w.document.querySelector('.presenta-tabs').getBoundingClientRect();
      return {ritaglio:f.dataset.ritaglio,vista:{x:r.x+cl[3],y:r.y+cl[0],r:r.right-cl[1],b:r.bottom-cl[2]},nav:{x:r.x+b.x/100*r.width,y:r.y+b.y/100*r.height,r:r.x+(b.x+b.width)/100*r.width,b:r.y+(b.y+b.height)/100*r.height},area:{x:l.x,y:l.y,r:l.right,b:s.y},tocca:getComputedStyle(f).pointerEvents};})()`);
     A.equal(v.ritaglio,'navbar');A(v.vista.x>=v.area.x-1&&v.vista.y>=v.area.y-1&&v.vista.r<=v.area.r+1&&v.vista.b<=v.area.b+1,'il ritaglio sta nell’area dell’anteprima: '+q(v));
     A(v.nav.x>=v.vista.x-1&&v.nav.y>=v.vista.y-1&&v.nav.r<=v.vista.r+1&&v.nav.b<=v.vista.b+1,'la navbar intera è nel ritaglio: '+q(v));A(v.vista.r-v.vista.x>(v.area.r-v.area.x)*.9,'e lo riempie in larghezza');A.equal(v.tocca,'none','l’anteprima della sola navbar si guarda, non si trascina');
     if(larga===1440){
      // Un giro: una principale e due approfondimenti; Avanti e Indietro in tondo.
      const ids=await c.val(W+'.PresentaModello.posizioni('+W+'.ZainoPresenta.documento).map(p=>p.slide.id+" "+p.v)');A.deepEqual(ids.map(x=>x.split(' ')[1]),['0','1','2']);const id=ids.map(x=>x.split(' ')[0]);
      A.equal(await c.val(W+'.ZainoPresenta.slideSelezionata'),id[0]);const giro=[];
      for(const passo of ['Avanti','Avanti','Avanti','Indietro']){await premiDentro('.tuning-angolo button:'+(passo==='Avanti'?'last':'first')+'-child');await c.pausa(150);giro.push(await c.val(W+'.ZainoPresenta.slideSelezionata'));}
      A.deepEqual(giro,[id[1],id[2],id[0],id[2]],'Avanti e Indietro girano in tondo');A.deepEqual(await c.val('[...'+W+'.document.querySelectorAll(".tuning-angolo button")].map(b=>b.textContent.trim())'),['Indietro','Avanti']);
     }
    }
    if(tipo==='tabella'||tipo==='disposizione'){
     const righe=await c.val(F+'.querySelectorAll(".tuning-impostazioni>.squig-riga").length'),colonne=await c.val(`[...${F}.querySelectorAll('.tuning-impostazioni>.squig-riga')].map(r=>[...new Set([...r.children].map(e=>Math.round(e.getBoundingClientRect().x)))])`);
     A.equal(righe,tipo==='tabella'?2:3,'righe dei campi, '+dove);if(larga===1440){const tutte=new Set(colonne.flat());A(tutte.size<=Math.max(...colonne.map(r=>r.length)),'i campi si incolonnano fra una riga e l’altra: '+q(colonne));A(m.scorre<=1,'i campi ci stanno interi, '+dove+': sforano di '+m.scorre+' px');}
     if(tipo==='tabella')A.deepEqual(await c.val(`[...${F}.querySelectorAll('.tuning-impostazioni>.squig-riga')].map(r=>[...r.children].map(e=>e.querySelector('span')?.textContent))`),[['Bordi','Tratto','Spessore','Distanza','Allineamento','Posizione nella cella'],['Colore del bordo','Sfondo','Fondo dell’intestazione','Testo dell’intestazione','Testo come codice']]);
    }
    await scarta();
   }
   for(const t of ['slide','navbar','tabella','disposizione'])vicino(cime[t],cime.mappa,'l’area delle impostazioni di '+t+' sta dove quella delle mappe ('+larga+'×'+alta+')');
  }
  // La licenza non si chiede, ma quella che c'è resta: la copia di un preinstallato Squig (MIT, autore) la conserva.
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  const squig=await c.val('ZainoRaccolta.elenco("mappa",true).find(r=>r.pacchetto.licenza)');A.equal(squig.pacchetto.licenza,'MIT');
  await apri('mappa',squig.id);await c.val('document.querySelector(".tuning-stato").textContent=""');await premi('Salva stile');await wait('!document.querySelector(".tuning-finestra")&&document.querySelector(".tuning-stato").textContent==="Stile salvato."');
  const copia=await c.val('ZainoRaccolta.elenco("mappa",true).find(r=>r.pacchetto.nome==='+q(squig.pacchetto.nome+' (copia)')+').pacchetto');A.equal(copia.licenza,'MIT','la licenza resta');A.equal(copia.autore,squig.pacchetto.autore,'e l’autore pure');
  console.log('✓ TUNING, impaginazione: impostazioni in basso alte come quelle delle mappe in tutti e cinque gli editor (due larghezze), anteprima da bordo a bordo, «Nome e autore» chiuso e senza licenza (che resta nel file), comandi della mappa nell’angolo e campi del testo in basso, miniature alte quanto la sezione, sola navbar con Indietro e Avanti in tondo, tabelle su due righe e layout su tre, incolonnati.');
 }finally{await c.val('document.querySelector(".tuning-finestra")?.remove();vault.stili.raccoltaSalva('+q(raccoltaPrima)+')');await c.invia('Emulation.clearDeviceMetricsOverride');const t=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait('performance.timeOrigin!=='+t+'&&!!window.ZainoTuning');c.ws().off('message',dialoghi);}
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
