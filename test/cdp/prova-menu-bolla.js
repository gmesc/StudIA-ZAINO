'use strict';
/* Il menu a bolla al posto dell'elenco nativo delle tendine (interfaccia/menu-bolla.js): il CABLAGGIO.
   La logica — quali voci, quale scelta, dove va il fuoco, dove si posa la bolla, il valore non più
   disponibile — è provata in Node (test/menu-bolla.js). Qui si guarda che un clic VERO su un select
   apra la bolla dell'app e non l'elenco del sistema, che la bolla sia quella di sempre (fondo verde e
   spunta, nei due temi), che tastiera e fuoco facciano ciò che faceva il select, e che la scelta
   arrivi a chi ascolta il `change` una volta sola.
   La superficie guardata a fondo è il dialogo delle tabelle di APPUNTI (Peso, Interlinea, Bordi);
   in coda il conto di tutta la pagina — nessuna tendina nativa, salvo le dichiarate — e una
   tendina di barra. Le altre superfici le percorre prova-menu-bolla-app.js. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(s,che){for(let i=0;i<160;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+(che||s));}
const D='.note-tabella-dialog',BOLLA=D+' .menu-bolla:popover-open',sel=nome=>D+' select[aria-label='+q(nome)+']';
const TASTI={ArrowDown:40,ArrowUp:38,Home:36,End:35,Escape:27,Enter:13,Tab:9};
async function tasto(key){const lettera=key.length===1,p={key,code:lettera?'Key'+key.toUpperCase():key,windowsVirtualKeyCode:lettera?key.toUpperCase().charCodeAt(0):TASTI[key]};
 await c.invia('Input.dispatchKeyEvent',{type:'keyDown',...p,...(key==='Enter'?{text:'\r'}:{})});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',...p});}
const sezione=s=>c.val(`document.querySelector(${q(D+' [data-sezione="'+s+'"]')}).click()`);
const voci=()=>c.val(`[...document.querySelectorAll(${q(BOLLA+' [role=menuitemradio]')})].map(b=>(b.getAttribute('aria-label')||b.textContent)+(b.getAttribute('aria-checked')==='true'?' ✓':'')+(b.getAttribute('aria-disabled')==='true'?' (spenta)':''))`);
const fuoco=()=>c.val(`(()=>{const e=document.activeElement;return e?.getAttribute('role')==='menuitemradio'?e.textContent:e?.tagName+(e?.getAttribute('aria-label')?':'+e.getAttribute('aria-label'):'');})()`);
const aperta=()=>c.val(`!!document.querySelector(${q(BOLLA)})`);
/* ⚠️ Se la bolla non arriva, il rosso dice anche se si è aperto l'elenco NATIVO (`:open` sul select):
   è la differenza fra «il cablaggio non c'è» e «la bolla si è chiusa da sola». */
async function apri(nome){await c.clicca(sel(nome));for(let i=0;i<50;i++){if(await aperta())return;await c.pausa(80);}
 throw Error('la bolla di «'+nome+'» non si è aperta dopo un clic vero sul campo (elenco nativo aperto: '+await c.val(`document.querySelector(${q(sel(nome))})?.matches(':open')`)+')');}
async function chiusa(){await wait(`!document.querySelector(${q(D+' .menu-bolla')})`,'la bolla chiusa e tolta dal dialogo');}
(async()=>{
 await c.collega();await wait(`typeof AppuntiTabelleUI!=='undefined'&&typeof ZainoMenu!=='undefined'&&zainoAttivo()==='biologia'`);const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),memoria:{...localStorage}})`);let file;
 try{
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Menu a bolla'},'Prima della tabella.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait('!!NOTES.cur&&!!NOTES.mde');
  await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`);
  await c.val(`window.__cambi=[];document.querySelector(${q(D)}).addEventListener('change',e=>{if(e.target.tagName==='SELECT')__cambi.push(e.target.getAttribute('aria-label')+'='+e.target.value);});true`);
  await sezione('testo');

  // ---- Un clic vero apre la bolla dell'app, non l'elenco del sistema ---------------------------
  await apri('Interlinea');
  const stato=await c.val(`(()=>{const s=document.querySelector(${q(sel('Interlinea'))}),b=document.querySelector(${q(BOLLA)}),l=b.firstElementChild,r=s.getBoundingClientRect(),p=b.getBoundingClientRect();
   return {nativo:s.matches(':open'),nelDialogo:!!b.closest('dialog[open]'),classi:b.className,ruolo:l.getAttribute('role'),nome:l.getAttribute('aria-label'),espanso:s.getAttribute('aria-expanded'),
    sotto:Math.round(p.top-r.bottom),sinistra:Math.round(p.left-r.left),larga:p.width>=r.width-1,dentro:p.right<=innerWidth&&p.bottom<=innerHeight,opzioni:[...s.options].map(o=>o.textContent)};})()`);
  A.equal(stato.nativo,false,'l’elenco nativo del select non si è aperto');
  A.equal(stato.nelDialogo,true,'la bolla sta dentro il dialogo modale: fuori sarebbe inerte');
  A.equal(stato.classi,'popmenu presenta-menu menu-bolla tbar-ctl','è la bolla dell’app, con le sue classi e alla scala dei controlli');
  A.deepEqual([stato.ruolo,stato.nome,stato.espanso],['menu','Interlinea','true']);
  A.deepEqual([stato.sotto,stato.sinistra,stato.larga,stato.dentro],[4,0,true,true],'sotto il campo a 4 px, allineata a sinistra, larga almeno quanto lui, dentro la finestra');
  A.deepEqual(await voci(),['Compatta · 1','Stretta · 1,15','Normale · 1,4 ✓','Ampia · 1,6','Doppia · 2'],'le voci sono le opzioni del select, e la scelta è la sua');
  A.deepEqual((await voci()).map(v=>v.replace(' ✓','')),stato.opzioni);
  A.equal(await fuoco(),'Normale · 1,4','il fuoco va sulla voce scelta');
  const VESTITO=`(()=>{const v=document.querySelector('.menu-bolla:popover-open [role=menuitemradio]'),s=getComputedStyle(v);return {alta:Math.round(v.getBoundingClientRect().height),corpo:s.fontSize,peso:s.fontWeight,rientro:s.paddingLeft,destra:s.paddingRight,maiuscolo:s.textTransform};})()`,vestito=await c.val(VESTITO);
  A.equal(vestito.alta,await c.val(`Math.round(document.querySelector(${q(sel('Interlinea'))}).getBoundingClientRect().height)`),'le voci sono alte quanto il campo');
  A.deepEqual(await c.sceltaVisibile(BOLLA),{chiaro:true,scuro:true},'la voce scelta ha fondo verde e spunta, chiaro e scuro, dalla regola dei menu');

  // ---- Tastiera: frecce col giro, Inizio e Fine, la lettera digitata ---------------------------
  await tasto('ArrowDown');A.equal(await fuoco(),'Ampia · 1,6');
  await tasto('End');A.equal(await fuoco(),'Doppia · 2');await tasto('ArrowDown');A.equal(await fuoco(),'Compatta · 1','dall’ultima alla prima');
  await tasto('ArrowUp');A.equal(await fuoco(),'Doppia · 2');await tasto('Home');A.equal(await fuoco(),'Compatta · 1');
  await tasto('s');A.equal(await fuoco(),'Stretta · 1,15','la lettera digitata porta alla voce che comincia così');
  // Esc chiude la bolla e basta: il dialogo resta, niente è cambiato, il fuoco torna al campo.
  await tasto('Escape');await chiusa();
  A.deepEqual(await c.val(`[!!document.querySelector(${q(D+'[open]')}),document.querySelector(${q(sel('Interlinea'))}).value,__cambi.length,document.querySelector(${q(sel('Interlinea'))}).hasAttribute('aria-expanded')]`),[true,'1.4',0,false],'Esc: dialogo aperto, valore di prima, nessun change');
  A.equal(await fuoco(),'SELECT:Interlinea','dopo Esc il fuoco torna al campo');
  // Dal campo, la freccia apre la bolla (come apriva l'elenco nativo); Invio sceglie.
  await tasto('ArrowDown');await wait(`!!document.querySelector(${q(BOLLA)})`,'la bolla aperta da tastiera');A.equal(await c.val(`document.querySelector(${q(sel('Interlinea'))}).matches(':open')`),false);
  await tasto('ArrowDown');await tasto('Enter');await chiusa();
  A.deepEqual(await c.val(`[document.querySelector(${q(sel('Interlinea'))}).value,__cambi]`),['1.6',['Interlinea=1.6']],'Invio sceglie: il valore sta nel select e il change parte una volta');
  A.equal(await c.val(`(()=>{const s=getComputedStyle(document.querySelector(${q(D+' .note-tabella-celle textarea')}));return Math.round(parseFloat(s.lineHeight)/parseFloat(s.fontSize)*100)/100;})()`),1.6,'chi ascoltava il select ha fatto il suo lavoro: l’interlinea delle celle è cambiata');
  A.equal(await fuoco(),'SELECT:Interlinea','dopo la scelta il fuoco torna al campo');
  // Tab chiude senza scegliere; un secondo clic sul campo chiude la bolla invece di riaprirla.
  await apri('Interlinea');await tasto('Tab');await chiusa();A.equal(await fuoco(),'SELECT:Interlinea');
  await apri('Interlinea');await c.clicca(sel('Interlinea'));await c.pausa(350);A.equal(await aperta(),false,'il secondo clic sul campo chiude la bolla');
  // Un clic su una voce sceglie; la voce già scelta non fa partire un change.
  await apri('Interlinea');await c.clicca(BOLLA+' [data-valore="2"]');await chiusa();
  await apri('Interlinea');await c.clicca(BOLLA+' [aria-checked=true]');await chiusa();
  A.deepEqual(await c.val('__cambi'),['Interlinea=1.6','Interlinea=2'],'un clic sceglie; riscegliere la voce in uso non dice a nessuno che è cambiato qualcosa');

  // ---- I contenuti dinamici: i pesi che il font disegna davvero --------------------------------
  const font=async nome=>{await c.clicca(D+' [aria-label="Font"]');await wait(`!!document.querySelector(${q(D+' .presenta-lista-caratteri')})`);await c.clicca(D+' .presenta-lista-caratteri [aria-label='+q(nome)+']');await wait(`document.querySelector(${q(D+' [aria-label="Font"]')})?.title===${q(nome)}`,'il font «'+nome+'» scelto');};
  await font('Atkinson Hyperlegible Next');await apri('Peso');
  A.deepEqual(await voci(),['ExtraLight','Light','Regular ✓','Medium','SemiBold','Bold','ExtraBold'],'Atkinson Next: i sette pesi del suo disegno variabile');
  A.deepEqual(await c.val(`[...document.querySelectorAll(${q(BOLLA+' [role=menuitemradio] span')})].map(s=>getComputedStyle(s).fontWeight+'|'+/Atkinson Hyperlegible Next/.test(getComputedStyle(s).fontFamily))`),[200,300,400,500,600,700,800].map(w=>w+'|true'),'ogni peso è scritto nel suo peso e nel suo font (l’elenco nativo non lo mostrava)');
  await c.clicca(BOLLA+' [data-valore="800"]');await chiusa();
  A.equal(await c.val(`document.querySelector(${q(sel('Peso'))}).value`),'800');A.equal(await fuoco(),'SELECT:Peso','la scheda è stata ridisegnata: il fuoco va al campo Peso nuovo');
  // Il font nuovo non ha quel peso: lo si dice, e la tabella resta in grassetto.
  await font('Atkinson Hyperlegible');
  A.match(await c.val(`document.querySelector(${q(D+' output')}).textContent`),/«Atkinson Hyperlegible» non ha il peso ExtraBold: il testo passa a Bold\./,'un peso perso col cambio di font si dichiara');
  await apri('Peso');A.deepEqual(await voci(),['Regular','Bold ✓'],'Atkinson Hyperlegible: Regular e Bold');await tasto('Escape');await chiusa();
  // Patrick Hand ha un disegno solo: il nero in uso resta in elenco, spento e marcato, e non si sceglie.
  await font('Patrick Hand · Squig');await apri('Peso');
  A.deepEqual(await voci(),['Regular','Bold · non disponibile ✓ (spenta)'],'Patrick Hand: solo Regular; il Bold in uso si vede, spento');
  A.equal(await c.val(`document.querySelector(${q(sel('Peso'))}).selectedOptions[0].textContent`),'Bold · non disponibile','anche il campo chiuso lo dice');
  const cambi=await c.val('__cambi.length');await c.clicca(BOLLA+' [aria-checked=true]');await c.pausa(200);A.equal(await aperta(),true,'la voce spenta non si sceglie');A.equal(await c.val('__cambi.length'),cambi);
  await c.clicca(BOLLA+' [data-valore="400"]');await chiusa();await apri('Peso');
  A.deepEqual(await voci(),['Regular ✓'],'scelto un peso che c’è, quello perso esce dall’elenco');await tasto('Escape');await chiusa();

  // ---- Le altre tendine del dialogo, e i casi di contorno --------------------------------------
  await sezione('bordi');await apri('Bordi');A.deepEqual(await voci(),['Righe ✓','Griglia','Nessuno']);
  A(await c.val(`[...document.querySelectorAll(${q(BOLLA+' [role=menuitemradio]')})].every(b=>b.querySelector('svg')&&!b.textContent.trim()&&b.title===b.getAttribute('aria-label'))`),'Bordi mostra solo le icone con il nome accessibile');
  await c.clicca(BOLLA+' [data-valore="grid"]');await chiusa();A.equal(await c.val(`document.querySelector(${q(sel('Bordi'))}).value`),'grid');
  // Il valore scritto da codice (come fanno le altre prove) continua a valere, e la bolla lo segue.
  await c.val(`(()=>{const s=document.querySelector(${q(sel('Bordi'))});s.value='none';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);await apri('Bordi');
  A.deepEqual(await voci(),['Righe','Griglia','Nessuno ✓'],'le voci si leggono dal select quando si apre');await tasto('Escape');await chiusa();
  // Un'opzione nascosta dall'app non si mostra; un select spento non apre niente.
  await c.val(`document.querySelector(${q(sel('Bordi'))}).options[1].hidden=true`);await apri('Bordi');A.deepEqual(await voci(),['Righe','Nessuno ✓'],'ciò che non è disponibile non si mostra');await tasto('Escape');await chiusa();
  await c.val(`document.querySelector(${q(sel('Bordi'))}).disabled=true`);
  const r=await c.val(`(()=>{const r=document.querySelector(${q(sel('Bordi'))}).getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()`);
  for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:r.x,y:r.y,button:'left',clickCount:1});await c.pausa(300);
  A.deepEqual(await c.val(`[!!document.querySelector(${q(D+' .menu-bolla')}),document.querySelector(${q(sel('Bordi'))}).matches(':open')]`),[false,false],'un select spento non apre né la bolla né l’elenco nativo');
  await c.val(`document.querySelector(${q(sel('Bordi'))}).disabled=false`);

  // ---- Il conto: nessuna tendina dell'app apre più l'elenco nativo ------------------------------
  /* Ogni <select> a tendina della pagina, visibile o no, passa dal menu a bolla; restano fuori solo
     quelli che lo DICHIARANO con data-menu-nativo, e l'elenco atteso sta scritto qui: oggi nessuno
     (la finestra di proiezione è un'altra pagina, e il suo select è dichiarato là). */
  const conto=await c.val(`(()=>{const tutte=[...document.querySelectorAll('select')].filter(s=>!s.multiple&&s.size<=1);
   return {tutte:tutte.length,native:tutte.filter(s=>!ZainoMenu.tendina(s)).map(s=>s.id||s.getAttribute('aria-label')||s.className),dichiarate:[...document.querySelectorAll('select[data-menu-nativo]')].map(s=>s.id||s.getAttribute('aria-label'))};})()`);
  A(conto.tutte>40,'la prova ha davvero contato le tendine: '+conto.tutte);
  A.deepEqual(conto.native,[],'nessuna tendina apre più l’elenco nativo');A.deepEqual(conto.dichiarate,[],'nessuna eccezione dichiarata in questa pagina');
  // Fuori dal dialogo, su una tendina di barra (il select trasparente dentro .tendina): stesso gesto, stessa bolla.
  await c.val(`document.querySelectorAll(${q(D)}).forEach(d=>d.close())`);await wait(`!document.querySelector(${q(D+'[open]')})`);
  await c.clicca('.blocco:not([hidden]) .bhead .tendina select.bsel');await wait(`!!document.querySelector('body > .menu-bolla:popover-open')`,'la bolla della testata del banco');
  const testata=await c.val(`(()=>{const s=document.querySelector('.blocco:not([hidden]) .bhead select.bsel'),b=document.querySelector('.menu-bolla:popover-open');return {nativo:s.matches(':open'),voci:b.querySelectorAll('[role=menuitemradio]').length,opzioni:[...s.options].filter(o=>!o.hidden).length,scelta:b.querySelector('[aria-checked=true]')?.textContent===s.selectedOptions[0]?.textContent};})()`);
  A.deepEqual(testata,{nativo:false,voci:testata.opzioni,opzioni:testata.opzioni,scelta:true},'testata del banco: la bolla con le voci del select');A(testata.voci>3);
  /* ⚠️ UNA scala per tutte le bolle: nella barra, dove i comandi sono alti 27 px, le voci restano quelle
     del dialogo. Prima prendevano la scala di dove la bolla era appesa (visto: 27 px qui, 40 là). */
  A.deepEqual(await c.val(VESTITO),vestito,'nella testata del banco le voci hanno lo stesso vestito che nel dialogo');
  await tasto('Escape');await wait(`!document.querySelector('.menu-bolla')`);
  // L'elenco degli appunti ha i gruppi (<optgroup>): il titolo è la testatina dei menu contestuali.
  await c.clicca('.bhead .tendina select[id^=noteSelect]');await wait(`!!document.querySelector('.menu-bolla:popover-open .ctx-head')`,'la bolla degli appunti coi titoli di gruppo');
  const gruppo=await c.val(`(()=>{const t=document.querySelector('.menu-bolla:popover-open .ctx-head'),s=getComputedStyle(t),m=document.createElement('div');m.className='ctxmenu';m.innerHTML='<div class="ctx-head">x</div>';document.body.append(m);const r=getComputedStyle(m.firstChild),uguale=['fontSize','fontWeight','textTransform','letterSpacing','color','paddingLeft'].every(k=>s[k]===r[k]);m.remove();return {uguale,corpo:s.fontSize,ruolo:t.getAttribute('role'),voci:document.querySelectorAll('.menu-bolla:popover-open [role=menuitemradio]').length};})()`);
  A.deepEqual({uguale:gruppo.uguale,corpo:gruppo.corpo,ruolo:gruppo.ruolo},{uguale:true,corpo:'10px',ruolo:'presentation'},'il titolo di gruppo è vestito come la testatina dei menu contestuali');A(gruppo.voci>=2);
  await tasto('Escape');await wait(`!document.querySelector('.menu-bolla')`);
  console.log('✓ Menu a bolla: clic vero, tastiera, fuoco, verde e spunta nei due temi, pesi dei font, valore non più disponibile; '+conto.tutte+' tendine nella pagina, nessuna nativa');
 }finally{
  await c.val(`(()=>{document.querySelectorAll(':popover-open').forEach(p=>{try{p.hidePopover();}catch(e){}});document.querySelectorAll('.note-tabella-dialog').forEach(d=>d.close());delete window.__cambi;noteMolla();localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
