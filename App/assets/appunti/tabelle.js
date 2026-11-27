/* Tabelle degli appunti: dati leggibili nel Markdown, nessun HTML eseguibile.
 *
 * ⚠️ DUE VERSIONI, e la seconda solo quando serve. La versione 1 ha il testo delle
 * celle e UNO stile per tutta la tabella. La versione 2 aggiunge la larghezza delle
 * colonne (`widths`, percentuali che sommano 100) e il colore di singole celle
 * (`cells`, stessa forma di `rows`: `null` o {background, color}). Si scrive
 * versione 2 SOLO se una di queste c'è davvero: una tabella senza resta versione 1,
 * byte per byte come prima, e le versioni vecchie di ZAINO continuano a leggerla.
 * Una versione vecchia davanti a una versione 2 dice «Tabella non leggibile» e mostra
 * il sorgente: si vede, non si perde. L'alternativa — campi in più nella versione 1 —
 * li avrebbe fatti sparire in silenzio al primo «Applica» del dialogo di allora.
 *
 * Altezze (versione 2, dal 17 novembre): `heights` una per riga, in millimetri fra 5 e 150, o null =
 * automatica. ⚠️ È un'altezza MINIMA: un testo più lungo allarga la riga, non si taglia mai (in Word
 * è «almeno»). Tutte automatiche vuol dire nessun campo: la tabella resta com'era, byte per byte.
 *
 * Celle unite (versione 2, 17 novembre): `merge` è un elenco di rettangoli [riga, colonna, righe,
 * colonne], l'ancora in alto a sinistra. Le celle coperte restano nelle righe, vuote: il loro testo,
 * fondendo, va nell'ancora. Senza unioni il campo non c'è.
 *
 * Allineamenti (versione 2): `aligns` uno per colonna (left/center/right o null = come la
 * tabella); nelle celle anche `align` e `verticalAlign`. Precedenza: cella, poi colonna, poi
 * tabella. È anche il posto dove finisce l'allineamento di una tabella a barre (`:---:`), che
 * prima si perdeva passando al formato ZAINO. */
(function(root,f){if(typeof module==='object'&&module.exports)module.exports=f();else root.AppuntiTabelle=f();}(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const COLORE=/^#[\da-f]{6}$/i;
 // Chiavi di stile nate con la versione 2 (prova a mano del 18 novembre): codice e distanza fra i tratti.
 const STILE_V2=['code','borderGap'];
 /* ⚠️ Un campo che questo codice non conosce si RIFIUTA (ADMIN, 18 novembre): prima una tabella di
    una ZAINO più recente — con le altezze delle righe, per esempio — si leggeva senza errore e alla
    prima riscrittura perdeva in silenzio quel campo. Ora «Tabella non leggibile», col sorgente a
    vista. Vale per ogni campo futuro: chi ne aggiunge uno lo aggiunge a CAMPI (o a CAMPI_CELLA). */
 const CAMPI=['version','rows','header','style','widths','aligns','cells','heights','merge'],CAMPI_CELLA=['background','color','align','verticalAlign','font'];
 /* `font` di una cella (17 novembre 2026, richiesta dell'utente: «permetti di modificare il font di singole
    celle»): la famiglia in CSS, come `style.font` della tabella. Una ZAINO di prima lo rifiuta col suo nome
    («Campo «font» di una cella sconosciuto: serve una ZAINO più recente»), come ogni campo che non conosce. */
 const FONT=/^[\w ,"'-]{1,150}$/;
 const FONT_BASE='"Atkinson Hyperlegible",sans-serif';
 // Si sostituisce la famiglia in resa, senza riscrivere i blocchi già salvati.
 const fontCss=font=>/^\s*["']?(?:arial|helvetica(?: neue)?)["']?\s*(?:,|$)/i.test(font||'')?FONT_BASE:font;
 const sconosciuto=(dove,k)=>Error('Campo «'+k+'» '+dove+' sconosciuto: serve una ZAINO più recente.');
 function valida(t){
  if(t&&typeof t==='object'){const k=Object.keys(t).find(k=>!CAMPI.includes(k));if(k)throw sconosciuto('della tabella',k);}
  if(!t||![1,2].includes(t.version)||!Array.isArray(t.rows)||!t.rows.length||t.rows.length>50)throw Error('Tabella non valida (massimo 50 righe).');
  if(t.version===1&&(t.widths!=null||t.cells!=null||t.aligns!=null||t.heights!=null||t.merge!=null))throw Error('Larghezze, altezze, allineamenti per colonna e colori per cella richiedono la versione 2 della tabella.');
  const cols=t.rows[0].length;
  if(!cols||cols>20||!t.rows.every(r=>Array.isArray(r)&&r.length===cols&&r.every(c=>typeof c==='string'&&c.length<=10000)))throw Error('Tabella non valida (massimo 20 colonne).');
  const stile={};
  for(const [k,v] of Object.entries(t.style||{})){
   if(['color','background','borderColor','headerBackground','headerColor'].includes(k)&&/^#[\da-f]{6}$/i.test(v))stile[k]=v;
   else if(k==='font'&&typeof v==='string'&&FONT.test(v))stile[k]=v;
   /* ⚠️ Fino a 160 e non 100: il corpo del testo in una slide di PRESENTA arriva lì, e l'editor comune
      (righe, colonne, unioni) passa di qui a ogni gesto. Negli appunti il campo «Dimensione» si ferma a 100. */
   else if(k==='size'&&Number.isFinite(v)&&v>=8&&v<=160)stile[k]=v;
   else if(k==='weight'&&[100,200,300,400,500,600,700,800,900].includes(v))stile[k]=v;
   else if(k==='lineHeight'&&Number.isFinite(v)&&v>=1&&v<=2)stile[k]=v;
   else if(k==='borderWidth'&&Number.isFinite(v)&&v>=0&&v<=6)stile[k]=v;
   else if(k==='borderMode'&&['rows','grid','none'].includes(v))stile[k]=v;
   else if(k==='borderStyle'&&['solid','dashed','dotted'].includes(v))stile[k]=v;
   else if(k==='borderGap'&&Number.isFinite(v)&&v>=1&&v<=20)stile[k]=v;
   else if(k==='verticalAlign'&&['top','middle','bottom'].includes(v))stile[k]=v;
   else if(k==='align'&&['left','center','right'].includes(v))stile[k]=v;
   else if(['bold','italic','underline','code'].includes(k)&&typeof v==='boolean')stile[k]=v;
   else throw Error('Stile della tabella non supportato: '+k);
  }
  const out={version:1,rows:t.rows.map(r=>r.slice()),header:t.header!==false,style:stile};
  const widths=larghezze(t.widths,cols),heights=altezze(t.heights,t.rows.length),aligns=allineamenti(t.aligns,cols),cells=celleColorate(t.cells,t.rows),merge=unioni(t.merge,t.rows.length,cols);
  /* ⚠️ Le chiavi di stile che la versione 1 non conosce (STILE_V2) portano la tabella in versione 2:
     una ZAINO di prima, davanti a una versione 1 con `code` o `borderGap`, diceva «Stile della
     tabella non supportato» — il numero deve dire «serve una ZAINO nuova» (ADMIN, 18 novembre). */
  if(Object.keys(stile).some(k=>STILE_V2.includes(k)))out.version=2;
  if(widths||heights||aligns||cells||merge){out.version=2;if(widths)out.widths=widths;if(heights)out.heights=heights;if(aligns)out.aligns=aligns;if(cells)out.cells=cells;if(merge)out.merge=merge;}
  return out;
 }
 /* Larghezze in percentuale: una per colonna, fra 5 e 95, che sommano 100 (con lo scarto
    di un arrotondamento). Si normalizzano a un decimale, così il file resta leggibile. */
 function larghezze(w,cols){
  if(w==null)return null;
  if(!Array.isArray(w)||w.length!==cols||!w.every(x=>Number.isFinite(x)&&x>=5&&x<=95))throw Error('Larghezze delle colonne non valide: una per colonna, fra 5% e 95%.');
  const somma=w.reduce((a,x)=>a+x,0);
  if(Math.abs(somma-100)>0.5)throw Error('Le larghezze delle colonne devono sommare 100%.');
  const out=w.map(x=>Math.round(x*10)/10),scarto=Math.round((100-out.reduce((a,x)=>a+x,0))*10)/10;
  if(scarto)out[out.indexOf(Math.max(...out))]=Math.round((Math.max(...out)+scarto)*10)/10;
  return out;
 }
 /* Altezze delle righe in mm, al mezzo millimetro; tutte automatiche (null) = nessun campo. */
 const ALTEZZA={min:5,max:150};
 function altezza(x){if(!Number.isFinite(x)||x<ALTEZZA.min||x>ALTEZZA.max)throw Error('Altezza di una riga non valida: fra 5 e 150 mm.');return Math.round(x*100)/100;}
 /* ---- L'altezza minima di una riga (prova a mano del 18 novembre) ------------------------------
    Una riga di testo — dimensione × interlinea, in mm — più 1 mm sopra e 1 sotto, al mezzo
    millimetro: il filo della griglia non tocca le lettere. Con l'interlinea 1 è proprio «il font
    più 2 mm». ⚠️ Prima il limite era 5 mm fisso, e sotto i 10 mm l'anteprima non cambiava: la cella
    teneva 8 px sopra e sotto il testo. Ora una riga con l'altezza tiene 1 mm (vedi `html`).
    Il minimo vale per chi SCRIVE un'altezza (altezzaRiga, altezzaRighe); un file di prima che sta
    sotto si legge com'è, e la riga cresce quanto serve, come ogni altezza minima. */
 const PX_MM=25.4/96;
 function altezzaMinima(t){const s=t.style||{};return Math.ceil(((s.size||17)*PX_MM*(s.lineHeight||1.4)+2)*2)/2;}
 const virgola=x=>String(x).replace('.',',');
 function bastaAlta(t,x){const m=altezzaMinima(t);if(x<m)throw Error('Altezza troppo bassa: almeno '+virgola(m)+' mm, cioè una riga di testo ('+((t.style||{}).size||17)+' px, interlinea '+virgola((t.style||{}).lineHeight||1.4)+') più 1 mm sopra e 1 sotto.');return x;}
 // Dopo un font più grande: le righe che non lo contengono più si alzano al minimo, e si dice quali.
 function alzaAltezze(t){const v=valida(t),m=altezzaMinima(v),alzate=[];if(v.heights)v.heights=v.heights.map((x,i)=>x!=null&&x<m?(alzate.push(i),m):x);return {tabella:v,alzate};}
 function altezze(h,righe){
  if(h==null)return null;
  if(!Array.isArray(h)||h.length!==righe)throw Error('Altezze delle righe non valide: una per riga, in mm o null.');
  const out=h.map(x=>x==null?null:altezza(x));
  return out.some(x=>x!=null)?out:null;
 }
 /* Le unioni: rettangoli dentro la tabella, più grandi di una cella, che non si sovrappongono.
    Si tengono in ordine (riga, poi colonna): il file non cambia ordine a ogni salvataggio. */
 function unioni(m,righe,cols){
  if(m==null)return null;
  if(!Array.isArray(m)||!m.every(x=>Array.isArray(x)&&x.length===4&&x.every(Number.isInteger)))throw Error('Celle unite non valide: [riga, colonna, righe, colonne].');
  const out=m.filter(([,,rs,cs])=>rs*cs>1).map(x=>x.slice()).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  for(const [r,c,rs,cs] of out)if(r<0||c<0||rs<1||cs<1||r+rs>righe||c+cs>cols)throw Error('Celle unite fuori dalla tabella.');
  for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++)if(tocca(out[i],out[j]))throw Error('Celle unite che si sovrappongono.');
  return out.length?out:null;
 }
 const tocca=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
 const contiene=(a,b)=>b[0]>=a[0]&&b[1]>=a[1]&&b[0]+b[2]<=a[0]+a[2]&&b[1]+b[3]<=a[1]+a[3];
 /** L'unione che copre la cella (i,j), o null. */
 function unioneDi(t,i,j){return (t.merge||[]).find(([r,c,rs,cs])=>i>=r&&i<r+rs&&j>=c&&j<c+cs)||null;}
 const ORIZZ=['left','center','right'],VERT=['top','middle','bottom'];
 function allineamenti(a,cols){
  if(a==null)return null;
  if(!Array.isArray(a)||a.length!==cols||!a.every(x=>x===null||ORIZZ.includes(x)))throw Error('Allineamenti delle colonne non validi: uno per colonna, left/center/right o null.');
  return a.some(x=>x)?a.slice():null;
 }
 /* Colori di singole celle: stessa forma delle righe; ogni cella null o {background, color}.
    Tutte vuote vuol dire nessun colore: il campo sparisce e la tabella torna versione 1. */
 function celleColorate(c,rows){
  if(c==null)return null;
  if(!Array.isArray(c)||c.length!==rows.length||!c.every((r,i)=>Array.isArray(r)&&r.length===rows[i].length))throw Error('Colori delle celle non validi: devono avere la forma della tabella.');
  let qualcuna=false;
  const out=c.map(r=>r.map(x=>{
   if(x==null)return null;
   if(typeof x!=='object'||Array.isArray(x))throw Error('Colore di una cella non valido: solo fondo e testo, in #rrggbb.');
   const k=Object.keys(x).find(k=>!CAMPI_CELLA.includes(k));if(k)throw sconosciuto('di una cella',k);
   if(['background','color'].some(k=>x[k]!=null&&!COLORE.test(x[k])))throw Error('Colore di una cella non valido: solo fondo e testo, in #rrggbb.');
   if(x.align!=null&&!ORIZZ.includes(x.align)||x.verticalAlign!=null&&!VERT.includes(x.verticalAlign))throw Error('Allineamento di una cella non valido.');
   if(x.font!=null&&(typeof x.font!=='string'||!FONT.test(x.font)))throw Error('Font di una cella non valido.');
   const y={};if(x.background)y.background=x.background.toLowerCase();if(x.color)y.color=x.color.toLowerCase();if(x.align)y.align=x.align;if(x.verticalAlign)y.verticalAlign=x.verticalAlign;if(x.font)y.font=x.font;
   if(!Object.keys(y).length)return null;qualcuna=true;return y;
  }));
  return qualcuna?out:null;
 }
 /* Le quattro operazioni che cambiano la FORMA di una tabella: righe, celle colorate e
    larghezze si spostano insieme, o la tabella non sarebbe più valida. Una colonna nuova
    prende la larghezza media e le altre si stringono in proporzione. */
 function forma(t,fn){
  const v=valida(t),c=v.cells?v.cells.map(r=>r.slice()):null,w=v.widths?v.widths.slice():null,h=v.heights?v.heights.slice():null,al=v.aligns?v.aligns.slice():null;
  const n={...v,version:2,rows:v.rows.map(r=>r.slice()),cells:c,widths:w,heights:h,aligns:al,merge:v.merge?v.merge.map(x=>x.slice()):null};
  fn(n);if(!n.cells)delete n.cells;if(!n.widths)delete n.widths;if(!n.heights)delete n.heights;if(!n.aligns)delete n.aligns;if(n.merge)n.merge=n.merge.filter(([,,rs,cs])=>rs*cs>1);if(!n.merge||!n.merge.length)delete n.merge;
  return valida(n);
 }
 function scala(w){const s=w.reduce((a,x)=>a+x,0);return w.map(x=>x*100/s);}
 function inserisciRiga(t,i){return forma(t,n=>{if(n.rows.length>=50)throw Error('Massimo 50 righe.');n.rows.splice(i,0,n.rows[0].map(()=>''));n.cells?.splice(i,0,n.rows[0].map(()=>null));n.heights?.splice(i,0,null);n.merge?.forEach(m=>{if(i<=m[0])m[0]++;else if(i<m[0]+m[2])m[2]++;});});}
 function eliminaRiga(t,i){return forma(t,n=>{if(n.rows.length<=1)throw Error('Una tabella ha almeno una riga.');// Tolta la riga dell'ancora di un'unione più alta, il testo passa alla cella sotto, che diventa l'ancora.
  n.merge?.forEach(m=>{if(i===m[0]&&m[2]>1)n.rows[i+1][m[1]]=n.rows[i][m[1]];});
  n.rows.splice(i,1);n.cells?.splice(i,1);n.heights?.splice(i,1);n.merge?.forEach(m=>{if(i<m[0])m[0]--;else if(i<m[0]+m[2])m[2]--;});n.merge=n.merge?.filter(m=>m[2]>0)||null;});}
 function inserisciColonna(t,j){return forma(t,n=>{if(n.rows[0].length>=20)throw Error('Massimo 20 colonne.');n.rows.forEach(r=>r.splice(j,0,''));n.cells?.forEach(r=>r.splice(j,0,null));n.aligns?.splice(j,0,null);n.merge?.forEach(m=>{if(j<=m[1])m[1]++;else if(j<m[1]+m[3])m[3]++;});if(n.widths){const m=100/(n.widths.length+1);n.widths=scala(n.widths).map(x=>x*(100-m)/100);n.widths.splice(j,0,m);if(n.widths.some(x=>x<5))n.widths=null;}});}
 function eliminaColonna(t,j){return forma(t,n=>{if(n.rows[0].length<=1)throw Error('Una tabella ha almeno una colonna.');n.merge?.forEach(m=>{if(j===m[1]&&m[3]>1)n.rows[m[0]][j+1]=n.rows[m[0]][j];});
  n.rows.forEach(r=>r.splice(j,1));n.cells?.forEach(r=>r.splice(j,1));n.aligns?.splice(j,1);n.merge?.forEach(m=>{if(j<m[1])m[1]--;else if(j<m[1]+m[3])m[3]--;});n.merge=n.merge?.filter(m=>m[3]>0)||null;if(n.aligns&&!n.aligns.length)n.aligns=null;if(n.widths){n.widths.splice(j,1);n.widths=n.widths.length?scala(n.widths):null;if(n.widths?.some(x=>x>95))n.widths=null;}});}
 function scrivi(t){return '```zaino-tabella\n'+JSON.stringify(valida(t))+'\n```';}
 function leggi(lines,i=0){
  if(lines[i]==='```zaino-tabella'){
   const fine=lines.indexOf('```',i+1);if(fine<0)return null;
   return {tabella:valida(JSON.parse(lines.slice(i+1,fine).join('\n'))),fine};
  }
  const celle=l=>l.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(c=>c.trim().replace(/\\\|/g,'|'));
  if(!lines[i]?.includes('|')||!/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i+1]||''))return null;
  const rows=[celle(lines[i])];let fine=i+1;
  while(lines[fine+1]?.includes('|')&&lines[fine+1].trim()){rows.push(celle(lines[++fine]));}
  // «:---» a sinistra, «:---:» al centro, «---:» a destra: diventano gli allineamenti delle colonne.
  const sep=celle(lines[i+1]).map(x=>/^:-+:$/.test(x)?'center':/^-+:$/.test(x)?'right':/^:-+$/.test(x)?'left':null);
  return {tabella:valida({version:2,rows,aligns:sep.length===rows[0].length?sep:null}),fine};
 }
 // «Codice» per tutta la tabella: la stessa spaziatura fissa del codice negli appunti.
 const MONO='ui-monospace,SFMono-Regular,Menlo,monospace';
 function css(s){return Object.entries({color:s.color,'background-color':s.background,'font-family':s.code?MONO:fontCss(s.font),'font-size':s.size?s.size+'px':null,'text-align':s.align,'font-weight':s.weight||(s.bold?'700':null),'line-height':s.lineHeight,'font-style':s.italic?'italic':null,'text-decoration':s.underline?'underline':null}).filter(([,v])=>v).map(([k,v])=>k+':'+v).join(';');}
 function daTema(t,tema,font,headerColor){return valida({...t,style:{...t.style,font,color:tema.colore,background:tema.sfondo,headerBackground:tema.accento,headerColor,borderColor:tema.accento,borderMode:'rows',borderWidth:1}});}
 /* ---- La distanza fra i tratti (`borderGap`, prova a mano del 18 novembre) -------------------
    ⚠️ Un bordo CSS tratteggiato o puntinato non sa la distanza fra i tratti: la decide il browser.
    Con una distanza scelta la linea diventa uno SFONDO che si ripete (tratto, poi vuoto), un
    livello per lato, e il bordo CSS sparisce. Lo sfondo si stampa nel PDF come i colori delle celle;
    il DOCX, che legge i bordi calcolati, lo ritrova in `data-tratto` (export-dom.js). Il tratto è
    lungo tre volte lo spessore, il puntino è tondo e largo quanto lo spessore. */
 function tratto(stile,w,colore,distanza,lato){
  const orizz=lato==='top'||lato==='bottom',lungo=stile==='dotted'?w:Math.max(2,3*w),passo=lungo+distanza,dove=lato==='right'?'right top':'left '+(lato==='bottom'?'bottom':'top');
  if(stile==='dotted'&&w>=2)return 'radial-gradient(circle closest-side,'+colore+' 96%,transparent) '+dove+'/'+(orizz?passo+'px '+w+'px repeat-x':w+'px '+passo+'px repeat-y');
  return 'repeating-linear-gradient('+(orizz?'90deg':'180deg')+','+colore+' 0 '+lungo+'px,transparent '+lungo+'px '+passo+'px) '+dove+'/'+(orizz?'100% '+w+'px':w+'px 100%')+' no-repeat';
 }
 const aDistanza=s=>s.borderMode!=='none'&&!!s.borderGap&&['dashed','dotted'].includes(s.borderStyle)&&(s.borderWidth??1)>0;
 /* I lati di una cella (i,j): a righe solo sotto; a griglia destra e sotto, più sopra la prima riga e
    a sinistra la prima colonna — col bordo CSS ci pensava `border-collapse`, lo sfondo no. */
 function latiDi(s,i,j){return s.borderMode==='grid'?['right','bottom',...(i?[]:['top']),...(j?[]:['left'])]:['bottom'];}
 function bordi(s,i=0,j=0){
  const w=s.borderWidth??1,colore=s.borderColor||'#999999';
  if(aDistanza(s))return 'border:0;background:'+latiDi(s,i,j).map(l=>tratto(s.borderStyle,w,colore,s.borderGap,l)).join(',')+';';
  return 'border:0;'+(s.borderMode==='none'?'':(s.borderMode==='grid'?'border:':'border-bottom:')+w+'px '+(s.borderStyle||'solid')+' '+colore+';');
 }
 // L'anteprima di un tratto nel menu «Tratto» del dialogo: lo stesso disegno, su una linea sola.
 function linea(s){const w=Math.max(1,s.borderWidth??1),st=s.borderStyle||'solid',colore=s.borderColor||'#999999';
  return aDistanza({...s,borderWidth:w,borderMode:'rows'})?'height:'+w+'px;background:'+tratto(st,w,colore,s.borderGap,'bottom'):'height:0;border-top:'+w+'px '+st+' '+colore;}
 /* `eredita` è il modo delle SLIDE di PRESENTA (reveal-adapter.js): la tabella sta dentro un blocco che
    ha già font, corpo, colore e allineamento suoi, e ciò che la tabella non dice lo prende da lì. Quindi
    niente corpo di 17 px messo d'ufficio, niente allineamenti scritti quando nessuno li ha scelti, il
    filetto nel colore del testo della slide (`--muted`) finché non se ne sceglie uno, e gli a capo
    lasciati a chi disegna il testo della cella. Senza `eredita` l'uscita è quella di sempre, byte per
    byte: gli appunti non se ne accorgono. */
 function html(t,inline=esc,{eredita=false}={}){
  t=valida(t);const s=eredita?{...t.style}:{size:17,...t.style};
  if(eredita&&!s.borderColor)s.borderColor='var(--muted)';
  // Il colore di una cella viene DOPO quello dell'intestazione: lo sovrascrive.
  const cella=(i,j)=>{const x=t.cells?.[i]?.[j];return x?(x.background?'background-color:'+x.background+';':'')+(x.color?'color:'+x.color+';':'')+(x.font?'font-family:'+esc(fontCss(x.font))+';':''):'';};
  // L'altezza minima della riga (versione 2): in mm, come sul foglio A4.
  // Le celle coperte da un'unione non si disegnano; l'ancora prende colspan e rowspan.
  const coperta=(i,j)=>{const m=unioneDi(t,i,j);return !!m&&(m[0]!==i||m[1]!==j);},campata=(i,j)=>{const m=unioneDi(t,i,j);return m?(m[3]>1?' colspan="'+m[3]+'"':'')+(m[2]>1?' rowspan="'+m[2]+'"':''):'';};
  const righe=t.rows.map((r,i)=>(t.heights?.[i]?'<tr style="height:'+t.heights[i]+'mm">':'<tr>')+r.map((c,j)=>{if(coperta(i,j))return '';const tag=!i&&t.header?'th':'td',x=t.cells?.[i]?.[j]||{};return '<'+tag+campata(i,j)+(aDistanza(s)?' data-tratto="'+s.borderStyle+' '+(s.borderWidth??1)+' '+(s.borderColor||'#999999')+' '+latiDi(s,i,j).join(' ')+'"':'')+' style="'+bordi(s,i,j)+(eredita&&!(x.verticalAlign||s.verticalAlign)?'':'vertical-align:'+(x.verticalAlign||s.verticalAlign||'top')+';')+(eredita&&!(x.align||t.aligns?.[j]||s.align)?'':'text-align:'+(x.align||t.aligns?.[j]||s.align||'left')+';')+(t.heights?.[i]?'padding:1mm 8px;':'padding:8px;')+(!i&&t.header&&s.headerBackground?'background-color:'+s.headerBackground+';':'')+(!i&&t.header&&s.headerColor?'color:'+s.headerColor+';':'')+cella(i,j)+'">'+(eredita?inline(c):inline(c).replace(/\n/g,'<br>'))+'</'+tag+'>';}).join('')+'</tr>');
  // Le larghezze diventano un colgroup in percentuale: valgono nel banco stretto e sul foglio A4.
  const col=t.widths?'<colgroup>'+t.widths.map(w=>'<col style="width:'+w+'%">').join('')+'</colgroup>':'';
  return '<table class="note-tabella" style="border-collapse:collapse;width:100%;'+(t.widths?'table-layout:fixed;':'')+esc(css(s))+'">'+col+(t.header?'<thead>'+righe.shift()+'</thead>':'')+'<tbody>'+righe.join('')+'</tbody></table>';
 }
 /* Una tabella di PRESENTA copiata negli appunti: porta con sé anche bordi, colori di cella, larghezze
    e celle unite, se la slide li ha (`delBlocco`); ciò che la slide prendeva dal suo foglio — font,
    corpo, colori del testo e dello sfondo — si scrive, perché negli appunti il foglio è un altro. */
 function daPresenta(b,settings={},sfondo='#ffffff',font=FONT_BASE){
  const s=b.style||{},scuro=/^#(?:0f|1e)/i.test(sfondo),t=delBlocco(b);
  return valida({...t,version:2,style:{font,size:Math.min(s.fontSize||32,100),color:s.color||(scuro?'#ffffff':'#111111'),borderColor:scuro?'#ffffff':'#555555',background:sfondo,align:s.align||'left',...(s.fontWeight!==undefined?{weight:s.fontWeight,bold:s.fontWeight>=600}:{bold:!!s.bold}),italic:!!s.italic,underline:!!s.underline,...t.style}});
 }
 /* Colore di alcune celle: `colori` = {background, color}, null per togliere. Si può chiedere
    solo il fondo o solo il testo (l'altro resta com'era) passando undefined. */
 function coloraCelle(t,posizioni,colori){return forma(t,n=>{
  n.cells=n.cells||n.rows.map(r=>r.map(()=>null));
  for(const [i,j] of posizioni){
   if(!n.rows[i]||j<0||j>=n.rows[i].length)throw Error('Cella fuori dalla tabella.');
   const x={...(n.cells[i][j]||{})};
   for(const k of CAMPI_CELLA)if(colori[k]!==undefined){if(colori[k]===null)delete x[k];else x[k]=colori[k];}
   n.cells[i][j]=Object.keys(x).length?x:null;
  }
 });}
 /* La larghezza di UNA colonna: le altre si adattano in proporzione, ognuna almeno 5%, e il
    totale resta 100. Chi la chiede pensa a quella colonna, non a ricalcolare le altre. */
 function impostaLarghezza(t,j,valore){return forma(t,n=>{
  const cols=n.rows[0].length;if(cols<2)throw Error('Con una colonna sola la larghezza è tutta la tabella.');
  if(j<0||j>=cols||!Number.isFinite(valore))throw Error('Larghezza non valida.');
  const v=Math.max(5,Math.min(100-5*(cols-1),valore));
  const w=n.widths?n.widths.slice():Array(cols).fill(100/cols),altre=w.reduce((a,x,k)=>k===j?a:a+x,0),resto=100-v;
  let nuove=w.map((x,k)=>k===j?v:x*resto/altre);
  // Se una colonna scende sotto il 5% si porta al 5% e il resto si toglie alle più larghe.
  for(let giro=0;giro<cols&&nuove.some((x,k)=>k!==j&&x<5);giro++){
   const deficit=nuove.reduce((a,x,k)=>k!==j&&x<5?a+5-x:a,0);nuove=nuove.map((x,k)=>k!==j&&x<5?5:x);
   const larghe=nuove.reduce((a,x,k)=>k!==j&&x>5?a+x-5:a,0);nuove=nuove.map((x,k)=>k!==j&&x>5?x-deficit*(x-5)/larghe:x);
  }
  n.widths=nuove;
 });}
 function colonneUguali(t){return forma(t,n=>{n.widths=null;});}
 /* L'allineamento orizzontale di UNA colonna; null = come la tabella. ⚠️ Vale per TUTTA la
    colonna: le celle che avevano un orizzontale proprio lo lasciano, o il comando non si
    vedrebbe proprio dove l'utente l'aveva già provato cella per cella (il verticale resta:
    una colonna non ne ha). */
 function allineaColonna(t,j,valore){return forma(t,n=>{
  const cols=n.rows[0].length;if(j<0||j>=cols)throw Error('Colonna fuori dalla tabella.');
  if(valore!==null&&!ORIZZ.includes(valore))throw Error('Allineamento non valido.');
  n.aligns=n.aligns||Array(cols).fill(null);n.aligns[j]=valore;if(!n.aligns.some(x=>x))n.aligns=null;
  n.cells?.forEach(r=>{if(r[j]?.align){const x={...r[j]};delete x.align;r[j]=Object.keys(x).length?x:null;}});
 });}
 /* L'allineamento di TUTTA la tabella (`align` orizzontale o `verticalAlign`). ⚠️ Toglie quello
    proprio di colonne e celle: prima la tabella diceva «al centro» e una colonna o una cella
    allineata prima restava dov'era, e gli allineamenti sembravano non funzionare (prova a mano
    del 17 novembre: «vanno in conflitto»). Ciò che si sceglie dopo, per una riga o una colonna,
    torna a valere sopra. */
 function allineaTutta(t,chiave,valore){return forma(t,n=>{
  if(chiave!=='align'&&chiave!=='verticalAlign')throw Error('Allineamento non valido.');
  if(chiave==='align'&&!ORIZZ.includes(valore)||chiave==='verticalAlign'&&!VERT.includes(valore))throw Error('Allineamento non valido.');
  n.style={...n.style,[chiave]:valore};if(chiave==='align')n.aligns=null;
  n.cells?.forEach(r=>r.forEach((x,j)=>{if(x?.[chiave]){const y={...x};delete y[chiave];r[j]=Object.keys(y).length?y:null;}}));
  if(n.cells&&!n.cells.some(r=>r.some(Boolean)))n.cells=null;
 });}
 /* Gli allineamenti che la cella MOSTRA: il suo, altrimenti quello della colonna (solo
    orizzontale), altrimenti quello della tabella — come nella resa (`html`). */
 function allineamentoVisto(t,i,j){const v=valida(t),x=v.cells?.[i]?.[j]||{},s=v.style||{};return {align:x.align||v.aligns?.[j]||s.align||'left',verticalAlign:x.verticalAlign||s.verticalAlign||'top'};}
 function dentro(v,i,j){if(!v.rows[i]||!Number.isInteger(j)||j<0||j>=v.rows[0].length)throw Error('Cella fuori dalla tabella.');}
 /* «Uguale a tutta la riga / colonna»: le proprietà `chiavi` della cella (i,j) si copiano a
    ogni cella della riga o della colonna, e ciò che la cella attiva NON ha si toglie anche
    alle altre — «uguale» vuol dire uguale. Le proprietà che non si nominano restano dove sono. */
 function estendiCella(t,i,j,asse,chiavi){
  const v=valida(t);dentro(v,i,j);if(asse!=='riga'&&asse!=='colonna')throw Error('Asse non valido: riga o colonna.');
  const x=v.cells?.[i]?.[j]||{},valori={};for(const k of chiavi)valori[k]=x[k]??null;
  return coloraCelle(v,asse==='riga'?v.rows[i].map((_,k)=>[i,k]):v.rows.map((_,k)=>[k,j]),valori);
 }
 /* I colori che la cella MOSTRA: i suoi, altrimenti quelli della tabella; la riga
    d'intestazione ha i suoi, se ci sono, e altrimenti eredita quelli della tabella — come
    nella resa (`html`). null = nessun colore. */
 /* Il font che la cella MOSTRA: il suo, altrimenti quello della tabella (o la spaziatura fissa di «Codice»);
    null = quello di chi la ospita (l'appunto, la slide). `suo` dice se la cella ne ha uno proprio. */
 function fontVisto(t,i,j){const v=valida(t);dentro(v,i,j);const x=v.cells?.[i]?.[j]||{},s=v.style;return {font:x.font||(s.code?MONO:s.font)||null,suo:!!x.font};}
 /* Il font della SCELTA (richiesta dell'utente del 17 novembre 2026: un campo Font solo, che segue la scelta
    fatta coi pallini o con una cella). `posizioni` null = tutta la tabella: il font va nello stile della
    tabella e le celle perdono il loro, che lo coprirebbero — così una tabella tutta di un font resta
    versione 1. Altrimenti il font va nelle celle scelte. */
 function fontCelle(t,posizioni,css){
  if(posizioni===null){const v=valida(t),stile={...v.style};if(css)stile.font=css;else delete stile.font;return coloraCelle({...v,style:stile},v.rows.flatMap((r,i)=>r.map((_,j)=>[i,j])),{font:null});}
  return coloraCelle(t,posizioni,{font:css||null});
 }
 function coloriVisti(t,i,j){
  const v=valida(t);dentro(v,i,j);const s=v.style,x=v.cells?.[i]?.[j]||{},testa=i===0&&v.header;
  return {background:x.background||(testa&&s.headerBackground)||s.background||null,color:x.color||(testa&&s.headerColor)||s.color||null};
 }
 /* «Uguale a tutta la tabella» (o «a tutta l'intestazione», se la cella attiva sta nella
    riga d'intestazione): i colori che la cella mostra diventano quelli della tabella, e le
    celle della stessa zona perdono i loro, che li coprirebbero. Così una tabella tutta di un
    colore resta versione 1, invece di ripetere il colore in ogni cella. L'altra zona non si
    tocca: colorare il corpo non ricolora l'intestazione, e viceversa. */
 function coloriATutta(t,i,j){
  const v=valida(t),visti=coloriVisti(v,i,j),testa=i===0&&v.header,stile={...v.style};
  const [kb,kc]=testa?['headerBackground','headerColor']:['background','color'];
  if(visti.background)stile[kb]=visti.background;else delete stile[kb];
  if(visti.color)stile[kc]=visti.color;else delete stile[kc];
  // L'intestazione che eredita dalla tabella non scrive una copia dei colori della tabella.
  if(testa){if(stile.headerBackground===stile.background)delete stile.headerBackground;if(stile.headerColor===stile.color)delete stile.headerColor;}
  const zona=v.rows.flatMap((r,k)=>((k===0&&v.header)===testa)?r.map((_,h)=>[k,h]):[]);
  return coloraCelle({...v,style:stile},zona,{background:null,color:null});
 }
 /* L'altezza minima di UNA riga, o di tutte («uguale per tutte»); null = automatica. */
 function altezzaRiga(t,i,mm){return forma(t,n=>{
  if(!n.rows[i])throw Error('Riga fuori dalla tabella.');
  n.heights=n.heights||n.rows.map(()=>null);n.heights[i]=mm==null?null:bastaAlta(n,altezza(mm));if(!n.heights.some(x=>x!=null))n.heights=null;
 });}
 function altezzaRighe(t,mm){return forma(t,n=>{n.heights=mm==null?null:n.rows.map(()=>bastaAlta(n,altezza(mm)));});}
 /* Spostare una riga o una colonna (il trascinamento del menu «Tabella», o Alt + frecce): viaggiano
    testo, colori, allineamenti, larghezza o altezza. `a` è il posto che occupa DOPO lo spostamento.
    ⚠️ L'intestazione è una POSIZIONE, non una riga: chi porta una riga in cima ne fa l'intestazione,
    come in Word. */
 function sposta(lista,da,a){if(!lista)return lista;const x=lista.splice(da,1)[0];lista.splice(a,0,x);return lista;}
 const UNITE='Separa le celle unite prima di spostare righe o colonne che le attraversano.';
 function spostaRiga(t,da,a){const v=valida(t);if(!v.rows[da]||!v.rows[a])throw Error('Riga fuori dalla tabella.');if(da===a)return v;
  const lo=Math.min(da,a),hi=Math.max(da,a);if((v.merge||[]).some(([r,,rs])=>r+rs-1>=lo&&r<=hi))throw Error(UNITE);
  return forma(v,n=>{sposta(n.rows,da,a);sposta(n.cells,da,a);sposta(n.heights,da,a);});}
 function spostaColonna(t,da,a){const v=valida(t),cols=v.rows[0].length;if(da<0||da>=cols||a<0||a>=cols)throw Error('Colonna fuori dalla tabella.');if(da===a)return v;
  const lo=Math.min(da,a),hi=Math.max(da,a);if((v.merge||[]).some(([,c,,cs])=>c+cs-1>=lo&&c<=hi))throw Error(UNITE);
  return forma(v,n=>{n.rows.forEach(r=>sposta(r,da,a));n.cells?.forEach(r=>sposta(r,da,a));sposta(n.widths,da,a);sposta(n.aligns,da,a);});}
 /* «Fondi»: il rettangolo dalla cella (r1,c1) alla (r2,c2) diventa una cella sola. Il testo delle
    celle coperte, se c'è, va nell'ancora una riga per cella; le unioni tutte dentro si inglobano,
    una che resterebbe tagliata a metà si rifiuta. */
 function unisci(t,r1,c1,r2,c2){return forma(t,n=>{
  const r=Math.min(r1,r2),c=Math.min(c1,c2),q=[r,c,Math.abs(r2-r1)+1,Math.abs(c2-c1)+1];
  if(!n.rows[r+q[2]-1]||c+q[3]>n.rows[0].length||r<0||c<0)throw Error('Celle fuori dalla tabella.');
  const prima=n.merge||[];if(prima.some(m=>tocca(m,q)&&!contiene(q,m)))throw Error('Le celle da fondere tagliano a metà celle già unite: separale prima.');
  const testi=[];for(let i=r;i<r+q[2];i++)for(let j=c;j<c+q[3];j++){if(n.rows[i][j])testi.push(n.rows[i][j]);if(i!==r||j!==c)n.rows[i][j]='';}
  n.rows[r][c]=testi.join('\n');n.merge=prima.filter(m=>!contiene(q,m)).concat([q]);
 });}
 /** «Separa»: l'unione che copre la cella (i,j) torna celle singole (il testo resta nell'ancora). */
 function separa(t,i,j){return forma(t,n=>{const m=unioneDi(n,i,j);if(!m)throw Error('Questa cella non è unita ad altre.');n.merge=n.merge.filter(x=>x!==m);});}
 /* Dove si posa un trascinamento: le fasce [inizio, fine] delle righe (o colonne) a schermo e la
    coordinata del puntatore; prima della prima fascia è la prima, dopo l'ultima è l'ultima. */
 function posa(fasce,x){let k=0;for(let i=0;i<fasce.length;i++)if(x>=fasce[i][0])k=i;return k;}
 /* Il contrasto fra due colori #rrggbb, come lo misura il WCAG (da 1 a 21). */
 function luce(x){return [1,3,5].map(k=>parseInt(x.slice(k,k+2),16)/255).map(v=>v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4)).reduce((a,v,i)=>a+v*[0.2126,0.7152,0.0722][i],0);}
 function contrasto(a,b){const x=luce(a),y=luce(b);return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);}
 // Ciò che si vede quando nessuno ha scelto niente: il foglio bianco e il testo dell'app.
 const FOGLIO='#ffffff',INCHIOSTRO='#111111',LEGGIBILE=4.5,BIANCO='#ffffff',QUASI_NERO='#171717';
 /* Lo sfondo di alcune celle, e il testo che ci si legge sopra. ⚠️ Il testo automatico NON resta
    appiccicato: dopo il cambio di sfondo il testo che la cella mostra deve reggere il contrasto
    4,5:1 (WCAG AA) con lo sfondo che mostra. Se il testo proprio della cella non lo regge si
    toglie e torna l'ereditato; se nemmeno quello lo regge si scrive il bianco o il quasi nero
    della tavolozza, quello che contrasta di più. Un testo scelto che si legge ancora resta.
    Prima il bianco messo da solo su un fondo scuro restava anche sul fondo chiaro scelto dopo:
    testo bianco su chiaro, cioè invisibile. */
 function sfondoCelle(t,posizioni,fondo){
  let n=coloraCelle(t,posizioni,{background:fondo});
  const sistemazioni=[];
  for(const [i,j] of posizioni){
   const proprio=n.cells?.[i]?.[j]?.color||null,senza=coloraCelle(n,[[i,j]],{color:null});
   const visti=coloriVisti(senza,i,j),sotto=visti.background||FOGLIO,ereditato=visti.color||INCHIOSTRO;
   if(proprio&&contrasto(proprio,sotto)>=LEGGIBILE)continue;
   const colore=contrasto(ereditato,sotto)>=LEGGIBILE?null:(contrasto(BIANCO,sotto)>=contrasto(QUASI_NERO,sotto)?BIANCO:QUASI_NERO);
   if(colore!==proprio)sistemazioni.push([[i,j],colore]);
  }
  for(const [pos,colore] of sistemazioni)n=coloraCelle(n,[pos],{color:colore});
  return n;
 }
 /* I colori della SCELTA (dialogo delle tabelle, 17 novembre 2026). Su celle sparse — una cella, una riga, una
    colonna — vanno nelle celle; su TUTTA la tabella (`zona` 'tutta') o sulla riga d'intestazione ('intestazione')
    finiscono nello stile, come faceva «Applica a · tabella / intestazione»: una tabella tutta di un colore resta
    versione 1 invece di ripetere il colore in ogni cella. Lo sfondo porta con sé il testo che ci si legge sopra
    (sfondoCelle), e anche quello, se è uguale dappertutto, passa nello stile. Un colore che non si è toccato e
    che nessuna cella ha resta com'era nello stile. */
 function coloraZona(t,zona,posizioni,key,valore){
  if(key!=='background'&&key!=='color')throw Error('Colore sconosciuto: '+key);
  const v=valida(t),celle=zona==='tutta'?v.rows.flatMap((r,i)=>r.map((_,j)=>[i,j])):zona==='intestazione'?(v.header?v.rows[0].map((_,j)=>[0,j]):null):posizioni;
  if(!celle)throw Error('Questa tabella non ha una riga d’intestazione.');
  const n=key==='background'?sfondoCelle(v,celle,valore):coloraCelle(v,celle,{color:valore});
  if(!zona)return n;
  /* Le zone si guardano una per una — l'intestazione col suo stile (headerBackground, headerColor), il corpo
     con quello della tabella — perché il testo che sfondoCelle sistema può essere diverso nelle due (il bianco
     di un'intestazione scura diventa nero sul giallo, il corpo non cambia). Ciò che è uguale in tutta una zona
     passa nel suo stile; un'intestazione uguale al corpo non ne scrive una copia. */
  const stile={...n.style},testa=v.header?v.rows[0].map((_,j)=>[0,j]):[],corpo=v.rows.flatMap((r,i)=>v.header&&!i?[]:r.map((_,j)=>[i,j]));
  const zone=zona==='tutta'?[[testa,'header'],[corpo,'']]:[[testa,'header']];let m=n;
  for(const k of ['background','color'])for(const [dove,pre] of zone){if(!dove.length)continue;
   const visti=dove.map(([i,j])=>m.cells?.[i]?.[j]?.[k]??null),chiave=pre?pre+k[0].toUpperCase()+k.slice(1):k;
   if(!visti.every(x=>x===visti[0])||k!==key&&visti[0]===null)continue;
   if(visti[0])stile[chiave]=visti[0];else delete stile[chiave];m=coloraCelle(m,dove,{[k]:null});}
  for(const k of ['background','color']){const h='header'+k[0].toUpperCase()+k.slice(1);if(zona==='tutta'&&stile[h]===stile[k])delete stile[h];}
  return valida({...m,style:stile});
 }
 /* Uno stile delle tabelle fatto in TUNING (interfaccia/preset-tuning.js, `valore`): sostituisce le sole chiavi di stile
    della tabella (STILE_TABELLA: sfondi, intestazione, bordi, allineamento verticale, codice) e lascia quelle del testo
    (font, corpo, peso, interlinea, allineamento, colore), che sono dell'appunto o del blocco. Una chiave di stile che lo
    stile non ha si toglie: la tabella prende lo stile intero, non mezzo. Menu «Stile» del dialogo, 18 novembre 2026. */
 function applicaStile(t,valore){
  const v=valida(t),s={...v.style};if(!valore||typeof valore!=='object'||Array.isArray(valore))throw Error('Stile della tabella non valido.');
  for(const k of STILE_TABELLA)delete s[k];
  /* ⚠️ «align» (l'allineamento orizzontale) sta negli stili delle tabelle di TUNING dal 18 novembre 2026, chiesto dall'utente là:
     non è una chiave di STILE_TABELLA (in PRESENTA è una voce di testo del blocco, e aBlocco ce la porta da sé), quindi non si
     toglie quando lo stile non ce l'ha. Quando ce l'ha vale per TUTTA la tabella, come «Allineamento» nel dialogo senza scelta:
     allineaTutta toglie anche gli allineamenti propri di colonne e celle, che lo coprirebbero. */
  const {align,...resto}=valore;
  for(const [k,x] of Object.entries(resto)){if(!STILE_TABELLA.includes(k))throw Error('La voce «'+k+'» non fa parte dello stile di una tabella.');s[k]=x;}
  const n=valida({...v,style:s});
  return align===undefined?n:allineaTutta(n,'align',align);
 }
 /* Ciò che la tavolozza risponde diventa un colore della tabella: il campione «senza colore»
    (`none`) TOGLIE il colore, non ne scrive uno. */
 function coloreScelto(v){
  if(v==null||v===''||v==='none')return null;
  if(!COLORE.test(v))throw Error('Colore non valido: solo #rrggbb.');
  return v.toLowerCase();
 }
 /* ---- Lo stesso editor in PRESENTA: una slide conserva TUTTA la tabella --------------------
    Decisione dell'utente del 17 novembre 2026 («estendi anche a PRESENTA l'editor delle tabelle di
    APPUNTI»): il blocco `table` di una slide conserva la tabella nel formato degli appunti, e la slide
    la disegna con `html` qui sopra — un disegno solo per editor, anteprima, player, proiezione ed
    esportazione, invece di dieci regole da tenere uguali a mano.
    Dove sta che cosa, nel blocco:
    - `table`: il testo delle celle, com'è sempre stato;
    - `style` (lo stile comune dei blocchi): font, corpo, peso, G/C/S, interlinea, allineamento e colore
      del testo — una casa sola, quella che già usano i comandi di PRESENTA nel pannello del blocco;
    - `tabella`: tutto il resto (intestazione sì/no, bordi, sfondi, posizione nella cella, Codice,
      larghezze, altezze, celle unite, colori e allineamenti delle singole celle), SOLO se serve.
    ⚠️ «Solo se serve» è la stessa forma della versione 2 delle tabelle degli appunti: una tabella che
    non usa niente di nuovo resta scritta com'era, byte per byte, e la presentazione resta versione 1;
    la prima tabella ricca porta la presentazione in versione 2, che una ZAINO di prima RIFIUTA
    dicendolo («Versione del documento non supportata») invece di perdere i campi alla prima riscrittura.
    test/tabelle-presenta.js tiene ferme le due cose: ciò che esiste resta identico, e ogni
    impostazione dell'editor cambia davvero l'HTML della slide.
    `SUPPORTO_PRESENTA` è ciò che l'editor NON deve mostrare in PRESENTA: oggi niente. */
 /* ---- L'unità dell'altezza delle righe: la passa chi apre l'editor ---------------------------
    L'altezza è CONSERVATA in millimetri, l'unità del foglio degli appunti. In una slide il millimetro
    non è una misura che si vede: lì si ragiona nei pixel del foglio, quelli di «Dimensione» (decisione
    dell'utente del 17 novembre 2026: «No, cambia unità»). La conversione è quella del CSS, 1 px = 25,4/96
    mm, quindi il valore conservato è ESATTAMENTE l'altezza che la slide disegna: nessuna seconda unità
    nel formato, solo un altro modo di mostrarla. L'editor non sa chi lo apre: riceve una MISURA.
    ⚠️ Per questo il FORMATO conserva al centesimo di millimetro (`altezza()`), e il mezzo millimetro —
    che prima era del formato — è della MISURA degli appunti: col mezzo millimetro nel formato (1,9 px)
    chi in una slide scriveva «41 px» ritrovava 42 alla riapertura. Negli appunti non cambia niente: il
    campo scrive sempre a mezzi millimetri, e le altezze di prima restano scritte uguali. */
 /* `minimo` e `massimo` arrotondano VERSO L'INTERNO: il più piccolo e il più grande valore che, scritti
    nel campo, il formato accetta (567 px sarebbero 150,02 mm: il massimo è 566). */
 const MISURA_MM=Object.freeze({unita:'mm',nome:'millimetri',passo:.5,mostra:mm=>mm,conserva:v=>Math.round(v*2)/2,minimo:mm=>mm,massimo:mm=>mm});
 const MISURA_PX=Object.freeze({unita:'px',nome:'pixel',passo:1,mostra:mm=>Math.round(mm/PX_MM),conserva:px=>Math.round(px*PX_MM*100)/100,minimo:mm=>Math.ceil(mm/PX_MM-1e-9),massimo:mm=>Math.floor(mm/PX_MM+1e-9)});
 /* Che cosa dire a un'altezza che non va, NELL'UNITÀ di chi la scrive; null se va. `corpo` è il corpo
    del testo quando la tabella non ne ha uno suo (17 negli appunti, quello della slide in PRESENTA). */
 function altezzaRifiutata(t,valore,m=MISURA_MM,corpo=17){
  if(valore==null)return null;
  const min=m.minimo(altezzaMinima({...t,style:{size:corpo,...(t.style||{})}})),max=m.massimo(ALTEZZA.max);
  if(!Number.isFinite(valore)||valore>max)return 'Altezza di una riga non valida: al massimo '+virgola(max)+' '+m.unita+'.';
  if(valore<min)return 'Altezza troppo bassa: almeno '+virgola(min)+' '+m.unita+', cioè una riga di testo più il margine sopra e sotto.';
  return null;
 }
 /* ---- Una tabella degli appunti INCOLLATA in una slide (richiesta dell'utente, 17 novembre 2026) ----
    `testo` è ciò che sta negli appunti di sistema: il blocco ```zaino-tabella copiato da un appunto (o una
    tabella Markdown a barre). Torna null se lì non c'è una tabella — chi incolla passa oltre — altrimenti
    {blocco, avvisi}: il blocco nuovo per la slide, nel formato di PRESENTA, e ciò che NON è passato com'era,
    da dire a schermo. Ciò che una slide non può tenere si rifiuta dicendo il numero, non si tronca.
    L'altezza delle righe passa uguale, in millimetri (la stessa lunghezza: vedi MISURA_PX). */
 function perSlide(testo,caratteri,limiti=LIMITI_PRESENTA){
  const tutte=String(testo||'').replace(/\r\n?/g,'\n').split('\n');let da=tutte.indexOf('```zaino-tabella'),letta=null,avvisi=[];
  try{
   if(da>=0)letta=leggi(tutte,da);
   else{const righe=String(testo||'').trim().split('\n');letta=leggi(righe,0);if(letta&&letta.fine!==righe.length-1)letta=null;da=-1;}
  }catch(e){if(da<0)return null;throw Error('La tabella copiata non si legge: '+e.message);}
  if(!letta)return null;
  if(da>=0&&tutte.some((r,i)=>(i<da||i>letta.fine)&&r.trim()))avvisi.push('il testo copiato insieme alla tabella non è stato incollato');
  const t=letta.tabella,n=t.rows.length,m=t.rows[0].length,lunga=Math.max(...t.rows.flat().map(c=>c.length));
  if(n>limiti.righe||m>limiti.colonne)throw Error('Una tabella '+limiti.dove+' ha al massimo '+limiti.righe+' righe e '+limiti.colonne+' colonne: questa ne ha '+n+' e '+m+'.');
  if(lunga>limiti.cella)throw Error('Una cella '+limiti.dove+' ha al massimo '+limiti.cella+' caratteri: una di questa tabella ne ha '+lunga+'.');
  const stile={...t.style},persi=new Set();
  if(stile.font){
   if(stile.font===MONO){stile.code=true;delete stile.font;}
   else {
    const id=idFont(caratteri,stile.font);
    if(id)stile.font=caratteri[id].css;
    else {avvisi.push('il font «'+famiglia(stile.font)+'» non è fra quelli di PRESENTA: la tabella prende quello della slide');delete stile.font;}
   }
  }
  const cells=t.cells?.map(r=>r.map(x=>{
   if(!x?.font||x.font===MONO)return x;
   const id=idFont(caratteri,x.font);
   if(id)return {...x,font:caratteri[id].css};
   persi.add(famiglia(x.font));
   const y={...x};delete y.font;return Object.keys(y).length?y:null;
  }));
  if(persi.size)avvisi.push('il font «'+[...persi].join('», «')+'» di alcune celle non è fra quelli di PRESENTA: quelle celle prendono il font della tabella');
  if(stile.size!==undefined&&stile.size<12){avvisi.push('il corpo di '+stile.size+' px è sotto il minimo di una slide: diventa 12 px');stile.size=12;}
  return {blocco:aBlocco({...t,style:stile,...(cells?{cells}:{})},{type:'table',slot:'body',table:t.rows},caratteri),avvisi};
 }
 const SUPPORTO_PRESENTA=Object.freeze({});
 const LIMITI_PRESENTA=Object.freeze({righe:20,colonne:10,cella:2000,dove:'in PRESENTA'});
 // Le voci di testo: stanno nello stile del blocco, e l'editor le legge e le scrive lì.
 const VOCI_PRESENTA=[['fontFamily','font'],['fontSize','size'],['fontWeight','weight'],['bold','bold'],['italic','italic'],['underline','underline'],['lineHeight','lineHeight'],['align','align'],['color','color']];
 // Le voci di stile che sono della tabella e basta: stanno in `tabella.style`.
 const STILE_TABELLA=['background','headerBackground','headerColor','borderMode','borderStyle','borderWidth','borderColor','borderGap','code','verticalAlign'];
 const PARTI=['widths','heights','aligns','cells','merge'];
 // I file esistenti possono avere la stessa famiglia con una diversa catena di fallback.
 const famiglia=css=>css.split(',')[0].trim().replace(/^["']|["']$/g,'');
 function idFont(caratteri,css){
  if(!css)return undefined;
  const nome=famiglia(fontCss(css)).toLowerCase();
  return Object.keys(caratteri).find(id=>famiglia(caratteri[id].css).toLowerCase()===nome||caratteri[id].nome===css);
 }
 const cssDi=(caratteri,id)=>{if(!Object.hasOwn(caratteri,id))throw Error('Carattere non disponibile.');return caratteri[id].css;};
 /* La tabella di un blocco SENZA le voci di testo: è ciò che la slide disegna (il testo lo veste il
    blocco) e ciò che il modello di PRESENTA convalida. `tabella` non ripete le celle: stanno in `table`.
    ⚠️ Una voce di testo dentro `tabella.style` è un errore, non un doppione tollerato: due case per lo
    stesso valore divergono al primo ritocco. */
 function delBlocco(b){
  if(!b||!Array.isArray(b.table))throw Error('Il blocco non è una tabella.');
  const r=b.tabella;
  if(r!==undefined){
   if(!r||typeof r!=='object'||Array.isArray(r))throw Error('Tabella della slide non valida.');
   const k=Object.keys(r).find(k=>k==='rows'||!CAMPI.includes(k));if(k)throw k==='rows'?Error('Le celle stanno in «table», non in «tabella».'):sconosciuto('della tabella',k);
   const v=Object.keys(r.style||{}).find(k=>!STILE_TABELLA.includes(k));if(v)throw Error('Stile della tabella non supportato in una slide: '+v+' (il testo si veste dal blocco).');
  }
  return valida({...(r||{}),version:2,rows:b.table,header:r?.header!==false,style:{...(r?.style||{})}});
 }
 /* Il blocco di una slide → la tabella che l'editor sa modificare: quella del blocco, più le voci di
    testo prese dal suo stile. `caratteri` è il catalogo dei font (PresentaModello.CARATTERI): in
    PRESENTA il font è un nome di catalogo, negli appunti CSS. ⚠️ Non passa da `valida`: il corpo del
    testo in una slide arriva a 160 px, negli appunti a 100. */
 function daBlocco(b,caratteri){
  const t=delBlocco(b),s=b.style||{};
  for(const [da,a] of VOCI_PRESENTA){if(s[da]===undefined||s[da]===null)continue;if(da==='fontFamily')t.style.font=cssDi(caratteri,s.fontFamily);else if(typeof s[da]==='boolean'){if(s[da])t.style[a]=true;}else t.style[a]=s[da];}
  return t;
 }
 /* La tabella dell'editor → il blocco NUOVO, intero. ⚠️ Una voce di testo che l'editor non ha toccato
    torna ESATTAMENTE com'era (anche un `bold:false` scritto, che per la slide non è lo stesso di «non
    scritto»): si confronta con ciò che `daBlocco` aveva dato e si riscrive solo ciò che è cambiato. E
    `tabella` c'è solo se serve: un blocco che non usa niente di nuovo torna identico, senza il campo.
    Torna il blocco intero e non una toppa perché una toppa non sa TOGLIERE `tabella`. */
 function aBlocco(t,b,caratteri){
  const prima=daBlocco(b,caratteri).style,ora=t.style||{},stile={...(b.style||{})},uguale=(x,y)=>x===y||x===undefined&&y===false||x===false&&y===undefined;
  for(const [da,a] of VOCI_PRESENTA){
   if(uguale(prima[a],ora[a]))continue;
   if(ora[a]===undefined||ora[a]===false&&b.style?.[da]===undefined)delete stile[da];
   else if(da==='fontFamily'){const id=idFont(caratteri,ora.font);if(!id)throw Error('Carattere non disponibile.');stile.fontFamily=id;}
   else stile[da]=ora[a];
  }
  const testo=VOCI_PRESENTA.map(v=>v[1]),v=valida({...t,version:2,style:Object.fromEntries(Object.entries(ora).filter(([k])=>!testo.includes(k)))}),ricca={};
  if(!v.header)ricca.header=false;
  /* Un «false» nello stile della tabella vuol dire «non c'è»: non si scrive, o basterebbe accendere e
     rispegnere «Codice» per portare la presentazione in versione 2 senza motivo. */
  const st=Object.fromEntries(Object.entries(v.style).filter(([,x])=>x!==false));if(Object.keys(st).length)ricca.style=st;
  for(const k of PARTI)if(v[k])ricca[k]=v[k];
  const n={...b,table:v.rows.map(r=>r.slice())};
  if(Object.keys(stile).length||b.style)n.style=stile;
  if(Object.keys(ricca).length)n.tabella={version:2,...ricca};else delete n.tabella;
  return n;
 }
 return {fontCss,idFont,altezzaMinima,alzaAltezze,valida,scrivi,leggi,html,daPresenta,daTema,bordi,linea,MONO,inserisciRiga,eliminaRiga,inserisciColonna,eliminaColonna,coloraCelle,impostaLarghezza,colonneUguali,allineaColonna,allineaTutta,allineamentoVisto,estendiCella,coloriVisti,coloriATutta,coloreScelto,sfondoCelle,contrasto,altezzaRiga,altezzaRighe,spostaRiga,spostaColonna,posa,unisci,separa,unioneDi,SUPPORTO_PRESENTA,LIMITI_PRESENTA,daBlocco,aBlocco,delBlocco,STILE_TABELLA,MISURA_MM,MISURA_PX,altezzaRifiutata,fontVisto,fontCelle,coloraZona,applicaStile,perSlide};
}));
