/* L’editor reale riceve un backend in memoria. Nessuna operazione della demo raggiunge il vault. */
(async function(){
 'use strict';
 const ponte=parent.ZainoTuning,p=ponte.datiAmbiente(window),E=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e;};
 document.documentElement.dataset.theme=parent.document.documentElement.dataset.theme||'';
 for(const a of parent.document.documentElement.attributes)if(a.name.startsWith('data-'))document.documentElement.setAttribute(a.name,a.value);
 document.documentElement.removeAttribute('data-settings');
 for(const s of parent.document.querySelectorAll('style,link[rel=stylesheet]')){const e=s.cloneNode(true);if(s.tagName==='LINK')e.href=s.href;document.head.append(e);}
 const css=E('link');css.rel='stylesheet';css.href='assets/interfaccia/tuning-ambiente.css';document.head.append(css);
 /* ⚠️ I fogli di stile si copiano qui sopra, ma le icone che la pagina madre scrive come proprietà sul
    suo <html> (interfaccia/toolbar.js: la spunta dei menu a scelta unica, il chevron) coi fogli non
    arrivano: senza, in questo iframe la voce scelta di ogni menu aveva un quadrato pieno al posto
    della spunta (la maschera era «none»; visto nel giro delle tendine del 17 novembre 2026). */
 for(const n of parent.document.documentElement.style)if(n.startsWith('--icon-')||n==='--menu-chevron')document.documentElement.style.setProperty(n,parent.document.documentElement.style.getPropertyValue(n));
 // Anche le preferenze recenti del simulatore restano in memoria.
 const dati={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>dati[k]??null,setItem:(k,v)=>{dati[k]=String(v);},removeItem:k=>delete dati[k]}});
 async function script(src){await new Promise((resolve,reject)=>{const s=E('script');s.src=src;s.onload=resolve;s.onerror=()=>reject(Error('Impossibile caricare '+src));document.head.append(s);});}
 const comuni=['assets/interfaccia/icone.js','assets/interfaccia/menu-bolla.js','assets/presentazioni/colori.js','assets/interfaccia/palette.js','assets/interfaccia/campi.js','assets/presentazioni/testo.js','assets/presentazioni/animazioni.js','assets/squig/tratti.js','assets/drawably/tratti.js','assets/presentazioni/vettori.js','assets/interfaccia/sfondi.js','assets/appunti/tabelle.js','assets/presentazioni/modello.js','assets/mappa/aspetto.js','assets/interfaccia/stili.js','assets/interfaccia/tuning-demo.js'];
 try{
  for(const f of comuni)await script(f);
  // Le disposizioni della scheda «Disposizione» sono dati (PresentaModello.disponi le cerca qui).
  await script('assets/presentazioni/disposizioni.js');
  const M=PresentaModello,S=ZainoStili,D=ZainoTuningDemoModello;
  window.toast=msg=>document.getElementById('demoErrore').textContent=msg;
  window.ZainoRaccolta={elenco:()=>[]};window.ZainoStiliUI={apri:()=>{}};
  const cambiata=()=>ponte.cambiato(window),conMetadati=stile=>{const n={...p,stile};delete n.autore;delete n.licenza;return {...n,...ponte.metadati(window)};};
  if(p.tipo==='mappa'){
   for(const f of ['assets/mappa/grafo.js','assets/mappa/relazioni.js','assets/mappa/layouts.js','assets/mappa/video.js','assets/mappa/disegna.js'])await script(f);
   document.body.dataset.demo='mappa';document.querySelector('#presentaPane').remove();
   /* L'anteprima occupa tutta la larghezza; sopra, nell'angolo in alto a sinistra, Adatta, Annulla e Ripeti (di sola
      icona, le stesse della barra delle mappe dell'app: #mAdatta, #mAnnulla, #mRipeti); sotto, l'area delle
      impostazioni, alta come in tutti gli editor di TUNING (.tuning-impostazioni). Richiesta dell'utente del
      18 novembre 2026: prima c'era una barra sopra la mappa, con Annulla e Ripeti scritti e i due corpi del testo. */
   const area=E('main',undefined,'tuning-mappa'),tela=E('div',undefined,'mtela'),angolo=E('div',undefined,'tbar tuning-angolo'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg'),comandi=E('section',undefined,'tuning-mappa-comandi tuning-impostazioni');svg.id='mappaSvg';svg.setAttribute('aria-label','Mappa demo con sette nodi');angolo.setAttribute('role','toolbar');angolo.setAttribute('aria-label','Vista della mappa');tela.append(svg,angolo);area.append(tela,comandi);document.body.append(area);
   const grafo=D.mappa();window.MAPPA={vista:S.vista({},p.stile),mia:{grafo,file:'demo'}};window.mappaTema=()=>{const st=getComputedStyle(document.body),v=k=>st.getPropertyValue('--'+k).trim();return {bg:v('bg'),panel:v('panel'),ink:v('ink'),line:v('line'),muted:v('muted')};};
   let storia=[],dopo=[],vb;const adatta=()=>{const res=MappaLayouts.run(grafo,{...MAPPA.vista,w:168,h:136,gapLivello:85,gapNodo:32}),out=MappaDisegna.svg(res,{...MAPPA.vista,sfondo:MappaAspetto.segueMappa(MAPPA.vista.aspetto),tema:mappaTema(),srcImmagine:im=>new URL('assets/interfaccia/demo-'+im.id+'.svg',document.baseURI).href});Object.assign(tela.style,MappaAspetto.cartaCSS(MAPPA.vista.aspetto,mappaTema()));if(MappaAspetto.segueMappa(MAPPA.vista.aspetto))tela.style.backgroundImage='none';svg.style.mixBlendMode=MappaAspetto.segueMappa(MAPPA.vista.aspetto)?'normal':MappaAspetto.normalizza(MAPPA.vista.aspetto).fusione;svg.innerHTML=out.markup;svg.setAttribute('viewBox',out.viewBox);vb=out.viewBox.split(' ').map(Number);};
   const leve={},sincronizzaLeve=()=>{for(const [k,i]of Object.entries(leve)){i.value=MAPPA.vista[k];if(i.type==='range')i.nextElementSibling.textContent=i.value+' px';}};
   window.mappaMie=()=>true;window.corsoAttivo=()=> 'tuning-demo';window.mappaAnnullabile=()=>{storia.push(M.copia(MAPPA.vista));dopo=[];};window.mappaVistaCambiata=()=>{};window.mappaTocca=cambiata;window.mappaSincronizzaComandi=()=>{window.MappaAspettoUI?.sincronizza();sincronizzaLeve();};window.mappaRidisegna=adatta;window.closePops=()=>{};
   function icona(nome,simbolo,fn){const e=E('button',undefined,'tbtn');e.type='button';e.setAttribute('aria-label',nome);UiIcone.imposta(e,simbolo,nome);e.onclick=fn;angolo.append(e);return e;}
   icona('Adatta alla finestra','maximize',adatta);icona('Annulla','undo-2',()=>{if(storia.length){dopo.push(M.copia(MAPPA.vista));MAPPA.vista=storia.pop();mappaSincronizzaComandi();adatta();cambiata();}});icona('Ripeti','redo-2',()=>{if(dopo.length){storia.push(M.copia(MAPPA.vista));MAPPA.vista=dopo.pop();mappaSincronizzaComandi();adatta();cambiata();}});
   /* Il corpo del testo dei nodi e dei legami e la forma dei collegamenti stanno con le altre impostazioni, coi
      componenti della griglia (mappa/aspetto-ui.js): il cursore con «N px» accanto e la tendina. I nomi sono quelli
      della vista delle mappe dell'app (#mappaPop: «Testo dei nodi», «Testo dei legami», «Stile delle linee»). */
   function cursore(k,nome,min,max){const lab=E('label',nome),riga=E('span',undefined,'mappa-aspetto-range'),i=E('input'),o=E('output');i.type='range';i.className='zaino-slider';i.min=min;i.max=max;i.step=1;i.setAttribute('aria-label',nome);i.dataset.vista=k;i.oninput=()=>o.textContent=i.value+' px';i.onchange=()=>{mappaAnnullabile();MAPPA.vista[k]=Number(i.value);adatta();cambiata();};riga.append(i,o);lab.append(riga);leve[k]=i;return lab;}
   function tendina(k,nome,opzioni){const lab=E('label',nome),i=E('select');i.setAttribute('aria-label',nome);i.dataset.vista=k;for(const [v,n]of opzioni)i.add(new Option(n,v));i.onchange=()=>{mappaAnnullabile();MAPPA.vista[k]=i.value;adatta();cambiata();};lab.append(i);leve[k]=i;return lab;}
   const aspetto=E('div');aspetto.id='mAspetto';comandi.append(aspetto);await script('assets/mappa/aspetto-ui.js');aspetto.querySelector('.mappa-preset')?.remove();for(const e of aspetto.querySelectorAll('button'))if(['Stili della community…','Gestisci in TUNING'].includes(e.textContent))e.remove();
   // Senza il titoletto «Stile e sfondo» (18 novembre 2026): i campi escono dal riquadro che si apre e chiude.
   const dettagli=aspetto.querySelector(':scope>details');dettagli?.replaceWith(...[...dettagli.children].filter(e=>e.tagName!=='SUMMARY'));
   const griglia=aspetto.querySelector('.mappa-aspetto-campi');
   griglia.querySelector('[data-aspetto=font]').closest('label').after(cursore('fsNodo','Testo dei nodi',9,20),cursore('fsRel','Testo dei legami',8,18));
   griglia.querySelector('[data-aspetto=legame]').closest('label').after(tendina('linee','Stile delle linee',[['curva','Curve'],['dritto','Dritte'],['orto','A squadra']]));sincronizzaLeve();
   adatta();let drag=null;svg.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY,vb:[...vb]};svg.setPointerCapture(e.pointerId);});svg.addEventListener('pointermove',e=>{if(!drag)return;const r=svg.getBoundingClientRect(),scale=Math.max(vb[2]/r.width,vb[3]/r.height);vb=[drag.vb[0]-(e.clientX-drag.x)*scale,drag.vb[1]-(e.clientY-drag.y)*scale,vb[2],vb[3]];svg.setAttribute('viewBox',vb.join(' '));for(const r of svg.querySelectorAll('.msfondo>rect'))['x','y','width','height'].forEach((k,i)=>r.setAttribute(k,vb[i]));});svg.addEventListener('pointerup',()=>drag=null);svg.addEventListener('wheel',e=>{e.preventDefault();const s=e.deltaY>0?1.1:1/1.1;vb=[vb[0]+vb[2]*(1-s)/2,vb[1]+vb[3]*(1-s)/2,vb[2]*s,vb[3]*s];svg.setAttribute('viewBox',vb.join(' '));for(const r of svg.querySelectorAll('.msfondo>rect'))['x','y','width','height'].forEach((k,i)=>r.setAttribute(k,vb[i]));},{passive:false});
   window.ZainoTuningAmbiente={sfondo:s=>{ZainoSfondi.esigi(s);mappaAnnullabile();MAPPA.vista.aspetto={...MAPPA.vista.aspetto,sfondo:'personale',sfondoPersonale:M.copia(s)};mappaSincronizzaComandi();adatta();cambiata();},leggi:async()=>conMetadati(S.mappa(MAPPA.vista)),get demo(){return grafo;}};
  }else{
   document.body.dataset.demo=p.tipo;
   for(const f of ['assets/presentazioni/vendor/katex/dist/katex.min.js','assets/presentazioni/fonti.js','assets/presentazioni/documento.js','presentazioni-player/scrittura.js','assets/presentazioni/barra.js','assets/interfaccia/tipografia.js'])await script(f);
   let documento=D.presentazione(p),misura=()=>{};window.zainoAttivo=()=> 'tuning-demo';window.bancoVisibile=k=>k==='presenta';window.bancoMostra=()=>{};
   // Ogni cambio del documento rimisura l'anteprima: il riquadro della navbar può essersi spostato.
   window.ZainoTuningDemo={tipo:p.tipo,cambiata:()=>{cambiata();misura();}};
   window.vault={presentazioni:{async comando(o){
    if(o.azione==='frame')return {ok:true,url:await ponte.framePresenta(window)};
    if(o.azione==='vista')return ponte.vistaDemo(window,o.documento);
    if(o.azione==='elenco')return {ok:true,elenco:[{id:documento.id,title:documento.title}]};
    if(o.azione==='apri')return {ok:true,documento:M.copia(documento)};
    if(o.azione==='salva'){documento={...M.copia(o.documento),revision:o.baseRevision+1};return {ok:true,documento:M.copia(documento)};}
    if(['editorPronto','bozza','lascia'].includes(o.azione))return {ok:true};
    return {ok:false,error:'Questa funzione riguarda i materiali. Qui stai modificando uno stile su una demo.'};
   },onCambiata:()=>{},onSessione:()=>{},onChiudi:()=>{}}};
   await script('assets/squig/ui.js');await script('assets/drawably/ui.js');await script('assets/presentazioni/editor.js');await ZainoPresenta.apri(documento.id);
   if(p.tipo==='navbar')ZainoPresenta.selezionaOggetto(ZainoPresenta.documento.stacks[0].slides[0].blocks.find(b=>b.type==='navbar').id);
   /* L'ANTEPRIMA (richieste dell'utente del 18 novembre 2026). Sta nella prima riga del lavoro, le impostazioni (schede
      e campi) in basso, alte come in tutti gli editor di TUNING (tuning-ambiente.css). La slide resta 16:9 e si
      adatta all'area; per la navbar si vede SOLO la navbar: la slide vera, ingrandita e ritagliata attorno al suo
      riquadro (ZainoTuningDemoModello.ritaglio, provato in test/tuning.js), e Indietro e Avanti nell'angolo
      percorrono il giro di slide della demo per vedere come si comporta. ⚠️ L'iframe dell'anteprima non si sposta
      nel DOM (si ricaricherebbe): si posa con position:absolute nella sua riga della griglia. */
   const lavoro=document.querySelector('.presenta-lavoro'),frame=lavoro.querySelector('.presenta-anteprima'),schede=lavoro.querySelector('.presenta-tabs');
   misura=()=>{
    const area={larghezza:lavoro.clientWidth,altezza:schede.offsetTop},pos=M.posizioni(ZainoPresenta.documento).find(x=>x.slide.id===ZainoPresenta.slideSelezionata);
    const box=p.tipo==='navbar'?pos?.slide.blocks.find(b=>b.type==='navbar')?.style?.box:null,r=D.ritaglio(box||{x:0,y:0,width:100,height:100},area,box?{}:{margine:0});if(!r)return;
    const t=r.taglio;Object.assign(frame.style,{width:r.larghezza+'px',height:r.altezza+'px',left:r.sinistra+'px',top:r.sopra+'px',clipPath:box?'inset('+t.alto+'px '+t.destra+'px '+t.basso+'px '+t.sinistra+'px)':''});frame.dataset.ritaglio=box?'navbar':'slide';
   };
   /* Si rimisura quando cambia l'area e quando l'editor ridisegna i campi (cambio di slide, di oggetto, Annulla anche
      quando riporta il documento pulito: lì `cambiata` non arriva). */
   new ResizeObserver(()=>misura()).observe(lavoro);new MutationObserver(()=>misura()).observe(lavoro.querySelector('.presenta-campi'),{childList:true});
   if(p.tipo==='navbar'){
    const angolo=E('div',undefined,'tbar tuning-angolo');angolo.setAttribute('role','toolbar');angolo.setAttribute('aria-label','Prova la navbar');
    // Testo e icona, come Indietro e Avanti di «Prova la slide» (presentazioni/editor.js, testoBottone).
    for(const [nome,simbolo,passo]of [['Indietro','chevron-left',-1],['Avanti','chevron-right',1]]){const e=E('button',undefined,'tbtn');e.type='button';UiIcone.imposta(e,simbolo,nome);e.append(E('span',nome));e.onclick=()=>{ZainoPresenta.selezionaSlide(D.vicina(ZainoPresenta.documento,ZainoPresenta.slideSelezionata,passo));misura();};angolo.append(e);}
    lavoro.append(angolo);
   }
   misura();
   window.ZainoTuningAmbiente={sfondo:s=>{ZainoSfondi.esigi(s);ZainoPresenta.modifica({tipo:'sfondoPersonale',slideId:ZainoPresenta.slideSelezionata,sfondo:s});cambiata();},async leggi(){await ZainoPresenta.flush();const d=ZainoPresenta.documento,s=M.posizioni(d).find(p=>p.slide.id===ZainoPresenta.slideSelezionata).slide;return conMetadati(D.estrai(p,d,s).stile);},get demo(){return ZainoPresenta.documento;}};
  }
  ponte.pronto(window);
 }catch(e){document.getElementById('demoErrore').textContent=e.message;}
})();
