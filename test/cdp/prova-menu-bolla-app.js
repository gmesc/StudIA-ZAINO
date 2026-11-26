'use strict';
/* Il menu a bolla, superficie per superficie: il GIRO di tutta l'app.
   prova-menu-bolla.js guarda a fondo una superficie sola (il dialogo delle tabelle di APPUNTI). Qui si
   portano a schermo, una dopo l'altra, tutte le superfici che hanno una tendina visibile, e per ogni
   tendina accesa si fa lo stesso gesto: un clic VERO sul campo, e si guarda che cosa si apre.
   Per ogni tendina, nei due temi:
   - si apre la bolla dell'app e non l'elenco del sistema (select:open resta falso);
   - le voci sono le opzioni non nascoste del select, nello stesso ordine, e la voce con la spunta è
     l'opzione scelta (nessuna se selectedIndex vale -1);
   - la bolla sta dentro la finestra, sotto o sopra il campo, e nessun pannello la copre;
   - il vestito è quello del riferimento, cioè la bolla di «Interlinea» nel dialogo delle tabelle:
     altezza, corpo, rientro, peso, maiuscolo e spaziatura della voce, margini e bordo della bolla;
   - una foto ritagliata (campo e bolla) finisce in FOTO, col nome tema-superficie-tendina.png;
   - Esc chiude: il fuoco torna al campo, il valore è quello di prima, nessun change;
   - dove è innocuo e reversibile si sceglie un'altra voce con un clic vero, oppure frecce e Invio
     nei gruppi a icone, e poi si rimette quella di prima con un clic.
   In PRESENTA, con un oggetto scelto sulla slide, una freccia a bolla aperta non sposta l'oggetto.

   ⚠️ È un giro: non si ferma al primo rosso. Raccoglie tutto in ESITI, scrive esiti.json e tabella.md
   accanto alle foto, e alla fine chiude ROSSO se anche una sola tendina ha un guasto di funzione (la
   bolla non si apre, si apre l'elenco nativo, le voci non sono quelle, Esc o fuoco o valore sbagliati,
   l'oggetto si sposta) o una differenza di vestito, di posto o di scala dal riferimento.
   (MENU_BOLLA_SEVERO=0 lascia rossi solo i guasti di funzione: serve a fotografare un ramo in corso.)
   Una superficie che non si apre viene scritta fra le non raggiunte, con ciò che si è provato, e fa ROSSA la prova.

   ⚠️ L'altezza della voce (la scala dei comandi, --tb-h) è tenuta distinta dal resto del vestito, e
   la tabella la scrive accanto a quella del campo: al primo giro (commit b018a1d) la bolla prendeva la
   scala di dove veniva appesa, 40 px dentro .tbar-ctl e 27 altrove, e quaranta tendine avevano il campo
   alto 40 e le voci alte 27. Ora la bolla porta lei .tbar-ctl: una scala sola, e il giro la tiene ferma.
   L'iframe di TUNING è un altro documento: lì si guarda e si riferisce, senza giudicare.

   Si lancia col runner: bash bin/prova-zaino.sh prova-menu-bolla-app.js
   MENU_BOLLA_FOTO   dove vanno foto, tabella.md ed esiti.json (/private/tmp/zaino-menu-bolla/app)
   MENU_BOLLA_SOLO   solo le superfici il cui nome contiene una di queste parole (più il riferimento)
   MENU_BOLLA_SEVERO 0 = rosso solo per i guasti di funzione */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp'),q=JSON.stringify;
const FOTO=process.env.MENU_BOLLA_FOTO||'/private/tmp/zaino-menu-bolla/app';
const TEMI=['chiaro','scuro'];
const ESITI=[],NON_RAGGIUNTE=[],NOTE=[];
const RIF={};
const ELENCO=':scope > :is(.menu-bolla-voci,.tbar)';
const VOCI=ELENCO+' > button[data-valore]';

async function wait(s,che,giri=120){for(let i=0;i<giri;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+(che||s));}
const TASTI={ArrowDown:40,ArrowUp:38,ArrowLeft:37,ArrowRight:39,Home:36,End:35,Escape:27,Enter:13,Tab:9};
async function tasto(key){const lettera=key.length===1,p={key,code:lettera?'Key'+key.toUpperCase():key,windowsVirtualKeyCode:lettera?key.toUpperCase().charCodeAt(0):TASTI[key]};
 await c.invia('Input.dispatchKeyEvent',{type:'keyDown',...p,...(key==='Enter'?{text:'\r'}:{})});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',...p});}
async function clicIn(x,y){for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x,y,button:'left',buttons:type==='mousePressed'?1:0,clickCount:1});}
const due=()=>c.val('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))');
const pezzo=s=>String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48)||'x';

/* ---- Gli occhi dentro la pagina ---------------------------------------------------------------
   Un oggetto solo, window.__mb, messo all'inizio e tolto alla fine. Legge e basta: il campo com'è,
   la bolla com'è, e i change che passano dal documento mentre la prova lavora.
   ⚠️ Niente apici inversi qui dentro, nemmeno nei commenti: è un template letterale. */
const OCCHI=`(()=>{
 if(window.__mb)window.__mb.via();
 const n2=x=>Math.round(x*100)/100;
 const R=r=>({x:n2(r.left),y:n2(r.top),w:n2(r.width),h:n2(r.height),r:n2(r.right),b:n2(r.bottom)});
 const dico=e=>!e?'niente':e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(typeof e.className==='string'&&e.className.trim()?'.'+e.className.trim().split(/\\s+/).join('.'):'')+(e.getAttribute('aria-label')?'[aria-label="'+e.getAttribute('aria-label')+'"]':'');
 const etichetta=s=>{const l=s.labels&&s.labels[0];if(!l)return '';const sp=l.querySelector('span');const nudo=[...l.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim();return (sp&&sp.textContent.trim())||nudo;};
 const nome=s=>s.id||s.getAttribute('aria-label')||(s.dataset.aspetto?'aspetto-'+s.dataset.aspetto:'')||(s.dataset.bisogno?'bisogno-'+s.dataset.bisogno:'')||etichetta(s)||s.className||'select';
 const cambi=[];
 const ascolto=e=>{if(e.target instanceof HTMLSelectElement)cambi.push(nome(e.target)+'='+e.target.value);};
 document.addEventListener('change',ascolto,true);
 function campo(s){
  if(!s)return null;
  const r=s.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,sotto=document.elementFromPoint(cx,cy),g=s.closest('.tendina');
  return {nome:nome(s),chi:dico(s),spento:s.disabled,visibile:!!(r.width&&r.height)&&s.checkVisibility({visibilityProperty:true}),
   inFinestra:cx>=0&&cy>=0&&cx<=innerWidth&&cy<=innerHeight,rect:R(r),centro:{x:Math.round(cx),y:Math.round(cy)},sotto:dico(sotto),colpito:sotto===s,
   valore:s.value,indice:s.selectedIndex,testo:s.selectedOptions[0]?s.selectedOptions[0].label:null,
   etichetta:s.getAttribute('aria-label'),tipo:s.dataset.menuAllineamento?'allineamento':s.parentElement.dataset.tipo,
   opzioni:[...s.options].map(o=>({v:o.value,t:o.label,nascosta:o.hidden,spenta:o.disabled||!!o.parentElement.disabled,scelta:o.selected,gruppo:o.parentElement instanceof HTMLOptGroupElement?o.parentElement.label:''})),
   radice:dico(s.closest('dialog,[popover]')),guscio:g?R(g.getBoundingClientRect()):null,nativo:s.matches(':open'),espanso:s.getAttribute('aria-expanded'),fuoco:document.activeElement===s,
   attivo:dico(document.activeElement)};
 }
 function bolla(s){
  const b=document.querySelector('.menu-bolla:popover-open');if(!b)return null;
  const l=b.querySelector(${q(ELENCO)}),voci=[...b.querySelectorAll(${q(VOCI)})];
  if(!l||!voci.length)throw Error('La bolla di «'+(s?nome(s):'?')+'» è aperta senza voci');
  const r=b.getBoundingClientRect(),cb=getComputedStyle(b),cl=getComputedStyle(l);
  const stato=v=>v.getAttribute(s?.dataset.menuAllineamento?'aria-pressed':'aria-checked');
  const scelta=voci.find(v=>stato(v)==='true'),v0=voci.find(v=>v!==scelta&&v.getAttribute('aria-disabled')!=='true')||voci[0],cv=getComputedStyle(v0);
  /* Una voce coperta: al suo centro, se sta nella parte di bolla che si vede, deve esserci lei. */
  const coperte=voci.filter(v=>{const q=v.getBoundingClientRect(),x=q.left+q.width/2,y=q.top+q.height/2;if(y<r.top||y>r.bottom||y<0||y>innerHeight||x<0||x>innerWidth)return false;const e=document.elementFromPoint(x,y);return !e||!b.contains(e);}).map(v=>v.textContent);
  const attivo=document.activeElement;
  return {nativo:s?s.matches(':open'):null,classi:b.className,popover:b.getAttribute('popover'),dove:dico(b.parentElement),ruolo:l.getAttribute('role'),etichetta:l.getAttribute('aria-label'),espanso:s?s.getAttribute('aria-expanded'):null,
   soloScelta:v0===scelta,titoli:[...b.querySelectorAll('.ctx-head')].map(e=>{const k=getComputedStyle(e);return {t:e.textContent,'font-size':k.fontSize,'font-weight':k.fontWeight,'text-transform':k.textTransform,'letter-spacing':k.letterSpacing,'padding-left':k.paddingLeft,colore:k.color,h:n2(e.getBoundingClientRect().height)};}),
   voci:voci.map(v=>({t:v.getAttribute('aria-label')||v.textContent,ruolo:v.getAttribute('role')||'button',stato:stato(v),iconaSola:!!v.querySelector('svg')&&!v.textContent.trim(),larghezza:n2(v.getBoundingClientRect().width),v:v.dataset.valore,scelta:stato(v)==='true',spenta:v.getAttribute('aria-disabled')==='true',h:n2(v.getBoundingClientRect().height)})),
   gruppi:[...b.querySelectorAll('.ctx-head')].map(e=>e.textContent),rect:R(r),campo:s?R(s.getBoundingClientRect()):null,finestra:{w:innerWidth,h:innerHeight},
   scorre:b.scrollHeight>b.clientHeight+1,coperte,anello:!!(attivo&&b.contains(attivo)&&attivo.matches(':focus-visible')),fuoco:voci.includes(attivo)?voci.indexOf(attivo):dico(attivo),animazioni:b.getAnimations({subtree:true}).length,
   vestito:{'voce: altezza':n2(v0.getBoundingClientRect().height)+'px','voce: font-size':cv.fontSize,'voce: padding-left':cv.paddingLeft,'voce: font-weight':cv.fontWeight,'voce: text-transform':cv.textTransform,'voce: letter-spacing':cv.letterSpacing,
    'bolla: padding':cb.padding,'bolla: bordo':cb.borderTopWidth+' '+cb.borderTopStyle,'elenco: padding':cl.padding,'elenco: gap':cl.rowGap},
   contorno:{'voce: font-family':cv.fontFamily,'voce: line-height':cv.lineHeight,'voce: padding':cv.padding,'voce: raggio':cv.borderTopLeftRadius,'voce: colore':cv.color,'voce: fondo':cv.backgroundColor,'scelta: fondo':scelta?getComputedStyle(scelta).backgroundColor:'nessuna voce scelta','scelta: colore':scelta?getComputedStyle(scelta).color:'nessuna voce scelta',
    'bolla: fondo':cb.backgroundColor,'bolla: colore del bordo':cb.borderTopColor,'bolla: raggio':cb.borderTopLeftRadius,'bolla: ombra':cb.boxShadow}};
 }
 window.__mb={cambi,campo,bolla,nome,dico,R,via(){document.removeEventListener('change',ascolto,true);delete window.__mb;}};
 return true;
})()`;
const occhi=()=>c.val(OCCHI);

/* ---- Il gesto, uguale per tutte ---------------------------------------------------------------- */
const BOLLA=`document.querySelector('.menu-bolla:popover-open')`;
async function tema(t){
 if(await c.val('document.documentElement.dataset.theme')===t)return;
 await c.val(`document.documentElement.dataset.theme=${q(t)}`);await due();await c.pausa(260);
}
/* Il campo com'è adesso; se è fuori dalla finestra lo si porta al centro, come farebbe chi scorre. */
const leggi=E=>c.val(`(()=>{const s=${E};if(!s)return null;const r=s.getBoundingClientRect();if(r.width&&r.height&&(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth))s.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'});return __mb.campo(s);})()`);
async function bollaAperta(giri=30){for(let i=0;i<giri;i++){if(await c.val('!!'+BOLLA))return true;await c.pausa(70);}return false;}
async function bollaChiusa(giri=30){for(let i=0;i<giri;i++){if(await c.val(`!document.querySelector('.menu-bolla')`))return true;await c.pausa(70);}return false;}
async function fermo(){for(let i=0;i<25;i++){if(await c.val(`(()=>{const b=${BOLLA};return !b||!b.getAnimations({subtree:true}).length;})()`))return;await c.pausa(60);}}
async function foto(nome,ritaglio){
 const r=await c.invia('Page.captureScreenshot',{format:'png',...(ritaglio?{clip:{...ritaglio,scale:1}}:{})});
 const f=path.join(FOTO,nome+'.png');fs.writeFileSync(f,Buffer.from(r.result.data,'base64'));return path.basename(f);
}
function ritaglio(campo,bolla,finestra,margine=36){
 const pezzi=[campo.guscio||campo.rect,campo.rect,...(bolla?[bolla.rect]:[])];
 const x0=Math.max(0,Math.min(...pezzi.map(p=>p.x))-margine),y0=Math.max(0,Math.min(...pezzi.map(p=>p.y))-margine);
 const x1=Math.min(finestra.w,Math.max(...pezzi.map(p=>p.r))+margine),y1=Math.min(finestra.h,Math.max(...pezzi.map(p=>p.b))+margine);
 /* Una foto stretta come il campo non dice dove si è: almeno 360 px di larghezza, se la finestra li ha. */
 const larga=Math.max(x1-x0,Math.min(360,finestra.w)),x=Math.max(0,Math.min(x0-(larga-(x1-x0))/2,finestra.w-larga));
 return {x:Math.round(x),y:Math.round(y0),width:Math.round(larga),height:Math.round(Math.max(1,y1-y0))};
}
/* Che cosa la bolla DEVE mostrare, dalle opzioni del select: la stessa regola di ZainoMenu.elenco,
   riscritta qui apposta (una prova che chiede il risultato al codice provato non prova niente). */
function attese(opzioni){
 const voci=[];let scelta=-1;
 for(const o of opzioni){if(o.nascosta&&!o.scelta)continue;if(o.scelta&&scelta<0)scelta=voci.length;
  voci.push({t:o.nascosta&&!o.t.endsWith(' · non disponibile')?o.t+' · non disponibile':o.t,v:o.v,spenta:o.spenta||o.nascosta,gruppo:o.gruppo});}
 return {voci,scelta};
}
const aIcone=campo=>['allineamento','bordi','freccia'].includes(campo.tipo);
function confronta(esito,temaOra,campo,bolla){
 const D=(tipo,che,atteso,trovato)=>esito.differenze.push({tipo,tema:temaOra,che,atteso,trovato});
 const allineamento=campo.tipo==='allineamento';
 if(bolla.nativo!==false)D('funzione','elenco nativo del select (:open)',false,bolla.nativo);
 const classi='popmenu presenta-menu menu-bolla tbar-ctl'+(allineamento?' presenta-menu-allineamento':''),ruolo=allineamento?'group':'menu';
 if(bolla.classi!==classi)D('funzione','classi della bolla',classi,bolla.classi);
 if(bolla.ruolo!==ruolo)D('funzione','ruolo dell’elenco',ruolo,bolla.ruolo);
 if(campo.etichetta&&bolla.etichetta!==campo.etichetta)D('funzione','nome accessibile dell’elenco',campo.etichetta,bolla.etichetta);
 const ruoloVoce=allineamento?'button':'menuitemradio';
 if(bolla.voci.some(v=>v.ruolo!==ruoloVoce||!['true','false'].includes(v.stato)))D('funzione','ruolo e stato accessibile delle voci',ruoloVoce+' con '+(allineamento?'aria-pressed':'aria-checked'),bolla.voci.map(v=>[v.ruolo,v.stato]));
 if(bolla.espanso!=='true')D('funzione','aria-expanded sul campo a bolla aperta','true',bolla.espanso);
 const a=attese(campo.opzioni);
 if(allineamento)a.voci.forEach(v=>{v.t=campo.etichetta+' · '+v.t;});
 const testi=x=>x.map(v=>v.t.trim()),valori=x=>x.map(v=>String(v.v));
 if(q(testi(a.voci))!==q(testi(bolla.voci)))D('voci','testi delle voci, in ordine',testi(a.voci),testi(bolla.voci));
 else if(q(valori(a.voci))!==q(valori(bolla.voci)))D('voci','valori delle voci, in ordine',valori(a.voci),valori(bolla.voci));
 const spente=x=>x.map((v,i)=>v.spenta?i:-1).filter(i=>i>=0);
 if(q(spente(a.voci))!==q(spente(bolla.voci)))D('voci','voci spente (posizioni)',spente(a.voci),spente(bolla.voci));
 const scelte=bolla.voci.map((v,i)=>v.scelta?i:-1).filter(i=>i>=0),attesa=campo.indice<0||a.scelta<0?[]:[a.scelta];
 if(q(scelte)!==q(attesa))D('voci','voce con la spunta (posizione)',attesa.length?attesa[0]+' «'+a.voci[attesa[0]].t+'»':'nessuna',scelte.length?scelte.map(i=>i+' «'+bolla.voci[i].t+'»').join(', '):'nessuna');
 const gruppi=[...new Set(a.voci.map(v=>v.gruppo).filter(Boolean))];
 if(q(gruppi)!==q(bolla.gruppi))D('voci','titoli di gruppo (div.ctx-head)',gruppi,bolla.gruppi);
 for(const x of bolla.titoli)if(parseFloat(x['font-size'])>parseFloat(bolla.vestito['voce: font-size']))D('vestito','titolo di gruppo «'+x.t+'» (div.ctx-head): corpo non più grande di quello delle voci','≤ '+bolla.vestito['voce: font-size']+' (nei menu contestuali la testatina è 10px, maiuscola, in grassetto)',x['font-size']+', peso '+x['font-weight']+', '+x['text-transform']+', rientro '+x['padding-left']);
 esito.anello[temaOra]=bolla.anello;
 /* ⚠️ L'anello si registra e NON si giudica: il fuoco dato da codice eredita il modo dell'ultimo tasto, e dopo
    un Esc la voce ha l'anello anche se si riapre col mouse. `focus({focusVisible:false})` questo Chromium non lo
    rispetta (provato: 93 aperture su 172 con l'anello, come prima). Capita uguale nei menu a bolla che l'app
    aveva già (font, tratto), che danno il fuoco allo stesso modo. */
 if(bolla.titoli.length)esito.note.push('titoli di gruppo ('+temaOra+'): '+bolla.titoli.map(x=>'«'+x.t+'» corpo '+x['font-size']+', peso '+x['font-weight']+', '+x['text-transform']+', rientro '+x['padding-left']+', alto '+x.h+'px, colore '+x.colore).join(' · ')+' — le voci hanno corpo '+bolla.vestito['voce: font-size']+' e rientro '+bolla.vestito['voce: padding-left']);
 /* Il posto. */
 const r=bolla.rect,k=bolla.campo,f=bolla.finestra,t=1;
 if(r.x<-t||r.y<-t||r.r>f.w+t||r.b>f.h+t)D('posto','bolla dentro la finestra '+f.w+'×'+f.h,'x≥0, y≥0, destra≤'+f.w+', fondo≤'+f.h,'x '+r.x+', y '+r.y+', destra '+r.r+', fondo '+r.b);
 const sotto=Math.abs(r.y-(k.b+4))<=t,sopra=Math.abs(r.b-(k.y-4))<=t;
 if(!sotto&&!sopra)D('posto','bolla sotto o sopra il campo, a 4 px','sotto: y='+(k.b+4)+' · sopra: fondo='+(k.y-4),'y '+r.y+', fondo '+r.b+' (campo da '+k.y+' a '+k.b+')');
 esito.posto[temaOra]=(sotto?'sotto':sopra?'sopra':'altrove')+(bolla.scorre?', scorre':'');
 const sinistra=Math.abs(r.x-k.x)<=t,stretta=Math.abs(r.r-(f.w-8))<=t||Math.abs(r.x-8)<=t;
 if(!sinistra&&!stretta)D('posto','bolla allineata a sinistra del campo','x='+k.x,'x '+r.x);
 if(r.w<k.w-t&&r.w<f.w-16-t)D('posto','bolla larga almeno quanto il campo','≥'+k.w,r.w);
 if(bolla.coperte.length)D('posto','voci coperte da un altro pannello','nessuna',bolla.coperte);
 const alte=[...new Set(bolla.voci.map(v=>v.h))];
 if(alte.length>1)D('vestito','voci tutte della stessa altezza',alte[0]+'px',alte.map(h=>h+'px').join(' / '));
 /* Il fuoco: sulla voce scelta, o sulla prima viva. */
 const viva=bolla.voci.findIndex(v=>!v.spenta),vuole=scelte.length&&!bolla.voci[scelte[0]].spenta?scelte[0]:viva;
 if(bolla.fuoco!==vuole&&!(scelte.length&&bolla.fuoco===scelte[0]))D('funzione','fuoco all’apertura','voce '+vuole,bolla.fuoco);
 /* Il vestito, contro il riferimento nello stesso tema. */
 const rif=RIF[temaOra];
 if(aIcone(campo)){
  if(!bolla.voci.every(v=>v.iconaSola&&Math.abs(v.h-v.larghezza)<=1))D('vestito','voci a icone','pulsanti quadrati di sola icona',bolla.voci.map(v=>[v.larghezza,v.h,v.iconaSola]));
 }else if(rif){
  /* L'altezza della voce è la scala dei comandi (--tb-h): la si tiene distinta dal resto del vestito. */
  for(const [che,v] of Object.entries(rif.vestito))if(bolla.vestito[che]!==v)D(che==='voce: altezza'?'scala':'vestito',che,v,bolla.vestito[che]);
  for(const [che,v] of Object.entries(rif.contorno)){
   /* La voce scelta manca quando il select non ha niente di scelto: non è una differenza di vestito. */
   if(che.startsWith('scelta')&&(bolla.contorno[che]==='nessuna voce scelta'||v==='nessuna voce scelta'))continue;
   /* Con una voce sola, ed è quella scelta, colore e fondo «della voce» sono quelli della scelta. */
   if(bolla.soloScelta&&(che==='voce: colore'||che==='voce: fondo'))continue;
   if(bolla.contorno[che]!==v)D(che==='voce: padding'?'scala':'contorno',che,v,bolla.contorno[che]);
  }
 }
}
/* Una tendina. E è un'ESPRESSIONE che trova il select nella pagina: i campi di PRESENTA e dei
   dialoghi si rifanno a ogni scelta, e un nodo tenuto da parte sarebbe quello di prima.
   opz.scegli: vero dove scegliere un'altra voce è innocuo e reversibile (poi si rimette la prima).
   opz.dopo: che cosa aspettare dopo una scelta, se la superficie si ridisegna.
   opz.riferimento: è la tendina che fa da misura per tutte le altre. */
async function provaTendina(superficie,E,opz={}){
 E='('+E+')';
 /* Se il campo non è a schermo e la superficie sa come portarcelo (un details chiuso, una bolla che
    si è richiusa), lo fa; poi si rilegge. */
 const vedi=async()=>{let k=await leggi(E);if((!k||!k.visibile)&&opz.porta){await opz.porta();k=await leggi(E);}return k;};
 let campo=await vedi();
 const nome=opz.nome||(campo?campo.nome:'?');
 const esito={superficie,tendina:nome,chi:campo?campo.chi:E,esito:'',differenze:[],note:[],foto:[],posto:{},anello:{},voci:0,gesto:''};ESITI.push(esito);
 const base=pezzo(superficie)+'-'+pezzo(nome);
 if(!campo){esito.esito='non trovata';esito.note.push('nessun select per '+E);return esito;}
 if(!campo.visibile||campo.spento){esito.esito='non provata';esito.note.push((campo.spento?'il select è spento (disabled)':'il select non è a schermo')+' · rettangolo '+q(campo.rect));return esito;}
 if(!campo.inFinestra){esito.esito='non provata';esito.note.push('il campo resta fuori dalla finestra anche dopo lo scorrimento: '+q(campo.rect));return esito;}
 if(!campo.colpito)esito.note.push('al centro del campo il puntatore trova '+campo.sotto+', non il select');
 esito.voci=campo.opzioni.filter(o=>!o.nascosta).length;
 const prima=campo.valore,indicePrima=campo.indice;
 const temaPrima=await c.val('document.documentElement.dataset.theme');
 try{
  for(const t of TEMI){
   await tema(t);campo=await vedi();
   if(!campo||!campo.visibile){esito.differenze.push({tipo:'funzione',tema:t,che:'il campo dopo il cambio di tema',atteso:'a schermo',trovato:campo?q(campo.rect):'sparito'});continue;}
   /* Il fuoco si toglie prima del clic, per aprire ogni volta da un campo senza fuoco. ⚠️ Non basta a
      rendere uguali le foto: la voce che riceve il fuoco a volte ha l'anello blu di :focus-visible e a
      volte no, secondo i gesti di prima (un Esc è tastiera). Lo si registra in esito.anello. */
   await c.val('__mb.cambi.length=0;if(document.activeElement&&document.activeElement!==document.body&&document.activeElement.tagName==="SELECT")document.activeElement.blur();true');
   await clicIn(campo.centro.x,campo.centro.y);
   if(!await bollaAperta()){
    /* Un rosso si fa parlare: che cosa c'era sotto il puntatore, e se si è aperto l'elenco del sistema. */
    const ora=await leggi(E);
    esito.differenze.push({tipo:'funzione',tema:t,che:'la bolla dopo un clic vero sul campo',atteso:'.menu-bolla:popover-open',
     trovato:'niente · sotto il puntatore: '+campo.sotto+' · disabled: '+campo.spento+' · rettangolo: '+q(campo.rect)+' · elenco nativo aperto (:open): '+(ora?ora.nativo:'campo sparito')+' · fuoco su: '+(ora?ora.attivo:'?')});
    esito.foto.push(await foto(t+'-'+base+'-NON-APERTA',ritaglio(campo,null,{w:await c.val('innerWidth'),h:await c.val('innerHeight')},90)));
    /* ⚠️ L'elenco nativo di macOS non sente l'Esc mandato da CDP: si chiude togliendo il fuoco al select. */
    await tasto('Escape');await c.val(`${E}?.blur()`);await c.pausa(150);continue;
   }
   await fermo();
   const bolla=await c.val(`__mb.bolla(${E})`);
   if(opz.riferimento&&!RIF[t])RIF[t]={vestito:bolla.vestito,contorno:bolla.contorno};
   confronta(esito,t,campo,bolla);esito.campoAlto=campo.rect.h;esito.voceAlta=bolla.voci[0]?bolla.voci[0].h:null;esito.dove=bolla.dove;
   esito.foto.push(await foto(t+'-'+base,ritaglio(campo,bolla,bolla.finestra)));
   /* Esc: la bolla si chiude e basta. */
   await tasto('Escape');
   if(!await bollaChiusa()){esito.differenze.push({tipo:'funzione',tema:t,che:'Esc chiude la bolla',atteso:'bolla tolta',trovato:'ancora nel documento'});await c.val(`document.querySelectorAll('.menu-bolla').forEach(b=>{try{b.hidePopover();}catch(e){}b.remove();})`);}
   await due();
   const dopo=await c.val(`(()=>{const s=${E};return {campo:s?__mb.campo(s):null,cambi:[...__mb.cambi]};})()`);
   if(!dopo.campo||!dopo.campo.visibile)esito.differenze.push({tipo:'funzione',tema:t,che:'dopo Esc la superficie resta aperta',atteso:'campo a schermo',trovato:dopo.campo?'campo non più a schermo (Esc ha chiuso anche la superficie)':'campo sparito'});
   else{
    if(!dopo.campo.fuoco)esito.differenze.push({tipo:'funzione',tema:t,che:'dopo Esc il fuoco torna al select',atteso:campo.chi,trovato:dopo.campo.attivo});
    if(dopo.campo.valore!==prima||dopo.campo.indice!==indicePrima)esito.differenze.push({tipo:'funzione',tema:t,che:'dopo Esc il valore non cambia',atteso:prima+' (indice '+indicePrima+')',trovato:dopo.campo.valore+' (indice '+dopo.campo.indice+')'});
    if(dopo.campo.espanso!==null)esito.differenze.push({tipo:'funzione',tema:t,che:'dopo Esc aria-expanded è tolto',atteso:null,trovato:dopo.campo.espanso});
   }
   if(dopo.cambi.length)esito.differenze.push({tipo:'funzione',tema:t,che:'aprire e chiudere con Esc non fa partire change',atteso:[],trovato:dopo.cambi});
   if(opz.riapri&&(!dopo.campo||!dopo.campo.visibile)){await opz.riapri();}
  }
  esito.gesto='Esc';
  /* Scelta da tastiera nelle liste a icone, col mouse nelle altre. Si rimette la voce di prima col mouse. */
  if(opz.scegli){
   await tema('chiaro');campo=await vedi();
   const a=attese(campo.opzioni),qui=a.scelta,icone=aIcone(campo);
   const vive=[...a.voci.keys()].filter(i=>!a.voci[i].spenta),daQui=vive.indexOf(qui);
   const inOrdine=icone?[...vive.slice(daQui+1),...vive.slice(0,daQui+1)]:vive;
   const altra=inOrdine.find(i=>i!==qui&&(!opz.salta||!opz.salta(a.voci[i])));
   if(altra===undefined)esito.note.push('nessun’altra voce viva da scegliere: chiusa con Esc e basta');
   else{
    const scelgo=async(i,che,tastiera=false)=>{
     const k=await vedi();await c.val('__mb.cambi.length=0');await clicIn(k.centro.x,k.centro.y);
     if(!await bollaAperta()){esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'la bolla per '+che,atteso:'aperta',trovato:'non si è aperta'});return false;}
     await fermo();
     if(tastiera){
      let fuoco=await c.val(`__mb.bolla(${E}).fuoco`);
      if(!vive.includes(fuoco))throw Error('nessuna icona ha il fuoco all’apertura della bolla');
      while(fuoco!==i){
       const prossima=vive[(vive.indexOf(fuoco)+1)%vive.length];
       await tasto('ArrowRight');await due();
       fuoco=await c.val(`__mb.bolla(${E})?.fuoco`);
       if(fuoco!==prossima)throw Error('la freccia destra doveva portare il fuoco a «'+a.voci[prossima].t+'»: trovato '+fuoco);
      }
      await tasto('Enter');
     }else{
      const p=await c.val(`(()=>{const v=${BOLLA}.querySelectorAll(${q(VOCI)})[${i}];v.scrollIntoView({block:'nearest'});const r=v.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),sotto:v.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))};})()`);
      if(!p.sotto)esito.differenze.push({tipo:'posto',tema:'chiaro',che:'la voce da cliccare per '+che,atteso:'sotto il puntatore',trovato:'coperta'});
      await clicIn(p.x,p.y);
     }
     if(!await bollaChiusa()){esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'la scelta chiude la bolla ('+che+')',atteso:'bolla tolta',trovato:'ancora aperta'});await tasto('Escape');await bollaChiusa();return false;}
     await due();if(opz.dopo)await opz.dopo();else await c.pausa(200);return true;
    };
    if(await scelgo(altra,'scegliere «'+a.voci[altra].t+'»',icone)){
     const d={cambi:await c.val('[...__mb.cambi]'),campo:await c.val(`__mb.campo(${E})`)};let riaperta=false;
     if((!d.campo||!d.campo.visibile)&&opz.porta){riaperta=true;esito.note.push('dopo la scelta il campo non è più a schermo (la superficie si è richiusa o ridisegnata): riaperta per leggere il valore');await opz.porta();d.campo=await leggi(E);}
     if(!d.campo)esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'dopo la scelta il campo c’è ancora',atteso:'select',trovato:'sparito'});
     else{
      if(String(d.campo.valore)!==String(a.voci[altra].v))esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'scegliere «'+a.voci[altra].t+'» scrive il valore nel select',atteso:a.voci[altra].v,trovato:d.campo.valore});
      if(d.cambi.length!==1)esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'la scelta fa partire UN change',atteso:1,trovato:d.cambi});
      if(d.campo.visibile&&!d.campo.fuoco&&!riaperta){if(opz.fuocoAltrove)esito.note.push('dopo la scelta il fuoco non torna al campo ma va su '+d.campo.attivo+': '+opz.fuocoAltrove);else esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'dopo la scelta il fuoco torna al campo',atteso:d.campo.chi,trovato:d.campo.attivo});}
      esito.gesto=(icone?'→ e Invio su «':'clic su «')+a.voci[altra].t+'», poi clic su «'+(qui>=0?a.voci[qui].t:'—')+'»';
     }
     /* Si rimette la voce di prima col mouse; se non si può, a mano, e lo si dice. */
     let tornata=false;
     if(qui>=0&&d.campo&&d.campo.visibile&&!d.campo.spento){
      const ora=attese(d.campo.opzioni),i=ora.voci.findIndex(v=>String(v.v)===String(prima)&&!v.spenta);
      if(i>=0&&await scelgo(i,'rimettere «'+a.voci[qui].t+'»')){const k=await vedi();tornata=!!k&&String(k.valore)===String(prima);}
     }
     if(!tornata){
      if(opz.rimetti)await opz.rimetti(prima);
      else await c.val(`(()=>{const s=${E};if(!s)return;if(${indicePrima}<0)s.selectedIndex=-1;else s.value=${q(prima)};s.dispatchEvent(new Event('input',{bubbles:true}));s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
      await due();if(opz.dopo)await opz.dopo();
      const kk=await vedi(),v=kk?kk.valore:undefined;
      esito.note.push('il valore di prima è stato rimesso a mano (valore e change scritti dalla prova), non con un clic'+(String(v)===String(prima)?'':' — e NON è tornato: ora vale «'+v+'», prima «'+prima+'»'));
      if(String(v)!==String(prima))esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'il valore di prima si rimette',atteso:prima,trovato:v});
     }
    }
   }
  }
 }catch(e){esito.differenze.push({tipo:'funzione',tema:'',che:'la prova di questa tendina è caduta',atteso:'nessun errore',trovato:String(e&&e.message||e).slice(0,400)});
  await c.val(`document.querySelectorAll('.menu-bolla').forEach(b=>{try{b.hidePopover();}catch(e){}})`).catch(()=>{});
 }finally{await tema(temaPrima||'chiaro');}
 esito.esito=esito.differenze.length?'differenza':'ok';
 console.log('   '+(esito.esito==='ok'?'✓':'✗')+' '+superficie+' › '+nome+' · '+esito.voci+' voci · '+esito.gesto+(esito.differenze.length?' · '+esito.differenze.length+' differenze':''));
 return esito;
}
/* Tutte le tendine a schermo dentro un contenitore, una dopo l'altra, trovate per posizione. */
async function provaTutte(superficie,contenitore,opz={}){
 const quante=await c.val(`document.querySelectorAll(${q(contenitore+' select')}).length`);
 const fatte=[];
 for(let i=0;i<quante;i++){
  const E=`document.querySelectorAll(${q(contenitore+' select')})[${i}]`,k=await c.val(`(()=>{const s=${E};return s?{nome:__mb.nome(s),vis:__mb.campo(s).visibile}:null;})()`);
  if(!k)continue;
  if(!k.vis&&opz.soloVisibili!==false)continue;
  const o=typeof opz.per==='function'?{...opz,...opz.per(k.nome)}:opz;
  fatte.push(await provaTendina(superficie,E,o));
 }
 return fatte;
}
function nonRaggiunta(superficie,tendine,perche){NON_RAGGIUNTE.push({superficie,tendine,perche});console.log('   – '+superficie+' › '+tendine+': NON raggiunta · '+perche);}

/* ---- Le superfici ------------------------------------------------------------------------------
   Ognuna porta a schermo le sue tendine, le prova e richiude ciò che ha aperto. S è ciò che il giro
   ha creato nello zaino sintetico (un appunto, due mappe, una presentazione) e che il finally toglie. */
const S={vault:'',nota:'',mappe:[],doc:'',album:''};
const sel=s=>`document.querySelector(${q(s)})`;
const chiudiTutto=()=>c.val(`(()=>{document.querySelectorAll(':popover-open').forEach(p=>{try{p.hidePopover();}catch(e){}});document.querySelectorAll('dialog[open]').forEach(d=>{try{d.close();}catch(e){}});try{closePops();}catch(e){}return true;})()`);

async function supTestate(){
 const N='Testate del banco';
 await c.val(`bancoForma('quattro');bancoAssegna('A','appunti');bancoAssegna('B','mappa');bancoAssegna('C','presenta');bancoAssegna('D','gobbo')`);
 await wait(`document.querySelectorAll('.blocco:not([hidden]) .bhead select.bsel').length===4`,'quattro testate');await c.pausa(700);
 /* Le quattro testate: lo strumento del blocco. Si sceglie davvero in una sola, quella di GOBBO, e si
    sceglie uno strumento che non è a schermo (Parole chiave): cambiare strumento a un blocco è
    reversibile, ma spostare uno strumento già aperto altrove rimescolerebbe il banco. */
 for(const b of ['A','B','C','D']){
  const E=`document.querySelector('.bsel[data-blocco="${b}"]')`;
  if(!await c.val(`!!${E}&&!${E}.closest('.blocco').hidden`)){nonRaggiunta(N,'.bsel[data-blocco='+b+']','il blocco non è a schermo nella forma a quattro');continue;}
  await provaTendina(N,E,b==='D'?{scegli:true,salta:v=>v.v!=='keyword',dopo:()=>c.pausa(700)}:{});
 }
 for(const b of ['E','F','G','H','I'])if(await c.val(`document.querySelector('.bsel[data-blocco="${b}"]')?.options.length===0`))NOTE.push('.bsel[data-blocco='+b+']: nel DOM con zero opzioni e blocco nascosto nella forma a quattro (è lo stesso select delle quattro testate provate).');
 /* I documenti nelle testate. #noteSelect ha gli <optgroup>: nella bolla il titolo è div.ctx-head. */
 await provaTendina(N,sel('.bhead #noteSelect'),{scegli:true,salta:v=>v.v!=='Cellule.md',dopo:async()=>{await c.pausa(700);},fuocoAltrove:'scegliere un appunto lo APRE, e l’editor dell’appunto si prende il fuoco'});
 await provaTendina(N,sel('.bhead #mAmbito'),{scegli:true,salta:v=>!S.mappe.includes(v.v),dopo:async()=>{await c.pausa(900);}});
 /* #presentaDocumenti: scegliere apre o chiude una presentazione, con un salvataggio di mezzo: Esc. */
 await provaTendina(N,sel('.bhead #presentaDocumenti'));
 /* #gobboSchermi senza una sessione è spento: un clic vero non deve aprire niente. Acceso lo prova supGobbo. */
 const g=await c.val(`(()=>{const s=document.getElementById('gobboSchermi');return s?{spento:s.disabled,opzioni:s.options.length}:null;})()`);
 if(g&&g.spento)NOTE.push('#gobboSchermi senza sessione di presentazione: disabled, '+g.opzioni+' opzioni; un clic vero non apre né la bolla né l’elenco nativo: '+q(await clicSpento(sel('#gobboSchermi'))));
}
/* Un clic vero su un campo spento: non deve aprirsi niente. */
async function clicSpento(E){
 const p=await c.val(`(()=>{const s=${E};if(!s)return null;const r=s.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};})()`);if(!p)return null;
 await clicIn(p.x,p.y);await c.pausa(300);
 const r=await c.val(`({bolla:!!document.querySelector('.menu-bolla'),nativo:${E}.matches(':open')})`);if(r.bolla||r.nativo)await tasto('Escape');return r;
}

/* ---- PRESENTA ---------------------------------------------------------------------------------- */
const PP='#presentaPane';
async function comando(nome,dentro=PP){const s=dentro+' [aria-label='+q(nome)+']';await wait(`!!document.querySelector(${q(s)})&&!document.querySelector(${q(s)}).disabled`,'il comando «'+nome+'»');await c.val(`document.querySelector(${q(s)}).scrollIntoView({block:'center',behavior:'instant'})`);await due();await c.clicca(s);await due();}
/* Un campo di PRESENTA può stare dentro un <details> chiuso o nel popover «Altri comandi» in cui la
   barra adattiva mette ciò che non entra: lo si porta a schermo con i clic che farebbe una mano. */
async function portaCampo(E){
 for(let giro=0;giro<4;giro++){
  const p=await c.val(`(()=>{const s=${E};if(!s)return null;let d=null;for(let e=s.parentElement;e;e=e.parentElement)if(e.tagName==='DETAILS'&&!e.open)d=e;
   if(d){const su=d.querySelector(':scope>summary');su.scrollIntoView({block:'center',behavior:'instant'});const r=su.getBoundingClientRect();return {x:r.left+18,y:r.top+r.height/2,che:'details'};}
   const pop=s.closest('[popover]');if(pop&&!pop.matches(':popover-open')){const b=pop.id&&document.querySelector('[aria-controls="'+pop.id+'"]');if(!b)return {che:'popover senza bottone'};b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,che:'popover'};}
   return {che:'niente'};})()`);
  if(!p||!p.x)return p;
  await clicIn(Math.round(p.x),Math.round(p.y));await due();await c.pausa(220);
 }
}
/* I select delle proprietà dell'oggetto scelto, uno per uno, per nome (e per posizione, se il nome si ripete). */
async function campiPresenta(superficie,opz={}){
 await due();await c.pausa(250);
 const TUTTI=`[...document.querySelectorAll('#presentaPane .presenta-campi select')]`;
 const nomi=await c.val(`${TUTTI}.map(s=>s.getAttribute('aria-label'))`),visti={};
 for(const n of nomi){
  const k=visti[n]=(visti[n]??-1)+1,E=`${TUTTI}.filter(s=>s.getAttribute('aria-label')===${q(n)})[${k}]`;
  if(opz.solo&&!opz.solo.includes(n))continue;if(opz.senza&&opz.senza.includes(n))continue;
  await provaTendina(superficie,E,{scegli:true,porta:()=>portaCampo(E),dopo:async()=>{await due();await c.pausa(350);},...(nomi.filter(x=>x===n).length>1?{nome:n+' · '+(k+1)}:{}),...(opz.per?opz.per(n,k):{})});
 }
 return nomi;
}
async function supPresenta(){
 const N='PRESENTA';
 await c.val("bancoForma('uno');bancoAssegna('A','presenta')");await wait(`!!document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')`,'PRESENTA a schermo');
 if(!await c.val('!!ZainoPresenta.documento')){
  await comando('PRESENTAZIONE');await comando('Nuova');await wait(`!!document.querySelector('#uiModal[open]')`,'il nome della presentazione');
  await c.val(`document.querySelector('#umInput').value='Giro delle tendine';document.querySelector('#umOk').click()`);await wait('!!ZainoPresenta.documento','la presentazione nuova');
 }
 S.doc=await c.val('ZainoPresenta.documento.id');
 /* La slide di prova: un testo, una forma, un elenco, due animazioni (un percorso e una sequenza: sono
    loro che fanno nascere Distanza, Ordine e Sovrapposizione; la seconda ha i tre «Avvio»). */
 const O=await c.val(`(()=>{const z=ZainoPresenta,sl=()=>z.documento.stacks[0].slides[0],sid=sl().id,ins=block=>{z.modifica({tipo:'inserisciBlocco',slideId:sid,block});return sl().blocks.at(-1).id;};
  if(sl().blocks.length<3){z.modifica({tipo:'titoloSlide',slideId:sid,title:'Le tendine di PRESENTA'});
   const testo=ins({type:'text',slot:'body',markdown:'Un testo da spostare',style:{box:{x:8,y:22,width:40,height:14},fontSize:28}});
   ins({type:'shape',slot:'body',shape:'rectangle',style:{box:{x:55,y:22,width:20,height:14}}});
   const elenco=ins({type:'list',slot:'body',items:[{markdown:'Primo'},{markdown:'Secondo'},{markdown:'Terzo'}],style:{box:{x:8,y:42,width:40,height:30},fontSize:24}});
   z.modifica({tipo:'animazioni',slideId:sid,animations:[{targetId:testo,effect:'path-line',step:1,start:'click',duration:.8},{targetId:elenco,effect:'list-items',step:2,start:'after',duration:.8}]});}
  const b=t=>sl().blocks.find(x=>x.type===t)?.id;return {sid,titolo:b('title'),testo:b('text'),forma:b('shape'),elenco:b('list'),navbar:b('navbar')};})()`);
 const scegli=async id=>{await chiudiTutto();await c.val(`ZainoPresenta.selezionaOggetto(${q(id)})`);await due();await c.pausa(300);};
 const prova=async(nome,fn)=>{try{await fn();}catch(e){nonRaggiunta(N+' · '+nome,'tutte quelle della scheda','la scheda non si è lasciata provare: '+String(e&&e.message||e).slice(0,300));}};
 await prova('Righelli',async()=>{await scegli('@righelli');await campiPresenta(N+' · Righelli');});
 await prova('Stili pronti',async()=>{await scegli('@stile');await campiPresenta(N+' · Stili pronti');});
 await prova('Sfondo',async()=>{
  /* «Visualizzazione sfondo» nasce solo con uno sfondo personale o con un media di sfondo. */
  await scegli('');
  await c.val(`(async()=>{const k=document.createElement('canvas');k.width=640;k.height=360;const g=k.getContext('2d');g.fillStyle='#cfe8e4';g.fillRect(0,0,640,360);g.fillStyle='#0f766e';g.fillRect(40,40,200,120);
   const blob=await new Promise(r=>k.toBlob(r,'image/png')),s=await ZainoSfondiUI.immagine(new File([blob],'giro-sfondo.png',{type:'image/png'}));
   ZainoPresenta.modifica({tipo:'sfondoPersonale',slideId:ZainoPresenta.documento.stacks[0].slides[0].id,sfondo:s});ZainoPresenta.selezionaOggetto('');return true;})()`);
  await wait(`!!document.querySelector('#presentaPane .presenta-campi select[aria-label="Visualizzazione sfondo"]')`,'il campo «Visualizzazione sfondo»',40);
  await campiPresenta(N+' · Sfondo (sfondo personale)');
  await c.val(`ZainoPresenta.modifica({tipo:'sfondoPersonale',slideId:ZainoPresenta.documento.stacks[0].slides[0].id,sfondo:null});ZainoPresenta.selezionaOggetto('')`);
 });
 await prova('Sfondo con un’immagine',async()=>{
  /* L'altro «Visualizzazione sfondo» (quello che a schermo si chiama «Dimensione») nasce con un media
     di sfondo: un'immagine messa nell'album dello zaino di prova e scelta dal dialogo dei materiali. */
  await scegli('');
  S.album=await c.val(`(()=>{const k=document.createElement('canvas');k.width=320;k.height=180;const g=k.getContext('2d');g.fillStyle='#e7f3f1';g.fillRect(0,0,320,180);g.fillStyle='#0f766e';g.fillRect(20,20,120,70);
   const r=window.vault.album.salva('biologia',{origine:'foto',materiale:'giro-sfondo.png',didascalia:'Giro sfondo',dati:k.toDataURL('image/png')});fotoAggiorna();return r.voce.id;})()`);
  await comando('Album dello zaino');await wait(`!!document.querySelector('.presenta-album-sfondi[open]')`,'il dialogo dei materiali',40);
  await c.clicca('.presenta-album-sfondi [aria-label="Immagine · Giro sfondo"]');await c.clicca('.presenta-album-sfondi [aria-label="Usa come sfondo"]');await wait(`!!ZainoPresenta.documento.stacks[0].slides[0].backgroundMedia`,'il media di sfondo',60);await c.pausa(300);
  await c.val(`ZainoPresenta.selezionaOggetto('')`);
  await wait(`!!document.querySelector('#presentaPane .presenta-campi select[aria-label="Visualizzazione sfondo"]')`,'il campo «Dimensione»',40);
  await campiPresenta(N+' · Sfondo (immagine di sfondo)');
  await c.val(`ZainoPresenta.modifica({tipo:'sfondoMedia',slideId:ZainoPresenta.documento.stacks[0].slides[0].id,backgroundMedia:null});ZainoPresenta.selezionaOggetto('')`);
 });
 await prova('testo',async()=>{await scegli(O.testo);await campiPresenta(N+' · testo');});
 await prova('titolo',async()=>{await scegli(O.titolo);await campiPresenta(N+' · titolo',{solo:['Peso del carattere','Interlinea']});});
 await prova('forma',async()=>{await scegli(O.forma);await campiPresenta(N+' · forma');});
 await prova('elenco',async()=>{await scegli(O.elenco);await campiPresenta(N+' · elenco');});
 await prova('navbar',async()=>{
  if(!O.navbar){await scegli('@titolo');await comando('Inserisci');await comando('Navbar');await wait(`ZainoPresenta.documento.stacks[0].slides[0].blocks.some(b=>b.type==='navbar')`,'la navbar inserita');O.navbar=await c.val(`ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==='navbar').id`);}
  await scegli(O.navbar);await campiPresenta(N+' · navbar');
 });
 /* Le due bolle e il popover dell'aspetto: le tendine stanno dentro un popover, e la bolla con loro. */
 await prova('bolla dell’oggetto',async()=>{
  await scegli(O.testo);
  const apri=async()=>{if(await c.val(`!!document.querySelector('.presenta-bubble:popover-open select')`))return;await c.val(`document.querySelector('.presenta-tabs [aria-pressed=true]').dispatchEvent(new KeyboardEvent('keydown',{key:'F10',shiftKey:true,bubbles:true,cancelable:true}))`);await wait(`!!document.querySelector('.presenta-bubble:popover-open')`,'la bolla dell’oggetto',40);await c.pausa(200);};
  await apri();const E=`document.querySelector('.presenta-bubble select[aria-label="Peso dell’oggetto"]')`;
  if(!await c.val('!!'+E))nonRaggiunta(N+' · bolla dell’oggetto','Peso dell’oggetto','nella bolla aperta da «Comandi dell’oggetto» il select non c’è: '+q(await c.val(`[...document.querySelectorAll('.presenta-bubble select')].map(s=>s.getAttribute('aria-label'))`)));
  else await provaTendina(N+' · bolla dell’oggetto',E,{scegli:true,porta:apri,dopo:async()=>{await due();await c.pausa(350);}});
 });
 await prova('Fusione accanto ai colori',async()=>{
  await scegli(O.testo);await provaTendina(N+' · Fusione',`document.querySelector('.presenta-colori select[aria-label="Fusione"]')`,{scegli:true,dopo:due});
 });
 await prova('bolla di scrittura',async()=>{
  await scegli(O.testo);const foglio=await collegaFoglio();
  try{await foglio.fval(`document.querySelector('[data-block-id="'+${q(O.testo)}+'"]').dispatchEvent(new MouseEvent('dblclick',{bubbles:true}))`);}finally{foglio.ws.close();}
  await wait(`!!document.querySelector('.presenta-bubble:popover-open select[aria-label="Peso delle parole"]')`,'la bolla di scrittura',60);await c.pausa(400);
  /* Il peso vale per le parole SCELTE: si sceglie tutto il testo, come con Cmd+A, sennò non c'è niente da cambiare. */
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:4,...(type==='keyDown'?{commands:['selectAll']}:{})});await c.pausa(400);
  await provaTendina(N+' · bolla di scrittura',`document.querySelector('.presenta-bubble select[aria-label="Peso delle parole"]')`,{scegli:true,dopo:async()=>{await due();await c.pausa(350);},fuocoAltrove:'dopo un formato PRESENTA rimette il fuoco sul foglio, dove si sta scrivendo'});
  if(await c.val(`!!document.querySelector('#presentaPane [aria-label="Termina scrittura"]')`))await comando('Termina scrittura');
 });
 await chiudiTutto();
 return O;
}

/* ---- APPUNTI: il dialogo delle tabelle, da cui si prende il riferimento ------------------------- */
async function supTabella(){
 const N='APPUNTI · dialogo della tabella',D='.note-tabella-dialog';
 await c.val(`(()=>{bancoForma('uno');bancoAssegna('A','appunti');noteOpen(${q(S.nota)},NOTES);})()`);await wait('!!NOTES.cur&&!!NOTES.mde','l’appunto aperto');
 await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector(${q(D+'[open]')})`,'il dialogo della tabella');
 const sezione=async s=>{await c.val(`document.querySelector(${q(D+' [data-sezione="'+s+'"]')}).click()`);await due();await c.pausa(150);};
 const campo=n=>sel(D+' select[aria-label='+q(n)+']'),dopo=async()=>{await due();await c.pausa(250);};
 await sezione('testo');
 await provaTendina(N,campo('Interlinea'),{riferimento:true,scegli:true,dopo});
 await provaTendina(N,campo('Peso'),{scegli:true,dopo});
 await sezione('bordi');await provaTendina(N,campo('Bordi'),{scegli:true,dopo});
 await c.val(`document.querySelectorAll(${q(D)}).forEach(d=>d.close())`);
}
/* ---- I dialoghi dei componenti: Squig e Drawably ------------------------------------------------ */
async function supComponenti(){
 await c.val("bancoForma('uno');bancoAssegna('A','presenta')");await wait(`!!document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')&&!!ZainoPresenta.documento`,'PRESENTA con la presentazione di prova');
 const dopo=async()=>{await due();await c.pausa(300);};
 for(const [N,voce,D,scelta] of [['Dialogo «Componenti Squig»','Da Squig','.squig-dialog:not(.drawably-dialog)','.squig-scelta'],['Dialogo «Componenti Drawably»','Da Drawably','.drawably-dialog','.drawably-scelta']]){
  try{
   await chiudiTutto();await c.val(`ZainoPresenta.selezionaOggetto('@titolo')`);await comando('Inserisci');await comando(voce);await wait(`!!document.querySelector(${q(D+'[open] '+scelta)})`,'il dialogo «'+voce+'»',60);await c.pausa(300);
   /* Il gruppo e le proprietà del componente scelto in apertura. */
   await provaTutte(N,D,{scegli:true,dopo});
   /* Poi i componenti che hanno altre tendine: si scorrono le scelte e si provano i select non ancora visti. */
   const visti=new Set(ESITI.filter(e=>e.superficie===N).map(e=>e.tendina)),quanti=await c.val(`document.querySelectorAll(${q(D+' '+scelta)}).length`);
   for(let i=0;i<quanti;i++){
    await c.val(`document.querySelectorAll(${q(D+' '+scelta)})[${i}].click()`);await due();await c.pausa(120);
    const nomi=await c.val(`[...document.querySelectorAll(${q(D+' select')})].filter(s=>s.checkVisibility()).map(s=>__mb.nome(s))`),nuovi=nomi.filter(n=>!visti.has(n));
    if(!nuovi.length)continue;
    const chi=await c.val(`document.querySelectorAll(${q(D+' '+scelta)})[${i}].textContent.trim().slice(0,40)`);
    for(const n of nuovi){visti.add(n);const E=`[...document.querySelectorAll(${q(D+' select')})].find(s=>__mb.nome(s)===${q(n)})`;const e=await provaTendina(N,E,{scegli:true,dopo});e.note.push('componente «'+chi+'»');}
   }
  }catch(e){nonRaggiunta(N,'le tendine del dialogo','il dialogo non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
  await c.val(`document.querySelectorAll('.squig-dialog').forEach(d=>d.close())`);
 }
}
/* ---- Impostazioni -------------------------------------------------------------------------------- */
async function apriImpostazioni(scheda){
 if(await c.val(`document.getElementById('settingsModal').hidden`)){await c.clicca('#settingsBtn');await wait(`!document.getElementById('settingsModal').hidden`,'le Impostazioni');}
 await c.clicca('#settingsModal [data-tab='+scheda+']');await due();await c.pausa(500);
}
async function supImpostazioni(){
 const dopo=async()=>{await due();await c.pausa(300);};
 await chiudiTutto();
 try{await apriImpostazioni('utente');
  /* Utente: il profilo e i sette campi non salvano niente finché non si preme «Salva»: si sceglie e si
     rimette. La voce di lettura salva subito una preferenza: Esc. */
  await provaTutte('Impostazioni · Utente','#settingsModal',{porta:()=>apriImpostazioni('utente'),dopo,per:n=>({scegli:n!=='voceLettura'})});
 }catch(e){nonRaggiunta('Impostazioni · Utente','profilo, sette campi, voce','la scheda non si è lasciata provare: '+String(e&&e.message||e).slice(0,300));}
 try{await apriImpostazioni('ai');
  /* AI: scegliere un fornitore scrive la configurazione e chiede l'elenco dei modelli alla rete: Esc. */
  await provaTutte('Impostazioni · AI','#settingsModal',{porta:()=>apriImpostazioni('ai')});
  for(const id of ['zchatSettingsProvider','zchatSettingsModel'])if(!ESITI.some(e=>e.tendina===id)){const k=await c.val(`__mb.campo(document.getElementById(${q(id)}))`);nonRaggiunta('Impostazioni · AI','#'+id,k?(k.spento?'è disabled (senza chiave API non c’è niente da scegliere): un clic vero non apre niente '+q(await clicSpento(sel('#'+id))):'non è a schermo'):'non esiste');}
 }catch(e){nonRaggiunta('Impostazioni · AI','fornitore e modello','la scheda non si è lasciata provare: '+String(e&&e.message||e).slice(0,300));}
 try{await apriImpostazioni('tuning');await wait(`document.querySelectorAll('.tuning-card').length>=3`,'le carte di TUNING',60);
  A.equal(await c.val("document.querySelector('.tuning-filtri select')"),null,'la galleria espone tutti gli stili senza filtro Mostra');
 }catch(e){nonRaggiunta('Impostazioni · TUNING','galleria degli stili',String(e.message));}
}
/* «Carica sfondo»: il dialogo di TUNING, aperto dal suo bottone. */
async function supCaricaSfondo(){
 const N='Dialogo «Carica sfondo» (TUNING)',D='dialog.tuning-sfondo';
 try{await apriImpostazioni('tuning');
  await c.val(`[...document.querySelectorAll('#tuningPane button')].find(b=>b.textContent.trim()==='Mappe')?.click()`);await due();
  await c.val(`[...document.querySelectorAll('#tuningPane button')].find(b=>b.textContent==='Nuovo stile').click()`);
  const w="document.querySelector('.tuning-finestra iframe')?.contentWindow";
  await wait(w+'?.ZainoTuningAmbiente','l’editor mappa',80);
  await c.val(`(()=>{const s=${w}.document.querySelector('[data-aspetto=sfondo]');s.value='raccolta';s.dispatchEvent(new Event('change'));})()`);
  await wait(`!!document.querySelector(${q(D+'[open]')})`,'il dialogo «Carica sfondo»',40);await c.pausa(200);
  const dopo=async()=>{await due();await c.pausa(200);};
  /* «Adattamento» sparisce quando il comportamento è «Pattern»: si prova prima lui, poi il comportamento. */
  await provaTendina(N,sel(D+' select[aria-label="Adattamento dello sfondo"]'),{scegli:true,dopo});
  await provaTendina(N,sel(D+' select[aria-label="Comportamento dello sfondo"]'),{scegli:true,dopo});
 }catch(e){nonRaggiunta(N,'Comportamento, Adattamento','il dialogo non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val(`document.querySelectorAll('dialog.tuning-sfondo,dialog.tuning-finestra').forEach(d=>d.close())`);
}
/* L'iframe di TUNING è un altro documento: si registra ciò che apre ogni campo senza cambiare valori. */
async function supTuningIframe(){
 const N='Iframe di TUNING (tuning-ambiente.html)',W=`document.querySelector('.tuning-finestra[open]>iframe')?.contentWindow`;
 const temaPrima=await c.val('document.documentElement.dataset.theme');
 const attesi={Mappe:['Tratto dei riquadri','Font della mappa','Forma delle freccie'],Slide:['Step'],Navbar:['Tipo di navbar','Step della navbar','Orientamento']};
 const rapporto=[];
 try{await apriImpostazioni('tuning');
  for(const t of TEMI)for(const tipo of Object.keys(attesi)){
   await c.val(`document.querySelectorAll('.tuning-finestra').forEach(d=>d.close())`);await due();
   await tema(t);
   await c.val(`[...document.querySelectorAll('#tuningPane button')].find(b=>b.textContent.trim()===${q(tipo)})?.click()`);await c.pausa(500);
   const carta=await c.val(`(()=>{const b=document.querySelector('#tuningPane .tuning-card .tuning-apri');if(!b)return null;b.scrollIntoView({block:'center',behavior:'instant'});const r=b.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2),nome:b.getAttribute('aria-label')};})()`);
   if(!carta){rapporto.push({tipo,errore:'nessuna carta di stile'});nonRaggiunta(N,tipo,'nessuna carta di stile');continue;}
   await clicIn(carta.x,carta.y);
   try{await wait(`!!${W}?.ZainoTuningAmbiente&&${W}.document.readyState==='complete'`,'l’ambiente di TUNING per '+tipo,90);}catch(e){rapporto.push({tipo,errore:String(e.message)});nonRaggiunta(N,tipo,e.message);continue;}
   await c.pausa(1200);
   const stato=await c.val(`(()=>{const w=${W},d=w.document,f=document.querySelector('.tuning-finestra>iframe').getBoundingClientRect();
    const chevron=r=>r.style.getPropertyValue('--menu-chevron');
    return {tipo:${q(tipo)},tema:d.documentElement.dataset.theme,carta:${q(carta.nome)},chevronEreditato:!!chevron(d.documentElement)&&chevron(d.documentElement)===chevron(document.documentElement),ZainoMenu:typeof w.ZainoMenu,tendina:typeof w.ZainoMenu?.tendina,script:[...d.scripts].map(s=>s.src.split('/').pop()).filter(s=>/menu-bolla|tendine/.test(s)),css:[...d.querySelectorAll('link[rel=stylesheet]')].map(l=>l.href.split('/').pop()).filter(s=>/tendine|comandi/.test(s)),
     select:[...d.querySelectorAll('select')].map((s,i)=>{const r=s.getBoundingClientRect();return {i,nome:s.getAttribute('aria-label')||s.id||s.dataset.aspetto||'select',visibile:s.checkVisibility()&&r.width>0&&r.height>0,spento:s.disabled,voci:s.options.length,x:Math.round(f.left+r.left+r.width/2),y:Math.round(f.top+r.top+r.height/2),dentro:r.top>=0&&r.bottom<=w.innerHeight};})};})()`);
   const Ntipo=N+' · '+tipo+' · '+t;
   if(stato.tema!==t||!stato.chevronEreditato)nonRaggiunta(Ntipo,'tema e chevron','atteso '+t+' con chevron ereditato, ottenuto '+q([stato.tema,stato.chevronEreditato]));
   const campi=stato.select.filter(s=>s.visibile&&!s.spento&&s.voci);
   for(const nome of attesi[tipo])if(!campi.some(s=>s.nome===nome))nonRaggiunta(Ntipo,nome,'campo atteso non visibile o disabilitato');
   /* Un clic vero su ogni select visibile dell'iframe: che cosa si apre? */
   for(const s of campi){
    const E=`${W}.document.querySelectorAll('select')[${s.i}]`;
    /* ⚠️ Che l'elenco nativo si apra davvero dipende anche dal Mac: a finestra non in primo piano macOS
       non lo apre, e :open resta falso (visto il 17 novembre fra una corsa e l'altra). Perciò si guarda
       anche la cosa che non dipende da nessuno: il mousedown del clic vero arriva al select già fermato
       (preventDefault del menu a bolla) oppure no? Se no, l'elenco che si apre è quello del sistema. */
    const p=await c.val(`(()=>{const w=${W},s=${E},f=document.querySelector('.tuning-finestra>iframe').getBoundingClientRect();s.scrollIntoView({block:'center',behavior:'instant'});const r=s.getBoundingClientRect();
     w.__mbPremuto=null;s.addEventListener('mousedown',e=>{w.__mbPremuto={fermato:e.defaultPrevented};},{once:true});return {x:Math.round(f.left+r.left+r.width/2),y:Math.round(f.top+r.top+r.height/2)};})()`);
    await clicIn(p.x,p.y);await c.pausa(450);
    const v=await c.val(`(()=>{const w=${W},s=${E},b=w.document.querySelector('.menu-bolla:popover-open'),l=b?.querySelector(${q(ELENCO)}),voci=b?[...b.querySelectorAll(${q(VOCI)})]:[],v0=voci[0];
     const allineamento=!!s.dataset.menuAllineamento,attivo=allineamento?'aria-pressed':'aria-checked',scelta=voci.find(e=>e.getAttribute(attivo)==='true'),spunta=scelta&&v0?.querySelector('span')?w.getComputedStyle(scelta,'::before').maskImage:null;
     const quadrato=e=>{const r=e.getBoundingClientRect(),g=e.querySelector('svg')?.getBoundingClientRect();
      return !!g&&r.width>0&&Math.abs(r.width-r.height)<.5&&Math.abs(r.left+r.right-g.left-g.right)<=1&&Math.abs(r.top+r.bottom-g.top-g.bottom)<=1;};
     return {bolla:!!b,nativo:s.matches(':open'),mousedownFermato:w.__mbPremuto?w.__mbPremuto.fermato:'il mousedown non è arrivato al select',finestraInPrimoPiano:document.hasFocus(),voci:voci.length,opzioni:[...s.options].filter(o=>!o.hidden||o.selected).length,
     allineamentoQuadrato:allineamento?quadrato(s.parentElement.firstElementChild)&&voci.length===3&&voci.every(quadrato):null,
     ruolo:l?.getAttribute('role')??null,ruoloAtteso:allineamento?'group':'menu',scelta:scelta?(scelta.getAttribute('aria-label')||scelta.textContent):null,icone:voci.some(e=>e.querySelector('svg')),spunta:spunta?.slice(0,60)??null,temaIframe:w.document.documentElement.dataset.theme||'(nessuno)',
     rit:b?(()=>{const f=document.querySelector('.tuning-finestra>iframe').getBoundingClientRect(),r=b.getBoundingClientRect(),k=s.getBoundingClientRect(),x0=f.left+Math.min(r.left,k.left)-60,y0=f.top+Math.min(r.top,k.top)-60,x1=f.left+Math.max(r.right,k.right)+60,y1=f.top+Math.max(r.bottom,k.bottom)+60;return {x:Math.max(0,Math.round(x0)),y:Math.max(0,Math.round(y0)),width:Math.round(Math.min(innerWidth,Math.max(x1,x0+420))-Math.max(0,x0)),height:Math.round(Math.min(innerHeight,y1)-Math.max(0,y0))};})():null,
     altezzaVoce:v0?Math.round(v0.getBoundingClientRect().height*100)/100:null,corpo:v0?w.getComputedStyle(v0).fontSize:null,classi:b?b.className:null,dentro:b?(()=>{const r=b.getBoundingClientRect();return r.left>=0&&r.top>=0&&r.right<=w.innerWidth&&r.bottom<=w.innerHeight;})():null};})()`);
    const rit=v.rit;delete v.rit;Object.assign(s,v);
    if(v.bolla)s.foto=[await foto(t+'-iframe-tuning-'+pezzo(tipo)+'-'+pezzo(s.nome)+(stato.select.filter(x=>x.nome===s.nome).length>1?'-'+s.i:''),rit)];
    if(v.opzioni&&(!v.bolla||v.voci!==v.opzioni||v.ruolo!==v.ruoloAtteso))nonRaggiunta(Ntipo,s.nome,'atteso «'+v.ruoloAtteso+'» con '+v.opzioni+' voci; '+q(v));
    if(v.allineamentoQuadrato===false)nonRaggiunta(Ntipo,s.nome,'attesi pulsanti quadrati con icona centrata, nel campo e nella bolla');
    /* ⚠️ L'elenco nativo non sente l'Esc di CDP e non entra nella foto: lo si chiude togliendo il fuoco. */
    if(v.nativo){await c.val(`${E}.blur()`);await c.pausa(200);s.nativoChiuso=!await c.val(`${E}.matches(':open')`);continue;}
    await tasto('Escape');await c.pausa(250);
    if(await c.val(`!${W}`)){s.nota='Esc ha chiuso anche la finestra di TUNING';nonRaggiunta(Ntipo,s.nome,s.nota);break;}
    const aperta=`${W}.document.querySelector('.menu-bolla:popover-open')`;
    if(await c.val(`!!${aperta}`)){
     nonRaggiunta(Ntipo,s.nome,'Esc ha lasciato aperta la bolla');
     await c.val(`${aperta}.hidePopover()`);
    }
   }
   rapporto.push(stato);
   console.log('   · iframe '+tipo+' '+t+': '+campi.length+' tendine a schermo, '+campi.filter(s=>s.bolla).length+' aprono la bolla');
  }
 }catch(e){nonRaggiunta(N,'tutte','l’ambiente non si è lasciato aprire: '+String(e&&e.message||e).slice(0,300));}
 /* La finestra di TUNING chiede conferma se la bozza è cambiata: qui non è cambiato niente. */
 await c.val(`document.querySelectorAll('.tuning-finestra').forEach(d=>d.close())`);
 await tema(temaPrima||'chiaro');
 S.iframe=rapporto;return rapporto;
}
/* ---- Chat, Raccoglitore, Ripasso ------------------------------------------------------------------ */
async function supChat(){
 const N='Chat';
 try{await chiudiTutto();if(!await c.val(`document.getElementById('settingsModal').hidden`))await c.clicca('#settingsClose');
  if(await c.val(`document.getElementById('zchatWindow').hidden`)){await c.clicca('#chatBtn');await wait(`!document.getElementById('zchatWindow').hidden`,'la finestra della chat');await c.pausa(600);}
  /* Il ruolo si ricorda in localStorage, che il giro rimette com'era. */
  await provaTendina(N,sel('#zchatRole'),{scegli:true,dopo:async()=>{await due();await c.pausa(300);}});
 }catch(e){nonRaggiunta(N,'#zchatRole','la chat non si è lasciata provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val(`document.getElementById('zchatWindow').hidden||document.getElementById('zchatClose').click()`);await c.pausa(300);
}
async function supStudio(){
 const dopo=async()=>{await due();await c.pausa(350);};
 await chiudiTutto();await c.val(`bancoForma('due-col');bancoAssegna('A','studio');bancoAssegna('C','flashcard')`);
 try{await wait(`!!document.getElementById('zschedeKind')?.checkVisibility()`,'il Raccoglitore',60);await c.pausa(500);
  await provaTendina('Raccoglitore',sel('#zschedeKind'),{scegli:true,dopo});
  await c.clicca('#zschedeNewButton');await wait(`!!document.getElementById('zschedeSource')?.checkVisibility()`,'la sezione «Nuova scheda»',40);await c.pausa(400);
  await provaTendina('Raccoglitore · Nuova scheda',sel('#zschedeSource'),{scegli:true,dopo});
  await provaTendina('Raccoglitore · Nuova scheda',sel('#zschedePreset'),{scegli:true,dopo});
  await c.clicca('#zschedeBack');await c.pausa(300);
 }catch(e){nonRaggiunta('Raccoglitore','#zschedeKind, #zschedeSource, #zschedePreset','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 try{await c.clicca('#zstudyBrowse');await wait(`!!document.getElementById('zstudyOrigin')?.checkVisibility()`,'la vista «Domande» del Ripasso',40);await c.pausa(400);
  await provaTendina('Ripasso · Domande',sel('#zstudyOrigin'),{scegli:true,dopo});
 }catch(e){nonRaggiunta('Ripasso · Domande','#zstudyOrigin','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
}
/* ---- MAPPA: i due pannellini, e le due modali che non sono <dialog> ------------------------------ */
async function supMappa(){
 const dopo=async()=>{await due();await c.pausa(400);};
 await chiudiTutto();
 await c.val(`(async()=>{bancoForma('due-col');bancoAssegna('A','mappa');bancoAssegna('C','appunti');MAPPA.registro='mie';await mappaApriMia(${q(S.mappe[0])});noteOpen(${q(S.nota)},NOTES);return true;})()`);
 await wait(`document.querySelectorAll('#mappaSvg .mnodo').length===3&&!!NOTES.cur`,'la mappa di prova e l’appunto',80);await c.pausa(400);
 try{
  const apri=async()=>{if(await c.val(`document.getElementById('mappaPop').hasAttribute('open')`))return;await c.clicca('#mVista');await wait(`document.getElementById('mappaPop').hasAttribute('open')`,'il pannellino della vista',30);await c.pausa(250);};
  await apri();
  /* Linee, etichette e i quattro dell'aspetto: scrivono nella vista della mappa di prova. */
  await provaTutte('MAPPA · #mappaPop (vista e aspetto)','#mappaPop',{scegli:true,porta:apri,dopo,riapri:apri});
 }catch(e){nonRaggiunta('MAPPA · #mappaPop','#mLinee, #mEtichette, [data-aspetto]','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val('closePops()');
 try{
  const apri=async()=>{if(await c.val(`document.getElementById('matPop').hasAttribute('open')`))return;await c.clicca('#noteHost .ncb-mat');await wait(`document.getElementById('matPop').hasAttribute('open')&&document.getElementById('matZaino').options.length>0`,'il pannellino «Cita un materiale»',30);await c.pausa(250);};
  await apri();
  await provaTendina('MAPPA e APPUNTI · #matPop (Cita un materiale)',sel('#matZaino'),{scegli:true,porta:apri,dopo,riapri:apri});
 }catch(e){nonRaggiunta('#matPop','#matZaino','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val('closePops()');
 try{
  /* «Nasce dal documento»: la domanda di askText quando si crea un appunto nello zaino. Si annulla. */
  await c.clicca('#noteNew');await wait(`!!document.querySelector('#uiModal[open] #umSel')&&!document.getElementById('umExtra').hidden`,'la modale con «Nasce dal documento»',40);await c.pausa(250);
  await provaTendina('#uiModal (Nasce dal documento)',sel('#umSel'),{scegli:true,dopo});
 }catch(e){nonRaggiunta('#uiModal','#umSel','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val(`document.querySelector('#uiModal[open] #umCancel')?.click()`);await c.pausa(200);
 try{
  await c.val('riquadriApri()');await wait(`!document.getElementById('riquadriModal').hidden&&!!document.getElementById('riquadriStileIcone')`,'la modale dei riquadri',30);await c.pausa(250);
  /* La scelta salva una preferenza e RIFÀ il select: si sceglie e si rimette, tutto nello zaino di prova. */
  await provaTendina('#riquadriModal (vestito dei riquadri)',sel('#riquadriStileIcone'),{scegli:true,dopo});
 }catch(e){nonRaggiunta('#riquadriModal','#riquadriStileIcone','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val('riquadriChiudi()');
}
/* ---- Gli altri dialoghi: stili della community, dizionari ---------------------------------------- */
async function supDialoghi(){
 const dopo=async()=>{await due();await c.pausa(350);};
 await chiudiTutto();
 try{
  await c.val("bancoForma('uno');bancoAssegna('A','presenta')");await wait(`!!document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')&&!!ZainoPresenta.documento`,'PRESENTA');
  await c.val(`ZainoPresenta.selezionaOggetto('@stile')`);await due();await c.pausa(300);
  /* Dal 18 novembre 2026 «Stili della community…» non sta più nella sezione STILE (gli stili si importano in TUNING): il dialogo
     si apre qui direttamente, per provarne la tendina. */
  await c.val(`(()=>{const d=ZainoPresenta.documento,s=d.stacks[0].slides[0];ZainoStiliUI.apri({tipo:'slide',nome:'Stile slide',stile:ZainoStili.slide(d,s),destinazione:'Prova della tendina',valido:()=>true,applica:()=>{}});})()`);await wait(`!!document.querySelector('dialog.stili-community[open] select')`,'il dialogo «Stili della community»',40);await c.pausa(400);
  /* Scegliere uno stile lo PROVA sulla presentazione: si guarda e si chiude con Esc. */
  await provaTendina('Dialogo «Stili della community»',sel('dialog.stili-community select'));
 }catch(e){nonRaggiunta('Dialogo «Stili della community»','lo stile da provare','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val(`document.querySelectorAll('dialog.stili-community').forEach(d=>d.close())`);
 try{
  await c.val(`(()=>{bancoForma('uno');bancoAssegna('A','appunti');noteOpen(${q(S.nota)},NOTES);})()`);await wait('!!NOTES.cur&&!!NOTES.mde','l’appunto aperto');await c.pausa(300);
  await c.clicca('#noteHost .note-lingua');await wait(`!!document.querySelector('.note-dizionari-menu [data-dizionari-azione=abbina]')`,'il menu della lingua',30);
  await c.clicca('.note-dizionari-menu [data-dizionari-azione=abbina]');await wait(`!!document.querySelector('dialog.note-dizionari-dialog[open]')`,'il dialogo «Abbina i dizionari»',30);await c.pausa(300);
  const k=await c.val(`__mb.campo(document.querySelector('dialog.note-dizionari-dialog select[aria-label="Secondo dizionario"]'))`);
  if(!k)nonRaggiunta('Dialogo «Abbina i dizionari»','Secondo dizionario','nel dialogo aperto il select non c’è: '+q(await c.val(`document.querySelector('dialog.note-dizionari-dialog').innerText.slice(0,300)`)));
  else if(!k.opzioni.length)nonRaggiunta('Dialogo «Abbina i dizionari»','Secondo dizionario','il select c’è ma ha ZERO opzioni: nello zaino di prova non è installato nessun dizionario oltre l’italiano (scaricarli chiede la rete). Un clic vero non apre niente: '+q(await clicSpento(sel('dialog.note-dizionari-dialog select[aria-label="Secondo dizionario"]'))));
  else await provaTendina('Dialogo «Abbina i dizionari»',sel('dialog.note-dizionari-dialog select[aria-label="Secondo dizionario"]'),{scegli:true,dopo});
 }catch(e){nonRaggiunta('Dialogo «Abbina i dizionari»','Secondo dizionario','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val(`document.querySelectorAll('dialog.note-dizionari-dialog').forEach(d=>d.close())`);
}

/* ---- PRESENTA: una freccia a bolla aperta non sposta l'oggetto scelto ----------------------------
   L'oggetto si sposta con le frecce quando il fuoco è su di lui, DENTRO l'iframe della slide. Prima si
   guarda che lì la freccia lo sposti davvero (sennò la prova non proverebbe niente); poi, con lo stesso
   oggetto scelto e col fuoco ancora sulla slide, si apre una tendina con un clic vero e si premono le
   quattro frecce: la posizione dell'oggetto deve restare quella. */
async function collegaFoglio(){const WS=require('ws');
  const url=await c.val(`document.querySelector('#presentaPane iframe').src`),bersagli=await(await fetch('http://localhost:'+(process.env.STUDIA_PORTA||8999)+'/json')).json(),b=bersagli.find(x=>x.type==='iframe'&&x.url===url);
  if(!b)throw Error('l’iframe della slide non è fra i bersagli di CDP');
  const ws=new WS(b.webSocketDebuggerUrl);await new Promise((ok,ko)=>{ws.once('open',ok);ws.once('error',ko);});let n=0;const attese=new Map();ws.on('message',raw=>{const m=JSON.parse(raw);if(m.id){attese.get(m.id)?.(m);attese.delete(m.id);}});
  const fval=async expression=>{const m=await new Promise(r=>{const id=++n;attese.set(id,r);ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,returnByValue:true,awaitPromise:true}}));});if(m.result.exceptionDetails)throw Error(q(m.result.exceptionDetails));return m.result.result.value;};
  return {ws,fval};
}
async function supFrecce(O){
 const N='PRESENTA · frecce a bolla aperta';
 const esito={superficie:N,tendina:'Peso del carattere, con l’oggetto «testo» scelto sulla slide',chi:'select[aria-label="Peso del carattere"]',esito:'',differenze:[],note:[],foto:[],posto:{},voci:0,gesto:'frecce'};ESITI.push(esito);
 let ws;
 try{
  await chiudiTutto();await c.val("bancoForma('uno');bancoAssegna('A','presenta')");await wait(`!!ZainoPresenta.documento`,'la presentazione di prova');
  await wait(`!!document.querySelector('#presentaPane iframe')?.src`,'l’anteprima della slide');
  await c.val(`document.querySelector('#presentaPane iframe').scrollIntoView({block:'center',behavior:'instant'})`);await due();
  const collegamento=await collegaFoglio();ws=collegamento.ws;const fval=collegamento.fval;
  const pronta=async()=>{for(let i=0;i<60;i++){if(await fval(`document.querySelector('.reveal')?.dataset.modificaPronta==='true'&&document.querySelector('.reveal').dataset.bloccato==='false'`))return;await c.pausa(80);}throw Error('la slide non è pronta alla modifica');};
  const box=()=>c.val(`JSON.stringify(ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.id===${q(O.testo)}).style.box)`);
  const sulFoglio=async()=>{
   await pronta();
   const punto=await fval(`(()=>{const b=document.querySelector(${q('section.present .presenta-slide [data-block-id="'+O.testo+'"]')});if(!b)return null;const r=b.getBoundingClientRect();
    for(const k of [.5,.15,.85]){const x=r.left+r.width*k,y=r.top+r.height/2;if(document.elementFromPoint(x,y)?.closest('[data-block-id]')===b)return {x,y};}return null;})()`);
   A(punto,'il riquadro di testo deve essere cliccabile nella slide corrente');
   const f=await c.val(`(()=>{const f=document.querySelector('#presentaPane iframe'),r=f.getBoundingClientRect();return {x:r.x,y:r.y,k:r.width/f.clientWidth};})()`);
   await clicIn(f.x+punto.x*f.k,f.y+punto.y*f.k);
   await wait(`ZainoPresenta.bloccoSelezionato===${q(O.testo)}`,'il riquadro di testo scelto con il mouse');await due();
   A.equal(await fval('document.activeElement?.dataset.blockId'),O.testo,'il clic porta il fuoco sul riquadro di testo');
  };
  /* Il controllo: col fuoco sull'oggetto, la freccia lo sposta. */
  await sulFoglio();const b0=await box();await tasto('ArrowRight');let mosso=false;for(let i=0;i<30&&!mosso;i++){await c.pausa(80);mosso=await box()!==b0;}
  if(!mosso)esito.differenze.push({tipo:'funzione',tema:'',che:'controllo, la freccia destra sul riquadro scelto nella slide lo sposta',atteso:'posizione diversa da '+b0,trovato:await box()});
  else{esito.note.push('controllo: col fuoco sull’oggetto, la freccia destra lo sposta da '+b0+' a '+await box());await sulFoglio();await tasto('ArrowLeft');for(let i=0;i<30&&await box()!==b0;i++)await c.pausa(80);}
  if(await box()!==b0){await c.val(`(()=>{const z=ZainoPresenta,s=z.documento.stacks[0].slides[0],b=s.blocks.find(b=>b.id===${q(O.testo)});z.modifica({tipo:'blocco',slideId:s.id,blockId:b.id,block:{...b,style:{...b.style,box:${b0}}}});})()`);await c.pausa(300);}
  /* La prova: oggetto scelto, fuoco sulla slide, clic vero sulla tendina, quattro frecce. */
  await sulFoglio();
  const prima=await box(),selettore='#presentaPane .presenta-campi select[aria-label="Peso del carattere"]',E=sel(selettore);
  let k=await leggi(E);if(!k?.visibile){await portaCampo(E);k=await leggi(E);}
 if(k?.visibile&&!k.colpito){
  await c.val(`${E}?.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})`);await due();k=await leggi(E);
 }
 if(!k?.visibile||!k.inFinestra||!k.colpito){
  const contesto=await c.val(`(()=>{const rect=s=>{const r=document.querySelector(s)?.getBoundingClientRect();return r?[Math.round(r.top),Math.round(r.bottom)]:null;};return {pannello:rect('#presentaPane .presenta-campi'),anteprima:rect('#presentaPane .presenta-anteprima')};})()`);
  esito.foto.push(await foto('chiaro-presenta-frecce-peso-NON-CLICCABILE'));
  throw Error('«Peso del carattere» non è cliccabile con il testo scelto: '+q({campo:k?.rect,sotto:k?.sotto,visibile:k?.visibile,contesto}));
 }
  await c.punta(selettore,k.centro);
  await clicIn(k.centro.x,k.centro.y);
  if(!await bollaAperta()||await c.val(`${E}?.getAttribute('aria-expanded')`)!=='true'){
   const d=await leggi(E);esito.foto.push(await foto('chiaro-presenta-frecce-peso-NON-APERTO',ritaglio(k,null,{w:await c.val('innerWidth'),h:await c.val('innerHeight')},160)));
   throw Error('la bolla di «Peso del carattere» non si è aperta al primo clic dopo aver scelto il testo: '+q({nativo:d?.nativo,fuoco:d?.attivo,sotto:k.sotto}));
  }
  const fuochi=[await c.val(`__mb.bolla(${E}).fuoco`)];
  for(const t of ['ArrowDown','ArrowRight','ArrowLeft','ArrowUp']){
   await tasto(t);await due();await c.pausa(260);fuochi.push(await c.val(`__mb.bolla(${E})?.fuoco`));
   const dopo=await box();
   if(dopo!==prima)esito.differenze.push({tipo:'funzione',tema:'chiaro',che:t+' a bolla aperta ha spostato il riquadro',atteso:prima,trovato:dopo});
  }
  if(!Number.isInteger(fuochi[1])||fuochi[1]===fuochi[0])esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'la freccia in giù muove il fuoco fra le voci',atteso:'una voce diversa da '+fuochi[0],trovato:fuochi[1]});
  esito.note.push('posizione dell’oggetto prima '+prima+' · dopo ↓ → ← ↑ a bolla aperta '+await box()+' · fuoco sulle voci: '+fuochi.join(' → '));
  const bolla=await c.val(`__mb.bolla(${E})`);esito.voci=bolla.voci.length;esito.foto.push(await foto('chiaro-presenta-frecce-a-bolla-aperta',ritaglio(k,bolla,bolla.finestra,160)));
  await tasto('Escape');await bollaChiusa();
  /* Dal campo chiuso, col fuoco su di lui: la freccia apre la bolla e l'oggetto resta fermo. */
  await tasto('ArrowDown');const aperta=await bollaAperta();await c.pausa(300);const poi=await box();
  if(!aperta)esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'dal campo, la freccia in giù apre la bolla',atteso:'aperta',trovato:'no (fuoco su '+await c.val('__mb.dico(document.activeElement)')+')'});
  if(poi!==prima)esito.differenze.push({tipo:'funzione',tema:'chiaro',che:'la freccia sul campo non sposta l’oggetto scelto',atteso:prima,trovato:poi});
  await tasto('Escape');await bollaChiusa();
 }catch(e){esito.differenze.push({tipo:'funzione',tema:'',che:'la prova delle frecce è caduta',atteso:'nessun errore',trovato:String(e&&e.message||e).slice(0,400)});await tasto('Escape');}
 finally{try{ws&&ws.close();}catch(e){}}
 esito.esito=esito.differenze.length?'differenza':'ok';
 console.log('   '+(esito.esito==='ok'?'✓':'✗')+' '+N+(esito.differenze.length?' · '+q(esito.differenze):''));
}
/* ---- GOBBO: lo schermo della presentazione si accende solo con una sessione in corso -------------- */
async function supGobbo(){
 const N='GOBBO';
 try{
  await chiudiTutto();await c.val("bancoForma('due-col');bancoAssegna('A','presenta');bancoAssegna('C','gobbo')");await wait(`!!ZainoPresenta.documento&&!!document.getElementById('gobboSchermi')`,'PRESENTA e GOBBO a schermo',60);await c.pausa(400);
  await c.val('ZainoPresenta.presenta()');await wait('!!ZainoPresenta.regia','la sessione di presentazione',80);await c.pausa(800);
  const k=await c.val(`__mb.campo(document.getElementById('gobboSchermi'))`);
  /* Scegliere uno schermo sposta la finestra pubblica: Esc. */
  if(k.spento||!k.visibile)nonRaggiunta(N,'#gobboSchermi','anche con la sessione in corso il select è '+(k.spento?'disabled':'fuori schermo')+' ('+k.opzioni.length+' opzioni)');
  else await provaTendina(N,sel('#gobboSchermi'));
 }catch(e){nonRaggiunta(N,'#gobboSchermi','non si è lasciato provare: '+String(e&&e.message||e).slice(0,300));}
 await c.val(`(async()=>{if(ZainoPresenta.regia)await vault.presentazioni.comando({azione:'sessione',corso:'biologia',sessionId:ZainoPresenta.regia.stato.sessionId,comando:'chiudi'});return true;})()`).catch(()=>{});
 try{await wait('!ZainoPresenta.regia','la sessione chiusa',40);}catch(e){NOTE.push('GOBBO: la sessione di presentazione non risulta chiusa dopo il comando «chiudi».');}
}

/* ---- Il rapporto -------------------------------------------------------------------------------- */
function scriviRapporto(conto){
 const md=s=>String(s).replace(/\|/g,'\\|').replace(/\n/g,' ');
 const righe=['| superficie | tendina | voci | campo → voce (px) | posto chiaro / scuro | gesto | esito | differenze | foto |','|---|---|---|---|---|---|---|---|---|'];
 for(const e of ESITI){
  const per=tipo=>e.differenze.filter(d=>d.tipo===tipo);
  const dico=d=>(d.tema?'['+d.tema+'] ':'')+d.che+': atteso '+(typeof d.atteso==='string'?d.atteso:q(d.atteso))+', trovato '+(typeof d.trovato==='string'?d.trovato:q(d.trovato));
  /* Una differenza uguale nei due temi si scrive una volta. */
  const unite=[];for(const d of e.differenze){const u=unite.find(x=>x.tipo===d.tipo&&x.che===d.che&&q(x.atteso)===q(d.atteso)&&q(x.trovato)===q(d.trovato));if(u)u.tema+=' e '+d.tema;else unite.push({...d});}
  const scala=e.campoAlto==null?'':Math.abs(e.campoAlto-e.voceAlta)<=6?(e.voceAlta>=36?'':' — coerente col campo, ma più bassa del riferimento'):' — **campo alto '+e.campoAlto+', voci alte '+e.voceAlta+'**';
  const esito=e.esito==='ok'?'ok':e.esito==='differenza'?(per('funzione').length||per('voci').length?'**ROSSO**':per('posto').length?'differenza di posto':per('vestito').length||per('contorno').length?'differenza di vestito':'differenza di scala')+(per('scala').length?scala:''):e.esito;
  righe.push('| '+[e.superficie,'`'+md(e.tendina)+'`',e.voci||'',e.campoAlto!=null?e.campoAlto+' → '+e.voceAlta:'',(e.posto.chiaro||'—')+' / '+(e.posto.scuro||'—'),md(e.gesto),esito,md(unite.map(d=>'**'+d.tipo+'** '+dico(d)).concat(e.note.map(n=>'_nota_: '+n)).join('<br>'))||'—',e.foto.map(f=>'`'+f+'`').join(' ')].join(' | ')+' |');
 }
 const non=['| superficie | tendine | perché |','|---|---|---|',...NON_RAGGIUNTE.map(n=>'| '+md(n.superficie)+' | '+md(n.tendine)+' | '+md(n.perche)+' |')];
 const testo=['# Giro del menu a bolla — tabella scritta dalla prova','',
  'Scritta da `test/cdp/prova-menu-bolla-app.js` il '+new Date().toLocaleString('it-IT')+'. Finestra '+conto.finestra+'. Riferimento del vestito: la bolla di «Interlinea» nel dialogo delle tabelle di APPUNTI.','',
  '**'+conto.provate+' tendine provate** su '+conto.superfici+' superfici · '+conto.ok+' senza differenze · '+conto.rosse+' con un guasto di funzione o di voci · '+conto.posto+' con una differenza di posto · '+conto.vestito+' con una differenza di vestito o di contorno · '+conto.scala+' con la sola differenza di scala (voce alta 27 px invece di 40) · '+conto.nonProvate+' trovate ma non provate · '+NON_RAGGIUNTE.length+' non raggiunte.','',
  'La scala, tendina per tendina: '+conto.scalaRiferimento+' hanno campo e voci alla scala del riferimento (40 px) · '+conto.scalaDensaCoerente+' hanno campo e voci alla scala densa (27 px): diverse dal riferimento, coerenti fra loro · **'+conto.scalaStonata+' hanno il campo e le voci di altezze diverse** (quali e quanto: la colonna «campo → voce»). Anello di fuoco (:focus-visible) sulla voce all’apertura col mouse: '+conto.anelli+' aperture.','',
  '## Il riferimento','','```json',JSON.stringify(RIF,null,1),'```','','## Tendine provate','',...righe,'','## Non raggiunte','',...non,'',
  '## Iframe di TUNING','','```json',JSON.stringify(S.iframe||null,null,1),'```','','## Note del giro','',...NOTE.map(n=>'- '+n),''].join('\n');
 fs.writeFileSync(path.join(FOTO,'tabella.md'),testo);
 fs.writeFileSync(path.join(FOTO,'esiti.json'),JSON.stringify({quando:new Date().toISOString(),conto,riferimento:RIF,esiti:ESITI,nonRaggiunte:NON_RAGGIUNTE,iframe:S.iframe||null,note:NOTE},null,1));
}
function conta(finestra){
 const ha=(e,...tipi)=>e.differenze.some(d=>tipi.includes(d.tipo)),provate=ESITI.filter(e=>e.esito==='ok'||e.esito==='differenza');
 const rosse=provate.filter(e=>ha(e,'funzione','voci')),posto=provate.filter(e=>!ha(e,'funzione','voci')&&ha(e,'posto')),vestito=provate.filter(e=>!ha(e,'funzione','voci','posto')&&ha(e,'vestito','contorno')),scala=provate.filter(e=>e.esito==='differenza'&&!ha(e,'funzione','voci','posto','vestito','contorno'));
 const mis=provate.filter(e=>e.campoAlto!=null),stonate=mis.filter(e=>Math.abs(e.campoAlto-e.voceAlta)>6),dense=mis.filter(e=>Math.abs(e.campoAlto-e.voceAlta)<=6&&e.voceAlta<36),anelli=mis.reduce((n,e)=>n+Object.values(e.anello||{}).filter(Boolean).length,0),aperture=mis.reduce((n,e)=>n+Object.keys(e.anello||{}).length,0);
 return {finestra,scalaStonata:stonate.length,scalaDensaCoerente:dense.length,scalaRiferimento:mis.length-stonate.length-dense.length,anelli:anelli+' su '+aperture,provate:provate.length,superfici:new Set(provate.map(e=>e.superficie)).size,ok:provate.filter(e=>e.esito==='ok').length,rosse:rosse.length,posto:posto.length,vestito:vestito.length,scala:scala.length,nonProvate:ESITI.length-provate.length,foto:ESITI.reduce((n,e)=>n+e.foto.length,0)};
}

/* ---- Il giro ------------------------------------------------------------------------------------ */
async function principale(){
 fs.mkdirSync(FOTO,{recursive:true});
 await c.collega();await wait(`typeof AppuntiTabelleUI!=='undefined'&&typeof ZainoMenu!=='undefined'&&!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`,'l’app pronta sullo zaino di prova',200);
 const vault=S.vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'),'il giro gira solo sullo zaino sintetico: '+vault);await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),attivo:BANCO.attivo,tema:document.documentElement.dataset.theme||'',memoria:{...localStorage},registro:MAPPA.registro,impostazioni:document.getElementById('settingsModal').hidden,chat:document.getElementById('zchatWindow')?.hidden})`);
 let finestra='';
 try{
  await c.invia('Emulation.setDeviceMetricsOverride',{width:1400,height:1000,deviceScaleFactor:2,mobile:false});await due();finestra=await c.val(`innerWidth+'×'+innerHeight+' @'+devicePixelRatio+'x'`);
  await occhi();
  /* Ciò che il giro mette nello zaino di prova, e che il finally toglie: un appunto e due mappe (la
     presentazione la crea supPresenta dal menu «Documento»). */
  S.nota=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Giro delle tendine'},'Prima della tabella.');notesReload();return r.file;})()`);
  S.mappe=await c.val(`(async()=>{const a=await mappeApi().salva('biologia',null,{titolo:'Giro: la pianta',nodi:[{id:'a',testo:'La pianta',origine:'utente'},{id:'b',testo:'Foglie',origine:'utente'},{id:'c',testo:'Radici',origine:'utente'}],archi:[{da:'a',a:'b',etichetta:'ha'},{da:'a',a:'c',etichetta:'ha'}]}),b=await mappeApi().salva('biologia',null,{titolo:'Giro: seconda mappa',nodi:[{id:'x',testo:'Un nodo',origine:'utente'}],archi:[]});MAPPA.registro='mie';await mappaApriMia(a.file);await mappaCaricaElenco();mappaAmbiti();return [a.file,b.file];})()`);
  let O=null;
  const giro=[['il dialogo delle tabelle di APPUNTI (riferimento)',supTabella],['le testate del banco',supTestate],['PRESENTA',async()=>{O=await supPresenta();}],['PRESENTA, le frecce',async()=>{if(O)await supFrecce(O);else nonRaggiunta('PRESENTA · frecce a bolla aperta','—','PRESENTA non si è aperta');}],
   ['Squig e Drawably',supComponenti],['stili della community e dizionari',supDialoghi],['GOBBO',supGobbo],['Impostazioni',supImpostazioni],['«Carica sfondo»',supCaricaSfondo],['l’iframe di TUNING',supTuningIframe],['la chat',supChat],['Raccoglitore e Ripasso',supStudio],['MAPPA e le modali',supMappa]];
  const solo=(process.env.MENU_BOLLA_SOLO||'').split(',').filter(Boolean);
  for(const [nome,fn] of giro){
   if(solo.length&&!solo.some(s=>nome.includes(s))&&!nome.includes('riferimento'))continue;
   console.log('· '+nome);
   try{await fn();}catch(e){nonRaggiunta(nome,'tutta la superficie','caduta: '+String(e&&e.stack||e).slice(0,500));}
   await chiudiTutto().catch(()=>{});await c.val(`document.getElementById('settingsModal').hidden||document.getElementById('settingsClose').click()`).catch(()=>{});
   if(!await c.val('!!window.__mb'))await occhi();
  }
 }finally{
  /* L'app come la si è trovata: bolle e dialoghi chiusi, sessione chiusa, presentazione, mappe e appunto
     di prova tolti, tema, memoria, banco e pannelli di prima. */
  try{
   await c.val(`(async()=>{window.__mb?.via();document.querySelectorAll(':popover-open').forEach(p=>{try{p.hidePopover();}catch(e){}});document.querySelectorAll('dialog[open]').forEach(d=>{try{d.close();}catch(e){}});try{closePops();riquadriChiudi();}catch(e){}
    document.querySelector('#uiModal[open] #umCancel')?.click();
    if(ZainoPresenta.regia)await vault.presentazioni.comando({azione:'sessione',corso:'biologia',sessionId:ZainoPresenta.regia.stato.sessionId,comando:'chiudi'}).catch(()=>{});
    try{await ZainoPresenta.flush();}catch(e){}try{ZainoPresenta.chiudi();}catch(e){}
    if(${q(S.doc)})await vault.presentazioni.comando({azione:'elimina',corso:'biologia',id:${q(S.doc)}}).catch(()=>{});
    try{await mappaFlush();}catch(e){}try{noteMolla();}catch(e){}
    if(${q(prima.tema)})document.documentElement.dataset.theme=${q(prima.tema)};else delete document.documentElement.dataset.theme;
    document.getElementById('settingsModal').hidden=${q(prima.impostazioni)};const chat=document.getElementById('zchatWindow');if(chat&&!chat.hidden&&${q(prima.chat!==false)})document.getElementById('zchatClose')?.click();
    return true;})()`);
   const M=require('../../lib/mappe');for(const f of S.mappe)try{M.rimuovi(vault,'biologia',f);}catch(e){}
   if(S.nota)try{require('../../lib/appunti').remove(vault,'biologia',S.nota);}catch(e){}
   if(S.album)try{require('../../lib/album').rimuovi(vault,'biologia',S.album,{insisti:true});await c.val('typeof fotoAggiorna==="function"&&fotoAggiorna()');}catch(e){}
   await c.val(`(async()=>{MAPPA.mia.file='';MAPPA.mia.grafo=null;MAPPA.pila=null;MAPPA.registro=${q(prima.registro)};try{await mappaCaricaElenco();}catch(e){}try{notesReload();}catch(e){}
    localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};BANCO.attivo=${q(prima.attivo)};bancoDisegna();return true;})()`);
   await c.invia('Emulation.clearDeviceMetricsOverride');
   /* PRESENTA e i pannelli tengono stato in memoria: la prova dopo riparte da una pagina fresca. */
   const avvio=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait(`performance.timeOrigin!==${avvio}&&!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`,'l’app ricaricata',200);
  }catch(e){console.log('⚠️ il ripristino finale è caduto: '+String(e&&e.message||e));process.exitCode=1;}
 }
 const conto=conta(finestra);scriviRapporto(conto);
 const rosse=ESITI.filter(e=>e.differenze.some(d=>d.tipo==='funzione'||d.tipo==='voci'));
 console.log('');
 console.log(conto.provate+' tendine provate su '+conto.superfici+' superfici, '+conto.foto+' foto in '+FOTO);
 console.log('  scala: '+conto.scalaRiferimento+' come il riferimento (40 px) · '+conto.scalaDensaCoerente+' dense e coerenti col campo (27 px) · '+conto.scalaStonata+' con campo e voci di altezze diverse · anello di fuoco in '+conto.anelli+' aperture');
 console.log('  senza differenze: '+conto.ok+' · guasti di funzione o di voci: '+conto.rosse+' · differenze di posto: '+conto.posto+' · di vestito: '+conto.vestito+' · di sola scala (27 px invece di 40): '+conto.scala+' · non raggiunte: '+NON_RAGGIUNTE.length);
 for(const e of rosse)for(const d of e.differenze.filter(d=>d.tipo==='funzione'||d.tipo==='voci'))console.log('  ✗ '+e.superficie+' › '+e.tendina+(d.tema?' ['+d.tema+']':'')+': '+d.che+' — atteso '+q(d.atteso)+', trovato '+q(d.trovato));
 for(const e of ESITI)for(const d of e.differenze.filter(d=>d.che==='voci a icone'))console.log('  ✗ '+e.superficie+' › '+e.tendina+' ['+d.tema+']: '+d.che+' — atteso '+q(d.atteso)+', trovato '+q(d.trovato));
 for(const n of NON_RAGGIUNTE)console.log('  – non raggiunta: '+n.superficie+' › '+n.tendine);
 const severo=process.env.MENU_BOLLA_SEVERO!=='0'&&ESITI.some(e=>e.esito==='differenza');
 /* ⚠️ Una superficie NON raggiunta fa rossa la prova (cancelletto del 18 novembre 2026): i dialoghi di Squig e Drawably
    erano finiti fra le non raggiunte quando le voci erano diventate «Da Squig» e «Da Drawably», e la prova restava verde
    guardando 74 tendine su 87. Un verde che non ha guardato non prova niente. */
 if(rosse.length||severo||NON_RAGGIUNTE.length){console.log('✗ Menu a bolla, giro dell’app: '+rosse.length+' tendine con un guasto, '+NON_RAGGIUNTE.length+' superfici non raggiunte (tabella.md accanto alle foto)');process.exitCode=1;}
 else console.log('✓ Menu a bolla, giro dell’app: ogni tendina provata apre la bolla, con le voci del select, e si chiude con Esc senza cambiare niente');
 c.ws().close();
}
if(require.main===module)principale().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});

module.exports={S,supFrecce,supGobbo,scriviRapporto,conta,principale,supTestate,supPresenta,supTabella,supComponenti,supImpostazioni,supCaricaSfondo,supTuningIframe,supChat,supStudio,supMappa,supDialoghi,apriImpostazioni,campiPresenta,portaCampo,comando,chiudiTutto,
 c,q,wait,tasto,clicIn,due,occhi,tema,leggi,foto,ritaglio,provaTendina,provaTutte,nonRaggiunta,ESITI,NON_RAGGIUNTE,NOTE,RIF,FOTO,bollaAperta,bollaChiusa};
