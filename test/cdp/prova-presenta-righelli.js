'use strict';
/* PRESENTA › Righelli (richieste dell'utente, 17 novembre 2026):
   · i due bottoni — «Righelli» e «Guide magnetiche» — stanno allineati al riquadro del menu con la percentuale di
     incremento delle frecce: stessa riga, stesso bordo alto e basso, stessa altezza (prima erano centrati sul
     gruppo «etichetta + campo», quindi più in alto del riquadro di 11 px);
   · il bottone del ciclo si chiama sempre «Righelli», acceso o spento, a ogni passo del ciclo (prima: «Righelli
     spenti», «Griglia 2×2»…); il nome accessibile resta «Cambia griglia di riferimento» e il tooltip dice a che
     punto siamo;
   · tutti e due restano VERDI finché sono accesi — fondo --comando-selezionato-bg e segno --comando-ink — dopo
     aver spostato il mouse, dopo un cambio di scheda e di tema, e a ogni passo della griglia; spenti non sono verdi. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function aspetta(e){for(let i=0;i<200;i++){if(await c.val(e))return;await c.pausa(80);}throw Error('Attesa: '+e);}
const via=async()=>{await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:3,y:3});await c.pausa(450);};
const CICLO='.presenta-righelli [aria-label="Cambia griglia di riferimento"]',GUIDE='.presenta-righelli [aria-label="Guide magnetiche"]';
const tinta=v=>`(()=>{const d=document.createElement('i');d.style.cssText='color:'+${q(v)};document.body.append(d);const x=getComputedStyle(d).color;d.remove();return x;})()`;
const LEGGI=sel=>`(()=>{const b=document.querySelector(${q(sel)}),s=getComputedStyle(b),t=${tinta('var(--comando-ink)')},root=getComputedStyle(document.documentElement),m=document.createElement('i');m.style.background='var(--comando-selezionato-bg)';document.body.append(m);const bg=getComputedStyle(m).backgroundColor;m.remove();return {testo:b.textContent.trim(),pressed:b.getAttribute('aria-pressed'),titolo:b.title,etichetta:b.getAttribute('aria-label'),verde:s.backgroundColor===bg&&s.color===t,fondo:s.backgroundColor,segno:s.color,attesoFondo:bg,attesoSegno:t};})()`;
async function righelli(){await c.clicca('#presentaPane [aria-label=Righelli]');await aspetta(`!!document.querySelector('.presenta-righelli')`);await c.pausa(200);}
(async()=>{
 await c.collega();await aspetta('!!window.ZainoPresenta');A((await c.val('vault.path')).includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val('({banco:bancoStato(),attivo:BANCO.attivo,storage:{...localStorage},tema:document.documentElement.dataset.theme})');let doc;
 try{
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:1,mobile:false});
  await c.val("cambiaZaino('biologia',true);bancoForma('uno');bancoAssegna('A','presenta')");await aspetta('!!document.querySelector("#presentaPane [aria-label=Documento]")');
  await c.clicca('#presentaPane [aria-label=Documento]');await c.pausa(200);await c.clicca('#presentaPane [aria-label="Nuova"]');
  await aspetta('document.getElementById("uiModal").hasAttribute("open")');await c.val("document.getElementById('umInput').value='Righelli';document.getElementById('umOk').click()");await aspetta('!!ZainoPresenta.documento');doc=await c.val('ZainoPresenta.documento.id');
  await c.val('localStorage.removeItem("studia.presenta.passoFrecce")');
  await righelli();
  await c.clicca('#presentaPane .presenta-mini-menu');await aspetta('!!document.querySelector(".presenta-voci-menu")?.closest(":popover-open")');
  const punto=await c.val('(()=>{const r=document.querySelector("#presentaPane iframe").getBoundingClientRect();return{x:r.right-r.width*.1,y:r.bottom-r.height*.12};})()');
  for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,...punto,button:'left',clickCount:1});
  await c.pausa(250);
  A(!await c.val('!!document.querySelector(".presenta-voci-menu")?.closest(":popover-open")'),'D5 clic sul foglio chiude il menu della miniatura');
  await righelli();
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(300);
   // 1. ALLINEAMENTO al riquadro della percentuale delle frecce.
   const g=await c.val(`(()=>{const r=e=>{const b=document.querySelector(e).getBoundingClientRect();return {top:b.top,bottom:b.bottom,h:b.height};};return {ciclo:r(${q(CICLO)}),guide:r(${q(GUIDE)}),campo:r('.presenta-righelli .presenta-campo select')};})()`);
   for(const n of ['ciclo','guide']){
    A(Math.abs(g[n].top-g.campo.top)<=.6&&Math.abs(g[n].bottom-g.campo.bottom)<=.6,tema+': «'+n+'» sta sulla riga del riquadro delle frecce ('+JSON.stringify(g[n])+' contro '+JSON.stringify(g.campo)+')');
    A(Math.abs(g[n].h-g.campo.h)<=.6,tema+': «'+n+'» ha l’altezza del riquadro delle frecce');
   }
   // 2. IL NOME e 3. IL VERDE, a ogni passo del ciclo.
   for(const [passo,griglia] of [[0,'spenti'],[1,'2×2'],[2,'3×3'],[3,'4×4'],[4,'spenti']]){
    if(passo)await c.clicca(CICLO);await c.pausa(250);await via();
    const l=await c.val(LEGGI(CICLO));
    A.equal(l.testo,'Righelli',tema+': il bottone si chiama «Righelli» ('+griglia+')');A.equal(l.etichetta,'Cambia griglia di riferimento');A(l.titolo.includes(griglia==='spenti'?'spenti':griglia),tema+': il tooltip dice a che punto siamo: «'+l.titolo+'»');
    A.equal(l.verde,griglia!=='spenti',tema+': «Righelli» '+(griglia==='spenti'?'spento non è verde':'acceso è verde')+' ('+l.fondo+', '+l.segno+')');
    A.equal(l.pressed,String(griglia!=='spenti'));
   }
   await c.clicca(CICLO);await c.pausa(250);// acceso (2×2) per la prova delle guide
   for(const acceso of [false,true]){
    if(acceso)await c.clicca(GUIDE);await c.pausa(250);await via();
    const l=await c.val(LEGGI(GUIDE));A.equal(l.testo,'Guide magnetiche');A.equal(l.verde,acceso,tema+': «Guide magnetiche» '+(acceso?'acceso è verde':'spento non è verde'));
   }
   // Restano verdi dopo un cambio di scheda e ritorno (il pannello si ridisegna).
   await c.clicca('#presentaPane [aria-label=Titolo]');await c.pausa(400);await righelli();await via();
   for(const sel of [CICLO,GUIDE]){const l=await c.val(LEGGI(sel));A(l.verde,tema+': dopo il cambio di scheda «'+l.testo+'» è ancora verde ('+l.fondo+')');}
   // Per ripartire spenti nel tema dopo: ciclo fino a «spenti», guide spente.
   while((await c.val(LEGGI(CICLO))).pressed==='true'){await c.clicca(CICLO);await c.pausa(200);}
   if((await c.val(LEGGI(GUIDE))).pressed==='true'){await c.clicca(GUIDE);await c.pausa(200);}
  }
  console.log('✓ Righelli: bottoni sulla riga del riquadro delle frecce, «Righelli» a ogni passo, verdi finché accesi, nei due temi');
 }finally{
  await c.val('ZainoPresenta.chiudi()');if(doc)await c.val('vault.presentazioni.comando({azione:"elimina",corso:"biologia",id:'+q(doc)+'})');await c.invia('Emulation.clearDeviceMetricsOverride');
  await c.val('localStorage.clear();Object.entries('+q(prima.storage)+').forEach(([k,v])=>localStorage.setItem(k,v));document.documentElement.dataset.theme='+q(prima.tema)+';BANCO.stato='+q(prima.banco)+';BANCO.attivo='+q(prima.attivo)+';bancoDisegna()');
 }
 c.ws().close();process.exit(0);
})().catch(e=>{console.error(e);c.ws()?.close();process.exit(1);});
