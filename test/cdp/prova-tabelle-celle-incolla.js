'use strict';
/* Richieste dell'utente del 17 novembre 2026, il CABLAGGIO (la logica è in test/tabelle-scelta.js,
   test/tabelle-presenta.js e test/appunti-tabelle.js):
   1. la SCELTA nel dialogo delle tabelle (correzioni del pomeriggio): nella scheda Testo un campo Font solo,
      senza «Tutta la tabella» e senza il font della cella; un pallino nell'angolo per tutta la tabella; il
      secondo clic su un pallino spegne la scelta; un clic su una cella la sceglie, il DOPPIO clic la apre
      per scrivere, Esc o un clic fuori la richiudono; il font segue la scelta (pallini o cella); «Applica
      a» è un bottone col quadrato in quattro quarti; Annulla e Applica di sola icona come in Squig;
      una tabella nuova ha il font dell'appunto;
   2. «permetti di incollare una tabella da Appunti a Presenta»: un incolla con negli appunti di sistema una
      tabella copiata da un appunto fa nascere un blocco nuovo nella slide, dal pannello come dal foglio; ciò
      che non passa com'era lo dice il toast; la tabella che PRESENTA stessa ha copiato si incolla come oggetto.
   ⚠️ L'incolla si simula con un evento `paste` costruito a mano: gli appunti di sistema veri la prova non li
   tocca (sono dell'utente). */
const A=require('node:assert/strict'),WS=require('ws'),c=require('./cdp'),q=JSON.stringify;
async function wait(s,che,cl=c){for(let i=0;i<160;i++){if(await cl.val(s))return;await c.pausa(80);}throw Error('Attesa: '+(che||s));}
const D='.note-tabella-dialog',G='Georgia,"Times New Roman",serif';
let fw,seq=0;const richieste=new Map();
async function foglio(){const url=await c.val('document.querySelector("#presentaPane iframe").src'),ts=await(await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json(),t=ts.find(t=>t.type==='iframe'&&t.url===url);A(t,'il foglio della slide si raggiunge');
 fw=new WS(t.webSocketDebuggerUrl);await new Promise(r=>fw.once('open',r));fw.on('message',raw=>{const m=JSON.parse(raw);if(m.id){richieste.get(m.id)?.(m);richieste.delete(m.id);}});
 return {val:async expression=>{const m=await new Promise(r=>{const id=++seq;richieste.set(id,r);fw.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}));});if(m.result.exceptionDetails)throw Error(JSON.stringify(m.result.exceptionDetails));return m.result.result.value;}};}
const INCOLLA=(dove,testo)=>`(()=>{const d=new DataTransfer();d.setData('text/plain',${q(testo)});const e=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});(${dove}).dispatchEvent(e);return e.defaultPrevented;})()`;
const tabelle=()=>c.val(`ZainoPresenta.documento.stacks[0].slides[0].blocks.filter(b=>b.type==='table').map(b=>({table:b.table,tabella:b.tabella,style:{...b.style,box:undefined}}))`);
const toast=()=>c.val(`(()=>{const t=document.getElementById('toast');return t&&t.classList.contains('show')?[t.textContent,t.classList.contains('ok')]:null;})()`);
(async()=>{
 await c.collega();await c.invia('Page.reload',{});await wait(`typeof AppuntiTabelleUI!=='undefined'&&!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`);
 const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),attivo:BANCO.attivo,memoria:{...localStorage}})`);let file,file2,doc;
 try{
  // ---- 1. APPUNTI: il font di una cella -------------------------------------------------------
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Font delle celle'},'Prima della tabella.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait('!!NOTES.cur&&!!NOTES.mde');await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);
  /* Le celle hanno la loro altezza appena il dialogo si apre, anche se la finestra non ha il fuoco del sistema
     (lì l'evento di fuoco non arriva, e restavano alte 12 px col testo tagliato). */
  A(await c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-celle textarea')})].every(a=>a.offsetHeight>=30)`),'le celle sono misurate all’apertura del dialogo');
  /* All'apertura niente è scelto: nessuna cella col contorno, nessuna aperta per scrivere, il fuoco sul
     pallino dell'angolo (una casella col fuoco si sceglierebbe da sola). */
  const STATO=`(()=>{const d=document.querySelector(${q(D)}),aree=[...d.querySelectorAll('.note-tabella-celle textarea')];return {scelte:aree.filter(a=>a.parentElement.classList.contains('attiva')).map(a=>a.getAttribute('aria-label')),aperte:aree.filter(a=>!a.readOnly).map(a=>a.getAttribute('aria-label')),pallini:[...d.querySelectorAll('.note-tabella-pallino[aria-pressed=true]')].map(p=>p.getAttribute('aria-label')),segni:[...d.querySelectorAll('.note-tabella-segno')].map(b=>b.getAttribute('aria-label')),cornice:!!d.querySelector('.note-tabella-selezione'),aperto:d.open};})()`;
  const VUOTO={scelte:[],aperte:[],pallini:[],segni:[],cornice:false,aperto:true};
  /* ⚠️ La riga della scheda Testo non salta dopo essere stata disegnata: le larghezze tarate (il font, i campi numerici) si prendono
     subito, non al fotogramma dopo. Prima un clic calcolato appena aperta la scheda cadeva accanto al «G» (prova-presenta-editor). */
  await c.val(`document.querySelector(${q(D+' [data-sezione="tabella"]')}).click()`);
  await c.val(`document.querySelector(${q(D+' [data-sezione="testo"]')}).click()`);const subito=await c.val(`Math.round(document.querySelector(${q(D+' [data-formato="bold"]')}).getBoundingClientRect().left)`);
  // Un pixel di ritocco resta quando un font del catalogo arriva dopo (il bottone del font si rimisura): non sposta un clic. Prima: 45 px.
  await c.pausa(500);const dopo=await c.val(`Math.round(document.querySelector(${q(D+' [data-formato="bold"]')}).getBoundingClientRect().left)`);A(Math.abs(dopo-subito)<=2,'il «G» sta dove stava appena aperta la scheda Testo, la riga non salta: '+subito+' → '+dopo);
  A.deepEqual(await c.val(STATO),VUOTO,'all’apertura niente è scelto');
  // Gesti 2 («Sì, ovunque»): all'apertura il fuoco è sulla finestra, non sul pallino dell'angolo come prima.
  A.equal(await c.val(`document.activeElement===document.querySelector(${q(D)})`),true,'all’apertura il fuoco è sulla finestra');
  // La scheda Testo: UN blocco su una riga, senza titoletto; un Font solo; niente «Applica a» (17 novembre, sera).
  const TESTO=`(()=>{const o=document.querySelector(${q(D+' .note-tabella-opzioni')});return {titoletti:[...o.querySelectorAll('.note-tabella-cella-attiva>strong')].map(x=>x.textContent),etichette:[...o.querySelectorAll('.presenta-campo>span:first-child,.note-tabella-titoletto')].map(x=>x.innerText?.trim()).filter(Boolean),font:[...o.querySelectorAll('.presenta-carattere>.tbtn')].map(x=>x.getAttribute('aria-label')),testo:o.textContent.includes('Tutta la tabella'),scorre:o.scrollHeight>o.clientHeight+1,righe:new Set([...o.querySelectorAll('.presenta-tipografia>*')].map(e=>Math.round(e.getBoundingClientRect().bottom))).size};})()`;
  A.deepEqual(await c.val(TESTO),{titoletti:[],etichette:['Font','Peso','Dimensione'],font:['Font'],testo:false,scorre:false,righe:1},'scheda Testo: niente «Tutta la tabella», niente font della cella, niente «Applica a», tutto su una riga');
  await wait("document.fonts.status==='loaded'",'font pronti');
  const font=await c.val(`(()=>{const b=document.querySelector(${q(D+' [aria-label="Font"]')});return {nome:b.textContent,intero:b.title,width:b.offsetWidth};})()`);
  A.equal(font.nome,font.intero,'il campo conserva il nome e lo tronca visivamente solo quando necessario');
  A(font.width<160,'campo Font compatto');
  // Annulla e Applica: di sola icona nella barra del titolo, e il piede non c'è più.
  A.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(D)});return {piede:!!d.querySelector('.note-tabella-piede'),barra:[...d.querySelector(':scope>.tbar').children].map(e=>e.getAttribute('aria-label')||e.textContent),icone:['Annulla','Applica'].map(n=>{const b=d.querySelector(':scope>.tbar [aria-label="'+n+'"]');return !!b.querySelector('svg')&&b.textContent.trim()===''&&b.title===n;})};})()`),{piede:false,barra:['Tabella','Stile','Comandi della tabella','','Annulla','Applica'],icone:[true,true]},'Annulla e Applica: icone a destra nella barra del titolo, come in Squig');
  const tasto=async(key,code,vk)=>{for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk});};
  const punto=sel=>c.val(`(()=>{const e=document.querySelector(${q(sel)});e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);
  const doppio=async sel=>{const p=await punto(sel);for(const n of [1,2])for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:'left',clickCount:n});};
  const conTasto=async(sel,modifiers)=>{const p=await punto(sel);for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:'left',clickCount:1,modifiers});};
  /* ⚠️ Prima fuori, poi sopra: un mouseMoved sul punto dove il puntatore sta già può non accendere il passaggio (visto il 18
     novembre su «Annulla», appena aperto il dialogo). */
  const sopra=async sel=>{
   await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});
   await c.pausa(60);
   const p=await punto(sel);
   await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:p.x,y:p.y});
   // Il colore intermedio di una transizione non rappresenta il bottone a riposo sotto il puntatore.
   await wait(`(()=>{const e=document.querySelector(${q(sel)});return e.matches(':hover')&&
    !e.getAnimations().some(a=>a instanceof CSSTransition&&(a.pending||a.playState==='running'));})()`,'fine del passaggio su '+sel);
  };
  // Annulla al passaggio: il rosso di chi toglie (red-100 / red-700), non il verde dei comandi.
  await sopra(D+' .note-tabella-bar [aria-label="Annulla"]');
  A.deepEqual(await c.val(`(()=>{const s=getComputedStyle(document.querySelector(${q(D+' .note-tabella-bar [aria-label="Annulla"]')}));return [s.backgroundColor,s.color];})()`),['rgb(254, 226, 226)','rgb(185, 28, 28)'],'Annulla al passaggio: fondo red-100, segno red-700');
  const C11=D+' [aria-label="Riga 1 · Colonna 1"]',valore=sel=>c.val(`document.querySelector(${q(sel)}).value`);
  // Un clic SCEGLIE la cella e non la apre: ciò che si scrive non entra.
  await c.clicca(C11);A.deepEqual(await c.val(STATO),{...VUOTO,scelte:['Riga 1 · Colonna 1']},'un clic sceglie la cella');
  await c.invia('Input.insertText',{text:'X'});A.equal(await valore(C11),'Colonna 1','scelta ma chiusa, la cella non prende ciò che si scrive');
  // Il doppio clic la APRE: ora si scrive.
  await doppio(C11);A.deepEqual((await c.val(STATO)).aperte,['Riga 1 · Colonna 1'],'il doppio clic apre la cella');
  await c.invia('Input.insertText',{text:'!'});A.equal(await valore(C11),'Colonna 1!','aperta, la cella prende ciò che si scrive (il cursore in fondo)');
  /* Esc: si smette di scrivere e la cella resta scelta; un altro Esc spegne la scelta (18 novembre 2026); altri ancora non
     fanno niente: il dialogo con Esc non si chiude mai (17 novembre, tarda sera: un Esc di troppo lo chiudeva e si
     perdevano le modifiche). */
  await tasto('Escape','Escape',27);A.deepEqual(await c.val(STATO),{...VUOTO,scelte:['Riga 1 · Colonna 1']},'Esc: si smette di scrivere, la cella resta scelta');
  await tasto('Escape','Escape',27);A.deepEqual(await c.val(STATO),VUOTO,'Esc di nuovo: la scelta si spegne');
  for(let k=0;k<3;k++)await tasto('Escape','Escape',27);A.deepEqual(await c.val(STATO),VUOTO,'altri tre Esc: niente, e il dialogo resta aperto');
  // La scelta si spegne coi pallini: quello dell'angolo la prende e il secondo clic la spegne.
  const ANGOLO=D+' .note-tabella-pallino[data-asse="tabella"]',spegni=async()=>{await c.clicca(ANGOLO);await c.clicca(ANGOLO);};
  await spegni();A.deepEqual(await c.val(STATO),VUOTO,'due clic sul pallino dell’angolo: niente scelto');
  await c.val(`document.querySelector(${q(C11)}).focus()`);
  // Da tastiera: Tab porta alla cella dopo e la SCEGLIE (col mouse sceglie il clic; il fuoco rimesso da un menu non sceglie niente).
  await tasto('Tab','Tab',9);A.deepEqual((await c.val(STATO)).scelte,['Riga 1 · Colonna 2'],'Tab porta alla cella dopo e la sceglie');
  /* Un clic FUORI dalla cella aperta la richiude (qui sul titolo del dialogo). ⚠️ Non sull'etichetta «Prima riga
     di intestazione»: un clic lì accende o spegne la casella, e la tabella perdeva l'intestazione. */
  await doppio(C11);await c.clicca(D+' .note-tabella-bar strong');A.deepEqual((await c.val(STATO)).aperte,[],'un clic fuori richiude la cella');
  await c.invia('Input.insertText',{text:'?'});A.equal(await valore(C11),'Colonna 1!','richiusa, non prende più niente');
  await c.val(`(()=>{const e=document.querySelector(${q(C11)});e.readOnly=false;e.value='Colonna 1';e.dispatchEvent(new Event('input'));})()`);
  /* PIÙ CELLE col tasto della selezione multipla: ⌘ su macOS, Ctrl su Windows e Linux (TastiNomi.suMac); la stessa
     cella di nuovo esce dalla scelta; Maiuscolo sceglie il rettangolo dall'ultima cella toccata. */
  const mac=await c.val('TastiNomi.suMac(navigator)'),MULTI=mac?4:2,MAIUSCOLO=8;
  await c.clicca(C11);await conTasto(D+' [aria-label="Riga 3 · Colonna 2"]',MULTI);
  A.deepEqual((await c.val(STATO)).scelte,['Riga 1 · Colonna 1','Riga 3 · Colonna 2'],(mac?'⌘':'Ctrl')+'-clic aggiunge una cella alla scelta');
  await conTasto(D+' [aria-label="Riga 3 · Colonna 2"]',MULTI);A.deepEqual((await c.val(STATO)).scelte,['Riga 1 · Colonna 1'],'di nuovo sulla stessa cella: esce');
  await c.clicca(C11);await conTasto(D+' [aria-label="Riga 2 · Colonna 2"]',MAIUSCOLO);
  A.deepEqual((await c.val(STATO)).scelte,['Riga 1 · Colonna 1','Riga 1 · Colonna 2','Riga 2 · Colonna 1','Riga 2 · Colonna 2'],'Maiuscolo-clic: il rettangolo');
  await tasto('Escape','Escape',27);A.deepEqual(await c.val(STATO),VUOTO,'Esc spegne la scelta di più celle');
  /* UN contorno solo attorno alle celle scelte (18 novembre 2026: con tre celle di una 2×2 i contorni di ogni cella
     facevano una croce storta al centro). Ogni cella disegna (::after) solo i lati che sono bordo della zona; i tratti
     cadono tutti sulla stessa linea, anche fra due celle che si toccano per l'angolo. */
  const LATI=`[...document.querySelectorAll(${q(D+' .note-tabella-cella.attiva')})].map(b=>{const s=getComputedStyle(b,'::after'),r=b.getBoundingClientRect(),a=b.querySelector('textarea').getAttribute('aria-label').replace('Riga ','').replace(' · Colonna ',',');return a+' '+['Top','Right','Bottom','Left'].map(k=>s['border'+k+'Width']).join(' ')+' |'+[r.left+1+parseFloat(s.left),r.right-1-parseFloat(s.right),r.top+1+parseFloat(s.top),r.bottom-1-parseFloat(s.bottom)].map(Math.round).join(',');})`;
  await c.clicca(C11);await conTasto(D+' [aria-label="Riga 1 · Colonna 2"]',MULTI);await conTasto(D+' [aria-label="Riga 2 · Colonna 1"]',MULTI);
  A.deepEqual((await c.val(LATI)).map(x=>x.split(' |')[0]),['1,1 2px 0px 0px 2px','1,2 2px 2px 2px 0px','2,1 0px 2px 2px 2px'],'tre celle a L: i lati interni senza tratto, quelli esterni col tratto');
  await tasto('Escape','Escape',27);await c.clicca(C11);await conTasto(D+' [aria-label="Riga 2 · Colonna 2"]',MULTI);
  const diag=(await c.val(LATI)).map(x=>x.split(' |')[1].split(',').map(Number));
  A(Math.abs(diag[0][1]-(diag[1][0]+2))<=0.5&&Math.abs(diag[0][3]-(diag[1][2]+2))<=0.5,'due celle che si toccano per l’angolo: il tratto destro della prima e il sinistro della seconda sulla stessa linea, e così sotto e sopra: '+q(diag));
  await tasto('Escape','Escape',27);
  /* ⌘-clic nella parte VUOTA della cella, sotto il testo: anche lì la cella entra nella scelta al primo colpo (prova a
     mano: prima prendeva solo la casella di testo, e il clic lì sotto accendeva un bordo grigio senza scegliere). */
  await c.clicca(C11);const sotto=await c.val(`(()=>{const b=document.querySelector(${q(D+' [aria-label="Riga 3 · Colonna 2"]')}).parentElement.getBoundingClientRect();return {x:Math.round(b.x+b.width/2),y:Math.round(b.bottom-4)};})()`);
  A.equal(await c.val(`document.elementFromPoint(${sotto.x},${sotto.y}).classList.contains('note-tabella-cella')`),true,'il punto è nella cella, sotto la casella di testo');
  for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:sotto.x,y:sotto.y,button:'left',clickCount:1,modifiers:MULTI});
  A.deepEqual((await c.val(STATO)).scelte,['Riga 1 · Colonna 1','Riga 3 · Colonna 2'],'⌘-clic sotto il testo: la cella entra al primo colpo');await spegni();
  // Il font segue la SCELTA: con la cella scelta, solo quella cella.
  const scegliFont=async nome=>{await c.clicca(D+' [aria-label="Font"]');await wait(`!!document.querySelector(${q(D+' .presenta-lista-caratteri')})`);await c.val(`document.querySelector(${q(D+' .presenta-lista-caratteri [aria-label='+JSON.stringify(nome)+']')}).scrollIntoView({block:'center'})`);await c.clicca(D+' .presenta-lista-caratteri [aria-label='+q(nome)+']');await wait(`!document.querySelector(${q(D+' .presenta-lista-caratteri')})`);};
  const fontCelle=(f='Georgia')=>c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-celle textarea')})].map(a=>new RegExp(${q(f)}).test(a.style.fontFamily))`);
  await c.clicca(C11);await scegliFont('Georgia');
  A.deepEqual(await fontCelle(),[true,false,false,false,false,false],'con una cella scelta il font va a quella cella sola');
  A.equal(await c.val(`document.querySelector(${q(D+' [aria-label="Font"]')}).title`),'Georgia','e il campo mostra il font della cella');
  // I pallini: il primo clic sceglie, il secondo spegne. Riga 3 e la sua cornice, coi segni + sopra e sotto e × a sinistra.
  const R3=D+' .note-tabella-pallino[data-asse="riga"][data-i="2"]';
  await c.clicca(R3);A.deepEqual(await c.val(STATO),{...VUOTO,pallini:['Riga 3'],segni:['Nuova riga sopra','Nuova riga sotto','Elimina la riga 3'],cornice:true},'il pallino sceglie la riga');
  await c.clicca(R3);A.deepEqual(await c.val(STATO),VUOTO,'il secondo clic sullo stesso pallino spegne la scelta');
  await c.clicca(R3);await tasto('Escape','Escape',27);A.deepEqual(await c.val(STATO),VUOTO,'anche Esc spegne la riga scelta (e i suoi segni)');
  await c.clicca(R3);await scegliFont('Courier');A.deepEqual(await fontCelle('Courier'),[false,false,false,false,true,true],'con la riga scelta, il font va a tutte le sue celle');
  // Il pallino dell'angolo: tutta la tabella, con la cornice intorno a tutte le celle; al secondo clic si spegne.
  await c.clicca(ANGOLO);A.deepEqual(await c.val(STATO),{...VUOTO,pallini:['Tutta la tabella'],cornice:true},'il pallino dell’angolo sceglie tutta la tabella');
  A.equal(await c.val(`(()=>{const g=document.querySelector(${q(D+' .note-tabella-celle')}),k=g.querySelector('.note-tabella-selezione').getBoundingClientRect(),a=[...g.querySelectorAll('.note-tabella-cella')].map(e=>e.getBoundingClientRect());return Math.max(Math.abs(k.left-Math.min(...a.map(r=>r.left))),Math.abs(k.top-Math.min(...a.map(r=>r.top))),Math.abs(k.right-Math.max(...a.map(r=>r.right))),Math.abs(k.bottom-Math.max(...a.map(r=>r.bottom))))<=1.5;})()`),true,'la cornice gira intorno a tutte le celle');
  await c.clicca(ANGOLO);A.deepEqual((await c.val(STATO)).pallini,[],'e al secondo clic si spegne');
  /* I SEGNI attorno al pallino di una colonna (richiesta dell'utente del 17 novembre 2026, sera): «+» a sinistra e a
     destra, «×» sopra; al 65% del pallino; a riposo gray-300 su fondo trasparente; al passaggio il «+» emerald-100 /
     emerald-700 e il «×» red-100 / red-700. Si guardano nei due temi. */
  await c.val(`document.querySelector(${q(D+' [data-sezione="tabella"]')}).click()`);
  const C2=D+' .note-tabella-pallino[data-asse="colonna"][data-i="1"]';await c.clicca(C2);
  const GEO=`(()=>{const p=document.querySelector(${q(C2)}).getBoundingClientRect(),cx=p.x+p.width/2,cy=p.y+p.height/2;return [...document.querySelectorAll(${q(D+' .note-tabella-segno')})].map(b=>{const r=b.getBoundingClientRect(),dx=r.x+r.width/2-cx,dy=r.y+r.height/2-cy;return b.dataset.dove+' '+(Math.abs(dx)<1?'':dx<0?'sinistra':'destra')+(Math.abs(dy)<1?'':dy<0?'sopra':'sotto')+' '+Math.round(r.width/p.width*100)+'%';});})()`;
  A.deepEqual(await c.val(GEO),['prima sinistra 65%','dopo destra 65%','fuori sopra 65%'],'colonna: + a sinistra e a destra, × sopra, al 65% del pallino');
  const COLORI=sel=>c.val(`(()=>{const s=getComputedStyle(document.querySelector(${q(sel)}));return [s.backgroundColor,s.color,s.borderTopColor].join(' | ');})()`);
  for(const tema of ['chiaro','scuro']){await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(150);
   await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});await c.pausa(450);
   A.equal(await COLORI(D+' .note-tabella-segno[data-dove="dopo"]'),'rgba(0, 0, 0, 0) | rgb(209, 213, 219) | rgb(209, 213, 219)',tema+': a riposo gray-300 su fondo trasparente');
   await sopra(D+' .note-tabella-segno[data-dove="dopo"]');A.equal(await COLORI(D+' .note-tabella-segno[data-dove="dopo"]'),'rgb(209, 250, 229) | rgb(4, 120, 87) | rgba(0, 0, 0, 0)',tema+': il + al passaggio emerald-100 / emerald-700, senza bordo');
   await sopra(D+' .note-tabella-segno[data-dove="fuori"]');A.equal(await COLORI(D+' .note-tabella-segno[data-dove="fuori"]'),'rgb(254, 226, 226) | rgb(185, 28, 28) | rgba(0, 0, 0, 0)',tema+': il × al passaggio red-100 / red-700, senza bordo');}
  await c.val(`document.documentElement.dataset.theme='chiaro'`);
  // Il + a destra aggiunge una colonna dopo la 2, che resta scelta; il × la toglie (è vuota: niente conferma).
  await c.clicca(D+' .note-tabella-segno[data-dove="dopo"]');A.deepEqual([(await c.val(STATO)).pallini,await c.val(`document.querySelectorAll(${q(D+' .note-tabella-pallino[data-asse="colonna"]')}).length`)],[['Colonna 3'],3],'+ a destra: una colonna nuova dopo, scelta');
  await c.clicca(D+' .note-tabella-segno[data-dove="fuori"]');A.deepEqual([(await c.val(STATO)).pallini,await c.val(`document.querySelectorAll(${q(D+' .note-tabella-pallino[data-asse="colonna"]')}).length`)],[['Colonna 2'],2],'× la toglie');
  // Riga: + sopra e sotto, × a sinistra.
  await c.clicca(D+' .note-tabella-pallino[data-asse="riga"][data-i="1"]');
  A.deepEqual(await c.val(GEO.split(q(C2)).join(q(D+' .note-tabella-pallino[data-asse="riga"][data-i="1"]'))),['prima sopra 65%','dopo sotto 65%','fuori sinistra 65%'],'riga: + sopra e sotto, × a sinistra');
  /* LE MISURE seguono la scelta: una colonna scelta → l'altezza va a TUTTE le righe; una riga scelta → la
     larghezza è spenta (le colonne si dividono il foglio in proporzione); una cella → la sua riga e la sua colonna;
     più celle in colonne diverse → larghezza spenta. Niente «Applica a» né titoletto della scelta. */
  const MISURE=`(()=>{const d=document.querySelector(${q(D)}),l=d.querySelector('[aria-label="Larghezza in percentuale"]');return {larghezza:!l.disabled,etichette:[...d.querySelectorAll('.note-tabella-opzioni :is(.presenta-campo>span:first-child,.note-tabella-titoletto,.note-tabella-cella-attiva>strong)')].map(x=>x.textContent)};})()`;
  A.deepEqual(await c.val(MISURE),{larghezza:false,etichette:['Altezza','Larghezza']},'riga scelta: la larghezza è spenta; resta «Fondi»');
  await c.fotoGesti('tabella');
  const altezza=async v=>{await c.val(`(()=>{const i=document.querySelector(${q(D+' [aria-label="Altezza in millimetri"]')});i.value=${q(v)};i.dispatchEvent(new Event('input',{bubbles:true}));})()`);};
  const alte=()=>c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-pallino[data-asse="riga"]')})].map(p=>Math.round(p.closest('.note-tabella-celle').querySelector('textarea[data-riga="'+p.dataset.i+'"]').parentElement.getBoundingClientRect().height))`);
  await c.clicca(C2);A.equal((await c.val(MISURE)).larghezza,true,'colonna scelta: la larghezza è accesa');
  await altezza('20');const venti=Math.round(20*96/25.4);A((await alte()).every(h=>Math.abs(h-venti)<=2),'colonna scelta: 20 mm a tutte le righe: '+q(await alte()));
  await altezza('');await c.clicca(D+' [aria-label="Riga 2 · Colonna 1"]');await altezza('20');
  const sola=await alte();A(Math.abs(sola[1]-venti)<=2&&sola[0]<venti-10&&sola[2]<venti-10,'una cella: 20 mm alla sua riga sola: '+q(sola));
  A.equal((await c.val(MISURE)).larghezza,true,'una cella: la larghezza della sua colonna');await altezza('');
  await conTasto(D+' [aria-label="Riga 3 · Colonna 2"]',MULTI);A.equal((await c.val(MISURE)).larghezza,false,'più celle in colonne diverse: larghezza spenta');
  await spegni();
  /* Le misure fino a due cifre condividono il campo da 76 px, con l’unità interna e le freccine. */
  await c.val(`document.querySelector(${q(D+' [data-sezione="bordi"]')}).click()`);await c.pausa(200);
  const tarati=await c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-opzioni .note-tabella-valore')})].map(l=>{
   const i=l.querySelector('input'),r=i.getBoundingClientRect(),u=l.querySelector('.note-tabella-unita'),b=u?.getBoundingClientRect();
   return {nome:i.getAttribute('aria-label'),larga:Math.round(r.width),unita:u?.textContent,
    unitaInterna:!!b&&b.left>=r.left&&b.right<=r.right&&b.top>=r.top-1&&b.bottom<=r.bottom+1,
    frecce:getComputedStyle(i,'::-webkit-inner-spin-button').appearance==='auto'};})`);
  A.deepEqual(tarati,[{nome:'Distanza fra i tratti in pixel',larga:76,unita:'px',unitaInterna:true,frecce:true},{nome:'Spessore',larga:76,unita:'px',unitaInterna:true,frecce:true}],'Distanza e Spessore a 76 px con l’unità interna e le freccine');
  // I campi colore: TUTTI larghi quanto l'etichetta Tailwind più larga (il token --campo-colore-larghezza), e l'etichetta ci sta.
  await c.val(`document.querySelector(${q(D+' [data-sezione="colore"]')}).click()`);
  const colori=await c.val(`(()=>{const t=getComputedStyle(document.documentElement).getPropertyValue('--campo-colore-larghezza').trim();return {token:t,campi:[...document.querySelectorAll(${q(D+' .zaino-colore')})].map(b=>Math.round(b.getBoundingClientRect().width)+'px'),stanno:[...document.querySelectorAll(${q(D+' .zaino-colore span')})].every(s=>s.scrollWidth<=s.clientWidth+1)};})()`);
  A(colori.token&&colori.campi.every(w=>Math.abs(parseFloat(w)-parseFloat(colori.token))<=1)&&colori.stanno,'campi colore larghi quanto il token: '+q(colori));
  // Le altre schede: niente font della cella da nessuna parte; la griglia allo stesso posto, nessuna scorre.
  A.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(D)}),out={};for(const z of ['colore','tabella','bordi','testo']){d.querySelector('[data-sezione="'+z+'"]').click();const o=d.querySelector('.note-tabella-opzioni');out[z]=[d.querySelectorAll('[aria-label="Font della cella"]').length,Math.round(d.querySelector('.note-tabella-celle').getBoundingClientRect().top),o.scrollHeight>o.clientHeight+1];}const g=out.testo[1];return Object.entries(out).map(([k,v])=>k+':'+v[0]+':'+(v[1]===g)+':'+v[2]);})()`),['colore:0:true:false','tabella:0:true:false','bordi:0:true:false','testo:0:true:false'],'nessun font della cella; la griglia è allo stesso posto in ogni scheda e nessuna scorre');
  /* La veste delle finestre Squig e Drawably (richiesta dell'utente): la stessa cornice, lo stesso velo, la
     stessa barra del titolo con le due icone a destra. Si misura qui e si confronta con Squig più sotto. */
  const CORNICE=sel=>`(()=>{const d=document.querySelector(${q(sel)}),s=getComputedStyle(d),r=d.getBoundingClientRect(),b=d.querySelector(':scope>.tbar'),t=b.querySelector('strong'),bs=getComputedStyle(b);return {larga:Math.round(r.width),alta:Math.round(r.height),centrata:Math.abs((r.left+r.right)/2-innerWidth/2)<1&&Math.abs((r.top+r.bottom)/2-innerHeight/2)<1,margine:s.padding,raggio:s.borderRadius,bordo:s.border,fondo:s.backgroundColor,velo:getComputedStyle(d,'::backdrop').backgroundColor,titolo:[getComputedStyle(t).fontSize,getComputedStyle(t).fontWeight,Math.round(t.getBoundingClientRect().left-r.left)].join(' '),barra:[Math.round(b.getBoundingClientRect().height),bs.borderBottom,bs.padding].join(' '),icone:[...b.querySelectorAll(':scope>.tbtn')].filter(x=>x.querySelector('svg')&&!x.textContent.trim()).map(x=>{const q=x.getBoundingClientRect();return Math.round(q.width)+'×'+Math.round(q.height)+' a '+Math.round(r.right-q.right);})};})()`;
  const corniceTabella=await c.val(CORNICE(D));
  await c.val(`Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async testo=>{window.__copiaTabella=testo;}})`);
  await c.clicca(D+' [aria-label="Comandi della tabella"]');await c.clicca('.note-tabella-menu:popover-open button');
  const copiata=await c.val('window.__copiaTabella');await c.val('delete navigator.clipboard.writeText;delete window.__copiaTabella');
  await c.clicca(D+' .note-tabella-bar [aria-label="Applica"]');await wait(`!document.querySelector(${q(D)})`);
  const sorgente=await c.val('NOTES.mde.codemirror.getValue()');A.match(sorgente,/"cells":\[\[\{"font":"Georgia,\\"Times New Roman\\",serif"\},null\]/,'il font della cella sta nell’appunto');
  // Sul foglio A4 dell'appunto: disegnata dallo stesso modulo, col font su quella cella sola.
  await c.val(`AppuntiA4.scegli(NOTES,'a4')`);await wait(`!!document.querySelector('#noteHost .note-a4-paper .note-tabella th')`,'la tabella sul foglio A4 dell’appunto');
  A.deepEqual(await c.val(`[...document.querySelectorAll('#noteHost .note-a4-paper .note-tabella th')].map(e=>/Georgia/.test(getComputedStyle(e).fontFamily))`),[true,false],'e l’appunto la disegna col font su quella cella sola');
  await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);await wait(`!AppuntiA4.attiva(NOTES)`);
  A.match(copiata,/^```zaino-tabella\n\{.*\}\n```$/s);
  /* Una tabella NUOVA ha il font dell'appunto (richiesta dell'utente): in un appunto in Georgia il dialogo mostra
     Georgia e le celle sono in Georgia, e la tabella scritta non ne ha uno suo (lo eredita). Esc, anche con niente
     di scelto, non chiude il dialogo; Annulla sì, senza scrivere niente. */
  await c.val(`(async()=>{await noteFlush?.();noteMolla();})()`).catch(()=>{});
  file2=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Appunto in Georgia',font:'georgia'},'Testo.');notesReload();noteOpen(r.file,NOTES);return r.file;})()`);
  await wait(`!!NOTES.cur&&NOTES.cur.file===${q(file2)}&&!!NOTES.mde`);const primaDi=await c.val('NOTES.mde.codemirror.getValue()');
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);await c.val(`document.querySelector(${q(D+' [data-sezione="testo"]')}).click()`);
  A.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(D)});return [d.querySelector('[aria-label="Font"]').title,[...d.querySelectorAll('.note-tabella-celle textarea')].every(a=>/Georgia/.test(getComputedStyle(a).fontFamily))];})()`),['Georgia',true],'una tabella nuova ha il font dell’appunto');
  await tasto('Escape','Escape',27);await c.pausa(300);A.equal(await c.val(`!!document.querySelector(${q(D+'[open]')})`),true,'Esc senza niente di scelto NON chiude il dialogo');
  await c.clicca(D+' .note-tabella-bar [aria-label="Annulla"]');await wait(`!document.querySelector(${q(D)})`,'Annulla chiude il dialogo');A.equal(await c.val('NOTES.mde.codemirror.getValue()'),primaDi,'chiuso con Annulla, l’appunto non cambia');
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);await c.clicca(D+' .note-tabella-bar [aria-label="Applica"]');await wait(`!document.querySelector(${q(D)})`);
  A.doesNotMatch(await c.val('NOTES.mde.codemirror.getValue()'),/"font"/,'applicata senza toccare il font, la tabella non ne scrive uno: eredita quello dell’appunto');
  /* Il menu «Stile» (18 novembre 2026, «Menu con stili TUNING»): sopra gli stili pronti, sotto gli stili delle tabelle fatti
     dall'utente in TUNING (solo i suoi: i preinstallati lì si clonano) e «Apri TUNING». Applicato, uno stile di TUNING
     cambia lo stile della tabella e non il testo: il font resta quello dell'appunto. */
  await c.val(`ZainoPreset.salva('tabella',{id:'prova-mia-griglia',nome:'Mia griglia di prova',valore:{borderMode:'grid',borderStyle:'dashed',borderWidth:2,borderColor:'#7c3aed'}})`);
  const STILE=`[...document.querySelectorAll(${q(D+' .note-tabella-bar button')})].find(b=>b.textContent==='Stile')`,MENU='.note-tabella-presets:popover-open';
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);
  await c.val(STILE+'.click()');await wait(`!!document.querySelector(${q(MENU)})`);
  const menuStile=await c.val(`(()=>{const m=document.querySelector(${q(MENU)}),g=m.querySelectorAll('.note-tabella-stili');return {pronti:g[0].children.length>0,titolo:m.querySelector('.note-tabella-titoletto')?.textContent,tuoi:[...(g[1]?.children||[])].map(b=>b.getAttribute('aria-label')),anteprima:!!g[1]?.querySelector('table.note-tabella'),apri:m.querySelector('.note-tabella-apri-tuning')?.textContent,filetti:m.querySelectorAll('.ctx-sep').length};})()`);
  A.deepEqual(menuStile,{pronti:true,titolo:'I tuoi stili · TUNING',tuoi:['Mia griglia di prova'],anteprima:true,apri:'Apri TUNING',filetti:2},'menu Stile: gli stili pronti, i tuoi di TUNING (non i preinstallati) con l’anteprima, «Apri TUNING»');
  await c.val(`[...document.querySelectorAll(${q(MENU+' .tbtn')})].find(b=>b.getAttribute('aria-label')==='Mia griglia di prova').click()`);
  await c.clicca(D+' .note-tabella-bar [aria-label="Applica"]');await wait(`!document.querySelector(${q(D)})`);
  const conStile=await c.val('NOTES.mde.codemirror.getValue()');
  A(/"borderMode":"grid"/.test(conStile)&&/"borderStyle":"dashed"/.test(conStile)&&/"borderColor":"#7c3aed"/.test(conStile)&&!/"font"/.test(conStile),'lo stile di TUNING arriva alla tabella, e il font resta quello dell’appunto: '+conStile.slice(conStile.indexOf('```zaino-tabella'),conStile.indexOf('```zaino-tabella')+300));
  // «Apri TUNING» senza modifiche nel dialogo: il dialogo si chiude e si apre IMPOSTAZIONI › TUNING › Tabelle.
  // ⚠️ Poi le Impostazioni tornano sulla scheda di prima: lasciate su TUNING, prova-campi (tre posti dopo) le riapriva
  // e trovava 1 campo invece di 12 (cancelletto del 18 novembre 2026). Una prova lascia tutto come l'ha trovato.
  const schedaPrima=await c.val(`document.querySelector('#settingsModal .set-tab[aria-selected="true"]')?.dataset.tab||'utente'`);
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);await c.val(STILE+'.click()');await wait(`!!document.querySelector(${q(MENU)})`);
  await c.clicca(MENU+' .note-tabella-apri-tuning');await wait(`!document.querySelector(${q(D)})`,'«Apri TUNING» chiude il dialogo');
  await wait('document.querySelector("[data-tab=tuning]")?.getAttribute("aria-selected")==="true"','IMPOSTAZIONI › TUNING');await wait('document.querySelector(".tuning-tipi [data-tipo=tabella]")?.getAttribute("aria-pressed")==="true"','la sezione delle tabelle');
  await c.val(`document.querySelector('#settingsModal .set-tab[data-tab=${schedaPrima}]').click()`);await wait(`document.querySelector('#settingsModal .set-tab[aria-selected="true"]')?.dataset.tab===${q(schedaPrima)}`,'le Impostazioni tornano sulla scheda di prima');
  await c.clicca('#settingsClose');await c.val(`ZainoPreset.elimina('tabella','prova-mia-griglia')`);
  await c.val('void ZainoSquigUI.apri()');await wait(`!!document.querySelector('.squig-dialog[open] .squig-scelta')`,'la finestra Squig');
  const corniceSquig=await c.val(CORNICE('.squig-dialog'));await c.val(`document.querySelector('.squig-dialog').close()`);await wait(`!document.querySelector('.squig-dialog')`);
  A.deepEqual(corniceTabella,corniceSquig,'il dialogo delle tabelle ha la cornice, il velo e la barra del titolo della finestra Squig');
  A.equal(corniceSquig.raggio,'12px');A.equal(corniceSquig.icone.length,2);
  await c.val('void ZainoDrawablyUI.apri()');await wait(`!!document.querySelector('.drawably-dialog[open] .squig-scelta')`,'la finestra Drawably');
  A.deepEqual(await c.val(`[...new Set([...document.querySelectorAll('.drawably-dialog .zaino-colore')].map(b=>Math.round(b.getBoundingClientRect().width)))]`),[parseFloat(colori.token)].map(Math.round),'in Drawably i campi colore hanno la stessa larghezza, dallo stesso token');
  await sopra('.drawably-dialog .zaino-annulla');A.deepEqual(await c.val(`(()=>{const s=getComputedStyle(document.querySelector('.drawably-dialog .zaino-annulla'));return [s.backgroundColor,s.color];})()`),['rgb(254, 226, 226)','rgb(185, 28, 28)'],'anche in Drawably Annulla al passaggio è rosso');
  await c.val(`document.querySelector('.drawably-dialog').close()`);await wait(`!document.querySelector('.drawably-dialog')`);
  await c.val(`(async()=>{await noteFlush?.();noteMolla();})()`).catch(()=>{});

  // ---- 2. PRESENTA: una tabella degli appunti incollata in una slide ---------------------------
  await c.val("cambiaZaino('biologia',true);bancoForma('uno');bancoAssegna('A','presenta')");await wait('!!document.querySelector("#presentaPane [aria-label=PRESENTAZIONE]")');
  await c.clicca('#presentaPane [aria-label=PRESENTAZIONE]');await c.clicca('#presentaPane .presenta-voci-menu [aria-label="Nuova"]');await wait('document.querySelector("#uiModal[open]")');
  await c.val("document.querySelector('#umInput').value='Incolla dagli appunti';document.querySelector('#umOk').click()");await wait('!!ZainoPresenta.documento');doc=await c.val('ZainoPresenta.documento.id');const fc=await foglio();await wait('document.querySelector(".reveal").dataset.modificaPronta==="true"','il foglio pronto',fc);
  A.deepEqual(await tabelle(),[]);
  // Dal PANNELLO: il testo copiato dall'appunto (qui sopra) diventa un blocco nuovo, col font della cella.
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')`,copiata)),true,'l’incolla è stato preso da PRESENTA');
  await wait(`ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==='table')`,'la tabella incollata nella slide');
  let t=await tabelle();A.equal(t.length,1);A.deepEqual(t[0].table,[['Colonna 1','Colonna 2'],['',''],['','']]);A.deepEqual(t[0].tabella,{version:2,cells:[[{font:G},null],[null,null],[{font:'"Courier New",Courier,monospace'},{font:'"Courier New",Courier,monospace'}]]},'la tabella ricca arriva com’era, font delle celle compresi');
  A.equal(await c.val('ZainoPresenta.documento.schemaVersion'),2);A.deepEqual(await toast(),['Tabella incollata dagli appunti.',true]);
  await wait(`!!document.querySelector('.presenta-slide table th')`,'la tabella disegnata sul foglio',fc);
  A.deepEqual(await fc.val(`[...document.querySelectorAll('.presenta-slide table th')].map(e=>/Georgia/.test(getComputedStyle(e).fontFamily))`),[true,false],'e la slide disegna il font su quella cella sola');
  // Un solo Annulla la toglie.
  await c.clicca('#presentaPane [aria-label="Annulla nella presentazione"]');await wait(`!ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==='table')`,'un Annulla toglie la tabella incollata');A.equal(await c.val('ZainoPresenta.documento.schemaVersion'),1);
  // Dal FOGLIO (l'iframe della slide): lo stesso incolla, con ciò che non passa detto nel toast.
  const strana='Una riga prima.\n\n```zaino-tabella\n'+JSON.stringify({version:1,rows:[['a','b'],['c','d']],header:true,style:{font:'Comic Sans MS,cursive',size:9}})+'\n```';
  /* ⚠️ Il foglio si riprende ADESSO: dopo una modifica di struttura (l'incolla, l'annulla) il foglio può essere
     un documento nuovo, e il collegamento di prima parlerebbe a quello vecchio. */
  fw.close();const fc2=await foglio();await wait('document.querySelector(".reveal").dataset.modificaPronta==="true"&&document.querySelector(".reveal").dataset.bloccato==="false"','il foglio di nuovo pronto',fc2);
  const preso=await fc2.val(INCOLLA('document.body',strana));
  A.equal(preso,true,'nel foglio l’incolla è stato preso: '+q(await fc2.val('({...document.querySelector(".reveal").dataset})')));
  await wait(`ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==='table')`,'la tabella incollata dal foglio');
  t=await tabelle();A.deepEqual([t[0].table,t[0].tabella,t[0].style.fontFamily,t[0].style.fontSize],[[['a','b'],['c','d']],undefined,undefined,12]);
  const detto=await toast();A.equal(detto[1],false,'con gli avvisi il toast non è quello verde');A.match(detto[0],/^Tabella incollata dagli appunti, ma: il testo copiato insieme alla tabella non è stato incollato; il font «Comic Sans MS» non è fra quelli di PRESENTA: la tabella prende quello della slide; il corpo di 9 px è sotto il minimo di una slide: diventa 12 px\.$/);
  // Troppo grande per una slide: si rifiuta dicendo i numeri, e non entra niente.
  const grande='```zaino-tabella\n'+JSON.stringify({version:1,rows:Array.from({length:21},()=>['x','y']),header:true,style:{}})+'\n```';
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')`,grande)),true);await c.pausa(300);
  A.equal((await tabelle()).length,1);A.deepEqual(await toast(),['Una tabella in PRESENTA ha al massimo 20 righe e 10 colonne: questa ne ha 21 e 2.',false]);
  // Ciò che non è una tabella non è affare di questo incolla; e in un campo di testo l'incolla resta del campo.
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')`,'solo parole')),false,'un testo qualunque non viene preso');A.equal((await tabelle()).length,1);
  // ⚠️ La tabella che PRESENTA stessa ha copiato (⌘C sull'oggetto) si incolla come OGGETTO di PRESENTA, non come «tabella dagli appunti».
  const id=await c.val(`ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==='table').id`);await c.val(`ZainoPresenta.selezionaOggetto(${q(id)})`);
  await c.val(`document.getElementById('presentaPane').dispatchEvent(new KeyboardEvent('keydown',{key:'c',metaKey:true,bubbles:true,cancelable:true}))`);await c.pausa(300);
  const mia=await c.val(`(()=>{const b=ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==='table'),f=PresentaModello.sfondoSlide(ZainoPresenta.documento,ZainoPresenta.documento.stacks[0].slides[0]).background||'#ffffff';return AppuntiTabelle.scrivi(AppuntiTabelle.daPresenta({...b,style:{...b.style,color:b.style?.color||PresentaModello.contrasto(f)}},ZainoPresenta.documento.settings,f,PresentaModello.CARATTERI[b.style?.fontFamily||ZainoPresenta.documento.settings.fontFamily||'zaino'].css));})()`);
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')`,mia)),true);await wait(`ZainoPresenta.documento.stacks[0].slides[0].blocks.filter(b=>b.type==='table').length===2`,'l’oggetto copiato in PRESENTA incollato');
  t=await tabelle();A.equal(t[1].style.fontSize,12,'è l’oggetto di PRESENTA, col suo stile, non una conversione dagli appunti');A.notEqual((await toast())?.[0],'Tabella incollata dagli appunti.');
  console.log('✓ La scelta nel dialogo (clic, doppio clic, Esc che spegne la scelta e non chiude mai, ⌘/Ctrl e Maiuscolo, pallini che si spengono, angolo, segni + e ×, misure che seguono la scelta, campi tarati, font della scelta, font dell’appunto nella tabella nuova, menu Stile con gli stili di TUNING) e tabella degli appunti incollata in una slide dal pannello e dal foglio: ricca, con avvisi, rifiutata se troppo grande, e l’oggetto di PRESENTA resta un oggetto');
 }finally{
  fw?.close();
  /* ⚠️ La presentazione della prova si CHIUDE e si TOGLIE: lasciata nello zaino, la prova di PRESENTA che gira
     dopo cercava i suoi media nella presentazione sbagliata e cadeva su un file che non c'è (visto il 17
     novembre con questa prova in testa alla catena). */
  await c.val(`(async()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());try{noteMolla();}catch(e){}try{if(ZainoPresenta.documento){await ZainoPresenta.flush();await ZainoPresenta.chiudi();}}catch(e){}})()`);
  if(doc)await c.val(`vault.presentazioni.comando({azione:'elimina',corso:'biologia',id:${q(doc)}})`);
  await c.val(`localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};BANCO.attivo=${q(prima.attivo)};bancoDisegna()`);
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);
  if(file2)require('../../lib/appunti').remove(vault,'biologia',file2);
 }
 c.ws().close();
})().catch(e=>{console.error(e);fw?.close();c.ws()?.close();process.exitCode=1;});
