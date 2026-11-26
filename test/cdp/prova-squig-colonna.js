'use strict';
/* Le finestre Squig e Drawably mostrano la galleria in UNA colonna, un componente per riga, con spazio per
   l'anteprima, e niente esce dalla sua sezione (decisione dell'utente, 17 novembre 2026: «le anteprime degli
   item fuoriescono dalla sezione e sconfinano nell'area dei setting»).
   Si MISURA: per ogni scheda il rettangolo deve stare dentro l'elenco (la parte senza barra di scorrimento) e a
   sinistra dell'area delle proprietà; la miniatura dentro la sua scheda e l'immagine dentro la miniatura; il
   nome tutto dentro la scheda (nessun testo tagliato da overflow:hidden); l'elenco senza scorrimento in
   orizzontale; le schede tutte sulla stessa colonna, ognuna sotto la precedente.
   Lo si fa a sette larghezze di finestra — larga (1920), 1280, 900, e le soglie delle @media del foglio (760 e 560, qui e un
   pixel sopra) — in tutte e due le finestre, con tutto il catalogo, col componente dal nome più lungo e col più largo.
   Più le rifiniture del 17 novembre 2026 (a 1280 px, in tutte e due le finestre): comandi in alto a destra di SOLA ICONA
   col verde al passaggio; nome della finestra in alto a sinistra; colonna della galleria stretta e anteprima larga;
   titoli corti dei campi; opzioni su una riga (Larghezza·Altezza / Tratto e testo·Contorno·Carta /
   Spessore·Irregolarità·Ridisegna); unità «px» dentro i campi (quelli della finestra delle tabelle); colori dalla
   palette Tailwind, senza il selettore del browser; l'anteprima che si allunga con lo spazio recuperato.
   ⚠️ Le schede si guardano DOPO aver dato un giro al layout: le miniature sono SVG dentro un pulsante, e la loro
   misura si sistema un fotogramma dopo l'inserimento. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function aspetta(e){for(let i=0;i<200;i++){if(await c.val(e))return;await c.pausa(80);}throw Error('Attesa: '+e);}
const fotogramma=()=>c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');
const FINESTRE=[{nome:'Squig',apri:'ZainoSquigUI.apri()',radice:'.squig-dialog:not(.drawably-dialog)',catalogo:'ZainoSquigCatalogo'},{nome:'Drawably',apri:'ZainoDrawablyUI.apri()',radice:'.drawably-dialog',catalogo:'ZainoDrawablyCatalogo'}];
const LARGHEZZE=(process.env.LARGHEZZE||'1920,1280,900,761,760,561,560').split(',').map(Number);
const MISURA=radice=>`(()=>{
 const d=document.querySelector(${q(radice)}+'[open]'),el=d.querySelector('.squig-elenco'),pr=d.querySelector('.squig-proprieta'),sc=[...d.querySelectorAll('.squig-scelta')],er=el.getBoundingClientRect(),pg=pr.getBoundingClientRect(),dr=d.getBoundingClientRect(),err=[];
 const dentro=(r,o,tol=.6)=>r.left>=o.left-tol&&r.right<=o.right+tol&&r.top>=o.top-tol&&r.bottom<=o.bottom+tol;
 const contenuto={left:er.left,right:er.left+el.clientWidth};
 if(!sc.length)err.push('nessuna scheda');
 if(el.scrollWidth>el.clientWidth+1)err.push('l’elenco scorre in orizzontale: '+el.scrollWidth+' su '+el.clientWidth);
 if(er.right>pg.left+.6&&getComputedStyle(d.querySelector('.squig-corpo')).display==='grid')err.push('l’elenco entra nell’area delle proprietà');
 if(dr.right>innerWidth+.5||dr.left<-.5)err.push('la finestra esce dallo schermo');
 const colonne=new Set(),tops=[];
 for(const s of sc){const r=s.getBoundingClientRect(),n=(s.textContent||'').trim().slice(0,28);colonne.add(Math.round(r.left));tops.push(r.top);
  if(r.left<contenuto.left-.6||r.right>contenuto.right+.6)err.push('«'+n+'» esce dall’elenco: '+Math.round(r.left)+'–'+Math.round(r.right)+' contro '+Math.round(contenuto.left)+'–'+Math.round(contenuto.right));
  if(getComputedStyle(d.querySelector('.squig-corpo')).display==='grid'&&r.right>pg.left+.6)err.push('«'+n+'» sconfina nell’area delle proprietà');
  const m=s.querySelector('.squig-miniatura'),mr=m.getBoundingClientRect(),sv=m.querySelector('svg'),sr=sv?sv.getBoundingClientRect():null;
  if(!dentro(mr,r))err.push('la miniatura di «'+n+'» esce dalla sua scheda: '+[mr.left,mr.top,mr.right,mr.bottom].map(Math.round)+' contro '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  if(sr&&!dentro(sr,mr))err.push('l’immagine di «'+n+'» esce dalla miniatura');
  if(s.scrollWidth>s.clientWidth+1||s.scrollHeight>s.clientHeight+1)err.push('il contenuto di «'+n+'» è più grande della scheda: '+s.scrollWidth+'×'+s.scrollHeight+' su '+s.clientWidth+'×'+s.clientHeight);
  const t=[...s.childNodes].find(x=>x.nodeType===3&&x.textContent.trim());if(t){const g=document.createRange();g.selectNodeContents(t);const tr=g.getBoundingClientRect();if(!dentro(tr,r,1))err.push('il nome di «'+n+'» è tagliato: '+[tr.left,tr.top,tr.right,tr.bottom].map(Math.round)+' contro '+[r.left,r.top,r.right,r.bottom].map(Math.round));}
 }
 const righe=tops.every((t,i)=>!i||t>tops[i-1]+1);
 return {err,schede:sc.length,colonne:colonne.size,righe,miniatura:sc.length?Math.round(sc[0].querySelector('.squig-miniatura').getBoundingClientRect().height):0,miniaturaL:sc.length?Math.round(sc[0].querySelector('.squig-miniatura').getBoundingClientRect().width):0,scheda:sc.length?Math.round(sc[0].getBoundingClientRect().height):0,elenco:Math.round(el.clientWidth)};})()`;
// L'anteprima grande, nell'area delle impostazioni: per OGNI componente del catalogo il disegno sta dentro la sua
// finestra (200 px) e non scende sui campi. Prima Card (Squig) era un SVG di 369 px dentro 200: usciva dal riquadro.
const OPZIONI=(radice,drawably)=>`(async()=>{
 const d=document.querySelector(${q(radice)}+'[open]'),err=[],r=e=>e.getBoundingClientRect(),testi=[...d.querySelectorAll('.squig-campi label>span:first-child')].map(e=>e.textContent.trim());
 const tinta=(prop,v)=>{const i=document.createElement('i');i.style[prop]=v;document.body.append(i);const x=getComputedStyle(i)[prop==='background'?'backgroundColor':'color'];i.remove();return x;};
 // 1. Comandi in alto a destra: sola icona, nome accessibile e tooltip, verde al passaggio.
 const bt=[...d.querySelectorAll(':scope > .tbar button')];
 if(bt.length!==2)err.push('i comandi in alto sono '+bt.length+', non 2');
 const nomi=bt.map(b=>b.getAttribute('aria-label'));if(JSON.stringify(nomi)!==JSON.stringify(['Annulla','Inserisci componente']))err.push('nomi accessibili: '+JSON.stringify(nomi));
 for(const b of bt){if(b.textContent.trim())err.push('«'+b.getAttribute('aria-label')+'» ha ancora testo: '+b.textContent.trim());if(!b.querySelector('svg.ui-icon'))err.push('«'+b.getAttribute('aria-label')+'» non ha l’icona');if(b.title!==b.getAttribute('aria-label'))err.push('tooltip di «'+b.getAttribute('aria-label')+'»: '+b.title);}
 // 2. Il nome della finestra sta in alto a sinistra.
 const t=d.querySelector(':scope > .tbar > strong'),dr=r(d);if(!t||r(t).left-dr.left>60||r(t).top-dr.top>60)err.push('il nome della finestra non è in alto a sinistra');
 // 3. Colonna della galleria stretta, anteprima larga.
 const el=d.querySelector('.squig-elenco'),an=d.querySelector('.squig-anteprima');
 if(el.clientWidth>300)err.push('la colonna della galleria è larga '+el.clientWidth+' px (al più 300)');if(r(an).width<600)err.push('l’anteprima è larga solo '+Math.round(r(an).width)+' px');
 // 4. Titoli corti.
 for(const vecchio of testi.filter(x=>/del componente|Colore del|Colore della|del tratto|Nuovo tratto/i.test(x)))err.push('titolo lungo rimasto: «'+vecchio+'»');
 const attesi=${drawably}?['Larghezza','Altezza','Variante','Tratto e testo','Contorno','Carta','Spessore','Irregolarità']:['Larghezza','Altezza'];
 for(const n of attesi)if(!testi.includes(n))err.push('manca il titolo «'+n+'»: '+JSON.stringify(testi));
 // 5. Righe: stessa riga = stesso bordo alto dei CAMPI (e stesso basso).
 const campo=n=>[...d.querySelectorAll('.squig-campi label')].find(l=>l.firstElementChild.textContent.trim()===n);
 const campi=l=>l?(l.querySelector('input,select,button,.tbtn')||l):null;
 const riga=(...nn)=>{const t=nn.map(n=>{const l=campi(campo(n));return l?Math.round(r(l).bottom):null;});if(t.includes(null)||new Set(t).size!==1)err.push('«'+nn.join('», «')+'» non stanno sulla stessa riga: '+JSON.stringify(t));};
 try{riga('Larghezza','Altezza');
 if(${drawably}){riga('Tratto e testo','Contorno','Variante','Carta');
  // La variante sta DOPO «Contorno» e prima di «Carta»; il testo è la prima riga, senza titolo, con un segnaposto grigio.
  const x=n=>r(campo(n)).left;if(!(x('Tratto e testo')<x('Contorno')&&x('Contorno')<x('Variante')&&x('Variante')<x('Carta')))err.push('ordine dei campi colore: '+['Tratto e testo','Contorno','Variante','Carta'].map(x).map(Math.round));
  const ti=d.querySelector('.squig-campi [aria-label="Testo"]');
  if(!ti)err.push('manca il campo Testo');else{if(ti.placeholder!=='Scrivi il tuo testo')err.push('segnaposto del testo: «'+ti.placeholder+'»');if(ti.parentElement.querySelector(':scope > span'))err.push('il campo Testo ha ancora il titolo');
   if(testi.includes('Testo'))err.push('«Testo» è ancora fra i titoli dei campi');
   const ph=getComputedStyle(ti,'::placeholder').color,ink=getComputedStyle(ti).color;if(ph===ink)err.push('il segnaposto non è grigio: '+ph);
   if(r(ti).width<r(d.querySelector('.squig-campi')).width*.9)err.push('il campo Testo non occupa tutta la riga: '+Math.round(r(ti).width)+' px');
   if(r(ti).bottom>r(campi(campo('Larghezza'))).top)err.push('il Testo non è sopra le misure: è la prima riga');}
  // Prima riga: Larghezza, Altezza, Spessore, Irregolarità e il bottone «Ridisegna», che è di SOLA ICONA (freccia circolare).
  riga('Larghezza','Altezza','Spessore','Irregolarità');
  const rd=d.querySelector('.squig-ridisegna button'),sp=r(campi(campo('Spessore')));
  if(!rd)err.push('manca il bottone «Ridisegna»');else{if(rd.getAttribute('aria-label')!=='Ridisegna'||rd.title!=='Ridisegna')err.push('nome di «Ridisegna»: '+rd.getAttribute('aria-label')+' / '+rd.title);if(rd.textContent.trim())err.push('«Ridisegna» ha ancora testo: '+rd.textContent.trim());if(!rd.querySelector('svg[data-icona="refresh-cw"]'))err.push('«Ridisegna» non ha la freccia circolare');if(Math.abs(r(rd).bottom-sp.bottom)>1)err.push('«Ridisegna» non sta sulla riga di Spessore');}
  if(d.querySelectorAll('input[type=color]').length)err.push('c’è ancora il selettore colore del browser');
  // 6. Unità dentro i campi: px su Larghezza, Altezza e Spessore, niente su Irregolarità.
  const un=n=>campo(n)?.querySelector('.note-tabella-unita')?.textContent;
  for(const n of ['Larghezza','Altezza','Spessore'])if(un(n)!=='px')err.push('«'+n+'»: unità «'+un(n)+'» invece di px');if(un('Irregolarità'))err.push('«Irregolarità» non ha unità');
  // 7. Colori: bottoni della palette Tailwind (stessi del dialogo delle tabelle).
  const bc=['Tratto e testo','Contorno','Carta'].map(n=>campo(n)?.querySelector('button.zaino-colore'));if(bc.some(x=>!x))err.push('i colori non sono bottoni .zaino-colore');
  else{bc[1].click();await new Promise(x=>setTimeout(x,200));const pal=d.querySelector('.zaino-palette');if(!pal)err.push('la palette non si apre');else{const n=pal.querySelectorAll('.zaino-tailwind button[data-colore]').length;if(n<200)err.push('la palette Tailwind ha solo '+n+' colori');if(!pal.querySelector('[aria-label="Palette Tailwind"]'))err.push('manca la griglia Tailwind');const sw=pal.querySelector('.zaino-tailwind button[data-colore="#be123c"]');if(!sw)err.push('manca rose-700');else{sw.click();await new Promise(x=>setTimeout(x,200));if(bc[1].dataset.colore!=='#be123c')err.push('la scelta non arriva al bottone: '+bc[1].dataset.colore);if(d.querySelector('.zaino-palette'))err.push('la palette non si chiude dopo la scelta');}}}
  // 8. Lo spazio verticale recuperato va all'anteprima, e le opzioni stanno senza scorrere.
  const pr=d.querySelector('.squig-proprieta');if(r(an).height<230)err.push('l’anteprima non si allunga: '+Math.round(r(an).height)+' px');if(pr.scrollHeight>pr.clientHeight+1)err.push('le opzioni scorrono: '+pr.scrollHeight+' su '+pr.clientHeight);
 }
 }catch(e){err.push('la struttura delle opzioni non è quella attesa: '+e.message);}
 return err;})()`;
/* Al passaggio, col mouse vero: «Inserisci componente» il verde dei comandi, «Annulla» il rosso di chi toglie
   (--comando-togli-bg / --comando-togli-ink, richiesta dell'utente del 17 novembre 2026, sera). */
async function verdeAlPassaggio(radice){const out=[];
 for(const nome of ['Annulla','Inserisci componente']){
  const sel=radice+'[open] > .tbar [aria-label='+q(nome)+']';if(!await c.val(`!!document.querySelector(${q(sel)})`)){out.push('«'+nome+'» non c’è fra i comandi in alto');continue;}const p=await c.val(`(()=>{const r=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',...p});await c.pausa(450);
  const x=await c.val(`(()=>{const b=document.querySelector(${q(sel)}),s=getComputedStyle(b),t=(v,pr)=>{const i=document.createElement('i');i.style[pr]=v;document.body.append(i);const o=getComputedStyle(i)[pr==='color'?'color':'backgroundColor'];i.remove();return o;};const [sf,si]=${q(nome)}==='Annulla'?['var(--comando-togli-bg)','var(--comando-togli-ink)']:['var(--comando-hover)','var(--comando-ink)'];return {ok:s.backgroundColor===t(sf,'background')&&s.color===t(si,'color'),bg:s.backgroundColor,col:s.color};})()`);
  if(!x.ok)out.push('«'+nome+'» al passaggio non ha il suo colore ('+(nome==='Annulla'?'rosso':'verde')+'): '+x.bg+' / '+x.col);}
 await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:3,y:3});return out;}
const ANTEPRIMA=radice=>`(()=>{const d=document.querySelector(${q(radice)}+'[open]'),a=d.querySelector('.squig-anteprima'),pr=d.querySelector('.squig-proprieta'),err=[];
 const sv=a.querySelector('svg'),ar=a.getBoundingClientRect();if(!sv)return ['nessun disegno in anteprima'];const r=sv.getBoundingClientRect();
 if(r.left<ar.left-.6||r.right>ar.right+.6||r.top<ar.top-.6||r.bottom>ar.bottom+.6)err.push('il disegno ('+[r.left,r.top,r.right,r.bottom].map(Math.round)+') esce dal riquadro ('+[ar.left,ar.top,ar.right,ar.bottom].map(Math.round)+')');
 if(a.scrollHeight>a.clientHeight+1||a.scrollWidth>a.clientWidth+1)err.push('il contenuto del riquadro è più grande di lui: '+a.scrollWidth+'×'+a.scrollHeight+' su '+a.clientWidth+'×'+a.clientHeight);
 if(r.width<40||r.height<20)err.push('il disegno è minuscolo: '+Math.round(r.width)+'×'+Math.round(r.height));
 const h=d.querySelector('.squig-campi').getBoundingClientRect();if(r.bottom>h.top+.6&&h.height>0&&getComputedStyle(d.querySelector('.squig-corpo')).display==='grid')err.push('il disegno scende sui campi');
 return err;})()`;
(async()=>{
 await c.collega();await aspetta('!!window.ZainoSquigUI&&!!window.ZainoDrawablyUI');A((await c.val('vault.path')).includes('studia-zaino-prova-'));await c.partiPulito();
 const esiti=[],anteprime=[],opzioni=[];
 try{
  for(const f of FINESTRE){
   for(const larghezza of LARGHEZZE){
    await c.invia('Emulation.setDeviceMetricsOverride',{width:larghezza,height:900,deviceScaleFactor:1,mobile:false});await fotogramma();
    await c.val(`window.__aperta=${f.apri};0`);await aspetta(`!!document.querySelector(${q(f.radice+'[open] .squig-scelta')})`);
    // I due casi che l'utente ha detto: il nome più lungo e il componente più largo del catalogo.
    const estremi=await c.val(`(()=>{const C=window.${f.catalogo},cat=C.catalogo,lungo=cat.reduce((a,d)=>d.name.length>a.name.length?d:a),largo=cat.reduce((a,d)=>(C.nuova(d.kind).larghezza||0)>(C.nuova(a.kind).larghezza||0)?d:a);return {lungo:lungo.name,largo:largo.name,larghezza:C.nuova(largo.kind).larghezza};})()`);
    for(const [caso,cerca] of [['tutto il catalogo',''],['nome più lungo: '+estremi.lungo,estremi.lungo],['più largo: '+estremi.largo+' ('+estremi.larghezza+')',estremi.largo]]){
     await c.val(`(()=>{const i=document.querySelector(${q(f.radice+' input[type=search]')});i.value=${q(cerca)};i.dispatchEvent(new Event('input',{bubbles:true}));})()`);await fotogramma();
     const r=await c.val(MISURA(f.radice));esiti.push({finestra:f.nome,larghezza,caso,...r});
    }
    if(larghezza===1280){await c.invia('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});await fotogramma();
     for(const x of await c.val(OPZIONI(f.radice,f.nome==='Drawably')))opzioni.push(f.nome+' · '+x);for(const x of await verdeAlPassaggio(f.radice))opzioni.push(f.nome+' · '+x);}
    // Ogni componente, uno dopo l'altro: la scelta ridisegna l'anteprima.
    await c.val(`(()=>{const i=document.querySelector(${q(f.radice+' input[type=search]')});i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));})()`);await fotogramma();
    const quanti=await c.val(`document.querySelectorAll(${q(f.radice+'[open] .squig-scelta')}).length`);
    for(let n=0;n<quanti;n++){
     const nome=await c.val(`(()=>{const b=document.querySelectorAll(${q(f.radice+'[open] .squig-scelta')})[${n}];b.click();return b.textContent.trim().slice(0,30);})()`);await fotogramma();
     for(const x of await c.val(ANTEPRIMA(f.radice)))anteprime.push(f.nome+' · '+larghezza+' px · anteprima di «'+nome+'»: '+x);
    }
    await c.val(`document.querySelector(${q(f.radice+'[open] .tbar button')}).click();0`);await aspetta(`!document.querySelector(${q(f.radice+'[open]')})`);
   }
  }
  A.deepEqual(opzioni,[],'rifiniture delle opzioni:\n  '+opzioni.slice(0,12).join('\n  '));
  A.deepEqual(anteprime,[],'l’anteprima resta nel suo riquadro:\n  '+anteprime.slice(0,12).join('\n  '));
  const difetti=esiti.flatMap(e=>e.err.map(x=>e.finestra+' · '+e.larghezza+' px · '+e.caso+': '+x));
  console.log(esiti.map(e=>[e.finestra,e.larghezza,e.caso.split(':')[0],e.schede+' schede',e.colonne+' colonne','scheda '+e.scheda,'miniatura '+e.miniatura,'elenco '+e.elenco].join(' | ')).join('\n'));
  A.deepEqual(difetti,[],'niente esce dalla sua sezione:\n  '+difetti.slice(0,12).join('\n  '));
  for(const e of esiti){A.equal(e.colonne,1,e.finestra+' · '+e.larghezza+' px · '+e.caso+': una sola colonna');A(e.righe,e.finestra+' · '+e.larghezza+' px: ogni scheda sta sotto la precedente');A(e.scheda<=130,e.finestra+' · '+e.larghezza+' px: la scheda è compatta (altezza '+e.scheda+' px)');A(e.miniatura>=84&&e.miniaturaL>=90,e.finestra+' · '+e.larghezza+' px: l’anteprima di scheda ha spazio ('+e.miniaturaL+'×'+e.miniatura+' px, prima 78 di altezza)');}
  console.log('✓ Squig e Drawably: galleria in una colonna, anteprime larghe e dentro la loro sezione a '+LARGHEZZE.join(', ')+' px');
 }finally{
  await c.invia('Emulation.clearDeviceMetricsOverride',{});await c.val(`document.querySelectorAll('.squig-dialog[open]').forEach(d=>d.close())`);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
