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
   · TABELLE su due righe, LAYOUT su tre, coi campi incolonnati.
   Seconda tornata, stesso giorno:
   · niente schede né «Carica sfondo…» nella testata: lo sfondo si carica dalle impostazioni (la griglia delle mappe,
     la sezione Sfondo della slide); le impostazioni della slide vanno da bordo a bordo, sotto le miniature;
   · SLIDE: sezioni affiancate coi titoletti (l'oggetto cliccato, Sfondo, Righelli) e i righelli esterni;
   · NAVBAR: solo la navbar, al centro, senza riquadro verde, su una slide che copre tutta l'anteprima; niente Sfondo;
   · LAYOUT: un titoletto per zona e i campi senza il nome della zona; anteprime di layout e tabella più grandi. */
const A=require('node:assert/strict'),fs=require('node:fs'),c=require('./cdp'),q=JSON.stringify;
const F='document.querySelector(".tuning-finestra[open]")',W='document.querySelector(".tuning-finestra>iframe")?.contentWindow';
async function wait(e,n=200){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(70);}throw Error('Attesa '+e);}
async function premi(nome){const e='[...(document.querySelector(".tuning-menu:popover-open")||'+F+'||document).querySelectorAll("button")].find(b=>(b.textContent.trim()||b.getAttribute("aria-label"))==='+q(nome)+'&&b.getClientRects().length)';
 await wait('!!('+e+')&&!('+e+').disabled');const r=await c.val('(()=>{const e='+e+',r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,ok:e.contains(document.elementFromPoint(x,y))};})()');
 if(!r.ok)throw Error(nome+' coperto');for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});}
// Un clic vero dentro l'iframe della demo: le coordinate sono quelle della finestra.
async function premiDentro(sel){const r=await c.val('(()=>{const f=document.querySelector(".tuning-finestra>iframe"),o=f.getBoundingClientRect(),e=f.contentDocument.querySelector('+q(sel)+'),r=e.getBoundingClientRect();return {x:o.x+r.x+r.width/2,y:o.y+r.y+r.height/2};})()');for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});}
async function scarta(){await c.val(F+'.querySelector("[aria-label=Chiudi]").click()');await wait('document.querySelector(".zaino-conferma[open]")');await c.clicca('.zaino-conferma [aria-label=Scarta]');await wait('!document.querySelector(".tuning-finestra")');}
async function apri(tipo,id){
 await c.val('document.querySelector(".tuning-tipi [data-tipo='+tipo+']").click()');await wait('document.querySelectorAll(".tuning-card").length>0');
 const card=id?'.tuning-card[data-stile-id="'+id+'"]':'.tuning-card';await wait('!!document.querySelector('+q(card)+')');
 const misure=await c.val(`[...document.querySelectorAll('.tuning-card')].map(t=>{
  const fondo=t.querySelector('.tuning-card-fondo'),titolo=fondo.querySelector('strong').getBoundingClientRect();
  const pulsante=t.querySelector('.tuning-card-fondo button'), punti=pulsante.querySelector('svg g').getBoundingClientRect();
  return {tag:t.textContent.includes('Preinstallato'),taglio:fondo.getBoundingClientRect().bottom-t.getBoundingClientRect().bottom,delta:(punti.top+punti.bottom-titolo.top-titolo.bottom)/2,
   bordo:getComputedStyle(t).borderTopColor,atteso:getComputedStyle(document.querySelector('.tuning-corpo')).borderTopColor};
 })`);
 for(const m of misure){A(m.taglio<=0,tipo+' · tessera tagliata');A(!m.tag,tipo);A(Math.abs(m.delta)<1,tipo+' · nome e puntini: '+m.delta);A.equal(m.bordo,m.atteso,tipo);}
 if(tipo==='mappa'){
  const spazi=await c.val(`(()=>{const h=document.querySelector('.tuning-gallery>h3'),r=h.getBoundingClientRect();
   return [r.top-h.previousElementSibling.getBoundingClientRect().bottom,h.nextElementSibling.getBoundingClientRect().top-r.bottom];})()`);
  A.deepEqual(spazi.map(Math.round),[32,8],'il titolo Personali è vicino alle sue tessere');
 }
 await c.val('document.querySelector('+q(card+' [aria-haspopup=menu]')+').click()');await premi('Clona');await wait('!!'+F);
 if(['mappa','slide','navbar'].includes(tipo)){await wait('!!'+W+'?.ZainoTuningAmbiente');await wait('!document.querySelector(".tuning-finestra [data-attendi-editor]").disabled');}
 await c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');await c.pausa(200);
}
// Le misure, in coordinate della finestra: l'area delle impostazioni (.tuning-impostazioni, o schede + campi di PRESENTA), l'anteprima, le miniature.
const misure=()=>c.val(`(()=>{const f=document.querySelector('.tuning-finestra'),fr=f.querySelector(':scope>iframe'),o=fr?fr.getBoundingClientRect():{x:0,y:0},d=fr?fr.contentDocument:f;
 const R=e=>{if(!e||!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return {x:o.x+r.x,y:o.y+r.y,w:r.width,h:r.height,r:o.x+r.right,b:o.y+r.bottom};};
 const imp=d.querySelector('.tuning-impostazioni'),lavoro=d.querySelector('.presenta-lavoro');
 let area=R(imp),scorre=imp?imp.scrollHeight-imp.clientHeight:null;
 const id=f.querySelector('.tuning-identita');
 return {H:parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--tuning-impostazioni')),vw:innerWidth,vh:innerHeight,area,scorre,
  identita:{aperta:id.open,sommario:id.querySelector('summary').textContent,campi:[...id.querySelectorAll('input')].map(i=>i.getAttribute('aria-label'))},output:f.querySelector(':scope>output').textContent,
  // Nella slide e nella navbar l'anteprima è il lavoro (la prima riga dell'editor), senza schede.
  anteprima:R(lavoro||d.querySelector('.mtela')||d.querySelector('.squig-anteprima')),schede:!!d.querySelector('.presenta-tabs')?.getClientRects().length,
  testata:[...f.querySelectorAll(':scope>.tbar button')].map(b=>b.getAttribute('aria-label')||b.textContent.trim()),scaletta:R(d.querySelector('.presenta-navigazione')),
  mini:R(d.querySelector('.presenta-slide-mini')),iframe:fr?{y:o.y,b:o.bottom}:null};})()`);
const vicino=(a,b,m)=>A(Math.abs(a-b)<=1.5,m+': '+a+' invece di '+b);
async function foto(nome){fs.writeFileSync('/private/tmp/zaino-'+nome+'.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));}
(async()=>{
 await c.collega();await c.invia('Page.enable');await wait('!!window.ZainoTuning&&!!window.ZainoPresenta');const impostazioni=await c.impostazioniPrima();/* le Impostazioni come le si è trovate (cancelletto del 19 novembre 2026) */A((await c.val('vault.path')).includes('studia-zaino-prova-'),'la prova gira sul vault sintetico');
 const raccoltaPrima=await c.val('JSON.stringify(ZainoRaccolta.leggi())'),dialoghi=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening')c.invia('Page.handleJavaScriptDialog',{accept:true});};c.ws().on('message',dialoghi);
 try{
  await c.val(`(()=>{const r=ZainoRaccolta.elenco('mappa',true)[0];ZainoRaccolta.cambia({tipo:'salva',id:crypto.randomUUID(),pacchetto:{...r.pacchetto,nome:'Prova altezza tessera'}});})()`);
  await c.val('document.getElementById("settingsBtn").click()');await c.val('document.querySelector("[data-tab=tuning]").click()');await wait('document.querySelectorAll(".tuning-card").length>=3');
  for(const [larga,alta]of [[1440,900],[1180,800]]){
   await c.invia('Emulation.setDeviceMetricsOverride',{width:larga,height:alta,deviceScaleFactor:1,mobile:false});
   const cime={};
   for(const [tipo,id]of [['mappa','mappa-lavagna'],['slide','slide-leggibile'],['navbar','navbar-steps'],['tabella'],['disposizione']]){
    await apri(tipo,id);const m=await misure(),dove=tipo+' a '+larga+'×'+alta;
    /* La barra di tutte le finestre e un fuoco solo (cancelletto del 19 novembre 2026): la x è .zaino-annulla (rossa al
       passaggio), e all'apertura il fuoco sta sulla FINESTRA, non sulla x, negli stessi modi per i cinque editor. */
    A.deepEqual(await c.val(`(()=>{const f=document.querySelector('.tuning-finestra[open]'),x=f.querySelector(':scope>.tbar [aria-label=Chiudi]'),a=document.activeElement;return {xRossa:!!x?.classList.contains('zaino-annulla'),fuocoSullaX:a===x,fuocoNellaFinestra:a===f||f.contains(a)};})()`),{xRossa:true,fuocoSullaX:false,fuocoNellaFinestra:true},'la x rossa e il fuoco fuori dalla x, '+dove);
    // L'area delle impostazioni: in fondo, alta H, da bordo a bordo (anche nella slide: sotto le miniature).
    A(m.area,'area delle impostazioni ('+dove+')');if(tipo==='navbar')vicino(m.anteprima.h/(m.area.h+m.anteprima.h)*100,40,'anteprima orizzontale al 40%');else vicino(m.area.h,m.H,'altezza dell’area delle impostazioni, '+dove);vicino(m.area.b,m.vh,'l’area tocca il fondo, '+dove);vicino(m.area.r,m.vw,'e il bordo destro, '+dove);
    vicino(m.area.x,0,'il bordo sinistro dell’area, '+dove);cime[tipo]=m.area.y;
    // L'anteprima: sopra l'area, fino al bordo destro.
    vicino(m.anteprima.r,m.vw,'l’anteprima arriva al bordo destro, '+dove);vicino(m.anteprima.b,m.area.y,'e scende fino all’area delle impostazioni, '+dove);vicino(m.anteprima.x,tipo==='slide'?m.scaletta.r:0,'e parte dal bordo sinistro (la slide: dalle miniature), '+dove);
    A.equal(m.schede,false,'niente schede, '+dove);A(m.testata.at(-2)==='Chiudi'&&m.testata.length===(tipo==='disposizione'?4:2),'nella testata solo la x e la spunta, '+dove+': '+q(m.testata));A(!m.testata.includes('Carica sfondo…'),'«Carica sfondo…» non sta nella testata, '+dove);
    // «Nome e autore» chiuso, senza licenza.
    A.deepEqual(m.identita,{aperta:false,sommario:['tabella','disposizione'].includes(tipo)?'Nome':'Nome e autore',campi:tipo==='tabella'?['Nome dello stile']:tipo==='disposizione'?['Nome del layout']:['Nome dello stile','Autore']},'riquadro del nome, '+dove);
    A.equal(m.output,'','nessun avviso fisso sotto la testata, '+dove);
    if(larga===1440){
     for(const tema of ['chiaro','scuro']){
      await c.val(`document.documentElement.dataset.theme=${q(tema)};if(${W})(${W}).document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(250);
      await foto('tuning-impaginazione-'+tipo+'-'+tema);
     }
    }
    if(tipo==='mappa'){
     A(await c.val(`${W}.document.querySelector('[data-aspetto=sfondo] option[value=raccolta]')!==null`),'la raccolta si apre dalla tendina Sfondo');
     // A 1440 px le impostazioni delle mappe (la misura di riferimento) ci stanno intere; più stretta, l'area scorre.
     if(larga===1440)A.equal(m.scorre,0,'le impostazioni delle mappe, la misura di riferimento, ci stanno intere ('+dove+')');
     const angolo=await c.val(`(()=>{const d=${W}.document,a=d.querySelector('.tuning-angolo'),t=d.querySelector('.mtela'),ra=a.getBoundingClientRect(),rt=t.getBoundingClientRect();return {dentro:t.contains(a),dx:ra.x-rt.x,dy:ra.y-rt.y,bottoni:[...a.querySelectorAll('button')].map(b=>[b.getAttribute('aria-label'),b.textContent.trim(),!!b.querySelector('svg')]),barra:!!d.querySelector('.mtoolbar'),titoletto:!!d.querySelector('#mAspetto summary'),leve:[...d.querySelectorAll('.tuning-impostazioni [data-vista]')].map(e=>e.closest('label').firstChild.textContent)};})()`);
     A(angolo.dentro&&angolo.dx>=0&&angolo.dx<=12&&angolo.dy>=0&&angolo.dy<=12,'Adatta, Annulla e Ripeti nell’angolo in alto a sinistra della mappa: '+q(angolo));
     A.deepEqual(angolo.bottoni,[['Adatta alla finestra','',true],['Annulla','',true],['Ripeti','',true]],'di sola icona');
     A(!angolo.barra&&!angolo.titoletto,'niente barra sopra la mappa né titoletto «Stile e sfondo»');A.deepEqual(angolo.leve,['Dimensione','Dimensione','Stile']);
     if(larga===1440){
      const quote=await c.val(`[... ${W}.document.querySelectorAll('.mappa-sezione[data-sezione=font] :is(select,button,input)')].map(c=>c.getBoundingClientRect().top)`);
      A(Math.max(...quote)-Math.min(...quote)<1,'i campi Testi condividono la stessa riga: '+quote);
      const allineamento='[data-aspetto=allineamentoNodo]';
      const originale=await c.val(W+'.document.querySelector("'+allineamento+'").value');
      await premiDentro(allineamento);
      const bollaAllineamento=W+'.document.querySelector(".menu-bolla:popover-open")';
      A.deepEqual(await c.val('[...'+bollaAllineamento+'.querySelectorAll("button")].map(b=>[b.dataset.valore,!!b.querySelector("svg"),b.textContent])'),
       [['left',true,''],['center',true,''],['right',true,'']]);
      const scelta=originale==='right'?'left':'right';
      await premiDentro('.menu-bolla:popover-open [data-valore='+scelta+']');
      A.equal(await c.val(W+'.MAPPA.vista.aspetto.allineamentoNodo'),scelta);
      await premiDentro('.tuning-angolo [aria-label=Annulla]');
      A.equal(await c.val(W+'.document.querySelector("'+allineamento+'").value'),originale);
      const forma='[data-vista=linee]', iniziale=await c.val(W+'.MAPPA.vista.linee');
      await premiDentro(forma);
      const lista=W+'.document.querySelector(".menu-bolla:popover-open")';
      A.deepEqual(await c.val('[...'+lista+'.querySelectorAll("button")].map(b=>[b.dataset.valore,!!b.querySelector("svg"),b.textContent])'),
       [['curva',true,''],['dritto',true,''],['orto',true,'']]);
      const centri=await c.val(`(()=>{
       const d=${W}.document,select=d.querySelector('[data-vista=linee]'),prima=select.value;
       const misura=b=>{
        const tasto=b.getBoundingClientRect(),segno=b.querySelector('path').getBoundingClientRect();
        return [(segno.left+segno.right-tasto.left-tasto.right)/2,(segno.top+segno.bottom-tasto.top-tasto.bottom)/2];
       };
       const scarti=[...d.querySelectorAll('.menu-bolla:popover-open button')].map(misura);
       for(const op of select.options){
        select.value=op.value;${W}.ZainoTipografia.aggiornaScelta(select);
        scarti.push(misura(select.parentElement.firstElementChild));
       }
       select.value=prima;${W}.ZainoTipografia.aggiornaScelta(select);
       return scarti;
      })()`);
      for(const [dx,dy] of centri)A(Math.abs(dx)<0.1 && Math.abs(dy)<0.1,'icona centrata nel bottone: '+dx+', '+dy);
      await premiDentro('.menu-bolla:popover-open [data-valore=dritto]');
      A.equal(await c.val(W+'.MAPPA.vista.linee'),'dritto');
      if(iniziale!=='dritto')await premiDentro('.tuning-angolo [aria-label=Annulla]');
      const geometria=await c.val(`(()=>{
       const w=${W},form=w.document.querySelector('.mappa-aspetto-campi');
       return [...form.querySelectorAll('select,input[type=number]')].map(input=>{
        const box=input.closest('.campo-pixel,.tipo-scelta')||input,prima=box.getBoundingClientRect();
        const valori=input.options?[...input.options].map(o=>o.value):[input.min,input.max];
        const iniziale=input.value;
        const stabile=valori.every(v=>{
         input.value=v;w.ZainoTipografia.aggiornaScelta(input);
         return box.getBoundingClientRect().width===prima.width;
        });
        input.value=iniziale;w.ZainoTipografia.aggiornaScelta(input);
        return {nome:input.getAttribute('aria-label'),altezza:prima.height,larghezza:prima.width,numerico:input.type==="number",stabile};
       });
      })()`);
      for(const misura of geometria){A.equal(misura.altezza,40,misura.nome);if(misura.numerico)A.equal(misura.larghezza,76,misura.nome);A(misura.stabile,misura.nome+' mantiene la larghezza');}
      A.deepEqual(await c.val(`[...${W}.document.querySelector('[data-aspetto=tratto]').options].map(o=>o.text)`),['Regolare','Squig','Drawably']);
      const punta=await c.val(`(()=>{
       const f=document.querySelector('.tuning-finestra iframe'),i=f.contentDocument.querySelector('[data-aspetto=spessore]');
       const r=i.getBoundingClientRect(),o=f.getBoundingClientRect();
       return {x:o.left+r.right-14,y:o.top+r.top+r.height/2-4,prima:Number(i.value)};
      })()`);
      await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:punta.x,y:punta.y});
      for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:punta.x,y:punta.y,button:'left',clickCount:1});
      await c.pausa(100);
      A.equal(await c.val(W+'.MAPPA.vista.aspetto.spessore'),punta.prima+.5,'la freccia aumenta Bordi di mezzo pixel');
      await premiDentro('.tuning-angolo [aria-label=Annulla]');
      A.equal(await c.val(W+'.MAPPA.vista.aspetto.spessore'),punta.prima);
      // Il cursore cambia la mappa; Annulla, dall'angolo, la rimette com'era e il cursore lo segue.
      const prima=await c.val(W+'.MAPPA.vista.fsNodo');await c.val(`(()=>{const i=${W}.document.querySelector('[data-vista=fsNodo]');i.value=18;i.dispatchEvent(new Event('change',{bubbles:true}));})()`);A.equal(await c.val(W+'.MAPPA.vista.fsNodo'),18);
      await premiDentro('.tuning-angolo [aria-label=Annulla]');A.equal(await c.val(W+'.MAPPA.vista.fsNodo'),prima,'Annulla dall’angolo');A.equal(await c.val(W+'.document.querySelector("[data-vista=fsNodo]").value'),String(prima),'il cursore segue Annulla');
      await premiDentro('.tuning-angolo [aria-label=Ripeti]');A.equal(await c.val(W+'.MAPPA.vista.fsNodo'),18,'Ripeti dall’angolo');
     }
    }
    if(tipo==='slide'){
     vicino(m.scaletta.y,m.iframe.y,'le miniature partono dall’alto della sezione, '+dove);vicino(m.scaletta.b,m.area.y,'e arrivano fino alle impostazioni, '+dove);vicino(m.scaletta.x,0,'senza spazio a sinistra, '+dove);A(m.mini.x-m.scaletta.x<=9,'la prima miniatura è al bordo della colonna, '+dove+': '+(m.mini.x-m.scaletta.x));
     A.equal(await c.val(W+'.document.querySelector(".presenta-anteprima").dataset.ritaglio'),'slide');
     // Le sezioni affiancate: quella dell'oggetto cliccato (all'apertura il titolo), Sfondo e Righelli, coi titoletti; lo sfondo si carica dalla sua sezione.
     const sez=await c.val(`[...${W}.document.querySelectorAll('.presenta-sezione-affiancata')].map(x=>[x.firstElementChild.textContent,x.getBoundingClientRect().y])`);
     A.deepEqual(sez.map(x=>x[0]),['Titolo','Sfondo','Righelli'],'sezioni affiancate, '+dove);A(new Set(sez.map(x=>Math.round(x[1]))).size<3,'sezioni affiancate: '+q(sez));
     A.equal(await c.val(`!!${W}.document.querySelector('.presenta-sezione-affiancata[data-voce=sfondo] [aria-label="Sfondi del vault…"]')`),true,'«Carica sfondo…» nella sezione Sfondo');
     // I righelli esterni: in basso e a sinistra della slide, fuori da essa, col quadratino in basso a sinistra.
     const g=await c.val(`(()=>{const d=${W}.document,r=e=>d.querySelector(e).getBoundingClientRect(),f=r('.presenta-anteprima'),x=r('.zaino-righello[data-asse=x]'),y=r('.zaino-righello[data-asse=y]'),a=r('.zaino-righelli-angolo'),l=r('.presenta-lavoro');return {f:{x:f.x,y:f.y,r:f.right,b:f.bottom},x:{x:x.x,y:x.y,r:x.right,b:x.bottom},y:{x:y.x,y:y.y,r:y.right,b:y.bottom},a:{x:a.x,y:a.y,r:a.right,b:a.bottom},l:{x:l.x,y:l.y,r:l.right,b:l.bottom}};})()`);
     vicino(g.x.b,g.l.b,'righello orizzontale in fondo all’anteprima, '+dove);vicino(g.y.x,g.l.x,'righello verticale a sinistra, '+dove);A(g.f.b<=g.x.y+.5&&g.f.x>=g.y.r-.5,'la slide sta fuori dai righelli: '+q(g));vicino(g.a.x,g.l.x,'quadratino a sinistra');vicino(g.a.b,g.l.b,'e in basso');vicino(g.x.r,g.l.r,'il righello arriva al bordo destro, '+dove);
    }
    if(tipo==='navbar'){
     A.equal(m.scaletta,null,'senza la colonna delle miniature, '+dove);
     // Solo la navbar, al centro dell'anteprima, su una slide che la copre tutta (lo sfondo a schermo intero), senza riquadro verde.
     const navbar=()=>c.val(`(()=>{const w=${W},f=w.document.querySelector('.presenta-anteprima'),r=f.getBoundingClientRect(),pos=w.PresentaModello.posizioni(w.ZainoPresenta.documento).find(p=>p.slide.id===w.ZainoPresenta.slideSelezionata),n=pos.slide.blocks.find(x=>x.type==='navbar'),b=n.style.box,l=w.document.querySelector('.presenta-lavoro').getBoundingClientRect();
      return {ritaglio:f.dataset.ritaglio,taglio:f.style.clipPath,blocchi:pos.slide.blocks.map(x=>x.type),orientamento:n.orientation,box:b,copre:r.x<=l.x+.5&&r.y<=l.y+.5&&r.right>=l.right-.5&&r.bottom>=l.bottom-.5,centro:{dx:r.x+(b.x+b.width/2)/100*r.width-(l.x+l.width/2),dy:r.y+(b.y+b.height/2)/100*r.height-(l.y+l.height/2)},tocca:getComputedStyle(f).pointerEvents,sfondo:!!w.document.querySelector('.presenta-campi .presenta-colori[aria-label="Sfondo della slide"],.presenta-sezione-affiancata'),voce:w.document.querySelector('.presenta-proprieta-foglio')?.dataset.voce};})()`);
     const campiNavbar=await c.val(`(()=>{
      const w=${W},box=w.document.querySelector('.navbar-impostazioni');
      const campi=[...box.querySelectorAll('input[type=number]')].map(input=>{
       const r=input.getBoundingClientRect(),contenitore=input.closest('.presenta-navbar-colore')?.getBoundingClientRect();
       return {nome:input.getAttribute('aria-label'),altezza:r.height,larghezza:r.width,max:Number(input.max),
        corpo:w.getComputedStyle(input).fontSize,unita:input.nextElementSibling?.textContent,entra:!contenitore||r.right<=contenitore.right+1};
      });
      const giunzioni=[...box.querySelectorAll('[data-gruppo=colori] .presenta-navbar-colore:has(input)')].map(riga=>{
       const campione=riga.querySelector('button').getBoundingClientRect(),opacita=riga.querySelector('input').getBoundingClientRect();
       return campione.right-opacita.left;
      });
      return {titoli:[...box.querySelectorAll('legend')].map(x=>x.textContent),campi,giunzioni};
     })()`);
     A.deepEqual(campiNavbar.titoli,['Navigazione','Testo','Colori','Riquadri','Separatori','Aspetto']);
     A.deepEqual(campiNavbar.giunzioni,[1,1],'Bordo e Sfondo condividono un pixel con la propria opacità, '+dove);
     for(const campo of campiNavbar.campi){
      A.equal(campo.altezza,40,campo.nome);A.equal(campo.corpo,'14px',campo.nome);
      A(['px','%'].includes(campo.unita)&&campo.entra,campo.nome+' deve mostrare valore e unità nel proprio campo');
      if(campo.max<=99)A.equal(campo.larghezza,76,campo.nome);
     }
     const separatori=()=>c.val(`(()=>{
      const box=${W}.document.querySelector('[data-gruppo=separatori] .presenta-separatore-campi');
      return [...box.querySelectorAll('button,input')].map(e=>[e.matches(':disabled'),e.offsetHeight]);
     })()`);
     A.deepEqual(await separatori(),[[true,40],[true,40],[true,40]]);
     for(const disabilitato of [false,true]){
      await premiDentro('[data-gruppo=separatori] [aria-label="Mostra separatori"]');
      A.deepEqual(await separatori(),Array(3).fill([disabilitato,40]));
     }
     const v=await navbar();
     A.equal(v.ritaglio,'navbar');A.equal(v.taglio,'','niente ritaglio: si vede tutta l’anteprima');A(v.copre,'la slide copre tutta l’anteprima: '+q(v));A.deepEqual(v.blocchi,['navbar'],'sulla slide solo la navbar');
     A(Math.abs(v.centro.dx)<=2&&Math.abs(v.centro.dy)<=2,'la navbar è al centro dell’anteprima: '+q(v.centro));A.equal(v.tocca,'none','l’anteprima della navbar si guarda, non si trascina');
     A.equal(v.voce,'navbar','i campi sono quelli della navbar');A.equal(v.sfondo,false,'niente sezione Sfondo');
     A.equal(await c.val(W+'.document.querySelector(".presenta-posizione-campo")?.getClientRects().length||0'),0,'la posizione della navbar è della demo: niente «Posizione»');
     if(larga===1440){
      // In verticale torna al centro, con un riquadro alto.
      await c.val(`(()=>{const s=[...${W}.document.querySelectorAll('.presenta-campi select')].find(s=>[...s.options].some(o=>o.value==='vertical'));s.value='vertical';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);await c.pausa(500);
      const vv=await navbar(),verticale=await misure();vicino(verticale.anteprima.w/verticale.vw*100,40,'anteprima verticale al 40%');vicino(verticale.area.x,verticale.anteprima.r,'impostazioni a destra della navbar verticale');A.equal(vv.orientamento,'vertical');A(vv.box.height>vv.box.width,'verticale: riquadro alto '+q(vv.box));A(Math.abs(vv.centro.dx)<=2&&Math.abs(vv.centro.dy)<=2,'e di nuovo al centro: '+q(vv.centro));
      for(const tema of ['chiaro','scuro']){
       await c.val(`document.documentElement.dataset.theme=${q(tema)};(${W}).document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(250);
       await foto('tuning-impaginazione-navbar-verticale-'+tema);
      }
     }
     if(larga===1440){
      // Un giro: una principale e due approfondimenti; Avanti e Indietro in tondo.
      const ids=await c.val(W+'.PresentaModello.posizioni('+W+'.ZainoPresenta.documento).map(p=>p.slide.id+" "+p.v)');A.deepEqual(ids.map(x=>x.split(' ')[1]),['0','1','2']);const id=ids.map(x=>x.split(' ')[0]);
      A.equal(await c.val(W+'.ZainoPresenta.slideSelezionata'),id[0]);const giro=[];
      for(const passo of ['Avanti','Avanti','Avanti','Indietro']){await premiDentro('.tuning-angolo button:'+(passo==='Avanti'?'last':'first')+'-child');await c.pausa(150);giro.push(await c.val(W+'.ZainoPresenta.slideSelezionata'));}
      A.deepEqual(giro,[id[1],id[2],id[0],id[2]],'Avanti e Indietro girano in tondo');A.deepEqual(await c.val('[...'+W+'.document.querySelectorAll(".tuning-angolo button")].map(b=>b.textContent.trim())'),['Indietro','Avanti']);
     }
    }
    if(tipo==='tabella'||tipo==='disposizione'){
     const gruppi=await c.val(`[...${F}.querySelectorAll('.tuning-gruppo>legend')].map(e=>e.textContent)`);
     A.deepEqual(gruppi,tipo==='tabella'?['Bordi','Celle','Intestazione']:['Titolo','Immagini','Testi','Oggetti']);
     if(larga===1440)A(m.scorre<=1,'tutti i gruppi visibili, '+dove);
     if(tipo==='disposizione'){
      A.deepEqual(await c.val(`[...${F}.querySelectorAll('.tuning-gruppo:first-child label>span:first-child')].map(e=>e.textContent)`),['X','Y','Larghezza','Altezza']);
      A.equal(await c.val(`${F}.querySelector('[aria-label="Immagini · larghezza"]')?.type`),'number','il nome accessibile resta completo');
      const s=await c.val(`(()=>{const a=${F}.querySelector('.squig-anteprima').getBoundingClientRect(),m=${F}.querySelector('.presenta-schema-modello').getBoundingClientRect();return {a:a.height,m:m.height};})()`);A(s.m>=s.a-34,'l’anteprima del layout prende tutta l’altezza: '+q(s));
     }
     if(tipo==='tabella'){const s=await c.val(`(()=>{const a=${F}.querySelector('.squig-anteprima').getBoundingClientRect(),t=${F}.querySelector('.squig-anteprima table').getBoundingClientRect();return {a:a.width,t:t.width,h:t.height};})()`);A(s.t>=s.a*.6,'l’anteprima della tabella è grande: '+q(s));}
     if(tipo==='tabella')A.deepEqual(await c.val(`[...${F}.querySelectorAll('.tuning-gruppo')].map(g=>[...g.querySelectorAll('input,button[aria-haspopup],select')].map(e=>e.getAttribute('aria-label')))`),[['Bordi','Tratto','Spessore','Distanza','Colore del bordo'],['Allineamento','Posizione nella cella','Sfondo delle celle','Testo come codice'],['Fondo dell’intestazione','Testo dell’intestazione']]);
    }
    await scarta();
   }
   for(const t of ['slide','tabella','disposizione'])vicino(cime[t],cime.mappa,'l’area delle impostazioni di '+t+' sta dove quella delle mappe ('+larga+'×'+alta+')');
  }
  // La licenza non si chiede, ma quella che c'è resta: la copia di un preinstallato Squig (MIT, autore) la conserva.
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  const squig=await c.val('ZainoRaccolta.elenco("mappa",true).find(r=>r.pacchetto.licenza)');A.equal(squig.pacchetto.licenza,'MIT');
  await apri('mappa',squig.id);await c.val('document.querySelector(".tuning-stato").textContent=""');await premi('Salva stile');await wait('!document.querySelector(".tuning-finestra")&&document.querySelector(".tuning-stato").textContent==="Stile salvato."');
  const copia=await c.val('ZainoRaccolta.elenco("mappa",true).find(r=>r.pacchetto.nome==='+q(squig.pacchetto.nome+' (copia)')+').pacchetto');A.equal(copia.licenza,'MIT','la licenza resta');A.equal(copia.autore,squig.pacchetto.autore,'e l’autore pure');
  console.log('✓ TUNING, impaginazione: impostazioni in basso alte come quelle delle mappe in tutti e cinque gli editor (due larghezze), anteprima da bordo a bordo, «Nome e autore» chiuso e senza licenza (che resta nel file), comandi della mappa nell’angolo e campi del testo in basso, miniature fino alle impostazioni e impostazioni da bordo a bordo, sezioni affiancate e righelli esterni nella slide, navbar sola e al centro con Indietro e Avanti in tondo, controlli di tabelle e layout raggruppati per funzione, sfondo dalle impostazioni.');
 }finally{await c.impostazioniRimetti(impostazioni).catch(()=>{});await c.val('document.querySelector(".tuning-finestra")?.remove();vault.stili.raccoltaSalva('+q(raccoltaPrima)+')');await c.invia('Emulation.clearDeviceMetricsOverride');const t=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait('performance.timeOrigin!=='+t+'&&!!window.ZainoTuning');c.ws().off('message',dialoghi);}
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
