/* Disegni Annota portabili: la stessa geometria dei PDF, un solo foglio
 * trasparente. La scena rimane distinta dallo SVG e dal fallback PNG. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../fonti/annotazioni'));else root.AppuntiAnnotazioni=factory(root.PdfAnnotazioni);})(typeof window==='undefined'?this:window,function(M){
 'use strict';
 function valida(d){
  if(!d||d.versione!==1||![d.larghezza,d.altezza].every(n=>Number.isFinite(n)&&n>=100&&n<=3200))throw Error('Dimensioni del disegno non valide.');
  const segni=M.valida({versione:1,revisione:0,segni:d.segni}).segni;
  if(segni.some(s=>s.pagina!==1)||JSON.stringify(segni).length>4*1024*1024)throw Error('Scena del disegno non valida.');
  return {versione:1,larghezza:d.larghezza,altezza:d.altezza,segni};
 }
 function vuoto(){return {versione:1,larghezza:800,altezza:420,segni:[]};}
 /* Il disegno stretto ai suoi segni (prova a mano del 18 novembre): la tela su cui si disegna è
    grande quanto il foglio, ma la figura che nasce con «Applica» deve occupare solo l'ingombro dei
    tratti di quella sessione, o il suo riquadro è largo come la pagina e spinge giù il testo.
    Il margine attorno a ogni segno è quello dell'ingombro già usato per scegliere le figure
    (`inchiostro` in figure-ui.js); il lato minimo è quello che `valida` accetta.
    Rende la scena ritagliata (segni spostati, coordinate con l'asse y in su come i PDF) e il
    ritaglio: in unità della tela (`x`, `y` dall'alto) e in frazioni della tela (`l`, `t`, `r`, `b`). */
 function ritaglia(d){
  d=valida(d);if(!d.segni.length)return {scena:d,ritaglio:{x:0,y:0,larghezza:d.larghezza,altezza:d.altezza,l:0,t:0,r:1,b:1}};
  const lim=d.segni.map(s=>{const r=M.limiti(s),p=s.spessore/2+2;return {l:r.x-p,r:r.x+r.w+p,b:r.y-p,t:r.y+r.h+p};});
  let L=Math.max(0,Math.min(...lim.map(r=>r.l))),R=Math.min(d.larghezza,Math.max(...lim.map(r=>r.r)));
  let B=Math.max(0,Math.min(...lim.map(r=>r.b))),T=Math.min(d.altezza,Math.max(...lim.map(r=>r.t)));
  const allarga=(a,z,max)=>{if(z-a>=100)return [a,z];const da=Math.max(0,Math.min((a+z)/2-50,max-100));return [da,da+100];};
  [L,R]=allarga(L,R,d.larghezza);[B,T]=allarga(B,T,d.altezza);
  // Interi: le dimensioni della tela finiscono nel Markdown e nello SVG.
  L=Math.floor(L);B=Math.floor(B);R=Math.ceil(R);T=Math.ceil(T);
  const scena=valida({versione:1,larghezza:R-L,altezza:T-B,segni:d.segni.map(s=>M.sposta(s,-L,-B))});
  return {scena,ritaglio:{x:L,y:d.altezza-T,larghezza:R-L,altezza:T-B,l:L/d.larghezza,t:1-T/d.altezza,r:R/d.larghezza,b:1-B/d.altezza}};
 }
 /* Il contrario, per «Modifica disegno» sul foglio: la scena di una figura torna sulla tela grande
    quanto il foglio, nel punto (x, y dall'alto, in unità della tela) dove sta la figura. */
 function allarga(d,larghezza,altezza,x,y){
  d=valida(d);return valida({versione:1,larghezza,altezza,segni:d.segni.map(s=>M.sposta(s,x,altezza-y-d.altezza))});
 }
 function viewport(d){const {larghezza:width,altezza:height}=valida(d);return {width,height,transform:[1,0,0,-1,0,height],convertToPdfPoint:(x,y)=>[x,height-y],convertToViewportPoint:(x,y)=>[x,height-y]};}
 return {valida,vuoto,viewport,ritaglia,allarga};
});
