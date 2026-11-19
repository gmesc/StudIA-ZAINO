'use strict';
/* IL PANNELLO DELLE IMPOSTAZIONI (gesti 2 del 19 novembre 2026, punti 3, 5, 6 e 7).
   - Una misura sola per tutte le schede: il 90% della finestra in larghezza e in altezza. Prima la carta seguiva il contenuto
     (680×810 Utente, 680×564 Zaino, 1354×900 TUNING a 1440×900), e cambiare scheda la faceva saltare.
   - La gerarchia dei caratteri dai token --car-*: i titoletti di ogni scheda 17 px, 700, neri, mai in maiuscolo; nessun testo
     del pannello sotto i 13 px (i bottoni, le schede e i controlli hanno la loro scala e restano fuori).
   - Passando alla scheda Zaino l'elenco degli zaini si scrive al più una volta (prima due: «Leggo gli zaini…», poi l'elenco),
     e le anteprime di TUNING, nascoste, non si toccano (prima sette ritocchi di style).
   Due misure di finestra (1440×900 e 1100×700). Rimette tutto come l'ha trovato. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(e,che,n=150){for(let i=0;i<n;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+(che||e));}
(async()=>{
 await c.collega();await wait(`!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&!!zainoAttivo()`,'l’app pronta',200);
 const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'),'solo sullo zaino di prova: '+vault);await c.partiPulito();
 const imp=await c.impostazioniPrima(),err=[];
 try{
  for(const [w,h] of [[1440,900],[1100,700]]){
   await c.invia('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
   await c.val(`(()=>{const b=document.getElementById('settingsBtn');b.hidden=false;if(document.getElementById('settingsModal').hidden)b.click();return 1;})()`);await wait(`!document.getElementById('settingsModal').hidden`,'le Impostazioni');
   const schede=await c.val(`[...document.querySelectorAll('#settingsModal .set-tab')].filter(t=>t.getClientRects().length).map(t=>t.dataset.tab)`);
   const misure={};
   for(const s of schede){
    await c.val(`document.querySelector('#settingsModal .set-tab[data-tab=${s}]').click()`);await c.pausa(s==='tuning'?900:400);
    misure[s]=await c.val(`(()=>{const r=document.querySelector('#settingsModal>.media-card').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height)];})()`);
    const caratteri=await c.val(`(()=>{const p=document.querySelector('#settingsModal .set-pane:not([hidden])'),rad=getComputedStyle(document.documentElement),inchiostro=(()=>{const i=document.createElement('i');i.style.color='var(--ink)';document.body.append(i);const v=getComputedStyle(i).color;i.remove();return v;})();
      const titoletti=[...p.querySelectorAll('.set-sec-h,.zstudio-section>summary')].filter(e=>e.getClientRects().length).map(e=>{const s=getComputedStyle(e);return {testo:e.textContent.trim().slice(0,30),corpo:s.fontSize,peso:s.fontWeight,colore:s.color===inchiostro,maiuscolo:s.textTransform};});
      const piccoli=[...p.querySelectorAll('*')].filter(e=>e.getClientRects().length&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())&&!e.closest('button,select,option,input,textarea,.tbtn,.stili-campione,svg,iframe,.set-tab')&&parseFloat(getComputedStyle(e).fontSize)<13).map(e=>e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0]+' '+getComputedStyle(e).fontSize+' «'+e.textContent.trim().slice(0,30)+'»').slice(0,6);
      return {titoletti,piccoli,token:['--car-titolo-corpo','--car-titoletto-corpo','--car-etichetta-corpo','--car-nota-corpo'].map(k=>rad.getPropertyValue(k).trim())};})()`);
    const dove=w+'×'+h+' · '+s+': ';
    if(caratteri.token.some(t=>!t))err.push(dove+'mancano i token della gerarchia: '+q(caratteri.token));
    for(const t of caratteri.titoletti)if(t.corpo!=='17px'||t.peso!=='700'||!t.colore||t.maiuscolo!=='none')err.push(dove+'titoletto non 17/700 nero senza maiuscolo: '+q(t));
    if(caratteri.piccoli.length)err.push(dove+'testi sotto i 13 px: '+q(caratteri.piccoli));
   }
   const attesa=[Math.round(w*.9),Math.round(h*.9)];
   for(const [s,m] of Object.entries(misure))if(Math.abs(m[0]-attesa[0])>1||Math.abs(m[1]-attesa[1])>1)err.push(w+'×'+h+' · '+s+': la carta è '+m.join('×')+' invece di '+attesa.join('×'));
   // Il passaggio a Zaino: l'elenco degli zaini e le anteprime di TUNING, nascoste.
   await c.val(`document.querySelector('#settingsModal .set-tab[data-tab=tuning]').click()`);await c.pausa(900);
   await c.val(`(()=>{const log=window.__pannello=[];const o=new MutationObserver(r=>{for(const x of r){if(x.type==='childList'&&x.target.id==='setZaini')log.push('elenco');if(x.type==='attributes'&&x.target.classList?.contains('tuning-campione'))log.push('anteprima');}});o.observe(document.getElementById('settingsModal'),{childList:true,subtree:true,attributes:true,attributeFilter:['style']});window.__pannelloOss=o;document.querySelector('#settingsModal .set-tab[data-tab=zaino]').click();return 1;})()`);
   await c.pausa(1200);
   const mutazioni=await c.val('(window.__pannelloOss.disconnect(),window.__pannello)');
   const elenco=mutazioni.filter(m=>m==='elenco').length,anteprime=mutazioni.filter(m=>m==='anteprima').length;
   if(elenco>1||anteprime)err.push(w+'×'+h+' · passando a Zaino l’elenco si scrive '+elenco+' volte e le anteprime nascoste si toccano '+anteprime+' volte (attesi al più 1 e 0)');
   await c.val(`document.getElementById('settingsClose').click()`);await wait(`document.getElementById('settingsModal').hidden`,'le Impostazioni chiuse');
  }
  A.deepEqual(err,[],'il pannello delle Impostazioni');
  console.log('✓ Impostazioni: la stessa carta al 90% per tutte le schede, a due misure di finestra; titoletti 17/700 neri senza maiuscolo e niente sotto i 13 px, dai token --car-*; passando a Zaino l’elenco si scrive al più una volta e le anteprime nascoste non si toccano');
 }finally{
  await c.invia('Emulation.clearDeviceMetricsOverride',{}).catch(()=>{});
  await c.impostazioniRimetti(imp).catch(e=>console.log('⚠️ ripristino: '+e.message));
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
