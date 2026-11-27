/* Gli stessi controlli tipografici in PRESENTA e APPUNTI: catalogo, anteprime e pesi unici. */
(function(){
 'use strict';
 function iconaAllineamento(v,verticale){
  const x=({left:3,center:7,right:11})[v]||3,y=({start:4,center:8,end:12})[v]||4;
  const disegno=verticale?'<path d="M3 2h18M3 22h18" stroke="var(--muted)"/><rect x="5" y="'+y+'" width="14" height="8" fill="currentColor" stroke="none"/>':'<path d="M3 4h18M'+x+' 9h10M3 14h18M'+x+' 19h10"/>';
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">'+disegno+'</svg>';
 }
 const segniBordi={
  rows:'<path d="M3 6h18M3 12h18M3 18h18"/>',
  grid:'<rect x="3" y="3" width="18" height="18"/><path d="M3 12h18M12 3v18"/>',
  none:'<path stroke-dasharray="1 3" d="M3 3h18v18H3z"/><path d="m4 20 16-16"/>'
 };
 function iconaBordi(v){return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+segniBordi[v]+'</svg>';}
 function iconaFreccia(v){
  // Ogni tratto è simmetrico rispetto al centro (12,12) del bottone.
  const tracciato={curva:'M3 20C3 6 21 18 21 4',dritto:'M3 20L21 4',orto:'M4 3V12H20V21'}[v];
  return '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+tracciato+'"/></svg>';
 }
 const valoriInterlinea=[[1,'Compatta · 1'],[1.15,'Stretta · 1,15'],[1.4,'Normale · 1,4'],[1.6,'Ampia · 1,6'],[2,'Doppia · 2']];
 // Il select conserva tastiera, focus, opzioni complete e menu a bolla. Il suo gemello mostra il valore breve.
 function aggiornaScelta(select){
  const box=select.parentElement;
  if(!box?.classList.contains('tipo-scelta'))return;
  const tipo=box.dataset.tipo,opzione=select.selectedOptions[0],nome=opzione?.textContent||'';
  const faccia=box.firstElementChild;
  if(tipo==='allineamento')faccia.innerHTML=iconaAllineamento(select.value,select.dataset.menuAllineamento==='verticale');
  else if(tipo==='freccia')faccia.innerHTML=iconaFreccia(select.value);
  else if(tipo==='bordi')faccia.innerHTML=iconaBordi(select.value);
  else faccia.lastElementChild.textContent=tipo==='interlinea'?(select.value||'—'):nome;
  select.title=tipo==='peso'||tipo==='font'?nome:select.getAttribute('aria-label')+' · '+(tipo==='interlinea'?select.value:nome);
 }
 function veste(select,tipo){
  const box=document.createElement('span'),faccia=document.createElement('span');
  box.className='tipo-scelta tipo-'+tipo+(tipo==='interlinea'?' presenta-interlinea':'');box.dataset.tipo=tipo;
  faccia.className='tbtn';faccia.setAttribute('aria-hidden','true');
  if(tipo==='interlinea')faccia.innerHTML=UiIcone.svg('list-line-height');
  faccia.append(document.createElement('span'));box.append(faccia,select);
  select.addEventListener('change',()=>aggiornaScelta(select));aggiornaScelta(select);
  return box;
 }
 function interlinea(select){return veste(select,'interlinea');}
 function scegliInterlinea(nome,valore,fn,voci=valoriInterlinea){
  const select=document.createElement('select');
  select.setAttribute('aria-label',nome);
  for(const voce of ZainoMenu.opzioni(voci.map(([v])=>v),valore,v=>voci.find(([n])=>String(n)===String(v))?.[1]||String(v))){
   const opt=new Option(voce.testo,voce.valore);opt.disabled=!!voce.spenta;select.add(opt);
  }
  select.value=String(valore);select.onchange=()=>fn(Number(select.value));return interlinea(select);
 }
 function sceltaAllineamento(nome,valore,verticale,fn){
  const select=document.createElement('select'),voci=verticale?[['start','In alto'],['center','Al centro'],['end','In basso']]:[['left','Sinistra'],['center','Centro'],['right','Destra']];
  select.setAttribute('aria-label',nome);select.dataset.menuAllineamento=verticale?'verticale':'orizzontale';
  for(const [v,label] of voci)select.add(new Option(label,v));
  select.value=valore;select.onchange=()=>fn(select.value);
  const box=veste(select,'allineamento');box.classList.add('presenta-campo','presenta-allineamento');return box;
 }
 const nomiPesi={100:'Thin',200:'ExtraLight',300:'Light',400:'Regular',500:'Medium',600:'SemiBold',700:'Bold',800:'ExtraBold',900:'Black'};
 /* I pesi sono quelli che i disegni del font includono (PresentaTesto.pesi); se quello in uso non è
    fra loro resta in elenco, spento e marcato «non disponibile» (ZainoMenu.opzioni), invece di lasciare
    il campo vuoto. Ogni voce porta il suo peso e il suo font: il menu a bolla li mostra. */
 const nomePeso=v=>nomiPesi[v]||String(v);
 function aggiornaPesi(select,font,peso,ereditato){
  const id=PresentaModello.fontVisibile(font),voci=ZainoMenu.opzioni(PresentaTesto.pesi(id),peso,nomePeso),famiglia=PresentaModello.CARATTERI[id].css;
  select.replaceChildren(...(ereditato||peso==null?[new Option(ereditato||'Misto','')]:[]),...voci.map(v=>{const o=new Option(v.testo,String(v.valore));o.style.fontWeight=v.valore;if(famiglia)o.style.fontFamily=famiglia;o.disabled=!!v.spenta;return o;}));select.value=peso??'';select.title=select.selectedOptions[0]?.textContent||'';aggiornaScelta(select);
 }
 function crea({popup,contesto=()=>()=>true,bottone}){
 const M=PresentaModello,E=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;};
 const b=bottone||((nome,icona,fn)=>{const x=E('button',nome,'tbtn');x.type='button';x.title=nome;x.setAttribute('aria-label',nome);x.onclick=fn;return x;});let aperto;
 function campo(nome,valore,fn,{opzioni=[]}={}){const box=E('label',null,'presenta-campo'),sel=E('select');sel.setAttribute('aria-label',nome);for(const [v,n]of opzioni)sel.append(new Option(n,v));sel.value=valore;sel.onchange=()=>fn(sel.value);box.append(E('span',nome),sel);return box;}
 function sceltaBordi(valore,fn){
  const box=campo('Bordi',valore,fn,{opzioni:[['rows','Righe'],['grid','Griglia'],['none','Nessuno']]});
  box.append(veste(box.querySelector('select'),'bordi'));return box;
 }
 function sceltaCarattere(nome,valore,fn){
  valore=M.fontVisibile(valore);
  const box=E('div',null,'presenta-campo presenta-carattere'),label=E('span',nome),scelto=M.CARATTERI[valore];
  const bt=b(nome,null,()=>{
   valore=bt.dataset.valore;const valido=contesto(),lista=E('div',null,'presenta-lista-caratteri');lista.setAttribute('role','menu');lista.setAttribute('aria-label',nome);
   for(const [id,f]of Object.entries(M.CARATTERI)){
    const voce=b(f.nome,null,()=>{aperto?.hidePopover();if(!valido())return;fn(id);});
    voce.classList.add('presenta-font-opzione');voce.setAttribute('role','menuitemradio');voce.setAttribute('aria-checked',String(id===valore));voce.style.fontFamily=f.css;
    voce.replaceChildren(E('span',f.nome),E('span','La luce e le foglie · Aa 123','presenta-font-esempio'));lista.append(voce);
   }
   const r=bt.getBoundingClientRect(),pop=aperto=popup('presenta-menu-caratteri',lista,r.left,r.bottom+4);bt.setAttribute('aria-expanded','true');
   pop.addEventListener('toggle',e=>{if(e.newState==='closed'){bt.setAttribute('aria-expanded','false');if(bt.isConnected)bt.focus({preventScroll:true});}});
   const voci=[...lista.children];lista.addEventListener('keydown',e=>{const i=voci.indexOf(document.activeElement);let j;if(e.key==='ArrowDown')j=(i+1)%voci.length;else if(e.key==='ArrowUp')j=(i-1+voci.length)%voci.length;else if(e.key==='Home')j=0;else if(e.key==='End')j=voci.length-1;else return;e.preventDefault();voci[j].focus();});
   (lista.querySelector('[aria-checked=true]')||lista.firstElementChild)?.focus();
  });
  bt.dataset.valore=valore;bt.replaceChildren(E('span',scelto.nome,'presenta-carattere-nome'));bt.title=scelto.nome;bt.setAttribute('aria-description',scelto.nome);bt.style.fontFamily=scelto.css;bt.setAttribute('aria-haspopup','menu');bt.setAttribute('aria-expanded','false');box.append(label,bt);return box;
 }
 function sceltaPeso(nome,font,peso,fn){const box=campo(nome,peso,v=>{if(v)fn(Number(v));},{opzioni:[]});box.classList.add('presenta-peso');const select=box.querySelector('select');aggiornaPesi(select,font,peso);box.append(veste(select,'peso'));return box;}

 return {sceltaBordi,sceltaCarattere,sceltaPeso,sceltaAllineamento,aggiornaPesi,nomePeso};
 }
 window.ZainoTipografia={crea,aggiornaPesi,sceltaAllineamento,iconaAllineamento,iconaFreccia,iconaBordi,veste,aggiornaScelta,interlinea,scegliInterlinea,valoriInterlinea};
}());
