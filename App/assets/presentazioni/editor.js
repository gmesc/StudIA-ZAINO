(function(){
 'use strict';
 /* La composizione del menu «+ Inserisci»: sezioni → voci → comando. È una funzione PURA, senza DOM, che si
    prova in Node (`test/presenta-menu-inserisci.js`): il file la esporta e si ferma prima di toccare window.
    Al renderer resta il cablaggio — dare i comandi veri e disegnare ciò che qui si decide.
    Le sezioni sono quattro, nell'ordine detto dall'utente il 17 novembre 2026; ognuna è definita da
    un'icona (Lucide, via UiIcone), non da un titolo scritto: `titolo` serve solo a chi non vede l'icona.
    Nessuna voce comincia per «Aggiungi» e nessuna ha i puntini: l'app non li usa per le voci che aprono
    una finestra (Dallo zaino, Tabella, Scegli un'animazione). «Incolla oggetto» non era nell'elenco
    dell'utente: resta in fondo, fuori dalle sezioni. */
 const SEZIONI_INSERISCI=[
  {id:'testo',icona:'type',titolo:'Testo e tabelle',voci:[['titolo','Titolo'],['testo','Testo'],['elenco','Elenco'],['formula','Formula'],['tabella','Tabella']]},
  {id:'grafica',icona:'shapes',titolo:'Forme e disegni',voci:[['forma','Forma'],['disegno','Disegno']]},
  {id:'pagina',icona:'list',titolo:'Navigazione',voci:[['navbar','Navbar'],['numeroPagina','Numero di pagina']]},
  {id:'immagini',icona:'image',titolo:'Immagini',voci:[['zaino','Dallo zaino'],['computer','Dal computer'],['drawably','Da Drawably'],['squig','Da Squig']]}
 ],FUORI_INSERISCI=[['incolla','Incolla oggetto','copy']];
 function menuInserisci(comandi){
  const comando=id=>{if(typeof comandi?.[id]!=='function')throw Error('Menu Inserisci: manca il comando «'+id+'».');return comandi[id];};
  return {sezioni:SEZIONI_INSERISCI.map(s=>({id:s.id,icona:s.icona,titolo:s.titolo,voci:s.voci.map(([id,nome])=>({id,nome,comando:comando(id)}))})),
   fuori:FUORI_INSERISCI.map(([id,nome,icona])=>({id,nome,icona,comando:comando(id)}))};
 }
 if(typeof module==='object'&&module.exports){module.exports={menuInserisci,SEZIONI_INSERISCI,FUORI_INSERISCI};return;}
 const M=window.PresentaModello,C=window.PresentaColori,api=window.vault?.presentazioni;
 if(!api||!M)return;
 const $=id=>document.getElementById(id),E=(tag,testo,classe)=>{const e=document.createElement(tag);if(testo!=null)e.textContent=testo;if(classe)e.className=classe;return e;};
 const atteseScrittura=new Map();
 const chiavePasso='studia.presenta.passoFreccePx';
 let passoFrecce=1;try{passoFrecce=M.passoFrecce(localStorage.getItem(chiavePasso));}catch(_){}
 let gruppo=[],grigliaAttiva=0,magnetiche=false,posizioneScelta=null,selezioneGiro=0,scrittura=null,daScrittura=false;
 let corso='',elenco=[],nonApribili=[],slideId='',giro=0,occupato=false,listaErrore='',regia=null,previewTimer=null,previewGiro=0,quadro=null,framePronto=false,firma='',canale=crypto.randomUUID();
 let inputAperto=null,ricostruisciInput=false;
 let barreAdattive=[],statoColoriNavbar='normal',navbarBersaglio=null,navbarParte='forma';
 let avviso,bloccoId='',oggettiNav,oggettiFirma='',richiestaMisure=null,appuntiOggetto=null;
 let host,bar,corpo,scaletta,campi,frame,stato,vuoto,editor,gobbo,gobboBar,gobboCorpo,gobboStato;
 let baseImpronta;
 const bottoni={},D=PresentaDocumento.crea({salva:async(d,baseRevision)=>{
  const r=await call({azione:'salva',documento:d,baseRevision,baseImpronta});baseImpronta=r.impronta;return r.documento;
 },
  bozza:(d,baseRevision,sessione)=>call({azione:'bozza',documento:d,baseRevision,sessione}),cambiata:()=>{if(D.sporco)window.ZainoTuningDemo?.cambiata();if(host)disegna();}});
 async function salvaScrittura(){
  const errore=inputAperto?.salva();if(errore)throw Error(errore);
  if(scrittura&&framePronto){const richiesta=crypto.randomUUID();await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{atteseScrittura.delete(richiesta);reject(Error('La scrittura sul foglio non risponde. La presentazione resta aperta: riprova il salvataggio.'));},4000);atteseScrittura.set(richiesta,errore=>{clearTimeout(timer);if(errore)reject(Error(errore));else resolve();});frame.contentWindow.postMessage({presenta:canale,tipo:'salvaScrittura',richiesta},'*');});}
 }
 async function salvaTutto(){await salvaScrittura();return D.flush();}
 async function call(o,z=corso){const r=await api.comando({...o,corso:z});if(!r?.ok)throw Error(r?.error||'PRESENTA non disponibile.');return r;}
 async function azione(fn){try{return await fn();}catch(e){listaErrore=e.message;disegna();window.toast?.(e.message,false);}}
 function b(nome,icona,fn,chiave){const e=E('button',null,'tbtn');e.type='button';e.title=nome;e.setAttribute('aria-label',nome);if(icona)UiIcone.imposta(e,icona);else e.textContent=nome;e.onclick=()=>azione(fn);if(chiave){e.dataset.presentaAction=chiave;bottoni[chiave]=e;}return e;}
 function campo(nome,valore,fn,{tipo='text',opzioni,maxLength,min,max,step,unita,opzionale=false,espanso=false,bloccoTesto}={}){
  if(!espanso&&!opzioni&&['text','textarea'].includes(tipo))return campoBreve(nome,valore,fn,{tipo,maxLength,bloccoTesto});
  const label=E('label',null,'presenta-campo'),input=E(tipo==='textarea'?'textarea':opzioni?'select':'input');input.setAttribute('aria-label',nome);label.title=nome==='Allineamento del testo'?'Allinea soltanto le righe di questo oggetto, senza spostare gli altri testi.':nome==='Posizione nel riquadro'?'Posizione verticale del contenuto dentro il riquadro selezionato.':nome==='Testo · Markdown e formule'?'Testo con Markdown e formule tra delimitatori matematici.':nome;
  label.append(E('span',nome));
  if(opzioni)for(const [value,text]of opzioni)input.append(new Option(text,value));else if(tipo!=='textarea')input.type=tipo;
  if(maxLength)input.maxLength=maxLength;if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(step!==undefined)input.step=step;
  if(tipo==='number')ZainoCampi.marcaMisura(input);
  input.value=valore??'';input.addEventListener(opzioni||['number','color'].includes(tipo)?'change':'input',()=>azione(()=>{if(tipo==='number'&&!(opzionale&&!input.value)&&(!input.value||!input.validity.valid)){input.reportValidity();return;}return fn(input.value,input);}));label.append(unita?ZainoCampi.misuraConUnita(input,unita):input);return label;
 }
 // Un solo punto di scrittura per i campi brevi: l’anteprima non ricostruisce il cursore.
 function chiudiInput(ricostruisci=true){
  if(!inputAperto)return;const errore=inputAperto.salva();if(errore)throw Error(errore);const a=inputAperto;inputAperto=null;
  a.popup.hidePopover();a.popup.remove();if(ricostruisci){campiSlide();disegna();}
 }
 function campoBreve(nome,valore,fn,{tipo='text',maxLength,bloccoTesto}={}){
  valore=valore??'';const box=E('div',null,'presenta-campo presenta-campo-breve'),label=E('span',nome),anteprima=b(nome,null,()=>{
   chiudiInput();fineScrittura();const documento=D.documento.id,sid=slideId,bid=bloccoId,contenuto=E('div'),bar=E('div',null,'tbar'),errore=E('output',null,'presenta-stato');errore.setAttribute('role','status');
   const area=campo(nome,valore,()=>{salva();},{tipo,maxLength,espanso:true}),input=area.querySelector('input,textarea');
   function salva(){try{if(input.value===valore){errore.textContent='';return null;}if(D.documento?.id!==documento||slideId!==sid||bloccoId!==bid&&bid!=='@titolo')throw Error('La selezione è cambiata. Chiudi e riapri il campo.');if(maxLength&&input.value.length>maxLength)throw Error('Il testo supera il limite di '+maxLength+' caratteri.');if(input.value!==valore){fn(input.value,input);valore=input.value;mostra();}errore.textContent='';return null;}catch(e){errore.textContent=e.message;return e.message;}}
   if(bloccoTesto){
    input.style.lineHeight=String(bloccoTesto.style?.lineHeight??1.4);
    const controllo=interlineaBlocco(bloccoTesto);
    controllo.addEventListener('change',e=>{input.style.lineHeight=e.target.value;});
    bar.append(controllo);
   }
   bar.append(E('strong',nome),E('span',null,'tbspazio'),b('Chiudi campo','check',chiudiInput));contenuto.append(bar,area,errore);const r=anteprima.getBoundingClientRect(),pop=popup('presenta-input-popup',contenuto,r.left,r.bottom+4,true);pop.setAttribute('role','dialog');pop.setAttribute('aria-label',nome);inputAperto={popup:pop,salva,errore};input.focus();input.setSelectionRange(input.value.length,input.value.length);
  });
  function mostra(){anteprima.replaceChildren(E('span',String(valore||'').replace(/\s+/g,' ').trim()||'–','presenta-input-anteprima'));const matita=E('i');UiIcone.imposta(matita,'pencil');anteprima.append(matita);anteprima.title=nome+' · clic per modificare';anteprima.dataset.valore=valore||'';}
  mostra();box.append(label,anteprima);return box;
 }
 function riceviScrittura(tipo,o){
  if(tipo==='inizioScrittura'){
   const s=posizione()?.slide;if(!s||o.slideId!==s.id||o.firma!==quadro?.editor?.firma||!s.blocks.some(b=>b.id===o.blockId)||occupato||D.bloccato)return;
   clearTimeout(previewTimer);previewGiro++;scrittura={...o,documento:D.documento.id};campiSlide();menuScrittura();
  }
  if(tipo==='formatiParole'&&scrittura?.sessione===o.sessione)aggiornaFormatiParole(o.formati);
  if(tipo==='testoInLinea'){
   if(!scrittura||o.sessione!==scrittura.sessione||o.blockId!==scrittura.blockId||o.itemId!==scrittura.itemId||o.slideId!==posizione()?.slide.id||D.documento.id!==scrittura.documento)return;
   daScrittura=true;try{op({tipo:'testoInLinea',blockId:o.blockId,itemId:o.itemId,richText:o.richText});}finally{daScrittura=false;}
  }
  if(tipo==='fineScrittura'&&scrittura?.sessione===o.sessione){scrittura=null;nascondiBubble();campiSlide();disegna();}
 }
 function posizione(){const d=D.documento;if(!d)return null;return M.posizioni(d).find(p=>p.slide.id===slideId)||M.posizioni(d)[0];}
 function modifica(o,{struttura=false,seleziona}={}){if(!daScrittura)fineScrittura();listaErrore='';const d=D.applica(o);if(seleziona)slideId=seleziona(d);if(bloccoId==='@titolo')bloccoId=posizione()?.slide.blocks.find(b=>b.type==='title')?.id||'';if(struttura)campiSlide();disegna();return d;}
 function op(o,opts){return modifica({slideId:posizione().slide.id,...o},opts);}
 function memoria(){return 'studia.presenta.'+corso;}
 function ricorda(){if(corso&&D.documento)try{localStorage.setItem(memoria(),JSON.stringify({id:D.documento.id,slideId}));}catch(_){}window.bancoAggiornaDocumenti?.();}
 function anteprima(){
  clearTimeout(previewTimer);if(scrittura)return;const d=D.documento;if(!d||!window.bancoVisibile?.('presenta'))return;
  const stamp=JSON.stringify({...d,revision:0});if(stamp===firma){vaiAnteprima();return;}const n=++previewGiro,z=corso;
  previewTimer=setTimeout(()=>azione(async()=>{const r=await call({azione:'vista',documento:d},z);if(n!==previewGiro||z!==corso||D.documento?.id!==d.id)return;
   firma=stamp;disegnaMiniature(r.documento,r.immagini);quadro={presenta:canale,tipo:'quadro',documento:r.documento,posizione:coordinate(),editor:{...metaEditor(),firma:n}};if(framePronto)frame.contentWindow.postMessage(quadro,'*');
  }),180);
 }
 function coordinate(){const p=posizione();return {h:p?.h||0,v:p?.v||0,fragmentIndex:-1};}
 function vaiAnteprima(){if(framePronto&&quadro&&!scrittura&&firma===JSON.stringify({...D.documento,revision:0}))frame.contentWindow.postMessage({presenta:canale,tipo:'vai',posizione:coordinate(),editor:{...quadro.editor,...metaEditor()}},'*');}
 /* Le presentazioni dello zaino che non si aprono (un JSON rotto, una versione più nuova, un file che non è una
    presentazione…) stanno in fondo alla tendina, in un gruppo «Non si aprono», spente e con la ragione: le altre si
    aprono come sempre (cancelletto del 18 novembre 2026; prima un file solo svuotava l'elenco). */
 function elencoBarra(){
  const sel=$('presentaDocumenti'),id=D.documento?.id||'';const entries=elenco.map(d=>[d.id,d.title]);
  if(id&&!entries.some(e=>e[0]===id))entries.push([id,D.documento.title]);
  const f=JSON.stringify([entries,nonApribili]);if(sel.dataset.firma!==f){
   const gruppo=nonApribili.length?E('optgroup'):null;if(gruppo){gruppo.label='Non si aprono';for(const n of nonApribili){const o=new Option(M.nonSiApre(n),'');o.disabled=true;gruppo.append(o);}}
   sel.replaceChildren(new Option('Apri una presentazione…',''),...entries.map(([v,t])=>new Option(t,v)),...(gruppo?[gruppo]:[]));sel.dataset.firma=f;}sel.value=id;
  sel.disabled=occupato||D.bloccato||!corso;
  window.tendinaViva?.(sel,{piccola:true});
 }
 function disegna(){
  if(!host)return;const d=D.documento,p=posizione(),disabled=occupato||D.bloccato;
  elencoBarra();vuoto.hidden=!!d;editor.hidden=!d;
  vuoto.querySelector('button').disabled=disabled||!corso;
  for(const [k,v]of Object.entries(bottoni))v.disabled=disabled||(!d&&!['nuova'].includes(k))||(!corso&&k==='nuova');
  bottoni.annulla.disabled=disabled||!D.annullabile;bottoni.ripeti.disabled=disabled||!D.ripetibile;
  bottoni.salva.disabled=disabled||!d;bottoni.nuova.disabled=disabled||!corso;
  const messaggio=listaErrore||D.errore;stato.textContent=messaggio?'Non salvato: '+messaggio:D.salvando?'Salvataggio…':D.sporco?'Modifiche da salvare':d?'Salvato':'';stato.dataset.errore=String(!!messaggio);stato.hidden=!stato.textContent;
  for(const e of campi.querySelectorAll('input,textarea,select,button'))e.disabled=disabled||!d||e.dataset.vuoto==='true';const eliminaSlide=campi.querySelector('[aria-label="Elimina slide"]');if(eliminaSlide)eliminaSlide.disabled=disabled||!d||M.posizioni(d).length===1;
  if(d&&p){frame.style.aspectRatio=d.settings.width+'/'+d.settings.height;frame.style.setProperty('--rapporto-slide',d.settings.width/d.settings.height);frame.dataset.sfondoBianco=String(!M.sfondoSlide(d,p.slide).backgroundMedia&&!M.sfondoSlide(d,p.slide).backgroundPattern&&!M.sfondoSlide(d,p.slide).backgroundCustom&&C.sfondoBianco(M.sfondoSlide(d,p.slide).background,d.settings.theme));if(avviso.dataset.slideId!==p.slide.id)avviso.hidden=true;}
  disegnaScaletta();
  oggetti();ricorda();sidebar();anteprima();sincronizzaSelezione();disegnaGobbo();
 }
 function scegliSlide(id){gruppo=[];fineScrittura();nascondiBubble();selezioneGiro++;richiestaMisure=null;slideId=id;bloccoId=posizione()?.slide.blocks.find(b=>b.type===(window.ZainoTuningDemo?.tipo==='navbar'?'navbar':'title'))?.id||'';campiSlide();disegna();vaiAnteprima();}
 function nuovoBlocco(tipo){
  const titolo=tipo==='title'&&posizione().slide.blocks.find(b=>b.type==='title');
  if(titolo){scegliBlocco(titolo.id);return;}
  const block=tipo==='shape'?{type:'shape',slot:'body',shape:'rectangle',style:{color:'#0f766e'}}:tipo==='table'?{type:'table',slot:'body',table:[['',''],['','']]}:tipo==='math'?{type:'math',slot:'formula',latex:'',display:true}:tipo==='list'?{type:'list',slot:'body',items:[]}:{type:tipo,slot:tipo==='title'?'title':'body',markdown:''};
  const d=op({tipo:'inserisciBlocco',block},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.at(-1).id);campi.querySelector('.presenta-blocco-editor .presenta-campo-breve button')?.focus();
 }
 function inserisciComune(type){const d=op({tipo:'inserisciComune',type},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.find(b=>b.type===type).id);}
 function cambiaBlocco(id,patch){const s=posizione().slide,b=s.blocks.find(b=>b.id===id);op({tipo:'blocco',blockId:id,block:{...b,...patch}});}
 function testoBottone(nome,icona,fn){const el=b(nome,icona,fn);if(icona)el.append(E('span',nome));return el;}
 /* Un comando di sola icona per la barra delle finestre (ZainoFinestra.barra): è `b`, con un nome suo perché dentro il ritaglio e il
    frammento `b` è una variabile locale (il blocco, il campo della fine). */
 function bottoneIcona(nome,icona,fn){return b(nome,icona,fn);}
 function metaEditor(){return {areaUtile:posizione()?M.areaUtile(posizione().slide):undefined,soloStile:!!window.ZainoTuningDemo,selezionati:gruppo,griglia:grigliaAttiva,magnetiche,passoFrecce,selezioneGiro,slideId:posizione()?.slide.id,selezionato:bloccoId,boxes:posizione()?.slide.blocks.map(b=>({id:b.id,box:b.style?.box})),bloccato:occupato||D.bloccato||firma!==JSON.stringify({...D.documento,revision:0}),colore:window.ZainoTuningDemo?.selezioneNascosta?'transparent':getComputedStyle(host).getPropertyValue('--teal-strong').trim(),guide:posizione()?.slide.temaTesto?.guide||null,guideVisibili:!window.ZainoTuningDemo?.righelli};}
 function sincronizzaSelezione(){if(scrittura)return;if(framePronto&&quadro)frame.contentWindow.postMessage({presenta:canale,tipo:'selezione',editor:{...quadro.editor,...metaEditor()}},'*');}
 function scegliBlocco(id){gruppo=[];if(id!==bloccoId)fineScrittura();selezioneGiro++;nascondiBubble();bloccoId=['@disposizione','@stile','@righelli'].includes(id)?id:id==='@titolo'?(posizione()?.slide.blocks.find(b=>b.type==='title')?.id||''):posizione()?.slide.blocks.some(b=>b.id===id)?id:'';campiSlide();disegna();sincronizzaSelezione();}
 function posiziona(nome){
  if(!bloccoId&&nome!=='conserva')return;const s=posizione().slide;if(s.layout==='free'&&s.blocks.every(b=>b.style?.box)){op({tipo:'posizionaBlocchi',boxes:s.blocks.map(b=>({id:b.id,box:b.id===bloccoId?ancoraScelta(b.style.box,nome):b.style.box}))},{struttura:true});return;}richiestaMisure={id:crypto.randomUUID(),slideId:posizione().slide.id,blockId:bloccoId,nome};frame.contentWindow.postMessage({presenta:canale,tipo:'misure',richiesta:richiestaMisure.id},'*');
 }
 function ancoraScelta(box,nome){const block=posizione().slide.blocks.find(b=>b.id===bloccoId),area=M.comune(block)?undefined:M.areaUtile(posizione().slide);return typeof nome==='string'?M.ancora(box,nome,area):M.ancoraGriglia(box,nome,area);}
 function comandoPosizione(block){
  const box=E('div',null,'presenta-campo presenta-posizione-campo'),bt=b('Posizione',null,()=>{
   const r=bt.getBoundingClientRect(),pop=popup('presenta-posizione-popup tbar-ctl',pannelloPosizione(block),r.left,r.bottom+4);pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Posizione dell’oggetto');bt.setAttribute('aria-expanded','true');
   pop.addEventListener('toggle',e=>{if(e.newState==='closed'){const attuale=campi.querySelector('[aria-label="Posizione"]');attuale?.setAttribute('aria-expanded','false');if(document.activeElement===document.body)attuale?.focus({preventScroll:true});}});
   (pop.querySelector('[data-cella][aria-pressed=true]')||pop.querySelector('[data-cella]'))?.focus({preventScroll:true});
  });
  bt.innerHTML='<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" aria-hidden="true"><rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>';bt.title='Posiziona l’oggetto sulla slide';bt.setAttribute('aria-haspopup','dialog');bt.setAttribute('aria-expanded',String(!!host.querySelector('.presenta-posizione-popup:popover-open')));box.append(bt);return box;
 }
 function pannelloPosizione(block){
  const documentoId=D.documento.id,sid=slideId,pos=E('section',null,'presenta-posizione-compatta'),grid=E('div',null,'presenta-posizioni'),n=M.righelli(grigliaAttiva).divisioni;
  pos.append(E('h3','Posizione','presenta-sezione'));grid.setAttribute('role','group');grid.setAttribute('aria-label','Posizione sulla slide');grid.dataset.divisioni=n;grid.style.setProperty('--divisioni',n);
  const corrente=()=>posizione().slide.blocks.find(b=>b.id===block.id)?.style?.box,corrisponde=posizioneScelta?.blockId===block.id&&posizioneScelta?.slideId===slideId&&posizioneScelta?.n===n&&posizioneScelta?.firma===JSON.stringify(corrente());
  let selezione=corrisponde?posizioneScelta.scelta:null;
  if(!selezione&&corrente())for(let r=0;r<n;r++)for(let c=0;c<n;c++){const a=M.ancoraGriglia(corrente(),{divisioni:n,riga:r,colonna:c},M.comune(block)?undefined:M.areaUtile(posizione().slide));if(Math.abs(a.x-corrente().x)<.1&&Math.abs(a.y-corrente().y)<.1)selezione={riga:r,colonna:c};}
  const celle=[];function colora(scelta,hover=false){const ids=scelta?M.cellePosizione(n,scelta):[];celle.forEach((b,i)=>{if(hover)b.dataset.hover=String(ids.includes(i));else b.setAttribute('aria-pressed',String(ids.includes(i)));});}
  function scegli(riga,colonna){if(D.documento?.id!==documentoId||slideId!==sid||bloccoId!==block.id){menuAperto?.hidePopover();return;}const scelta={divisioni:n,riga,colonna};posiziona(scelta);selezione={riga,colonna};posizioneScelta={slideId,blockId:block.id,n,scelta:selezione,firma:JSON.stringify(corrente())};colora(selezione);}
  function intestazione(nome,riga,colonna,simbolo){const bt=b(nome,null,()=>scegli(riga,colonna));bt.classList.add('presenta-posizione-asse');bt.textContent=simbolo;bt.onpointerenter=()=>colora({riga,colonna},true);bt.onfocus=bt.onpointerenter;bt.onpointerleave=()=>colora(null,true);bt.onblur=bt.onpointerleave;return bt;}
  grid.append(E('span',null,'presenta-posizione-angolo'));for(let c=0;c<n;c++)grid.append(intestazione('Colonna '+(c+1),null,c,'↕'));
  const nomiRiga=['Alto','Centro','Basso'],nomiCol=['sinistra','centro','destra'];
  for(let r=0;r<n;r++){
   grid.append(intestazione('Riga '+(r+1),r,null,'↔'));
   for(let c=0;c<n;c++){
    const nome=n===3?nomiRiga[r]+' '+nomiCol[c]:'Riga '+(r+1)+' · colonna '+(c+1),bt=b(nome,null,()=>scegli(r,c));bt.replaceChildren();bt.dataset.cella=r*n+c;bt.onpointerenter=()=>colora({riga:r,colonna:c},true);bt.onfocus=bt.onpointerenter;bt.onpointerleave=()=>colora(null,true);bt.onblur=bt.onpointerleave;celle.push(bt);grid.append(bt);
   }
  }
  colora(selezione);pos.append(grid);return pos;
 }
 function cambiaRighelli(){const valori=[0,2,3,4];grigliaAttiva=valori[(valori.indexOf(grigliaAttiva)+1)%valori.length];posizioneScelta=null;aggiornaRighelli();}
 function aggiornaRighelli(){frame.contentWindow.postMessage({presenta:canale,tipo:'guide',griglia:grigliaAttiva,magnetiche,passoFrecce},'*');campiSlide();disegna();}
 function pannelloRighelli(){
  const box=E('section',null,'presenta-righelli tbar-ctl'),ciclo=testoBottone('Cambia griglia di riferimento','ruler',cambiaRighelli),aggancio=b('Guide magnetiche','magnete',()=>{magnetiche=!magnetiche;aggiornaRighelli();});
  /* A schermo sempre «Righelli» (richiesta dell'utente, 17 novembre 2026): acceso lo dice il verde, e a che punto siamo del ciclo il tooltip. */ciclo.querySelector('span').textContent='Righelli';ciclo.title=(grigliaAttiva?'Griglia '+grigliaAttiva+'×'+grigliaAttiva+' accesa. ':'Righelli spenti. ')+'Clic: ciclo spenti, 2×2, 3×3, 4×4';ciclo.setAttribute('aria-pressed',String(!!grigliaAttiva));aggancio.setAttribute('aria-pressed',String(magnetiche));aggancio.title='Guide magnetiche · aggancia margini, centri e griglia attiva durante il trascinamento. Alt sospende l’aggancio.';const passo=campo('Step',passoFrecce,v=>{passoFrecce=M.passoFrecce(v);try{localStorage.setItem(chiavePasso,String(passoFrecce));}catch(_){}aggiornaRighelli();},{opzioni:M.PASSI_FRECCE.map(v=>[v,v+' px'])});passo.title='Le frecce spostano l’oggetto del numero di pixel scelto. Maiusc triplica il passo. Durante la scrittura muovono il cursore.';box.append(ciclo,aggancio,passo);return box;
 }
 function modello(nome){const s=posizione().slide;op({tipo:'posizionaBlocchi',boxes:M.disponi(s,nome)},{struttura:true});}
 // Miniature illustrative: immagine e testo mostrano il risultato senza didascalie esterne.
 function campioneLayout(nome='image-left'){
  const mini=E('span',null,'presenta-layout-campione');mini.dataset.layout=nome;mini.setAttribute('aria-hidden','true');
  const titolo=E('strong','Titolo'),immagine=E('span',null,'presenta-layout-immagine'),testo=E('span',null,'presenta-layout-testo');
  immagine.innerHTML='<svg viewBox="0 0 48 36" fill="none" aria-hidden="true"><rect x="1" y="1" width="46" height="34" stroke="currentColor"/><circle cx="34" cy="11" r="4" fill="currentColor"/><path d="M2 30 16 15 26 25 33 19 46 33" stroke="currentColor" stroke-width="2"/></svg>';
  testo.append(E('span','Una nuova idea'),E('i'),E('i'),E('i'));mini.append(titolo,immagine,testo);return mini;
 }
 /* ---- LAYOUT (era «Disposizione»; richiesta dell'utente del 18 novembre 2026) --------------------------------------------
    La stessa struttura della sezione STILE e le sue classi: a sinistra «Applica a» (questa slide o tutte) e «Apri TUNING»; a
    destra la galleria che scorre in orizzontale coi layout di TUNING — i preinstallati e quelli fatti dall'utente
    (ZainoPreset.elenco('disposizione')) —, ognuno con lo schema dei suoi riquadri (.presenta-schema-modello, quello della
    finestra «Nuova slide») e il suo nome. Il layout si applica con l'operazione `disponiSlide` del modello: un passo solo di
    annulla anche su tutte le slide. Dopo i preinstallati, la bacchetta di «Sistema la slide», che si apre anche dal menu «…»
    della miniatura. */
 let ambitoLayout='slide';
 function layoutPronti(){
  const box=E('section',null,'presenta-stili-compatti presenta-layout-compatti tbar-ctl'),controlli=E('div',null,'presenta-stili-controlli'),galleria=E('div',null,'presenta-stili-galleria');galleria.setAttribute('role','group');galleria.setAttribute('aria-label','Layout');
  const scelta=campo('Applica il layout a',ambitoLayout,v=>{ambitoLayout=v;},{opzioni:[['slide','Questa slide'],['tutte','Tutte le slide']]});scelta.firstElementChild.textContent='Applica a';
  controlli.append(scelta,b('Apri TUNING',null,()=>ZainoTuning.apri('disposizione')));box.append(controlli,galleria);
  let voci=[];try{voci=window.ZainoPreset?ZainoPreset.elenco('disposizione'):[];}catch(e){window.toast?.(e.message,false);}
  /* L'ordine (richiesta dell'utente del 18 novembre 2026): i layout preinstallati, poi «Sistema la slide» come ultima tessera fissa,
     poi i layout fatti dall'utente in TUNING. */
  const tessera=v=>{
   const cella=E('div',null,'presenta-stile-tessera'),bt=b(v.nome,null,()=>op({tipo:'disponiSlide',modo:v.valore,tutte:ambitoLayout==='tutte'},{struttura:true}));bt.classList.add('presenta-stile-pronto');bt.dataset.disposizione=v.id;
   const mini=E('div',null,'presenta-schema-modello');mini.setAttribute('aria-hidden','true');
   for(const r of PresentaDisposizioni.esempio(v.valore)){const segno=E('i');Object.assign(segno.style,{left:r.box.x+'%',top:r.box.y+'%',width:r.box.width+'%',height:r.box.height+'%'});segno.dataset.titolo=String(r.tipo==='title');segno.dataset.media=String(r.tipo==='image');mini.append(segno);}
   bt.replaceChildren(mini,E('span',v.nome,'presenta-stile-nome'));bt.title=v.nome+' · '+(v.protetto?'preinstallato':'fatto in TUNING')+'. Puoi annullare.';cella.append(bt);galleria.append(cella);
  };
  voci.filter(v=>v.protetto).forEach(tessera);
  const sistema=E('div',null,'presenta-stile-tessera');sistema.append(bacchetta());galleria.append(sistema);
  voci.filter(v=>!v.protetto).forEach(tessera);
  return box;
 }
 // La bacchetta di «Sistema la slide»: l'icona `bacchetta` di UiIcone, la stessa della voce nel menu «…» della miniatura.
 function bacchetta(){
  const bt=b('Sistema la slide',null,sistemaSlide);bt.classList.add('presenta-bacchetta','presenta-modello');bt.title='Sistema la slide · mostra una proposta prima di applicarla';
  /* Il nome sotto, come le altre tessere dei layout (cancelletto del 19 novembre 2026: era l'unica senza): l'icona nello spazio
     dello schema, il nome in .presenta-stile-nome. */
  const icona=E('span',null,'presenta-bacchetta-icona');icona.innerHTML=UiIcone.svg('bacchetta');bt.replaceChildren(icona,E('span','Sistema la slide','presenta-stile-nome'));return bt;
 }

 const nomiOggetti={title:'Titolo',text:'Testo',list:'Testo',math:'Formula',image:'Immagine',audio:'Audio',video:'Video',shape:'Forma',table:'Tabella',navbar:'Navbar', 'page-number':'Numero pagina',drawing:'Disegno'};
 let ambitoStile='slide';
 // Uno stile o un layout nuovo, cambiato o eliminato in TUNING si vede subito nelle sezioni STILE e LAYOUT.
 window.addEventListener('zaino-stili-cambiati',()=>{if(host&&D.documento)campiSlide();});
 window.addEventListener('zaino-preset-cambiati',e=>{if(e.detail?.tipo==='disposizione'&&host&&D.documento)campiSlide();});

 let stileCopiato=null,trascinaSlide='',miniature=new Map(),miniGiro=0,scalettaFirma='',menuAperto=null,bubble=null,bubbleRect=null,appuntiPopup=null;
 function popup(classe,contenuto,x,y,manuale=false){
  if(!manuale)menuAperto?.remove();const p=E('div',null,'popmenu presenta-menu '+classe);p.popover=manuale?'manual':'auto';p.append(contenuto);(document.querySelector('.presenta-tema-dialog[open]')||inputAperto?.popup||host).append(p);p.showPopover();const r=p.getBoundingClientRect();p.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';p.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';if(!manuale)menuAperto=p;p.addEventListener('toggle',e=>{if(e.newState==='closed')p.remove();});return p;
 }
 function scegliCarta(anchor){
  const documento=D.documento.id,sid=posizione().slide.id,fondo=M.sfondoSlide(D.documento,posizione().slide),grid=E('div',null,'presenta-carte-griglia');grid.setAttribute('role','group');grid.setAttribute('aria-label','Carte disponibili');
  function restituisciFocus(){campi.querySelector('[aria-label="Carta"]')?.focus({preventScroll:true});}
  for(const [tipo,nome]of Object.entries(M.CARTE)){
   const bt=b(nome,null,()=>{pop.hidePopover();if(D.documento?.id!==documento||posizione()?.slide.id!==sid)return;op({tipo:'sfondoPattern',pattern:tipo},{struttura:true});restituisciFocus();}),img=E('img');img.src=new URL('assets/presentazioni/carte/'+tipo+'.png',document.baseURI).href;img.alt='';bt.classList.add('presenta-carta-scelta');bt.setAttribute('aria-pressed',String(fondo.backgroundPattern===tipo));bt.replaceChildren(img,E('span',nome));grid.append(bt);
  }
  const r=anchor.getBoundingClientRect(),pop=popup('presenta-carte-popup',grid,r.left,r.bottom+4);pop.setAttribute('role','dialog');pop.setAttribute('aria-label','Tipo di carta');anchor.setAttribute('aria-expanded','true');pop.addEventListener('toggle',e=>{if(e.newState==='closed'){anchor.setAttribute('aria-expanded','false');if(document.activeElement===document.body||pop.contains(document.activeElement))restituisciFocus();}});(grid.querySelector('[aria-pressed=true]')||grid.firstElementChild).focus({preventScroll:true});
 }
 const {sceltaCarattere,sceltaPeso,sceltaAllineamento,aggiornaPesi}=ZainoTipografia.crea({popup,bottone:b,contesto:()=>{const documento=D.documento?.id,slide=slideId,blocco=bloccoId;return ()=>D.documento?.id===documento&&slideId===slide&&bloccoId===blocco;}});
 function bottoneColore(nome,valore,fn){
  const tasto=b(nome,null,()=>ZainoPalette.apri({ancora:tasto,nome,valore:tasto.value,onSelect:fn}));
  tasto.classList.add('zaino-colore');tasto.setAttribute('aria-haspopup','dialog');
  ZainoPalette.campione(tasto,valore);return tasto;
 }
 function coloreTesto(block){
  return block.style?.color||M.contrasto(M.coloreSfondo(D.documento,M.sfondoSlide(D.documento,posizione().slide)));
 }
 function sceltaColore(nome,valore,fn){
  const box=E('div',null,'presenta-colori'),bar=E('div',null,'presenta-bar presenta-riga-colore');
  const picker=nome==='Sfondo della slide'?'Nuovo colore dello sfondo':nome==='Colore della forma'?'Nuovo colore della forma':'Nuovo colore del testo';
  const campo=E('div',null,'presenta-campo');
  if(nome!=='Sfondo della slide')campo.append(E('span','Colore'));
  campo.append(bottoneColore(picker,valore,fn));bar.append(campo);box.append(bar);return box;
 }
 function oggetti(){
  const s=posizione()?.slide;if(!s){oggettiNav.replaceChildren();oggettiFirma='';return;}const titolo=s.blocks.find(b=>b.type==='title');
  const voci=[...(titolo?[titolo]:[]),...s.blocks.filter(b=>b!==titolo),{id:'',type:'sfondo'},{id:'@disposizione',type:'disposizione'},{id:'@stile',type:'stile'},{id:'@righelli',type:'righelli'}],conta={};
  const firmaVoci=JSON.stringify(voci.map(o=>[o.id,o.type,!!o.hidden]));
  // Stato di salvataggio e selezione non sostituiscono il bottone sotto il mouse.
  if(firmaVoci===oggettiFirma){for(const bt of oggettiNav.querySelectorAll('button')){bt.disabled=occupato||D.bloccato;if(bt.hasAttribute('data-oggetto-id'))bt.setAttribute('aria-pressed',String(bt.dataset.oggettoId===bloccoId));}return;}
  oggettiFirma=firmaVoci;oggettiNav.replaceChildren();
  for(const obj of voci){
   const nome=nomiOggetti[obj.type]||({sfondo:'Sfondo',disposizione:'Layout',stile:'Stile',righelli:'Righelli'})[obj.type],n=(conta[nome]||0)+1;conta[nome]=n;
   const bt=b(nome+(n>1?' '+n:''),null,()=>scegliBlocco(obj.id));bt.dataset.oggettoId=obj.id;
   if(obj.hidden){bt.title=nome+' · nascosto su questa slide';bt.append(E('span',' · nascosto'));}
   if(s.blocks.includes(obj)){
    bt.setAttribute('aria-keyshortcuts','Shift+F10 ContextMenu');
    bt.onkeydown=e=>{
     if(e.key!=='ContextMenu'&&!(e.shiftKey&&e.key==='F10'))return;
     e.preventDefault();const r=bt.getBoundingClientRect();
     menuOggetto({blockId:obj.id,anchor:{x:r.left,y:r.bottom}});
     bubble?.querySelector('button:not(:disabled),select:not(:disabled)')?.focus({preventScroll:true});
    };
   }
   bt.setAttribute('aria-pressed',String(bloccoId===obj.id));bt.disabled=occupato||D.bloccato;oggettiNav.append(bt);
  }
 }
 function disegnaMiniature(compilata,immagini={}){
  const html=compilata.html.replace(/(src|href|data-background-image|data-background-video|data-common-image|data-common-video)="([^"]+)"/g,(intero,attributo,src)=>{if(attributo==='src'&&/^data:image\/(png|webp);base64,/.test(src))return intero;if(attributo==='href'&&!/^(assets\/|presenta:)/.test(src))return intero;let p;try{p=new URL(src).pathname.slice(1);}catch(_){p=src;}return attributo+'="'+(immagini[p]||'')+'"';});const dom=new DOMParser().parseFromString(html,'text/html');for(const section of dom.querySelectorAll('[data-sfondo-comune]')){if(section.dataset.commonImage)section.dataset.backgroundImage=section.dataset.commonImage;if(section.hasAttribute('data-common-video'))section.setAttribute('data-background-video','');}const viste=[...dom.querySelectorAll('.presenta-slide')];miniature=new Map(M.posizioni(D.documento).map((p,i)=>[p.slide.id,{html:viste[i]?.parentElement?.outerHTML||'',settings:compilata.settings}]));miniGiro++;disegnaScaletta();
 }
 function scalaMiniatura(box){const w=Number(box.dataset.larghezza)||1280;box.firstElementChild.style.transform='scale('+box.clientWidth/w+')';}
 const osservaMini=new ResizeObserver(entries=>entries.forEach(e=>scalaMiniatura(e.target)));
 function disegnaScaletta(){
  const d=D.documento,p=posizione();if(!d){scaletta.replaceChildren();scalettaFirma='';return;}const posizioni=M.posizioni(d),sig=JSON.stringify([miniGiro,posizioni.map(p=>[p.slide.id,p.slide.title,p.v])]);
  if(sig!==scalettaFirma&&!trascinaSlide){osservaMini.disconnect();scaletta.replaceChildren();const nuova=testoBottone('+ SLIDE',null,()=>scegliModello());nuova.setAttribute('aria-label','Nuova slide');scaletta.append(nuova);
   for(const pos of posizioni){
    const nome=(pos.h+1)+(pos.v?'.'+pos.v:'')+' · '+(pos.slide.title||'Senza titolo'),bt=b(nome,null,()=>scegliSlide(pos.slide.id));bt.classList.add('presenta-slide-mini');bt.dataset.slideId=pos.slide.id;bt.dataset.verticale=String(pos.v>0);bt.draggable=true;bt.setAttribute('aria-keyshortcuts','Shift+F10');bt.title=nome+' · Trascina al centro di una miniatura per creare un approfondimento; sui bordi per riordinare.'+(pos.v?'':' La slide porta con sé i suoi approfondimenti.');
    const mini=E('div',null,'presenta-mini'),v=miniature.get(pos.slide.id),scena=E('div',null,'presenta-mini-scena');mini.setAttribute('aria-hidden','true');mini.dataset.larghezza=v?.settings.width||1280;mini.style.aspectRatio=(v?.settings.width||1280)+' / '+(v?.settings.height||720);scena.style.width=(v?.settings.width||1280)+'px';scena.style.height=(v?.settings.height||720)+'px';scena.dataset.tema=v?.settings.theme||'zaino-light';
    if(v){scena.innerHTML=v.html;const section=scena.querySelector('section');scena.style.backgroundColor=section?.dataset.backgroundColor||'';const personale=M.sfondoSlide(d,pos.slide).backgroundCustom;if(personale&&M.sfondoCondiviso(d,pos.slide))Object.assign(scena.style,ZainoSfondi.css(personale));if(section?.dataset.backgroundImage){scena.style.backgroundImage='url('+JSON.stringify(section.dataset.backgroundImage)+')';scena.style.backgroundSize=section.dataset.backgroundSize;scena.style.backgroundPosition='center';scena.style.backgroundRepeat='no-repeat';}if(section?.hasAttribute('data-background-video'))scena.append(E('span','Video','presenta-mini-video'));for(const e of scena.querySelectorAll('audio,video'))e.replaceWith(E('span',e.tagName==='AUDIO'?'Audio':'Video'));for(const e of scena.querySelectorAll('a,button,input'))e.tabIndex=-1;}
    else scena.append(E('h2',pos.slide.title));mini.append(scena);bt.replaceChildren(mini,E('span',nome,'presenta-mini-numero'));bt.oncontextmenu=e=>{e.preventDefault();menuSlide(pos.slide.id,e.clientX,e.clientY);};bt.onkeydown=e=>{if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();const r=bt.getBoundingClientRect();menuSlide(pos.slide.id,r.left,r.bottom);}};
    const destinazione=e=>{const r=bt.getBoundingClientRect();return trascinaSlide?M.destinazioneSlide(D.documento,trascinaSlide,pos.slide.id,(e.clientY-r.top)/r.height):null;};
    const pulisci=()=>scaletta.querySelectorAll('[data-destinazione]').forEach(b=>{delete b.dataset.destinazione;delete b.dataset.dropLabel;});
    bt.ondragstart=e=>{fineScrittura();trascinaSlide=pos.slide.id;e.dataTransfer.setData('application/x-studia-slide',JSON.stringify({documento:d.id,slide:pos.slide.id}));e.dataTransfer.effectAllowed='move';};
    bt.ondragover=e=>{if(!trascinaSlide)return;const o=destinazione(e);pulisci();if(!o){e.dataTransfer.dropEffect='none';return;}e.preventDefault();e.dataTransfer.dropEffect='move';bt.dataset.destinazione=o.tipo==='approfondisciSlide'?'dentro':o.dopo?'dopo':'prima';bt.dataset.dropLabel=o.tipo==='approfondisciSlide'?'Come approfondimento':o.dopo?'Dopo questa slide':'Prima di questa slide';};
    bt.ondragleave=e=>{if(!bt.contains(e.relatedTarget))pulisci();};
    bt.ondrop=e=>{if(!trascinaSlide)return;e.preventDefault();e.stopPropagation();const o=destinazione(e);trascinaSlide='';pulisci();if(o)azione(()=>modifica(o,{struttura:true,seleziona:()=>o.slideId}));};
    bt.ondragend=()=>{trascinaSlide='';pulisci();disegnaScaletta();};const voce=E('div',null,'presenta-mini-voce'),menu=b('Comandi della slide '+(pos.h+1)+(pos.v?'.'+pos.v:''),null,()=>{const r=menu.getBoundingClientRect();menuSlide(pos.slide.id,r.right,r.bottom);});menu.textContent='…';menu.classList.add('presenta-mini-menu');voce.append(bt,menu);scaletta.append(voce);osservaMini.observe(mini);
   }scalettaFirma=sig;
  }
  for(const bt of scaletta.querySelectorAll('button')){bt.disabled=occupato||D.bloccato; if(bt.dataset.slideId)bt.setAttribute('aria-pressed',String(bt.dataset.slideId===p?.slide.id));}
 }
 function menuSlide(id,x,y){
  scegliSlide(id);const p=posizione(),bar=E('div',null,'presenta-voci-menu');
  const voce=(nome,icona,fn,disabilitato=false)=>{const bt=testoBottone(nome,icona,()=>{menuAperto?.hidePopover();return fn();});bt.disabled=disabilitato;bar.append(bt);return bt;};
  voce('Nuova slide','plus',scegliModello);voce('Nuovo approfondimento','arrow-down',()=>aggiungi('aggiungiSlide','sotto'));voce('Duplica slide','copy',()=>aggiungi('duplicaSlide',p.v?'sotto':'destra'));
  if(p.h>0)voce('Rendi approfondimento della slide precedente','arrow-down',()=>op({tipo:'approfondisciSlide',destinazione:D.documento.stacks[p.h-1].slides[0].id},{struttura:true}));
  if(p.v>0)voce('Rendi slide principale','arrow-up',()=>op({tipo:'riordinaSlide',destinazione:p.stack.slides[0].id,dopo:true},{struttura:true}));
  const autonomo=voce('Sfondo autonomo','image',()=>op({tipo:'sfondoAutonomo',autonomo:!p.slide.backgroundIndependent},{struttura:true}),!D.documento.backgroundCommon);autonomo.setAttribute('aria-pressed',String(!!p.slide.backgroundIndependent));autonomo.title='Sgancia questa slide dallo sfondo comune per modificarla separatamente.';
  voce('Copia stile','copy',()=>{stileCopiato=M.stileSlide(posizione().slide,D.documento);});voce('Incolla stile','palette',()=>op({tipo:'incollaStile',stile:stileCopiato},{struttura:true}),!stileCopiato);voce('Sistema la slide','bacchetta',sistemaSlide);voce('Stato successivo animato','layers',()=>aggiungi('statoSuccessivo',p.v||p.stack.slides.length>1?'sotto':'destra'));
  if(p.slide.autoAnimate.enabled){
   const documento=D.documento.id,attuale=p.slide.autoAnimate.transition||'move';
   const transizione=campo('Tra gli stati',attuale,async(modo,input)=>{
    if(modo==='fade'){
     input.value=attuale;
     const runtime=await call({azione:'strumenti'});
     if(D.documento?.id!==documento||slideId!==id||!input.isConnected)return;
     if(!runtime.dissolvenzaStati){
      window.toast?.('Per usare Dissolvenza, salva e riavvia ZAINO.',false);
      return;
     }
     input.value=modo;
    }
    op({tipo:'transizioneStati',modo},{struttura:true});
    menuAperto?.hidePopover();
   },{opzioni:[['move','Movimento continuo'],['fade','Dissolvenza']]});
   bar.append(transizione);
  }
  voce('Sposta prima','chevron-up',()=>sposta(-1),p.v?p.v===1:p.h===0);voce('Sposta dopo','chevron-down',()=>sposta(1),p.v?p.v===p.stack.slides.length-1:p.h===D.documento.stacks.length-1);voce('Elimina slide','trash-2',()=>{if(confirm('Eliminare questa slide? Puoi ripristinarla con Annulla.'))op({tipo:'eliminaSlide'},{struttura:true});},M.posizioni(D.documento).length===1);popup('',bar,x,y);
 }
 function nascondiBubble(){bubble?.remove();bubble=null;bubbleRect=null;}
 function posizionaBubble(a){
  if(!bubble||!a)return;bubbleRect=a;const r=frame.getBoundingClientRect(),p=bubble.getBoundingClientRect(),k=r.width/frame.clientWidth; bubble.style.left=Math.max(8,Math.min(r.left+a.x*k,innerWidth-p.width-8))+'px';bubble.style.top=Math.max(8,Math.min(r.top+a.y*k-p.height-4,innerHeight-p.height-8))+'px';
 }
 // Il focus nel testo può scorrere il pannello dopo l’apertura del menu: la scrittura deve conservarlo.
 function aggiornaBubbleVista(){if(bubble?.classList.contains('presenta-navbar-bubble')){posizionaNavbarBubble();return;}if(scrittura&&bubble)posizionaBubble(bubbleRect||{x:8,y:bubble.offsetHeight+12});else nascondiBubble();}
 function comandiGruppo(){const box=E('div',null,'tbar presenta-bar');box.append(E('strong',gruppo.length+' oggetti'));
  for(const [modo,nome]of [['left','Allinea a sinistra'],['center','Allinea al centro'],['right','Allinea a destra'],['top','Allinea in alto'],['middle','Allinea a metà'],['bottom','Allinea in basso'],['distribuisci-x','Distribuisci in orizzontale'],['distribuisci-y','Distribuisci in verticale']]){const bt=b(nome,null,()=>op({tipo:'posizionaBlocchi',boxes:M.allinea(posizione().slide,gruppo,modo)},{struttura:true}));bt.disabled=modo.startsWith('distribuisci')&&gruppo.length<3;box.append(bt);}box.append(b('Duplica selezionati','copy',()=>comandoOggetto('duplica')),b('Elimina selezionati','trash-2',()=>comandoOggetto('elimina')));return box;
 }
 function fineScrittura(){if(!scrittura)return;scrittura=null;frame.contentWindow.postMessage({presenta:canale,tipo:'fineScrittura'},'*');nascondiBubble();firma='';}
 function formatoParole(patch){if(!scrittura)return false;frame.contentWindow.postMessage({presenta:canale,tipo:'formatoTesto',sessione:scrittura.sessione,patch},'*');return true;}
 function aggiornaFormatiParole(formati){
  if(!scrittura)return;scrittura.formati=formati;for(const scope of [bubble,campi,inputAperto?.popup]){if(!scope)continue;const font=scope.querySelector('[aria-label="Carattere delle parole"],[aria-label="Carattere"]'),size=scope.querySelector('[aria-label="Dimensione delle parole"],[aria-label="Dimensione testo"]');
   if(font){const id=formati.fontFamily&&M.fontVisibile(formati.fontFamily);font.dataset.valore=id||'';font.title=M.CARATTERI[id]?.nome||'Misto';font.setAttribute('aria-description',font.title);font.querySelector('.presenta-carattere-nome').textContent=font.title;font.style.fontFamily=M.CARATTERI[id]?.css||'';}
   const peso=scope.querySelector('[aria-label="Peso delle parole"],[aria-label="Peso del carattere"]');if(peso)aggiornaPesi(peso,formati.fontFamily,formati.fontWeight);
   const colore=scope.querySelector('[aria-label="Colore delle parole"],[aria-label="Nuovo colore del testo"]');
   if(colore){
    if(formati.color===null){colore.value='';colore.replaceChildren(E('span','Misto'));colore.title='Selezione con più colori';}
    else ZainoPalette.campione(colore,formati.color||coloreTesto(posizione().slide.blocks.find(b=>b.id===scrittura.blockId)));
   }
   if(size&&document.activeElement!==size)size.value=formati.fontSize??'';
   for(const [k,nome]of [['bold','Grassetto'],['italic','Corsivo'],['underline','Sottolineato']]){const bt=scope.querySelector('[aria-label="'+nome+' sulle parole"],[aria-label="'+nome+'"]');if(bt)bt.setAttribute('aria-pressed',formati[k]===null?'mixed':String(!!formati[k]));}
  }
 }
 function interlineaBlocco(block){
  const documento=D.documento.id,sid=slideId;
  return ZainoTipografia.scegliInterlinea('Interlinea',block.style?.lineHeight??(block.type==='title'?1.15:1.4),v=>azione(()=>{
   if(D.documento?.id!==documento||slideId!==sid||bloccoId!==block.id)return;
   const corrente=posizione().slide.blocks.find(b=>b.id===block.id);
   if(!corrente)return;
   const sessione=scrittura?.blockId===block.id?scrittura.sessione:null;
   daScrittura=sessione!=null;
   try{cambiaBlocco(block.id,{style:PresentaTesto.aggiornaStile(corrente.style,{lineHeight:v})});}finally{daScrittura=false;}
   if(sessione!=null){
    frame.contentWindow.postMessage({presenta:canale,tipo:'interlineaTesto',sessione,valore:v},'*');
    const altro=bubble?.querySelector('.tipo-interlinea select');if(altro){altro.value=String(v);ZainoTipografia.aggiornaScelta(altro);}
   }
   campiSlide();
  }));
 }
 function barraScrittura(){
  const bar=E('div',null,'tbar presenta-tipografia presenta-font-bubble'),block=posizione().slide.blocks.find(b=>b.id===scrittura.blockId);
  bar.append(sceltaCarattere('Carattere delle parole',block.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO,v=>formatoParole({fontFamily:v})),campo('Dimensione delle parole',block.style?.fontSize||(block.type==='title'?54:32),v=>formatoParole({fontSize:Number(v)}),{tipo:'number',min:12,max:160,unita:'px'}));
  bar.insertBefore(sceltaPeso('Peso delle parole',block.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO,PresentaTesto.peso(block.style,block.type==='title'?700:400),v=>formatoParole({fontWeight:v})),bar.children[1]);
  const formati=E('div',null,'tbar presenta-formati');bar.append(formati);
  for(const [k,nome,lettera]of [['bold','Grassetto sulle parole','G'],['italic','Corsivo sulle parole','C'],['underline','Sottolineato sulle parole','S']]){const bt=b(nome,null,()=>formatoParole({[k]:'toggle'}));bt.textContent=lettera;bt.dataset.formato=k;formati.append(bt);}
  bar.append(interlineaBlocco(block));
  bar.append(b('Collegamento delle parole','link',async()=>{const attuale=scrittura?.sessione,url=await askText('Indirizzo web (http o https). Vuoto per rimuoverlo.','');if(url!==null&&scrittura?.sessione===attuale)formatoParole({link:url.trim()||null});}));
  const colore=bottoneColore('Colore delle parole',coloreTesto(block),v=>{formatoParole({color:v});if(scrittura)campiSlide();});bar.append(colore,b('Colore automatico delle parole',null,()=>formatoParole({color:null})),b('Rimuovi formati delle parole','eraser',()=>formatoParole({bold:false,italic:false,underline:false,fontFamily:null,fontSize:null,fontWeight:null,color:null})),b('Termina scrittura','check',()=>{fineScrittura();campiSlide();disegna();}));
  bar.querySelector('[aria-label="Colore automatico delle parole"]').textContent='Auto';
  return bar;
 }
 function menuScrittura(){nascondiBubble();if(!scrittura)return;const r=frame.getBoundingClientRect();bubble=popup('presenta-bubble',barraScrittura(),r.left+8,r.top+8,true);}
 async function apriFonte(blocco){
  const documento=D.documento,z=corso,r=await call({azione:'fonte',documento,blockId:blocco.id},z);
  if(corso!==z||D.documento?.id!==documento.id)return;
  return window.citazioneZainoApri(r.rimando,null,{consultazione:true});
 }
 function apriNavbarBubble(){
  const blocco=posizione()?.slide.blocks.find(v=>v.id===bloccoId);if(blocco?.type!=='navbar')return;
  if(!bubble?.classList.contains('presenta-navbar-bubble')){nascondiBubble();bubble=E('div',null,'presenta-menu presenta-navbar-bubble');bubble.dataset.blockId=blocco.id;bubble.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();nascondiBubble();frame.focus({preventScroll:true});}});host.append(bubble);bubble.popover='manual';bubble.showPopover();}
  const corrente=()=>posizione()?.slide.blocks.find(v=>v.id===blocco.id),header=E('div',null,'tbar presenta-navbar-bubble-titolo');header.append(E('strong',navbarParte==='testo'?'Navbar · Testo':'Navbar · Forma'),E('span',null,'tbspazio'),b('Chiudi aspetto navbar','x',nascondiBubble));
  const tutti=b('Tutti i comandi',null,()=>{nascondiBubble();campiSlide();const dettagli=campi.querySelector('.presenta-aspetto');dettagli.open=true;dettagli.scrollIntoView({block:'nearest',behavior:'instant'});});
  bubble.replaceChildren(header,pannelloGraficaNavbar(blocco,corrente,null,null,{rapido:true}),tutti);posizionaNavbarBubble();
 }
 function posizionaNavbarBubble(){
  if(!bubble?.classList.contains('presenta-navbar-bubble'))return;
  const b=posizione()?.slide.blocks.find(v=>v.id===bloccoId);if(b?.type!=='navbar'){nascondiBubble();return;}
  const f=frame.getBoundingClientRect(),lim=corpo.getBoundingClientRect(),k=f.width/frame.clientWidth,o=navbarBersaglio?.blockId===b.id?navbarBersaglio:null,q=b.style?.box||M.iniziale(b),nav=o?{x:f.x+o.rect.x*k,y:f.y+o.rect.y*k,width:o.rect.width*k,height:o.rect.height*k}:{x:f.x+f.width*q.x/100,y:f.y+f.height*q.y/100,width:f.width*q.width/100,height:f.height*q.height/100};
  const a=o?.slideRect?{x:f.x+o.slideRect.x*k,y:f.y+o.slideRect.y*k,width:o.slideRect.width*k,height:o.slideRect.height*k}:f,x=Math.max(a.x,lim.x,8),y=Math.max(a.y,lim.y,8),right=Math.min(a.x+a.width,lim.right,innerWidth-8),bottom=Math.min(a.y+a.height,lim.bottom,innerHeight-8);
  const r=PresentaBarra.pannelloNavbar({x,y,width:Math.max(0,right-x),height:Math.max(0,bottom-y)},nav,{width:360,height:220});
  if(r){if(!bubble.hasAttribute('popover')){host.append(bubble);bubble.popover='manual';bubble.showPopover();}bubble.classList.remove('presenta-navbar-dock');Object.assign(bubble.style,{left:r.x+'px',top:r.y+'px',width:r.width+'px',maxHeight:r.height+'px'});}
  else{if(bubble.matches(':popover-open'))bubble.hidePopover();bubble.removeAttribute('popover');(frame.closest('.presenta-area-slide')||frame).after(bubble);bubble.classList.add('presenta-navbar-dock');Object.assign(bubble.style,{left:'',top:'',width:'',maxHeight:'240px'});}
 }
 function menuOggetto(o){
  if(scrittura){menuScrittura();posizionaBubble(o.rect);return;}nascondiBubble();if(!posizione()?.slide.blocks.some(b=>b.id===o.blockId))return;scegliBlocco(o.blockId);const bar=E('div',null,'tbar'),voce=(nome,icona,fn)=>bar.append(b(nome,icona,()=>{nascondiBubble();return fn();}));
  const blocco=posizione().slide.blocks.find(b=>b.id===o.blockId);
  if(blocco.type==='navbar'){if(o.rect)navbarBersaglio=o;navbarParte=o.parte||'forma';if(o.stato)statoColoriNavbar=o.stato;apriNavbarBubble();return;}
  if(['title','text','list'].includes(blocco.type)){
   const tipografia=E('div',null,'tbar presenta-tipografia presenta-font-bubble'),patch=(k,v)=>{const corrente=posizione().slide.blocks.find(b=>b.id===o.blockId);cambiaBlocco(o.blockId,{style:PresentaTesto.aggiornaStile(corrente.style,{[k]:v})});campiSlide();nascondiBubble();};
   tipografia.append(sceltaCarattere('Carattere dell’oggetto',blocco.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO,v=>patch('fontFamily',v)),campo('Dimensione dell’oggetto',blocco.style?.fontSize||(blocco.type==='title'?54:32),v=>patch('fontSize',Number(v)),{tipo:'number',min:12,max:160,unita:'px'}));tipografia.insertBefore(sceltaPeso('Peso dell’oggetto',blocco.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO,PresentaTesto.peso(blocco.style,blocco.type==='title'?700:400),v=>patch('fontWeight',v)),tipografia.children[1]);tipografia.append(interlineaBlocco(blocco));bar.append(tipografia);
  }
  if(PresentaFonti.rimando(blocco))voce('Apri fonte','external-link',()=>apriFonte(blocco));
  if(blocco.type==='drawing')voce(blocco.drawing?.drawably?'Modifica componente Drawably':blocco.drawing?.squig?'Modifica componente Squig':'Modifica disegno','pencil',()=>disegnoVettoriale(blocco));
  if(M.comune(blocco))voce(blocco.hidden?'Mostra su questa slide':'Nascondi su questa slide','eye',()=>op({tipo:'visibilitaComune',blockId:blocco.id,hidden:!blocco.hidden},{struttura:true}));
  if(blocco.type==='image')voce('Ritaglia immagine','scissors',()=>ritagliaImmagine(blocco.id));
  voce('Copia oggetto','copy',()=>comandoOggetto('copia'));voce('Incolla oggetto','plus',()=>comandoOggetto('incolla'));
  voce('Adatta riquadro al contenuto','maximize',()=>frame.contentWindow.postMessage({presenta:canale,tipo:'adatta',blockId:o.blockId},'*'));voce('Centra nella slide','move-horizontal',()=>posiziona('centro-centro'));voce('Duplica oggetto','copy',()=>{const d=op({tipo:'duplicaBlocco',blockId:o.blockId},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.at(-1).id);});voce('Porta avanti','chevron-up',()=>muoviBlocco(o.blockId,1));voce('Porta indietro','chevron-down',()=>muoviBlocco(o.blockId,-1));voce(M.comune(blocco)?'Rimuovi da tutte le slide':'Elimina oggetto','trash-2',()=>comandoOggetto('elimina'));
  const r=frame.getBoundingClientRect(),k=r.width/frame.clientWidth,a=o.rect;bubble=popup('presenta-bubble',bar,o.anchor?.x??r.left+(a?.x||8)*k,o.anchor?.y??r.top+(a?.y||0)*k-38,true);if(M.comune(blocco)){bar.querySelector('[aria-label="Duplica oggetto"]').disabled=true;bar.querySelector('[aria-label="Copia oggetto"]').disabled=true;}bar.querySelector('[aria-label="Incolla oggetto"]').disabled=appuntiOggetto?.documentId!==D.documento?.id;
 }
 // Gli stessi controlli passano nel popover: nessuna copia di valori o listener.
 function adattaBarra(row,{nome='Altri comandi di testo',griglia=false}={}){
  if(!row||row.closest('.navbar-impostazioni'))return;
  const nodi=[...row.children],abort=new AbortController(),eventi={signal:abort.signal};
  const altri=b(nome,null,()=>aperto()?chiudi(true):apri());altri.textContent='…';altri.classList.add('presenta-altri');altri.setAttribute('aria-haspopup','dialog');altri.setAttribute('aria-expanded','false');
  const pop=E('div',null,'popmenu presenta-menu '+(nome==='Altri comandi di testo'?'presenta-tipografia-popup':'presenta-controlli-popup')+' tbar-ctl');pop.popover='manual';pop.setAttribute('role','dialog');pop.setAttribute('aria-label',nome);
  pop.id='presenta-altri-'+crypto.randomUUID();altri.setAttribute('aria-controls',pop.id);row.append(altri,pop);
  const aperto=()=>pop.matches(':popover-open');
  function chiudi(focus=false){if(aperto())pop.hidePopover();altri.setAttribute('aria-expanded','false');if(focus&&altri.isConnected&&!altri.hidden)altri.focus();}
  function colloca(){if(!aperto())return;const r=altri.getBoundingClientRect(),p=pop.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(r.left,innerWidth-p.width-8))+'px';pop.style.top=Math.max(8,Math.min(r.bottom+4,innerHeight-p.height-8))+'px';}
  function apri(){pop.showPopover();altri.setAttribute('aria-expanded','true');colloca();pop.querySelector('button,input,select')?.focus();}
  let precedente=-1;
  function misura(){
   if(!row.isConnected)return;const spazio=row.clientWidth;if(!spazio||spazio===precedente)return;precedente=spazio;
   const focus=document.activeElement,eraAperto=aperto();
   for(const n of nodi)row.insertBefore(n,altri);
   altri.hidden=false;
   const gap=parseFloat(getComputedStyle(row).columnGap)||0,larghezzaAltri=altri.offsetWidth;
   let quanti;
   if(griglia){const g=PresentaBarra.griglia(nodi.length,spazio,gap,larghezzaAltri);quanti=g.visibili;row.style.gridTemplateColumns=(g.colonne?'repeat('+g.colonne+',minmax(0,1fr))':'')+(quanti<nodi.length?(g.colonne?' ':'')+larghezzaAltri+'px':'');altri.style.gridColumn=quanti<nodi.length?String(g.colonne+1):'';altri.style.gridRow='1 / span 2';}
   else{
    const conColore=row.nextElementSibling?.classList.contains('presenta-colori');
    const larghezze=nodi.map(n=>{
     if(!conColore)return n.offsetWidth;
     const css=getComputedStyle(n);
     return n.getBoundingClientRect().width+parseFloat(css.marginLeft)+parseFloat(css.marginRight);
    });
    if(conColore){
     // Anche i comandi che nello split finiranno in «Altri» contano per la larghezza a banco intero.
     const totale=larghezze.reduce((a,b)=>a+b,0)+Math.max(0,nodi.length-1)*gap;
     row.parentElement.style.setProperty('--larghezza-tipografia',Math.ceil(totale)+'px');
    }
    quanti=PresentaBarra.visibili(larghezze,spazio,gap,larghezzaAltri);
    if(nodi[quanti-1]?.classList.contains('tbsep'))quanti--;
   }

   for(const n of nodi.slice(quanti))pop.append(n);
   altri.hidden=quanti===nodi.length;
   if(altri.hidden)chiudi();else if(eraAperto)colloca();
   if(focus!==document.body&&row.contains(focus)){if(focus.closest('.presenta-tipografia-popup,.presenta-controlli-popup')&&!aperto())altri.focus();else focus.focus({preventScroll:true});}
  }
  document.addEventListener('pointerdown',e=>{if(aperto()&&!pop.contains(e.target)&&!altri.contains(e.target)&&!e.target.closest('.presenta-menu'))chiudi();},eventi);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&aperto()&&!document.querySelector('.presenta-menu[popover="auto"]:popover-open')&&!inputAperto){e.preventDefault();e.stopImmediatePropagation();chiudi(true);}}, {...eventi,capture:true});
  // Un clic sul foglio avviene nell’iframe e non propaga pointerdown al documento.
  window.addEventListener('blur',()=>{if(document.activeElement===frame)chiudi();},eventi);
  corpo.addEventListener('scroll',colloca,eventi);window.addEventListener('resize',colloca,eventi);
  const details=row.closest('details');details?.addEventListener('toggle',()=>{if(!details.open)chiudi();else{precedente=-1;misura();}},eventi);
  const osserva=new ResizeObserver(misura);osserva.observe(row);misura();
  const dispose=()=>{abort.abort();osserva.disconnect();chiudi();};barreAdattive.push(dispose);return dispose;
 }
 /* I campi dello Sfondo: nella scheda Sfondo e, in TUNING, nella sezione Sfondo accanto alle altre. */
 function campiSfondo(props,s){
   const fondo=M.sfondoSlide(D.documento,s),media=fondo.backgroundMedia,risorsa=media&&D.documento.assets[media.assetId];
   const gruppi=E('div',null,'presenta-sfondo-gruppi'),aspetto=E('div'),campi=E('div',null,'presenta-sfondo-riga');
   if(!window.ZainoTuningDemo?.sezioni)aspetto.append(E('strong','Sfondo','note-tabella-titoletto'));
   const colore=bottoneColore('Nuovo colore dello sfondo',M.coloreSfondo(D.documento,fondo),v=>op({tipo:'sfondoColore',background:v},{struttura:true}));
   const carta=b('Carta',null,()=>scegliCarta(carta));carta.classList.add('presenta-carta-campo','apre-menu');
   carta.textContent=M.CARTE[fondo.backgroundPattern]||'Carta';carta.title='Carta · '+(M.CARTE[fondo.backgroundPattern]||'Nessuna');
   carta.setAttribute('aria-haspopup','dialog');carta.setAttribute('aria-expanded','false');
   campi.append(colore,carta);aspetto.append(campi);gruppi.append(aspetto);
   if(!window.ZainoTuningDemo?.sezioni){
    const aggiungi=E('div'),fonti=E('div',null,'presenta-sfondo-riga');
    aggiungi.append(E('strong','Aggiungi da:','note-tabella-titoletto'),fonti);
    for(const [nome,icona,fn] of [['Album dello zaino','zaino',()=>scegliMateriale(null,true)],['Carica dal PC','pc',()=>importaFile(null,true)]]){
     const bt=b(nome,null,fn),segno=E('span',null,'presenta-fonte-'+icona);
     segno.setAttribute('aria-hidden','true');bt.replaceChildren(segno);bt.classList.add('presenta-fonte');fonti.append(bt);
    }
    gruppi.append(aggiungi);
   }
   const azioni=E('div',null,'presenta-sfondo-azioni'),barra=E('div',null,'presenta-sfondo-riga');
   if(!window.ZainoTuningDemo?.sezioni){
    const singola=testoBottone('Singola slide','square',()=>op({tipo:'sfondoSingola'},{struttura:true}));
    singola.title='Conserva questo sfondo solo sulla slide selezionata';
    const tutte=testoBottone('Tutte le slide','layers',()=>op({tipo:'sfondoTutte'},{struttura:true}));
    tutte.title='Applica questo sfondo a tutte le slide esistenti';
    barra.append(singola,tutte);
   }
   barra.append(b('Rimuovi sfondo dalla slide','trash-2',()=>op({tipo:'rimuoviSfondoSlide'},{struttura:true})));
   azioni.append(barra);gruppi.append(azioni);
   props.append(gruppi);
   if(fondo.backgroundCustom){
    const attuale=fondo.backgroundCustom,comandi=E('div',null,'tbar tbar-ctl presenta-bar presenta-sfondo-comandi');const nome=E('span',attuale.nome,'presenta-sfondo-nome');nome.title=attuale.nome;comandi.append(nome,campo('Visualizzazione sfondo',attuale.adatta,adatta=>op({tipo:'sfondoPersonale',sfondo:{...attuale,adatta}},{struttura:true}),{opzioni:[['cover','Riempi slide'],['contain','Mostra tutto']]}));comandi.querySelector('.presenta-campo>span').textContent='Adatta';props.append(comandi);
   }
   else if(media){
    const comandi=E('div',null,'tbar tbar-ctl presenta-bar presenta-sfondo-comandi'),nome=E('span',risorsa.source?.title|| (risorsa.mimeType==='image/gif'?'GIF animata':risorsa.kind==='video'?'Video':'Immagine'),'presenta-sfondo-nome');nome.title=nome.textContent;
    const aggiorna=patch=>op({tipo:'sfondoMedia',backgroundMedia:{...media,...patch}},{struttura:true}),fit=campo('Visualizzazione sfondo',media.fit,v=>aggiorna({fit:v}),{opzioni:[['cover','Riempi slide'],['contain','Mostra tutto']]});fit.firstElementChild.textContent='Adatta';fit.title='Riempi slide: copre tutto, ritagliando i bordi. Mostra tutto: mantiene visibile l’intero media.';comandi.append(nome,fit);
    if(risorsa.kind==='video'){
     const audio=testoBottone('Audio dello sfondo','volume-2',()=>aggiorna({muted:media.muted===false}));
     audio.lastElementChild.textContent='Audio';audio.setAttribute('aria-pressed',String(media.muted===false));
     comandi.append(audio,testoBottone('Modifica tratto video','scissors',()=>frammentoMedia(null)));
    }
    const prova=testoBottone('Prova sfondo','play',provaAnimazioni);prova.lastElementChild.textContent='Prova';/* a schermo «Prova»; nome accessibile e tooltip restano «Prova sfondo», come Audio e Ripeti accanto */comandi.append(prova);props.append(comandi);
   }
  /* «Carica sfondo…» di TUNING (18 novembre 2026): sta qui, non nella testata della finestra. */
  if(window.ZainoTuningDemo?.caricaSfondo){const c=testoBottone('Sfondi del vault…','image',()=>window.ZainoTuningDemo.caricaSfondo());c.classList.add('presenta-carica-sfondo');props.append(c);}
 }
 function campiSlide(){
  barreAdattive.forEach(f=>f());barreAdattive=[];
  const aperti=[...campi.querySelectorAll('details[open]')].map(e=>e.dataset.pannello),gruppiNavbar=[...campi.querySelectorAll('.presenta-navbar-gruppo')].map(e=>[e.dataset.pannello,e.open]);campi.replaceChildren();const p=posizione();if(!p)return;slideId=p.slide.id;const s=p.slide;if(!['@titolo','@disposizione','@stile','@righelli'].includes(bloccoId)&&!s.blocks.some(b=>b.id===bloccoId))bloccoId='';
  if(gruppo.length>1){campi.append(comandiGruppo());oggetti();return;}
  const block=s.blocks.find(b=>b.id===bloccoId),titolo=block?.type==='title'||bloccoId==='@titolo',props=E('div',null,'presenta-proprieta-foglio');props.dataset.voce=titolo?'titolo':bloccoId==='@stile'?'stile':bloccoId==='@disposizione'?'disposizione':bloccoId==='@righelli'?'righelli':block?.type||'sfondo';
  /* In TUNING (richiesta dell'utente del 18 novembre 2026) niente schede: le SEZIONI stanno affiancate coi loro
     titoletti — quella dell'oggetto cliccato nella slide (Titolo o Testo), poi Sfondo e Righelli, sempre. */
  if(window.ZainoTuningDemo?.sezioni){
   props.classList.add('presenta-sezioni');props.dataset.voce=titolo?'titolo':block?.type||'sfondo';
   const sezione=(nome,voce)=>{const x=E('section',null,'presenta-sezione-affiancata');x.dataset.voce=voce;x.append(E('strong',nome,'note-tabella-titoletto'));props.append(x);return x;};
   if(block){const x=sezione(nomiOggetti[block.type]||'Oggetto',block.type);bloccoCampi(block,x);}
   campiSfondo(sezione('Sfondo','sfondo'),s);sezione('Righelli','righelli').append(pannelloRighelli());
  }
  else if(block){const contenuto=E('section');bloccoCampi(block,contenuto);props.append(contenuto);}
  else if(bloccoId==='@righelli'){props.append(pannelloRighelli());}
  else if(bloccoId==='@stile'){props.append(stiliPronti());}
  else if(bloccoId==='@disposizione'){props.append(layoutPronti());}
  else campiSfondo(props,s);
  campi.append(props);for(const key of aperti){const el=campi.querySelector('details[data-pannello="'+key+'"]');if(el)el.open=true;}for(const [key,open]of gruppiNavbar){const el=campi.querySelector('[data-pannello="'+key+'"]');if(el)el.open=open;}adattaBarra(campi.querySelector('.presenta-tipografia'));adattaBarra(campi.querySelector('.presenta-navbar-controlli'),{nome:'Altri comandi della navbar'});adattaAspetto(campi);oggetti();
 }
 /* ---- STILE (richiesta dell'utente del 18 novembre 2026) ----------------------------------------------------------------
    Nella galleria solo gli stili della raccolta di TUNING, i preinstallati e quelli fatti dall'utente: via le tessere
    «Personale 1…6» (gli slot vuoti) e la matita che le modificava qui, via il campo del font (si sceglie in TESTO) e «Stili
    della community…». A sinistra restano «Applica a» e «Apri TUNING», dove gli stili si creano e si cambiano. */
 function stiliPronti(){
  const box=E('section',null,'presenta-stili-compatti tbar-ctl'),controlli=E('div',null,'presenta-stili-controlli'),galleria=E('div',null,'presenta-stili-galleria');galleria.setAttribute('role','group');galleria.setAttribute('aria-label','Stili della presentazione');
  const scelta=campo('Applica lo stile a',ambitoStile,v=>{ambitoStile=v;},{opzioni:[['slide','Questa slide'],['tutte','Tutte le slide']]});scelta.firstElementChild.textContent='Applica a';
  controlli.append(scelta,b('Apri TUNING',null,()=>ZainoTuning.apri('slide')));box.append(controlli,galleria);
  let raccolta=[];try{raccolta=ZainoRaccolta.elenco('slide');}catch(e){window.toast?.(e.message,false);}
  for(const r of raccolta){const t={...r.pacchetto.stile,nome:r.pacchetto.nome};
   const cella=E('div',null,'presenta-stile-tessera'),bt=b(t.nome,null,()=>op({tipo:'stilePresentazione',tema:t,community:true,tutte:ambitoStile==='tutte'},{struttura:true}));
   bt.classList.add('presenta-stile-pronto');const mini=campioneLayout();
   mini.style.background=t.sfondo;mini.style.color=t.colore;mini.style.fontFamily=M.CARATTERI[t.font].css;mini.querySelector('strong').style.color=t.accento;mini.querySelector('strong').style.fontSize=(t.titolo||54)/5+'px';mini.querySelector('.presenta-layout-testo').style.fontSize=(t.testo||32)/5+'px';
   bt.replaceChildren(mini,E('span',t.nome,'presenta-stile-nome'));bt.title=t.nome+' · applica font, dimensioni e colori. Puoi annullare.';cella.dataset.stileId=r.id;cella.append(bt);galleria.append(cella);
  }
  return box;
 }

 async function sistemaSlide(){
  fineScrittura();const d=D.documento,s=posizione().slide,boxes=M.sistema(s),proposta=M.applica(d,{tipo:'posizionaBlocchi',slideId:s.id,boxes}),prima=JSON.stringify({...d,revision:0}),z=corso;
  const r=await call({azione:'vista',documento:proposta});if(corso!==z||D.documento?.id!==d.id)return;
  /* La superficie è quella di tutte le finestre (.zaino-modale, interfaccia/finestra.css): la cornice comune
     delle finestre grandi, il titoletto in alto con Annulla e Applica di sola icona a destra (la veste di
     Squig e Drawably, 17 novembre 2026), la slide nel mezzo. ⚠️ La larghezza della slide si calcola
     dall'altezza che resta (la finestra meno la barra e i margini): con width:100% e basta, su una finestra
     bassa la slide usciva dal modale o si schiacciava. */
  const dialog=E('dialog',null,'zaino-modale zaino-modale-grande tbar-ctl presenta-sistema-dialog'),bar=E('div',null,'tbar'),anteprima=E('iframe',null,'presenta-sistema-anteprima'),canaleProva=crypto.randomUUID();anteprima.title='Proposta di disposizione';anteprima.setAttribute('sandbox','allow-scripts');anteprima.style.aspectRatio=d.settings.width+'/'+d.settings.height;anteprima.style.width='min(100%,calc((min(800px,90vh) - 120px) * '+(d.settings.width/d.settings.height).toFixed(4)+'))';anteprima.src=frame.src;
  const ascolta=e=>{if(e.source===anteprima.contentWindow&&e.data?.tipo==='presenta-caricato')anteprima.contentWindow.postMessage({presenta:canaleProva,tipo:'quadro',documento:r.documento,posizione:coordinate()},'*');};window.addEventListener('message',ascolta);
  const annulla=b('Annulla proposta','x',()=>dialog.close()),applica=b('Applica disposizione','check',()=>{if(corso!==z||JSON.stringify({...D.documento,revision:0})!==prima)throw Error('La presentazione è cambiata. Riapri la proposta.');op({tipo:'posizionaBlocchi',boxes},{struttura:true});dialog.close();});
  ZainoFinestra.barra({dentro:bar,titolo:'Sistema la slide',chiudi:annulla,conferma:applica});
  dialog.setAttribute('aria-label','Sistema la slide');dialog.append(bar,anteprima);document.body.append(dialog);dialog.addEventListener('close',()=>{window.removeEventListener('message',ascolta);dialog.remove();},{once:true});dialog.showModal();ZainoFinestra.fuoco(dialog);
 }
 function bloccoCampi(block,destinazione,inizio=null){
  const box=E('section',null,'presenta-blocco-editor');box.dataset.blockId=block.id;
  const patch=v=>cambiaBlocco(block.id,v),s=posizione().slide;
  const navbarTuning=block.type==='navbar'&&window.ZainoTuningDemo?.tipo==='navbar';
  if(navbarTuning)box.classList.add('navbar-impostazioni');
  if(block.type==='navbar'){
   const row=E('div',null,'presenta-navbar-controlli tbar-ctl'),tipo=campo('Tipo di navbar',block.variant,v=>{patch({variant:v});campiSlide();},{opzioni:Object.entries(M.NAVBAR)}),step=campo('Step della navbar',block.scope,v=>{patch({scope:v});campiSlide();},{opzioni:[['all','Tutte le slide'],['main','Solo principali']]});tipo.firstElementChild.textContent='Tipo';step.firstElementChild.textContent='Step';
   row.append(tipo,step,campo('Orientamento',block.orientation||'horizontal',v=>{const corrente=posizione().slide.blocks.find(b=>b.id===block.id),q=corrente.style?.box,ruota=q&&(v==='vertical'?q.width>q.height:q.height>q.width);patch({orientation:v,...(ruota?{style:{...corrente.style,box:v==='vertical'?{x:3,y:10,width:18,height:78}:{x:7,y:90,width:74,height:8}}}:{})});campiSlide();},{opzioni:[['horizontal','Orizzontale'],['vertical','Verticale']]}),campo('Zoom dello step attivo',block.activeZoom??1,v=>{patch({activeZoom:Number(v)});campiSlide();},{opzioni:[[1,'Disattivato'],[1.1,'Leggero · 110%'],[1.2,'Medio · 120%'],[1.3,'Marcato · 130%']]}));row.lastElementChild.firstElementChild.textContent='Zoom';box.append(navbarTuning?sezioneNavbar('Navigazione','navigazione',row):row);
  }
  else if(block.type==='page-number')box.append(E('p','Numerazione automatica: principali 1/12, approfondimenti 2a/12. Il totale conta le slide principali.','presenta-aiuto-comuni'));
  else if(block.type==='drawing')box.append(b(block.drawing?.drawably?'Modifica componente Drawably':block.drawing?.squig?'Modifica componente Squig':'Modifica disegno','pencil',()=>disegnoVettoriale(block)));
  else if(block.type==='shape')box.append(campo('Forma',block.shape,v=>patch({shape:v}),{opzioni:[['rectangle','Rettangolo'],['ellipse','Ellisse'],['arrow','Freccia']]}));
  else if(block.type==='table'){/* «Modifica», non «Modifica celle» (richiesta dell'utente, 18 novembre 2026): l'editor cambia tutta la tabella. Il nome accessibile dice che cosa. */inizio=testoBottone('Modifica','pencil',()=>modificaTabella(block.id));inizio.setAttribute('aria-label','Modifica la tabella');inizio.title='Modifica la tabella';inizio.classList.add('presenta-celle-comando');}
  else if(block.type==='math')box.append(campo('Formula · LaTeX',block.latex,v=>patch({latex:v}),{tipo:'textarea',maxLength:20000}));
  else if(block.type==='list')box.append(campo('Elenco · una voce per riga',block.items.map(i=>i.richText?PresentaTesto.piano(i.richText):i.markdown).join('\n'),v=>{
   const corrente=posizione().slide.blocks.find(b=>b.id===block.id);patch({items:v.split('\n').map((markdown,i)=>{const prima=corrente.items[i];return prima&&(prima.richText?PresentaTesto.piano(prima.richText):prima.markdown)===markdown?prima:{id:prima?.id||crypto.randomUUID(),markdown,...(prima?.richText?{richText:PresentaTesto.riscrivi(prima.richText,markdown)}:{})};})});
  },{tipo:'textarea',maxLength:100000,bloccoTesto:block}));
  else{
   if(block.type==='image'){
    const azioni=E('div',null,'tbar presenta-immagine-comandi'),campi=E('div',null,'presenta-immagine-campi');azioni.append(testoBottone('Carica immagine o video dal computer','plus',()=>importaFile()),testoBottone('Sostituisci immagine','image',()=>scegliMateriale(block.id)),testoBottone('Ritaglia immagine','scissors',()=>ritagliaImmagine(block.id)));azioni.firstElementChild.title=tooltipMedia();campi.append(campo('Descrizione dell’immagine',block.alt,v=>patch({alt:v}),{maxLength:2000}),campo('Didascalia',block.caption,v=>patch({caption:v}),{maxLength:10000}));box.append(azioni,campi);
   }else if(!['text','title'].includes(block.type))box.append(campo('Didascalia',block.caption,v=>patch({caption:v}),{maxLength:10000}));
  }
  if(['audio','video'].includes(block.type)){
   box.append(testoBottone('Scegli e prova il frammento','scissors',()=>frammentoMedia(block.id)));
   const intervallo=E('div',null,'presenta-proprieta');intervallo.title='In secondi. Lascia Fine vuoto per riprodurre fino alla fine del file.';
   for(const [k,nome]of [['start','Inizio (secondi)'],['end','Fine (secondi)']])intervallo.append(campo(nome,block[k],v=>patch({[k]:v===''?undefined:Number(v)}),{tipo:'number',min:0,max:604800,step:.1,unita:'s',opzionale:true}));
   box.append(intervallo,testoBottone('Usa media intero',null,()=>{patch({start:undefined,end:undefined});campiSlide();}));
  }
  if(M.comune(block)){const azioni=E('div',null,'tbar presenta-azioni-comuni');azioni.title='Posizione e aspetto si applicano a tutte le slide. La griglia dei contenuti riserva il loro spazio con un margine di sicurezza.';azioni.append(testoBottone(block.hidden?'Mostra su questa slide':'Nascondi su questa slide','eye',()=>op({tipo:'visibilitaComune',blockId:block.id,hidden:!block.hidden},{struttura:true})),E('span','Posizione e aspetto su tutte le slide.','presenta-aiuto-comuni'));box.append(azioni);}
  if(block.type==='drawing'){box.append(comandoPosizione(block),pannelloAspetto(block),animazioniOggetto(block));destinazione.append(box);return;}
  const stile=(k,v)=>{if(scrittura&&PresentaTesto.CHIAVI.includes(k)){formatoParole({[k]:v});return;}const corrente=posizione().slide.blocks.find(b=>b.id===block.id);patch({style:PresentaTesto.aggiornaStile(corrente.style,{[k]:v})});};
  const visibili=E('div',null,'presenta-proprieta tbar-ctl presenta-tipografia');
  visibili.append(sceltaCarattere('Carattere',block.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO,v=>{stile('fontFamily',v);campiSlide();}),campo('Dimensione testo',block.style?.fontSize||(block.type==='title'?54:32),v=>stile('fontSize',Number(v)),{tipo:'number',min:12,max:160,unita:'px'}),sceltaAllineamento('Allineamento del testo',block.style?.align||'left',false,v=>stile('align',v)),sceltaAllineamento('Posizione nel riquadro',block.style?.verticalAlign||'center',true,v=>stile('verticalAlign',v)));visibili.insertBefore(sceltaPeso('Peso del carattere',block.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO,PresentaTesto.peso(block.style,block.type==='title'?700:400),v=>{stile('fontWeight',v);if(!scrittura)campiSlide();}),visibili.children[1]);visibili.children[0].firstElementChild.textContent='Font';visibili.children[1].firstElementChild.textContent='Peso';visibili.children[2].firstElementChild.textContent='Dimensione';visibili.children[2].classList.add('presenta-dimensione');if(navbarTuning){
   box.append(sezioneNavbar('Testo','testo',visibili));
  }else box.append(visibili);
  const formati=E('div',null,'tbar presenta-bar presenta-formati');formati.setAttribute('role','group');formati.setAttribute('aria-label',block.type==='image'?'Formato della didascalia':scrittura?'Formato delle parole selezionate':'Formato dell’intero oggetto');
  for(const [k,nome,lettera]of [['bold','Grassetto','G'],['italic','Corsivo','C'],['underline','Sottolineato','S']]){const attivo=k==='bold'?PresentaTesto.peso(block.style,block.type==='title'?700:400)>=600:!!block.style?.[k],bt=b(nome,null,()=>{if(scrittura){formatoParole({[k]:'toggle'});return;}stile(k,!attivo);campiSlide();});bt.textContent=lettera;bt.style.fontWeight=k==='bold'?'700':'400';bt.style.fontStyle=k==='italic'?'italic':'normal';bt.style.textDecoration=k==='underline'?'underline':'none';bt.setAttribute('aria-pressed',String(attivo));bt.title=nome+(scrittura?' · parole selezionate':' · intero oggetto');formati.append(bt);}
  const interlinea=interlineaBlocco(block);visibili.insertBefore(formati,visibili.children[3]);visibili.append(interlinea,comandoPosizione(block));if(block.type!=='navbar')box.append(sceltaColore(block.type==='shape'?'Colore della forma':'Colore del testo',coloreTesto(block),v=>{if(formatoParole({color:v}))return;const corrente=posizione().slide.blocks.find(b=>b.id===block.id),style={...corrente.style};if(v)style.color=v;else delete style.color;patch({style});campiSlide();}));

  if(inizio)visibili.prepend(inizio);
  if(M.aspettoConsentito(block,D.documento.assets)){
   if(navbarTuning){
    const aspetto=pannelloAspetto(block);box.append(aspetto);
    const azioniComuni=box.querySelector('.presenta-azioni-comuni');
    if(azioniComuni)aspetto.querySelector('[data-gruppo=intera] .presenta-navbar-opzioni').append(azioniComuni);
   }
   else if(['title','text','table'].includes(block.type)){
    const controlli=pannelloAspetto(block).querySelector('.presenta-aspetto-campi');
    box.querySelector('.presenta-colori .presenta-bar').append(...controlli.children);
   }else box.append(aspettoOggetto(block));
  }
  box.append(animazioniOggetto(block));destinazione.append(box);
 }
 function aspettoOggetto(block){const dettagli=E('details',null,'presenta-aspetto'),summary=E('summary',null,'tbtn');UiIcone.imposta(summary,'chevron-right');summary.append(E('span','Aspetto'));dettagli.dataset.pannello='aspetto';dettagli.append(summary,pannelloAspetto(block));return dettagli;}
 function adattaAspetto(scope){for(const row of scope.querySelectorAll('.presenta-aspetto-campi')){if(row.closest('.presenta-navbar-grafica')&&!row.closest('.navbar-impostazioni'))row.style.maxWidth=(row.children.length*200-8)+'px';adattaBarra(row,{nome:'Altri controlli di aspetto',griglia:true});}for(const row of scope.querySelectorAll('.presenta-aspetto-azioni'))adattaBarra(row,{nome:'Altre azioni di aspetto'});}
 function pannelloAspetto(block){
  const box=E('div',null,'presenta-aspetto-controlli'),documento=D.documento.id,sid=slideId;
  const corrente=()=>D.documento?.id===documento&&slideId===sid?posizione().slide.blocks.find(b=>b.id===block.id):null;
  function patch(p){const b=corrente();if(!b)throw Error('La selezione è cambiata. Riapri Aspetto.');cambiaBlocco(b.id,{style:{...b.style,appearance:{...b.style?.appearance,...p}}});}
  const a=block.style?.appearance||{},campiAspetto=E('div',null,'presenta-aspetto-campi'),azioni=E('div',null,'tbar presenta-aspetto-azioni');
  campiAspetto.append(campo('Fusione',a.blend||'normal',v=>patch({blend:v}),{opzioni:Object.entries(M.FUSIONI)}));
  function cursore(key,label,min,max,base,step=1){const val=a[key]??base,field=campo(label,key==='opacity'?Math.round(val*100):val,v=>{const numero=Number(v);patch({[key]:key==='opacity'?numero/100:numero});},{tipo:'number',min,max,step});const simbolo=key==='blur'?'px':'%';
   if(block.type==='navbar'&&key==='opacity')field.firstElementChild.textContent='Opacità';
   field.append(ZainoCampi.misuraConUnita(field.querySelector('input'),simbolo));
   field.dataset.aspetto=key;campiAspetto.append(field);}
  cursore('opacity',block.type==='navbar'?'Opacità complessiva':'Opacità',0,100,1);
  if(M.filtriConsentiti(block)){
  const grigio=testoBottone('Bianco e nero',null,()=>{const v=corrente()?.style?.appearance?.grayscale===100?0:100;patch({grayscale:v});grigio.setAttribute('aria-pressed',String(v===100));const input=box.querySelector('[aria-label="Scala di grigi"]');input.value=v;});grigio.setAttribute('aria-pressed',String(a.grayscale===100));grigio.classList.add('presenta-bianco-nero');azioni.append(grigio,E('span',null,'tbsep'));
  for(const [key,label]of [['grayscale','Scala di grigi'],['sepia','Seppia'],['brightness','Luminosità'],['contrast','Contrasto'],['saturate','Saturazione'],['blur','Sfocatura']]){const [min,max,base]=M.FILTRI[key];cursore(key,label,min,max,base,key==='blur'?.5:1);}
  }
  if(block.type==='navbar')box.append(pannelloGraficaNavbar(block,corrente,campiAspetto,azioni));else box.append(campiAspetto,azioni);
  return box;
 }
 function sezioneNavbar(nome,key,contenuto){
  const sezione=E('fieldset',null,'presenta-navbar-gruppo');sezione.dataset.gruppo=key;
  sezione.append(E('legend',nome),contenuto);return sezione;
 }
 function pannelloGraficaNavbar(block,corrente,generali,azioni,{rapido=false}={}){
  const inTuning=!rapido&&window.ZainoTuningDemo?.tipo==='navbar';
  const nomiBrevi={activeTextColor:'Testo',text:'Testo',line:'Linea',border:'Bordo',activeBackground:'Sfondo',background:'Sfondo',separator:'Colore'};
  const box=E('div',null,'presenta-navbar-grafica'),g=M.graficaNavbar(block.style?.navbar),selezionato=statoColoriNavbar==='selected';
  function modificaGrafica(fn){const b=corrente();if(!b)throw Error('La selezione è cambiata. Riapri Aspetto.');const navbar=M.graficaNavbar(b.style?.navbar);fn(navbar);cambiaBlocco(b.id,{style:{...b.style,navbar}});}
  function patch(key,prop,value){modificaGrafica(g=>{if(prop)g[key][prop]=value;else if(key==='stepExtra'&&value===0)delete g.stepExtra;else g[key]=value;});}
  function aggiorna(focus){
   campiSlide();
   if(bubble?.classList.contains('presenta-navbar-bubble'))apriNavbarBubble();
   if(focus)(rapido?bubble:campi)?.querySelector('[aria-label="'+focus+'"]')?.focus({preventScroll:true});
  }
  function gruppo(nome,key,aiuto){if(rapido){const contenuto=E('div',null,'presenta-navbar-opzioni');box.append(contenuto);return contenuto;}if(inTuning){
    const contenuto=E('div',null,'presenta-navbar-opzioni'),titolo={colori:'Colori',dimensioni:block.variant==='progress'?'Linea':'Riquadri',separatori:'Separatori',intera:'Aspetto'}[key];
    box.append(sezioneNavbar(titolo,key,contenuto));return contenuto;
   }const d=E('details',null,'presenta-navbar-gruppo'),summary=E('summary',null,'tbtn'),contenuto=E('div',null,'presenta-navbar-opzioni');UiIcone.imposta(summary,'chevron-right');summary.append(E('span',nome));if(aiuto)summary.title=aiuto;d.dataset.pannello='navbar-'+key;d.open=key!=='separatori';d.append(summary,contenuto);box.append(d);return contenuto;}
  function numero(nome,key,prop,min,max,dopo){const val=prop?g[key][prop]:(g[key]??0),percento=prop==='opacity'||key.endsWith('Opacity'),field=campo(nome,percento?Math.round(val*100):val,v=>{patch(key,prop,Number(v)/(percento?100:1));dopo?.(Number(v));},{tipo:'number',min,max,step:1}),input=field.querySelector('input');
   if(inTuning){
    field.firstElementChild.textContent=percento?'Opacità':({markerSize:'Diametro',gap:'Distanza',stepExtra:'Estensione'})[key]||'Spessore';
   }
   field.append(ZainoCampi.misuraConUnita(input,percento?'%':'px'));
   if(key==='markerSize')field.title='Diametro minimo: i cerchi si allargano insieme quando serve spazio per il numero, senza mandarlo a capo.';
   return field;}
  function colore(parent,nome,key,prop='color',{opacita,senza,aiuto='Il colore segue il testo di questi step.'}={}){
   const row=E('div',null,'presenta-navbar-colore'),val=key==='text'?block.style?.color:prop?g[key][prop]:g[key],alpha=opacita?(opacita[1]?g[opacita[0]][opacita[1]]:g[opacita[0]]):1;
   const origine=g.independentColors||key==='text'?'Dalla slide':key==='activeBackground'?'Dal bordo':key==='activeTextColor'?'Da non selezionati':'Dal testo';
   const guida=g.independentColors?'Il colore automatico si adatta allo sfondo della slide.':aiuto;
   const etichetta=a=>a===0?(senza==='Senza bordo'?'Senza bordo':'Trasparente'):val?C.etichetta(val):origine;
   function scegli(v){
    menuAperto?.hidePopover();
    const b=corrente(),navbar=M.separaColoriNavbar(b.style||{}),style={...b.style,navbar};
    if(key==='text'){if(v)style.color=v;else delete style.color;}
    else{
     if(prop)navbar[key][prop]=v;else navbar[key]=v;
     if(opacita){const [k,p]=opacita;if((p?navbar[k][p]:navbar[k])===0){if(p)navbar[k][p]=1;else navbar[k]=1;}}
     if(senza==='Senza bordo'&&!navbar.border.width)navbar.border.width=1;
    }
    cambiaBlocco(b.id,{style});aggiorna();
   }
   const scelta=E('div',null,'presenta-campo presenta-colori'),campione=b(nome,null,()=>{
    // Il campione senza colore spegne bordo o riempimento tramite la loro opacità.
    const senzaFn=senza?()=>{menuAperto?.hidePopover();modificaGrafica(g=>{const [k,p]=opacita;if(p)g[k][p]=0;else g[k]=0;});aggiorna();}:null;
    const contenuto=E('div',null,'presenta-navbar-palette-contenuto');contenuto.append(ZainoPalette.contenuto({nome,valore:alpha===0?'none':val,nessuno:senza,onSelect:v=>v==='none'?senzaFn():scegli(v),prima:()=>menuAperto?.hidePopover()}));
    // La palette resta nello stesso riquadro libero: non deve coprire la navbar.
    if(rapido){const aperta=box.querySelector('.presenta-navbar-palette');aperta?.remove();if(!aperta){contenuto.classList.add('presenta-navbar-palette');row.after(contenuto);contenuto.scrollIntoView({block:'nearest'});}return;}
    const r=campione.getBoundingClientRect();popup('presenta-palette presenta-navbar-palette',contenuto,r.left,r.bottom+4);
   }),sw=E('i',null,'presenta-campione');sw.style.background=alpha===0?'transparent':val||'transparent';campione.classList.add('presenta-navbar-campione','zaino-colore');sw.classList.add('zaino-campione');campione.setAttribute('aria-haspopup',rapido?'true':'dialog');campione.title=nome+' · '+(val||guida);campione.replaceChildren(sw,E('span',etichetta(alpha)));scelta.append(E('span',inTuning?(nomiBrevi[key]||(block.variant==='progress'?'Linea':'Bordo')):nome),campione);row.append(scelta);
   if(opacita){const [k,p,label]=opacita,range=E('div',null,'presenta-navbar-opacita');range.append(numero(label,k,p,0,100,v=>{sw.style.background=v===0?'transparent':val||'transparent';campione.querySelector('span').textContent=etichetta(v);}));row.append(range);}parent.append(row);
  }
  const colori=gruppo('Colori degli step','colori'),stati=E('div',null,'tbar presenta-navbar-stati');stati.setAttribute('role','group');stati.setAttribute('aria-label','Aspetto degli step');
  for(const [key,nome]of [['normal','Non selezionati'],['selected','Selezionato']]){const bt=b(nome,null,()=>{statoColoriNavbar=key;aggiorna(nome);});bt.setAttribute('aria-pressed',String(statoColoriNavbar===key));if(stati.children.length)stati.append(E('span',null,'tbsep'));stati.append(bt);}colori.append(stati);
  if(!rapido||navbarParte==='testo')colore(colori,'Colore del testo',selezionato?'activeTextColor':'text',null,{aiuto:selezionato?'Il testo selezionato usa il colore del testo degli altri step.':'Il colore del testo si adatta allo sfondo della slide.'});
  if(!rapido||navbarParte!=='testo'){if(block.variant==='progress')colore(colori,'Colore della linea',selezionato?'activeGraphicColor':'line',selezionato?null:'color',{opacita:[selezionato?'activeLineOpacity':'line',selezionato?null:'opacity','Opacità della linea']});
  else{
   const forma=block.variant==='steps'?'cerchio':'scheda';colore(colori,'Bordo '+(forma==='cerchio'?'del cerchio':'della scheda'),selezionato?'activeGraphicColor':'border',selezionato?null:'color',{opacita:[selezionato?'activeBorderOpacity':'border',selezionato?null:'opacity','Opacità del bordo'],senza:'Senza bordo'});
   colore(colori,'Riempimento '+(forma==='cerchio'?'del cerchio':'della scheda'),selezionato?'activeBackground':'background','color',{opacita:[selezionato?'activeBackground':'background','opacity','Opacità del riempimento'],senza:'Riempimento trasparente',aiuto:selezionato?'Il riempimento usa il colore del bordo dello step selezionato.':'Il riempimento usa il colore del testo degli step non selezionati.'});
  }
  }if(rapido)return box;
  const dimensioni=gruppo('Dimensioni e distanze','dimensioni'),misure=E('div',null,'presenta-aspetto-campi');dimensioni.append(misure);if(block.variant!=='progress'){
   const tratto=campo('Tratto dei riquadri',g.tratto,v=>patch('tratto',null,v),{opzioni:[['regolare','Regolare'],['squig',inTuning?'Squig':'Squig · a mano']]});
   if(inTuning)tratto.firstElementChild.textContent='Tratto';
   misure.append(tratto);
  }
  if(block.variant==='steps')misure.append(numero('Diametro dei cerchi','markerSize',null,12,80));
  misure.append(numero(block.variant==='progress'?'Spessore della linea':'Spessore del bordo',block.variant==='progress'?'line':'border','width',0,16),numero('Distanza tra gli step','gap',null,0,32));
  const estensione=numero('Estensione dello step','stepExtra',null,0,960);
  estensione.title='Spazio aggiunto a ogni step lungo la direzione della navbar. Con 0 px si usa la misura automatica.';
  misure.append(estensione);
  const separatori=gruppo('Separatori tra gli step','separatori','Verticali nella navbar orizzontale, orizzontali nella navbar verticale.'),mostra=b('Mostra separatori',null,()=>{patch('separator','enabled',!g.separator.enabled);aggiorna('Mostra separatori');});mostra.setAttribute('aria-pressed',String(g.separator.enabled));separatori.append(mostra);
  if(inTuning||g.separator.enabled){
   const campiSeparatore=inTuning?E('fieldset',null,'presenta-separatore-campi'):separatori;
   if(inTuning){
    campiSeparatore.setAttribute('aria-label','Aspetto dei separatori');
    campiSeparatore.disabled=!g.separator.enabled;separatori.append(campiSeparatore);
   }
   colore(campiSeparatore,'Colore dei separatori','separator','color',{opacita:['separator','opacity','Opacità dei separatori'],aiuto:'Il colore segue il testo degli step non selezionati e resta uguale durante la navigazione.'});
   const row=E('div',null,'presenta-aspetto-campi');row.append(numero('Spessore dei separatori','separator','width',1,16));campiSeparatore.append(row);
  }
  const intera=gruppo('Intera navbar','intera');
  intera.append(b('Stili della community…',null,()=>{
   const b=corrente();if(!b)return;
   ZainoStiliUI.apri({tipo:'navbar',nome:'Stile navbar',stile:ZainoStili.navbar(b),destinazione:'Applica alla navbar comune di tutta la presentazione. Posizione e destinazioni dei passi restano quelle del documento.',
    valido:()=>!!corrente()&&bloccoId===b.id&&!D.bloccato,applica:p=>{const n=corrente();cambiaBlocco(n.id,ZainoStili.bloccoNavbar(n,p.stile));campiSlide();menuAperto?.hidePopover();}});
  }));
  if(inTuning){intera.prepend(generali);intera.append(azioni);}else intera.append(generali,separatori.parentElement,azioni);
  return box;
 }
 async function disegnoVettoriale(block){
  if(block?.drawing?.squig)return componenteSquig(block);
  if(block?.drawing?.drawably)return componenteSquig(block,'Drawably');
  fineScrittura();nascondiBubble();const documento=D.documento.id,sid=slideId;await LavagnaUI.carica();if(D.documento?.id!==documento||slideId!==sid)return;
  const dialog=E('dialog',null,'presenta-disegno-dialog zaino-modale zaino-modale-grande tbar-ctl'),bar=E('div',null,'tbar'),tela=E('div',null,'presenta-disegno-tela'),errore=E('output',null,'presenta-stato');dialog.setAttribute('aria-label','Disegno');errore.setAttribute('role','status');let disegno,busy=false;
  const annulla=b('Annulla disegno','x',()=>dialog.close()),salva=b(block?'Aggiorna disegno':'Inserisci disegno','check',async()=>{
   if(busy||!disegno?.api)return;busy=true;salva.disabled=true;try{
    if(D.documento?.id!==documento||slideId!==sid)throw Error('La presentazione è cambiata. Chiudi e riapri il disegno.');
    const scene=LimModello.scena({elements:disegno.api.getSceneElements(),appState:{},files:{}}).elements;
    if(!scene.length)throw Error('Disegna almeno un elemento prima di inserire.');
    const nonVettoriali=scene.some(e=>!['rectangle','diamond','ellipse','arrow','line','freedraw','text'].includes(e.type)||e.link);if(nonVettoriali)throw Error('Usa forme, frecce, testo o disegno libero senza collegamenti.');
    const svg=await LimEditor.exportToSvg({elements:scene,appState:{...disegno.api.getAppState(),exportBackground:false,exportWithDarkMode:false},files:{},exportPadding:8,exportEmbedScene:false,skipInliningFonts:true});
    // ponytail: font di sistema nel disegno; i font della slide restano nei normali oggetti di testo.
    function leggi(e){if(!M.vettori.TAG.includes(e.localName))return [];const attrs={};for(const a of e.attributes){const v=a.name==='font-family'?M.CARATTERI[M.FONT_PREDEFINITO].css:a.value;if(M.vettori.attributo(a.name,v))attrs[a.name]=v;}for(const k of e.style||[]){const v=e.style.getPropertyValue(k);if(M.vettori.attributo(k,v))attrs[k]=v;}const text=[...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('');return [{tag:e.localName,attrs,...(text?{text}:{}),children:[...e.children].flatMap(leggi)}];}
    const drawing={viewBox:svg.getAttribute('viewBox'),nodes:[...svg.children].flatMap(leggi),scene};if(!M.vettori.valida(drawing))throw Error('Il disegno supera i limiti supportati. Riduci il numero di elementi.');
    if(!dialog.open)return;if(D.documento?.id!==documento||slideId!==sid)throw Error('La presentazione è cambiata.');
    if(block)cambiaBlocco(block.id,{drawing});else{const d=op({tipo:'inserisciBlocco',block:{type:'drawing',slot:'body',drawing,style:{box:{x:15,y:25,width:70,height:60}}}},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.at(-1).id);}dialog.close();campiSlide();
   }catch(e){errore.textContent=e.message;}finally{busy=false;salva.disabled=false;}
  });salva.disabled=true;ZainoFinestra.barra({dentro:bar,titolo:'Disegno',chiudi:annulla,conferma:salva});dialog.append(bar,E('p','Forme e tratti restano vettoriali. Il testo del disegno viene reso in Atkinson Hyperlegible.','presenta-aiuto-comuni'),tela,errore);document.body.append(dialog);dialog.showModal();ZainoFinestra.fuoco(dialog);
  dialog.addEventListener('close',()=>{disegno?.smonta();dialog.remove();},{once:true});
  disegno=LavagnaUI.montaEditor(tela,bar,{data:{elements:block?.drawing.scene||[],appState:{viewBackgroundColor:'#fbfbfa',currentItemFontFamily:2,exportBackground:false},scrollToContent:true},ready:()=>{salva.disabled=false;},onChange:()=>{},link:()=>{}});
 }
 async function componenteSquig(block,libreria='Squig'){
  fineScrittura();nascondiBubble();const documento=D.documento.id,sid=slideId;
  const drawing=await window['Zaino'+libreria+'UI'].apri(block?.drawing);if(!drawing)return;
  if(D.documento?.id!==documento||slideId!==sid)throw Error('La presentazione è cambiata. Riapri Componenti '+libreria+'.');
  if(block)cambiaBlocco(block.id,{drawing});else{
   const [, ,larghezza,altezza]=drawing.viewBox.trim().split(/\s+/).map(Number),k=Math.min(1,D.documento.settings.width*.7/larghezza,D.documento.settings.height*.65/altezza);
   const width=larghezza*k/D.documento.settings.width*100,height=altezza*k/D.documento.settings.height*100;
   const d=op({tipo:'inserisciBlocco',block:{type:'drawing',slot:'body',drawing,style:{box:{x:(100-width)/2,y:(100-height)/2,width,height}}}},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.at(-1).id);
  }campiSlide();
 }
 function ordineAnimazioni(){return PresentaAnimazioni.normalizza(PresentaAnimazioni.sequenza(posizione().slide.animations).map(({indice,...a})=>a));}
 function animazioniOggetto(block){
  const A=PresentaAnimazioni,details=E('details',null,'presenta-animazioni'),contenuto=E('div',null,'presenta-animazioni-controlli'),lista=E('div',null,'presenta-animazioni-elenco'),azioni=ordineAnimazioni(),tempi=A.tempi(azioni);
  const apri=E('summary',null,'tbtn');UiIcone.imposta(apri,'chevron-right');apri.append(E('span','Animazioni'));details.dataset.pannello='oggetto';details.append(apri,contenuto);
  const toolbar=E('div',null,'tbar presenta-animazioni-toolbar');toolbar.append(testoBottone('Scegli un’animazione','plus',()=>galleriaAnimazioni(block)),testoBottone('Prova la slide','play',provaAnimazioni));contenuto.append(toolbar);
  if(!azioni.some(a=>a.targetId===block.id))contenuto.append(E('p','Nessuna animazione su questo oggetto. Scegli un effetto e guardalo prima di applicarlo.','presenta-animazioni-vuoto'));
  for(const [i,a]of azioni.entries()){
   if(a.targetId!==block.id)continue;
   const row=E('div',null,'presenta-azione'),aggiorna=patch=>{const copia=ordineAnimazioni();copia[i]={...copia[i],...patch};op({tipo:'animazioni',animations:copia},{struttura:true});};
   row.setAttribute('role','group');row.setAttribute('aria-label','Animazione '+(i+1)+' · '+A.effetti[a.effect].nome);
   const nome=testoBottone(A.effetti[a.effect].nome,'layers',()=>galleriaAnimazioni(block,i));nome.setAttribute('aria-label','Cambia animazione '+(i+1));nome.classList.add('presenta-effetto-scelto');nome.title=A.effetti[a.effect].descrizione;
   const avvio=campo('Avvio',a.start,v=>aggiorna({start:v}),{opzioni:i?[['click','Al clic'],['with','Insieme al precedente'],['after','Dopo il precedente']]:[['click','Al clic']]}),durata=campo('Durata (s)',A.durata(a),v=>aggiorna({duration:Number(v)}),{tipo:'number',min:.1,max:20,step:.1,unita:'s'}),attesa=campo('Attesa (s)',a.delay||0,v=>aggiorna({delay:Number(v)}),{tipo:'number',min:0,max:20,step:.1,unita:'s'});
   durata.firstElementChild.textContent='Durata';attesa.firstElementChild.textContent='Attesa';
   const prima=azioni[i-1],bersaglio=prima&&posizione().slide.blocks.find(b=>b.id===prima.targetId),nomeBersaglio=bersaglio?({title:'Titolo',text:'Testo',list:'Elenco',table:'Tabella',image:'Immagine',shape:'Forma',math:'Formula',audio:'Audio',video:'Video'}[bersaglio.type]):'Oggetto';avvio.title=i?'Precedente: '+A.effetti[prima.effect].nome+' · '+(bersaglio?.type==='title'?'Titolo':bersaglio?.type==='table'?'Tabella':bersaglio?.type==='image'?'Immagine':'Oggetto '+i):'Il primo effetto parte con il primo clic';attesa.title='Pausa prima di questo effetto, in secondi';durata.title='Tempo totale dell’effetto, inclusa la comparsa in sequenza';
   const etichetta=E('div',null,'presenta-effetto-nome');etichetta.append(E('span','Clic '+a.step+' · effetto '+(i+1)),nome);row.append(etichetta,avvio,durata,attesa);
   if(A.effetti[a.effect].gruppo==='Sequenza'){
    const ordine=campo('Ordine',a.sequenceOrder||'forward',v=>aggiorna({sequenceOrder:v}),{opzioni:[['forward','Dall’inizio'],['reverse','Dalla fine']]}),sovrapposizione=campo('Sovrapposizione',a.sequenceOverlap??'',v=>aggiorna({sequenceOverlap:v===''?undefined:Number(v)}),{opzioni:[['','Automatica'],[0,'0% · uno dopo l’altro'],[25,'25%'],[50,'50%'],[75,'75%'],[100,'100% · insieme']]});
    ordine.title='Ordine di comparsa di lettere, parole, righe o elementi';sovrapposizione.title='Quanto le dissolvenze si sovrappongono. La durata totale resta quella impostata.';ordine.classList.add('presenta-sequenza-campo');sovrapposizione.classList.add('presenta-sequenza-campo');row.append(ordine,sovrapposizione);
   }
   if(a.effect.startsWith('path-'))row.append(campo('Distanza',a.distance||80,v=>aggiorna({distance:Number(v)}),{opzioni:[[40,'Breve'],[80,'Media'],[160,'Ampia']]}));
   const comandi=E('div',null,'tbar');for(const [delta,label,icon]of [[-1,'Prima','chevron-up'],[1,'Dopo','chevron-down']]){const bt=b('Sposta effetto '+(i+1)+' '+label.toLowerCase(),icon,()=>{const copia=ordineAnimazioni();[copia[i],copia[i+delta]]=[copia[i+delta],copia[i]];op({tipo:'animazioni',animations:copia},{struttura:true});});bt.disabled=i+delta<0||i+delta>=azioni.length;bt.dataset.vuoto=String(bt.disabled);comandi.append(bt);}comandi.append(b('Rimuovi effetto '+(i+1),'trash-2',()=>op({tipo:'animazioni',animations:ordineAnimazioni().filter((_,n)=>n!==i)},{struttura:true})));row.append(comandi);lista.append(row);
   const testo=E('p',a.start==='click'?'Parte al clic '+a.step+'.':(a.start==='with'?'Insieme a':'Dopo')+' «'+A.effetti[prima.effect].nome+'» ('+nomeBersaglio+', effetto '+i+') · clic '+a.step+'.','presenta-tempo-effetto');testo.title='Inizio '+tempi[i].inizio.toFixed(1)+' s · fine '+tempi[i].fine.toFixed(1)+' s dal clic';lista.append(testo);
  }
  contenuto.append(lista);return details;
 }
 function campioneAnimazione(id){
  const box=E('div',null,'presenta-campione-animazione'),oggetto=E('div',null,'presenta-demo-oggetto');box.setAttribute('aria-hidden','true');box.append(oggetto);
  if(id.startsWith('table-'))oggetto.innerHTML='<table><tr><th>Pianeta</th><th>Lune</th></tr><tr><td>Terra</td><td>1</td></tr><tr><td>Marte</td><td>2</td></tr></table>';
  else if(id==='list-items')oggetto.innerHTML='<ul><li>Osserva</li><li>Confronta</li><li>Spiega</li></ul>';
  else if(id==='draw')oggetto.innerHTML='<svg class="presenta-forma" viewBox="0 0 100 60" fill="currentColor"><path d="M5 23H65V5L95 30L65 55V37H5Z"/></svg>';
  else if(id.startsWith('path-')){oggetto.innerHTML='<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17" fill="currentColor"/><ellipse cx="24" cy="24" rx="23" ry="7" fill="none" stroke="currentColor" stroke-width="2"/></svg>';oggetto.classList.add('presenta-demo-pianeta');}
  else oggetto.innerHTML='<span class="presenta-testo">La Terra<br>gira intorno al Sole</span>';
  return {box,oggetto};
 }
 async function galleriaAnimazioni(block,indice=null){
  const A=PresentaAnimazioni,documento=D.documento.id,sid=slideId,dialog=E('dialog',null,'presenta-galleria-animazioni zaino-modale tbar-ctl'),bar=E('div',null,'tbar'),filtri=E('div',null,'tbar presenta-filtri-animazioni'),griglia=E('div',null,'presenta-galleria-effetti'),footer=E('div',null,'presenta-galleria-footer'),descrizione=E('p'),esempio=E('div',null,'presenta-esempio-grande');
  const runtime=await call({azione:'strumenti'}),supportati=Array.isArray(runtime.effetti)?runtime.effetti:[];if(D.documento?.id!==documento||slideId!==sid)return;
  let scelto=indice===null?'fade-in':ordineAnimazioni()[indice].effect,riproduzione=null,riproduzioneEl=null,campione=null,categoria='Tutti';
  dialog.setAttribute('aria-label','Galleria delle animazioni');
  function ferma(el){if(el&&el!==riproduzioneEl)return;riproduzione?.revert();riproduzione=null;riproduzioneEl=null;}
  function riproduci(id,el){ferma();riproduzioneEl=el;riproduzione=PresentaAnimazioniDOM.esegui(el,{effect:id,distance:28},{ridotto:matchMedia('(prefers-reduced-motion: reduce)').matches||D.documento.settings.reducedMotion});}
  function seleziona(id){ferma();scelto=id;const e=A.effetti[id];campione=campioneAnimazione(id);esempio.replaceChildren(campione.box);descrizione.textContent=e.descrizione+(A.disponibile(id,block.type)?'':' Scegli '+(e.tipi.includes('shape')?'una forma':e.tipi.includes('table')?'una tabella':e.tipi.includes('list')&&e.tipi.length===1?'un elenco':'un titolo o un testo')+' per applicare questo effetto.');if(A.disponibile(id,block.type)&&!A.disponibile(id,block.type,supportati))descrizione.textContent+=' Riavvia ZAINO per usare questo effetto.';applica.disabled=!A.disponibile(id,block.type,supportati);for(const b of griglia.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.effetto===id));riproduci(id,campione.oggetto);}
  function disegna(){griglia.replaceChildren();for(const e of A.catalogo){if(categoria!=='Tutti'&&e.gruppo!==categoria)continue;const c=campioneAnimazione(e.id),bt=b(e.nome,null,()=>seleziona(e.id));bt.dataset.effetto=e.id;bt.classList.add('presenta-effetto-card');bt.setAttribute('aria-pressed',String(e.id===scelto));bt.title=e.descrizione;bt.replaceChildren(c.box,E('span',e.nome));if(!A.disponibile(e.id,block.type))bt.append(E('small','Per '+(e.tipi.includes('shape')?'forme':e.tipi.includes('table')?'tabelle':e.tipi.length===1?'elenchi':'testi')));if(A.disponibile(e.id,block.type)&&!A.disponibile(e.id,block.type,supportati))bt.append(E('small','Richiede riavvio'));bt.addEventListener('pointerenter',()=>riproduci(e.id,c.oggetto));bt.addEventListener('focus',()=>riproduci(e.id,c.oggetto));bt.addEventListener('pointerleave',()=>ferma(c.oggetto));griglia.append(bt);}}
  for(const gruppo of ['Tutti',...new Set(A.catalogo.map(e=>e.gruppo))]){const bt=b(gruppo,null,()=>{categoria=gruppo;ferma();for(const e of filtri.children)e.setAttribute('aria-pressed',String(e===bt));disegna();});bt.setAttribute('aria-pressed',String(gruppo===categoria));filtri.append(bt);}
  const applica=b(indice===null?'Applica all’oggetto':'Sostituisci effetto','check',()=>{if(D.documento?.id!==documento||slideId!==sid||!posizione().slide.blocks.some(b=>b.id===block.id))throw Error('La slide è cambiata. Riapri la galleria.');if(!A.disponibile(scelto,block.type,supportati))throw Error('Riavvia ZAINO per usare questo effetto.');const azioni=ordineAnimazioni(),a={targetId:block.id,effect:scelto,duration:A.effetti[scelto].durata,start:'click',step:Math.max(0,...azioni.map(a=>a.step))+1};if(indice===null)azioni.push(a);else azioni[indice]={...azioni[indice],effect:scelto,duration:a.duration};op({tipo:'animazioni',animations:azioni},{struttura:true});dialog.close();});
  /* La veste di tutte le finestre (interfaccia/finestra.js, 18 novembre 2026): in alto a destra la x e la spunta (Applica);
     «Rivedi esempio» resta in fondo, accanto all'esempio. */
  ZainoFinestra.barra({dentro:bar,titolo:'Scegli un’animazione',chiudi:b('Chiudi galleria','x',()=>dialog.close()),conferma:applica});const azioni=E('div',null,'tbar');azioni.append(testoBottone('Rivedi esempio','play',()=>riproduci(scelto,campione.oggetto)));footer.append(esempio,descrizione,azioni);dialog.append(bar,filtri);if(A.catalogo.some(e=>!supportati.includes(e.id))){const avviso=E('p','ZAINO è stato aggiornato: salva le modifiche, poi chiudi e riapri l’app per attivare tutti gli effetti.','presenta-runtime-avviso');avviso.setAttribute('role','status');dialog.append(avviso);}dialog.append(griglia,footer);document.body.append(dialog);dialog.addEventListener('close',()=>{ferma();dialog.remove();},{once:true});dialog.showModal();ZainoFinestra.fuoco(dialog);disegna();seleziona(scelto);
 }
 async function provaAnimazioni(){
  fineScrittura();const d=D.documento,p=coordinate(),r=await call({azione:'vista',documento:d});if(D.documento?.id!==d.id)return;
  const dialog=E('dialog',null,'presenta-materiali presenta-prova-animazioni zaino-modale tbar-ctl'),bar=E('div',null,'tbar'),preview=E('iframe'),canaleProva=crypto.randomUUID();dialog.setAttribute('aria-label','Prova le animazioni della slide');dialog.dataset.pronto='false';preview.title='Anteprima delle animazioni';preview.setAttribute('sandbox','allow-scripts');preview.allow='autoplay';preview.style.aspectRatio=d.settings.width+'/'+d.settings.height;preview.src=frame.src;
  const invia=o=>preview.contentWindow.postMessage({presenta:canaleProva,...o},'*');const rinizia=()=>invia({tipo:'vai',posizione:{...p,fragmentIndex:-1}});
  // La veste di tutte le finestre (interfaccia/finestra.js): i comandi della prova a destra, poi la sola x (nessuna conferma).
  const statoProva=E('output','Caricamento della slide…','presenta-stato');statoProva.setAttribute('role','status');
  ZainoFinestra.barra({dentro:bar,titolo:'Prova la slide',destra:[statoProva,testoBottone('Ricomincia','undo-2',rinizia),testoBottone('Indietro','chevron-left',()=>invia({tipo:'passoAnimazione',indietro:true})),testoBottone('Avanti','chevron-right',()=>invia({tipo:'passoAnimazione'}))],chiudi:b('Chiudi prova','x',()=>dialog.close())});
  const controlli=[...bar.querySelectorAll('button')].slice(0,-1);controlli.forEach(b=>b.disabled=true);
  const ascolta=e=>{if(e.source!==preview.contentWindow)return;if(e.data?.tipo==='presenta-caricato')invia({tipo:'quadro',documento:r.documento,posizione:{...p,fragmentIndex:-1},provaAnimazioni:true});if(e.data?.presenta!==canaleProva)return;if(e.data.tipo==='pronto'){dialog.dataset.pronto='true';controlli.forEach(b=>b.disabled=false);statoProva.textContent='Usa Avanti e Indietro per provare i clic.';}if(e.data.tipo==='errore')statoProva.textContent=e.data.error;};window.addEventListener('message',ascolta);dialog.append(bar,preview);document.body.append(dialog);dialog.addEventListener('close',()=>{window.removeEventListener('message',ascolta);dialog.remove();},{once:true});dialog.showModal();ZainoFinestra.fuoco(dialog);
 }

 /* L'editor delle tabelle è quello di APPUNTI (appunti/tabelle-ui.js), lo STESSO dialogo con TUTTE le sue
    impostazioni: il blocco conserva la tabella nel formato degli appunti (AppuntiTabelle.daBlocco /
    aBlocco) e la slide la disegna con lo stesso modulo. ⚠️ Una sola operazione `blocco` con celle, stile
    e tabella insieme: la modifica resta UN passo di annulla/ripeti. Si passa il blocco INTERO e non una
    toppa a `cambiaBlocco`, perché una toppa non sa togliere il campo `tabella` quando non serve più.
    Ciò che l'editor non tocca (riquadro, aspetto) torna com'era: test/tabelle-presenta.js. */
 function modificaTabella(id){
  if(typeof AppuntiTabelleUI==='undefined')throw Error('Le tabelle si modificano dall’editor di PRESENTA nell’app.');
  const T=AppuntiTabelle,documentoId=D.documento.id,sid=posizione().slide.id,blocco=posizione().slide.blocks.find(b=>b.id===id),fondo=M.sfondoSlide(D.documento,posizione().slide).background||'#ffffff';
  AppuntiTabelleUI.editor({tabella:T.daBlocco(blocco,M.CARATTERI),nome:'Modifica tabella nella slide',classe:'presenta-tabella-dialog',supporta:T.SUPPORTO_PRESENTA,limiti:T.LIMITI_PRESENTA,
   fontBase:()=>blocco.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO,dimensione:{base:32,min:12,max:160,unita:'px'},altezza:T.MISURA_PX,fondo,colore:M.contrasto(fondo),
   valido:()=>D.documento?.id===documentoId&&posizione()?.slide.id===sid,
   applica:t=>{if(D.documento?.id!==documentoId||posizione()?.slide.id!==sid||!posizione().slide.blocks.some(b=>b.id===id))throw Error('La slide è cambiata. Riapri la tabella.');op({tipo:'blocco',blockId:id,block:T.aBlocco(t,blocco,M.CARATTERI)});campiSlide();}});
 }
 async function frammentoMedia(id){
  fineScrittura();const d=D.documento,s=posizione().slide,bg=!id&&M.sfondoSlide(d,s).backgroundMedia,block=bg?{type:'video',assetId:bg.assetId,...bg.clip}:s.blocks.find(b=>b.id===id),z=corso,r=await call({azione:'vista',documento:d});if(corso!==z||D.documento?.id!==d.id)return;
  const dom=new DOMParser().parseFromString(r.documento.html,'text/html'),src=bg?(M.sfondoCondiviso(d,s)?dom.querySelector('.presenta-sfondo-template')?.content.querySelector('video')?.getAttribute('src'):[...dom.querySelectorAll('[data-background-video]')].find(el=>el.getAttribute('data-background-video')?.endsWith('/'+d.assets[bg.assetId].path))?.getAttribute('data-background-video')):dom.querySelector('[data-block-id="'+id+'"] '+block.type)?.getAttribute('src')?.split('#')[0];if(!src)throw Error('Media non disponibile.');
  const dialog=E('dialog',null,'presenta-materiali presenta-clip-dialog zaino-modale tbar-ctl'),bar=E('div',null,'tbar'),vista=E('iframe',null,'presenta-clip-anteprima'),controlli=E('div',null,'presenta-clip-controlli'),stato=E('output',null,'presenta-stato'),token=crypto.randomUUID();let durata=0;
  const invia=o=>vista.contentWindow.postMessage({presenta:token,...o},'*');vista.setAttribute('sandbox','allow-scripts');vista.title='Anteprima del frammento';vista.src=frame.src;
  if(bg){
   let tratto=bg.clip||null;
   const salva=bottoneIcona('Applica tratto video','check',()=>{
    if(D.documento?.id!==d.id||corso!==z||posizione()?.slide.id!==s.id)throw Error('La slide è cambiata.');
    const attuale=M.sfondoSlide(D.documento,posizione().slide).backgroundMedia;
    if(attuale?.assetId!==bg.assetId)throw Error('Lo sfondo è cambiato.');
    if(tratto)op({tipo:'sfondoMedia',backgroundMedia:{...attuale,clip:tratto,loop:tratto.mode!=='once'}},{struttura:true});
    dialog.close();
   });salva.disabled=true;
   const ricevi=e=>{
    if(e.source!==vista.contentWindow)return;
    if(e.data?.tipo==='presenta-caricato'){invia({tipo:'apriClip',src,mediaType:'video'});return;}
    if(e.data?.presenta!==token)return;
    if(e.data.tipo==='errore'){stato.textContent=e.data.error;return;}
    if(e.data.tipo!=='durataClip'||!Number.isFinite(e.data.duration)||e.data.duration<=0)return;
    const modifica=v=>{tratto=v;invia({tipo:'intervalloClip',...v,clip:v});};
    const iniziale=tratto||{start:0,end:e.data.duration,rate:1,mode:bg.loop===false?'once':'loop'};
    controlli.replaceChildren(regolazioniVideo(e.data.duration,iniziale,modifica),
     testoBottone('Prova il tratto','play',()=>invia({tipo:'riproduciClip'})),testoBottone('Pausa','pause',()=>invia({tipo:'pausaClip'})));
    invia({tipo:'intervalloClip',...iniziale,clip:iniziale});salva.disabled=false;
   };
   window.addEventListener('message',ricevi);ZainoFinestra.barra({dentro:bar,titolo:'Tratto video',chiudi:bottoneIcona('Chiudi tratto video','x',()=>dialog.close()),conferma:salva});
   dialog.append(bar,vista,controlli,stato);document.body.append(dialog);
   dialog.addEventListener('close',()=>{window.removeEventListener('message',ricevi);dialog.remove();},{once:true});dialog.showModal();ZainoFinestra.fuoco(dialog);return;
  }
  const inizio=campo('Inizio del frammento',block.start||0,()=>aggiorna(),{tipo:'range',min:0,max:1,step:.1}),fine=campo('Fine del frammento',block.end||1,()=>aggiorna(),{tipo:'range',min:0,max:1,step:.1});
  const a=inizio.querySelector('input'),b=fine.querySelector('input');a.disabled=b.disabled=true;
  function aggiorna(){if(!durata)return;const start=Number(a.value),end=Number(b.value);applica.disabled=!(start<end);stato.textContent=start.toFixed(1)+' s → '+end.toFixed(1)+' s · durata '+Math.max(0,end-start).toFixed(1)+' s';if(start<end)invia({tipo:'intervalloClip',start,end});}
  const applica=bottoneIcona('Applica frammento','check',()=>{if(!durata||Number(a.value)>=Number(b.value))throw Error('L’inizio deve precedere la fine.');if(corso!==z||D.documento?.id!==d.id||posizione()?.slide.id!==s.id||posizione().slide.blocks.find(b=>b.id===id)?.assetId!==block.assetId)throw Error('Il media è cambiato. Riapri il frammento.');cambiaBlocco(id,{start:Number(a.value),end:Number(b.value)});campiSlide();dialog.close();});applica.disabled=true;
  ZainoFinestra.barra({dentro:bar,titolo:'Frammento '+(block.type==='audio'?'audio':'video'),chiudi:bottoneIcona('Annulla frammento','x',()=>dialog.close()),conferma:applica});
  controlli.append(inizio,fine,stato,testoBottone('Prova il frammento','play',()=>invia({tipo:'riproduciClip'})),testoBottone('Pausa frammento','pause',()=>invia({tipo:'pausaClip'})));
  const ascolta=e=>{if(e.source!==vista.contentWindow)return;if(e.data?.tipo==='presenta-caricato'){invia({tipo:'apriClip',src,mediaType:block.type});return;}if(e.data?.presenta!==token)return;if(e.data.tipo==='durataClip'){durata=e.data.duration;if(!Number.isFinite(durata)||durata<=0||durata>604800){stato.textContent='Durata non disponibile per questo media.';return;}a.max=b.max=String(durata);a.value=Math.min(block.start||0,Math.max(0,durata-.1));b.value=Math.min(block.end||durata,durata);a.disabled=b.disabled=false;aggiorna();}if(e.data.tipo==='errore')stato.textContent=e.data.error;};
  window.addEventListener('message',ascolta);dialog.append(bar,vista,controlli);document.body.append(dialog);dialog.addEventListener('close',()=>{window.removeEventListener('message',ascolta);dialog.remove();},{once:true});dialog.showModal();ZainoFinestra.fuoco(dialog);
 }
 async function ritagliaImmagine(id){
  const d=D.documento,s=posizione().slide,b=s.blocks.find(b=>b.id===id);if(!b||!quadro)return;
  const zaino=corso,r=await call({azione:'immagineRitaglio',documento:d,blockId:id});if(corso!==zaino||D.documento?.id!==d.id||posizione()?.slide.id!==s.id)return;const src=r.immagine;
  const dialog=E('dialog',null,'presenta-materiali presenta-ritaglio-dialog zaino-modale tbar-ctl'),bar=E('div',null,'tbar'),area=E('div',null,'presenta-ritaglio-editor'),img=E('img'),crop=E('div',null,'presenta-area-ritaglio'),comandi=E('div',null,'tbar presenta-bar'),stato=E('p',null,'presenta-aiuto');
  let valore=null,gesto=null;stato.setAttribute('role','status');img.alt=b.alt||'Immagine da ritagliare';img.draggable=false;crop.tabIndex=0;crop.setAttribute('role','group');crop.setAttribute('aria-label','Area del ritaglio');crop.title='Trascina i bordi per cambiare proporzioni. Le frecce spostano il ritaglio; Alt e frecce lo ridimensionano.';
  const disegna=()=>{if(!valore)return;Object.assign(crop.style,{left:valore.x+'%',top:valore.y+'%',width:valore.width+'%',height:valore.height+'%'});stato.textContent='Ritaglio: '+Math.round(valore.width)+'% × '+Math.round(valore.height)+'% dell’immagine originale.';};
  const applica=(c)=>{const corrente=D.documento;if(corrente?.id!==d.id||posizione()?.slide.id!==s.id||!posizione().slide.blocks.some(x=>x.id===id))throw Error('La slide è cambiata. Riapri il ritaglio.');const attuale=posizione().slide.blocks.find(x=>x.id===id);if(attuale.assetId!==b.assetId)throw Error('L’immagine è cambiata. Riapri il ritaglio.');const nuovo={...attuale};if(c)nuovo.crop=c;else delete nuovo.crop;op({tipo:'blocco',blockId:id,block:nuovo},{struttura:true});dialog.close();};
  /* La veste di tutte le finestre (interfaccia/finestra.js, 18 novembre 2026): in alto a destra la x e la spunta (Applica
     ritaglio); i rapporti, «Immagine intera» e «Rimuovi ritaglio» restano in fondo. */
  const conferma=bottoneIcona('Applica ritaglio','check',()=>{if(valore)applica(valore);});conferma.disabled=true;
  ZainoFinestra.barra({dentro:bar,titolo:'Ritaglia immagine',chiudi:bottoneIcona('Annulla ritaglio','x',()=>dialog.close()),conferma});
  for(const [nome,ratio]of [['1:1',1],['4:3',4/3],['16:9',16/9],['3:4',3/4]])comandi.append(testoBottone(nome,null,()=>{if(valore){valore=M.proporzioneRitaglio(valore,ratio);disegna();}}));
  comandi.append(testoBottone('Immagine intera',null,()=>{if(valore){valore={x:0,y:0,width:100,height:100,aspect:valore.aspect};disegna();}}),testoBottone('Rimuovi ritaglio',null,()=>applica(null)));
  for(const lato of ['nw','n','ne','e','se','s','sw','w']){const h=E('span',null,'presenta-crop-maniglia');h.dataset.lato=lato;h.setAttribute('aria-hidden','true');crop.append(h);}
  area.append(img,crop);dialog.append(bar,area,stato,comandi);host.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();ZainoFinestra.fuoco(dialog);
  img.onload=()=>{valore=b.crop?M.copia(b.crop):{x:0,y:0,width:100,height:100,aspect:r.width/r.height};if(!M.ritaglioValido(valore)){stato.textContent='Proporzioni dell’immagine non supportate.';return;}conferma.disabled=false;area.style.aspectRatio=r.width+'/'+r.height;area.style.width=Math.min(560,innerHeight*.5*r.width/r.height)+'px';disegna();};img.onerror=()=>{stato.textContent='Immagine non disponibile. Chiudi e riprova.';};img.src=src;
  crop.addEventListener('pointerdown',e=>{if(!valore||e.button!==0||gesto)return;e.preventDefault();crop.focus();crop.setPointerCapture(e.pointerId);gesto={pointer:e.pointerId,x:e.clientX,y:e.clientY,prima:M.copia(valore),lato:e.target.dataset.lato||'sposta',area:area.getBoundingClientRect()};});
  crop.addEventListener('pointermove',e=>{if(gesto?.pointer!==e.pointerId)return;valore=M.ritaglia(gesto.prima,(e.clientX-gesto.x)/gesto.area.width*100,(e.clientY-gesto.y)/gesto.area.height*100,gesto.lato);disegna();});
  const termina=(e,annulla=false)=>{if(gesto?.pointer!==e.pointerId)return;if(annulla)valore=gesto.prima;gesto=null;if(crop.hasPointerCapture(e.pointerId))crop.releasePointerCapture(e.pointerId);disegna();};crop.addEventListener('pointerup',e=>termina(e));crop.addEventListener('pointercancel',e=>termina(e,true));crop.addEventListener('lostpointercapture',e=>termina(e,true));
  crop.addEventListener('keydown',e=>{if(!valore||!e.key.startsWith('Arrow'))return;e.preventDefault();const d=e.shiftKey?5:1;valore=M.ritaglia(valore,({ArrowLeft:-d,ArrowRight:d})[e.key]||0,({ArrowUp:-d,ArrowDown:d})[e.key]||0,e.altKey?'se':'sposta');disegna();});
 }
 function muoviBlocco(id,delta){const s=posizione().slide,index=s.blocks.findIndex(b=>b.id===id)+delta;if(index<0||index>=s.blocks.length)return;op({tipo:'spostaBlocco',blockId:id,index},{struttura:true});}
 function aggiungi(tipo,direzione,modello){const prima=new Set(M.posizioni(D.documento).map(p=>p.slide.id));op({tipo,direzione,...(modello?{modello}:{})},{struttura:true,seleziona:d=>M.posizioni(d).find(p=>!prima.has(p.slide.id)).slide.id});scegliBlocco('@titolo');}
 function scegliModello(){
  const documentoId=D.documento.id,origine=posizione().slide.id;
  const dialog=E('dialog',null,'presenta-materiali presenta-scelta-modello zaino-modale tbar-ctl'),testata=ZainoFinestra.barra({titolo:'Nuova slide',chiudi:b('Chiudi modelli','x',()=>dialog.close())}).barra;dialog.append(testata);
  const lista=E('div',null,'presenta-modelli');for(const [id,nome]of Object.entries(M.MODELLI)){const bt=b(nome,null,()=>{dialog.close();if(D.documento?.id!==documentoId||posizione()?.slide.id!==origine)throw Error('La slide è cambiata. Scegli di nuovo il modello.');aggiungi('aggiungiSlide','destra',id);campi.querySelector('input')?.focus();});bt.classList.add('presenta-modello');bt.dataset.modello=id;const mini=E('div',null,'presenta-schema-modello');mini.setAttribute('aria-hidden','true');for(const block of M.daModello(id,posizione().slide).blocks){const r=block.style.box,segno=E('i');Object.assign(segno.style,{left:r.x+'%',top:r.y+'%',width:r.width+'%',height:r.height+'%'});segno.dataset.titolo=String(block.type==='title');mini.append(segno);}bt.prepend(mini);lista.append(bt);}dialog.append(lista);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();ZainoFinestra.fuoco(dialog);
 }
 /* ---- Incollare in una slide una tabella copiata negli APPUNTI ------------------------------
    Gli appunti di sistema si leggono solo dentro l'evento `paste` (la lettura da codice è negata
    apposta), quindi ⌘V si decide lì e non al keydown: se negli appunti c'è una tabella che NON è
    quella che PRESENTA stessa ha appena copiato, viene da un appunto e diventa un blocco nuovo
    (AppuntiTabelle.perSlide: la conversione e i suoi avvisi sono provati in Node); altrimenti si
    incolla l'oggetto copiato in PRESENTA, come sempre. ⚠️ La voce «Incolla oggetto» del menu non
    può leggere gli appunti di sistema: incolla solo oggetti di PRESENTA. */
 let tabellaCopiata=null;
 function incollaTesto(testo){
  if(!D.documento||occupato||D.bloccato)return false;
  const mio=!!testo&&testo.trim()===tabellaCopiata?.trim(),r=mio||!testo?null:AppuntiTabelle.perSlide(testo,M.CARATTERI);
  if(r){fineScrittura();nascondiBubble();const d=op({tipo:'inserisciBlocco',block:r.blocco},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.at(-1).id);
   window.toast?.(r.avvisi.length?'Tabella incollata dagli appunti, ma: '+r.avvisi.join('; ')+'.':'Tabella incollata dagli appunti.',!r.avvisi.length);return true;}
  if(appuntiOggetto?.documentId===D.documento.id){comandoOggetto('incolla');return true;}
  return false;
 }
 function comandoOggetto(cmd){
  if(!D.documento||occupato||D.bloccato)return;nascondiBubble();
  if(gruppo.length>1&&['duplica','elimina'].includes(cmd)){const ids=[...gruppo];gruppo=[];op({tipo:'gruppo',ids,comando:cmd},{struttura:true});return;}
  if(cmd==='copia'&&gruppo.length>1){window.toast?.('Per copiare, seleziona un solo oggetto. Duplica selezionati mantiene il gruppo sulla slide.',false);return;}
  if(cmd==='copia'){
   appuntiOggetto=M.copiaOggetto(D.documento,posizione().slide.id,bloccoId);
   const block=posizione().slide.blocks.find(b=>b.id===bloccoId);
   if(block?.type==='table'){
    const fondo=M.sfondoSlide(D.documento,posizione().slide).background||'#ffffff',font=M.CARATTERI[block.style?.fontFamily||D.documento.settings.fontFamily||M.FONT_PREDEFINITO].css;
    const t=AppuntiTabelle.daPresenta({...block,style:{...block.style,color:block.style?.color||M.contrasto(fondo)}},D.documento.settings,fondo,font);
    tabellaCopiata=AppuntiTabelle.scrivi(t);navigator.clipboard.writeText(tabellaCopiata).then(()=>window.toast?.('Tabella copiata: incollala anche negli APPUNTI.',true)).catch(e=>window.toast?.('Tabella non copiata negli appunti di sistema: '+e.message,false));
   }else window.toast?.('Oggetto copiato. Puoi incollarlo in un’altra slide.',true);return;
  }
  if(cmd==='incolla'){const d=op({tipo:'incollaOggetto',appunti:appuntiOggetto},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.at(-1).id);return;}
  if(cmd==='elimina'){const block=posizione().slide.blocks.find(b=>b.id===bloccoId);op(M.comune(block)?{tipo:'eliminaComune',type:block.type}:{tipo:'eliminaBlocco',blockId:bloccoId},{struttura:true});return;}
  if(cmd==='duplica'){const d=op({tipo:'duplicaBlocco',blockId:bloccoId},{struttura:true});scegliBlocco(M.trova(d,slideId).slide.blocks.at(-1).id);}
 }
 function tastoOggetto(e){
  if(e.target.closest?.('input,textarea,select,[contenteditable=true]'))return false;
  const key=e.key.toLowerCase(),cmd=(e.metaKey||e.ctrlKey)?({c:'copia',v:'incolla',d:'duplica'})[key]:['Delete','Backspace'].includes(e.key)?'elimina':null;
  /* ⌘V non si decide qui ma nell'evento `paste`, dove si possono leggere gli appunti di sistema. */
  if(!cmd||cmd==='incolla'||!D.documento||!posizione().slide.blocks.some(b=>b.id===bloccoId))return false;
  e.preventDefault();e.stopPropagation();azione(()=>comandoOggetto(cmd));return true;
 }
 function sposta(delta){const p=posizione();if(p.v===0){if(p.h+delta<0||p.h+delta>=D.documento.stacks.length)return;op({tipo:'spostaArgomento',delta},{struttura:true});}
  else{const index=p.v+delta;if(index<1||index>=p.stack.slides.length)return;op({tipo:'spostaSlide',stackId:p.stack.id,index},{struttura:true});}}
 async function ricaricaLista(){const z=corso,n=++giro;if(!z)return;const r=await call({azione:'elenco'},z);if(n!==giro||z!==corso)return;elenco=r.elenco;nonApribili=r.nonApribili||[];disegna();}
 async function carica({documento:d,impronta},{daBozza=false}={}){D.apri(d,{daBozza});baseImpronta=impronta;fineScrittura();appuntiOggetto=null;selezioneGiro++;bloccoId='';richiestaMisure=null;slideId=d.stacks[0].slides[0].id;bloccoId=d.stacks[0].slides[0].blocks.find(b=>b.type==='title')?.id||'';miniature.clear();scalettaFirma='';firma='';quadro=null;campiSlide();disegna();}
 function scegliBozza(bozze,documento){
  const viste=new Set([JSON.stringify({...documento,revision:0})]);
  const diverse=bozze.filter(({documento})=>{
   const contenuto=JSON.stringify({...documento,revision:0});if(viste.has(contenuto))return false;
   viste.add(contenuto);return true;
  });
  if(!diverse.length)return null;
  return new Promise(resolve=>{
   const titolo='Recupera una bozza',dialog=E('dialog',null,'zaino-modale tbar-ctl zaino-conferma');
   const scelta=E('select');scelta.setAttribute('aria-label','Bozza da recuperare');
   diverse.forEach((bozza,i)=>{
    const data=new Date(bozza.data).toLocaleString('it-IT');
    const origine=bozza.daEditorPrecedente?' · editor precedente':'';
    const voce=E('option',(i+1)+'. '+bozza.documento.title+' · '+data+' · revisione '+bozza.baseRevision+origine);
    voce.value=String(i);scelta.append(voce);
   });
   let selezionata=null;
   const {barra}=ZainoFinestra.barra({titolo,chiudi:{nome:'Continua con la versione salvata',fn:()=>dialog.close()},
    conferma:{nome:'Recupera',fn:()=>{selezionata=diverse[Number(scelta.value)];dialog.close();}}});
   dialog.setAttribute('aria-label',titolo);
   dialog.append(barra,E('p','Se recuperi una bozza, la revisione salvata '+documento.revision+' resterà disponibile come copia di recupero.'),scelta);
   dialog.addEventListener('close',()=>{dialog.remove();resolve(selezionata);},{once:true});
   document.body.append(dialog);dialog.showModal();ZainoFinestra.fuoco(dialog);
  });
 }
 async function apri(id){
  if(occupato)return;
  const z=corso;occupato=true;disegna();
  try{
   await salvaScrittura();
   let daBozza=false;
   try{await D.flush();}catch(e){
    if(!D.bozzaSalvata)throw e;
    daBozza=await ZainoFinestra.chiediConferma('Modifiche conservate in una bozza','Il salvataggio non è riuscito. Aprire la presentazione ora?','Apri');
    if(!daBozza)return;
   }
   if(z!==corso)return;
   const r=await call({azione:'apri',id},z);if(z!==corso)return;
   await carica(r,{daBozza});
   if(r.bozzeIlleggibili)window.toast?.('Alcune bozze della presentazione non sono leggibili.',false);
   if(r.protezioneBozzaFallita)window.toast?.('La bozza precedente è leggibile, ma non è stato possibile scriverne una copia di recupero.',false);
   if(r.replicaStoricaIncompleta)window.toast?.('La presentazione è protetta. La copia per gli editor precedenti verrà riprovata alla prossima apertura.',false);
   const bozza=await scegliBozza(r.bozze??[],r.documento);
   if(z!==corso||D.documento?.id!==id)return;
   if(bozza){
    await call({azione:'bozza',documento:r.documento,baseRevision:r.documento.revision},z);
    if(z!==corso||D.documento?.id!==id)return;
    D.recupera(bozza.documento);
    slideId=D.documento.stacks[0].slides[0].id;bloccoId='';campiSlide();disegna();
   }
   listaErrore='';await ricaricaLista();
  }finally{occupato=false;disegna();}
 }
 async function nuova(){if(occupato)return;const title=await window.askText('Titolo della presentazione','Nuova presentazione');if(title===null)return;if(!title.trim())throw Error('Scrivi un titolo.');const z=corso;occupato=true;disegna();try{await salvaTutto();if(z!==corso)return;const r=await call({azione:'crea',title:title.trim()},z);if(z!==corso)return;await carica(r);await ricaricaLista();}finally{occupato=false;disegna();}}
 async function pronta(){const z=corso,id=D.documento?.id;if(!id)throw Error('Crea o apri una presentazione.');await salvaTutto();fineScrittura();if(z!==corso||id!==D.documento?.id)throw Error('La presentazione è cambiata durante il salvataggio. Ripeti il comando.');return {d:D.documento,z,impronta:baseImpronta};}
 async function rinomina(){const t=await askText('Titolo della presentazione',D.documento.title);if(t!==null){modifica({tipo:'titolo',title:t.trim()});await salvaTutto();await ricaricaLista();}}
 async function chiudi(){await salvaTutto();fineScrittura();selezioneGiro++;await call({azione:'lascia'});D.svuota();slideId='';previewGiro++;firma='';quadro=null;frame.contentWindow.postMessage({presenta:canale,tipo:'quadro',documento:{html:'',settings:{width:1280,height:720,theme:'zaino-light',navigationMode:'default'}}},'*');campiSlide();disegna();}
 async function elimina(){if(!confirm('Spostare questa presentazione e i suoi media nel Cestino di sistema?'))return;const {d,z}=await pronta();await call({azione:'lascia'},z);await call({azione:'elimina',id:d.id},z);if(z!==corso)return;D.svuota();await ricaricaLista();}
 function tooltipMedia(){return 'Massimo '+(M.LIMITE_MEDIA/1024/1024)+' MiB per file ('+M.LIMITE_MEDIA.toLocaleString('it-IT')+' byte). Immagini, GIF e video; la riproduzione video dipende dal codec. Come sfondo, il video parte in loop e senza audio.';}
 async function importaFile(sostituisci=null,sfondo=false){if(!(await call({azione:'strumenti'})).importaFile)throw Error('Riavvia ZAINO per caricare dal computer.');return importa(null,sostituisci,sfondo,true);}
 async function importa(trasporto,sostituisci=null,sfondo=null,locale=false,clip=null){
  if(typeof trasporto==='string')trasporto=JSON.parse(trasporto);
  if(!D.documento)throw Error('Crea o apri prima una presentazione.');const z=corso,id=D.documento.id,sid=posizione().slide.id,n=selezioneGiro;
  await salvaTutto();const r=await call({azione:locale?'file':'materiale',id,...(locale?{}:{trasporto}),baseRevision:D.documento.revision},z);if(r.annullato)return;
  if(z!==corso||id!==D.documento?.id||sid!==posizione()?.slide.id||n!==selezioneGiro)throw Error('La slide è cambiata durante il caricamento. Ripeti l’inserimento.');
  if(sfondo){if(!r.asset||!['image','video'].includes(r.asset.kind)||sfondo!==true&&r.asset.kind!==sfondo)throw Error('Scegli un’immagine, una GIF o un video del tipo richiesto.');op({tipo:'sfondoMedia',asset:r.asset,assetId:r.assetId,backgroundMedia:{assetId:r.assetId,fit:'cover',loop:clip?clip.mode!=='once':true,muted:true,...(clip?{clip}:{})}},{struttura:true});scegliBlocco('');return;}
  const doc=op({tipo:sostituisci?'sostituisciMedia':'inserisciBlocco',...(sostituisci?{blockId:sostituisci}:{}),block:r.block,...(r.asset?{asset:r.asset,assetId:r.assetId}:{})},{struttura:true});scegliBlocco(sostituisci||M.trova(doc,sid).slide.blocks.at(-1).id);
 }
 function scegliFonte(anchor){
  if(!D.documento)throw Error('Crea o apri prima una presentazione.');
  const z=corso,id=D.documento.id,sid=posizione().slide.id;
  function verifica(){if(z!==corso||id!==D.documento?.id||sid!==posizione()?.slide.id)throw Error('La slide è cambiata: riapri la clip nella slide di destinazione.');}
  window.apriMateriali(anchor,null,{soloPdf:true,scelta:scelta=>azione(async()=>{
   verifica();const r=await window.vault.citazioni.crea(scelta.zaino,scelta.file,1,'');if(r.error)throw Error(r.error);verifica();
   await window.citazioneZainoApri(r.rimando,null,{inserisci:async info=>{
    verifica();const d=op({tipo:'inserisciBlocco',block:PresentaFonti.collegamento(info)},{struttura:true});scegliBlocco(M.trova(d,sid).slide.blocks.at(-1).id);
   }});
  })});
 }
 function regolazioniVideo(durata,iniziale,cambia){
  const box=E('div',null,'presenta-clip-sfondo'),dati={start:0,end:durata,rate:1,mode:'loop',...iniziale};
  const tempi=E('output'),inizio=campo('Inizio',dati.start,scorri,{tipo:'range',min:0,max:durata,step:'any'});
  const fine=campo('Fine',dati.end,scorri,{tipo:'range',min:0,max:durata,step:'any'});
  function scorri(_,input){
   const a=inizio.querySelector('input'),b=fine.querySelector('input'),passo=Math.min(.05,durata);
   if(input===a)a.value=Math.min(+a.value,+b.value-passo);else b.value=Math.max(+b.value,+a.value+passo);
   dati.start=+a.value;dati.end=+b.value;mostra();cambia({...dati});
  }
  function mostra(){tempi.textContent=dati.start.toFixed(2)+' s – '+dati.end.toFixed(2)+' s';}
  box.append(inizio,fine,tempi,campo('Riproduzione',dati.mode,v=>{dati.mode=v;cambia({...dati});},{opzioni:[['once','Una volta'],['loop','Loop'],['bounce','Andata e ritorno']]}),
   campo('Velocità',dati.rate,v=>{dati.rate=Number(v);cambia({...dati});},{opzioni:[.25,.5,1,1.5,2,4].map(v=>[v,v+'×'])}));
  mostra();return box;
 }
 function albumSfondi(voci,z){
  return new Promise(resolve=>{
   const dialog=E('dialog',null,'zaino-modale tbar-ctl presenta-album-sfondi'),corpo=E('div',null,'presenta-album-corpo');
   const lista=E('div',null,'presenta-album-lista'),vista=E('div',null,'presenta-album-vista');
   dialog.setAttribute('aria-label','Sfondi dello zaino');let indice=null,esito=null,clip=null,lettore=null;
   const applica=b('Usa come sfondo','check',()=>{if(indice!==null){esito={indice,clip};dialog.close();}});
   applica.disabled=true;
   function svuota(){
    lettore?.destroy();lettore=null;clip=null;const video=vista.querySelector('video');if(video){video.pause();video.removeAttribute('src');video.load();}
    vista.replaceChildren();
   }
   function seleziona(i,bt){
    const v=voci[i];svuota();indice=i;applica.disabled=false;
    for(const altro of lista.querySelectorAll('button'))altro.setAttribute('aria-pressed',String(altro===bt));
    const video=v.t.tipo==='video',media=E(video?'video':'img');
    if(video){
     media.controls=true;media.preload='metadata';media.playsInline=true;media.muted=true;media.loop=true;
     media.addEventListener('loadedmetadata',()=>{
      if(!vista.contains(media)||!Number.isFinite(media.duration)||media.duration<=0)return;
      vista.append(regolazioniVideo(media.duration,{},v=>{
       media.pause();clip=v;lettore=PresentaNavigazione.configuraClip(media,clip);media.currentTime=clip.start;
      }));
     },{once:true});
    }
    else media.alt=v.nome;
    media.addEventListener('error',()=>{if(vista.contains(media)){vista.replaceChildren(E('p','Anteprima non disponibile per questo formato.'));}});
    vista.append(media,E('strong',v.nome));media.src=video?window.vault.srcUrl(v.t.file,z):window.vault.album.srcUrl(z,v.t.id);
   }
   const comuni=voci.findIndex(v=>v.raccolta);
   const {barra}=ZainoFinestra.barra({titolo:'Sfondi dello zaino',chiudi:b('Chiudi album','x',()=>dialog.close()),conferma:applica});
   for(const [i,v] of voci.entries()){
    if(!['album','video'].includes(v.t?.tipo))continue;
    const bt=b(v.label,null,()=>seleziona(i,bt));bt.title=v.nome;bt.classList.add('presenta-album-voce');
    bt.replaceChildren(E('span',v.nome),E('small',v.formato||v.tipo));lista.append(bt);
   }
   if(!lista.childElementCount)lista.append(E('p','Nessuna immagine o video in questo zaino.'));
   corpo.append(lista,vista);dialog.append(barra,corpo);
   if(comuni>=0)dialog.append(testoBottone('Sfondi del vault','image',()=>{esito={indice:comuni};dialog.close();}));
   dialog.addEventListener('close',()=>{svuota();dialog.remove();resolve(esito);},{once:true});
   document.body.append(dialog);dialog.showModal();lista.querySelector('button')?.click();ZainoFinestra.fuoco(dialog);
  });
 }
 async function scegliMateriale(sostituisci=null,sfondo=null){
  if(sfondo&&!(await call({azione:'strumenti'})).sfondiMedia)throw Error('Riavvia ZAINO per usare immagini e video come sfondo.');
  /* Ogni voce: il tipo, il nome e, per le immagini, da dove vengono (il materiale e la pagina o il secondo). Gesti 2 (19 novembre
     2026): nella finestra il nome sta su UNA riga, un po' più grande, e la fonte più piccola accanto; un nome troppo lungo si
     taglia coi puntini, col nome intero nel suggerimento. */
  const punto=e=>e.t!=null&&Number.isFinite(+e.t)?Math.floor(e.t/60)+':'+String(Math.floor(e.t%60)).padStart(2,'0'):Number.isInteger(+e.pagina)&&+e.pagina>0?'p. '+e.pagina:'';
  const docId=D.documento?.id,sid=posizione()?.slide.id,z=corso;
  const voci=[];if(!sfondo)for(const e of (window.vault.evidenze.leggi(corso)?.evidenze||[]).filter(e=>window.kwEParolaChiave(e)))voci.push({tipo:'Parola',nome:(e.exact||e.id).slice(0,80),t:LimModello.trasporto('keyword',e.id,corso)});
  for(const e of window.vault.album.elenco(corso)?.voci||[])voci.push({tipo:'Immagine',formato:/\.gif$/i.test(e.file)?'GIF':'Immagine',nome:e.didascalia||e.titolo||e.title||e.materiale||e.id,fonte:[e.materiale,punto(e)].filter(Boolean).join(' · '),t:LimModello.trasporto('album',e.id,corso)});
  const media=await window.vault.media.elenco(corso);for(const e of Array.isArray(media)?media:media?.elenco||[])voci.push({tipo:e.tipo==='audio'?'Audio':'Video',nome:e.nome||e.name||e.file,t:{version:1,tipo:e.tipo,file:e.file||e.nome||e.name,corso}});
  for(const v of voci)v.label=v.tipo+' · '+v.nome;
  for(const v of voci)if(typeof v.t==='string')v.t=JSON.parse(v.t);
  if(sostituisci){const tipo=posizione().slide.blocks.find(b=>b.id===sostituisci)?.type;for(let i=voci.length-1;i>=0;i--)if(voci[i].t.tipo!==(tipo==='image'?'album':tipo))voci.splice(i,1);}
  if(sfondo && sfondo!==true)for(let i=voci.length-1;i>=0;i--)if(voci[i].t.tipo!==(sfondo==='image'?'album':'video'))voci.splice(i,1);
  if(sfondo===true||sfondo==='image')voci.push({tipo:'Raccolta',nome:'Sfondi del vault…',label:'Sfondi del vault',raccolta:true});
  if(docId!==D.documento?.id||sid!==posizione()?.slide.id||z!==corso)return;
  if(!voci.length){window.toast?.(sfondo==='video'?'Aggiungi prima un video a MEDIA → Video.':'Non ci sono ancora parole chiave o media in questo zaino.',false);return;}
  const selezione=sfondo===true?await albumSfondi(voci,z):await new Promise(resolve=>{
   const dialog=E('dialog',null,'lim-menu presenta-materiali zaino-modale tbar-ctl'),bar=E('div',null,'tbar'),title=E('strong',sfondo==='image'?'Scegli immagine o GIF di sfondo':sfondo==='video'?'Scegli video di sfondo':'Inserisci dallo zaino');let scelta=null;
   ZainoFinestra.barra({dentro:bar,titolo:title,chiudi:b('Chiudi inserimento','x',()=>dialog.close())});dialog.append(bar);
   for(const [i,v]of voci.entries()){const button=E('button',null,'lim-menu-voce presenta-materiale-voce');button.type='button';button.setAttribute('aria-label',v.label);button.title=v.label+(v.fonte?' — '+v.fonte:'');
    button.append(E('span',v.tipo,'presenta-materiale-tipo'),E('span',v.nome,'presenta-materiale-nome'));if(v.fonte)button.append(E('span',v.fonte,'presenta-materiale-fonte'));
    button.onclick=()=>{scelta=i;dialog.close();};dialog.append(button);}
   dialog.addEventListener('close',()=>{dialog.remove();resolve(scelta);},{once:true});document.body.append(dialog);dialog.showModal();ZainoFinestra.fuoco(dialog);
  });
  if(selezione===null)return;
  const scelta=sfondo===true?selezione.indice:selezione;
  if(docId!==D.documento?.id||sid!==posizione()?.slide.id||z!==corso)throw Error('La slide è cambiata. Riapri l’album.');
  if(voci[scelta].raccolta){
   ZainoSfondiUI.apri({tipo:'slide',conferma:immagine=>{
    if(D.documento?.id!==docId||posizione()?.slide.id!==sid||corso!==z)throw Error('La slide aperta è cambiata.');
    op({tipo:'sfondoPersonale',sfondo:immagine},{struttura:true});
   }});
  }else await importa(voci[scelta].t,sostituisci,sfondo,false,selezione.clip);
 }
 async function presenta(){const {d,z,impronta}=await pronta();const r=await call({azione:'presenta',id:d.id,baseRevision:d.revision,baseImpronta:impronta},z);regia=r.regia;disegnaGobbo();}
 async function sessione(comando,extra={}){if(!regia)throw Error('Avvia prima una presentazione.');const r=await call({azione:'sessione',sessionId:regia.stato.sessionId,comando,...extra});regia=r.regia;disegnaGobbo();}
 function disegnaGobbo(){
  if(!gobbo)return;window.bancoAggiornaDocumenti?.();const r=regia;gobboCorpo.replaceChildren();
  for(const e of gobboBar.querySelectorAll('button,select'))e.disabled=!r;
  if(!r){$('gobboTempo').textContent='00:00';gobboStato.textContent='Le note restano private.';gobboCorpo.append(E('h2','GOBBO','gobbo-titolo'),E('p','Avvia la presentazione da PRESENTA. Qui compariranno le note della slide proiettata e i comandi del relatore.','presenta-aiuto'));return;}
  const s=r.stato;gobboStato.textContent='Slide '+(s.h+1)+(s.v?'.'+s.v:'')+' · '+(s.fragmentIndex<0?'Inizio slide':'Passaggio '+(s.fragmentIndex+1))+' · Revisione '+s.documentRevision;
  const seconds=Math.floor(s.timer.elapsedMs/1000);$('gobboTempo').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
  gobboCorpo.append(E('h2',r.title||'Senza titolo','gobbo-titolo'),E('p',r.notes.markdown||'Nessun appunto per questa slide.','gobbo-note'),E('p','Prossimo avanzamento: '+(r.prossimo==='passaggio'?'passaggio animato.':'slide.'),'presenta-aiuto'));
  if(r.notes.lineHeight)gobboCorpo.querySelector('.gobbo-note').style.lineHeight=String(r.notes.lineHeight);
  const sel=$('gobboSchermi'),sig=JSON.stringify(r.schermi);if(sel.dataset.firma!==sig){sel.replaceChildren(...r.schermi.map(d=>new Option(d.nome,String(d.id))));sel.dataset.firma=sig;}sel.value=String(r.schermo);
 }
 function sidebar(){
  const old=$('zs-presenta');old?.remove();const nav=$('zainoNav');if(!nav||nav.hidden||nav.dataset.zaino!==corso||!elenco.length&&!nonApribili.length)return;
  const section=E('section',null,'zs-raccolta');section.id='zs-presenta';const head=E('div',null,'zs-tit'),title=E('span','PRESENTA'),ul=E('ul');head.append(title);section.append(head,ul);
  for(const d of elenco){const li=E('li',null,'zs-item'),button=E('button',d.title);button.type='button';button.title=d.title;button.dataset.materiale='presenta:'+d.id;button.onclick=()=>azione(async()=>{bancoMostra('presenta');await apri(d.id);});li.append(button);ul.append(li);}
  /* Sotto, una riga per ciascuna che non si apre: la riga d'avviso della barra laterale (.zs-vuoto.zs-no col triangolo,
     quella di «Errore di lettura»), senza gesti — il file resta dov'è, com'è. */
  for(const n of nonApribili){const riga=E('div',null,'zs-vuoto zs-no');riga.dataset.nonSiApre=n.motivo;riga.innerHTML=UiIcone.svg('triangle-alert');riga.append(' '+M.nonSiApre(n));section.append(riga);}
  nav.append(section);window.znavIndicatori?.();
 }
 async function contesto(){
  const z=window.zainoAttivo?.()||'';if(z===corso)return;
  if(D.sporco||D.salvando)throw Error('Salva la presentazione prima di cambiare zaino.');
  fineScrittura();gruppo=[];if(corso)await call({azione:'lascia'});corso=z;giro++;selezioneGiro++;previewGiro++;clearTimeout(previewTimer);D.svuota();elenco=[];nonApribili=[];slideId='';regia=null;listaErrore='';firma='';quadro=null;campiSlide();disegna();
  if(!z)return;await ricaricaLista();let m;try{m=JSON.parse(localStorage.getItem(memoria())||'null');}catch(_){}
  if(m&&elenco.some(d=>d.id===m.id)){await apri(m.id);if(M.posizioni(D.documento).some(p=>p.slide.id===m.slideId))scegliSlide(m.slideId);}
 }
 function molla(){const errore=inputAperto?.salva();if(errore){window.toast?.(errore,false);return false;}if(D.sporco||D.salvando){window.toast?.('La presentazione contiene modifiche da salvare.',false);return false;}chiudiInput();D.svuota();slideId='';regia=null;return true;}
 function monta(){
  host=$('presentaPane');gobbo=$('gobboPane');if(!host||!gobbo)return;
  bar=E('div',null,'tbar presenta-bar');const sel=E('select');sel.id='presentaDocumenti';sel.setAttribute('aria-label','Apri presentazione');sel.onchange=()=>azione(()=>sel.value?apri(sel.value):chiudi());bar.append(sel);
  const documentoMenu=E('div',null,'presenta-voci-menu');documentoMenu.append(testoBottone('Nuova','plus',nuova),testoBottone('Rinomina','pencil',rinomina),testoBottone('Salva','save',()=>salvaTutto()),testoBottone('Esporta HTML','file-down',async()=>{const {d,z,impronta}=await pronta();const r=await call({azione:'esporta',id:d.id,baseRevision:d.revision,baseImpronta:impronta},z);if(!r.annullato)toast('Presentazione esportata in '+r.cartella,true);}),testoBottone('Elimina','trash-2',elimina),testoBottone('Chiudi','x',chiudi));
  for(const [i,k]of ['nuova','rinomina','salva','esporta','elimina','chiudi'].entries()){bottoni[k]=documentoMenu.children[i];bottoni[k].dataset.presentaAction=k;}
  function apriMenu(contenuto,anchor){const r=anchor.getBoundingClientRect();contenuto.onclick=e=>{if(e.target.closest('button'))menuAperto?.hidePopover();};popup('',contenuto,r.left,r.bottom+4);}
  const documento=b('PRESENTAZIONE',null,()=>apriMenu(documentoMenu,documento));documento.textContent='PRESENTAZIONE';documento.setAttribute('aria-haspopup','menu');bar.append(documento,E('span',null,'tbsep'),b('Annulla nella presentazione','undo-2',()=>{fineScrittura();D.annulla();campiSlide();disegna();},'annulla'),b('Ripeti nella presentazione','redo-2',()=>{fineScrittura();D.ripeti();campiSlide();disegna();},'ripeti'));
  /* ⚠️ I comandi sono GLI STESSI di prima, uno per voce: cambiano i nomi e il raggruppamento, non ciò che succede.
     «Tabella» chiama ancora nuovoBlocco('table') e poi modificaTabella(bloccoId). */
  const inserimento=E('div',null,'presenta-voci-menu'),struttura=menuInserisci({titolo:()=>nuovoBlocco('title'),testo:()=>nuovoBlocco('text'),elenco:()=>nuovoBlocco('list'),formula:()=>nuovoBlocco('math'),forma:()=>nuovoBlocco('shape'),tabella:()=>{nuovoBlocco('table');modificaTabella(bloccoId);},navbar:()=>inserisciComune('navbar'),numeroPagina:()=>inserisciComune('page-number'),disegno:()=>disegnoVettoriale(),squig:()=>componenteSquig(),drawably:()=>componenteSquig(undefined,'Drawably'),computer:()=>importaFile(),zaino:scegliMateriale,incolla:()=>comandoOggetto('incolla')});let incolla=null;
  /* Una sezione è un gruppo con la SUA icona nella colonna delle icone dei menu (--scelta-spunta-x, quella di «Lingua» e dei dizionari) e le voci a --scelta-testo; fra una sezione e l'altra il filetto .ctx-sep dei menu contestuali. */
  for(const [n,s]of struttura.sezioni.entries()){if(n)inserimento.append(E('div',null,'ctx-sep'));const gruppoVoci=E('div',null,'presenta-voci-sezione'),icona=E('span',null,'presenta-voci-icona');gruppoVoci.setAttribute('role','group');gruppoVoci.setAttribute('aria-label',s.titolo);icona.setAttribute('aria-hidden','true');icona.innerHTML=UiIcone.svg(s.icona);gruppoVoci.append(icona,...s.voci.map(v=>b(v.nome,null,v.comando)));inserimento.append(gruppoVoci);}
  for(const v of struttura.fuori){inserimento.append(E('div',null,'ctx-sep'));const el=testoBottone(v.nome,v.icona,v.comando);el.classList.add('presenta-voce-fuori');inserimento.append(el);if(v.id==='incolla')incolla=el;}
  const inserisci=testoBottone('Inserisci','plus',()=>{incolla.disabled=appuntiOggetto?.documentId!==D.documento?.id;apriMenu(inserimento,inserisci);});inserisci.setAttribute('aria-haspopup','menu');bottoni.inserisci=inserisci;bar.append(E('span',null,'tbsep'),inserisci,E('span',null,'tbspazio'));
  const clip=b('Inserisci collegamento a una fonte','paperclip',()=>scegliFonte(clip),'fonte');bar.insertBefore(clip,bar.querySelector('.tbspazio'));
  /* Il bottone «Presenta» non sta più nella barra (17 novembre 2026): resta il play dell'intestazione del banco («Presenta le slide a schermo intero»). */
  bar.append(b('Apri GOBBO',null,()=>bancoMostra('gobbo'),'gobbo'));
  stato=E('div',null,'presenta-stato');stato.setAttribute('role','status');corpo=E('div',null,'presenta-corpo');vuoto=E('div',null,'presenta-vuoto');vuoto.append(b('+ Nuova presentazione',null,nuova));
  editor=E('div',null,'presenta-editor');scaletta=E('nav',null,'presenta-scaletta');scaletta.setAttribute('aria-label','Slide della presentazione');
  const lavoro=E('div',null,'presenta-lavoro');frame=E('iframe',null,'presenta-anteprima');frame.title='Anteprima della slide';frame.setAttribute('sandbox','allow-scripts');call({azione:'frame'}).then(r=>{frame.src=r.url;}).catch(e=>window.toast?.(e.message,false));
  campi=E('div',null,'presenta-campi');avviso=E('p',null,'presenta-aiuto');avviso.setAttribute('role','status');avviso.hidden=true;oggettiNav=E('div',null,'tbar presenta-tabs');oggettiNav.setAttribute('role','group');oggettiNav.setAttribute('aria-label','Impostazioni di titolo, oggetti o sfondo');if(window.ZainoTuningDemo)lavoro.append(frame);
  else{
   const area=E('div',null,'presenta-area-slide');area.append(frame);lavoro.append(area);editor.classList.add('presenta-banco-editor');
   // La larghezza guadagnata chiudendo la sidebar è disponibile per le proprietà.
   new ResizeObserver(()=>{if(area.clientWidth&&document.documentElement.dataset.sidebar!=='collapsed')area.style.setProperty('--larghezza-con-sidebar',area.clientWidth+'px');}).observe(area);
  }
  lavoro.append(oggettiNav,avviso,campi);const sinistra=E('aside',null,'presenta-navigazione');sinistra.append(scaletta);editor.append(sinistra,lavoro);corpo.append(vuoto,editor);host.append(bar,stato,corpo);
  appuntiPopup=E('div',null,'popmenu presenta-menu presenta-appunti');appuntiPopup.popover='auto';host.append(appuntiPopup);
  bar.append(b('Appunti privati','pencil',()=>{
   const slide=posizione()?.slide;if(!slide)return;const doc=D.documento.id;
   const correnti=()=>D.documento?.id===doc&&posizione()?.slide.id===slide.id?posizione().slide.notes:null;
   const note=campo('Appunti del presentatore · privati',slide.notes.markdown,v=>{const n=correnti();if(n)op({tipo:'slide',notes:{...n,markdown:v}});},{tipo:'textarea',maxLength:100000,espanso:true});
   const area=note.querySelector('textarea');area.style.lineHeight=String(slide.notes.lineHeight??1.6);
   const altezza=ZainoTipografia.scegliInterlinea('Interlinea degli appunti privati',slide.notes.lineHeight??1.6,v=>azione(()=>{
    const n=correnti();if(!n)return;const prossimo={...n};if(v===1.6)delete prossimo.lineHeight;else prossimo.lineHeight=v;
    op({tipo:'slide',notes:prossimo});area.style.lineHeight=String(v);
   }));
   appuntiPopup.replaceChildren(altezza,note);appuntiPopup.showPopover();
  }));
  fetch(new URL('assets/presentazioni/deck.css',document.baseURI)).then(r=>r.text()).then(css=>{const style=E('style');style.textContent='@scope (.presenta-mini) {'+css+'}';document.head.append(style);}).catch(e=>window.toast?.('Anteprime: '+e.message,false));
  corpo.addEventListener('scroll',aggiornaBubbleVista);window.addEventListener('resize',aggiornaBubbleVista);document.addEventListener('pointerdown',e=>{if(bubble&&!bubble.contains(e.target)&&!scrittura&&!(bubble.classList.contains('presenta-navbar-bubble')&&e.target.closest('.presenta-menu')))nascondiBubble();});
  window.tendinaViva?.(sel,{piccola:true});window.bancoAggiornaDocumenti?.();
  gobboBar=E('div',null,'tbar presenta-bar');for(const [nome,icona,cmd]of [['Indietro','chevron-left','indietro'],['Avanti','chevron-right','avanti'],['Argomento precedente','chevrons-left','argomentoPrecedente'],['Argomento successivo','chevrons-right','argomentoSuccessivo'],['Approfondisci','chevron-down','approfondisci'],['Risali','chevron-up','risali']])gobboBar.append(b(nome,icona,()=>sessione(cmd)));
  const tempo=E('output','00:00','gobbo-tempo');tempo.id='gobboTempo';tempo.setAttribute('aria-label','Tempo della presentazione');
  const schermi=E('select');schermi.id='gobboSchermi';schermi.setAttribute('aria-label','Schermo della presentazione');schermi.onchange=()=>azione(()=>sessione('schermo',{schermo:Number(schermi.value)}));
  gobboBar.append(tempo,b('Avvia timer','play',()=>sessione('timer',{timer:'avvia'})),b('Pausa timer','pause',()=>sessione('timer',{timer:'pausa'})),b('Azzera timer',null,()=>sessione('timer',{timer:'azzera'})),schermi,b('Schermo intero','maximize',()=>sessione('intero')),b('Termina presentazione','x',()=>sessione('chiudi')));
  gobboStato=E('div',null,'presenta-stato');gobboStato.setAttribute('role','status');gobboCorpo=E('div',null,'gobbo-corpo');gobbo.append(gobboBar,gobboStato,gobboCorpo);window.tendinaViva?.(schermi,{piccola:true,fissa:'Schermo'});
  // Chiudere senza ridisegnare al pointerdown conserva il controllo che riceverà il clic.
  document.addEventListener('pointerdown',e=>{if(!inputAperto||inputAperto.popup.contains(e.target))return;const errore=inputAperto.salva();if(errore){e.preventDefault();e.stopImmediatePropagation();return;}chiudiInput(false);ricostruisciInput=true;},true);
  document.addEventListener('click',()=>{if(!ricostruisciInput)return;ricostruisciInput=false;if(!inputAperto){campiSlide();disegna();}});
  document.addEventListener('keydown',e=>{if(!inputAperto)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();azione(chiudiInput);}},true);
  document.addEventListener('keydown',e=>{if(e.key!=='Escape'||!D.documento||!window.bancoVisibile?.('presenta')||document.querySelector('dialog[open],:popover-open:not(.presenta-bubble)'))return;const attivo=document.activeElement;if(attivo!==document.body&&attivo!==frame&&!host.contains(attivo))return;e.preventDefault();fineScrittura();nascondiBubble();scegliBlocco('');});
  host.addEventListener('keydown',tastoOggetto);host.addEventListener('paste',e=>{if(e.target.closest?.('input,textarea,select,[contenteditable=true]'))return;try{if(incollaTesto(e.clipboardData?.getData('text/plain')||''))e.preventDefault();}catch(err){e.preventDefault();window.toast?.(err.message,false);}});
  document.addEventListener('keydown',e=>{
   const cmd=M.cronologiaTasto(e);if(!cmd||e.defaultPrevented||!D.documento||!window.bancoVisibile?.('presenta')||document.querySelector('dialog[open]'))return;
   const senzaCampo=e.target===document.body||e.target===document.documentElement;
   if(!host.contains(e.target)&&!(senzaCampo&&window.bancoStrumentoIn?.(window.bancoBloccoAttivo?.())==='presenta'))return;
   e.preventDefault();e.stopPropagation();azione(async()=>{if(cmd==='salva')return salvaTutto();await salvaScrittura();fineScrittura();nascondiBubble();menuAperto?.hidePopover();if(cmd==='ripeti')D.ripeti();else D.annulla();campiSlide();disegna();});
  },true);
  document.addEventListener('dragstart',e=>{if([...e.dataTransfer.types].some(t=>['application/x-studia-lim','application/x-studia-presenta-media'].includes(t)))frame.style.pointerEvents='none';});document.addEventListener('dragend',()=>{frame.style.pointerEvents='';host.classList.remove('presenta-drop');});
  host.addEventListener('dragover',e=>{if(![...e.dataTransfer.types].some(t=>['application/x-studia-lim','application/x-studia-presenta-media'].includes(t)))return;e.preventDefault();e.dataTransfer.dropEffect='copy';host.classList.add('presenta-drop');});
  host.addEventListener('dragleave',e=>{if(!host.contains(e.relatedTarget))host.classList.remove('presenta-drop');});
  host.addEventListener('drop',e=>{host.classList.remove('presenta-drop');frame.style.pointerEvents='';const raw=e.dataTransfer.getData('application/x-studia-lim')||e.dataTransfer.getData('application/x-studia-presenta-media');if(!raw)return;e.preventDefault();e.stopPropagation();azione(()=>importa(JSON.parse(raw)));});
  window.addEventListener('message',e=>{if(e.source!==frame.contentWindow)return;if(e.data?.tipo==='presenta-caricato'){framePronto=true;if(quadro)frame.contentWindow.postMessage(quadro,'*');}
   else if(e.data?.presenta===canale){if(inputAperto&&['seleziona','selezionaGruppo','menuOggetto'].includes(e.data.tipo))azione(chiudiInput);if(e.data.tipo==='scritturaSalvata'){const id=e.data.richiesta;atteseScrittura.get(id)?.(e.data.errore);atteseScrittura.delete(id);}if(e.data.tipo==='selezionaGruppo'){fineScrittura();const s=posizione()?.slide;gruppo=[...new Set(e.data.ids||[])].filter(id=>s?.blocks.some(b=>b.id===id));bloccoId=gruppo.at(-1)||'';selezioneGiro++;campiSlide();disegna();}
    if(e.data.tipo==='modificaTabella'&&!window.ZainoTuningDemo&&e.data.firma===quadro?.editor?.firma&&posizione()?.slide.blocks.some(b=>b.id===e.data.blockId&&b.type==='table'))azione(()=>modificaTabella(e.data.blockId));
    if(e.data.tipo==='pressioneFoglio'&&menuAperto?.matches(':popover-open'))menuAperto.hidePopover();
    if(e.data.tipo==='seleziona'&&(e.data.blockId||'')!==bloccoId)scegliBlocco(e.data.blockId);
    if(['inizioScrittura','formatiParole','testoInLinea','fineScrittura'].includes(e.data.tipo))azione(()=>riceviScrittura(e.data.tipo,e.data));
    if(e.data.tipo==='muoviBubble'&&e.data.blockId===bloccoId){if(e.data.slideRect){navbarBersaglio=e.data;if(bubble?.classList.contains('presenta-navbar-bubble'))posizionaNavbarBubble();}else if(bubble)posizionaBubble(e.data.rect);}
    if(e.data.tipo==='apriFonte')azione(()=>{const o=e.data,s=posizione()?.slide;if(!s||o.slideId!==s.id||o.firma!==quadro?.editor?.firma)return;const b=s.blocks.find(b=>b.id===o.blockId),ref=PresentaFonti.rimando(b);if(ref)return apriFonte(b);});
    if(e.data.tipo==='menuOggetto')menuOggetto(e.data);if(e.data.tipo==='comandoOggetto')azione(()=>{const o=e.data,s=posizione()?.slide;if(!s||o.slideId!==s.id||o.firma!==quadro?.editor?.firma||firma!==JSON.stringify({...D.documento,revision:0}))return;if(o.comando!=='incolla'&&!s.blocks.some(b=>b.id===o.blockId))return;if(o.blockId)bloccoId=o.blockId;if(o.comando==='incolla')incollaTesto(o.testo||'');else comandoOggetto(o.comando);});if(e.data.tipo==='nascondiBubble')nascondiBubble();
    if(e.data.tipo==='cronologia'&&!occupato&&!D.bloccato)azione(async()=>{if(e.data.comando==='salva')return salvaTutto();await salvaScrittura();fineScrittura();if(e.data.comando==='ripeti')D.ripeti();else if(e.data.comando==='annulla')D.annulla();campiSlide();disegna();});
    if(['geometria','misure'].includes(e.data.tipo))azione(()=>{
     const o=e.data,s=posizione()?.slide;if(!s||o.slideId!==s.id||o.firma!==quadro?.editor?.firma||firma!==JSON.stringify({...D.documento,revision:0})){firma='';anteprima();return;}
     let boxes=o.boxes;
     if(o.tipo==='misure'){const r=richiestaMisure;if(!r||r.id!==o.richiesta||r.slideId!==s.id)return;richiestaMisure=null;if(r.nome!=='conserva')boxes=boxes.map(v=>v.id===r.blockId?{...v,box:ancoraScelta(v.box,r.nome)}:v);}
     if(occupato||D.bloccato)return;try{op({tipo:'posizionaBlocchi',boxes},{struttura:true});if(o.tipo==='geometria')frame.contentWindow.postMessage({presenta:canale,tipo:'geometriaApplicata',richiesta:o.richiesta,firma:o.firma},'*');}catch(e){firma='';anteprima();throw e;}
    });if(e.data.tipo==='pronto'){if(richiestaMisure)frame.contentWindow.postMessage({presenta:canale,tipo:'misure',richiesta:richiestaMisure.id},'*');}
    if(e.data.tipo==='ingombro'&&e.data.slideId===posizione()?.slide.id&&e.data.firma===quadro?.editor?.firma&&firma===JSON.stringify({...D.documento,revision:0})){avviso.dataset.slideId=e.data.slideId;avviso.hidden=!e.data.overflow;avviso.textContent='Parte del contenuto non entra nella slide o nel riquadro: allarga il riquadro, riduci il testo o dividi la slide.';}
    if(e.data.tipo==='errore')window.toast?.('Anteprima: '+e.data.error,false);if(e.data.tipo==='pronto'&&e.data.errors?.length)window.toast?.('Ci sono formule da correggere nella slide.',false);}});
  window.ZainoPresenta={selezionaOggetto:scegliBlocco,selezionaSlide:scegliSlide,get slideSelezionata(){return slideId;},get bloccoSelezionato(){return bloccoId;},nuova,apri,flush:()=>salvaTutto(),molla,importa,modifica,chiudi,presenta,get documento(){return D.documento;},get daSalvare(){return !!inputAperto?.errore?.textContent||D.sporco||D.salvando;},get regia(){return regia;}};
  api.onCambiata(o=>{if(o.corso===corso)azione(ricaricaLista);});api.onSessione(o=>{regia=o.regia;if(regia?.corso!==corso)regia=null;disegnaGobbo();});
  api.onChiudi(o=>azione(async()=>{try{await salvaTutto();await D.transizione(()=>{});if(window.ZainoTuning&&!await ZainoTuning.consentiUscita()){await api.comando({azione:'chiusuraPronta',id:o.id,errore:true});return;}await window.mappaFlush?.();await api.comando({azione:'chiusuraPronta',id:o.id});}catch(e){await api.comando({azione:'chiusuraPronta',id:o.id,errore:true});throw e;}}));
  window.addEventListener('studia:zaino-changed',()=>azione(contesto));window.addEventListener('studia:sidebar-updated',sidebar);
  window.addEventListener('banco-layout',()=>{if(window.bancoVisibile?.('presenta'))azione(async()=>{await contesto();anteprima();});});
  window.addEventListener('beforeunload',e=>{if(D.sporco||D.salvando){e.preventDefault();e.returnValue=false;azione(()=>salvaTutto());}});
  window.addEventListener('blur',()=>{if(D.sporco)azione(()=>salvaTutto());});
  setInterval(()=>{if(regia&&window.bancoVisibile?.('gobbo'))azione(async()=>{const r=await call({azione:'regia'});regia=r.regia;disegnaGobbo();});},1000);
  api.comando({azione:'editorPronto'});azione(contesto);disegna();
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',monta);else monta();
})();
