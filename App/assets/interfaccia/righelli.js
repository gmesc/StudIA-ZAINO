/* I RIGHELLI ESTERNI della slide in TUNING e le linee guida dello stile (richiesta dell'utente del 18 novembre 2026).
 *
 * Come nei programmi di grafica: un righello in basso (x) e uno a sinistra (y), fuori dalla slide, e dove si
 * incontrano il QUADRATINO in basso a sinistra. Il quadratino:
 *   - clic: l'origine passa dall'angolo in basso a sinistra (0,0) al centro della slide, e viceversa;
 *   - clic destro: un menu con la misura della slide in pixel (1280×720, 1920×1080, 3840×2160) e il passo delle tacche;
 *   - clic e trascina: l'origine in un punto qualunque (si aggancia a centro, angoli e bordi degli oggetti);
 *   - doppio clic: l'origine torna a 0,0.
 * Le linee guida si tirano fuori dai righelli (da quello in basso le orizzontali, da quello a sinistra le verticali,
 * come in Inkscape e Illustrator), si spostano trascinandole, si cancellano col doppio clic o riportandole fuori
 * dalla slide. Mentre si trascina, il valore è scritto accanto al puntatore e la linea si aggancia ai bordi e ai centri
 * degli oggetti (linea piena) o, altrimenti, al passo delle tacche (tratteggiata). Sui righelli una fascia segna
 * dove sta l'oggetto selezionato, coi valori dei suoi bordi.
 *
 * L'asse y cresce verso l'ALTO (l'origine è in basso a sinistra). Le guide si salvano in percentuale della slide
 * (PresentaModello.guide), quindi non dipendono dalla misura scelta qui, che serve solo a leggere i valori.
 *
 * La parte che si sbaglia è pura e si prova in Node (test/righelli.js); il disegno è sotto, nel browser. */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.ZainoRighelli=f();}(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const RISOLUZIONI=[[1280,720],[1920,1080],[3840,2160]],PASSI=[1,5,10,50],SPESSORE=20;
 const tondo=n=>Math.round(n*100)/100;
 /* Lo stato dei righelli: misura della slide, passo delle tacche, origine. L'origine libera è in percentuale della
    slide (x da sinistra, y dall'alto, come i riquadri), così resta nello stesso punto se si cambia la misura. */
 function stato(v={}){
  const r=RISOLUZIONI.find(([w,h])=>w===v.risoluzione?.[0]&&h===v.risoluzione?.[1])||RISOLUZIONI[1],o=v.origine||{};
  const origine=o.modo==='centro'?{modo:'centro'}:o.modo==='libera'&&Number.isFinite(o.x)&&Number.isFinite(o.y)?{modo:'libera',x:tondo(o.x),y:tondo(o.y)}:{modo:'angolo'};
  return {risoluzione:[...r],passo:PASSI.includes(v.passo)?v.passo:10,origine};
 }
 // Dove sta l'origine, in pixel della slide contati dall'angolo in basso a sinistra.
 function origine(st){const [W,H]=st.risoluzione,o=st.origine;return o.modo==='centro'?{x:W/2,y:H/2}:o.modo==='libera'?{x:o.x/100*W,y:(100-o.y)/100*H}:{x:0,y:0};}
 // Da percentuale della slide (come i riquadri: y dall'alto) a valore del righello, e ritorno.
 function valore(asse,perc,st){const [W,H]=st.risoluzione,o=origine(st);return asse==='x'?perc/100*W-o.x:(100-perc)/100*H-o.y;}
 function percentuale(asse,v,st){const [W,H]=st.risoluzione,o=origine(st);return asse==='x'?(v+o.x)/W*100:100-(v+o.y)/H*100;}
 function alterna(st){return stato({...st,origine:st.origine.modo==='centro'?{modo:'angolo'}:{modo:'centro'}});}
 function azzera(st){return stato({...st,origine:{modo:'angolo'}});}
 // L'origine trascinata: sull'angolo in basso a sinistra o sul centro torna a essere quella col nome.
 function sposta(st,p){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y))throw Error('Origine non valida.');
  const vicino=(a,b)=>Math.abs(a-b)<.01;
  return stato({...st,origine:vicino(p.x,0)&&vicino(p.y,100)?{modo:'angolo'}:vicino(p.x,50)&&vicino(p.y,50)?{modo:'centro'}:{modo:'libera',x:p.x,y:p.y}});
 }
 /* Le TACCHE di un righello lungo `estensione` px a schermo, dove la slide comincia a `inizio` px ed è lunga
    `lunghezza` px. Le tacche cadono su multipli del passo: le fini almeno a 6 px l'una dall'altra, le grandi (con
    il numero) almeno a 64 px, e una grande è sempre anche una fine. */
 function tacche({asse,inizio,lunghezza,estensione,st}){
  const dim=asse==='x'?st.risoluzione[0]:st.risoluzione[1],scala=lunghezza/dim;if(!(scala>0)||!(estensione>0))return [];
  let fine=st.passo;for(let k=st.passo;;k*=10){const m=[1,2,5].find(m=>k*m*scala>=6);if(m){fine=k*m;break;}}
  let n=1;for(let k=1;;k*=10){const m=[1,2,5].find(m=>k*m*fine*scala>=64);if(m){n=k*m;break;}}
  const v0=valore(asse,(0-inizio)/lunghezza*100,st),v1=valore(asse,(estensione-inizio)/lunghezza*100,st),lo=Math.min(v0,v1),hi=Math.max(v0,v1),out=[];
  for(let i=Math.ceil(lo/fine-1e-9);i*fine<=hi+1e-9;i++){const v=i*fine;out.push({pos:inizio+percentuale(asse,v,st)/100*lunghezza,valore:v,maggiore:i%n===0});}
  return out;
 }
 // Un numero del righello: intero, col segno meno tipografico.
 function etichetta(v){const r=Math.round(v);return (r<0?'−':'')+Math.abs(r);}
 // I punti a cui una guida o l'origine si agganciano: i bordi e il centro di ogni oggetto, per asse.
 function riferimenti(boxes){const r={x:[],y:[]};for(const b of boxes||[])if(b){r.x.push(b.x,b.x+b.width/2,b.x+b.width);r.y.push(b.y,b.y+b.height/2,b.y+b.height);}return r;}
 /* Dove cade una guida (o l'origine) lasciata a `perc`: sul riferimento più vicino entro `soglia` (in percentuale) —
    i bordi e il centro della slide, i bordi e i centri degli oggetti — altrimenti sul multiplo del passo. */
 function aggancia(asse,perc,st,{riferimenti:rif=[],soglia=0}={}){
  if(!Number.isFinite(perc))throw Error('Posizione non valida.');
  let meglio=null;for(const r of [0,50,100,...rif]){const d=Math.abs(r-perc);if(d<=soglia&&(!meglio||d<meglio.d))meglio={d,r};}
  if(meglio)return {perc:tondo(meglio.r),agganciato:true};
  return {perc:tondo(percentuale(asse,Math.round(valore(asse,perc,st)/st.passo)*st.passo,st)),agganciato:false};
 }
 // I valori dei bordi di un oggetto sui due righelli (y: prima il bordo basso, poi quello alto).
 function misure(box,st){return {x:[valore('x',box.x,st),valore('x',box.x+box.width,st)],y:[valore('y',box.y+box.height,st),valore('y',box.y,st)]};}
 // Le guide dopo un gesto: aggiunta, spostata (i), tolta (i). Fuori dalla slide una guida si toglie.
 function conGuida(g,asse,perc,i=-1){const n={x:[...(g?.x||[])],y:[...(g?.y||[])]};if(i>=0)n[asse].splice(i,1);if(Number.isFinite(perc)&&perc>=0&&perc<=100)n[asse].push(tondo(perc));return n;}
 const api={RISOLUZIONI,PASSI,SPESSORE,stato,origine,valore,percentuale,alterna,azzera,sposta,tacche,etichetta,riferimenti,aggancia,misure,conGuida};
 if(typeof document==='undefined')return api;

 /* ---- Nel browser ------------------------------------------------------------------------------------------------ */
 const E=(t,txt,cls)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
 /* host: l'elemento (position:relative) dove stanno la slide e i righelli. rettangolo(): la slide in px rispetto a
    host. leggi()/scrivi(g): le guide dello stile. selezione(): il riquadro dell'oggetto selezionato o null. oggetti():
    i riquadri della slide. Restituisce aggiorna() (da chiamare quando la slide si sposta o cambia) e lo stato. */
 function crea({host,rettangolo,leggi,scrivi,selezione=()=>null,oggetti=()=>[],magnetiche=()=>true}){
  let st=stato(),gesto=null,sopra=null;const R=SPESSORE;
  const righello=asse=>{const c=E('canvas',null,'zaino-righello');c.dataset.asse=asse;c.title='Linee guida: trascinale fuori dai righelli, doppio clic per cancellarle.';c.setAttribute('role','img');return c;};
  const rx=righello('x'),ry=righello('y'),angolo=E('button',null,'zaino-righelli-angolo'),strato=E('div',null,'zaino-guide'),velo=E('div',null,'zaino-righelli-velo'),cartello=E('span',null,'zaino-guida-valore'),croce=E('i',null,'zaino-origine');
  angolo.type='button';angolo.setAttribute('aria-label','Origine dei righelli');angolo.setAttribute('aria-haspopup','menu');angolo.setAttribute('aria-keyshortcuts','Shift+F10');
  rx.setAttribute('aria-label','Righello orizzontale: trascina verso l’alto per una linea guida orizzontale');ry.setAttribute('aria-label','Righello verticale: trascina verso destra per una linea guida verticale');
  croce.setAttribute('aria-hidden','true');velo.hidden=true;cartello.hidden=true;strato.append(croce);host.append(strato,rx,ry,angolo,velo,cartello);
  const colori=()=>{const s=getComputedStyle(host),v=k=>s.getPropertyValue(k).trim();return {fondo:v('--panel')||'#fff',segno:v('--muted')||'#666',testo:v('--ink')||'#000',filo:v('--line')||'#ccc',accento:v('--teal-strong')||'#0f766e',font:'10px '+s.fontFamily};};
  function disegnaRighello(c,asse,r,col){
   const lungo=asse==='x'?host.clientWidth-R:host.clientHeight-R,dpr=devicePixelRatio||1;if(lungo<=0)return;
   const w=asse==='x'?lungo:R,h=asse==='x'?R:lungo;c.style.width=w+'px';c.style.height=h+'px';c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);
   const g=c.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.fillStyle=col.fondo;g.fillRect(0,0,w,h);g.font=col.font;g.textBaseline='middle';
   const inizio=asse==='x'?r.left-R:r.top,lunghezza=asse==='x'?r.width:r.height;
   // La slide sul righello: un fondo appena diverso fra i suoi bordi.
   g.fillStyle=col.filo;g.globalAlpha=.35;if(asse==='x')g.fillRect(inizio,0,lunghezza,h);else g.fillRect(0,inizio,w,lunghezza);g.globalAlpha=1;
   // L'oggetto selezionato: una fascia d'accento e i valori dei suoi bordi.
   const box=selezione();if(box){const p0=asse==='x'?box.x:box.y,p1=asse==='x'?box.x+box.width:box.y+box.height,s0=inizio+p0/100*lunghezza,s1=inizio+p1/100*lunghezza;g.fillStyle=col.accento;g.globalAlpha=.22;if(asse==='x')g.fillRect(s0,0,s1-s0,h);else g.fillRect(0,s0,w,s1-s0);g.globalAlpha=1;}
   g.strokeStyle=col.segno;g.fillStyle=col.segno;g.lineWidth=1;g.beginPath();
   for(const t of tacche({asse,inizio,lunghezza,estensione:lungo,st})){const x=Math.round(t.pos)+.5,l=t.maggiore?R:R*.3;if(asse==='x'){g.moveTo(x,0);g.lineTo(x,l);}else{g.moveTo(R,x);g.lineTo(R-l,x);}
    if(t.maggiore){const n=etichetta(t.valore);if(asse==='x')g.fillText(n,x+3,R*.62);else{g.save();g.translate(R*.42,x-3);g.rotate(-Math.PI/2);g.fillText(n,0,0);g.restore();}}}
   g.stroke();
   // Il bordo verso la slide.
   g.strokeStyle=col.filo;g.beginPath();if(asse==='x'){g.moveTo(0,.5);g.lineTo(w,.5);}else{g.moveTo(w-.5,0);g.lineTo(w-.5,h);}g.stroke();
   // I bordi dell'oggetto selezionato e il puntatore: tacca d'accento col valore.
   const segna=(perc,forte)=>{const s=inizio+perc/100*lunghezza,v=etichetta(valore(asse,perc,st));g.strokeStyle=col.accento;g.fillStyle=col.accento;g.lineWidth=forte?2:1;g.beginPath();if(asse==='x'){g.moveTo(s,0);g.lineTo(s,R);}else{g.moveTo(0,s);g.lineTo(R,s);}g.stroke();g.lineWidth=1;g.font='600 '+col.font;
    const larga=g.measureText(v).width+6;if(asse==='x'){g.fillStyle=col.fondo;g.fillRect(s+2,1,larga,R-2);g.fillStyle=col.accento;g.fillText(v,s+5,R*.55);}else{g.save();g.translate(R*.5,s-2);g.rotate(-Math.PI/2);g.fillStyle=col.fondo;g.fillRect(0,-R*.5+1,larga,R-2);g.fillStyle=col.accento;g.fillText(v,3,0);g.restore();}g.font=col.font;};
   if(box){if(asse==='x'){segna(box.x);segna(box.x+box.width);}else{segna(box.y+box.height);segna(box.y);}}
   if(sopra?.asse===asse)segna(sopra.perc,true);
  }
  function disegnaGuide(r){
   for(const e of strato.querySelectorAll('.zaino-guida'))e.remove();Object.assign(strato.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
   const g=leggi()||{x:[],y:[]};
   for(const asse of ['x','y'])(g[asse]||[]).forEach((perc,i)=>{const l=E('i',null,'zaino-guida');l.dataset.asse=asse;l.dataset.indice=String(i);l.style[asse==='x'?'left':'top']=perc+'%';l.title=(asse==='x'?'Linea guida verticale · x ':'Linea guida orizzontale · y ')+etichetta(valore(asse,perc,st))+' px · trascina per spostarla, doppio clic per cancellarla';strato.append(l);});
   const o=origine(st),[W,H]=st.risoluzione;croce.style.left=o.x/W*100+'%';croce.style.top=(100-o.y/H*100)+'%';
   angolo.title='Quadratino: origine (clic destro: misura e passo). '+(st.origine.modo==='angolo'?'in basso a sinistra (0,0)':st.origine.modo==='centro'?'al centro della slide':'personale')+' · slide '+W+'×'+H+' px, tacche ogni '+st.passo+' px\nClic: origine al centro o in basso a sinistra · trascina: sposta l’origine · doppio clic: 0,0 · clic destro: misura e passo';
   angolo.dataset.origine=st.origine.modo;
  }
  // Durante un trascinamento le linee non si rifanno: si perderebbe quella presa.
  function aggiorna(){const r=rettangolo();if(!r||!(r.width>0))return;const col=colori();disegnaRighello(rx,'x',r,col);disegnaRighello(ry,'y',r,col);if(!gesto?.mosso)disegnaGuide(r);}
  // Dal puntatore alla percentuale della slide, su un asse.
  const perc=(asse,e)=>{const h=host.getBoundingClientRect(),r=rettangolo();return asse==='x'?(e.clientX-h.left-r.left)/r.width*100:(e.clientY-h.top-r.top)/r.height*100;};
  const soglia=asse=>{const r=rettangolo();return 6/(asse==='x'?r.width:r.height)*100;};
  function mostraCartello(e,testo){const h=host.getBoundingClientRect();cartello.textContent=testo;cartello.hidden=false;cartello.style.left=Math.min(e.clientX-h.left+12,host.clientWidth-cartello.offsetWidth-4)+'px';cartello.style.top=Math.max(4,e.clientY-h.top-26)+'px';}
  /* ⚠️ La cattura del puntatore resta sull'elemento preso (il righello, la linea, il quadratino), così un clic senza
     movimento resta un clic su quell'elemento (il doppio clic su una linea, il clic sul quadratino). Ma la cattura da
     sola non basta: l'anteprima è l'iframe di un altro processo, e i movimenti col tasto premuto sopra di lei vanno a
     lei (visto con la prova del 18 novembre 2026: dopo pointerdown, niente pointermove né pointerup). Per questo il
     VELO copre l'iframe fin dalla pressione, e si toglie al rilascio. */
  function inizia(e,g){e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);gesto={...g,id:e.pointerId,x0:e.clientX,y0:e.clientY,mosso:false};velo.hidden=false;velo.dataset.gesto=g.tipo==='guida'?g.asse:'origine';}
  function muove(e){if(!gesto||e.pointerId!==gesto.id)return false;if(!gesto.mosso&&Math.hypot(e.clientX-gesto.x0,e.clientY-gesto.y0)<4)return false;gesto.mosso=true;return true;}
  function fine(){const ridisegna=gesto?.mosso;gesto=null;velo.hidden=true;cartello.hidden=true;if(ridisegna){strato.querySelector('.zaino-guida-nuova')?.remove();strato.querySelector('.zaino-origine-nuova')?.remove();aggiorna();}}
  // Una guida: tirata fuori da un righello (i = -1, linea nuova) o presa dalla slide (i = il suo indice, si sposta lei).
  function trascinaGuida(e){
   if(gesto?.tipo!=='guida'||!muove(e))return;
   const asse=gesto.asse,p=perc(asse,e),r=magnetiche()?aggancia(asse,p,st,{riferimenti:riferimenti(oggetti())[asse],soglia:soglia(asse)}):{perc:p,agganciato:false},dentro=p>=-.5&&p<=100.5;gesto.perc=dentro?Math.max(0,Math.min(100,r.perc)):NaN;
   let l=gesto.linea;if(!l){l=gesto.linea=E('i',null,'zaino-guida zaino-guida-nuova');l.dataset.asse=asse;strato.append(l);}
   l.classList.add('zaino-guida-presa');l.style.visibility=dentro?'':'hidden';l.dataset.agganciata=String(r.agganciato);l.style[asse==='x'?'left':'top']=gesto.perc+'%';
   mostraCartello(e,dentro?(asse==='x'?'x ':'y ')+etichetta(valore(asse,gesto.perc,st))+(r.agganciato?' · agganciata':''):(gesto.i>=0?'Lascia qui per cancellarla':'Fuori dalla slide'));
  }
  // Al rilascio conta il punto del rilascio, non l'ultimo movimento ricevuto.
  /* Il DOPPIO CLIC si riconosce qui, da due rilasci senza movimento entro 400 ms sullo stesso elemento: l'evento
     dblclick non arriva, perché alla seconda pressione il velo è già sopra (vedi `inizia`). */
  let ultimo=null;const doppio=chi=>{const ora=performance.now(),si=ultimo&&ultimo.chi===chi&&ora-ultimo.t<400;ultimo=si?null:{chi,t:ora};return si;};
  function lasciaGuida(e){if(gesto?.tipo!=='guida'||e.pointerId!==gesto.id)return;trascinaGuida(e);const {asse,i,perc:p,mosso}=gesto;fine();
   if(mosso){ultimo=null;scrivi(conGuida(leggi(),asse,p,i));}else if(i>=0&&doppio(asse+i))scrivi(conGuida(leggi(),asse,NaN,i));}
  for(const [c,asse]of [[rx,'y'],[ry,'x']]){
   c.addEventListener('pointerdown',e=>{if(e.button===0)inizia(e,{tipo:'guida',asse,i:-1});});
   c.addEventListener('pointermove',e=>{if(gesto)return trascinaGuida(e);const a=asse==='y'?'x':'y';sopra={asse:a,perc:perc(a,e)};aggiorna();});
   c.addEventListener('pointerleave',()=>{if(sopra){sopra=null;aggiorna();}});
   c.addEventListener('pointerup',lasciaGuida);c.addEventListener('pointercancel',fine);
  }
  strato.addEventListener('pointerdown',e=>{const l=e.target.closest('.zaino-guida:not(.zaino-guida-nuova)');if(!l||e.button!==0)return;inizia({preventDefault:()=>e.preventDefault(),currentTarget:l,pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY},{tipo:'guida',asse:l.dataset.asse,i:Number(l.dataset.indice),linea:l});});
  strato.addEventListener('pointermove',trascinaGuida);strato.addEventListener('pointerup',lasciaGuida);strato.addEventListener('pointercancel',fine);
  // Il quadratino: clic, doppio clic, trascina, clic destro.
  angolo.addEventListener('pointerdown',e=>{if(e.button===0)inizia(e,{tipo:'origine'});});
  function muoviOrigine(e){
   if(gesto?.tipo!=='origine'||!muove(e))return;
   const rif=riferimenti(oggetti()),p={x:aggancia('x',perc('x',e),st,{riferimenti:rif.x,soglia:soglia('x')}).perc,y:aggancia('y',perc('y',e),st,{riferimenti:rif.y,soglia:soglia('y')}).perc};gesto.punto=p;
   let c=strato.querySelector('.zaino-origine-nuova');if(!c){c=E('i',null,'zaino-origine zaino-origine-nuova');strato.append(c);}c.style.left=p.x+'%';c.style.top=p.y+'%';
   mostraCartello(e,'Origine · x '+etichetta(p.x/100*st.risoluzione[0])+' · y '+etichetta((100-p.y)/100*st.risoluzione[1]));
  }
  angolo.addEventListener('pointermove',muoviOrigine);
  angolo.addEventListener('pointerup',e=>{if(gesto?.tipo!=='origine'||e.pointerId!==gesto.id)return;muoviOrigine(e);const {mosso,punto}=gesto;fine();if(mosso&&punto){ultimo=null;st=sposta(st,punto);}else st=doppio('angolo')?azzera(st):alterna(st);aggiorna();});
  angolo.addEventListener('pointercancel',fine);
  // Da tastiera (Invio, Spazio) il quadratino alterna l'origine; il clic del mouse lo gestisce pointerup.
  angolo.addEventListener('click',e=>{if(e.detail)return;st=alterna(st);aggiorna();});
  // Il menu del clic destro: due tendine dell'app (si aprono nel menu a bolla di ZAINO, interfaccia/menu-bolla.js).
  let menu=null;
  function apriMenu(x,y){
   menu?.remove();menu=E('div',null,'popmenu presenta-menu zaino-righelli-menu tbar-ctl');menu.popover='auto';menu.setAttribute('role','dialog');menu.setAttribute('aria-label','Unità dei righelli');
   const scelta=(nome,valori,attuale,fn)=>{const l=E('label',null,'presenta-campo'),s=E('select');l.append(E('span',nome),s);s.setAttribute('aria-label',nome);for(const [v,t]of valori)s.add(new Option(t,v));s.value=attuale;s.onchange=()=>{fn(s.value);aggiorna();};return l;};
   menu.append(E('strong','Righelli · pixel','note-tabella-titoletto'),
    scelta('Misura della slide',RISOLUZIONI.map(([w,h])=>[w+'x'+h,w+'×'+h+' px']),st.risoluzione.join('x'),v=>{st=stato({...st,risoluzione:v.split('x').map(Number)});}),
    scelta('Passo delle tacche',PASSI.map(p=>[String(p),p+' px']),String(st.passo),v=>{st=stato({...st,passo:Number(v)});}));
   host.ownerDocument.body.append(menu);menu.showPopover();const b=menu.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(x,innerWidth-b.width-8))+'px';menu.style.top=Math.max(8,Math.min(y-b.height,innerHeight-b.height-8))+'px';
   angolo.setAttribute('aria-expanded','true');menu.addEventListener('toggle',e=>{if(e.newState==='closed'){angolo.setAttribute('aria-expanded','false');menu?.remove();menu=null;}});
   /* Il fuoco va al menu, non alla prima tendina (gesti 2: è un pannello per regolare, non per scrivere; la regola è in
      interfaccia/finestra.js). Un Tab porta alla prima tendina. Nell'ambiente di TUNING, dove finestra.js non c'è, il menu
      prende il fuoco da solo. */
   if(window.ZainoFinestra)ZainoFinestra.fuoco(menu);else{menu.tabIndex=-1;menu.style.outline='none';menu.focus({preventScroll:true});}
  }
  /* ⚠️ Il menu si apre al RILASCIO del tasto destro: aperto alla pressione (quando arriva contextmenu su macOS), il
     rilascio fuori dal menu appena nato lo richiudeva subito (chiusura automatica dei popover, vista nella prova). */
  let destro=null;
  angolo.addEventListener('pointerdown',e=>{if(e.button===2)destro={apri:false};});
  angolo.addEventListener('contextmenu',e=>{e.preventDefault();if(destro)destro.apri=true;else apriMenu(e.clientX,e.clientY);});
  angolo.addEventListener('pointerup',e=>{if(e.button!==2||!destro)return;const {apri}=destro;destro=null;if(apri)apriMenu(e.clientX,e.clientY);});
  angolo.addEventListener('keydown',e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();const r=angolo.getBoundingClientRect();apriMenu(r.right,r.top);}});
  const osservatore=new ResizeObserver(aggiorna);osservatore.observe(host);
  return {aggiorna,chiudi:()=>osservatore.disconnect(),get stato(){return st;},set stato(v){st=stato(v);aggiorna();}};
 }
 return Object.assign(api,{crea});
}));
