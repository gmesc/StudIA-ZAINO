'use strict';
/* I COMANDI DELLA TESTATA DELLA SIDEBAR (A–Z, matita, «+», «×») — decisione dell'utente, 17 novembre
   2026: «grigio chiari come i chevron; al passaggio verdi (il colore dell'hover degli altri bottoni
   di ZAINO); nel tema scuro devono restare visibili», e poi «un grigio più chiaro di quello attuale».
   A riposo hanno --znav-azione: nel tema chiaro il --muted dei chevron schiarito (>= 3:1 sul fondo), nel
   tema scuro --muted com'è, già chiaro; al passaggio il fondo --comando-hover e il segno --comando-ink, cioè quello di
   `.tbtn:hover`: i token di comandi.css, non un verde nuovo. Premuto (la matita in «organizza») e
   col fuoco da tastiera il segno resta verde.
   Il tema scuro si misura nei quattro stati — riposo, passaggio, spento, fuoco — col CONTRASTO del segno
   sul fondo che ha davvero (la testata, o il verde del passaggio): sotto 3:1 un segno di sola icona
   non si legge (WCAG 1.4.11). Lo spento, per il quale la regola non chiede niente, si dichiara con
   la sua soglia più bassa.
   ⚠️ La prova guarda sia i comandi di una testata di raccolta (.zs-tit) sia quelli di una riga di
   gruppo (.zs-gruppo-testa), che non stanno dentro .zs-tit: la regola dei comandi li colorava in modo
   diverso, e due disegni nello stesso gruppo di comandi sono un difetto. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(s){for(let i=0;i<160;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+s);}
const stabile=()=>wait('!ZNAV.carico && !ZNAV.salva');
const MISURA=`(()=>{
 const rgb=s=>{const n=(s.match(/[\\d.]+/g)||[]).map(Number);return /^color\\(srgb/.test(s)?n.map((v,i)=>i<3?v*255:v):n;},lum=([r,g,b])=>{const f=v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);};return .2126*f(r)+.7152*f(g)+.0722*f(b);};
 const mescola=(fg,bg,a)=>fg.slice(0,3).map((v,i)=>v*a+bg[i]*(1-a));
 const contrasto=(x,y)=>{const a=lum(x),b=lum(y);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
 const tinta=v=>{const d=document.createElement('i');d.style.cssText='color:'+v;document.body.append(d);const x=getComputedStyle(d).color;d.remove();return x;};
 const radice=getComputedStyle(document.documentElement);
 return {rgb,mescola,contrasto,tinta,tok:n=>radice.getPropertyValue(n).trim()};})()`;
async function leggi(sel,tema){
 return c.val(`(()=>{const T=${MISURA},b=document.querySelector(${q(sel)}),s=getComputedStyle(b),
   fondo=el=>{for(let e=el;e;e=e.parentElement){const v=getComputedStyle(e).backgroundColor;if(T.rgb(v).length&&(T.rgb(v)[3]===undefined||T.rgb(v)[3]>0))return v;}return 'rgb(255,255,255)';},
   testa=b.closest('.zs-tit,.zs-gruppo-testa'),f=T.rgb(fondo(b)),col=T.rgb(s.color),op=+s.opacity,vis=T.mescola(col,f,op);
  return {colore:s.color,sfondo:s.backgroundColor,opacita:op,fondo:fondo(b),contrasto:+T.contrasto(vis,T.rgb(s.backgroundColor)[3]===0?f:T.rgb(s.backgroundColor)).toFixed(2),
   muted:T.tinta(T.tok('--muted')),azione:(()=>{const d=document.createElement('i');d.style.color='var(--znav-azione)';document.getElementById('zainoNav').append(d);const x=getComputedStyle(d).color;d.remove();return x;})(),ink:T.tinta(T.tok('--comando-ink')),hover:T.tinta(T.tok('--comando-hover')),
   conteggio:testa.querySelector('.zs-n')?getComputedStyle(testa.querySelector('.zs-n')).color:null,
   fuoco:b.matches(':focus-visible')};})()`);
}
async function sfiora(sel){
 const p=await c.val(`(()=>{const e=document.querySelector(${q(sel)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
 await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',...p});await c.pausa(450);
}
async function via(){await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:900,y:600});await c.pausa(450);}
(async()=>{
 await c.collega();await wait(`typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'&&!!document.querySelector('#zainoNav [data-znav="organizza"]')`);
 const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const tema0=await c.val('document.documentElement.dataset.theme');let gruppoId=null;
 try{
  // Una testata di raccolta in modifica, con un gruppo: così ci sono tutti e cinque i comandi.
  await stabile();
  if(!await c.val('ZNAV.organizza.appunti')){await c.clicca('#zainoNav [data-sezione="appunti"] [data-znav="organizza"]');await stabile();}
  await c.clicca('#zainoNav [data-sezione="appunti"] [data-znav="crea"]');
  await wait(`document.getElementById('uiModal').hasAttribute('open')`);
  await c.val(`document.getElementById('umInput').value='Prova comandi'`);await c.clicca('#umOk');await stabile();
  gruppoId=await c.val(`ZNAV.gruppi.appunti.gruppi.at(-1).id`);
  const base='#zainoNav [data-sezione="appunti"] ';
  const comandi={ordina:base+'.zs-tit [data-znav="ordina"]',crea:base+'.zs-tit [data-znav="crea"]',
   organizza:base+'.zs-tit [data-znav="organizza"]',rinomina:base+'.zs-gruppo-testa [data-znav="rinomina"]',elimina:base+'.zs-gruppo-testa [data-znav="elimina"]'};
  for(const [n,s] of Object.entries(comandi))A(await c.val(`!!document.querySelector(${q(s)})`),'esiste il comando '+n);
  const esito={};
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(300);await via();
   const e=esito[tema]={};
   // A RIPOSO. «organizza» è premuto (siamo in modifica): lo si misura nello stato premuto a parte.
   for(const [n,s] of Object.entries(comandi)){
    const r=await leggi(s,tema);e[n]=r;
    if(n==='organizza'){A.equal(r.colore,r.ink,tema+': la matita premuta (modalità organizza) resta nel verde dei comandi accesi');continue;}
    A.equal(r.colore,r.azione,tema+': «'+n+'» a riposo ha il grigio dei comandi della testata (--znav-azione)');
    // Chiaro: più chiaro del --muted dei chevron (richiesta dell'utente); scuro: lo stesso --muted, già chiaro.
    const lum=v=>{const k=/^color\(srgb/.test(v)?255:1,[r_,g,b]=(v.match(/[\d.]+/g)||[]).map(x=>Number(x)*k),f=x=>{x/=255;return x<=.03928?x/12.92:Math.pow((x+.055)/1.055,2.4);};return .2126*f(r_)+.7152*f(g)+.0722*f(b);};
    if(tema==='chiaro')A(lum(r.colore)>lum(r.muted)+.03,tema+': «'+n+'» a riposo è più chiaro del --muted ('+r.colore+' contro '+r.muted+')');
    else A.equal(r.colore,r.muted,tema+': «'+n+'» a riposo resta --muted nel tema scuro');
    A(r.contrasto>=3,tema+': «'+n+'» a riposo si legge, contrasto '+r.contrasto+':1');
   }
   // AL PASSAGGIO: stesso hover di .tbtn:hover (--comando-hover, --comando-ink), cinque su cinque.
   for(const [n,s] of Object.entries(comandi)){
    await sfiora(s);const r=await leggi(s,tema);
    A.equal(r.colore,r.ink,tema+': «'+n+'» al passaggio ha il segno --comando-ink');
    A.equal(r.sfondo,r.hover,tema+': «'+n+'» al passaggio ha il fondo --comando-hover');
    A(r.contrasto>=3,tema+': «'+n+'» al passaggio si legge, contrasto '+r.contrasto+':1');
    e[n+'Hover']=r;
   }
   await via();
   // SPENTO: il bottone resta nel disegno del gruppo (grigio), con la sua opacità; si dichiara quanto si vede.
   await c.val(`document.querySelector(${q(comandi.ordina)}).disabled=true`);await c.pausa(120);
   const sp=await leggi(comandi.ordina,tema);e.spento=sp;
   A.equal(sp.colore,sp.azione,tema+': da spento il segno resta del grigio del gruppo');
   A(sp.contrasto>=1.5,tema+': da spento si vede ancora (contrasto '+sp.contrasto+':1, opacità '+sp.opacita+')');
   await c.val(`document.querySelector(${q(comandi.ordina)}).disabled=false`);
   // FUOCO DA TASTIERA: il segno è verde e il bottone ha l'anello.
   for(const n of ['ordina','rinomina']){
    await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'Shift',code:'ShiftLeft',windowsVirtualKeyCode:16});
    await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'Shift',code:'ShiftLeft',windowsVirtualKeyCode:16});
    await c.val(`document.querySelector(${q(comandi[n])}).focus()`);await c.pausa(200);
    const f=await leggi(comandi[n],tema);e[n+'Fuoco']=f;
    A(f.fuoco,tema+': «'+n+'» ha il fuoco da tastiera');
    A.equal(f.colore,f.ink,tema+': «'+n+'» col fuoco ha il segno verde');
    const anello=await c.val(`getComputedStyle(document.querySelector(${q(comandi[n])})).outlineStyle+' '+getComputedStyle(document.querySelector(${q(comandi[n])})).outlineWidth`);
    A(/solid 2px/.test(anello),tema+': «'+n+'» col fuoco ha l’anello ('+anello+')');
    await c.val(`document.activeElement.blur()`);
   }
  }
  console.log('✓ Comandi della testata: grigi a riposo, verdi al passaggio, nei due temi',
   q(Object.fromEntries(['chiaro','scuro'].map(t=>[t,{riposo:esito[t].ordina.contrasto,passaggio:esito[t].ordinaHover.contrasto,spento:esito[t].spento.contrasto,fuoco:esito[t].ordinaFuoco.contrasto}]))));
 }finally{
  await c.val(`document.documentElement.dataset.theme=${q(tema0)}`);
  try{
   if(gruppoId){await stabile();await c.clicca('#zainoNav [data-sezione="appunti"] .zs-gruppo[data-gruppo='+q(gruppoId)+'] [data-znav="elimina"]');await stabile();}
   if(await c.val('ZNAV.organizza.appunti')){await c.clicca('#zainoNav [data-sezione="appunti"] [data-znav="organizza"]');await stabile();}
  }catch(e){console.log('pulizia:',e.message);}
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
