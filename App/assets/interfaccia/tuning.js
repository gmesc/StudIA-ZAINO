/* TUNING modifica la raccolta; applicare un tema resta una scelta dell'editor. */
(function(){
 'use strict';
 const R=ZainoRaccolta,M=PresentaModello,S=ZainoStili,host=document.getElementById('tuningPane');
 const E=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
 const nomi={mappa:'Mappe',slide:'Slide',navbar:'Navbar'};
 /* I preset che non sono stili della community (stili delle tabelle, disposizioni delle slide): un file loro e un editor loro
    (interfaccia/preset-tuning.js, tuning-preset.js), ma la stessa galleria, le stesse tessere e lo stesso
    menu «…». Si aprono da fuori con ZainoTuning.apri('tabella') o ZainoTuning.apri('disposizione').
    Le disposizioni l'utente le chiama LAYOUT (18 novembre 2026, come la sezione di PRESENTA): il tipo
    interno e il file restano «disposizione», le parole sullo schermo dicono «layout». */
 const NOMI_PRESET={tabella:'Tabelle',disposizione:'Layout'},PAROLE={tabella:['stile','stili'],disposizione:['layout','layout']},NUOVO={tabella:'Nuovo stile',disposizione:'Nuovo layout'},NESSUNO={tabella:'Nessuno stile da mostrare.',disposizione:'Nessun layout da mostrare.'},SALVATO={tabella:'Stile salvato.',disposizione:'Layout salvato.'},preset=t=>Object.hasOwn(NOMI_PRESET,t);
 let tipo='mappa',ricerca='',corrente=null,caricamento=0,mostrato=false,daAprire=null;
 let righe=[],errori=new Map(),lista,stato,conta;
 /* Una scheda nascosta misura 0: la scala non si tocca (gesti 2: passando a un'altra scheda delle Impostazioni si riscriveva
    sette volte lo style delle anteprime nascoste). */
 const osservatore=new ResizeObserver(entries=>{for(const e of entries)if(e.contentRect.width>0)e.target.style.setProperty('--tuning-scala',e.contentRect.width/520);});
 const sporco=()=>modificato;
 let confermaUscita=null;
 function consentiUscita(){
  if(!modificato)return true;
  if(!confermaUscita)confermaUscita=ZainoFinestra.chiediConferma('Modifiche non salvate','Scartare le modifiche allo stile?','Scarta').then(ok=>{if(ok)modificato=false;return ok;}).finally(()=>{confermaUscita=null;});
  return confermaUscita;
 }
 async function rinomina(r){
  const t=tipo,v=preset(t),attuale=v?r.nome:r.pacchetto.nome;
  const nome=(await askText('Rinomina',attuale))?.trim();if(!nome||nome===attuale)return;
  if(v)ZainoPreset.salva(t,{...r,nome});
  else{
   const p=await verifica({...r.pacchetto,nome});
   if(R.elenco(t,true).some(x=>x.id!==r.id&&x.pacchetto.nome.toLocaleLowerCase('it')===nome.toLocaleLowerCase('it')))throw Error('Esiste già uno stile con questo nome.');
   R.cambia({tipo:'salva',id:r.id,pacchetto:p});await carica();
  }
 }
 function bottone(txt,fn){const b=E('button',txt,'tbtn');b.type='button';b.onclick=()=>{try{const p=fn();if(p?.catch)p.catch(e=>messaggio(e.message));}catch(e){messaggio(e.message);}};return b;}
 /* Chiudi e salva nella testata degli editor: di SOLA ICONA (x e spunta), come «Componenti Squig»
    (squig/ui.js, `icona`): un .tbtn con l'icona di UiIcone, il nome in aria-label e tooltip. */
 function icona(nome,simbolo,fn){const b=bottone('',fn);UiIcone.imposta(b,simbolo,nome);b.setAttribute('aria-label',nome);return b;}
 async function verifica(p){const r=await vault.stili.verifica(p.tipo,JSON.stringify(p));if(!r.stile)throw Error(r.error||'Stile non valido.');return r.stile;}
 let timerConferma;
 function messaggio(s,salvato=false){
  clearTimeout(timerConferma);
  stato.classList.toggle('tuning-salvato',salvato);
  stato.textContent=s;
  if(salvato)timerConferma=setTimeout(()=>messaggio(''),3400);
 }
 /* Una tessera della galleria: anteprima che apre, nome, provenienza e il menu «…». La prima voce del menu
    è anche il clic sull'anteprima. Stili della community e preset passano tutti da qui. */
 function tessera({id,nome,personale,voci,disegna,errore}){
  const card=E('article',undefined,'tuning-card');card.dataset.stileId=id;
  const [primo,azione,spento]=voci[0],apri=bottone('',azione);apri.className='tbtn tuning-apri';apri.setAttribute('aria-label',primo+' · '+nome);apri.disabled=!!spento;
  const img=E('div',undefined,'stili-campione tuning-campione');img.setAttribute('aria-hidden','true');apri.append(img);
  const fondo=E('div',undefined,'tuning-card-fondo');
  const altro=icona('Comandi di '+nome,'ellipsis',()=>menu(nome,voci,altro));altro.setAttribute('aria-haspopup','menu');altro.setAttribute('aria-expanded','false');fondo.append(E('strong',nome),altro);
  if(personale)fondo.append(E('span','Personale','tuning-card-info'));
  card.append(apri,fondo);lista.append(card);
  if(errore)img.textContent=errore;else try{disegna(img);osservatore.observe(img);}catch(e){img.textContent=e.message;}
 }
 /* La scala delle anteprime si scrive SUBITO, alla nascita delle tessere (gesti 2, punto 8): prima arrivava solo dal
    ResizeObserver, un fotogramma dopo, e nel frattempo il disegno largo 520 px stava nella tessera senza scala, tagliato, coi
    testi grandi. Le tessere della galleria sono larghe uguali: se ne misura una. L'osservatore resta per i cambi di misura. */
 function scalaSubito(){const t=[...lista.querySelectorAll('.tuning-campione')],w=t[0]?.getBoundingClientRect().width;if(w>0)for(const k of t)k.style.setProperty('--tuning-scala',w/520);}
 function ridisegna(){ridisegnaTessere();scalaSubito();}
 function ridisegnaTessere(){
  for(const e of lista.querySelectorAll('.stili-campione'))osservatore.unobserve(e);
  lista.replaceChildren();
  if(preset(tipo))return ridisegnaPreset();
  const filtrate=righe.filter(r=>r.pacchetto.tipo===tipo&&r.pacchetto.nome.toLocaleLowerCase('it').includes(ricerca.toLocaleLowerCase('it')));
  conta.textContent=filtrate.length+' '+(filtrate.length===1?'stile':'stili');
  for(const r of filtrate.sort((a,b)=>Number(R.preinstallato(b))-Number(R.preinstallato(a)))){
   if(!R.preinstallato(r)&&!lista.querySelector('h3'))lista.append(E('h3','Personali'));
   // Le modifiche a un preinstallato passano dalla sua copia personale.
   const voci=[['Clona',()=>nuovo(R.clona(righe,r.id)),errori.has(r.id)],['Esporta',()=>esporta(r)]];
   if(!R.preinstallato(r))voci.unshift(['Modifica',()=>seleziona(r.id),errori.has(r.id)]),voci.push(['Rinomina',()=>rinomina(r)],['Elimina',async()=>{if(await ZainoFinestra.chiediConferma('Elimina stile','Eliminare «'+r.pacchetto.nome+'» dalla raccolta?','Elimina')){R.cambia({tipo:'elimina',id:r.id});righe=R.elenco(null,true);ridisegna();}}]);
   tessera({id:r.id,nome:r.pacchetto.nome,personale:!R.preinstallato(r),voci,errore:errori.get(r.id),disegna:img=>ZainoStiliUI.anteprima(img,r.pacchetto.tipo,r.pacchetto.stile)});
  }
  if(!filtrate.length)lista.append(E('p','Nessuno stile da mostrare. Crea un nuovo stile o importa un file.','tuning-vuoto'));
 }
 /* I preset: i preinstallati si CLONANO soltanto (la logica che lo impone è ZainoPreset: qui il menu non
    offre ciò che il modulo rifiuterebbe), quelli dell'utente si modificano, clonano ed eliminano. */
 function ridisegnaPreset(){
  let voci;try{voci=ZainoPreset.elenco(tipo);}catch(e){conta.textContent='';lista.append(E('p',e.message,'tuning-vuoto'));messaggio(e.message);return;}
  const filtrate=voci.filter(v=>v.nome.toLocaleLowerCase('it').includes(ricerca.toLocaleLowerCase('it'))),[uno,molti]=PAROLE[tipo];
  conta.textContent=filtrate.length+' '+(filtrate.length===1?uno:molti);
  for(const v of filtrate.sort((a,b)=>Number(b.protetto)-Number(a.protetto))){
   if(!v.protetto&&!lista.querySelector('h3'))lista.append(E('h3','Personali'));
   const comandi=[['Clona',()=>apriPreset(ZainoPreset.clona(tipo,v.id),true)]];
   if(!v.protetto)comandi.unshift(['Modifica',()=>apriPreset(v,false)]),comandi.push(['Rinomina',()=>rinomina(v)],['Elimina',async()=>{if(await ZainoFinestra.chiediConferma('Elimina','Eliminare «'+v.nome+'»?','Elimina'))ZainoPreset.elimina(tipo,v.id);}]);
   tessera({id:v.id,nome:v.nome,personale:!v.protetto,voci:comandi,disegna:img=>ZainoTuningPreset.campione(img,tipo,v.valore)});
  }
  if(!filtrate.length)lista.append(E('p',NESSUNO[tipo],'tuning-vuoto'));
 }
 function apriPreset(bozza,nuova){if(finestra?.open||ZainoTuningPreset.aperta())return;const t=tipo;ZainoTuningPreset.apri({tipo,bozza,nuova,salvata:()=>messaggio(SALVATO[t],true)});}
 window.addEventListener('zaino-preset-cambiati',e=>{if(mostrato&&e.detail?.tipo===tipo)ridisegna();});
 async function carica(conferma=''){
  const n=++caricamento;messaggio('Caricamento degli stili…');
  try{
   const nuove=R.elenco(null,true),risultati=await Promise.all(nuove.map(async r=>{try{await verifica(r.pacchetto);return null;}catch(e){return [r.id,e.message];}}));
   if(n!==caricamento)return;righe=nuove;errori=new Map(risultati.filter(Boolean));ridisegna();messaggio(errori.size?'Alcuni stili non sono leggibili: gli errori sono indicati nelle tessere.':conferma,!errori.size&&!!conferma);
   const id=daAprire;daAprire=null;if(id&&!finestra?.open)seleziona(id);
  }catch(e){if(n===caricamento){messaggio(e.message);lista.replaceChildren(E('p','Raccolta non disponibile. I dati salvati sono conservati.'));}}
 }
 async function nuovo(p=R.nuovo(tipo)){
  if(finestra?.open||modificato&&!await consentiUscita())return;corrente={id:crypto.randomUUID(),pacchetto:p,nuovo:true,nascosto:false};apriAmbiente();
 }
 function nuovoQui(){if(preset(tipo))apriPreset(ZainoPreset.nuovo(tipo),true);else nuovo();}
 // Un preinstallato non si modifica: chi lo apre da fuori (ZainoTuning.apri, «Personalizza in TUNING») trova la sua copia da salvare.
 async function seleziona(id){if(finestra?.open||modificato&&!await consentiUscita())return;const r=righe.find(r=>r.id===id);if(!r)return;if(errori.has(id)){messaggio(errori.get(id));return;}if(R.preinstallato(r))return nuovo(R.clona(righe,id));corrente=r;apriAmbiente();}
 async function esporta(r){const p=await verifica(r.pacchetto),res=await vault.stili.esporta(p.tipo,JSON.stringify(p));if(res.error)throw Error(res.error);if(res.ok)messaggio('File esportato.');}
 function menu(nome,voci,ancora){
  document.querySelector('.tuning-menu')?.remove();const pop=E('div',undefined,'popmenu tuning-menu tbar-ctl');pop.popover='auto';pop.setAttribute('role','menu');pop.setAttribute('aria-label','Comandi di '+nome);
  for(const [testo,fn,spento]of voci){const b=bottone(testo,()=>{pop.hidePopover();return fn();});b.setAttribute('role','menuitem');b.disabled=!!spento;pop.append(b);}
  host.append(pop);pop.showPopover();const box=ancora.getBoundingClientRect(),rect=pop.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(innerWidth-rect.width-8,box.right-rect.width))+'px';pop.style.top=Math.max(8,Math.min(innerHeight-rect.height-8,box.bottom+4))+'px';ancora.setAttribute('aria-expanded','true');
  pop.addEventListener('toggle',e=>{if(e.newState==='closed'){ancora.setAttribute('aria-expanded','false');ancora.focus();pop.remove();}});
  pop.onkeydown=e=>{const bs=[...pop.querySelectorAll('button:not(:disabled)')],i=bs.indexOf(document.activeElement);if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();bs[e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:bs.length-1))%bs.length].focus();}};pop.querySelector('button:not(:disabled)')?.focus();
 }
 let finestra=null,ambienteFrame=null,modificato=false,origine=null,ultimoFocus=null;
 function datiAmbiente(w){if(w!==ambienteFrame?.contentWindow)throw Error('Ambiente non disponibile.');return M.copia(corrente.pacchetto);}
 async function framePresenta(w){datiAmbiente(w);const r=await vault.presentazioni.comando({azione:'frame'});if(!r.ok)throw Error(r.error);return r.url;}
 async function vistaDemo(w,documento){datiAmbiente(w);const r=await vault.presentazioni.comando({azione:'vistaStile',documento});if(!r.ok)throw Error(r.error);const url=await framePresenta(w),base=new URL('../assets/presentazioni/carte/',url).href;r.documento.html=r.documento.html.replace(/src="carte\//g,'src="'+base);for(const k of Object.keys(M.CARTE))r.immagini['carte/'+k+'.png']=new URL('assets/presentazioni/carte/'+k+'.png',document.baseURI).href;return r;}

 function pronto(w){datiAmbiente(w);for(const b of finestra.querySelectorAll('[data-attendi-editor]'))b.disabled=false;}
 function cambiato(w){datiAmbiente(w);modificato=true;}
 /* «Carica sfondo…» non sta più nella testata (richiesta dell'utente del 18 novembre 2026): è un bottone delle
    impostazioni, nell'iframe (la sezione Sfondo della slide, la griglia della mappa), che chiama questo. */
 async function sfondoAmbiente(w){
  const p=await w.ZainoTuningAmbiente.leggi();datiAmbiente(w);
  ZainoSfondiUI.apri({tipo:corrente.pacchetto.tipo,valore:p.stile.sfondoPersonale,conferma:s=>{if(w!==ambienteFrame?.contentWindow)throw Error('L’editor è cambiato. Riapri lo sfondo.');w.ZainoTuningAmbiente.sfondo(s);modificato=true;}});
 }
 async function chiudiAmbiente(){if(modificato&&!await consentiUscita())return;
  const dalBanco=tipo==='mappa'&&document.getElementById('settingsModal').dataset.provenienza==='mappa';
  finestra.close(dalBanco?'banco':'');
  if(dalBanco)document.getElementById('settingsClose').click();
 }
 // La spunta salva e CHIUDE, come nelle altre finestre; se lo stile non si salva, la finestra resta aperta con l'errore.
 async function salvaAmbiente(){
  const w=ambienteFrame.contentWindow,p=await verifica(await w.ZainoTuningAmbiente.leggi());
  if(!finestra?.open||w!==ambienteFrame.contentWindow)return;
  R.cambia({tipo:'salva',id:corrente.id,pacchetto:p});corrente={...corrente,pacchetto:p,nuovo:false};modificato=false;finestra.close();await carica('Stile salvato.');
 }
 function apriAmbiente(){
  ultimoFocus=document.activeElement;origine=M.copia(corrente.pacchetto);modificato=!!corrente.nuovo;
  finestra=E('dialog',undefined,'tuning-finestra tbar-ctl');finestra.setAttribute('aria-label','Aspetto · '+corrente.pacchetto.nome);
  const bar=E('div',undefined,'tbar media-head'),titolo=E('strong','Aspetto · '+nomi[corrente.pacchetto.tipo]),nome=E('input'),autore=E('input');nome.value=origine.nome;nome.maxLength=40;nome.setAttribute('aria-label','Nome dello stile');autore.value=origine.autore||'';autore.maxLength=80;autore.setAttribute('aria-label','Autore');
  /* «Nome e autore» è CHIUSO all'apertura, anche per uno stile nuovo, e la licenza non si chiede più (richiesta
     dell'utente del 18 novembre 2026: gli stili si distribuiscono tutti aperti e gratis). Quella che uno stile ha
     già — l'MIT dei preinstallati Squig, quella di un file importato — resta nel pacchetto (`metadati`). */
  const identita=identitaStile([['Nome',nome],['Autore',autore]],()=>{modificato=true;});
  // ⚠️ Niente avviso fisso sotto la testata («Lo stile viene ricavato dalla slide selezionata.», tolto il 18 novembre 2026): qui solo gli errori.
  const output=E('output');output.setAttribute('role','status');
  const salva=icona('Salva stile','check',()=>salvaAmbiente().catch(e=>output.textContent=e.message));salva.disabled=true;salva.dataset.attendiEditor='';ZainoFinestra.barra({dentro:bar,titolo,chiudi:icona('Chiudi','x',chiudiAmbiente),conferma:salva});// la barra di tutte le finestre: la x rossa al passaggio
  ambienteFrame=E('iframe');ambienteFrame.title='Editor demo · '+nomi[corrente.pacchetto.tipo];ambienteFrame.src='assets/interfaccia/tuning-ambiente.html';
  finestra.append(bar,identita,output,ambienteFrame);finestra.addEventListener('cancel',e=>{e.preventDefault();chiudiAmbiente();});finestra.addEventListener('close',()=>{const fuoco=finestra.returnValue==='banco'?document.getElementById('mVista'):ultimoFocus;finestra.remove();finestra=ambienteFrame=null;modificato=false;fuoco?.focus();});
  finestra.metadati=()=>({nome:nome.value,...(autore.value.trim()?{autore:autore.value.trim()}:{}),...(origine.licenza?{licenza:origine.licenza}:{})});
  /* Il fuoco all'apertura va alla FINESTRA, non alla x (cancelletto del 19 novembre 2026: in Mappe, Slide e Navbar cadeva sulla
     x, in Tabella e Layout no). Lo stesso nei cinque editor: Invio o Spazio non chiudono per sbaglio, Tab entra nei comandi. */
  document.body.append(finestra);finestra.showModal();ZainoFinestra.fuoco(finestra);
 }
 function label(nome,input){const l=E('label',nome);l.append(input);return l;}
 /* Il riquadro «Nome e autore» (stili della community) o «Nome» (preset, tuning-preset.js): uno solo per tutti gli
    editor di TUNING, chiuso all'apertura. campi: [[etichetta, input]]. */
 function identitaStile(campi,cambiato){
  const d=E('details',undefined,'tuning-identita');d.append(E('summary',campi.map(([n],i)=>i?n.toLocaleLowerCase('it'):n).join(' e ')));
  for(const [n,i]of campi){d.append(label(n,i));i.addEventListener('input',cambiato);}return d;
 }
 function metadati(w){datiAmbiente(w);return finestra.metadati();}
 async function importa(file){
  if(!file||modificato&&!await consentiUscita())return;if(file.size>3*1024*1024)throw Error('Il file supera 3 MiB.');
  let p;try{p=JSON.parse((await file.text()).replace(/^\uFEFF/,''));}catch(_){throw Error('JSON non leggibile.');}if(!p||!nomi[p.tipo])throw Error('Il file deve essere uno stile di mappa, slide o navbar.');p=await verifica(p);
  R.cambia({tipo:'salva',id:crypto.randomUUID(),pacchetto:p});tipo=p.tipo;ricerca='';aggiornaFiltri();await carica();messaggio('Stile importato. Apri … → Modifica per modificarlo.');
 }
 let filtri,cerca,nuovoButton,importaButton;
 function aggiornaFiltri(){importaButton.hidden=preset(tipo);nuovoButton.textContent=NUOVO[tipo]||'Nuovo stile';for(const b of filtri.children)b.setAttribute('aria-pressed',String(b.dataset.tipo===tipo));cerca.value=ricerca;}
 function prepara(){
  const testa=E('div',undefined,'tuning-testa'),testi=E('div');testi.append(E('h2','Il tuo ZAINO, il tuo stile'),E('p','Scegli uno stile, personalizzalo e ritrovalo negli editor.','tuning-nota'));
  const az=E('div',undefined,'tuning-toolbar'),file=E('input');file.type='file';file.accept='.json,application/json';file.hidden=true;file.id='tuningFile';file.onchange=()=>{const f=file.files[0];file.value='';importa(f).catch(e=>messaggio(e.message));};
  nuovoButton=bottone('Nuovo stile',nuovoQui);importaButton=bottone('Importa stile…',()=>file.click());az.append(nuovoButton,importaButton);
  const kit=bottone('Scarica kit chatbot…',async()=>{kit.disabled=true;messaggio('Scegli dove salvare il kit…');try{const r=await vault.stili.kit();if(r.error)throw Error(r.error);messaggio(r.annullato?'Download annullato.':'Kit salvato. Scompatta lo ZIP: contiene schema, esempi, prompt e guida per la community.');}finally{kit.disabled=false;}});kit.id='tuningKit';kit.title='Schema, esempi, prompt multimodale e guida per la community · ZIP';az.append(kit);
  testa.append(testi,az);filtri=E('div',undefined,'tuning-tipi');filtri.setAttribute('role','group');filtri.setAttribute('aria-label','Tipo di stile');
  for(const [k,n]of Object.entries({...nomi,...NOMI_PRESET})){const b=bottone(n,async()=>{if(modificato&&!await consentiUscita())return;if(k!==tipo&&stato.classList.contains('tuning-salvato'))messaggio('');tipo=k;corrente=null;aggiornaFiltri();ridisegna();});b.dataset.tipo=k;filtri.append(b);}
  const ricercaBox=E('div',undefined,'tuning-filtri');cerca=E('input');cerca.type='search';cerca.oninput=()=>{ricerca=cerca.value;ridisegna();};
  conta=E('span',undefined,'tuning-conteggio');ricercaBox.append(filtri,label('Cerca uno stile',cerca),conta);
  const corpo=E('div',undefined,'tuning-corpo');lista=E('div',undefined,'tuning-gallery');lista.setAttribute('aria-label','Galleria degli stili');corpo.append(lista);stato=E('output',undefined,'tuning-stato');stato.setAttribute('role','status');host.append(testa,file,ricercaBox,stato,corpo);aggiornaFiltri();
 }
 function mostra(){if(!mostrato){prepara();mostrato=true;}if(!sporco())carica();}
 async function apri(t,id){if(modificato&&!await consentiUscita()||ZainoTuningPreset.aperta())return;if(nomi[t]||preset(t))tipo=t;corrente=null;daAprire=id||null;ricerca='';
  const impostazioni=document.getElementById('settingsModal'),dalBanco=t==='mappa'&&impostazioni.hidden&&window.bancoVisibile?.('mappa');
  document.getElementById('settingsBtn').click();if(dalBanco)impostazioni.dataset.provenienza='mappa';document.querySelector('[data-tab=tuning]').click();if(mostrato){aggiornaFiltri();ridisegna();}}
 window.ZainoTuning={mostra,apri,consentiUscita,datiAmbiente,framePresenta,vistaDemo,pronto,cambiato,sfondoAmbiente,metadati,identitaStile};
 new MutationObserver(()=>{if(!document.getElementById('settingsModal').hidden&&document.getElementById('settingsModal').dataset.tuning==='true')mostra();}).observe(document.getElementById('settingsModal'),{attributes:true,attributeFilter:['hidden']});
 if(document.getElementById('settingsModal').dataset.tuning==='true')mostra();
})();
