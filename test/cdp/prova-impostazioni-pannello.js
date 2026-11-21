'use strict';
/* IL PANNELLO DELLE IMPOSTAZIONI (gesti 2 del 19 novembre 2026, punti 3, 5, 6 e 7).
   - Una misura sola per tutte le schede: il 90% della finestra in larghezza e in altezza. Prima la carta seguiva il contenuto
     (680×810 Utente, 680×564 Zaino, 1354×900 TUNING a 1440×900), e cambiare scheda la faceva saltare.
   - La gerarchia dei caratteri dai token --car-*: i titoletti di ogni scheda 17 px, 700, neri, mai in maiuscolo; nessun testo
     del pannello sotto i 13 px (i bottoni, le schede e i controlli hanno la loro scala e restano fuori).
   - Passando alla scheda degli zaini l'elenco si scrive al più una volta (prima due: «Leggo gli zaini…», poi l'elenco), e le
     anteprime di TUNING, nascoste, non si toccano (prima sette ritocchi di style).
   - «Utente e zaino» (punto 4, «B, affiancate»): una scheda sola coi due pannelli affiancati, che non si sovrappongono; a
     finestra stretta uno sotto l'altro; in ogni colonna i titoletti hanno tutti lo stesso spazio sopra; scorre la scheda
     intera.
   Tre misure di finestra (1440×900, 1280×800, 1100×700). Rimette tutto come l'ha trovato. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(e,che,n=150){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+(che||e));}
(async()=>{
 await c.collega();await wait(`!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&!!zainoAttivo()`,'l’app pronta',200);
 const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'),'solo sullo zaino di prova: '+vault);await c.partiPulito();
 const imp=await c.impostazioniPrima(),err=[];
 try{
  for(const [w,h] of [[1440,900],[1280,800],[1100,700]]){
   await c.invia('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
   await c.val(`(()=>{const b=document.getElementById('settingsBtn');b.hidden=false;if(document.getElementById('settingsModal').hidden)b.click();return 1;})()`);await wait(`!document.getElementById('settingsModal').hidden`,'le Impostazioni');
   const schede=await c.val(`[...document.querySelectorAll('#settingsModal .set-tab')].filter(t=>t.getClientRects().length).map(t=>t.dataset.tab)`);
   const misure={};
   for(const s of schede){
    await c.val(`document.querySelector('#settingsModal .set-tab[data-tab=${s}]').click()`);await c.pausa(s==='tuning'?900:400);
    misure[s]=await c.val(`(()=>{const r=document.querySelector('#settingsModal>.media-card').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)];})()`);
    const caratteri=await c.val(`(()=>{const vivi=[...document.querySelectorAll('#settingsModal .set-pane:not([hidden])')],tutti=sel=>vivi.flatMap(x=>[...x.querySelectorAll(sel)]);rad=getComputedStyle(document.documentElement),inchiostro=(()=>{const i=document.createElement('i');i.style.color='var(--ink)';document.body.append(i);const v=getComputedStyle(i).color;i.remove();return v;})();
      const titoletti=tutti('.set-sec-h,.zstudio-section>summary').filter(e=>e.getClientRects().length).map(e=>{const s=getComputedStyle(e);return {testo:e.textContent.trim().slice(0,30),corpo:s.fontSize,peso:s.fontWeight,colore:s.color===inchiostro,maiuscolo:s.textTransform};});
      const piccoli=tutti('*').filter(e=>e.getClientRects().length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!e.closest('button,select,option,input,textarea,.tbtn,.stili-campione,svg,iframe,.set-tab')&&parseFloat(getComputedStyle(e).fontSize)<13).map(e=>e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0]+' '+getComputedStyle(e).fontSize+' «'+e.textContent.trim().slice(0,30)+'»').slice(0,6);
      return {titoletti,piccoli,token:['--car-titolo-corpo','--car-titoletto-corpo','--car-etichetta-corpo','--car-nota-corpo'].map(k=>rad.getPropertyValue(k).trim())};})()`);
    const dove=w+'×'+h+' · '+s+': ';
    if(caratteri.token.some(t=>!t))err.push(dove+'mancano i token della gerarchia: '+q(caratteri.token));
    for(const t of caratteri.titoletti)if(t.corpo!=='17px'||t.peso!=='700'||!t.colore||t.maiuscolo!=='none')err.push(dove+'titoletto non 17/700 nero senza maiuscolo: '+q(t));
    if(caratteri.piccoli.length)err.push(dove+'testi sotto i 13 px: '+q(caratteri.piccoli));
   }
   /* «Utente e zaino»: i due pannelli, affiancati o uno sotto l'altro secondo lo spazio, senza sovrapporsi; lo spazio sopra i
      titoletti di una colonna (dal fondo del testo che precede) tutto uguale; scorre la scheda intera, non le colonne. */
   await c.val(`document.querySelector('#settingsModal .set-tab[data-tab=utente]').click()`);await c.pausa(500);
   const dimensioni=await c.val(`(()=>{
     const campo=[...document.querySelectorAll('.set-coppia select')].find(e=>e.getClientRects().length);
     ZainoMenu.apri(campo);
     const menu=document.querySelector('.menu-bolla:popover-open');
     const voce=getComputedStyle(menu.querySelector('[role=menuitemradio] span')).fontSize;
     const misure=[...document.querySelectorAll('.set-coppia select')].filter(e=>e.getClientRects().length).map(e=>getComputedStyle(e).fontSize);
     const attesa=getComputedStyle(campo).getPropertyValue('--menu-field-fs').trim();
     ZainoMenu.chiudi();
     return {misure,voce,attesa};
   })()`);
   A(dimensioni.misure.length&&[...dimensioni.misure,dimensioni.voce].every(n=>n===dimensioni.attesa),'Corpo delle tendine Utente e zaino, chiuse e aperte: '+q(dimensioni));
   const coppia=await c.val(`(()=>{const u=document.querySelector('#settingsModal .set-pane[data-pane=utente]'),z=document.querySelector('#settingsModal .set-pane[data-pane=zaino]'),a=u.getBoundingClientRect(),b=z.getBoundingClientRect(),corpo=u.closest('.set-body');
     const spazi=x=>{const tutti=[...x.querySelectorAll('*')],t=tutti.filter(e=>e.matches('.set-sec-h')&&e.getClientRects().length);return t.slice(1).map(e=>{const fondi=tutti.slice(0,tutti.indexOf(e)).filter(p=>!p.contains(e)&&p.getClientRects().length).map(p=>p.getBoundingClientRect()).filter(r=>r.height>0).map(r=>r.bottom);return Math.round(e.getBoundingClientRect().top-Math.max(...fondi));});};
     return {visibili:!u.hidden&&!z.hidden,affiancati:Math.abs(a.top-b.top)<2&&b.left>=a.right,sotto:b.top>=a.bottom-1&&Math.abs(a.left-b.left)<2,sovrapposti:a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom,spaziUtente:spazi(u),spaziZaino:spazi(z),
      scorre:{scheda:getComputedStyle(corpo).overflowY,colonne:[u,z].map(x=>getComputedStyle(x).overflowY)},contenuto:Math.round(corpo.clientWidth)};})()`);
   const dove=w+'×'+h+' · Utente e zaino: ';
   if(!coppia.visibili||coppia.sovrapposti)err.push(dove+'i due pannelli devono esserci tutti e due, senza sovrapporsi: '+q(coppia));
   if(w>=1280&&!coppia.affiancati)err.push(dove+'a questa misura i due pannelli stanno affiancati: '+q(coppia));
   if(w<1280&&!coppia.sotto)err.push(dove+'a finestra stretta i due pannelli stanno uno sotto l’altro: '+q(coppia));
   for(const k of ['spaziUtente','spaziZaino'])if(coppia[k].length&&Math.max(...coppia[k])-Math.min(...coppia[k])>2)err.push(dove+'i titoletti di una colonna hanno spazi diversi sopra: '+q(coppia[k]));
   if(coppia.scorre.scheda!=='auto'||coppia.scorre.colonne.some(o=>o!=='visible'))err.push(dove+'deve scorrere la scheda intera, non le colonne: '+q(coppia.scorre));
   const attesa=[Math.round(w*.9),Math.round(h*.9)];
   for(const [s,m] of Object.entries(misure))if(Math.abs(m[0]-attesa[0])>1||Math.abs(m[1]-attesa[1])>1)err.push(w+'×'+h+' · '+s+': la carta è '+m.join('×')+' invece di '+attesa.join('×'));
   // Il passaggio a Zaino: l'elenco degli zaini e le anteprime di TUNING, nascoste.
   await c.val(`document.querySelector('#settingsModal .set-tab[data-tab=tuning]').click()`);await c.pausa(900);
   await c.val(`(()=>{const log=window.__pannello=[];const o=new MutationObserver(r=>{for(const x of r){if(x.type==='childList'&&x.target.id==='setZaini')log.push('elenco');if(x.type==='attributes'&&x.target.classList?.contains('tuning-campione'))log.push('anteprima');}});o.observe(document.getElementById('settingsModal'),{childList:true,subtree:true,attributes:true,attributeFilter:['style']});window.__pannelloOss=o;document.querySelector('#settingsModal .set-tab[data-tab=utente]').click();return 1;})()`);
   await c.pausa(1200);
   const mutazioni=await c.val('(window.__pannelloOss.disconnect(),window.__pannello)');
   const elenco=mutazioni.filter(m=>m==='elenco').length,anteprime=mutazioni.filter(m=>m==='anteprima').length;
   if(elenco>1||anteprime)err.push(w+'×'+h+' · passando a «Utente e zaino» l’elenco si scrive '+elenco+' volte e le anteprime nascoste si toccano '+anteprime+' volte (attesi al più 1 e 0)');
   await c.val(`document.getElementById('settingsClose').click()`);await wait(`document.getElementById('settingsModal').hidden`,'le Impostazioni chiuse');
  }
  A.deepEqual(err,[],'il pannello delle Impostazioni');
  console.log('✓ Impostazioni: la stessa carta al 90% per tutte le schede, a tre misure di finestra; titoletti 17/700 neri senza maiuscolo e niente sotto i 13 px, dai token --car-*; «Utente e zaino» affiancati a 1440 e 1280, uno sotto l’altro a 1100, senza sovrapporsi, coi titoletti di ogni colonna allo stesso spazio; passando a «Utente e zaino» l’elenco si scrive al più una volta e le anteprime nascoste non si toccano');
 }finally{
  await c.invia('Emulation.clearDeviceMetricsOverride',{}).catch(()=>{});
  await c.impostazioniRimetti(imp).catch(e=>console.log('⚠️ ripristino: '+e.message));
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
