'use strict';
/* Due richieste dell'utente del 17 novembre 2026, il CABLAGGIO (la logica è in test/tabelle-presenta.js e
   test/appunti-tabelle.js):
   1. «nell'editor tabelle di Presenta e Appunti permetti di modificare il font di singole celle»: nella
      scheda Testo, sotto «Tutta la tabella», il font della cella attiva (o della riga o colonna scelta), con
      lo stesso bottone-menu del font della tabella; «Applica a» riga e colonna; «Come la tabella» lo toglie;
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
 const prima=await c.val(`({banco:bancoStato(),attivo:BANCO.attivo,memoria:{...localStorage}})`);let file,doc;
 try{
  // ---- 1. APPUNTI: il font di una cella -------------------------------------------------------
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Font delle celle'},'Prima della tabella.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait('!!NOTES.cur&&!!NOTES.mde');await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);
  /* Le celle hanno la loro altezza appena il dialogo si apre, anche se la finestra non ha il fuoco del sistema
     (lì l'evento di fuoco non arriva, e restavano alte 12 px col testo tagliato). */
  A(await c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-celle textarea')})].every(a=>a.offsetHeight>=30)`),'le celle sono misurate all’apertura del dialogo');
  await c.val(`document.querySelector(${q(D+' [data-sezione="testo"]')}).click()`);
  const CELLA=`(()=>{const o=document.querySelector(${q(D+' .note-tabella-opzioni')}),b=[...o.querySelectorAll('.note-tabella-cella-attiva')].at(-1);return {blocchi:[...o.querySelectorAll('.note-tabella-cella-attiva>strong')].map(x=>x.textContent),titolo:b.querySelector('strong').textContent,font:[...b.querySelectorAll('.presenta-carattere>.tbtn')].map(x=>x.getAttribute('aria-label')),colori:[...b.querySelectorAll('.zaino-colore')].map(x=>x.getAttribute('aria-label')),bottoni:[...b.querySelectorAll('.note-tabella-applica-bottoni .tbtn')].map(x=>x.textContent),scorre:o.scrollHeight>o.clientHeight+1,righe:new Set([...b.querySelectorAll('.presenta-tipografia>*')].map(e=>Math.round(e.getBoundingClientRect().bottom))).size};})()`;
  A.deepEqual(await c.val(CELLA),{blocchi:['Tutta la tabella','Intestazione · colonna 1'],titolo:'Intestazione · colonna 1',font:['Font della cella'],colori:[],bottoni:['riga','colonna'],scorre:false,righe:1},
   'nella scheda Testo, sotto «Tutta la tabella», il blocco della cella attiva: il font e «Applica a» riga e colonna; su una riga sola, senza far scorrere l’area delle opzioni');
  // Lo stesso bottone-menu del font della tabella: stesse classi, stesso chevron, stessa altezza (lo si confronta con quello della scheda Testo).
  const vestito=n=>`(()=>{const e=document.querySelector(${q(D)}+' [aria-label="${n}"]'),x=getComputedStyle(e);return [e.className,e.parentElement.className,x.height,x.fontSize,x.backgroundImage.slice(0,40),x.paddingRight,x.borderTopWidth+' '+x.borderTopStyle,e.getAttribute('aria-haspopup'),Math.round(e.getBoundingClientRect().width)].join(' | ');})()`;
  A.equal(await c.val(vestito('Font della cella')),await c.val(vestito('Font')),'il font della cella è il bottone-menu del font della tabella, non un controllo nuovo');
  // Allineati in colonna: il font della cella sta sotto quello della tabella, stesso bordo sinistro.
  A.equal(await c.val(`Math.round(document.querySelector(${q(D+' [aria-label="Font della cella"]')}).getBoundingClientRect().left-document.querySelector(${q(D+' [aria-label="Font"]')}).getBoundingClientRect().left)`),0,'il font della cella è in colonna con quello della tabella');
  // Le altre schede restano com'erano, e la griglia non salta: stessa posizione in tutte e quattro.
  A.deepEqual(await c.val(`(()=>{const d=document.querySelector(${q(D)}),out={};for(const z of ['colore','tabella','bordi','testo']){d.querySelector('[data-sezione="'+z+'"]').click();const o=d.querySelector('.note-tabella-opzioni');out[z]=[d.querySelectorAll('[aria-label="Font della cella"]').length,Math.round(d.querySelector('.note-tabella-celle').getBoundingClientRect().top),o.scrollHeight>o.clientHeight+1];}const g=out.testo[1];return Object.entries(out).map(([k,v])=>k+':'+v[0]+':'+(v[1]===g)+':'+v[2]);})()`),['colore:0:true:false','tabella:0:true:false','bordi:0:true:false','testo:1:true:false'],'il font della cella sta solo nella scheda Testo; la griglia è allo stesso posto in ogni scheda e nessuna scorre');
  const scegliFont=async nome=>{await c.clicca(D+' [aria-label="Font della cella"]');await wait(`!!document.querySelector(${q(D+' .presenta-lista-caratteri')})`);await c.val(`document.querySelector(${q(D+' .presenta-lista-caratteri [aria-label='+JSON.stringify(nome)+']')}).scrollIntoView({block:'center'})`);await c.clicca(D+' .presenta-lista-caratteri [aria-label='+q(nome)+']');await wait(`!document.querySelector(${q(D+' .presenta-lista-caratteri')})`);};
  const fontCelle=()=>c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-celle textarea')})].map(a=>/Georgia/.test(a.style.fontFamily))`);
  await scegliFont('Georgia');
  A.deepEqual(await fontCelle(),[true,false,false,false,false,false],'la cella attiva prende Georgia, le altre no');
  A.equal(await c.val(`document.querySelector(${q(D+' [aria-label="Font della cella"]')}).title`),'Georgia');
  let cella=await c.val(CELLA);A.deepEqual([cella.bottoni,cella.scorre,cella.righe],[['Come la tabella','riga','colonna'],false,1],'ora c’è anche «Come la tabella», sempre su una riga e senza scorrere');
  await c.val(`document.querySelector(${q(D+' [aria-label="Applica a tutta la riga"]')}).click()`);
  A.deepEqual(await fontCelle(),[true,true,false,false,false,false],'«Applica a» riga porta il font a tutta la riga');
  // Un'altra cella: il blocco segue la cella attiva e mostra il font che HA (quello della tabella), senza «Come la tabella».
  await c.val(`document.querySelector(${q(D+' textarea[data-riga="1"][data-colonna="0"]')}).focus()`);cella=await c.val(CELLA);
  A.deepEqual([cella.titolo,cella.bottoni],['Cella attiva · riga 2, colonna 1',['riga','colonna']]);A.notEqual(await c.val(`document.querySelector(${q(D+' [aria-label="Font della cella"]')}).title`),'Georgia');
  await c.val(`document.querySelector(${q(D+' textarea[data-riga="0"][data-colonna="1"]')}).focus()`);
  await c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-opzioni .tbtn')})].find(b=>b.textContent==='Come la tabella').click()`);
  A.deepEqual(await fontCelle(),[true,false,false,false,false,false],'«Come la tabella» toglie il font proprio di quella cella');
  // Con una riga scelta (il suo numero) il font vale per tutte le sue celle.
  await c.clicca(D+' .note-tabella-pallino[data-asse="riga"][data-i="2"]');await c.val(`document.querySelector(${q(D+' [data-sezione="testo"]')}).click()`);cella=await c.val(CELLA);A.deepEqual([cella.titolo,cella.bottoni,cella.scorre],['Riga 3 · tutte le sue celle',[],false]);
  await scegliFont('Courier');A.deepEqual(await c.val(`[...document.querySelectorAll(${q(D+' .note-tabella-celle textarea')})].map(a=>/Courier/.test(a.style.fontFamily))`),[false,false,false,false,true,true],'con una riga scelta, il font è di tutte le sue celle');
  await c.clicca(D+' .note-tabella-piede .acc');await wait(`!document.querySelector(${q(D)})`);
  const sorgente=await c.val('NOTES.mde.codemirror.getValue()');A.match(sorgente,/"cells":\[\[\{"font":"Georgia,\\"Times New Roman\\",serif"\},null\]/,'il font della cella sta nell’appunto');
  // Sul foglio A4 dell'appunto: disegnata dallo stesso modulo, col font su quella cella sola.
  await c.val(`AppuntiA4.scegli(NOTES,'a4')`);await wait(`!!document.querySelector('#noteHost .note-a4-paper .note-tabella th')`,'la tabella sul foglio A4 dell’appunto');
  A.deepEqual(await c.val(`[...document.querySelectorAll('#noteHost .note-a4-paper .note-tabella th')].map(e=>/Georgia/.test(getComputedStyle(e).fontFamily))`),[true,false],'e l’appunto la disegna col font su quella cella sola');
  await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);await wait(`!AppuntiA4.attiva(NOTES)`);
  const copiata=sorgente.slice(sorgente.indexOf('```zaino-tabella'),sorgente.indexOf('```',sorgente.indexOf('```zaino-tabella')+3)+3);A.match(copiata,/^```zaino-tabella\n\{.*\}\n```$/s);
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
  console.log('✓ Font di singole celle (bottone-menu del font, riga, «Come la tabella», appunto e anteprima) e tabella degli appunti incollata in una slide dal pannello e dal foglio: ricca, con avvisi, rifiutata se troppo grande, e l’oggetto di PRESENTA resta un oggetto');
 }finally{
  fw?.close();
  /* ⚠️ La presentazione della prova si CHIUDE e si TOGLIE: lasciata nello zaino, la prova di PRESENTA che gira
     dopo cercava i suoi media nella presentazione sbagliata e cadeva su un file che non c'è (visto il 17
     novembre con questa prova in testa alla catena). */
  await c.val(`(async()=>{document.querySelectorAll('dialog[open]').forEach(d=>d.close());try{noteMolla();}catch(e){}try{if(ZainoPresenta.documento){await ZainoPresenta.flush();await ZainoPresenta.chiudi();}}catch(e){}})()`);
  if(doc)await c.val(`vault.presentazioni.comando({azione:'elimina',corso:'biologia',id:${q(doc)}})`);
  await c.val(`localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};BANCO.attivo=${q(prima.attivo)};bancoDisegna()`);
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);
 }
 c.ws().close();
})().catch(e=>{console.error(e);fw?.close();c.ws()?.close();process.exitCode=1;});
