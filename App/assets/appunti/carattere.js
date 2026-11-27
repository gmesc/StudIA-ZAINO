/* Il font dell'appunto (prova a mano del 18 novembre).
   Ogni appunto ha il suo font, scelto dal bottone «Font dell'appunto» nella barra. Si salva
   nell'intestazione dell'appunto come `font: "<id del catalogo>"` (lib/appunti.js, CHIAVI); un
   appunto senza scelta NON ha la chiave, e il file resta identico byte per byte. Senza scelta il
   font è Atkinson Hyperlegible, quello dell'app (scelta dell'utente: vale anche per gli appunti di
   prima, che prima erano in Helvetica). Il catalogo è quello delle tabelle e di PRESENTA
   (PresentaModello.CARATTERI).
   Il font arriva ovunque passando per UNA variabile, `--font-documento`, messa sul riquadro
   dell'appunto: Scrittura in Markdown, anteprima e Scrittura visuale la leggono dal CSS
   (interfaccia/aspetto.css), il foglio A4 e il PDF dal riquadro (a4.js), il DOCX dal documento
   esportato (StudIA.html, documentoAppuntoDocx). Una tabella senza un font suo usa questo.
   ⚠️ Un id che questo codice non conosce (un font di una ZAINO più recente) si mostra col font
   predefinito ma NON si cancella: resta in `s.cur.font` e si riscrive com'era.
   ⚠️ Una ZAINO precedente non conosce la chiave. Dalla versione che conserva le chiavi sconosciute
   dell'intestazione (lib/appunti.js, `estranee`, main ea545e3) la lascia com'è; una ancora prima la
   toglie al primo salvataggio, e l'appunto torna al suo font. Il testo non si tocca mai. */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f(require('../presentazioni/modello'));else root.AppuntiCarattere=f(root.PresentaModello);}(typeof globalThis!=='undefined'?globalThis:this,function(M){
 'use strict';
 const PREDEFINITO=M.FONT_PREDEFINITO,GENERICHE=/^(serif|sans-serif|monospace|cursive|fantasy|system-ui)$/i;
 const valido=v=>typeof v==='string'&&/^[a-z0-9-]{1,40}$/.test(v);
 // L'id da mostrare: quello scelto, se il catalogo lo conosce; altrimenti il predefinito.
 function id(meta){const v=meta&&meta.font;return valido(v)?M.fontVisibile(v):PREDEFINITO;}
 /* Le famiglie del font SENZA la generica in coda (sans-serif, serif…): chi le usa aggiunge il font
    delle emoji e poi la generica. ⚠️ Una generica prima del font delle emoji farebbe cadere le emoji
    su quelle di sistema (regola delle emoji Noto in tutti i progetti). */
 function famiglie(v){return (M.CARATTERI[v]||M.CARATTERI[PREDEFINITO]).css.split(',').map(x=>x.trim()).filter(x=>!GENERICHE.test(x)).join(',');}
 // La chiave da scrivere nell'intestazione: niente per il predefinito, così il file non cambia.
 const daSalvare=v=>v===PREDEFINITO?'':v;
 function interlinea(meta){
  const v=Number(meta?.interlinea);
  return Number.isFinite(v)&&v>=1&&v<=2?v:null;
 }
 const api={interlinea,PREDEFINITO,valido,id,famiglie,daSalvare,catalogo:()=>Object.entries(M.CARATTERI).map(([k,c])=>({id:k,nome:c.nome,css:c.css}))};
 if(typeof document==='undefined')return api;

 /* ---- Nel riquadro dell'appunto ---------------------------------------------------------------- */
 const E=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
 // Mette il font sul riquadro: tutto ciò che sta dentro lo eredita. Lo chiama refreshNoteUI.
 function applica(s,host){if(!host)return;const v=id(s&&s.cur);host.style.setProperty('--font-documento',famiglie(v));host.dataset.fontAppunto=v;
  const altezza=interlinea(s?.cur);
  if(altezza!==null)host.style.setProperty('--interlinea-appunto',String(altezza));else host.style.removeProperty('--interlinea-appunto');
  host.toggleAttribute('data-interlinea',altezza!==null);
  const campo=host.querySelector('.note-interlinea select');
  if(campo){
   const valore=String(altezza??1.55);
   for(const o of [...campo.options])if(o.disabled&&o.value!==valore)o.remove();
   if(![...campo.options].some(o=>o.value===valore)){const o=new Option(valore,valore);o.disabled=true;campo.add(o);}
   campo.value=valore;campo.disabled=!s?.cur;ZainoTipografia.aggiornaScelta(campo);
  }
  const b=host.querySelector('.editor-toolbar .ncb-carattere');if(b){const nome=M.CARATTERI[v].nome;b.title='Font dell’appunto · '+nome;b.setAttribute('aria-label','Font dell’appunto · '+nome);}
  window.AppuntiStrumenti?.aggiornaPeso(s);
 }
 let aperto=null;
 /* Il menu: i nomi scritti ognuno nel suo font, il segno su quello in uso. ⚠️ `.popmenu` resta
    display:none senza l'attributo `open`, anche aperto come popover (lezione del menu delle figure). */
 function menu(s,host,bottone,scegli){
  /* ⚠️ Il vestito è quello della lista dei font di PRESENTA e del dialogo delle tabelle (ZainoTipografia:
     .presenta-menu-caratteri, .presenta-lista-caratteri, .presenta-font-opzione, .presenta-font-esempio),
     non uno suo: prima aveva classi e CSS propri che la copiavano (settima prova a mano). */
  aperto?.remove();const m=E('div',null,'popmenu presenta-menu presenta-menu-caratteri note-carattere-menu'),lista=E('div',null,'presenta-lista-caratteri');m.popover='auto';m.setAttribute('open','');lista.setAttribute('role','menu');lista.setAttribute('aria-label','Font dell’appunto');m.append(lista);
  const ora=id(s.cur);
  for(const c of api.catalogo()){const b=E('button',null,'tbtn presenta-font-opzione');b.type='button';b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(c.id===ora));b.dataset.font=c.id;b.style.fontFamily=c.css;
   b.append(E('span',c.nome),E('span','La luce e le foglie · Aa 123','presenta-font-esempio'));if(c.id===PREDEFINITO)b.title='Il font dell’app, per gli appunti senza scelta';
   b.onclick=()=>{m.hidePopover();scegli(c.id);};lista.append(b);}
  const voci=[...lista.children];m.addEventListener('keydown',e=>{const i=voci.indexOf(document.activeElement),p={ArrowDown:1,ArrowUp:-1}[e.key];if(i<0||!p)return;e.preventDefault();voci[(i+p+voci.length)%voci.length].focus();});
  m.addEventListener('toggle',e=>{if(e.newState==='closed'){m.remove();if(aperto===m)aperto=null;bottone.setAttribute('aria-expanded','false');}});
  document.body.append(m);m.showPopover();const r=bottone.getBoundingClientRect(),q=m.getBoundingClientRect();
  m.style.left=Math.max(8,Math.min(r.left,innerWidth-q.width-8))+'px';m.style.top=Math.max(8,Math.min(r.bottom+4,innerHeight-q.height-8))+'px';
  bottone.setAttribute('aria-expanded','true');aperto=m;(lista.querySelector('[aria-checked=true]')||lista.firstChild).focus();return m;}
 api.applica=applica;api.menu=menu;
 return api;
}));
