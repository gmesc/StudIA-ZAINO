/* Le LARGHEZZE dei campi (richiesta dell'utente del 17 novembre 2026, sera): un campo è largo quanto il suo
 * contenuto più lungo, più lo spazio di ciò che gli sta dentro — il chevron, l'unità, le freccine. E il
 * campo numerico con l'unità dentro, che prima viveva in due copie (appunti/tabelle-ui.js e squig/ui.js).
 *
 * La parte che si sbaglia è pura e si prova in Node (test/campi.js): QUALI testi possono stare in un campo.
 * Quanto sono larghi in pixel lo misura il browser, col font vero del campo: un conteggio di caratteri
 * mentirebbe con un font proporzionale («1111» è più stretto di «2000»). */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.ZainoCampi=f();}(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const virgola=x=>String(x).replace('.',',');
 /* I testi che un campo numerico può mostrare al suo massimo: il massimo, il minimo se è negativo, il
    massimo meno un passo coi decimali del passo (6 a passo 0,5 → «5,5», più largo di «6»), il segnaposto. */
 function testiNumero({min,max,step,segnaposto}={}){
  const out=[];if(Number.isFinite(+max)&&max!==''&&max!=null)out.push(virgola(+max));if(Number.isFinite(+min)&&+min<0)out.push(virgola(+min));
  const d=step&&step!=='any'&&+step<1?(String(+step).split('.')[1]||'').length:0;if(d&&Number.isFinite(+max))out.push(virgola((+max-(+step)).toFixed(d)));
  if(segnaposto)out.push(String(segnaposto));return [...new Set(out)];
 }
 /* Le etichette che il campo di un colore può mostrare (interfaccia/palette.js, `campione`, e
    PresentaColori.etichetta): ogni sigla della tavolozza, anche col «≈» dei colori vicini, e le parole. */
 function etichetteColore(palette,parole=['Senza colore','Nessuno','white','black']){
  const ids=[...palette.map(c=>c.id)];return [...new Set([...parole,...ids,...ids.map(x=>'≈ '+x),'≈ white','≈ black'])];
 }
 const api={testiNumero,etichetteColore};
 if(typeof document==='undefined')return api;

 /* ---- Nel browser ------------------------------------------------------------------------------- */
 const E=(t,txt,cls)=>{const e=document.createElement(t);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;};
 let tela;
 function larghezzaTesto(testo,font){tela=tela||document.createElement('canvas');const c=tela.getContext('2d');c.font=font;return c.measureText(testo).width;}
 const px=v=>parseFloat(v)||0;
 /* ⚠️ Le freccine native del campo numerico occupano questo spazio a destra (Chromium, misurato a schermo il
    17 novembre 2026 nel dialogo delle tabelle): non c'è un modo di chiederlo al browser. */
 const FRECCE=18;
 /* Un campo numerico largo quanto il suo testo più lungo, più l'unità (se c'è) e le freccine. */
 function taglia(input,unita){
  const testi=testiNumero({min:input.min,max:input.max,step:input.step,segnaposto:input.placeholder});if(!testi.length)return;
  const st=getComputedStyle(input);if(!st.font)return;
  const testo=Math.max(...testi.map(t=>larghezzaTesto(t,st.font))),u=unita?px(st.fontSize)*.25+larghezzaTesto(unita,st.font):0;
  input.style.width=Math.ceil(px(st.paddingLeft)+px(st.paddingRight)+px(st.borderLeftWidth)+px(st.borderRightWidth)+testo+u+FRECCE)+'px';input.style.flex='none';
 }
 /* Il campo numerico dell'app, quello di «Dimensione»: lo stesso <input type=number> figlio diretto di
    .presenta-campo, con le freccine NATIVE. L'unità è un sovrimpresso che non si clicca: una copia invisibile
    del numero la spinge subito dopo le cifre. ⚠️ Mai un riquadro e due frecce disegnati a mano. */
 function conUnita(lab,input,unita){const sopra=E('span',null,'note-tabella-sovrimpresso'),specchio=E('span',null,'note-tabella-specchio');sopra.setAttribute('aria-hidden','true');sopra.append(specchio,E('span',unita,'note-tabella-unita'));
  const posa=()=>{const st=getComputedStyle(input);sopra.style.font=st.font;sopra.style.letterSpacing=st.letterSpacing;sopra.style.paddingLeft=(px(st.paddingLeft)+px(st.borderLeftWidth))+'px';sopra.style.height=input.offsetHeight+'px';specchio.textContent=input.value||input.placeholder||'';};
  input.addEventListener('input',posa);lab.classList.add('note-tabella-valore');lab.append(input,sopra);requestAnimationFrame(()=>{taglia(input,unita);posa();});return lab;}
 /* Un bottone che apre un menu largo quanto la voce più lunga del menu, ognuna nel suo font se ne ha uno
    ([testo, font css]), più il suo margine (dove sta anche il chevron). I font si caricano PRIMA di misurare:
    misurati col font di riserva sarebbero un'altra larghezza. */
 async function adattaMenu(bottone,voci){
  const st=getComputedStyle(bottone),corpo=st.fontSize,peso=st.fontWeight;
  await Promise.all(voci.map(([,f])=>f&&document.fonts?.load(peso+' '+corpo+' '+f).catch(()=>{})));
  if(!bottone.isConnected)return;
  const testo=Math.max(...voci.map(([t,f])=>larghezzaTesto(t,peso+' '+corpo+' '+(f||st.fontFamily))));
  bottone.style.width=Math.ceil(px(st.paddingLeft)+px(st.paddingRight)+px(st.borderLeftWidth)+px(st.borderRightWidth)+testo)+'px';
 }
 /* La larghezza di TUTTI i campi colore (.zaino-colore): una sola, quella dell'etichetta Tailwind più larga,
    nel token --campo-colore-larghezza (interfaccia/palette.css). Si misura una volta, su un campo vero fuori
    schermo (campione, spazio, margini), e di nuovo quando i font hanno finito di caricarsi. */
 function misuraColori(){
  if(typeof PresentaColori==='undefined'||!document.body)return;
  const b=E('button',null,'tbtn zaino-colore');b.type='button';b.style.cssText='position:fixed;left:-9999px;top:0;width:max-content;visibility:hidden';b.append(E('i',null,'zaino-campione'),E('span',''));document.body.append(b);
  const vuoto=b.getBoundingClientRect().width,font=getComputedStyle(b.lastChild).font;b.remove();
  const testo=Math.max(...etichetteColore(PresentaColori.palette).map(t=>larghezzaTesto(t,font)));
  document.documentElement.style.setProperty('--campo-colore-larghezza',Math.ceil(vuoto+testo+1)+'px');
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',misuraColori,{once:true});else misuraColori();
 document.fonts?.ready.then(misuraColori);
 return Object.assign(api,{taglia,conUnita,adattaMenu,misuraColori});
}));
