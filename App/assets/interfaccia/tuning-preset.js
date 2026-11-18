/* L'editor dei preset di TUNING che non sono stili della community: gli stili delle tabelle e le
 * disposizioni delle slide di PRESENTA.
 * La logica (validazione, nomi unici, protetti, file) sta in interfaccia/preset-tuning.js; qui si legge il
 * DOM, si chiama `ZainoPreset` e si fa quello che dice.
 *
 * Niente di disegnato qui. Inventario, controllo → componente dell'app che lo disegna già:
 *  · la finestra: `.tuning-finestra` con la testata `.tbar.media-head` e `details.tuning-identita`, quella
 *    di «Aspetto» (tuning.js, `apriAmbiente`): stesso titolo «Tipo · nome», stessa x e stessa spunta di sola
 *    icona di «Componenti Squig» (`ZainoSquigUI.comuni.icona`); la spunta salva e chiude;
 *  · anteprima e campi: `.squig-proprieta` › `.squig-anteprima` + `.squig-campi` a righe `.squig-riga`
 *    (squig/ui.css), come nelle finestre Squig e Drawably;
 *  · tendine e caselle: `label.presenta-campo` col `select` (chevron unico di tendine.css) o la casella,
 *    nella forma del `campo` di squig/ui.js, che non è esportato: qui ne vivono cinque righe uguali;
 *  · numeri: `<input type=number>` figlio diretto di `.presenta-campo`, freccine native, unità dentro col
 *    `conUnita` di `ZainoSquigUI.comuni` (classi note-tabella-* di appunti/tabelle.css);
 *  · colori: il bottone `.zaino-colore` con la palette Tailwind (`ZainoPalette.campione`/`apri`), come il
 *    `campoColore` di Squig, che però non offre «Nessuno»: qui sì, perché uno sfondo può mancare;
 *  · allineamento e posizione nella cella: `ZainoTipografia.sceltaAllineamento`, orizzontale e verticale,
 *    quelle del dialogo delle tabelle;
 *  · l'anteprima di una tabella è la tabella VERA: `AppuntiTabelle.html`, la stessa che disegnano gli appunti;
 *  · l'anteprima di una disposizione è lo schema dei riquadri della finestra «Nuova slide» di PRESENTA
 *    (`.presenta-schema-modello`, presentazioni/editor.css), calcolato da `PresentaDisposizioni.esempio`: gli
 *    stessi riquadri che `disponi` darà alla slide. */
(function(){
 'use strict';
 const E=(t,txt,cls)=>{const e=document.createElement(t);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
 const copia=v=>JSON.parse(JSON.stringify(v));
 // Le disposizioni sullo schermo si chiamano LAYOUT (18 novembre 2026); il tipo interno resta «disposizione».
 const TITOLI={tabella:'Stile della tabella',disposizione:'Layout'},NOMI_CAMPO={tabella:'Nome dello stile',disposizione:'Nome del layout'},SALVA={tabella:'Salva stile',disposizione:'Salva layout'};
 const ESEMPIO=Object.freeze({version:1,header:true,rows:[['Organo','Funzione','Quanti'],['Cuore','Pompa il sangue','1'],['Polmoni','Scambiano i gas','2'],['Reni','Filtrano il sangue','2']]});
 // L'anteprima di una tessera e dell'editor: la stessa funzione, così la galleria non mente sull'editor.
 function campione(host,tipo,valore){
  const c=E('div');c.inert=true;host.replaceChildren(c);
  // Come ZainoStiliUI.anteprima: la tessera è un bottone, e maiuscole e spaziatura dei bottoni non devono passare al campione.
  Object.assign(c.style,{fontWeight:'400',letterSpacing:'normal',textTransform:'none'});
  if(tipo==='tabella'){c.style.padding='24px';c.innerHTML=AppuntiTabelle.html({...ESEMPIO,style:valore});return;}
  if(tipo==='disposizione'){
   const mini=E('div',undefined,'presenta-schema-modello');c.append(mini);
   for(const r of PresentaDisposizioni.esempio(valore)){const segno=E('i');Object.assign(segno.style,{left:r.box.x+'%',top:r.box.y+'%',width:r.box.width+'%',height:r.box.height+'%'});segno.dataset.titolo=String(r.tipo==='title');segno.dataset.media=String(r.tipo==='image');mini.append(segno);}
   return;
  }
  throw Error('Anteprima non disponibile.');
 }
 const VERT={top:'start',middle:'center',bottom:'end'},VERT_INV={start:'top',center:'middle',end:'bottom'};
 let finestra=null;
 function aperta(){return !!finestra?.open;}
 function apri({tipo,bozza,nuova=false,salvata=()=>{}}){
  if(aperta())return;
  const {conUnita,riga,icona}=window.ZainoSquigUI.comuni,ultimo=document.activeElement;
  const voce={id:bozza.id||crypto.randomUUID(),nome:bozza.nome};let valore=copia(bozza.valore),modificato=!!nuova;
  const d=finestra=E('dialog',undefined,'tuning-finestra tbar-ctl'),bar=E('div',undefined,'tbar media-head'),titolo=E('strong');
  function intesta(){titolo.textContent=TITOLI[tipo]+' · '+voce.nome;d.setAttribute('aria-label',titolo.textContent);}intesta();
  const output=E('output');output.setAttribute('role','status');
  const corpo=E('div',undefined,'squig-proprieta tuning-preset-corpo'),anteprima=E('div',undefined,'squig-anteprima'),campi=E('div',undefined,'squig-campi');corpo.append(anteprima,campi);
  function chiudi(){if(modificato&&!confirm('Ci sono modifiche non salvate. Vuoi scartarle?'))return;modificato=false;d.close();}
  // Di sola icona, come «Componenti Squig»: x che chiude (chiedendo se c'è da scartare) e spunta che salva e chiude.
  const conErrore=fn=>()=>{try{fn();}catch(e){output.textContent=e.message;}};
  const salva=icona(SALVA[tipo],'check',conErrore(()=>{
   ZainoPreset.salva(tipo,{id:voce.id,nome:nome.value,valore});modificato=false;d.close();salvata(voce.id);
  }));
  bar.append(titolo,E('span',undefined,'tbspazio'),icona('Chiudi','x',conErrore(chiudi)),salva);
  function aggiorna(){try{campione(anteprima,tipo,ZainoPreset.valida(tipo,valore));output.textContent='';salva.disabled=false;}catch(e){output.textContent=e.message;salva.disabled=true;}}
  function cambia(k,v){if(v===undefined||v===null||v===''||v===false)delete valore[k];else valore[k]=v;modificato=true;aggiorna();ritocca();}
  // La forma del `campo` di squig/ui.js: etichetta sopra, `select` o casella o numero dentro `.presenta-campo`.
  function campo(nomeCampo,v,fn,{opzioni,tipo:t='text',min,max,step,unita}={}){
   const label=E('label',undefined,'presenta-campo'),input=E(opzioni?'select':'input');input.setAttribute('aria-label',nomeCampo);label.append(E('span',nomeCampo));
   if(opzioni)for(const [x,testo]of opzioni)input.add(new Option(testo,x));else{input.type=t;if(min!==undefined)input.min=min;if(max!==undefined)input.max=max;if(step!==undefined)input.step=step;}
   if(t==='checkbox')input.checked=!!v;else input.value=v??'';
   input.onchange=()=>{if(!input.checkValidity()){input.reportValidity();return;}fn(t==='checkbox'?input.checked:t==='number'?(input.value===''?undefined:Number(input.value)):input.value);};
   if(unita)conUnita(label,input,unita);else label.append(input);return label;
  }
  function campoColore(nomeCampo,v,fn,{nessuno=true,base}={}){
   const label=E('label',undefined,'presenta-campo'),bt=E('button',undefined,'tbtn zaino-colore');bt.type='button';bt.setAttribute('aria-label',nomeCampo);bt.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(bt,v||base||'none');
   bt.onclick=()=>ZainoPalette.apri({ancora:bt,nome:nomeCampo,valore:bt.value,nessuno:nessuno?'Nessuno':undefined,valido:()=>d.open,onSelect:x=>{ZainoPalette.campione(bt,x);fn(x==='none'?undefined:x);}});
   label.append(E('span',nomeCampo),bt);return label;
  }
  let aperto=null;
  function popup(classe,contenuto,x,y){aperto?.remove();const p=E('div',undefined,'popmenu presenta-menu '+classe);p.popover='auto';p.append(contenuto);d.append(p);p.showPopover();const r=p.getBoundingClientRect();p.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';p.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';p.addEventListener('toggle',e=>{if(e.newState==='closed')p.remove();});aperto=p;return p;}
  const typo=ZainoTipografia.crea({popup,contesto:()=>()=>d.open});
  let ritocca=()=>{};
  // Il nome è il primo campo (un preset ha solo quello: niente «Nome, autore e licenza» da ripiegare).
  const campoNome=campo(NOMI_CAMPO[tipo],voce.nome,()=>{}),nome=campoNome.querySelector('input');nome.maxLength=40;nome.oninput=()=>{modificato=true;};campi.append(riga(campoNome));
  if(tipo==='tabella'){
   const distanza=campo('Distanza',valore.borderGap,x=>cambia('borderGap',x),{tipo:'number',min:1,max:20,step:1,unita:'px'});
   // «Sinistra» e «In alto» sono quelli di una tabella senza stile: scriverli non cambierebbe niente, quindi non si scrivono.
   const allineamento=typo.sceltaAllineamento('Allineamento',valore.align||'left',false,x=>cambia('align',x==='left'?undefined:x));allineamento.prepend(E('span','Allineamento'));
   const posizione=typo.sceltaAllineamento('Posizione nella cella',VERT[valore.verticalAlign||'top'],true,x=>cambia('verticalAlign',VERT_INV[x]==='top'?undefined:VERT_INV[x]));posizione.prepend(E('span','Posizione nella cella'));
   campi.append(
    riga(campo('Bordi',valore.borderMode||'rows',x=>cambia('borderMode',x),{opzioni:[['rows','Fra le righe'],['grid','Griglia'],['none','Nessuno']]}),
     campo('Tratto',valore.borderStyle||'solid',x=>cambia('borderStyle',x),{opzioni:[['solid','Continuo'],['dashed','Tratteggiato'],['dotted','Puntinato']]}),
     campo('Spessore',valore.borderWidth??1,x=>cambia('borderWidth',x),{tipo:'number',min:0,max:6,step:.5,unita:'px'}),distanza),
    riga(campoColore('Colore del bordo',valore.borderColor,x=>cambia('borderColor',x),{nessuno:false,base:'#999999'}),campoColore('Sfondo',valore.background,x=>cambia('background',x)),
     campoColore('Fondo dell’intestazione',valore.headerBackground,x=>cambia('headerBackground',x)),campoColore('Testo dell’intestazione',valore.headerColor,x=>cambia('headerColor',x))),
    riga(allineamento,posizione,campo('Testo come codice',valore.code,x=>cambia('code',x),{tipo:'checkbox'})));
   for(const e of [allineamento,posizione,posizione.nextElementSibling])e?.classList.add('tuning-preset-stretto');
   // La distanza fra i tratti vale solo per un tratto tratteggiato o puntinato (come nel dialogo delle tabelle).
   ritocca=()=>{const i=distanza.querySelector('input');i.disabled=!['dashed','dotted'].includes(valore.borderStyle)||valore.borderMode==='none';};
  }
  if(tipo==='disposizione'){
   /* Tre zone, quattro numeri ciascuna, in percentuali della slide; la zona delle immagini si può spegnere
      (le immagini stanno allora coi testi). Un numero vuoto o una zona che esce dalla slide è un errore
      DETTO sotto la testata, e la spunta «Salva layout» si spegne: ZainoPreset non salverebbe comunque. */
   const LATI=[['x','X'],['y','Y'],['width','larghezza'],['height','altezza']],NOMI={titolo:'Titolo',immagini:'Immagini',testi:'Testi'},ultima={immagini:valore.immagini||{x:7,y:29,width:40,height:59}};
   const zona=k=>LATI.map(([l,n])=>campo(NOMI[k]+' · '+n,valore[k]?.[l]??ultima[k]?.[l],x=>{valore[k]={...valore[k],[l]:x};if(x===undefined)delete valore[k][l];modificato=true;aggiorna();},{tipo:'number',min:0,max:100,step:.5,unita:'%'}));
   const immagini=zona('immagini'),propria=campo('Zona per le immagini',!!valore.immagini,x=>{if(x)valore.immagini={...ultima.immagini};else{ultima.immagini=valore.immagini||ultima.immagini;valore.immagini=null;}modificato=true;aggiorna();ritocca();},{tipo:'checkbox'});
   propria.classList.add('tuning-preset-stretto');
   const spazio=campo('Spazio fra gli oggetti',valore.spazio,x=>{valore.spazio=x;modificato=true;aggiorna();},{tipo:'number',min:0,max:100,step:.5,unita:'%'});spazio.classList.add('tuning-preset-quarto');
   // La casella su una riga sua: nella riga dei numeri spostava le quattro colonne delle immagini rispetto alle altre.
   campi.append(riga(...zona('titolo')),riga(propria),riga(...immagini),riga(...zona('testi')),riga(spazio));
   ritocca=()=>{for(const l of immagini)l.querySelector('input').disabled=!valore.immagini;};
  }
  d.append(bar,output,corpo);
  d.addEventListener('keydown',e=>e.stopPropagation());d.addEventListener('cancel',e=>{e.preventDefault();if(!ZainoPalette.aperta())chiudi();});
  d.addEventListener('close',()=>{d.remove();if(finestra===d)finestra=null;ultimo?.focus?.();});
  document.body.append(d);d.showModal();aggiorna();ritocca();modificato=!!nuova;if(nuova){nome.focus();nome.select();}
 }
 window.ZainoTuningPreset={apri,aperta,campione,TITOLI};
})();
