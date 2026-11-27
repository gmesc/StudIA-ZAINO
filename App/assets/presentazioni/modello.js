/* Documento modificabile di PRESENTA: operazioni pure, senza DOM né accessi al vault. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('./testo'),require('./animazioni'),require('./vettori'),require('../interfaccia/sfondi'),require('../appunti/tabelle'));else root.PresentaModello=factory(root.PresentaTesto,root.PresentaAnimazioni,root.PresentaVettori,root.ZainoSfondi,root.AppuntiTabelle);})(typeof window==='undefined'?this:window,function(T,A,V,F,Tb){
 'use strict';
 // Stesso gesto nel foglio isolato e nella superficie del banco, anche senza un campo a fuoco.
 function cronologiaTasto(e){if(e.altKey||!(e.metaKey||e.ctrlKey))return null;const k=String(e.key||'').toLowerCase();return k==='s'?'salva':k==='y'||k==='z'&&e.shiftKey?'ripeti':k==='z'?'annulla':null;}

 // La versione minima dipende dai campi realmente salvati. Un lettore più
 // vecchio riconosce una versione futura prima di normalizzare i dati.
 const VERSIONE=1, VERSIONE_TABELLE=2, VERSIONE_ENFASI_E_TITOLI=3, VERSIONE_INTERLINEA=4, VERSIONE_ESTENSIONE_NAVBAR=5, VERSIONE_COLORI_NAVBAR=6, VERSIONE_CLIP_SFONDO=7, VERSIONE_TRANSIZIONE_STATI=8, VERSIONE_TIPOGRAFIA=9, STRUMENTI=Object.freeze({presenta:'PRESENTA',gobbo:'GOBBO'});
 const EFFETTI=Object.freeze(Object.fromEntries(A.catalogo.map(e=>[e.id,e.nome])));
 const LAYOUT=Object.freeze(['free','title-text','text-image','image-caption','two-columns','formula-text','media']);
 const FONT_PREDEFINITO='atkinson';
 const CARATTERI={
  atkinson:{nome:'Atkinson Hyperlegible',css:'"Atkinson Hyperlegible",sans-serif'},
  'cormorant-garamond':{nome:'Cormorant Garamond',css:'"Cormorant Garamond",serif'},
  barlow:{nome:'Barlow',css:'"Barlow",sans-serif'},
  'atkinson-next':{nome:'Atkinson Hyperlegible Next',css:'"Atkinson Hyperlegible Next",sans-serif'},
  verdana:{nome:'Verdana',css:'Verdana,Geneva,sans-serif'},
  georgia:{nome:'Georgia',css:'Georgia,"Times New Roman",serif'},
  'testme-alt':{nome:'TestMe Sans Alternate',css:'"TestMe Sans Alternate",sans-serif'},
  testme:{nome:'TestMe Sans',css:'"TestMe Sans",sans-serif'},
  'patrick-hand':{nome:'Patrick Hand · Squig',css:'"Patrick Hand",cursive'},
  courier:{nome:'Courier',css:'"Courier New",Courier,monospace'}
 };
 // I menu enumerano il catalogo. Le chiavi dei file esistenti continuano a essere
 // valide e si rendono con Atkinson, conservando l'identità salvata del documento.
 for(const id of ['zaino','arial'])Object.defineProperty(CARATTERI,id,{value:CARATTERI[FONT_PREDEFINITO]});
 Object.freeze(CARATTERI);
 const fontVisibile=id=>Object.prototype.propertyIsEnumerable.call(CARATTERI,id)?id:FONT_PREDEFINITO;
 const LIMITE_MEDIA=512*1024*1024,CARTE=Object.freeze({cotone:'Carta cotone',naturale:'Carta naturale',chiara:'Carta chiarissima'});
 const CHIAVI_SFONDO=['background','backgroundMedia','backgroundPattern','backgroundCustom'];
 const sfondoCondiviso=(d,s)=>!!d.backgroundCommon&&!s.backgroundIndependent;
 function sfondoSlide(d,s){const origine=sfondoCondiviso(d,s)?d.backgroundCommon:s;return Object.fromEntries(CHIAVI_SFONDO.filter(k=>origine[k]!==undefined).map(k=>[k,copia(origine[k])]));}
 function cancellaSfondo(slide){for(const k of CHIAVI_SFONDO)delete slide[k];delete slide.backgroundIndependent;}
 function clipValida(c){return !!c&&Object.keys(c).every(k=>['start','end','rate','mode'].includes(k))&&Number.isFinite(c.start)&&c.start>=0&&Number.isFinite(c.end)&&c.end>c.start&&[0.25,0.5,1,1.5,2,4].includes(c.rate)&&['once','loop','bounce'].includes(c.mode);}
 function sfondoValido(s,d){const b=s.backgroundMedia;return (s.background===undefined||/^#[a-fA-F0-9]{6}$/.test(s.background))&&(s.backgroundPattern===undefined||Object.hasOwn(CARTE,s.backgroundPattern))&&(s.backgroundCustom===undefined||F.valido(s.backgroundCustom)&&s.backgroundCustom.modo==='immagine')&&[b,s.backgroundPattern,s.backgroundCustom].filter(Boolean).length<=1&&(b===undefined||!!b&&!Array.isArray(b)&&Object.keys(b).every(k=>['assetId','fit','loop','muted','clip'].includes(k))&&(b.clip===undefined||d.assets?.[b.assetId]?.kind==='video'&&clipValida(b.clip))&&ID.test(b.assetId||'')&&['cover','contain'].includes(b.fit)&&['image','video'].includes(d.assets?.[b.assetId]?.kind)&&['loop','muted'].every(k=>b[k]===undefined||typeof b[k]==='boolean'));}
 const MODELLI=Object.freeze({vuota:'Vuota',titolo:'Solo titolo',testo:'Titolo e testo',colonne:'Due colonne',domanda:'Domanda'});
 const STILI=Object.freeze({essenziale:{nome:'Essenziale',sfondo:'#ffffff',colore:'#000000',font:FONT_PREDEFINITO,accento:'#0f766e'},leggibile:{nome:'Leggibile',sfondo:'#fffbeb',colore:'#1e293b',font:'atkinson',accento:'#0f766e'},lavagna:{nome:'Lavagna',sfondo:'#0f172a',colore:'#ffffff',font:'testme',accento:'#5eead4'}});
 const TIPI=['title','text','list','math','image','audio','video','shape','table','navbar','page-number','drawing'];
 const ID=/^[A-Za-z0-9_-]{1,100}$/;
 const copia=x=>JSON.parse(JSON.stringify(x));
 const nuovoId=()=>globalThis.crypto.randomUUID();
 const NAVBAR=Object.freeze({steps:'Step numerati',tabs:'Schede',progress:'Linea di avanzamento'});
 const FUSIONI=Object.freeze({normal:'Normale',multiply:'Moltiplica',screen:'Scolora',overlay:'Sovrapponi',darken:'Scurisci',lighten:'Schiarisci'});
 const FILTRI=Object.freeze({grayscale:[0,100,0],sepia:[0,100,0],brightness:[0,200,100],contrast:[0,200,100],saturate:[0,200,100],blur:[0,20,0]});
 const TESTUALI=Object.freeze(['title','text','list','math','table','navbar','page-number']);
 const filtriConsentiti=b=>!!b&&!TESTUALI.includes(b.type);
 const GRAFICA_NAVBAR=Object.freeze({tratto:'regolare',markerSize:32,gap:8,line:{width:4,color:null,opacity:.25},separator:{width:1,color:null,opacity:.25,enabled:false},border:{width:1,color:null,opacity:1},background:{color:null,opacity:0},activeBackground:{color:null,opacity:.15},activeTextColor:null,activeGraphicColor:null,activeBorderOpacity:1,activeLineOpacity:1});
 function graficaNavbar(v={}){
  const g=Object.fromEntries(Object.entries(GRAFICA_NAVBAR).map(([k,base])=>[k,base&&typeof base==='object'?{...base,...v[k]}:v[k]??base]));
  if(v.independentColors===true)g.independentColors=true;
  if(v.stepExtra>0)g.stepExtra=v.stepExtra;
  // Le navbar precedenti concatenavano tre opacità: si conserva la resa, poi ogni parte è indipendente.
  const opacita=v.activeGraphicOpacity??1;g.activeBorderOpacity=v.activeBorderOpacity??g.border.opacity*opacita;g.activeLineOpacity=v.activeLineOpacity??opacita;g.activeBackground.opacity*=opacita;
  g.separator.enabled=v.separator?.enabled??(v.separator?.width??0)>0;if(!g.separator.width)g.separator.width=1;
  return g;
 }
 // Mantiene i colori impliciti dei vecchi stili quando si modifica per la prima volta una tinta.
 function separaColoriNavbar(style){
  const g=graficaNavbar(style.navbar);
  if(g.independentColors)return g;
  const normale=style.color||null;
  g.activeTextColor??=normale;
  g.activeGraphicColor??=g.activeTextColor;
  g.activeBackground.color??=g.activeGraphicColor;
  for(const k of ['border','line','background','separator'])g[k].color??=normale;
  g.independentColors=true;
  return g;
 }
 function graficaNavbarValida(v){
  const colore=c=>c===null||typeof c==='string'&&/^#[a-fA-F0-9]{6}$/.test(c),numero=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max;
  return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>k==='independentColors'?n===true:k==='tratto'?['regolare','squig'].includes(n):['activeTextColor','activeGraphicColor'].includes(k)?colore(n):['activeGraphicOpacity','activeBorderOpacity','activeLineOpacity'].includes(k)?numero(n,1):k==='markerSize'?numero(n,80)&&n>=12:k==='gap'?numero(n,32):k==='stepExtra'?Number.isInteger(n)&&n>=1&&n<=960:['line','separator','border','background','activeBackground'].includes(k)&&!!n&&typeof n==='object'&&!Array.isArray(n)&&Object.entries(n).every(([p,x])=>p==='color'?colore(x):p==='opacity'?numero(x,1):p==='enabled'?k==='separator'&&typeof x==='boolean':p==='width'&&['line','separator','border'].includes(k)&&numero(x,16)));
 }
 function graficaNavbarCSS(v={},coloreTesto,contrastoSlide='var(--ink)'){
  if(!graficaNavbarValida(v))throw Error('Grafica della navbar non valida.');
  const g=graficaNavbar(v),automatico=g.independentColors?contrastoSlide:'currentColor';
  const out=['--nav-marker:'+g.markerSize+'px','--nav-gap:'+g.gap+'px','--nav-active-border-opacity:'+g.activeBorderOpacity,'--nav-active-line-opacity:'+g.activeLineOpacity,
   '--nav-active-text:'+(g.activeTextColor||(g.independentColors?contrastoSlide:'inherit')),'--nav-active-graphic:'+(g.activeGraphicColor||automatico)];
  if(g.stepExtra)out.push('--nav-extra:'+g.stepExtra+'px');
  const impliciti=g.independentColors?{}:{activeBackground:'var(--nav-active-graphic,currentColor)',separator:coloreTesto};
  for(const k of ['line','separator','border','background','activeBackground']){
   const n=g[k],nome=k==='activeBackground'?'active-bg':k==='background'?'bg':k;
   out.push('--nav-'+nome+'-color:'+(n.color||impliciti[k]||automatico),'--nav-'+nome+'-opacity:'+n.opacity);
   if(n.width!==undefined)out.push('--nav-'+nome+'-width:'+(k==='separator'&&!n.enabled?0:n.width)+'px');
  }
  return out.join(';');
 }
 const comune=b=>!!b&&['navbar','page-number'].includes(b.type);
 function aspettoConsentito(b,assets={}){return !!b&&!['audio','video'].includes(b.type)&&assets[b.assetId]?.mimeType!=='image/gif';}
 function aspettoValido(v){return !!v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([k,n])=>k==='blend'?Object.hasOwn(FUSIONI,n):k==='opacity'?Number.isFinite(n)&&n>=0&&n<=1:Object.hasOwn(FILTRI,k)&&Number.isFinite(n)&&n>=FILTRI[k][0]&&n<=FILTRI[k][1]);}
 function aspettoCSS(v={}){if(!aspettoValido(v))throw Error('Aspetto non valido.');const filtri=Object.keys(FILTRI).filter(k=>v[k]!==undefined).map(k=>k+'('+v[k]+(k==='blur'?'px':'%')+')');return 'opacity:'+(v.opacity??1)+';mix-blend-mode:'+(v.blend||'normal')+(filtri.length?';filter:'+filtri.join(' '):'');}
 function lettera(n){let s='';for(;n>0;n=Math.floor((n-1)/26))s=String.fromCharCode(97+(n-1)%26)+s;return s;}
 function numeroPagina(h,v,totale){return String(h+1)+(v?lettera(v):'')+'/'+totale;}
 function passi(d,h,v,scope='all'){return d.stacks.flatMap((p,x)=>p.slides.filter((_,y)=>scope==='all'||y===0).map((s,y)=>({h:x,v:y,title:s.title||'Senza titolo',numero:String(x+1)+(y?lettera(y):''),attivo:x===h&&(scope==='main'||y===v)})));}
 function modelloComune(type){return {type,slot:'body',...(type==='navbar'?{variant:'steps',scope:'all',orientation:'horizontal',activeZoom:1}:{}),style:{fontSize:type==='navbar'?18:24,align:type==='navbar'?'left':'right',box:type==='navbar'?{x:7,y:90,width:74,height:8}:{x:84,y:91,width:12,height:6}}};}
 function sincronizzaComuni(d,s,id){
  for(const type of ['navbar','page-number']){const modello=s.blocks.find(b=>b.type===type)||posizioni(d).flatMap(p=>p.slide.blocks).find(b=>b.type===type);if(!modello)continue;
   for(const p of posizioni(d)){let b=p.slide.blocks.find(b=>b.type===type);if(!b){b={...copia(modello),id:id(),hidden:false};delete b.matchId;p.slide.blocks.push(b);}else{b.style=copia(modello.style||{});if(type==='navbar'){b.variant=modello.variant;b.scope=modello.scope;b.orientation=modello.orientation||'horizontal';b.activeZoom=modello.activeZoom??1;}}}
  }
 }
 function slide(id=nuovoId){return {id:id(),title:'Nuova slide',layout:'free',autoAnimate:{enabled:false,groupId:null,duration:0.6},blocks:[],animations:[],notes:{markdown:''}};}
 const VERSIONI=Object.freeze([VERSIONE,VERSIONE_TABELLE,VERSIONE_ENFASI_E_TITOLI,VERSIONE_INTERLINEA,VERSIONE_ESTENSIONE_NAVBAR,VERSIONE_COLORI_NAVBAR,VERSIONE_CLIP_SFONDO,VERSIONE_TRANSIZIONE_STATI,VERSIONE_TIPOGRAFIA]);
 /* Perché una presentazione dello zaino non si apre (lib/presentazioni.js, elencoCompleto) e la riga che lo dice, la
    stessa nella barra laterale e nella tendina di PRESENTA (cancelletto del 18 novembre 2026). */
 const MOTIVI=Object.freeze({piuNuova:'creata da una ZAINO più nuova',illeggibile:'file illeggibile',nonValida:'file non valido',altroZaino:'appartiene a un altro zaino',nonPresentazione:'non è una presentazione',collegamento:'è un collegamento simbolico, che per sicurezza non si segue'});
 function nonSiApre(n){return n.motivo==='nonPresentazione'?'Non è una presentazione: '+n.nome:'Non si apre: '+(n.titolo?'“'+n.titolo+'”':n.nome)+' — '+(MOTIVI[n.motivo]||MOTIVI.nonValida);}
 /* Un disegno Drawably «senza colore» (Carta o Contorno a 'none', cancelletto del 18 novembre 2026) è un valore che lo
    schema di prima non accetta: anche lui porta la 2, come le tabelle ricche e le guide. */
 const senzaColore=b=>['fondo','carta'].some(k=>b.drawing?.drawably?.proprieta?.[k]==='none');
 const fontNuovo=font=>font==='barlow'||font==='cormorant-garamond';
 const tipografiaNuova=stile=>fontNuovo(stile?.fontFamily)||stile?.fontWeight===100;
 const temaConFontNuovo=tema=>fontNuovo(tema?.font)||tipografiaNuova(tema?.stileTitolo)||tipografiaNuova(tema?.stileTesto);
 const celleConFontNuovo=tabella=>Array.isArray(tabella?.cells)&&tabella.cells.some(r=>Array.isArray(r)&&
  r.some(c=>typeof c?.font==='string'&&fontNuovo(Tb.idFont(CARATTERI,c.font))));
 const paroleConFontNuovo=testo=>Array.isArray(testo?.richText)&&testo.richText.some(n=>tipografiaNuova(n?.style));
 function versione(d,conTipografia=true){
  let minima=d.backgroundCommon?.backgroundMedia?.clip?VERSIONE_CLIP_SFONDO:VERSIONE;
  if(conTipografia&&tipografiaNuova(d.settings))return VERSIONE_TIPOGRAFIA;
  const metadatiNuovi=testo=>Array.isArray(testo?.richText)&&testo.richText.some(n=>n?.linkTitle!==undefined||n?.markdown!==undefined&&n.style!==undefined);
  for(const pila of d.stacks||[])for(const slide of pila.slides||[]){
   if(conTipografia&&temaConFontNuovo(slide.temaTesto))return VERSIONE_TIPOGRAFIA;
   if(slide.autoAnimate?.transition!==undefined)minima=Math.max(minima,VERSIONE_TRANSIZIONE_STATI);
   if(slide.backgroundMedia?.clip)minima=Math.max(minima,VERSIONE_CLIP_SFONDO);
   if(slide.notes?.lineHeight!==undefined)minima=Math.max(minima,VERSIONE_INTERLINEA);
   if(slide.temaTesto?.guide!==undefined)minima=Math.max(minima,VERSIONE_TABELLE);
   for(const blocco of slide.blocks||[]){
    if(conTipografia&&(tipografiaNuova(blocco.style)||paroleConFontNuovo(blocco)||celleConFontNuovo(blocco.tabella)||
       (Array.isArray(blocco.items)&&blocco.items.some(paroleConFontNuovo))))return VERSIONE_TIPOGRAFIA;
    if(blocco.style?.navbar?.independentColors)minima=Math.max(minima,VERSIONE_COLORI_NAVBAR);
    if(blocco.style?.navbar?.stepExtra!==undefined)minima=Math.max(minima,VERSIONE_ESTENSIONE_NAVBAR);
    if(blocco.drawing?.drawably?.proprieta?.interlinea!==undefined||blocco.drawing?.squig?.proprieta?.interlinea!==undefined)minima=Math.max(minima,VERSIONE_INTERLINEA);
    if(metadatiNuovi(blocco)||(Array.isArray(blocco.items)&&blocco.items.some(metadatiNuovi)))minima=Math.max(minima,VERSIONE_ENFASI_E_TITOLI);
    if(blocco.tabella!==undefined||senzaColore(blocco))minima=Math.max(minima,VERSIONE_TABELLE);
   }
  }
  return minima;
 }
 function crea(zaino,title='Nuova presentazione',id=nuovoId){return {schemaVersion:VERSIONE,id:id(),zainoId:zaino,title,revision:0,settings:{width:1280,height:720,theme:'zaino-light',navigationMode:'default',reducedMotion:false},assets:{},stacks:[{id:id(),slides:[slide(id)]}]};}
 function posizioni(d){return d.stacks.flatMap((p,h)=>p.slides.map((s,v)=>({slide:s,stack:p,h,v})));}
 function trova(d,id){const p=posizioni(d).find(p=>p.slide.id===id);if(!p)throw Error('Slide non più disponibile.');return p;}
 function bersagli(s){return s.blocks.flatMap(b=>[b.id,...(b.items||[]).map(i=>i.id)]);}
 // Percentuali del foglio: il salvataggio resta indipendente dallo zoom e dallo split.
 /* Le LINEE GUIDA di uno stile di slide (richiesta dell'utente del 18 novembre 2026): posizioni in percentuale della slide,
    x le verticali e y le orizzontali, al più 40 per asse, arrotondate al centesimo, in ordine e senza doppioni. Si
    creano coi righelli di TUNING, stanno nello stile (temaTesto.guide, così viaggiano con lo stile, con «Copia stile» e
    con le slide nuove) e in PRESENTA si vedono e agganciano gli oggetti. */
 const MAX_GUIDE=40;
 function guide(v){
  if(v==null)return {x:[],y:[]};if(typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>k!=='x'&&k!=='y'))throw Error('Linee guida non valide.');
  const asse=a=>{if(a==null)return [];if(!Array.isArray(a)||a.length>MAX_GUIDE||a.some(n=>typeof n!=='number'||!Number.isFinite(n)||n<0||n>100))throw Error('Linee guida non valide.');return [...new Set(a.map(n=>Math.round(n*100)/100))].sort((p,q)=>p-q);};
  return {x:asse(v.x),y:asse(v.y)};
 }
 function temaPersonale(v){
  let g=null;if(v&&v.guide!==undefined){try{g=guide(v.guide);}catch(_){return null;}}
  if(!v||typeof v.nome!=='string'||!v.nome.trim()||v.nome.length>40||!Object.hasOwn(CARATTERI,v.font)||!['sfondo','colore','accento'].every(k=>typeof v[k]==='string'&&/^#[a-fA-F0-9]{6}$/.test(v[k]))||!['titolo','testo'].every(k=>Number.isFinite(v[k])&&v[k]>=12&&v[k]<=120))return null;
  return {nome:v.nome.trim(),font:v.font,sfondo:v.sfondo,colore:v.colore,accento:v.accento,titolo:v.titolo,testo:v.testo,...(v.stileTitolo?{stileTitolo:copia(v.stileTitolo)}:{}),...(v.stileTesto?{stileTesto:copia(v.stileTesto)}:{}),...(v.carta?{carta:v.carta}:{}),...(v.sfondoPersonale?{sfondoPersonale:copia(F.esigi(v.sfondoPersonale))}:{}),...(g&&(g.x.length||g.y.length)?{guide:g}:{})};
 }
 // Anche una slide ancora vuota deve ricordare la tipografia importata.
 function baseTesto(s,type){
  const t=s.temaTesto;if(!t||!['title','text','list'].includes(type))return {};
  return {fontFamily:t.font,color:type==='title'?t.accento:t.colore,fontSize:type==='title'?t.titolo:t.testo,lineHeight:type==='title'?1.15:1.4,...copia((type==='title'?t.stileTitolo:t.stileTesto)||{})};
 }
 function stileSlide(s,d){const fondo=d?sfondoSlide(d,s):s;return {layout:s.layout,...(s.temaTesto?{temaTesto:copia(s.temaTesto)}:{}),background:fondo.background||null,...(fondo.backgroundMedia?{backgroundMedia:copia(fondo.backgroundMedia)}:{}),...(fondo.backgroundPattern?{backgroundPattern:fondo.backgroundPattern}:{}),...(fondo.backgroundCustom?{backgroundCustom:copia(fondo.backgroundCustom)}:{}),blocks:s.blocks.map(b=>({type:b.type,style:copia(b.style||{})}))};}
 function coloreSfondo(d,fondo){return fondo.background||(d.settings.theme==='zaino-dark'?'#0f1115':'#fbfbfa');}
 function contrasto(c){const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#16181d':'#fbfbfa';}
 function riquadro(b){return !!b&&!Array.isArray(b)&&Object.keys(b).length===4&&['x','y','width','height'].every(k=>Number.isFinite(b[k]))&&b.x>=0&&b.y>=0&&b.width>=2&&b.height>=2&&b.x+b.width<=100.001&&b.y+b.height<=100.001;}
 function selezioneObsoleta(o,corrente,gesto){return o.selezioneGiro<corrente?.selezioneGiro||!!gesto&&o.selezioneGiro<=gesto.generazione&&o.selezionato!==gesto.id;}
 function ritaglioValido(c){return !!c&&Number.isFinite(c.aspect)&&c.aspect>=.01&&c.aspect<=100&&Object.keys(c).length===5&&riquadro({x:c.x,y:c.y,width:c.width,height:c.height});}
 function ritaglia(c,dx,dy,lato){
  if(!ritaglioValido(c)||!Number.isFinite(dx)||!Number.isFinite(dy)||!['sposta','n','s','e','w','ne','nw','se','sw'].includes(lato))throw Error('Ritaglio non valido.');
  const lim=(v,a,b)=>Math.max(a,Math.min(b,v)),box={x:c.x,y:c.y,width:c.width,height:c.height};
  if(lato==='sposta')return {...muovi(box,dx,dy),aspect:c.aspect};
  let x=c.x,y=c.y,r=x+c.width,b=y+c.height;
  if(lato.includes('w'))x=lim(x+dx,0,r-2);if(lato.includes('e'))r=lim(r+dx,x+2,100);
  if(lato.includes('n'))y=lim(y+dy,0,b-2);if(lato.includes('s'))b=lim(b+dy,y+2,100);
  return {x,y,width:r-x,height:b-y,aspect:c.aspect};
 }
 function proporzioneRitaglio(c,ratio){
  if(!ritaglioValido(c)||!Number.isFinite(ratio)||ratio<=0)throw Error('Proporzione non valida.');
  const width=Math.min(c.width,c.height*ratio/c.aspect),height=width*c.aspect/ratio;
  const r={x:c.x+(c.width-width)/2,y:c.y+(c.height-height)/2,width,height,aspect:c.aspect};if(!ritaglioValido(r))throw Error('Allarga il ritaglio prima di cambiare proporzione.');return r;
 }
 function muovi(b,dx,dy,ridimensiona=false){
  if(!riquadro(b)||!Number.isFinite(dx)||!Number.isFinite(dy))throw Error('Posizione non valida.');const r={...b},lim=(n,a,z)=>Math.max(a,Math.min(z,n));
  if(ridimensiona){r.width=lim(b.width+dx,2,100-b.x);r.height=lim(b.height+dy,2,100-b.y);}else{r.x=lim(b.x+dx,0,100-b.width);r.y=lim(b.y+dy,0,100-b.height);}
  return Object.fromEntries(Object.entries(r).map(([k,v])=>[k,Math.round(v*1000)/1000]));
 }
 function iniziale(b,i=0){return b.type==='title'?{x:7,y:6,width:86,height:18}:{x:i%2?53:7,y:30+Math.floor(i/2)%2*30,width:40,height:Math.floor(i/2)%2?27:55};}
 /* `modo` è il nome di una disposizione preinstallata o una disposizione dell'utente (TUNING): le zone sono
    DATI di presentazioni/disposizioni.js, cercato qui e non in testa al file perché serve solo a questo gesto. */
 function disponi(s,modo){
  if(s.blocks.some(comune))return contenutiDisposti(s,contenuti=>disponi(contenuti,modo));
  const P=typeof module==='object'&&module.exports?require('./disposizioni'):globalThis.PresentaDisposizioni;if(!P)throw Error('Disposizioni non disponibili.');
  return P.scatole(s.blocks,modo);
 }
 function allinea(s,ids,modo){
  const scelti=s.blocks.filter(b=>ids.includes(b.id));if(scelti.some(comune))throw Error('Allinea soltanto i contenuti: navbar e numeratore conservano la loro posizione.');const boxes=s.blocks.map(b=>({id:b.id,box:copia(b.style?.box||iniziale(b))})),gruppo=boxes.filter(b=>ids.includes(b.id));
  if(scelti.length<2||scelti.length!==new Set(ids).size)throw Error('Seleziona almeno due oggetti.');
  if(!['left','right','center','top','bottom','middle','distribuisci-x','distribuisci-y'].includes(modo))throw Error('Allineamento non disponibile.');
  const minX=Math.min(...gruppo.map(v=>v.box.x)),minY=Math.min(...gruppo.map(v=>v.box.y)),maxX=Math.max(...gruppo.map(v=>v.box.x+v.box.width)),maxY=Math.max(...gruppo.map(v=>v.box.y+v.box.height));
  if(modo.startsWith('distribuisci-')){if(gruppo.length<3)throw Error('Seleziona almeno tre oggetti da distribuire.');const x=modo.endsWith('x'),asse=x?'x':'y',dimensione=x?'width':'height';gruppo.sort((a,b)=>a.box[asse]-b.box[asse]);const min=x?minX:minY,max=x?maxX:maxY,spazio=(max-min-gruppo.reduce((s,b)=>s+b.box[dimensione],0))/(gruppo.length-1);let pos=min;for(const b of gruppo){b.box[asse]=pos;pos+=b.box[dimensione]+spazio;}}
  else for(const b of gruppo){if(modo==='left')b.box.x=minX;if(modo==='right')b.box.x=maxX-b.box.width;if(modo==='center')b.box.x=(minX+maxX-b.box.width)/2;if(modo==='top')b.box.y=minY;if(modo==='bottom')b.box.y=maxY-b.box.height;if(modo==='middle')b.box.y=(minY+maxY-b.box.height)/2;}
  return boxes;
 }
 // La barra occupa una fascia sul bordo più vicino; il numero riserva il piede/testa.
 // L'area resta rettangolare: griglia, trascinamento e disposizioni condividono i margini.
 function areaUtile(s){
  let x=7,y=7,r=93,b=93;
  for(const v of s.blocks.filter(v=>comune(v)&&!v.hidden)){const q=v.style?.box||modelloComune(v.type).style.box;
   if(v.type==='navbar'&&v.orientation==='vertical'){if(q.x+q.width/2<=50)x=Math.max(x,q.x+q.width+2);else r=Math.min(r,q.x-2);}
   else if(q.y+q.height/2<=50)y=Math.max(y,q.y+q.height+2);else b=Math.min(b,q.y-2);
  }
  if(r-x<8||b-y<8)throw Error('Sposta o riduci navbar e numeratore: manca spazio per i contenuti.');
  return {x,y,width:r-x,height:b-y};
 }
 function limitaArea(box,area){const width=Math.min(box.width,area.width),height=Math.min(box.height,area.height);return {x:Math.max(area.x,Math.min(box.x,area.x+area.width-width)),y:Math.max(area.y,Math.min(box.y,area.y+area.height-height)),width,height};}
 // Le preferenze del gesto restano fuori dal documento e dall’esportazione.
 const PASSI_FRECCE=Object.freeze([1,2,5,10,20,50]);
 function passoFrecce(v){const n=Number(v);return PASSI_FRECCE.includes(n)?n:1;}
 function deltaFreccia(tasto,passo=1,veloce=false,larghezza=1280,altezza=720){const d=passoFrecce(passo)*(veloce?3:1);return ({ArrowLeft:[-d*100/larghezza,0],ArrowRight:[d*100/larghezza,0],ArrowUp:[0,-d*100/altezza],ArrowDown:[0,d*100/altezza]})[tasto]||null;}
 function vincolaSpostamento(dx,dy,asse=null){
  if(!Number.isFinite(dx)||!Number.isFinite(dy))throw Error('Spostamento non valido.');
  if(!['x','y'].includes(asse))asse=dx||dy?(Math.abs(dx)>=Math.abs(dy)?'x':'y'):null;
  return {dx:asse==='y'?0:dx,dy:asse==='x'?0:dy,asse};
 }
 function limitaDelta(boxes,dx,dy,area={x:0,y:0,width:100,height:100}){
  if(!boxes.length||!boxes.every(riquadro)||!Number.isFinite(dx)||!Number.isFinite(dy))throw Error('Posizione del gruppo non valida.');
  return [Math.max(area.x-Math.min(...boxes.map(b=>b.x)),Math.min(dx,area.x+area.width-Math.max(...boxes.map(b=>b.x+b.width)))),Math.max(area.y-Math.min(...boxes.map(b=>b.y)),Math.min(dy,area.y+area.height-Math.max(...boxes.map(b=>b.y+b.height))))];
 }
 function proiettaBox(box,da,a){return limitaArea({x:a.x+(box.x-da.x)/da.width*a.width,y:a.y+(box.y-da.y)/da.height*a.height,width:Math.max(2,box.width/da.width*a.width),height:Math.max(2,box.height/da.height*a.height)},a);}
 function contenutiDisposti(s,disponi){const a=areaUtile(s);return [...disponi({...s,blocks:s.blocks.filter(b=>!comune(b))}).map(v=>({...v,box:proiettaBox(v.box,{x:7,y:6,width:86,height:87},a)})),...s.blocks.filter(comune).map(b=>({id:b.id,box:copia(b.style.box)}))];}
 function righelli(n,area={x:7,y:7,width:86,height:86}){
  if(![0,2,3,4].includes(n))throw Error('Griglia non disponibile.');
  const x=n?Array.from({length:n+1},(_,i)=>area.x+area.width*i/n):[],y=n?Array.from({length:n+1},(_,i)=>area.y+area.height*i/n):[];return {divisioni:n||3,linee:x,x,y};
 }
 function cellePosizione(n,{riga=null,colonna=null}){
  if(![2,3,4].includes(n)||[riga,colonna].some(v=>v!==null&&(!Number.isInteger(v)||v<0||v>=n))||riga===null&&colonna===null)throw Error('Posizione non disponibile.');
  return Array.from({length:n*n},(_,i)=>i).filter(i=>(riga===null||Math.floor(i/n)===riga)&&(colonna===null||i%n===colonna));
 }
 function ancoraGriglia(b,{divisioni=3,riga=null,colonna=null},area={x:7,y:7,width:86,height:86}){
  cellePosizione(divisioni,{riga,colonna});if(!riquadro(b))throw Error('Posizione non valida.');
  b=limitaArea(b,area);return muovi(b,colonna===null?0:area.x+(area.width-b.width)*colonna/(divisioni-1)-b.x,riga===null?0:area.y+(area.height-b.height)*riga/(divisioni-1)-b.y);
 }
 function aggancia(box,altri,soglia=.7,riferimenti=[7,50,93]){
  if(!riquadro(box))throw Error('Posizione non valida.');const b={...box},guide=[];
  for(const [asse,dim]of [['x','width'],['y','height']]){const linee=[...(Array.isArray(riferimenti)?riferimenti:riferimenti[asse]),...altri.flatMap(v=>[v[asse],v[asse]+v[dim]/2,v[asse]+v[dim]])];let scelta=null;
   for(const f of [0,.5,1])for(const linea of linee){const delta=linea-(box[asse]+box[dim]*f);if(Math.abs(delta)<=soglia&&(!scelta||Math.abs(delta)<Math.abs(scelta.delta)))scelta={delta,linea};}
   if(scelta&&b[asse]+scelta.delta>=0&&b[asse]+scelta.delta+b[dim]<=100){b[asse]+=scelta.delta;guide.push({asse,pos:scelta.linea});}
  }return {box:b,guide};
 }
 function sistema(s){
  if(s.blocks.some(comune))return contenutiDisposti(s,sistema);
  const titolo=s.blocks.find(b=>b.type==='title'),corpo=s.blocks.filter(b=>b!==titolo),media=corpo.filter(b=>['image','audio','video'].includes(b.type)),testi=corpo.filter(b=>!media.includes(b));
  const out=titolo?[{id:titolo.id,box:{x:7,y:6,width:86,height:18}}]:[],alto=titolo?29:7,altezza=titolo?64:86;
  function colonna(bs,x,w){const h=altezza/Math.max(1,bs.length);if(h<4)throw Error('Troppi oggetti per una sola slide. Distribuiscili su più slide.');bs.forEach((b,i)=>out.push({id:b.id,box:{x,y:alto+i*h,width:w,height:h-2}}));}
  if(media.length&&testi.length){colonna(media,7,40);colonna(testi,53,40);}else if(corpo.length>3){colonna(corpo.filter((_,i)=>i%2===0),7,40);colonna(corpo.filter((_,i)=>i%2),53,40);}else colonna(corpo,7,86);
  return out;
 }
 function trasportoSidebar(file,corso,tipo){
  if(typeof file!=='string'||!file||/[\\/\x00]/.test(file)||!corso)return null;
  if(file.startsWith('album:')&&ID.test(file.slice(6)))return {tipo:'album',id:file.slice(6),corso};
  return ['audio','video'].includes(tipo)?{version:1,tipo,file,corso}:null;
 }
 function ancora(b,nome,area={x:7,y:7,width:86,height:86}){b=limitaArea(b,area);const [v,h]=nome.split('-'),x={sinistra:area.x,centro:area.x+(area.width-b.width)/2,destra:area.x+area.width-b.width},y={alto:area.y,centro:area.y+(area.height-b.height)/2,basso:area.y+area.height-b.height};if(!(h in x)||!(v in y))throw Error('Posizione non disponibile.');return muovi(b,x[h]-b.x,y[v]-b.y);}
 // I modelli nascono vuoti: nessun testo d'esempio può finire per errore nella lezione.
 function daModello(nome,origine,id=nuovoId){
  if(!Object.hasOwn(MODELLI,nome))throw Error('Modello della slide non disponibile.');
  const s=slide(id);if(origine.temaTesto)s.temaTesto=copia(origine.temaTesto);if(origine.background)s.background=origine.background;if(origine.backgroundMedia)s.backgroundMedia=copia(origine.backgroundMedia);if(origine.backgroundPattern)s.backgroundPattern=origine.backgroundPattern;if(origine.backgroundCustom)s.backgroundCustom=copia(origine.backgroundCustom);
  function aggiungi(type,box,extra={}){const precedente=origine.blocks.find(b=>b.type===type),style={...baseTesto(s,type),...copia(precedente?.style||{})};for(const k of ['box','column','span','row','rowSpan'])delete style[k];s.blocks.push({id:id(),type,slot:type==='title'?'title':'body',markdown:'',style:{...style,...extra,box}});}
  if(nome!=='vuota')aggiungi('title',nome==='domanda'?{x:10,y:20,width:80,height:32}:iniziale({type:'title'}),nome==='domanda'?{align:'center'}:{});
  if(nome==='testo')aggiungi('text',{x:7,y:29,width:86,height:61});
  if(nome==='colonne'){aggiungi('text',{x:7,y:29,width:40,height:61});aggiungi('text',{x:53,y:29,width:40,height:61});}
  if(nome==='domanda')aggiungi('text',{x:15,y:60,width:70,height:26},{align:'center'});
  return s;
 }
 function copiaOggetto(d,slideId,blockId){const block=trova(d,slideId).slide.blocks.find(b=>b.id===blockId);if(!block)throw Error('Seleziona un oggetto da copiare.');return {documentId:d.id,block:copia(block)};}
 function valida(d){
  const errors=[];if(!d||typeof d!=='object'||Array.isArray(d))return {ok:false,errors:['Documento non valido.']};
  if(!VERSIONI.includes(d.schemaVersion))errors.push('Versione del documento non supportata: nessuna riscrittura consentita.');
  else if(d.schemaVersion!==versione(d)&&d.schemaVersion!==versione(d,false))errors.push('Versione del documento incoerente: il numero non corrisponde ai campi salvati.');
  if(!ID.test(d.id||'')||typeof d.zainoId!=='string'||!d.zainoId||/[\\/\x00]/.test(d.zainoId))errors.push('Identità del documento non valida.');
  if(typeof d.title!=='string'||!d.title.trim()||d.title.length>140)errors.push('Titolo non valido.');
  if(!Number.isSafeInteger(d.revision)||d.revision<0)errors.push('Revisione non valida.');
  if(!d.settings||!['default','grid'].includes(d.settings.navigationMode)||!Number.isFinite(d.settings.width)||!Number.isFinite(d.settings.height))errors.push('Impostazioni non valide.');
  if(d.settings?.fontFamily!==undefined&&!Object.hasOwn(CARATTERI,d.settings.fontFamily))errors.push('Carattere della presentazione non disponibile.');
  if(!d.assets||typeof d.assets!=='object'||Array.isArray(d.assets))errors.push('Risorse non valide.');
  if(d.backgroundCommon!==undefined&&(!d.backgroundCommon||typeof d.backgroundCommon!=='object'||Array.isArray(d.backgroundCommon)||Object.keys(d.backgroundCommon).some(k=>!CHIAVI_SFONDO.includes(k))||!sfondoValido(d.backgroundCommon,d)))errors.push('Sfondo comune non valido.');
  if(!Array.isArray(d.stacks)||!d.stacks.length||d.stacks.length>300)return {ok:false,errors:errors.concat('La presentazione deve contenere almeno una pila (massimo 300).')};
  const ids=new Set(),add=id=>{if(!ID.test(id||'')||ids.has(id))errors.push('Identità mancante o duplicata.');ids.add(id);};add(d.id);
  let quanti=0;
  for(const stack of d.stacks){
   add(stack.id);if(!Array.isArray(stack.slides)||!stack.slides.length){errors.push('Pila senza slide.');continue;}
   for(const s of stack.slides){
    quanti++;add(s.id);
    if(s.notes?.lineHeight!==undefined&&(!Number.isFinite(s.notes.lineHeight)||s.notes.lineHeight<1||s.notes.lineHeight>2))errors.push('Interlinea degli appunti privati non valida.');
    if(!LAYOUT.includes(s.layout)||!Array.isArray(s.blocks)||!Array.isArray(s.animations)||typeof s.notes?.markdown!=='string'){errors.push('Slide non valida.');continue;}
    if(s.temaTesto!==undefined&&(!s.temaTesto||!temaPersonale({...s.temaTesto,nome:'Tema',sfondo:'#ffffff'})))errors.push('Tipografia della slide non valida.');
    if(!sfondoValido(s,d))errors.push('Sfondo non valido.');
    if(s.backgroundIndependent!==undefined&&typeof s.backgroundIndependent!=='boolean')errors.push('Sfondo autonomo non valido.');
    for(const type of ['navbar','page-number'])if(s.blocks.filter(b=>b.type===type).length>1)errors.push('Oggetto comune duplicato.');
    const targets=new Set();const corrispondenze=new Set();
    for(const b of s.blocks){
     add(b.id);targets.add(b.id);if(b.style?.box&&!riquadro(b.style.box))errors.push('Riquadro fuori dal foglio.');if(b.style?.verticalAlign&&!['start','center','end'].includes(b.style.verticalAlign))errors.push('Posizione verticale non valida.');if(!TIPI.includes(b.type))errors.push('Tipo di blocco non supportato.');
     if(b.hidden!==undefined&&(!comune(b)||typeof b.hidden!=='boolean'))errors.push('Visibilità non valida.');
     if(b.type==='navbar'&&(!Object.hasOwn(NAVBAR,b.variant)||!['main','all'].includes(b.scope)||b.orientation!==undefined&&!['horizontal','vertical'].includes(b.orientation)||b.activeZoom!==undefined&&![1,1.1,1.2,1.3].includes(b.activeZoom)))errors.push('Navbar non valida.');
     if(b.type==='drawing'&&!V.valida(b.drawing))errors.push('Disegno vettoriale non valido.');
     if(b.style?.navbar!==undefined&&(b.type!=='navbar'||!graficaNavbarValida(b.style.navbar)))errors.push('Grafica della navbar non valida.');
     if(b.style?.appearance!==undefined&&(!aspettoConsentito(b,d.assets)||!aspettoValido(b.style.appearance)))errors.push('Aspetto non valido per questo oggetto.');
     if(b.style?.fontWeight!==undefined&&![100,200,300,400,500,600,700,800,900].includes(b.style.fontWeight))errors.push('Peso del carattere non valido.');
     if(b.style?.fontFamily!==undefined&&!Object.hasOwn(CARATTERI,b.style.fontFamily))errors.push('Carattere non disponibile.');
     for(const k of ['bold','italic','underline'])if(b.style?.[k]!==undefined&&typeof b.style[k]!=='boolean')errors.push('Formato del testo non valido.');
     if(b.style?.lineHeight!==undefined&&(!Number.isFinite(b.style.lineHeight)||b.style.lineHeight<1||b.style.lineHeight>2))errors.push('Interlinea non valida.');
     for(const item of b.items||[]){add(item.id);targets.add(item.id);if(item.richText!==undefined&&!T.valida(item.richText))errors.push('Testo formattato non valido.');}
     if(b.richText!==undefined&&(!['title','text'].includes(b.type)||!T.valida(b.richText)))errors.push('Testo formattato non valido.');
     if(b.assetId&&!Object.hasOwn(d.assets||{},b.assetId))errors.push('Risorsa del blocco mancante.');
     if(['image','audio','video'].includes(b.type)&&d.assets?.[b.assetId]?.kind!==b.type)errors.push('Tipo del blocco e della risorsa non coerenti.');
     if(b.type==='shape'&&!['rectangle','ellipse','arrow'].includes(b.shape))errors.push('Forma non valida.');
     if(b.type==='table'&&(!Array.isArray(b.table)||b.table.length<1||b.table.length>20||!b.table.every(r=>Array.isArray(r)&&r.length===b.table[0].length&&r.length>=1&&r.length<=10&&r.every(c=>typeof c==='string'&&c.length<=2000))))errors.push('Tabella non valida.');
     /* La tabella ricca la convalida il modulo delle tabelle, che è anche chi la disegna: un campo che non
        conosce lo rifiuta dicendolo, come negli appunti. */
     if(b.tabella!==undefined){if(b.type!=='table'||!Array.isArray(b.table))errors.push('Solo una tabella può avere il campo «tabella».');else if(!Tb)errors.push('Tabella ricca non leggibile: manca il modulo delle tabelle.');else try{Tb.delBlocco(b);}catch(e){errors.push('Tabella non valida: '+e.message);}}
     if(b.crop!==undefined&&(b.type!=='image'||!ritaglioValido(b.crop)))errors.push('Ritaglio dell’immagine non valido.');
     for(const k of ['start','end'])if(b[k]!==undefined&&(!Number.isFinite(b[k])||b[k]<0||b[k]>604800))errors.push('Tempo del media non valido.');
     if(b.end!==undefined&&b.end<=(b.start||0))errors.push('Intervallo del media non valido.');
     if(b.matchId){if(corrispondenze.has(b.matchId)||!s.autoAnimate?.enabled)errors.push('Corrispondenza Auto-Animate incoerente.');corrispondenze.add(b.matchId);}
    }
    for(const a of s.animations){
     if(!targets.has(a.targetId)||!Number.isSafeInteger(a.step)||a.step<1||a.step>1000||!Object.hasOwn(EFFETTI,a.effect))errors.push('Azione animata non valida.');
     const tipo=s.blocks.find(b=>b.id===a.targetId)?.type||(s.blocks.some(b=>b.items?.some(i=>i.id===a.targetId))?'text':null);const errore=A.errore(a,tipo);if(errore)errors.push(errore);
    }
    const passi=[...new Set(s.animations.map(a=>a.step))].sort((a,b)=>a-b);if(passi.some((n,i)=>n!==i+1))errors.push('I passaggi devono essere consecutivi a partire da 1.');
    if(s.autoAnimate?.transition!==undefined&&s.autoAnimate.transition!=='fade')errors.push('Transizione tra stati non valida.');
    if(s.autoAnimate?.enabled&&!ID.test(s.autoAnimate.groupId||''))errors.push('Gruppo Auto-Animate mancante.');
   }
  }
  if(quanti>300)errors.push('Massimo 300 slide per documento.');
  for(const [id,a] of Object.entries(d.assets||{})){
   if(!ID.test(id)||!a||!['image','audio','video'].includes(a.kind)||!/^assets\/[a-f0-9]{64}\.[a-z0-9]{2,5}$/.test(a.path||''))errors.push('Risorsa locale non valida.');
   if(a&&!a.path?.startsWith('assets/'+a.sha256+'.'))errors.push('Impronta e percorso della risorsa non coerenti.');
  }
  return {ok:!errors.length,errors};
 }
 function esigi(d){const r=valida(d);if(!r.ok)throw Error(r.errors.join(' '));return d;}
 function duplicata(s,id,collega){
  const n=copia(s),mappa=new Map();n.id=id();
  for(const b of n.blocks){const prima=b.id;b.id=id();mappa.set(prima,b.id);if(!collega)delete b.matchId;for(const item of b.items||[]){const prima=item.id;item.id=id();mappa.set(prima,item.id);}}
  n.animations=n.animations.map(a=>({...a,targetId:mappa.get(a.targetId)}));
  if(!collega)n.autoAnimate={enabled:false,groupId:null,duration:s.autoAnimate.duration};return n;
 }
 function senzaCarattere(style,font){const s=T.aggiornaStile(style,{fontFamily:font});delete s.fontFamily;return s;}
 function carattereEreditato(ns,font){return T.normalizza(ns.map(n=>n.style?{...n,style:senzaCarattere(n.style,font)}:n));}
 function destinazioneSlide(d,da,a,quota){
  if(da===a||!Number.isFinite(quota))return null;const p=trova(d,da),q=trova(d,a);
  const dentro=quota>=.25&&quota<=.75;if(p.v===0&&p.stack===q.stack)return null;
  return {tipo:dentro?'approfondisciSlide':'riordinaSlide',slideId:da,destinazione:a,...(dentro?{}:{dopo:quota>.75})};
 }
 const chiudi=d=>{d.schemaVersion=versione(d);return esigi(d);};
 /* I riquadri nuovi degli oggetti di una slide (le misure di un layout, o di «Sistema la slide»): la slide diventa a riquadri liberi. */
 function posaRiquadri(s,boxes){
  if(!Array.isArray(boxes)||boxes.length!==s.blocks.length||new Set(boxes.map(x=>x.id)).size!==s.blocks.length)throw Error('Misure degli oggetti non aggiornate.');
  const libera=s.layout==='free';for(const b of s.blocks){const v=boxes.find(x=>x.id===b.id);if(!v||!riquadro(v.box))throw Error('Riquadro fuori dal foglio.');b.style={...b.style,box:copia(v.box)};if(!libera&&b.type==='title'&&v.fontSize===undefined)b.style.fontSize=Math.min(160,(b.style.fontSize||32)*1.7);if(v.fontSize!==undefined&&(!libera||!b.style.fontSize)){if(!Number.isFinite(v.fontSize)||v.fontSize<12||v.fontSize>160)throw Error('Dimensione testo non valida.');b.style.fontSize=v.fontSize;}}
  s.layout='free';
 }
 function applica(documento,o,id=nuovoId){
  esigi(documento);const d=copia(documento);if(!o||typeof o.tipo!=='string')throw Error('Operazione non valida.');
  if(o.tipo==='titolo'){d.title=o.title;return chiudi(d);}
  if(o.tipo==='caratterePresentazione'){
   if(!Object.hasOwn(CARATTERI,o.fontFamily))throw Error('Carattere non disponibile.');
   d.settings.fontFamily=o.fontFamily;for(const {slide} of posizioni(d))if(slide.temaTesto){slide.temaTesto.font=o.fontFamily;for(const k of ['stileTitolo','stileTesto'])if(slide.temaTesto[k])delete slide.temaTesto[k].fontFamily;}for(const p of posizioni(d))for(const b of p.slide.blocks){if(b.style)b.style=senzaCarattere(b.style,o.fontFamily);if(b.richText)b.richText=carattereEreditato(b.richText,o.fontFamily);for(const i of b.items||[])if(i.richText)i.richText=carattereEreditato(i.richText,o.fontFamily);}
   return chiudi(d);
  }
  // Le linee guida dello stile, su una slide o su tutte; vivono nel temaTesto, quindi serve uno stile applicato.
  if(o.tipo==='guide'){
   const g=guide(o.guide),slide=o.tutte?posizioni(d).map(p=>p.slide):[trova(d,o.slideId).slide];
   if(slide.some(s=>!s.temaTesto))throw Error('Le linee guida appartengono a uno stile: applica prima uno stile alla slide.');
   for(const s of slide){if(g.x.length||g.y.length)s.temaTesto.guide=g;else delete s.temaTesto.guide;}
   return chiudi(d);
  }
  if(o.tipo==='stilePresentazione'){
   const t=o.tema?temaPersonale(o.tema):STILI[o.stile];if(!t)throw Error('Stile non disponibile.');
   const slide=o.tutte?posizioni(d).map(p=>p.slide):[trova(d,o.slideId).slide];if(o.tutte)d.settings.fontFamily=t.font;
   if(o.community&&o.tutte&&(d.backgroundCommon||t.sfondoPersonale))d.backgroundCommon={background:t.sfondo,...(t.sfondoPersonale?{backgroundCustom:copia(F.esigi(t.sfondoPersonale))}:{})};
   for(const s of slide){
    if(o.community||s.temaTesto)s.temaTesto={font:t.font,colore:t.colore,accento:t.accento,titolo:t.titolo||54,testo:t.testo||32,...(t.stileTitolo?{stileTitolo:copia(t.stileTitolo)}:{}),...(t.stileTesto?{stileTesto:copia(t.stileTesto)}:{}),...(t.guide?{guide:copia(t.guide)}:{})};
    if(o.community){if(!o.tutte&&sfondoCondiviso(d,s))s.backgroundIndependent=true;delete s.backgroundMedia;delete s.backgroundPattern;delete s.backgroundCustom;}
    s.background=t.sfondo;if(o.community&&t.carta){s.backgroundPattern=t.carta;if(o.tutte&&d.backgroundCommon)d.backgroundCommon={background:t.sfondo,backgroundPattern:t.carta};}if(o.community&&t.sfondoPersonale){delete s.backgroundPattern;if(o.tutte)delete s.backgroundIndependent;else s.backgroundCustom=copia(F.esigi(t.sfondoPersonale));}for(const b of s.blocks){if(o.community&&comune(b))continue;b.style={...T.aggiornaStile(b.style,{fontFamily:t.font}),color:b.type==='title'?t.accento:t.colore,fontSize:b.type==='title'?(t.titolo||54):(t.testo||32),lineHeight:b.type==='title'?1.15:1.4,...(o.community?(b.type==='title'?t.stileTitolo:['text','list'].includes(b.type)?t.stileTesto:{})||{}:{})};if(b.richText)b.richText=T.comune(carattereEreditato(b.richText,t.font),'color');for(const i of b.items||[])if(i.richText)i.richText=T.comune(carattereEreditato(i.richText,t.font),'color');}}
   sincronizzaComuni(d,trova(d,o.slideId).slide,id);return chiudi(d);
  }
  const p=trova(d,o.slideId),s=p.slide;
  function inserisci(n){if(o.direzione==='sotto')p.stack.slides.splice(p.v+1,0,n);else d.stacks.splice(p.h+1,0,{id:id(),slides:[n]});}
  switch(o.tipo){
   case 'inserisciComune':{
    if(!['navbar','page-number'].includes(o.type))throw Error('Oggetto comune non disponibile.');
    if(!s.blocks.some(b=>b.type===o.type))s.blocks.push({...modelloComune(o.type),id:id()});break;
   }
   case 'visibilitaComune':{const b=s.blocks.find(b=>b.id===o.blockId);if(!b||!comune(b)||typeof o.hidden!=='boolean')throw Error('Oggetto comune non disponibile.');b.hidden=o.hidden;break;}
   case 'eliminaComune':{if(!['navbar','page-number'].includes(o.type))throw Error('Oggetto comune non disponibile.');for(const p of posizioni(d)){const ids=p.slide.blocks.filter(b=>b.type===o.type).map(b=>b.id);p.slide.blocks=p.slide.blocks.filter(b=>b.type!==o.type);p.slide.animations=p.slide.animations.filter(a=>!ids.includes(a.targetId));}break;}
   case 'titoloSlide':{
    s.title=o.title;let b=s.blocks.find(b=>b.type==='title');
    if(!b){b={id:id(),type:'title',slot:'title',markdown:''};b.style=baseTesto(s,'title');if(s.layout==='free')b.style.box=iniziale(b);s.blocks.unshift(b);}if(b.richText){b.richText=T.riscrivi(b.richText,o.title);b.markdown=T.markdown(b.richText);}else b.markdown=o.title;break;
   }
   case 'testoInLinea':{
    const b=s.blocks.find(b=>b.id===o.blockId);if(!b||!['title','text','list'].includes(b.type))throw Error('Testo non disponibile.');
    const target=b.type==='list'?b.items.find(i=>i.id===o.itemId):b;if(!target)throw Error('Voce non disponibile.');
    target.richText=T.normalizza(o.richText);target.markdown=T.markdown(target.richText);
    if(b.type==='title')s.title=T.piano(target.richText).replace(/\s+/g,' ').slice(0,140);break;
   }
   case 'spostaArgomento':{
    const h=p.h+o.delta;if(![-1,1].includes(o.delta)||h<0||h>=d.stacks.length)throw Error('Non ci sono altri argomenti in questa direzione.');
    [d.stacks[p.h],d.stacks[h]]=[d.stacks[h],d.stacks[p.h]];break;
   }
   case 'aggiungiSlide':{
    const nuova=o.modello?daModello(o.modello,s,id):slide(id);
    if(d.backgroundCommon){
     if(sfondoCondiviso(d,s))cancellaSfondo(nuova);
     nuova.backgroundIndependent=true;
    }
    inserisci(nuova);break;
   }
   case 'duplicaSlide':inserisci(duplicata(s,id,false));break;
   case 'transizioneStati':{
    if(!s.autoAnimate.enabled||!['move','fade'].includes(o.modo))throw Error('Transizione tra stati non disponibile.');
    for(const {slide} of posizioni(d)){
     if(!slide.autoAnimate.enabled||slide.autoAnimate.groupId!==s.autoAnimate.groupId)continue;
     if(o.modo==='fade')slide.autoAnimate.transition='fade';
     else delete slide.autoAnimate.transition;
    }
    break;
   }
   case 'statoSuccessivo':{
    const gruppo=s.autoAnimate.enabled?s.autoAnimate.groupId:id();s.autoAnimate={...s.autoAnimate,enabled:true,groupId:gruppo};
    for(const b of s.blocks)if(!b.matchId)b.matchId=id();inserisci(duplicata(s,id,true));break;
   }
   case 'eliminaSlide':if(posizioni(d).length===1)throw Error('Conserva almeno una slide.');p.stack.slides.splice(p.v,1);if(!p.stack.slides.length)d.stacks.splice(p.h,1);break;
   case 'spostaSlide':{
    const dest=d.stacks.find(x=>x.id===o.stackId);if(!dest||!Number.isInteger(o.index)||o.index<0||o.index>dest.slides.length)throw Error('Destinazione della slide non valida.');
    p.stack.slides.splice(p.v,1);dest.slides.splice(Math.min(o.index,dest.slides.length),0,s);if(!p.stack.slides.length)d.stacks.splice(d.stacks.indexOf(p.stack),1);break;
   }
   case 'sfondoMedia':{
    if(o.asset){if(!o.assetId)throw Error('Identità della risorsa mancante.');d.assets[o.assetId]=copia(o.asset);}
    const fondo=sfondoCondiviso(d,s)?d.backgroundCommon:s;if(o.backgroundMedia===null)delete fondo.backgroundMedia;else{fondo.backgroundMedia={loop:true,muted:true,...copia(o.backgroundMedia)};delete fondo.backgroundPattern;delete fondo.backgroundCustom;}break;
   }
   case 'sfondoColore':{const fondo=sfondoCondiviso(d,s)?d.backgroundCommon:s;fondo.background=o.background;delete fondo.backgroundMedia;delete fondo.backgroundPattern;delete fondo.backgroundCustom;break;}
   case 'sfondoPattern':{const fondo=sfondoCondiviso(d,s)?d.backgroundCommon:s;if(o.pattern===null)delete fondo.backgroundPattern;else{fondo.backgroundPattern=o.pattern;fondo.background='#fffdf5';delete fondo.backgroundMedia;delete fondo.backgroundCustom;}break;}
   case 'sfondoPersonale':{const fondo=sfondoCondiviso(d,s)?d.backgroundCommon:s;if(o.sfondo===null)delete fondo.backgroundCustom;else{F.esigi(o.sfondo);if(o.sfondo.modo!=='immagine')throw Error('Le slide usano immagini di sfondo, non pattern.');fondo.backgroundCustom=copia(o.sfondo);delete fondo.backgroundMedia;delete fondo.backgroundPattern;}break;}
   case 'sfondoTutte':{
    d.backgroundCommon=sfondoSlide(d,s);
    for(const {slide} of posizioni(d))cancellaSfondo(slide);
    break;
   }
   case 'sfondoSingola':{
    const scelto=sfondoSlide(d,s);
    delete d.backgroundCommon;
    for(const {slide} of posizioni(d))cancellaSfondo(slide);
    Object.assign(s,scelto);break;
   }
   case 'rimuoviSfondoSlide':{
    cancellaSfondo(s);
    if(d.backgroundCommon){
     s.backgroundIndependent=true;
     if(!posizioni(d).some(p=>sfondoCondiviso(d,p.slide))){
      delete d.backgroundCommon;
      for(const {slide} of posizioni(d))delete slide.backgroundIndependent;
     }
    }
    break;
   }
   case 'sfondoAutonomo':{if(typeof o.autonomo!=='boolean')throw Error('Scelta dello sfondo non valida.');if(o.autonomo){const fondo=sfondoSlide(d,s);for(const k of CHIAVI_SFONDO)delete s[k];Object.assign(s,fondo);}s.backgroundIndependent=o.autonomo;break;}
   case 'slide':for(const k of ['title','layout','notes','autoAnimate','background'])if(Object.hasOwn(o,k))s[k]=copia(o[k]);break;
   case 'inserisciBlocco':{
    const b=copia(o.block);b.id=id();if(s.temaTesto&&['title','text','list'].includes(b.type))b.style={...baseTesto(s,b.type),...b.style};if(b.items)b.items=b.items.map(i=>({...i,id:id()}));
    if(o.asset){if(!o.assetId)throw Error('Identità della risorsa mancante.');d.assets[o.assetId]=copia(o.asset);b.assetId=o.assetId;}
    const index=o.index===undefined?s.blocks.length:o.index;if(!Number.isInteger(index)||index<0||index>s.blocks.length)throw Error('Posizione del blocco non valida.');
    if(s.layout==='free'&&!b.style?.box)b.style={...b.style,box:iniziale(b,s.blocks.filter(x=>x.type!=='title').length)};s.blocks.splice(index,0,b);break;
   }
   case 'sostituisciMedia':{
    const b=s.blocks.find(b=>b.id===o.blockId);if(!b||!['image','audio','video'].includes(b.type)||o.block?.type!==b.type||!o.assetId||o.asset?.kind!==b.type)throw Error('Scegli un media dello stesso tipo.');
    d.assets[o.assetId]=copia(o.asset);const sostituto={...copia(o.block),id:b.id,slot:b.slot,style:copia(b.style||{}),assetId:o.assetId};if(b.matchId)sostituto.matchId=b.matchId;if(!aspettoConsentito(sostituto,d.assets))delete sostituto.style.appearance;s.blocks[s.blocks.indexOf(b)]=sostituto;break;
   }
   case 'gruppo':{
    const ids=new Set(o.ids);if(ids.size<2||!s.blocks.every(b=>!ids.has(b.id)||riquadro(b.style?.box)))throw Error('Selezione non valida.');
    const originali=s.blocks.filter(b=>ids.has(b.id));if(originali.length!==ids.size)throw Error('Oggetti non disponibili.');
    if(originali.some(comune))throw Error('Modifica navbar e numerazione separatamente dagli altri oggetti.');
    if(o.comando==='elimina'){const target=new Set(originali.flatMap(b=>[b.id,...(b.items||[]).map(i=>i.id)]));s.blocks=s.blocks.filter(b=>!ids.has(b.id));s.animations=s.animations.filter(a=>!target.has(a.targetId));}
    else if(o.comando==='duplica'){for(const o of originali){const b=copia(o);b.id=id();delete b.matchId;if(b.type==='title'){b.type='text';b.slot='body';}if(b.items)b.items=b.items.map(i=>({...i,id:id()}));b.style.box=muovi(b.style.box,2,2);s.blocks.push(b);}}
    else throw Error('Comando del gruppo non disponibile.');break;
   }
   case 'blocco':{
    const i=s.blocks.findIndex(b=>b.id===o.blockId);if(i<0)throw Error('Blocco non più disponibile.');
    const b=copia(o.block);if(b.id!==o.blockId)throw Error('L’identità del blocco non si cambia.');s.blocks[i]=b;const rimasti=new Set(bersagli(s));s.animations=s.animations.filter(a=>rimasti.has(a.targetId));break;
   }
   case 'eliminaBlocco':{
    const b=s.blocks.find(b=>b.id===o.blockId);if(!b)throw Error('Blocco non più disponibile.');if(comune(b))return applica(documento,{tipo:'eliminaComune',slideId:o.slideId,type:b.type},id);const target=new Set([b.id,...(b.items||[]).map(i=>i.id)]);
    s.blocks=s.blocks.filter(x=>x!==b);s.animations=s.animations.filter(a=>!target.has(a.targetId));break;
   }
   case 'spostaBlocco':{
    const i=s.blocks.findIndex(b=>b.id===o.blockId);if(i<0||!Number.isInteger(o.index)||o.index<0||o.index>=s.blocks.length)throw Error('Posizione del blocco non valida.');s.blocks.splice(o.index,0,s.blocks.splice(i,1)[0]);break;
   }
   case 'duplicaBlocco':{
    const originale=s.blocks.find(b=>b.id===o.blockId);if(!originale)throw Error('Oggetto non disponibile.');if(comune(originale))throw Error('Questo oggetto è già presente su tutte le slide.');const b=copia(originale);b.id=id();delete b.matchId;if(b.type==='title'){b.type='text';b.slot='body';}if(b.items)b.items=b.items.map(i=>({...i,id:id()}));if(b.style?.box)b.style.box=muovi(b.style.box,2,2);s.blocks.push(b);break;
   }
   case 'incollaOggetto':{
    if(o.appunti?.documentId!==d.id||!o.appunti.block)throw Error('Copia un oggetto di questa presentazione.');
    if(comune(o.appunti.block))throw Error('Questo oggetto è già presente su tutte le slide.');const b=copia(o.appunti.block);b.id=id();delete b.matchId;if(b.type==='title'){b.type='text';b.slot='body';}
    if(b.items)b.items=b.items.map(i=>({...i,id:id()}));if(b.style?.box)b.style.box=muovi(b.style.box,2,2);else if(s.layout==='free')b.style={...b.style,box:iniziale(b,s.blocks.length)};
    s.blocks.push(b);break;
   }
   case 'incollaStile':{
    const v=o.stile;if(!v||!LAYOUT.includes(v.layout)||!Array.isArray(v.blocks))throw Error('Stile della slide non disponibile.');s.layout=v.layout;if(v.temaTesto)s.temaTesto=copia(v.temaTesto);else delete s.temaTesto;if(v.background)s.background=v.background;else delete s.background;if(v.backgroundMedia)s.backgroundMedia=copia(v.backgroundMedia);else delete s.backgroundMedia;
    if(v.backgroundPattern){s.backgroundPattern=v.backgroundPattern;delete s.backgroundMedia;}else delete s.backgroundPattern;if(v.backgroundCustom){s.backgroundCustom=copia(v.backgroundCustom);delete s.backgroundMedia;delete s.backgroundPattern;}else delete s.backgroundCustom;const usati=new Set();for(const b of s.blocks){if(comune(b))continue;const i=v.blocks.findIndex((x,i)=>x.type===b.type&&!usati.has(i));if(i<0)continue;usati.add(i);b.style=copia(v.blocks[i].style||{});}break;
   }
   case 'approfondisciSlide':{
    const q=trova(d,o.destinazione);if(q.slide.id===s.id)break;
    if(p.v===0&&p.stack===q.stack)throw Error('Una slide non può diventare approfondimento di una propria slide.');
    // Una principale porta con sé tutti i suoi approfondimenti, senza introdurre un terzo livello Reveal.
    const spostate=p.v===0?p.stack.slides:p.stack.slides.splice(p.v,1);
    if(p.v===0)d.stacks.splice(d.stacks.indexOf(p.stack),1);
    q.stack.slides.splice(q.stack.slides.indexOf(q.slide)+1,0,...spostate);break;
   }
   case 'riordinaSlide':{
    const q=trova(d,o.destinazione);if(q.slide.id===s.id)break;
    if(p.v===0){if(p.stack===q.stack)break;d.stacks.splice(p.h,1);const index=d.stacks.indexOf(q.stack)+(o.dopo?1:0);d.stacks.splice(index,0,p.stack);}
    else{p.stack.slides.splice(p.v,1);if(q.v===0)d.stacks.splice(d.stacks.indexOf(q.stack)+(o.dopo?1:0),0,{id:id(),slides:[s]});else q.stack.slides.splice(q.stack.slides.indexOf(q.slide)+(o.dopo?1:0),0,s);}
    break;
   }
   case 'posizionaBlocchi':posaRiquadri(s,o.boxes);break;
   /* Un LAYOUT (una disposizione preinstallata o fatta in TUNING, `modo`) su questa slide o su tutte, in UN passo di
      annulla (richiesta dell'utente del 18 novembre 2026: «Applica a» anche nella sezione LAYOUT, come in STILE). */
   case 'disponiSlide':for(const t of o.tutte?posizioni(d).map(p=>p.slide):[s])posaRiquadri(t,disponi(t,o.modo));break;
   case 'animazioni':s.animations=A.normalizza(copia(o.animations));break;
   default:throw Error('Operazione PRESENTA non disponibile.');
  }
  sincronizzaComuni(d,s,id);
  const precedenti=new Map(posizioni(documento).map(p=>[p.slide.id,p.slide]));
  for(const p of posizioni(d)){
   const attuale=p.slide,precedente=precedenti.get(attuale.id),area=areaUtile(attuale),prima=precedente?areaUtile(precedente):{x:7,y:7,width:86,height:86},cambiata=JSON.stringify(area)!==JSON.stringify(prima),riservata=attuale.blocks.some(b=>comune(b)&&!b.hidden);
   if((cambiata||riservata)&&attuale.layout!=='free'){
    const boxes=sistema(attuale);for(const b of attuale.blocks){b.style={...b.style,box:boxes.find(v=>v.id===b.id).box};if(b.type==='title')b.style.fontSize=Math.min(160,(b.style.fontSize||32)*1.7);}attuale.layout='free';
   }else if(attuale.layout==='free'&&(cambiata||riservata))for(const b of attuale.blocks)if(!comune(b)&&b.style?.box)b.style.box=cambiata?proiettaBox(b.style.box,prima,area):limitaArea(b.style.box,area);
  }
  // Reveal compatta gli indici: anche il documento mantiene gruppi consecutivi.
  for(const p of posizioni(d)){const passi=[...new Set(p.slide.animations.map(a=>a.step))].sort((a,b)=>a-b);for(const a of p.slide.animations)a.step=passi.indexOf(a.step)+1;}
  return chiudi(d);
 }
 function cronologia(documento,limite=100){
  let corrente=copia(esigi(documento)),prima=[],dopo=[];
  return {get documento(){return copia(corrente);},get annullabile(){return !!prima.length;},get ripetibile(){return !!dopo.length;},
   applica(o,id){const nuovo=applica(corrente,o,id);if(JSON.stringify(nuovo)===JSON.stringify(corrente))return copia(corrente);prima.push(corrente);prima=prima.slice(-limite);dopo=[];corrente=nuovo;return copia(corrente);},
   annulla(){if(prima.length){dopo.push(corrente);corrente=prima.pop();}return copia(corrente);},
   ripeti(){if(dopo.length){prima.push(corrente);corrente=dopo.pop();}return copia(corrente);}};
 }
 // È l'unico adattatore tra i passaggi 1-based dell'editor e gli indici Reveal.
 function indiceFragment(step){if(!Number.isSafeInteger(step)||step<1||step>1000)throw Error('Passaggio non valido.');return step-1;}
 function risorseUsate(d){return [...new Set(posizioni(d).flatMap(p=>[sfondoSlide(d,p.slide).backgroundMedia?.assetId,d.backgroundCommon?.backgroundMedia?.assetId,...p.slide.blocks.map(b=>b.assetId)].filter(Boolean)))];}
 function pubblica(d){
  esigi(d);const assets={};for(const id of risorseUsate(d)){const a=d.assets[id];assets[id]={kind:a.kind,path:a.path,mimeType:a.mimeType,size:a.size,sha256:a.sha256};}
  // Lista consentita: note, provenienza e identità del vault non arrivano al pubblico.
  const scegli=(o,chiavi)=>Object.fromEntries(chiavi.filter(k=>Object.hasOwn(o,k)).map(k=>[k,copia(o[k])]));
  return {schemaVersion:d.schemaVersion,title:d.title,...(d.backgroundCommon?{backgroundCommon:copia(d.backgroundCommon)}:{}),settings:scegli(d.settings,['width','height','theme','navigationMode','reducedMotion','fontFamily']),assets,stacks:d.stacks.map(p=>({slides:p.slides.map(s=>({title:s.title,layout:s.layout,...(s.backgroundIndependent!==undefined?{backgroundIndependent:s.backgroundIndependent}:{}),...sfondoSlide(d,s),autoAnimate:scegli(s.autoAnimate,['enabled','groupId','duration','transition']),animations:s.animations.map(a=>scegli(a,['targetId','step','effect','start','duration','delay','distance','sequenceOrder','sequenceOverlap'])),blocks:s.blocks.map(b=>{
   const n=scegli(b,['id','type','slot','hidden','variant','scope','orientation','activeZoom','drawing','markdown','latex','display','assetId','alt','caption','matchId','autoplay','start','end','crop','richText','shape','table','tabella']);
   if(n.drawing)n.drawing.scene=[];if(b.items)n.items=b.items.map(i=>scegli(i,['id','markdown','richText']));if(b.style)n.style=scegli(b.style,['column','span','row','rowSpan','fontSize','color','highlight','align','scale','box','verticalAlign','fontFamily','fontWeight','bold','italic','underline','lineHeight','appearance','navbar']);return n;
  })}))}))};
 }
 return {FONT_PREDEFINITO,fontVisibile,fontNuovo,tipografiaNuova,temaConFontNuovo,versione,VERSIONI,MOTIVI,nonSiApre,MAX_GUIDE,guide,cronologiaTasto,PASSI_FRECCE,passoFrecce,deltaFreccia,vincolaSpostamento,LIMITE_MEDIA,CARTE,sfondoSlide,coloreSfondo,sfondoCondiviso,areaUtile,limitaArea,limitaDelta,proiettaBox,GRAFICA_NAVBAR,graficaNavbar,separaColoriNavbar,graficaNavbarValida,graficaNavbarCSS,filtriConsentiti,NAVBAR,FUSIONI,FILTRI,comune,aspettoConsentito,aspettoValido,aspettoCSS,numeroPagina,passi,modelloComune,vettori:V,righelli,cellePosizione,ancoraGriglia,temaPersonale,destinazioneSlide,allinea,aggancia,STILI,sistema,trasportoSidebar,selezioneObsoleta,ritaglioValido,ritaglia,proporzioneRitaglio,CARATTERI,MODELLI,daModello,copiaOggetto,stileSlide,contrasto,riquadro,muovi,iniziale,disponi,ancora,VERSIONE,STRUMENTI,EFFETTI,LAYOUT,crea,slide,copia,posizioni,trova,bersagli,valida,esigi,applica,cronologia,indiceFragment,risorseUsate,pubblica};
});
