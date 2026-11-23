/* Editor condiviso fra il banco e la proiezione; il salvataggio è nello zaino. */
(function(){
 'use strict';
 const base=new URL('.',document.currentScript.src);let caricamento;
 function carica(){return caricamento||(caricamento=new Promise((ok,ko)=>{
  window.EXCALIDRAW_ASSET_PATH=new URL('vendor/',base).href;
  const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('vendor/excalidraw.css',base).href;document.head.append(css);
  const js=document.createElement('script');js.src=new URL('vendor/excalidraw.js',base).href;js.onload=ok;js.onerror=()=>ko(Error('Editor LIM non disponibile.'));document.head.append(js);
 }));}
 function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
 // Excalidraw mantiene gli ID del testo libero e del testo associato alle forme.
 function montaEditor(tela,barra,opzioni){
  let chiudiInterlinea;
  const editor=LimEditor.monta(tela,{...opzioni,ready(api){
   chiudiInterlinea?.();chiudiInterlinea=interlineaTesto(barra,api);
   opzioni.ready(api);
  }});
  return {get api(){return editor.api;},smonta(){chiudiInterlinea?.();editor.smonta();}};
 }
 function interlineaTesto(host,api){
  let scelti=[],destinazione=[];
  const campo=ZainoTipografia.scegliInterlinea('Interlinea del testo',1.25,v=>{
   const elementi=api.getSceneElementsIncludingDeleted(),ids=new Set(destinazione);
   const modifiche=new Map();
   for(const e of elementi){
    if(e.isDeleted||e.type!=='text'||!ids.has(e.id))continue;
    const altezza=e.text.split('\n').length*e.fontSize*v;
    const fattore=e.containerId?(e.verticalAlign==='middle'?.5:e.verticalAlign==='bottom'?1:0):0;
    modifiche.set(e.id,LimEditor.newElementWith(e,{lineHeight:v,height:altezza,y:e.y+(e.height-altezza)*fattore}));
   }
   if(modifiche.size)api.updateScene({elements:elementi.map(e=>modifiche.get(e.id)||e),captureUpdate:LimEditor.CaptureUpdateAction.IMMEDIATELY});
  },[...ZainoTipografia.valoriInterlinea,[1.25,'1,25']].sort((a,b)=>a[0]-b[0]));
  const select=campo.querySelector('select');
  select.addEventListener('zaino-menu-aperto',()=>{destinazione=scelti.map(e=>e.id);});
  host.insertBefore(campo,host.querySelector(':scope>.tbspazio,:scope>.lim-stato'));
  function aggiorna(elementi,stato){
   scelti=elementi.filter(e=>!e.isDeleted&&e.type==='text'&&(stato.selectedElementIds[e.id]||stato.selectedElementIds[e.containerId]||stato.editingTextElement?.id===e.id));
   campo.hidden=!scelti.length;if(!scelti.length)return;
   const valore=scelti.every(e=>e.lineHeight===scelti[0].lineHeight)?String(scelti[0].lineHeight):'';
   if(select.value===valore)return;
   for(const o of [...select.options])if(o.dataset.corrente)o.remove();
   if(![...select.options].some(o=>o.value===valore)){const o=new Option(valore||'Misto',valore);o.dataset.corrente='1';o.disabled=!valore;select.add(o);}
   select.value=valore;ZainoTipografia.aggiornaScelta(select);
  }
  aggiorna(api.getSceneElements(),api.getAppState());const fine=api.onChange(aggiorna);
  return ()=>{fine();campo.remove();};
 }
 function monta(host,api,opt={}){
  host.classList.add('lim-superficie');const toolbar=el('div',null,'tbar lim-bar'),select=el('button',null,'tbtn lim-scegli'),menu=el('div',null,'lim-menu'),label=el('span','-','ui-documento'),status=el('span','','lim-stato'),canvas=el('div',null,'lim-editor');
  select.type='button';select.append(label);select.insertAdjacentHTML('beforeend','<span class="menu-chevron" aria-hidden="true"></span>');
  menu.id='lim-menu-'+crypto.randomUUID();menu.popover='auto';menu.setAttribute('role','menu');menu.setAttribute('aria-label','Lavagnate salvate');menu.tabIndex=-1;
  select.setAttribute('aria-haspopup','menu');select.setAttribute('aria-controls',menu.id);select.setAttribute('aria-expanded','false');status.setAttribute('role','status');
  function btn(nome,icon,fn){const b=el('button',null,'tbtn');b.type='button';b.title=nome;b.setAttribute('aria-label',nome);b.innerHTML=UiIcone.svg(icon);b.onclick=()=>azione(fn);toolbar.append(b);return b;}
  toolbar.append(select);btn('Nuova lavagnata','plus',nuova);
  const save=btn('Salva lavagnata','save',()=>salva(true)),cestino=btn('Elimina lavagnata','trash-2',()=>elimina([doc.studia.id]));save.disabled=cestino.disabled=true;toolbar.append(status);host.append(toolbar,menu,canvas);
  let doc=null,editor=null,timer=null,sporco=false,impronta='',giro=0,corso='',lista=[],coda=Promise.resolve(),disposed=false,apertura=null;
  let scalaVista=1;
  function scalaBanco(){
   if(!editor?.api)return;const b=host.closest('.blocco'),k=b&&!b.dataset.presentazione?Number(b.dataset.scalaBanco||100)/100:1;
   if(k===scalaVista)return;const prima=scalaVista;scalaVista=k;const a=editor.api,s=a.getAppState();
   a.updateScene({appState:{zoom:{value:s.zoom.value*k/prima}},captureUpdate:LimEditor.CaptureUpdateAction.NEVER});
  }
  const osservaScala=new ResizeObserver(scalaBanco);osservaScala.observe(canvas);
  const mittente=crypto.randomUUID();
  function stato(t,errore=false){status.textContent=t;status.dataset.errore=errore?'1':'';}
  async function richiesta(o){const r=await api.comando({...o,corso,mittente});if(!r?.ok)throw Error(r?.error||'Operazione LIM non riuscita.');corso=r.corso||corso;return r;}
  async function azione(fn){try{return await fn();}catch(e){stato(e.message,true);opt.errore?.(e);}}
  function scena(){const a=editor?.api;if(!a)return null;const s=a.getAppState();return LimModello.scena({elements:a.getSceneElementsIncludingDeleted(),files:a.getFiles(),appState:{...s,zoom:{value:s.zoom.value/scalaVista}}});}
  function cambiata(){if(!editor?.api)return;let s;try{s=scena();}catch(e){stato(e.message,true);return;}const key=JSON.stringify(s);if(key===impronta)return;impronta=key;sporco=!!doc||s.elements.some(e=>!e.isDeleted);window.dispatchEvent(new Event('studia:lim-disegno'));clearTimeout(timer);
   if(!doc){stato(sporco?'Non salvata · premi il dischetto':'');return;}
   stato('Salvataggio…');timer=setTimeout(()=>azione(()=>salva()),250);
  }
  // Primo salvataggio atomico: nome e disegno nascono insieme, senza file vuoti intermedi.
  function crea(s){const r=api.flush({azione:'crea',corso,scena:s,mittente});if(!r?.ok)throw Error(r?.error||'Salvataggio non riuscito.');corso=r.corso||corso;doc=r.lavagna;sporco=false;impronta=JSON.stringify(s);etichetta();stato('Salvata');opt.cambiata?.(doc);return doc;}
  async function salva(esplicito=false){
   clearTimeout(timer);if(!editor?.api){await coda;return;}
   if(!doc){if(sporco||esplicito){crea(scena());await elenco();}return;}
   if(!sporco){await coda;if(esplicito)stato('Salvata');return;}
   const s=scena(),id=doc.studia.id,z=corso;sporco=false;
   const run=async()=>{const r=await api.comando({azione:'salva',corso:z,id,scena:s,mittente});if(!r?.ok){if(doc?.studia.id===id){sporco=true;stato(r?.error||'Salvataggio non riuscito',true);}throw Error(r?.error||'Salvataggio non riuscito');}
    if(doc?.studia.id===id){doc.studia=r.lavagna.studia;stato(sporco?'Salvataggio…':'Salvata');opt.cambiata?.(doc);}};
   coda=coda.then(run,run);return coda;
  }
  function flush(){clearTimeout(timer);if(!editor?.api)return true;
   const s=scena();if(!doc){if(sporco)try{crea(s);}catch(e){stato(e.message,true);return false;}return true;}if(!sporco&&JSON.stringify(s)===impronta)return true;
   const r=api.flush({azione:'salva',corso,id:doc.studia.id,scena:s,mittente});if(!r?.ok){stato(r?.error||'Salvataggio non riuscito',true);return false;}sporco=false;impronta=JSON.stringify(s);return true;
  }
  function etichetta(){const nome=lista.find(d=>d.id===doc?.studia.id)?.title||doc?.studia.title;label.textContent=nome||'-';select.title=nome?'Lavagnata aperta: '+nome+' — premi per cambiarla':'Scegli una lavagnata';select.setAttribute('aria-label',select.title);save.disabled=!editor?.api;cestino.disabled=!doc;}
  function voci(){const focus=menu.contains(document.activeElement),id=document.activeElement?.dataset.limId;menu.replaceChildren();
   for(const d of lista){const b=el('button',d.title,'lim-menu-voce');b.type='button';b.dataset.limId=d.id;b.title=d.title;b.setAttribute('role','menuitemradio');b.setAttribute('aria-checked',String(d.id===doc?.studia.id));b.onclick=()=>{chiudiMenu(true);azione(()=>apri(d.id));};menu.append(b);}
   if(!lista.length)menu.append(el('p','Nessuna lavagnata salvata. Disegna e premi il dischetto.','lim-menu-vuoto'));
   if(focus)([...menu.querySelectorAll('button')].find(b=>b.dataset.limId===id)||menu).focus();
  }
  function chiudiMenu(focus=false){if(menu.matches(':popover-open'))menu.hidePopover();select.setAttribute('aria-expanded','false');if(focus)select.focus();}
  function apriMenu(ultima=false){window.closePops?.();voci();menu.showPopover();select.setAttribute('aria-expanded','true');
   const r=select.getBoundingClientRect(),b=menu.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(innerWidth-b.width-8,r.left))+'px';menu.style.top=Math.max(8,Math.min(innerHeight-b.height-8,r.bottom+4))+'px';
   const bs=menu.querySelectorAll('button');(ultima?bs[bs.length-1]:menu.querySelector('[aria-checked="true"]')||bs[0]||menu)?.focus();
  }
  // Il popover nativo resta sopra la tela e si chiude anche con un clic esterno.
  select.onclick=()=>menu.matches(':popover-open')?chiudiMenu():apriMenu();
  select.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();apriMenu(e.key==='ArrowUp');}};
  menu.addEventListener('toggle',()=>select.setAttribute('aria-expanded',String(menu.matches(':popover-open'))));
  menu.onkeydown=e=>{if(e.key==='Tab'){chiudiMenu(true);return;}if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;e.preventDefault();e.stopPropagation();const bs=[...menu.querySelectorAll('button')],i=bs.indexOf(document.activeElement),n=e.key==='Home'?0:e.key==='End'?bs.length-1:(i+(e.key==='ArrowDown'?1:-1)+bs.length)%bs.length;bs[n]?.focus();};
  function escMenu(e){if(e.key==='Escape'&&menu.matches(':popover-open')){e.preventDefault();e.stopImmediatePropagation();chiudiMenu(true);}}
  function nascondiMenu(){chiudiMenu();}
  window.addEventListener('keydown',escMenu,true);window.addEventListener('resize',nascondiMenu);window.addEventListener('banco-layout',nascondiMenu);
  async function elenco(){const r=await richiesta({azione:'elenco'});lista=r.elenco;
   if(doc&&!lista.some(d=>d.id===doc.studia.id)){clearTimeout(timer);await mostra(null);stato('Lavagnata spostata nel Cestino.');}
   etichetta();voci();return r;
  }
  // Un'unica conferma copre toolbar, selezione multipla e finestra di proiezione.
  async function elimina(ids){
   ids=[...new Set(ids)];if(!ids.length)return false;
   const nome=lista.find(d=>d.id===ids[0])?.title||doc?.studia.title||'lavagnata';
   const domanda=ids.length===1?'Spostare la lavagnata «'+nome+'» nel Cestino?':'Spostare '+ids.length+' lavagnate nel Cestino?';
   if(!window.confirm(domanda+'\n\nI file, compresi disegni e ritagli, andranno nel Cestino del Mac e saranno recuperabili da lì.'))return false;
   const z=corso;await salva();if(z!==corso)throw Error('Lo zaino è cambiato: ripeti l’eliminazione nella lavagna di origine.');let r;try{r=await richiesta({azione:'elimina',ids});}finally{await elenco();}
   stato(r.rimossi.length===1?'Lavagnata spostata nel Cestino del Mac.':'Lavagnate spostate nel Cestino del Mac.');return true;
  }
  async function apri(id){await salva();const n=++giro,r=await richiesta({azione:'apri',id});if(n!==giro||disposed)return;await mostra(r.lavagna);await elenco();}
  async function mostra(d){const n=++giro;await carica();if(n!==giro||disposed)return;editor?.smonta();editor=null;scalaVista=1;canvas.replaceChildren();doc=d;sporco=false;const vuota={elements:[],files:{},appState:{viewBackgroundColor:'#ffffff'}};impronta=JSON.stringify(LimModello.scena(d||vuota));
   editor=montaEditor(canvas,toolbar,{data:{...(d||vuota),appState:{...(d||vuota).appState,isLoading:false}},ready:()=>{queueMicrotask(()=>{if(n!==giro)return;scalaBanco();stato(doc?'Salvata':'');etichetta();opt.cambiata?.(doc);});},onChange:()=>cambiata(),link:link=>opt.link?.(link)});
   opt.cambiata?.(doc);etichetta();
  }
  async function nuova(){await salva();await mostra(null);}
  async function assicurati(){if(!editor){if(!apertura)apertura=(async()=>{const r=await elenco();if(r.attiva||lista.length)await apri(r.attiva||lista[0].id);else await mostra(null);})().finally(()=>apertura=null);await apertura;}for(let n=0;!editor?.api&&n<100;n++)await new Promise(r=>setTimeout(r,30));if(!editor?.api)throw Error('La lavagna non è pronta.');return doc;}
  async function inserisci(d,punto){await assicurati();const a=editor.api,s=a.getAppState(),x=punto?.x??(-s.scrollX+40/s.zoom.value),y=punto?.y??(-s.scrollY+80/s.zoom.value);
   let skeleton=[],file=null,altezza=0;
   if(d.immagine){
    const img=new Image();img.src=d.immagine;await img.decode();
    if(a!==editor?.api||disposed)throw Error('La lavagna è cambiata: ripeti il trasferimento.');
    if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>40000000)throw Error('Immagine troppo grande per la lavagna (massimo 40 megapixel).');
    let data=d.immagine;if(data.startsWith('data:image/gif;')){const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;c.getContext('2d').drawImage(img,0,0);data=c.toDataURL('image/png');c.width=c.height=0;}
    const id=crypto.randomUUID(),width=Math.min(720,img.naturalWidth);altezza=width*img.naturalHeight/img.naturalWidth;
    file={id,dataURL:data,mimeType:data.slice(5,data.indexOf(';')),created:Date.now()};
    skeleton.push({type:'image',fileId:id,x,y,width,height:altezza});
   }
   if(d.tipo==='keyword'){
    const colore=/^#[0-9a-f]{3,8}$/i.test(d.colore||'')?d.colore:'#ffd966';
    skeleton.push({type:'rectangle',x,y,backgroundColor:colore,strokeColor:colore,fillStyle:'solid',roughness:0,label:{text:d.testo,fontSize:24,fontFamily:2,strokeColor:LimModello.coloreTesto(colore)}});
   }else{const testo=[d.testo,d.titolo].filter(Boolean).join('\n\n');if(testo)skeleton.push({type:'text',x,y:y+(altezza?altezza+16:0),text:testo,fontSize:24,fontFamily:2,strokeColor:LimModello.coloreTesto(s.viewBackgroundColor)});}
   const gruppo=crypto.randomUUID(),elementi=LimEditor.converti(skeleton).map(e=>({...e,groupIds:[gruppo],...(d.link?{link:d.link,customData:{fonte:d.link,titoloFonte:d.titolo||''}}:{})}));
   // Valida prima di modificare la tela, anche dopo la conversione delle immagini.
   LimModello.scena({elements:[...a.getSceneElementsIncludingDeleted(),...elementi],files:{...a.getFiles(),...(file?{[file.id]:file}:{})},appState:s});
   if(file)a.addFiles([file]);
   a.updateScene({elements:[...a.getSceneElementsIncludingDeleted(),...elementi],appState:{selectedElementIds:Object.fromEntries(elementi.map(e=>[e.id,true]))},captureUpdate:LimEditor.CaptureUpdateAction.IMMEDIATELY});
   if(!punto)a.scrollToContent(elementi,{fitToViewport:true,maxZoom:1});cambiata();await salva();return doc.studia.id;
  }
  async function importa(trasporto,punto){
   await assicurati();const prima=editor,z=corso,id=doc?.studia.id;
   const r=await api.comando({azione:'materiale',trasporto,corso,mittente});if(!r?.ok)throw Error(r?.error||'Trasferimento non riuscito.');
   if(prima!==editor||z!==corso||id!==doc?.studia.id||disposed)throw Error('La lavagna è cambiata: ripeti il trasferimento.');
   const risultato=await inserisci(r.materiale,punto);stato('Elemento inserito · salvato');return risultato;
  }
  function trasportoInterno(e){return Array.from(e.dataTransfer?.types||[]).includes(LimModello.MIME);}
  canvas.addEventListener('dragover',e=>{if(!trasportoInterno(e))return;e.preventDefault();e.stopPropagation();e.dataTransfer.dropEffect='copy';canvas.dataset.rilascio='1';},true);
  canvas.addEventListener('dragleave',e=>{if(!canvas.contains(e.relatedTarget))delete canvas.dataset.rilascio;});
  canvas.addEventListener('drop',e=>{delete canvas.dataset.rilascio;if(!trasportoInterno(e))return;e.preventDefault();e.stopPropagation();
   const t=e.dataTransfer.getData(LimModello.MIME);azione(async()=>{if(!editor?.api)throw Error('Attendi che la lavagna sia pronta.');const p=LimModello.punto({x:e.clientX,y:e.clientY},editor.api.getAppState());await importa(t,p);});
  },true);
  async function sincronizza(d){if(d.corso!==corso||d.mittente===mittente)return;await elenco();if(!doc)return;
   if(d.id!==doc.studia.id||!editor?.api)return;const id=doc.studia.id,r=await richiesta({azione:'apri',id});if(doc?.studia.id!==id)return;
   const a=editor.api,remoto=r.lavagna;doc.studia=remoto.studia;
   // Il fondo appartiene alla lavagnata; zoom e scorrimento restano locali alla finestra.
   const elements=LimEditor.reconcile(a.getSceneElementsIncludingDeleted(),LimEditor.restore(remoto.elements,null),a.getAppState()),appState={viewBackgroundColor:remoto.appState.viewBackgroundColor||'#ffffff'};
   // Un aggiornamento ricevuto non deve risalvarsi come gesto locale: l'eco potrebbe
   // sovrascrivere un colore scelto subito dopo nell'altra finestra.
   impronta=JSON.stringify(LimModello.scena({elements,files:{...a.getFiles(),...remoto.files},appState:{...a.getAppState(),...appState,zoom:{value:a.getAppState().zoom.value/scalaVista}}}));
   a.addFiles(Object.values(remoto.files));a.updateScene({elements,appState,captureUpdate:LimEditor.CaptureUpdateAction.NEVER});opt.cambiata?.(doc);
  }
  const off=api.onCambiata(d=>azione(()=>sincronizza(d)));
  async function immagine(area,vista){const a=editor?.api;if(!a)throw Error('Apri una lavagnata da proiettare.');const s=a.getAppState(),r=canvas.getBoundingClientRect(),z=s.zoom.value,m=BancoLettura.raster(area,vista);
   const frame=LimEditor.converti([{type:'frame',children:[],x:(area.x-r.x)/z-s.scrollX,y:(area.y-r.y)/z-s.scrollY,width:area.width/z,height:area.height/z}])[0];
   const c=await LimEditor.exportToCanvas({elements:a.getSceneElements(),appState:{...s,exportBackground:true,exportWithDarkMode:false},files:a.getFiles(),exportingFrame:frame,exportPadding:0,getDimensions:()=>({width:m.width,height:m.height,scale:m.fattore*z})});
   const data=c.toDataURL();c.width=c.height=0;return data;
  }
  function primaDiUscire(e){if(!flush()){e.preventDefault();e.returnValue='';}}
  window.addEventListener('beforeunload',primaDiUscire);
  return {apri,nuova,inserisci,importa,assicurati,flush,salva,elenco,elimina,immagine,get doc(){return doc;},get api(){return editor?.api;},async contesto(z){if(z===corso)return;chiudiMenu();if(!flush())throw Error('Salva la lavagnata prima di cambiare zaino.');await coda;corso=z;giro++;editor?.smonta();editor=null;doc=null;sporco=false;canvas.replaceChildren();stato('');etichetta();await elenco();},smonta(){osservaScala.disconnect();disposed=true;chiudiMenu();window.removeEventListener('keydown',escMenu,true);window.removeEventListener('resize',nascondiMenu);window.removeEventListener('banco-layout',nascondiMenu);flush();off();editor?.smonta();window.removeEventListener('beforeunload',primaDiUscire);}};
 }
 window.LavagnaUI={monta,carica,montaEditor};
})();
