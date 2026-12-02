/* Banco del lessico personale di APPUNTI. La stessa raccolta alimenta entrambi gli editor. */
(function(){
 'use strict';
 const pane=document.querySelector('#dizionarioPane');
 const lista=pane.querySelector('#dizionarioLista'),vuoto=pane.querySelector('#dizionarioVuoto');
 const filtro=pane.querySelector('#dizionarioFiltro'),nuovo=pane.querySelector('#dizionarioNuovo');
 const nonAssegnata='Lingua da assegnare';
 const nomi={termine:'Termine',singolare:'Singolare',plurale:'Plurale',maschile:'Maschile',femminile:'Femminile',infinito:'Infinito (per i verbi)'};
 const ordina=new Intl.Collator('it',{sensitivity:'base'});
 let daAggiornare=true,catalogoRichiesto=false;

 function opzioniLingue(select,scelta,tutte,voci){
  const lingue=new Map(AppuntiDizionari.lingue().map(l=>[l.id,l.nome]));
  for(const {lingua} of voci)if(lingua && !lingue.has(lingua))lingue.set(lingua,lingua);
  const opzioni=[...lingue].sort((a,b)=>ordina.compare(a[1],b[1]));
  if(tutte)opzioni.unshift(['*','Tutte le lingue']);
  opzioni.push(['',nonAssegnata]);
  select.replaceChildren(...opzioni.map(([id,testo])=>new Option(testo,id)));
  select.value=opzioni.some(([id])=>id===scelta)?scelta:(tutte?'*':'');
 }
 function messaggio(e){toast(e.message||'Impossibile aggiornare il dizionario.',false);}
 function riga(voce,lingua){
  const r=document.createElement('div');
  r.className='dizionario-riga';r.setAttribute('role','listitem');
  const testo=document.createElement('div'),parola=document.createElement('strong'),nota=document.createElement('span');
  parola.textContent=voce.termine;nota.textContent=lingua;
  nota.className='poconto';testo.append(parola,nota);
  const modifica=ZainoFinestra.icona('Modifica «'+voce.termine+'»','pencil',()=>editor(voce));
  const elimina=ZainoFinestra.icona('Rimuovi «'+voce.termine+'»','trash-2',async()=>{
   const si=await ZainoFinestra.chiediConferma('Rimuovi termine','Rimuovere «'+voce.termine+'» e le sue forme dal dizionario personale?','Rimuovi');
   if(si){try{LessicoPersonale.rimuovi(voce);nuovo.focus();}catch(e){messaggio(e);}}
  });
  r.append(testo,modifica,elimina);return r;
 }
 function mostra(){
  if(!pane.closest('.bcorpo') || !daAggiornare)return;
  const voci=LessicoPersonale.elenco();
  opzioniLingue(filtro,filtro.value,true,voci);
  const nomiLingue=new Map([...filtro.options].map(o=>[o.value,o.text]));
  const visibili=voci.filter(v=>filtro.value==='*'||v.lingua===filtro.value);
  visibili.sort((a,b)=>ordina.compare(a.termine,b.termine)||ordina.compare(a.lingua,b.lingua));
  lista.replaceChildren(...visibili.map(v=>riga(v,nomiLingue.get(v.lingua))));
  vuoto.hidden=visibili.length>0;
  vuoto.textContent=voci.length?'Nessun termine per questa lingua.':'Il dizionario è vuoto. Aggiungi un termine qui o con un clic destro su una parola sottolineata in APPUNTI.';
  daAggiornare=false;
  if(!catalogoRichiesto){
   catalogoRichiesto=true;
   AppuntiDizionari.catalogo().then(aggiorna).catch(()=>{catalogoRichiesto=false;});
  }
 }
 function aggiorna(){daAggiornare=true;mostra();}
 function editor(voce){
  const d=document.createElement('dialog'),form=document.createElement('form'),errore=document.createElement('p');
  const titolo=voce?'Modifica termine':'Aggiungi termine';
  d.className='note-dizionari-dialog zaino-modale tbar-ctl';d.setAttribute('aria-label',titolo);
  form.className='dizionario-campi';errore.setAttribute('role','alert');errore.hidden=true;
  function campo(nome,etichetta,elemento){
   const label=document.createElement('label');elemento.name=nome;
   label.append(document.createTextNode(etichetta),elemento);form.append(label);
  }
  function testo(nome){
   const input=document.createElement('input');input.type='text';input.value=voce?.[nome]||'';
   input.required=nome==='termine';campo(nome,nomi[nome],input);
  }
  testo('termine');
  const lingua=document.createElement('select');campo('lingua','Lingua',lingua);
  opzioniLingue(lingua,voce?.lingua??(filtro.value==='*'?'':filtro.value),false,LessicoPersonale.elenco());
  for(const nome of LessicoPersonale.forme)testo(nome);
  form.onsubmit=e=>{
   e.preventDefault();
   try{LessicoPersonale.salva(Object.fromEntries(new FormData(form)),voce);d.close();}
   catch(err){errore.hidden=false;errore.textContent=err.message;}
  };
  // La spunta e Invio nei campi passano entrambi dalla validazione del form.
  const invia=document.createElement('button');invia.type='submit';invia.hidden=true;form.append(invia);
  const barra=ZainoFinestra.barra({titolo,chiudi:{nome:'Annulla',fn:()=>d.close()},conferma:{nome:'Salva termine',fn:()=>form.requestSubmit()}});
  d.append(barra.barra,form,errore);document.body.append(d);
  d.addEventListener('close',()=>{d.remove();if(document.activeElement===document.body)nuovo.focus();},{once:true});
  d.showModal();ZainoFinestra.fuoco(d);
 }
 nuovo.onclick=()=>editor(null);
 filtro.onchange=aggiorna;
 window.addEventListener('zaino:dizionario-personale',aggiorna);
 window.addEventListener('banco-layout',mostra);
 mostra();
})();
