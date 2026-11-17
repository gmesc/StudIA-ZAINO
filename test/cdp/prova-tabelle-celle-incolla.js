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
  const STATO=`(()=>{const d=document.querySelector(${q(D)}),aree=[...d.querySelectorAll('.note-tabella-celle textarea')];return {scelte:aree.filter(a=>a.parentElement.classList.contains('attiva')).map(a=>a.getAttribute('aria-label')),aperte:aree.filter(a=>!a.readOnly).map(a=>a.getAttribute('aria-label')),pallini:[...d.querySelectorAll('.note-tabella-pallino[aria-pressed=true]')].map(p=>p.getAttribute('aria-label')),ambito:d.querySelector('[aria-label="Applica a"] svg')?.dataset.ambito||null,cornice:!!d.querySelector('.note-tabella-selezione'),aperto:d.open};})()`;
  await c.val(`document.querySelector(${q(D+' [data-sezione="testo"]')}).click()`);
  A.deepEqual(await c.val(STATO),{scelte:[],aperte:[],pallini:[],ambito:'tabella',cornice:false,aperto:true},'all’apertura niente è scelto: «Applica a» dice tutta la tabella');
  A.equal(await c.val(`document.activeElement.getAttribute('aria-label')`),'Tutta la tabella','il fuoco sul pallino dell’angolo');
  // La scheda Testo: UN blocco su una riga, senza titoletto; un Font solo; «Applica a» in fondo.
  const TESTO=`(()=>{const o=document.querySelector(${q(D+' .note-tabella-opzioni')});return {titoletti:[...o.querySelectorAll('.note-tabella-cella-attiva>strong')].map(x=>x.textContent),etichette:[...o.querySelectorAll('.presenta-campo>span:first-child,.note-tabella-titoletto')].map(x=>x.textContent),font:[...o.querySelectorAll('.presenta-carattere>.tbtn')].map(x=>x.getAttribute('aria-label')),testo:o.textContent.includes('Tutta la tabella'),scorre:o.scrollHeight>o.clientHeight+1,righe:new Set([...o.querySelectorAll('.presenta-tipografia>*')].map(e=>Math.round(e.getBoundingClientRect().bottom))).size};})()`;
  A.deepEqual(await c.val(TESTO),{titoletti:[],etichette:['Font','Peso','Dimensione','Interlinea','Allineamento','Applica a'],font:['Font'],testo:false,scorre:false,righe:1},'scheda Testo: niente «Tutta la tabella», niente font della cella, tutto su una riga');
  // «Applica a» è il bottone-menu a icone degli allineamenti (ZainoTipografia), non un controllo nuovo.
  const vestito=n=>`(()=>{const e=document.querySelector(${q(D)}+' [aria-label="${n}"]'),x=getComputedStyle(e);return [e.className,e.parentElement.className,x.height,x.backgroundImage.slice(0,40),x.paddingRight,x.borderTopWidth+' '+x.borderTopStyle,e.getAttribute('aria-haspopup'),Math.round(e.getBoundingClientRect().width)].join(' | ');})()`;
  A.equal(await c.val(vestito('Applica a')),await c.val(vestito('Allineamento del testo')),'«Applica a» ha la veste del bottone dell’allineamento: bordo, chevron, misure');
  // Annulla e Applica: di sola icona nella barra del titolo, e il piede non c'è più.
  A.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(D)});return {piede:!!d.querySelector('.note-tabella-piede'),barra:[...d.querySelector(':scope>.tbar').children].map(e=>e.getAttribute('aria-label')||e.textContent),icone:['Annulla','Applica'].map(n=>{const b=d.querySelector(':scope>.tbar [aria-label="'+n+'"]');return !!b.querySelector('svg')&&b.textContent.trim()===''&&b.title===n;})};})()`),{piede:false,barra:['Tabella','Stile','','Annulla','Applica'],icone:[true,true]},'Annulla e Applica: icone a destra nella barra del titolo, come in Squig');
  const tasto=async(key,code,vk)=>{for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:vk});};
  const doppio=async sel=>{const p=await c.val(`(()=>{const r=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);for(const n of [1,2])for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:'left',clickCount:n});};
  const C11=D+' [aria-label="Riga 1 · Colonna 1"]',valore=sel=>c.val(`document.querySelector(${q(sel)}).value`);
  // Un clic SCEGLIE la cella e non la apre: ciò che si scrive non entra.
  await c.clicca(C11);A.deepEqual(await c.val(STATO),{scelte:['Riga 1 · Colonna 1'],aperte:[],pallini:[],ambito:'cella',cornice:false,aperto:true},'un clic sceglie la cella');
  await c.invia('Input.insertText',{text:'X'});A.equal(await valore(C11),'Colonna 1','scelta ma chiusa, la cella non prende ciò che si scrive');
  // Il doppio clic la APRE: ora si scrive.
  await doppio(C11);A.deepEqual((await c.val(STATO)).aperte,['Riga 1 · Colonna 1'],'il doppio clic apre la cella');
  await c.invia('Input.insertText',{text:'!'});A.equal(await valore(C11),'Colonna 1!','aperta, la cella prende ciò che si scrive (il cursore in fondo)');
  // Esc a strati: prima si smette di scrivere (la cella resta scelta), poi la scelta si spegne; il dialogo resta aperto.
  await tasto('Escape','Escape',27);A.deepEqual(await c.val(STATO),{scelte:['Riga 1 · Colonna 1'],aperte:[],pallini:[],ambito:'cella',cornice:false,aperto:true},'Esc: si smette di scrivere, la cella resta scelta');
  await tasto('Escape','Escape',27);A.deepEqual(await c.val(STATO),{scelte:[],aperte:[],pallini:[],ambito:'tabella',cornice:false,aperto:true},'Esc di nuovo: la scelta si spegne, il dialogo resta');
  // Da tastiera: Tab porta alla cella dopo e la SCEGLIE (col mouse sceglie il clic; il fuoco rimesso da un menu non sceglie niente).
  await tasto('Tab','Tab',9);A.deepEqual((await c.val(STATO)).scelte,['Riga 1 · Colonna 2'],'Tab porta alla cella dopo e la sceglie');
  /* Un clic FUORI dalla cella aperta la richiude (qui sul titolo del dialogo). ⚠️ Non sull'etichetta «Prima riga
     di intestazione»: un clic lì accende o spegne la casella, e la tabella perdeva l'intestazione. */
  await doppio(C11);await c.clicca(D+' .note-tabella-bar strong');A.deepEqual((await c.val(STATO)).aperte,[],'un clic fuori richiude la cella');
  await c.invia('Input.insertText',{text:'?'});A.equal(await valore(C11),'Colonna 1!','richiusa, non prende più niente');
  await c.val(`(()=>{const e=document.querySelector(${q(C11)});e.readOnly=false;e.value='Colonna 1';e.dispatchEvent(new Event('input'));})()`);
  // Il font segue la SCELTA: con la cella scelta, solo quella cella.
  const scegliFont=async nome=>{await c.clicca(D+' [aria-label="Font"]');await wait(`!!document.querySelector(${q(D+' .presenta-lista-caratteri')})`);await c.val(`document.querySelector(${q(D+' .presenta-lista-caratteri [aria-label='+JSON.stringify(nome)+']')}).scrollIntoView({block:'center'})`);await c.clicca(D+' .presenta-lista-caratteri [aria-label='+q(nome)+']');await wait(`!document.querySelector(${q(D+' .presenta-lista-caratteri')})`);};
  const fontCelle=(f='Georgia')=>c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-celle textarea')})].map(a=>new RegExp(${q(f)}).test(a.style.fontFamily))`);
  await c.clicca(C11);await scegliFont('Georgia');
  A.deepEqual(await fontCelle(),[true,false,false,false,false,false],'con una cella scelta il font va a quella cella sola');
  A.equal(await c.val(`document.querySelector(${q(D+' [aria-label="Font"]')}).title`),'Georgia','e il campo mostra il font della cella');
  // I pallini: il primo clic sceglie, il secondo spegne. Riga 3 e la sua cornice.
  const R3=D+' .note-tabella-pallino[data-asse="riga"][data-i="2"]';
  await c.clicca(R3);A.deepEqual(await c.val(STATO),{scelte:[],aperte:[],pallini:['Riga 3'],ambito:'riga',cornice:true,aperto:true},'il pallino sceglie la riga');
  await c.clicca(R3);A.deepEqual(await c.val(STATO),{scelte:[],aperte:[],pallini:[],ambito:'tabella',cornice:false,aperto:true},'il secondo clic sullo stesso pallino spegne la scelta');
  await c.clicca(R3);await scegliFont('Courier');A.deepEqual(await fontCelle('Courier'),[false,false,false,false,true,true],'con la riga scelta, il font va a tutte le sue celle');
  // Il pallino dell'angolo: tutta la tabella, con la cornice intorno a tutte le celle; al secondo clic si spegne.
  const ANGOLO=D+' .note-tabella-pallino[data-asse="tabella"]';
  await c.clicca(ANGOLO);A.deepEqual(await c.val(STATO),{scelte:[],aperte:[],pallini:['Tutta la tabella'],ambito:'tabella',cornice:true,aperto:true},'il pallino dell’angolo sceglie tutta la tabella');
  A.equal(await c.val(`(()=>{const g=document.querySelector(${q(D+' .note-tabella-celle')}),k=g.querySelector('.note-tabella-selezione').getBoundingClientRect(),a=[...g.querySelectorAll('.note-tabella-cella')].map(e=>e.getBoundingClientRect());return Math.max(Math.abs(k.left-Math.min(...a.map(r=>r.left))),Math.abs(k.top-Math.min(...a.map(r=>r.top))),Math.abs(k.right-Math.max(...a.map(r=>r.right))),Math.abs(k.bottom-Math.max(...a.map(r=>r.bottom))))<=1.5;})()`),true,'la cornice gira intorno a tutte le celle');
  await c.clicca(ANGOLO);A.deepEqual((await c.val(STATO)).pallini,[],'e al secondo clic si spegne');
  /* «Applica a»: la barra delle quattro icone, nell'ordine cella, riga, colonna, tabella; accesa quella in uso;
     sceglierne una cambia la scelta a partire dall'ultima cella toccata (qui la riga 3, colonna 1 non è stata
     toccata: l'ultima è riga 1, colonna 1). Le mediane fra due quarti pieni sono del fondo del pannello. */
  await c.clicca(C11);
  for(const tema of ['chiaro','scuro']){await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.clicca(D+' [aria-label="Applica a"]');await wait(`!!document.querySelector('.presenta-menu-allineamento:popover-open')`);
   const barra=await c.val(`(()=>{const p=document.querySelector('.presenta-menu-allineamento:popover-open'),fondo=getComputedStyle(document.querySelector(${q(D)})).backgroundColor;return [...p.querySelectorAll('.tbtn')].map(b=>{const s=b.querySelector('svg'),ch=s.querySelector('[data-mediana=chiara]');return [b.getAttribute('aria-label'),s.dataset.ambito,b.getAttribute('aria-pressed'),ch?(ch.getAttribute('d').match(/M/g).length+':'+(getComputedStyle(ch).stroke===fondo)):'0'].join(' ');});})()`);
   A.deepEqual(barra,['Applica a · Cella cella true 0','Applica a · Riga riga false 1:true','Applica a · Colonna colonna false 1:true','Applica a · Tutta la tabella tabella false 4:true'],'«Applica a» ('+tema+'): quattro icone, la cella accesa, le mediane chiare fra i quarti pieni');
   await tasto('Escape','Escape',27);await wait(`!document.querySelector('.presenta-menu-allineamento')`);A.equal(await c.val(`document.querySelector(${q(D)}).open&&!!document.querySelector(${q(D)}+' .note-tabella-cella.attiva')`),true,'Esc chiude il menu, non tocca la scelta né il dialogo');}
  await c.val(`document.documentElement.dataset.theme='chiaro'`);
  await c.clicca(D+' [aria-label="Applica a"]');await wait(`!!document.querySelector('.presenta-menu-allineamento:popover-open')`);await c.clicca('.presenta-menu-allineamento [aria-label="Applica a · Colonna"]');
  A.deepEqual(await c.val(STATO),{scelte:[],aperte:[],pallini:['Colonna 1'],ambito:'colonna',cornice:true,aperto:true},'«Applica a · Colonna» sceglie la colonna dell’ultima cella toccata, come il suo pallino');
  // Le altre schede: niente font della cella da nessuna parte; la griglia allo stesso posto, nessuna scorre.
  A.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(D)}),out={};for(const z of ['colore','tabella','bordi','testo']){d.querySelector('[data-sezione="'+z+'"]').click();const o=d.querySelector('.note-tabella-opzioni');out[z]=[d.querySelectorAll('[aria-label="Font della cella"]').length,Math.round(d.querySelector('.note-tabella-celle').getBoundingClientRect().top),o.scrollHeight>o.clientHeight+1];}const g=out.testo[1];return Object.entries(out).map(([k,v])=>k+':'+v[0]+':'+(v[1]===g)+':'+v[2]);})()`),['colore:0:true:false','tabella:0:true:false','bordi:0:true:false','testo:0:true:false'],'nessun font della cella; la griglia è allo stesso posto in ogni scheda e nessuna scorre');
  /* La veste delle finestre Squig e Drawably (richiesta dell'utente): la stessa cornice, lo stesso velo, la
     stessa barra del titolo con le due icone a destra. Si misura qui e si confronta con Squig più sotto. */
  const CORNICE=sel=>`(()=>{const d=document.querySelector(${q(sel)}),s=getComputedStyle(d),r=d.getBoundingClientRect(),b=d.querySelector(':scope>.tbar'),t=b.querySelector('strong'),bs=getComputedStyle(b);return {larga:Math.round(r.width),alta:Math.round(r.height),centrata:Math.abs((r.left+r.right)/2-innerWidth/2)<1&&Math.abs((r.top+r.bottom)/2-innerHeight/2)<1,margine:s.padding,raggio:s.borderRadius,bordo:s.border,fondo:s.backgroundColor,velo:getComputedStyle(d,'::backdrop').backgroundColor,titolo:[getComputedStyle(t).fontSize,getComputedStyle(t).fontWeight,Math.round(t.getBoundingClientRect().left-r.left)].join(' '),barra:[Math.round(b.getBoundingClientRect().height),bs.borderBottom,bs.padding].join(' '),icone:[...b.querySelectorAll(':scope>.tbtn')].filter(x=>x.querySelector('svg')&&!x.textContent.trim()).map(x=>{const q=x.getBoundingClientRect();return Math.round(q.width)+'×'+Math.round(q.height)+' a '+Math.round(r.right-q.right);})};})()`;
  const corniceTabella=await c.val(CORNICE(D));
  await c.clicca(D+' .note-tabella-bar [aria-label="Applica"]');await wait(`!document.querySelector(${q(D)})`);
  const sorgente=await c.val('NOTES.mde.codemirror.getValue()');A.match(sorgente,/"cells":\[\[\{"font":"Georgia,\\"Times New Roman\\",serif"\},null\]/,'il font della cella sta nell’appunto');
  // Sul foglio A4 dell'appunto: disegnata dallo stesso modulo, col font su quella cella sola.
  await c.val(`AppuntiA4.scegli(NOTES,'a4')`);await wait(`!!document.querySelector('#noteHost .note-a4-paper .note-tabella th')`,'la tabella sul foglio A4 dell’appunto');
  A.deepEqual(await c.val(`[...document.querySelectorAll('#noteHost .note-a4-paper .note-tabella th')].map(e=>/Georgia/.test(getComputedStyle(e).fontFamily))`),[true,false],'e l’appunto la disegna col font su quella cella sola');
  await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);await wait(`!AppuntiA4.attiva(NOTES)`);
  const copiata=sorgente.slice(sorgente.indexOf('```zaino-tabella'),sorgente.indexOf('```',sorgente.indexOf('```zaino-tabella')+3)+3);A.match(copiata,/^```zaino-tabella\n\{.*\}\n```$/s);
  /* Una tabella NUOVA ha il font dell'appunto (richiesta dell'utente): in un appunto in Georgia il dialogo mostra
     Georgia e le celle sono in Georgia, e la tabella scritta non ne ha uno suo (lo eredita). Esc, con niente
     di scelto, chiude il dialogo senza scrivere niente. */
  await c.val(`(async()=>{await noteFlush?.();noteMolla();})()`).catch(()=>{});
  file2=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Appunto in Georgia',font:'georgia'},'Testo.');notesReload();noteOpen(r.file,NOTES);return r.file;})()`);
  await wait(`!!NOTES.cur&&NOTES.cur.file===${q(file2)}&&!!NOTES.mde`);const primaDi=await c.val('NOTES.mde.codemirror.getValue()');
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);await c.val(`document.querySelector(${q(D+' [data-sezione="testo"]')}).click()`);
  A.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(D)});return [d.querySelector('[aria-label="Font"]').title,[...d.querySelectorAll('.note-tabella-celle textarea')].every(a=>/Georgia/.test(getComputedStyle(a).fontFamily))];})()`),['Georgia',true],'una tabella nuova ha il font dell’appunto');
  await tasto('Escape','Escape',27);await wait(`!document.querySelector(${q(D)})`,'Esc senza scelta chiude il dialogo');A.equal(await c.val('NOTES.mde.codemirror.getValue()'),primaDi,'chiuso con Esc, l’appunto non cambia');
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);await c.clicca(D+' .note-tabella-bar [aria-label="Applica"]');await wait(`!document.querySelector(${q(D)})`);
  A.doesNotMatch(await c.val('NOTES.mde.codemirror.getValue()'),/"font"/,'applicata senza toccare il font, la tabella non ne scrive uno: eredita quello dell’appunto');
  await c.val('void ZainoSquigUI.apri()');await wait(`!!document.querySelector('.squig-dialog[open] .squig-scelta')`,'la finestra Squig');
  const corniceSquig=await c.val(CORNICE('.squig-dialog'));await c.val(`document.querySelector('.squig-dialog').close()`);await wait(`!document.querySelector('.squig-dialog')`);
  A.deepEqual(corniceTabella,corniceSquig,'il dialogo delle tabelle ha la cornice, il velo e la barra del titolo della finestra Squig');
  A.equal(corniceSquig.raggio,'12px');A.equal(corniceSquig.icone.length,2);
  await c.val(`(async()=>{await noteFlush?.();noteMolla();})()`).catch(()=>{});

  // ---- 2. PRESENTA: una tabella degli appunti incollata in una slide ---------------------------
  await c.val("cambiaZaino('biologia',true);bancoForma('uno');bancoAssegna('A','presenta')");await wait('!!document.querySelector("#presentaPane [aria-label=Documento]")');
  await c.clicca('#presentaPane [aria-label=Documento]');await c.clicca('#presentaPane [aria-label="Nuova presentazione"]');await wait('document.querySelector("#uiModal[open]")');
  await c.val("document.querySelector('#umInput').value='Incolla dagli appunti';document.querySelector('#umOk').click()");await wait('!!ZainoPresenta.documento');doc=await c.val('ZainoPresenta.documento.id');const fc=await foglio();await wait('document.querySelector(".reveal").dataset.modificaPronta==="true"','il foglio pronto',fc);
  A.deepEqual(await tabelle(),[]);
  // Dal PANNELLO: il testo copiato dall'appunto (qui sopra) diventa un blocco nuovo, col font della cella.
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=Documento]')`,copiata)),true,'l’incolla è stato preso da PRESENTA');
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
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=Documento]')`,grande)),true);await c.pausa(300);
  A.equal((await tabelle()).length,1);A.deepEqual(await toast(),['Una tabella in PRESENTA ha al massimo 20 righe e 10 colonne: questa ne ha 21 e 2.',false]);
  // Ciò che non è una tabella non è affare di questo incolla; e in un campo di testo l'incolla resta del campo.
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=Documento]')`,'solo parole')),false,'un testo qualunque non viene preso');A.equal((await tabelle()).length,1);
  // ⚠️ La tabella che PRESENTA stessa ha copiato (⌘C sull'oggetto) si incolla come OGGETTO di PRESENTA, non come «tabella dagli appunti».
  const id=await c.val(`ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==='table').id`);await c.val(`ZainoPresenta.selezionaOggetto(${q(id)})`);
  await c.val(`document.getElementById('presentaPane').dispatchEvent(new KeyboardEvent('keydown',{key:'c',metaKey:true,bubbles:true,cancelable:true}))`);await c.pausa(300);
  const mia=await c.val(`(()=>{const b=ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==='table'),f=PresentaModello.sfondoSlide(ZainoPresenta.documento,ZainoPresenta.documento.stacks[0].slides[0]).background||'#ffffff';return AppuntiTabelle.scrivi(AppuntiTabelle.daPresenta({...b,style:{...b.style,color:b.style?.color||PresentaModello.contrasto(f)}},ZainoPresenta.documento.settings,f,PresentaModello.CARATTERI[b.style?.fontFamily||ZainoPresenta.documento.settings.fontFamily||'zaino'].css));})()`);
  A.equal(await c.val(INCOLLA(`document.querySelector('#presentaPane [aria-label=Documento]')`,mia)),true);await wait(`ZainoPresenta.documento.stacks[0].slides[0].blocks.filter(b=>b.type==='table').length===2`,'l’oggetto copiato in PRESENTA incollato');
  t=await tabelle();A.equal(t[1].style.fontSize,12,'è l’oggetto di PRESENTA, col suo stile, non una conversione dagli appunti');A.notEqual((await toast())?.[0],'Tabella incollata dagli appunti.');
  console.log('✓ La scelta nel dialogo (clic, doppio clic, Esc a strati, pallini che si spengono, angolo, «Applica a» a quattro quarti, font della scelta, font dell’appunto nella tabella nuova) e tabella degli appunti incollata in una slide dal pannello e dal foglio: ricca, con avvisi, rifiutata se troppo grande, e l’oggetto di PRESENTA resta un oggetto');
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
