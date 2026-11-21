'use strict';
/* TUNING › Slide › i RIGHELLI esterni e le linee guida dello stile (richiesta dell'utente del 18 novembre 2026), coi
   gesti veri del mouse:
   · dal righello in basso si tira fuori una guida orizzontale, da quello a sinistra una verticale; trascinata si
     aggancia ai bordi degli oggetti e al centro della slide, altrimenti al passo delle tacche; doppio clic la cancella,
     riportata fuori dalla slide pure;
   · il quadratino in basso a sinistra: clic = origine al centro / in basso a sinistra, doppio clic = 0,0, trascina =
     origine personale, clic destro = menu con la misura della slide e il passo delle tacche;
   · le guide si salvano nello stile (pacchetto.stile.guide) e in PRESENTA, sulle slide con quello stile, si vedono e
     agganciano gli oggetti trascinati anche con le guide magnetiche spente. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify,WS=require('ws');
const F='document.querySelector(".tuning-finestra[open]")',W='document.querySelector(".tuning-finestra>iframe")?.contentWindow';
async function wait(e,n=200){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(70);}throw Error('Attesa '+e);}
async function premi(nome){const e='[...(document.querySelector(".tuning-menu:popover-open")||'+F+'||document).querySelectorAll("button")].find(b=>(b.textContent.trim()||b.getAttribute("aria-label"))==='+q(nome)+'&&b.getClientRects().length)';
 await wait('!!('+e+')&&!('+e+').disabled');await c.val('('+e+').click()');}
const mouse=(type,x,y,{premuto,...extra}={})=>c.invia('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mousePressed'||premuto?1:0,clickCount:1,...extra});
async function trascina(da,a,passi=10){await mouse('mouseMoved',da.x,da.y);await mouse('mousePressed',da.x,da.y);for(let i=1;i<=passi;i++){await mouse('mouseMoved',da.x+(a.x-da.x)*i/passi,da.y+(a.y-da.y)*i/passi,{premuto:true});await c.pausa(15);}await mouse('mouseReleased',a.x,a.y);await c.pausa(250);}
async function doppio(p){await mouse('mouseMoved',p.x,p.y);for(const n of [1,2]){await mouse('mousePressed',p.x,p.y,{clickCount:n});await mouse('mouseReleased',p.x,p.y,{clickCount:n});}await c.pausa(250);}
async function clic(p){await mouse('mouseMoved',p.x,p.y);await mouse('mousePressed',p.x,p.y);await mouse('mouseReleased',p.x,p.y);await c.pausa(350);}
// Le misure in coordinate della finestra: la slide (l'iframe dell'anteprima) e i pezzi dei righelli.
const geo=()=>c.val(`(()=>{const fr=document.querySelector('.tuning-finestra>iframe'),o=fr.getBoundingClientRect(),d=fr.contentDocument,R=e=>{const r=d.querySelector(e).getBoundingClientRect();return {x:o.x+r.x,y:o.y+r.y,w:r.width,h:r.height,r:o.x+r.right,b:o.y+r.bottom};};return {slide:R('.presenta-anteprima'),x:R('.zaino-righello[data-asse=x]'),y:R('.zaino-righello[data-asse=y]'),angolo:R('.zaino-righelli-angolo')};})()`);
const guide=()=>c.val(`(()=>{const w=${W};return w.PresentaModello.posizioni(w.ZainoPresenta.documento).find(p=>p.slide.id===w.ZainoPresenta.slideSelezionata).slide.temaTesto?.guide||{x:[],y:[]};})()`);
const linee=()=>c.val(`[...${W}.document.querySelectorAll('.zaino-guida')].map(l=>l.dataset.asse+' '+(l.style.left||l.style.top))`);
const punto=(g,px,py)=>({x:g.slide.x+g.slide.w*px/100,y:g.slide.y+g.slide.h*py/100});
const origine=()=>c.val(`${W}.document.querySelector('.zaino-righelli-angolo').dataset.origine`);
let frameClient=null;
async function frameVal(expr){
 const targets=await (await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json(),url=await c.val('document.querySelector("#presentaPane iframe").src'),t=targets.find(t=>t.type==='iframe'&&t.url===url);A(t,'iframe della slide');
 if(frameClient?.id!==t.id){const ws=new WS(t.webSocketDebuggerUrl,{perMessageDeflate:false});await new Promise((ok,ko)=>{ws.on('open',ok);ws.on('error',ko);});let n=0;const attesi=new Map();ws.on('message',raw=>{const m=JSON.parse(raw);if(m.id&&attesi.has(m.id)){attesi.get(m.id)(m);attesi.delete(m.id);}});
  frameClient={id:t.id,ws,val:expression=>new Promise(r=>{const id=++n;attesi.set(id,r);ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true}}));}).then(m=>m.result.result.value)};}
 return frameClient.val(expr);
}
(async()=>{
 await c.collega();await c.invia('Page.enable');await wait('!!window.ZainoTuning&&!!window.ZainoPresenta');A((await c.val('vault.path')).includes('studia-zaino-prova-'),'la prova gira sul vault sintetico');await c.partiPulito();
 const prima=await c.val('({banco:bancoStato(),attivo:BANCO.attivo,storage:{...localStorage},tema:document.documentElement.dataset.theme})');let doc=null;
 const raccoltaPrima=await c.val('JSON.stringify(ZainoRaccolta.leggi())'),dialoghi=raw=>{const m=JSON.parse(raw);if(m.method==='Page.javascriptDialogOpening')c.invia('Page.handleJavaScriptDialog',{accept:true});};c.ws().on('message',dialoghi);
 try{
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1440,height:900,deviceScaleFactor:1,mobile:false});
  await c.val('document.getElementById("settingsBtn").click()');await c.val('document.querySelector("[data-tab=tuning]").click()');await wait('document.querySelectorAll(".tuning-card").length>=3');
  await c.val('document.querySelector(".tuning-tipi [data-tipo=slide]").click()');await wait(`!!document.querySelector('.tuning-card[data-stile-id="slide-leggibile"]')`);
  await c.val(`document.querySelector('.tuning-card[data-stile-id="slide-leggibile"] [aria-haspopup=menu]').click()`);await premi('Clona');
  await wait('!!'+W+'?.ZainoTuningAmbiente');await wait('!document.querySelector(".tuning-finestra [data-attendi-editor]").disabled');await c.pausa(600);
  A.deepEqual(await guide(),{x:[],y:[]},'lo stile parte senza guide');let g=await geo();
  // 1. Dal righello in basso, una guida ORIZZONTALE: lasciata al 30.3 % si aggancia al bordo basso del titolo (30 %).
  await trascina({x:g.slide.x+g.slide.w*.6,y:g.x.y+g.x.h/2},punto(g,60,30.3));
  A.deepEqual(await guide(),{x:[],y:[30]},'guida orizzontale agganciata al bordo del titolo');A.deepEqual(await linee(),['y 30%']);
  // La slide non si muove quando lo stile cambia (nessun avviso che spinga giù le impostazioni).
  {const g2=await geo();A.deepEqual(g2.slide,g.slide,'la slide resta dov’era: '+q(await c.val(W+'.document.querySelector(".presenta-aiuto").textContent')));}
  // 2. Da quello a sinistra, una VERTICALE: al 25.1 % non c'è niente vicino, cade sul passo (480 px di 1920: 25 %).
  await trascina({x:g.y.x+g.y.w/2,y:g.slide.y+g.slide.h*.5},punto(g,25.1,60));
  A.deepEqual(await guide(),{x:[25],y:[30]},'guida verticale sul passo delle tacche');
  // 3. Spostata: presa sulla slide e lasciata vicino al centro, si aggancia al 50 %.
  await trascina(punto(g,25,60),punto(g,50.3,60));A.deepEqual(await guide(),{x:[50],y:[30]},'guida spostata e agganciata al centro');
  // 4. Riportata fuori dalla slide si cancella; doppio clic pure.
  await trascina(punto(g,50,60),{x:g.y.x+g.y.w/2,y:g.slide.y+g.slide.h*.6});A.deepEqual(await guide(),{x:[],y:[30]},'guida riportata sul righello: cancellata');
  A(await c.val(W+'.document.querySelector(".zaino-righelli-velo")?.hidden===true'), 'D10 il velo che cattura il puntatore sparisce al rilascio');
  await doppio(punto(g,40,30));A.deepEqual(await guide(),{x:[],y:[]},'doppio clic: cancellata');
  await trascina({x:g.y.x+g.y.w/2,y:g.slide.y+g.slide.h*.5},punto(g,50.2,60));await trascina({x:g.slide.x+g.slide.w*.6,y:g.x.y+g.x.h/2},punto(g,60,30.2));A.deepEqual(await guide(),{x:[50],y:[30]});
  // 5. L'ORIGINE dal quadratino: clic → centro, clic → angolo; doppio clic → angolo; trascina → personale.
  A.equal(await origine(),'angolo');const qd={x:g.angolo.x+g.angolo.w/2,y:g.angolo.y+g.angolo.h/2};
  await clic(qd);A.equal(await origine(),'centro','clic: origine al centro');A.match(await c.val(`${W}.document.querySelector('.zaino-guida[data-asse=x]').title`),/x 0 px/,'la guida del centro vale 0');
  await clic(qd);A.equal(await origine(),'angolo','di nuovo: in basso a sinistra');
  await trascina(qd,punto(g,30,40));A.equal(await origine(),'libera','trascinata: origine personale');A.match(await c.val(`${W}.document.querySelector('.zaino-righelli-angolo').title`),/personale/);
  await doppio(qd);A.equal(await origine(),'angolo','doppio clic: 0,0');
  // 6. Il clic destro: misura della slide e passo delle tacche, con le tendine dell'app.
  await mouse('mouseMoved',qd.x,qd.y);await mouse('mousePressed',qd.x,qd.y,{button:'right',buttons:2});await mouse('mouseReleased',qd.x,qd.y,{button:'right',buttons:0});
  await wait(`!!${W}.document.querySelector('.zaino-righelli-menu:popover-open')`);
  // Gesti 2 (decisione dell'utente): il fuoco va al menu, non alla prima tendina; un Tab porta alla prima tendina.
  A.equal(await c.val(`${W}.document.activeElement?.classList.contains('zaino-righelli-menu')`),true,'all’apertura il fuoco è sul menu dei righelli');
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
  A.equal(await c.val(`${W}.document.activeElement?.getAttribute('aria-label')`),'Misura della slide','un Tab porta alla prima tendina');
  A.deepEqual(await c.val(`[...${W}.document.querySelectorAll('.zaino-righelli-menu select')].map(s=>s.getAttribute('aria-label')+': '+[...s.options].map(o=>o.text).join(', '))`),['Misura della slide: 1280×720 px, 1920×1080 px, 3840×2160 px','Passo delle tacche: 1 px, 5 px, 10 px, 50 px']);
  await c.val(`(()=>{const s=${W}.document.querySelector('.zaino-righelli-menu select');s.value='1280x720';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  A.match(await c.val(`${W}.document.querySelector('.zaino-righelli-angolo').title`),/1280×720/,'la misura cambia');
  A.match(await c.val(`${W}.document.querySelector('.zaino-guida[data-asse=x]').title`),/x 640 px/,'e i valori delle guide la seguono');
  await c.val(`${W}.document.querySelector('.zaino-righelli-menu').hidePopover()`);
  // 7. Si salvano nello stile.
  const nome=await c.val(F+'.querySelector(".tuning-identita input").value');await premi('Salva stile');await wait('!document.querySelector(".tuning-finestra")');
  const pacchetto=await c.val('ZainoRaccolta.elenco("slide",true).find(r=>r.pacchetto.nome==='+q(nome)+').pacchetto');A.deepEqual(pacchetto.stile.guide,{x:[50],y:[30]},'le guide sono nello stile salvato');
  await c.val('document.getElementById("settingsClose").click()');await wait('document.getElementById("settingsModal").hidden');
  // 8. In PRESENTA: lo stile applicato porta le guide, che si vedono e agganciano un oggetto trascinato.
  await c.val("cambiaZaino('biologia',true);bancoForma('uno');bancoAssegna('A','presenta')");await wait('!!document.querySelector("#presentaPane [aria-label=PRESENTAZIONE]")');
  await c.clicca('#presentaPane [aria-label=PRESENTAZIONE]');await c.pausa(200);await c.clicca('#presentaPane [aria-label="Nuova"]');
  await wait('document.getElementById("uiModal").hasAttribute("open")');await c.val("document.getElementById('umInput').value='Guide';document.getElementById('umOk').click()");await wait('!!ZainoPresenta.documento');doc=await c.val('ZainoPresenta.documento.id');
  await c.val(`ZainoPresenta.modifica({tipo:'stilePresentazione',slideId:ZainoPresenta.slideSelezionata,tema:{...${q(pacchetto.stile)},nome:${q(pacchetto.nome)}},community:true,tutte:true},{struttura:true})`);
  for(let i=0;i<60&&!(await frameVal('document.querySelectorAll(".presenta-guide-stile i").length'));i++)await c.pausa(100);
  A.deepEqual(await frameVal('[...document.querySelectorAll(".presenta-guide-stile i")].map(i=>i.dataset.asse+" "+(i.style.left||i.style.top))'),['x 50%','y 30%'],'le guide dello stile si vedono sulla slide');
  // Un titolo da trascinare, a sinistra, lontano dal centro.
  await c.val(`ZainoPresenta.modifica({tipo:'inserisciBlocco',slideId:ZainoPresenta.slideSelezionata,block:{type:'title',slot:'title',markdown:'Da agganciare',style:{box:{x:10,y:40,width:30,height:14}}}},{struttura:true})`);await c.pausa(800);
  const titolo=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="title")');A(titolo,'la slide ha un titolo');
  for(let i=0;i<60&&!(await frameVal(`!!document.querySelector('[data-block-id="${titolo.id}"]')`));i++)await c.pausa(100);
  const r=await frameVal(`(()=>{const b=document.querySelector('[data-block-id="${titolo.id}"]'),a=document.querySelector('.presenta-slide').getBoundingClientRect(),r=b.getBoundingClientRect();return {x:r.x+20,y:r.y+Math.min(16,r.height/2),w:a.width};})()`);
  const o=await c.val('(()=>{const r=document.querySelector("#presentaPane iframe").getBoundingClientRect();return {x:r.x,y:r.y};})()');
  // Il bordo sinistro del titolo portato al 50.4 %: con le guide magnetiche spente si aggancia comunque alla guida del 50 %.
  const dx=(50.4-titolo.style.box.x)/100*r.w;A(!(await c.val('!!document.querySelector(\'#presentaPane [aria-label="Guide magnetiche"][aria-pressed=true]\')')),'guide magnetiche spente');
  await trascina({x:o.x+r.x,y:o.y+r.y},{x:o.x+r.x+dx,y:o.y+r.y},12);await c.pausa(500);
  A.equal(await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="title").style.box.x'),50,'il titolo si aggancia alla guida dello stile');
  await frameVal(`document.querySelector('[data-block-id="${titolo.id}"]').focus()`);
  let xPrima=50;
  for(let pressione=1;pressione<=2;pressione++){
   for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
   await c.pausa(550);
   const x=await c.val('ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==="title").style.box.x');
   A(x>xPrima,'D7 la freccia muove il blocco alla pressione '+pressione);xPrima=x;
  }
  console.log('✓ TUNING, righelli esterni: guide tirate fuori dai due righelli, agganciate a oggetti, centro e passo, spostate e cancellate (doppio clic, fuori dalla slide); origine dal quadratino (clic, doppio clic, trascina) e menu della misura e del passo; guide salvate nello stile, visibili in PRESENTA e magnetiche.');
 }catch(e){console.error('Prova:',e);throw e;}finally{
  // Come prova-presenta-righelli: via la presentazione di prova, e banco, memoria e tema com'erano (le prove dopo partono da lì).
  await c.val('ZainoPresenta.chiudi()');if(doc)await c.val('vault.presentazioni.comando({azione:"elimina",corso:"biologia",id:'+q(doc)+'})');
  await c.val('localStorage.clear();Object.entries('+q(prima.storage)+').forEach(([k,v])=>localStorage.setItem(k,v));document.documentElement.dataset.theme='+q(prima.tema)+';BANCO.stato='+q(prima.banco)+';BANCO.attivo='+q(prima.attivo)+';bancoDisegna()');
 await c.val('document.querySelector(".tuning-finestra")?.remove();vault.stili.raccoltaSalva('+q(raccoltaPrima)+')');await c.invia('Emulation.clearDeviceMetricsOverride');frameClient?.ws.close();const t=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait('performance.timeOrigin!=='+t+'&&!!window.ZainoTuning');c.ws().off('message',dialoghi);}
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
