/* Demo pure: l’editor lavora su queste copie, mai sui materiali dello zaino. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('../presentazioni/modello'),require('./stili'));else root.ZainoTuningDemoModello=factory(root.PresentaModello,root.ZainoStili);})(globalThis,function(M,S){
 'use strict';
 function presentazione(p){
  let d=M.crea('00000000-0000-4000-8000-000000000001','Demo · '+p.nome),n=0,id=()=> 'demo-'+(++n);
  /* La navbar si prova su UN giro (richiesta dell'utente del 18 novembre 2026): una slide principale e due di
     approfondimento, che Indietro e Avanti percorrono in tondo (`vicina`). Le slide restano 3×3. */
  d.stacks=(p.tipo==='navbar'?['La foresta']:['La foresta','Le piante','Gli animali']).map((nome,h)=>({id:id(),slides:[nome,'Osserviamo da vicino','Colleghiamo le idee'].map((titolo,v)=>{
   const s=M.slide(id);s.title=v?nome+' · '+titolo:titolo;
   s.blocks=[{id:id(),type:'title',slot:'title',markdown:s.title,style:{box:{x:8,y:12,width:84,height:18},fontSize:54,color:'#0f766e'}},{id:id(),type:'text',slot:'body',markdown:['Ogni elemento della foresta è collegato agli altri.  \nLe radici degli alberi trattengono il terreno.','La luce attraversa la chioma degli alberi.  \nNel sottobosco le felci crescono all’ombra, dove il terreno conserva più a lungo l’acqua.','Osserva le tracce sulla corteccia.  \nQuale animale è passato di qui?  \nConfronta le tue ipotesi con quelle del gruppo.'][v],style:{box:{x:8,y:36,width:84,height:42},fontSize:32,color:'#20242b'}},navbarDemo(p,id)];
   // Nella demo della navbar si vedono solo lo sfondo e la navbar (18 novembre 2026): i suoi step prendono il nome dal titolo della slide, non dal blocco.
   if(p.tipo==='navbar')s.blocks=s.blocks.filter(b=>b.type==='navbar');return s;
  })}));
  if(p.tipo==='slide')d=M.applica(d,{tipo:'stilePresentazione',slideId:d.stacks[0].slides[0].id,tema:{...p.stile,nome:p.nome},community:true,tutte:true});
  else for(const pos of M.posizioni(d))pos.slide.blocks=pos.slide.blocks.map(b=>b.type==='navbar'?S.bloccoNavbar(b,p.stile):b);
  d.schemaVersion=M.versione(d);return M.esigi(d);
 }
 /* La navbar della demo sta AL CENTRO della slide (richiesta dell'utente del 18 novembre 2026: «metti la navbar al
    centro dello schermo con lo sfondo visibile a schermo intero»), larga se orizzontale e alta se verticale. Il
    riquadro non fa parte dello stile (ZainoStili.navbar non lo legge): è solo dove la demo la mostra. */
 function boxNavbar(orientamento){return orientamento==='vertical'?{x:38,y:20,width:24,height:60}:{x:4,y:42,width:92,height:16};}
 function navbarDemo(p,id){const b={...M.modelloComune('navbar'),id:id()};if(p.tipo==='navbar')b.style={...b.style,box:boxNavbar(p.stile?.orientation)};return b;}
 /* La slide che COPRE l'area (come uno sfondo «Riempi»): 16:9, centrata, tagliata ai lati che avanzano. */
 function copertura(area){
  if(!area||!(area.larghezza>0)||!(area.altezza>0))return null;
  const larghezza=Math.max(area.larghezza,area.altezza*16/9),altezza=larghezza*9/16,t=v=>Math.round(v*10)/10;
  return {larghezza:t(larghezza),altezza:t(altezza),sinistra:t((area.larghezza-larghezza)/2),sopra:t((area.altezza-altezza)/2)};
 }
 function mappa(){return {nodi:[
  {id:'foresta',testo:'La foresta'},{id:'piante',testo:'Piante'},{id:'animali',testo:'Animali'},
  {id:'alberi',testo:'Alberi',immagine:{id:'albero',w:180,h:120}},{id:'fiori',testo:'Fiori'},
  {id:'uccelli',testo:'Uccelli',immagine:{id:'uccello',w:180,h:120}},{id:'insetti',testo:'Insetti'}
 ],archi:[{da:'foresta',a:'piante',rel:'comprende'},{da:'foresta',a:'animali',rel:''},{da:'piante',a:'alberi',rel:'come'},{da:'piante',a:'fiori',rel:''},{da:'animali',a:'uccelli',rel:'come'},{da:'animali',a:'insetti',rel:''}]};}
 function estrai(p,d,s){return {...M.copia(p),stile:p.tipo==='slide'?S.slideCompleta(d,s):S.navbar(s.blocks.find(b=>b.type==='navbar'))};}
 /* Indietro e Avanti della demo della navbar: la slide prima o dopo, nell'ordine della presentazione, e dall'ultima
    si torna alla prima (un giro). Una slide che non c'è più riparte dalla prima. */
 function vicina(d,slideId,passo){
  const ids=M.posizioni(d).map(p=>p.slide.id);if(!ids.length)throw Error('Presentazione senza slide.');
  const i=ids.indexOf(slideId);if(i<0)return ids[0];return ids[((i+passo)%ids.length+ids.length)%ids.length];
 }
 /* Il RITAGLIO della sola navbar (richiesta dell'utente del 18 novembre 2026: «solo l'anteprima della navbar senza
    tutto il resto della slide»). L'anteprima resta la slide vera, 16:9, ingrandita e spostata in modo che nell'area
    si veda solo il riquadro della navbar più un margine; il resto lo taglia `taglio` (un clip-path inset). Con
    tutta la slide come riquadro e margine 0 è l'anteprima di una slide adattata all'area, centrata.
    box: il riquadro della navbar in % della slide; area: {larghezza, altezza} in px dove mostrarla; margine in %
    della larghezza della slide (in altezza lo stesso spazio vero). L'ingrandimento ha un tetto: una navbar
    minuscola non diventa una macchia di pixel. Area vuota (nascosta): null. */
 function ritaglio(box,area,{margine=2,tetto=3}={}){
  const n=v=>typeof v==='number'&&Number.isFinite(v);
  if(!box||!['x','y','width','height'].every(k=>n(box[k]))||box.width<=0||box.height<=0)throw Error('Riquadro da ritagliare non valido.');
  if(!area||!(area.larghezza>0)||!(area.altezza>0))return null;
  const my=margine*16/9,x=Math.max(0,box.x-margine),y=Math.max(0,box.y-my),x2=Math.min(100,box.x+box.width+margine),y2=Math.min(100,box.y+box.height+my),rw=x2-x,rh=y2-y;
  const larghezza=Math.min(area.larghezza*100/rw,area.altezza*100*16/(9*rh),area.larghezza*tetto),altezza=larghezza*9/16;
  const px={x:x/100*larghezza,y:y/100*altezza,w:rw/100*larghezza,h:rh/100*altezza},t=v=>Math.round(v*10)/10;
  return {larghezza:t(larghezza),altezza:t(altezza),sinistra:t((area.larghezza-px.w)/2-px.x),sopra:t((area.altezza-px.h)/2-px.y),
   taglio:{alto:t(px.y),destra:t(larghezza-px.x-px.w),basso:t(altezza-px.y-px.h),sinistra:t(px.x)}};
 }
 return {presentazione,mappa,estrai,vicina,ritaglio,boxNavbar,copertura};
});
