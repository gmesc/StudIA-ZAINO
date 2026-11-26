'use strict';
/* UN FONDO SOLO per i campi bordati di tutta ZAINO (scelta dell'utente, 17 novembre 2026: B, il fondo
   distinto dal pannello). <select>, campi di testo e numerici, textarea, bottoni-menu e campioni di
   colore hanno --campo-fondo (= --bg), da UNA regola in comandi.css. Prima i <select> stavano su --panel
   (la regola generale `select{}`), i campi su --bg, ognuno per conto suo: nelle Impostazioni, nella
   stessa schermata, select bianchi e campi grigi.
   La prova prende i riferimenti FUORI dal dialogo — un <select> e un campo di testo delle Impostazioni —
   e in tutti e due i temi confronta select con select, campo con campo, con --campo-fondo e con ogni
   campo bordato di quattro scene: Impostazioni, dialogo delle tabelle (le quattro schede), finestra
   #uiModal (campo e select), e i comandi del documento negli appunti. PRESENTA usa le stesse classi del
   dialogo (.presenta-campo, ZainoTipografia): le guardano le sue prove nella suite.
   Gli stati: al passaggio un bottone-menu prende --comando-hover, il verde dei comandi, come oggi; un
   campo spento si distingue (opacità).
   Non sono campi bordati, e restano fuori: i <select> trasparenti dentro una .tendina di barra o
   testata, le caselle delle celle del dialogo delle tabelle, la textarea nascosta dell'editor.
   Nei controlli tipografici si misura il contorno visibile accanto al select trasparente. */
const A=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
async function wait(s){for(let i=0;i<160;i++){if(await c.val(s))return;await c.pausa(80);}throw Error('Attesa: '+s);}
const ESAME=scena=>`(()=>{
 const col=v=>{const d=document.createElement('i');d.style.color=v;document.body.append(d);const x=getComputedStyle(d).color;d.remove();return x;};
 const fondo=e=>getComputedStyle(e).backgroundColor,campo=col(getComputedStyle(document.documentElement).getPropertyValue('--campo-fondo').trim()||'red'),err=[];
 const rifSel=fondo(document.querySelector('#settingsModal select[id^=zchatField]')),rifIn=fondo(document.querySelector('.set-body input[type=text]'));
 if(rifSel!==campo)err.push(${q(scena)}+': il <select> delle Impostazioni ha '+rifSel+', non --campo-fondo '+campo);
 if(rifIn!==campo)err.push(${q(scena)}+': il campo di testo delle Impostazioni ha '+rifIn+', non --campo-fondo '+campo);
 const fuori='.tendina > select,.note-tabella-celle textarea,.EasyMDEContainer textarea,.CodeMirror textarea';
 const faccia=e=>e.matches('.tipo-scelta > select')?e.parentElement.firstElementChild:e;
 const campi=[...document.querySelectorAll('select,input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=hidden]):not([type=file]):not([type=color]),textarea,.presenta-carattere>.tbtn,.presenta-allineamento>.tbtn,.presenta-campo-breve>.tbtn,.zaino-colore')]
  .filter(e=>{
   if(e.matches(fuori)||!e.getClientRects().length||e.getBoundingClientRect().width<=8)return false;
   const s=getComputedStyle(faccia(e));
   return parseFloat(s.borderTopWidth)>0&&s.borderTopStyle!=='none';
  });
 for(const e of campi){const rif=e.tagName==='SELECT'?rifSel:e.matches('input,textarea')?rifIn:campo,f=fondo(faccia(e));if(f!==rif)err.push(${q(scena)}+': '+(e.getAttribute('aria-label')||e.id||e.tagName)+' '+f+' invece di '+rif);}
 for(const select of campi.filter(e=>e.tagName==='SELECT' && !e.multiple && e.options.length>1)){
  const campo=select.closest('.tipo-scelta')||select,prima=campo.getBoundingClientRect().width,indice=select.selectedIndex;
  try{
   for(const op of select.options){
    select.selectedIndex=op.index;window.ZainoTipografia?.aggiornaScelta(select);
    if(Math.abs(campo.getBoundingClientRect().width-prima)>.5){err.push(${q(scena)}+': larghezza variabile per '+(select.id||select.getAttribute('aria-label')));break;}
   }
  }finally{select.selectedIndex=indice;window.ZainoTipografia?.aggiornaScelta(select);}
 }
 return {err,n:campi.length};})()`;
(async()=>{
 await c.collega();await wait(`typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'&&typeof askText==='function'`);const vault=await c.val('window.vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();
 const prima=await c.val(`({banco:bancoStato(),tema:document.documentElement.dataset.theme,memoria:{...localStorage}})`);let file;
 try{
  file=await c.val(`(()=>{const r=notesApi().save(corsoAttivo(),null,{title:'Campi'},'Testo.');notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(r.file,NOTES);return r.file;})()`);
  await wait('!!NOTES.cur&&!!NOTES.mde');await c.pausa(300);
  const errori=[],conti={};
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(350);   // le transizioni del fondo dei comandi finiscono
   const prendi=async scena=>{await c.pausa(350);const r=await c.val(ESAME(tema+' · '+scena));errori.push(...r.err);conti[tema+' · '+scena]=r.n;};
   await prendi('appunti');
   await c.val(`(()=>{const b=document.getElementById('settingsBtn');b.hidden=false;b.click();})()`);await wait(`!document.getElementById('settingsModal').hidden`);await prendi('Impostazioni');
   await c.val(`(()=>{const m=document.getElementById('settingsModal');m.hidden=true;delete document.documentElement.dataset.settings;})()`);
   await c.val(`window.__campi=askText('Nome di prova','Testo',{etichetta:'Scelta',voci:[{valore:'a',testo:'Prima'},{valore:'b',testo:'Seconda'}],valore:'a'});true`);await wait(`!!document.querySelector('#uiModal[open]')||!document.getElementById('uiModal').hidden`);
   await prendi('#uiModal');await c.val(`document.getElementById('umInput').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));(()=>{const m=document.getElementById('uiModal');if(m.open)m.close();})()`);await c.pausa(150);
   await c.val(`document.querySelector('#noteHost .ncb-tabella').click()`);await wait(`!!document.querySelector('.note-tabella-dialog[open]')`);
   for(const sez of ['tabella','testo','bordi','colore']){await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="${sez}"]').click()`);await prendi('dialogo tabelle · '+sez);}
   // Gli stati, nel dialogo: al passaggio il bottone-menu prende --comando-hover; la Distanza spenta si distingue.
   await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="testo"]').click()`);await c.pausa(200);
   const b=await c.val(`(()=>{const r=document.querySelector('.note-tabella-dialog .presenta-carattere .tbtn').getBoundingClientRect();return {x:r.left+20,y:r.top+r.height/2};})()`);
   await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:b.x,y:b.y});await c.pausa(400);
   const sopra=await c.val(`(()=>{const d=document.createElement('i');d.style.color='var(--comando-hover)';document.body.append(d);const h=getComputedStyle(d).color;d.remove();return {fondo:getComputedStyle(document.querySelector('.note-tabella-dialog .presenta-carattere .tbtn')).backgroundColor,hover:h};})()`);
   if(sopra.fondo!==sopra.hover)errori.push(tema+' · al passaggio il bottone-menu ha '+sopra.fondo+' invece di --comando-hover '+sopra.hover);
   await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:2,y:2});
   await c.val(`document.querySelector('.note-tabella-dialog [data-sezione="bordi"]').click()`);await c.pausa(150);
   const spenta=await c.val(`(()=>{const l=document.querySelector('.note-tabella-distanza');return l.classList.contains('disattivo')?+getComputedStyle(l).opacity:null;})()`);
   if(spenta!==null&&!(spenta<1))errori.push(tema+' · la Distanza spenta non si distingue (opacità '+spenta+')');
   await c.val(`document.querySelectorAll('.note-tabella-dialog').forEach(d=>d.close())`);await wait(`!document.querySelector('.note-tabella-dialog[open]')`);
  }
  A.deepEqual(errori,[],'un fondo solo per i campi bordati, nei due temi');
  A(Object.values(conti).reduce((a,x)=>a+x,0)>40,'la prova ha davvero guardato i campi: '+q(conti));
  console.log('✓ Un fondo solo per i campi bordati, chiaro e scuro: select con select e campo con campo come nelle Impostazioni, --campo-fondo; passaggio e campo spento distinti · '+q(conti));
 }finally{
  await c.val(`(()=>{document.querySelectorAll('.note-tabella-dialog').forEach(d=>d.close());const m=document.getElementById('uiModal');if(m?.open)m.close();document.documentElement.dataset.theme=${q(prima.tema)};noteMolla();localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);
  if(file)require('../../lib/appunti').remove(vault,'biologia',file);
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
