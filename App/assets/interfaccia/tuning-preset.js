/* L'editor dei preset di TUNING che non sono stili della community: gli stili delle tabelle e le
 * disposizioni delle slide di PRESENTA.
 * La logica (validazione, nomi unici, protetti, file) sta in interfaccia/preset-tuning.js; qui si legge il
 * DOM, si chiama `ZainoPreset` e si fa quello che dice.
 *
 * Niente di disegnato qui. Inventario, controllo → componente dell'app che lo disegna già:
 *  · la finestra: `.tuning-finestra` con la testata `.tbar.media-head` e `details.tuning-identita` («Nome», chiuso), quella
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
  const c=E('div');c.inert=true;const precedente=host.querySelector(':scope > [data-campione]');c.dataset.campione='';if(precedente)precedente.replaceWith(c);else host.prepend(c);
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
  const voce={id:bozza.id||crypto.randomUUID(),nome:bozza.nome,spazioPx:bozza.spazioPx};let valore=copia(bozza.valore),modificato=!!nuova;
  const d=finestra=E('dialog',undefined,'tuning-finestra tbar-ctl'),bar=E('div',undefined,'tbar media-head'),titolo=E('strong');
  function intesta(){titolo.textContent=TITOLI[tipo]+' · '+voce.nome;d.setAttribute('aria-label',titolo.textContent);}intesta();
  const output=E('output');output.setAttribute('role','status');
  // Come gli altri editor di TUNING: anteprima sopra, impostazioni in basso nell'area comune (.tuning-impostazioni).
  const corpo=E('div',undefined,'squig-proprieta tuning-preset-corpo'),anteprima=E('div',undefined,'squig-anteprima'),campi=E('div',undefined,'squig-campi tuning-impostazioni');corpo.append(anteprima,campi);
  let righelli=null;
  async function chiudi(){if(modificato&&!await ZainoFinestra.chiediConferma('Modifiche non salvate','Scartare le modifiche?','Scarta'))return;modificato=false;d.close();}
  // Di sola icona, come «Componenti Squig»: x che chiude (chiedendo se c'è da scartare) e spunta che salva e chiude.
  const conErrore=fn=>()=>{try{fn();}catch(e){output.textContent=e.message;}};
  const salva=icona(SALVA[tipo],'check',conErrore(()=>{
   ZainoPreset.salva(tipo,{...voce,nome:nome.value,valore});modificato=false;d.close();salvata(voce.id);
  }));
  ZainoFinestra.barra({dentro:bar,titolo,chiudi:icona('Chiudi','x',conErrore(chiudi)),conferma:salva});// la barra di tutte le finestre: la x rossa al passaggio
  function aggiorna(){try{campione(anteprima,tipo,ZainoPreset.valida(tipo,valore));output.textContent='';salva.disabled=false;righelli?.aggiorna();}catch(e){output.textContent=e.message;salva.disabled=true;}}
  function cambia(k,v){if(v===undefined||v===null||v===''||v===false)delete valore[k];else valore[k]=v;modificato=true;aggiorna();ritocca();}
  // La forma del `campo` di squig/ui.js: etichetta sopra, `select` o casella o numero dentro `.presenta-campo`.
  function campo(nomeCampo,v,fn,{opzioni,tipo:t='text',min,max,step,unita,etichetta}={}){
   // etichetta: il testo a schermo, quando è più corto del nome accessibile (i numeri di una zona, sotto il suo titoletto).
   const label=E('label',undefined,'presenta-campo'),input=E(opzioni?'select':'input');input.setAttribute('aria-label',nomeCampo);label.append(E('span',etichetta||nomeCampo));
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
  /* Il nome sta nel riquadro «Nome» sotto la testata, chiuso all'apertura: lo stesso «Nome e autore» degli stili
     della community (ZainoTuning.identitaStile), così i cinque editor hanno le stesse parti negli stessi posti. */
  const nome=E('input');nome.value=voce.nome;nome.maxLength=40;nome.setAttribute('aria-label',NOMI_CAMPO[tipo]);
  const identita=window.ZainoTuning.identitaStile([['Nome',nome]],()=>{modificato=true;});
  if(tipo==='tabella'){
   const distanza=campo('Distanza',valore.borderGap,x=>cambia('borderGap',x),{tipo:'number',min:1,max:20,step:1,unita:'px'});
   // «Sinistra» e «In alto» sono quelli di una tabella senza stile: scriverli non cambierebbe niente, quindi non si scrivono.
   const allineamento=typo.sceltaAllineamento('Allineamento',valore.align||'left',false,x=>cambia('align',x==='left'?undefined:x));allineamento.prepend(E('span','Allineamento'));
   const posizione=typo.sceltaAllineamento('Posizione nella cella',VERT[valore.verticalAlign||'top'],true,x=>cambia('verticalAlign',VERT_INV[x]==='top'?undefined:VERT_INV[x]));posizione.prepend(E('span','Posizione nella cella'));
   // Tutto su DUE righe (richiesta dell'utente del 18 novembre 2026): i bordi e la posizione del testo, poi i colori.
   campi.append(
    riga(campo('Bordi',valore.borderMode||'rows',x=>cambia('borderMode',x),{opzioni:[['rows','Fra le righe'],['grid','Griglia'],['none','Nessuno']]}),
     campo('Tratto',valore.borderStyle||'solid',x=>cambia('borderStyle',x),{opzioni:[['solid','Continuo'],['dashed','Tratteggiato'],['dotted','Puntinato']]}),
     campo('Spessore',valore.borderWidth??1,x=>cambia('borderWidth',x),{tipo:'number',min:0,max:6,step:.5,unita:'px'}),distanza,allineamento,posizione),
    riga(campoColore('Colore del bordo',valore.borderColor,x=>cambia('borderColor',x),{nessuno:false,base:'#999999'}),campoColore('Sfondo',valore.background,x=>cambia('background',x)),
     campoColore('Fondo dell’intestazione',valore.headerBackground,x=>cambia('headerBackground',x)),campoColore('Testo dell’intestazione',valore.headerColor,x=>cambia('headerColor',x)),
     campo('Testo come codice',valore.code,x=>cambia('code',x),{tipo:'checkbox'})));
   // La distanza fra i tratti vale solo per un tratto tratteggiato o puntinato (come nel dialogo delle tabelle).
   ritocca=()=>{const i=distanza.querySelector('input');i.disabled=!['dashed','dotted'].includes(valore.borderStyle)||valore.borderMode==='none';};
  }
  if(tipo==='disposizione'){
   /* Tre zone, quattro numeri ciascuna, in percentuali della slide; la zona delle immagini si può spegnere
      (le immagini stanno allora coi testi). Un numero vuoto o una zona che esce dalla slide è un errore
      DETTO sotto la testata, e la spunta «Salva layout» si spegne: ZainoPreset non salverebbe comunque. */
   const LATI=[['x','X'],['y','Y'],['width','larghezza'],['height','altezza']],maiuscola=t=>t[0].toUpperCase()+t.slice(1),NOMI={titolo:'Titolo',immagini:'Immagini',testi:'Testi'},ultima={immagini:valore.immagini||{x:7,y:29,width:40,height:59}};
   let guide={x:[],y:[]},magnete=true;
   const strumenti=E('div',undefined,'tbar');strumenti.setAttribute('aria-label','Guide del layout');
   const strato=E('div',undefined,'tuning-righelli-layout');anteprima.append(strato);strato.hidden=true;
   const toggle=(nome,simbolo,attivo,fn)=>{const b=ZainoFinestra.icona(nome,simbolo,()=>{attivo=!attivo;b.setAttribute('aria-pressed',String(attivo));fn(attivo);});b.setAttribute('aria-pressed',String(attivo));strumenti.append(b);};
   toggle('Righelli','ruler',false,visibili=>{
    strato.hidden=!visibili;
    if(visibili&&!righelli)righelli=ZainoRighelli.crea({host:strato,rettangolo:()=>{
     const h=strato.getBoundingClientRect(),mini=anteprima.querySelector('.presenta-schema-modello');if(!mini||strato.hidden)return null;const r=mini.getBoundingClientRect();
     return {left:r.left-h.left,top:r.top-h.top,width:r.width,height:r.height};
    },leggi:()=>guide,scrivi:g=>{guide=g;righelli.aggiorna();},magnetiche:()=>magnete,oggetti:()=>[valore.titolo,valore.immagini,valore.testi].filter(Boolean)});
    righelli?.aggiorna();
   });
   toggle('Guide magnetiche','magnete',true,v=>{magnete=v;});
   bar.insertBefore(strumenti,bar.querySelector('.tbspazio')||bar.lastChild);
   const zona=k=>LATI.map(([l,n])=>campo(NOMI[k]+' · '+n,valore[k]?.[l]??ultima[k]?.[l],x=>{if(magnete&&!strato.hidden&&Number.isFinite(x)){
     const asse=['x','width'].includes(l)?'x':'y',inizio=['width','height'].includes(l)?valore[k][asse]:0;
     const vicina=guide[asse].find(g=>Math.abs(g-inizio-x)<=.5);if(vicina!==undefined)x=vicina-inizio;
    }
    const campoZona=d.querySelector('[aria-label="'+NOMI[k]+' · '+n+'"]');campoZona.value=x??'';
    valore[k]={...valore[k],[l]:x};if(x===undefined)delete valore[k][l];modificato=true;aggiorna();},{tipo:'number',min:0,max:100,step:.5,unita:'%',etichetta:maiuscola(n)}));
   const immagini=zona('immagini'),propria=campo('Zona per le immagini',!!valore.immagini,x=>{if(x)valore.immagini={...ultima.immagini};else{ultima.immagini=valore.immagini||ultima.immagini;valore.immagini=null;}modificato=true;aggiorna();ritocca();},{tipo:'checkbox'});
   const spazio=campo('Spazio fra gli oggetti',ZainoPreset.spazioInPixel(bozza),px=>{
    if(px!==undefined&&px===ZainoPreset.spazioInPixel({...voce,valore}))return;
    voce.spazioPx=px;valore.spazio=px===undefined?undefined:ZainoPreset.percentualeDaPixel(px);modificato=true;aggiorna();
   },{tipo:'number',min:0,max:720,step:'any',unita:'px'});
   /* Tre righe, una per zona, perché stiano nell'area delle impostazioni (18 novembre 2026). Ogni riga comincia col
      TITOLETTO della sua zona, e i quattro numeri si chiamano solo X, Y, Larghezza, Altezza (il nome accessibile resta
      «Titolo · X»…); in fondo la casella della zona delle immagini e lo spazio fra gli oggetti. I numeri restano
      incolonnati con quelli delle altre zone (colonne uguali: .squig-riga). */
   const titoletto=t=>{const e=E('strong',t,'note-tabella-titoletto tuning-titoletto-riga');e.setAttribute('role','heading');e.setAttribute('aria-level','3');return e;};
   campi.append(riga(titoletto('Titolo'),...zona('titolo')),riga(titoletto('Immagini'),...immagini,propria),riga(titoletto('Testi'),...zona('testi'),spazio));
   ritocca=()=>{for(const l of immagini)l.querySelector('input').disabled=!valore.immagini;};
  }
  d.append(bar,identita,output,corpo);
  d.addEventListener('keydown',e=>e.stopPropagation());d.addEventListener('cancel',e=>{e.preventDefault();if(!ZainoPalette.aperta())chiudi();});
  d.addEventListener('close',()=>{righelli?.chiudi();d.remove();if(finestra===d)finestra=null;ultimo?.focus?.();});
  // Il fuoco all'apertura va alla finestra, non alla x: lo stesso nei cinque editor di TUNING (tuning.js, apriAmbiente).
  document.body.append(d);d.showModal();ZainoFinestra.fuoco(d);aggiorna();ritocca();modificato=!!nuova;
 }
 window.ZainoTuningPreset={apri,aperta,campione,TITOLI};
})();
