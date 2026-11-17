/* Comandi a celle: si sostituisce solo l'intervallo originale, in un passo Undo. */
(function(){
 'use strict';
 const T=AppuntiTabelle,E=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 function bottone(t,fn){const b=E('button',t,'tbtn');b.type='button';b.onclick=fn;return b;}
 function apri(s,box){
  s=s||noteStatoAttivo();if(!s.mde||!s.cur){toast('Apri un appunto per inserire una tabella.',false);return;}
  mdbChiudi(true,s);
  const cm=s.mde.codemirror,originale=cm.getValue(),versione=s.versione,file=s.cur.file;
  let da=box?+box.dataset.da:null,a=box?+box.dataset.a:null,tab=null;
  if(da!==null){try{tab=T.leggi(originale.split('\n'),da)?.tabella;}catch(e){toast(e.message,false);return;}}
  else{const lines=originale.split('\n'),riga=cm.getCursor().line;for(let i=0;i<lines.length;i++){let t;try{t=T.leggi(lines,i);}catch(e){}if(t){if(i<=riga&&riga<=t.fine){tab=t.tabella;da=i;a=t.fine;break;}i=t.fine;}}}
  tab=tab||{version:1,rows:[['Colonna 1','Colonna 2'],['',''],['','']],header:true,style:{}};
  const nuovo=da===null,from=nuovo?cm.getCursor('from'):{line:da,ch:0},to=nuovo?cm.getCursor('to'):{line:a,ch:cm.getLine(a).length};
  /* Una tabella senza un font suo usa quello dell'appunto (prova a mano del 18 novembre: prima il
     dialogo mostrava «ZAINO», Helvetica, mentre l'anteprima ereditava il font del documento). */
  return editor({tabella:tab,nome:'Modifica tabella negli appunti',fontBase:()=>typeof AppuntiCarattere!=='undefined'?AppuntiCarattere.id(s.cur):'zaino',valido:()=>s.cur?.file===file,
   applica:t=>{if(s.versione!==versione||s.cur?.file!==file||cm.getValue()!==originale)throw Error('L’appunto è cambiato. Chiudi e riapri la tabella.');
    cm.replaceRange((nuovo?'\n\n':'')+T.scrivi(t)+(nuovo?'\n\n':''),from,to,'+tabella');noteAnteprimaRidisegna(s);}});
 }
 /* ---- L'editor delle tabelle: UNO, per APPUNTI e per PRESENTA --------------------------------
    Si fa PASSARE ciò che non può leggere: la tabella, come si salva (`applica`, che lancia se non
    può), se chi l'ha aperto c'è ancora (`valido`), il font e la dimensione di partenza, e che cosa
    la destinazione sa conservare (`supporta`: una voce `false` toglie il comando — mai un controllo
    che non fa niente; l'elenco di PRESENTA sta in AppuntiTabelle.SUPPORTO_PRESENTA, misurato).
    Stile e layout sono gli stessi nelle due modalità, perché il codice è lo stesso. */
 function editor(o){
  o={supporta:{},limiti:{},fontBase:()=>'zaino',valido:()=>true,dimensione:{base:17,min:8,max:100},altezza:T.MISURA_MM,nome:'Modifica tabella',...o};
  /* `o.altezza` è la MISURA con cui si mostra l'altezza delle righe (AppuntiTabelle.MISURA_MM o MISURA_PX):
     il valore conservato resta in mm, cambia l'unità che si legge e si scrive. */
  let tab=o.tabella;const sa=k=>o.supporta[k]!==false,A=o.altezza,virgola=x=>String(x).replace('.',',');
  const dialog=E('dialog',null,'note-tabella-dialog tbar-ctl'+(o.classe?' '+o.classe:'')),bar=E('div',null,'tbar note-tabella-bar'),sezioni=E('div',null,'tbar note-tabella-sezioni'),opzioni=E('div',null,'note-tabella-opzioni'),griglia=E('div',null,'note-tabella-celle'),errore=E('output');errore.setAttribute('role','status');
  const M=PresentaModello,aiuto='Puoi usare la formattazione Markdown nelle celle. Il numero di una riga o di una colonna la sceglie tutta.';
  /* `scelta` e `modifica`: che cosa è scelto e quale cella è aperta per scrivere (AppuntiTabelleScelta, provato
     in Node). r, c = l'ultima cella toccata: da lì partono «Applica a» e le misure della scheda Tabella. */
  const SC=AppuntiTabelleScelta;
  let r=0,c=0,attivo,sezione='tabella',aperto,scelta=null,modifica=null,escPreso=false,tastiera=false;
  function popup(classe,contenuto,x,y){aperto?.remove();const pop=E('div',null,'popmenu presenta-menu '+classe);pop.popover='auto';pop.append(contenuto);dialog.append(pop);pop.showPopover();const b=pop.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(x,innerWidth-b.width-8))+'px';pop.style.top=Math.max(8,Math.min(y,innerHeight-b.height-8))+'px';pop.addEventListener('toggle',e=>{if(e.newState==='closed')pop.remove();});aperto=pop;return pop;}
  const typo=ZainoTipografia.crea({popup,contesto:()=>()=>dialog.open});
  /* ---- La griglia delle celle -------------------------------------------------
     Le celle una accanto all'altra come nella tabella vera, senza etichette «Riga · Colonna»: sopra
     ogni colonna e a sinistra di ogni riga c'è il suo NUMERO in un pallino, centrato. Il pallino
     sceglie tutta la riga o la colonna; trascinato la sposta, e da tastiera lo fa Alt + frecce. È la
     stessa griglia in ogni scheda (seconda revisione del 17 novembre: prima la forma stava in una
     miniatura a parte, nella sola scheda Tabella). */
  const inScelta=(i,j)=>!!scelta&&(scelta.asse==='tabella'||(scelta.asse==='riga'?scelta.i===i:scelta.asse==='colonna'&&scelta.i===j));
  // La riga o la colonna scelta col suo pallino (per i comandi della scheda Tabella), altrimenti null.
  const asseScelto=()=>scelta&&(scelta.asse==='riga'||scelta.asse==='colonna')?scelta:null;
  /* Ogni cella è un riquadro (`.note-tabella-cella`) che posa la sua casella di testo in alto, al
     centro o in basso: una <textarea> da sola non sa allinearsi in verticale, e «In basso» non si
     vedeva. Fondo e colore stanno sul riquadro E sulla casella, che cresce col suo testo. */
  const VALIGN={top:'flex-start',middle:'center',bottom:'flex-end'};
  const idNota=()=>o.fontBase(),fontNota=()=>M.CARATTERI[idNota()].css;
  function adatta(area){area.style.height='auto';area.style.height=area.scrollHeight+'px';}
  function aggiornaCelle(){const st=tab.style;
   for(const area of griglia.querySelectorAll('textarea')){const i=+area.dataset.riga,j=+area.dataset.colonna,box=area.parentElement,x=tab.cells?.[i]?.[j]||{},testa=!i&&tab.header;
    const fondo=x.background||(testa?st.headerBackground||st.background:st.background)||o.fondo||'var(--bg)',colore=x.color||(testa?st.headerColor||st.color:st.color)||o.colore||'var(--ink)';
    Object.assign(area.style,{fontFamily:x.font||(st.code?T.MONO:st.font||fontNota()),fontSize:(st.size||o.dimensione.base)+'px',fontWeight:st.weight||(st.bold?700:400),fontStyle:st.italic?'italic':'normal',textDecoration:st.underline?'underline':'none',lineHeight:st.lineHeight||1.4,paddingBlock:tab.heights?.[i]?'1mm':'',color:colore,background:fondo,textAlign:x.align||tab.aligns?.[j]||st.align||'left'});
    box.style.background=fondo;box.style.justifyContent=VALIGN[x.verticalAlign||st.verticalAlign||'top'];
    const scrive=SC.scrive({scelta,modifica},i,j);area.readOnly=!scrive;
    for(const [k,v] of [['attiva',scelta?.asse==='cella'&&scelta.i===i&&scelta.j===j],['scelta',inScelta(i,j)],['scrive',scrive]]){area.classList.toggle(k,v);box.classList.toggle(k,v);}
    adatta(area);}
   for(const p of griglia.querySelectorAll('.note-tabella-pallino'))p.setAttribute('aria-pressed',String(SC.acceso(scelta,p.dataset.asse,+p.dataset.i)));
   /* ⚠️ Un riquadro SOLO sopra la riga o la colonna scelta: prima ogni cella disegnava il suo bordo
      dentro, e fra due celle i bordi si sommavano o si interrompevano (tratti irregolari). */
   let cornice=griglia.querySelector('.note-tabella-selezione');if(!scelta||scelta.asse==='cella')cornice?.remove();
   else{if(!cornice){cornice=E('div',null,'note-tabella-selezione');cornice.setAttribute('aria-hidden','true');griglia.append(cornice);}
    const n=tab.rows.length,m=tab.rows[0].length;Object.assign(cornice.style,scelta.asse==='tabella'?{gridRow:'2 / span '+n,gridColumn:'2 / span '+m}:scelta.asse==='riga'?{gridRow:(scelta.i+2)+' / span 1',gridColumn:'2 / span '+m}:{gridRow:'2 / span '+n,gridColumn:(scelta.i+2)+' / span 1'});}
   // Le righe alte almeno quanto la loro altezza (in mm, come sul foglio).
   griglia.style.gridTemplateRows='auto '+tab.rows.map((_,i)=>tab.heights?.[i]?'minmax('+tab.heights[i]+'mm,auto)':'minmax(56px,auto)').join(' ');}
  /* Il pallino dell'ANGOLO sceglie tutta la tabella (richiesta dell'utente, 17 novembre 2026): è lo stesso
     pallino, senza numero, e non si trascina. Su ogni pallino il secondo clic spegne la scelta. */
  function pallino(asse,i){const b=E('button',asse==='tabella'?null:String(i+1),'note-tabella-pallino');b.type='button';b.dataset.asse=asse;if(asse!=='tabella')b.dataset.i=i;
   if(asse==='tabella'){b.setAttribute('aria-label','Tutta la tabella');b.title='Tutta la tabella · clic per sceglierla, ancora per lasciarla';b.onclick=()=>premi(asse);return b;}
   const nome=(asse==='riga'?'Riga ':'Colonna ')+(i+1);b.setAttribute('aria-label',nome);b.title=nome+' · clic per sceglierla tutta (ancora per lasciarla), trascina per spostarla (o Alt + frecce)';
   let trascinato=false;
   b.onclick=()=>{if(trascinato){trascinato=false;return;}premi(asse,i);};
   b.onkeydown=e=>{if(!e.altKey)return;const passo={riga:{ArrowUp:-1,ArrowDown:1},colonna:{ArrowLeft:-1,ArrowRight:1}}[asse][e.key];if(!passo)return;e.preventDefault();const n=asse==='riga'?tab.rows.length:tab.rows[0].length,a=Math.max(0,Math.min(n-1,i+passo));sposta(asse,i,a);};
   b.onpointerdown=e=>{if(e.button!==0)return;const x0=e.clientX,y0=e.clientY;let a=i,mosso=false;b.setPointerCapture(e.pointerId);
    const fasce=()=>[...griglia.querySelectorAll('.note-tabella-pallino[data-asse="'+asse+'"]')].map(p=>{const q=p.getBoundingClientRect();return asse==='riga'?[q.top,q.bottom]:[q.left,q.right];});
    b.onpointermove=m=>{if(!mosso&&Math.hypot(m.clientX-x0,m.clientY-y0)<5)return;mosso=true;a=T.posa(fasce(),asse==='riga'?m.clientY:m.clientX);griglia.querySelectorAll('.bersaglio').forEach(p=>p.classList.remove('bersaglio'));griglia.querySelector('.note-tabella-pallino[data-asse="'+asse+'"][data-i="'+a+'"]')?.classList.add('bersaglio');griglia.classList.add('trascina');};
    b.onpointerup=()=>{b.onpointermove=b.onpointerup=null;griglia.classList.remove('trascina');if(mosso){trascinato=true;sposta(asse,i,a);}};};
   return b;}
  function disegna(){const n=tab.rows.length,m=tab.rows[0].length;griglia.replaceChildren();
   griglia.style.gridTemplateColumns='var(--tab-pallino) '+(tab.widths?tab.widths.map(w=>'minmax(80px,'+w+'fr)').join(' '):'repeat('+m+',minmax(100px,1fr))');
   const posa=(el,riga,col,rs=1,cs=1)=>{el.style.gridRow=riga+' / span '+rs;el.style.gridColumn=col+' / span '+cs;return el;};
   griglia.append(posa(pallino('tabella'),1,1));for(let j=0;j<m;j++)griglia.append(posa(pallino('colonna',j),1,j+2));
   tab.rows.forEach((row,i)=>{griglia.append(posa(pallino('riga',i),i+2,1));row.forEach((v,j)=>{
    // Una cella coperta da un'unione non si disegna: l'ancora occupa i suoi posti.
    const u=T.unioneDi(tab,i,j);if(u&&(u[0]!==i||u[1]!==j))return;
    const box=posa(E('div',null,'note-tabella-cella'),i+2,j+2,u?u[2]:1,u?u[3]:1),area=E('textarea');area.rows=1;area.value=v;area.dataset.riga=i;area.dataset.colonna=j;area.title=aiuto;area.setAttribute('aria-label','Riga '+(i+1)+' · Colonna '+(j+1));if(o.limiti.cella)area.maxLength=o.limiti.cella;
    area.oninput=()=>{tab.rows[i][j]=area.value;adatta(area);};
    /* Un clic (o Tab) SCEGLIE la cella, senza aprirla: la casella resta in sola lettura. Il DOPPIO clic (o
       Invio, o F2) la apre per scrivere; Esc o un clic fuori la richiudono (richiesta dell'utente del 17
       novembre 2026). La logica degli stati è AppuntiTabelleScelta, provata in Node. */
    const tocca=()=>{const prima=JSON.stringify({scelta,modifica}),st=SC.tocca({scelta,modifica},i,j);r=i;c=j;attivo=area;scelta=st.scelta;modifica=st.modifica;if(JSON.stringify(st)!==prima){aggiornaCelle();mostra();}};
    const apri=()=>{const st=SC.apri(i,j);r=i;c=j;attivo=area;scelta=st.scelta;modifica=st.modifica;aggiornaCelle();mostra();area.focus();const n=area.value.length;area.setSelectionRange(n,n);};
    /* ⚠️ Col mouse sceglie il pointerdown; il FUOCO sceglie solo se arriva dalla tastiera (Tab). Chiudendosi, un
       menu o la tavolozza rimettono il fuoco a chi l'aveva prima — spesso una casella — e quel fuoco la
       sceglieva, cambiando la scelta mentre il comando del menu la usava (l'allineamento di una riga finiva su
       una cella sola, visto in prova-appunti-tabelle). */
    area.onfocus=()=>{if(tastiera)tocca();};area.onpointerdown=e=>{if(e.button===0&&!SC.scrive({scelta,modifica},i,j))tocca();};
    area.ondblclick=e=>{if(SC.scrive({scelta,modifica},i,j))return;e.preventDefault();apri();};
    area.onkeydown=e=>{if((e.key==='Enter'||e.key==='F2')&&!SC.scrive({scelta,modifica},i,j)){e.preventDefault();apri();}};
    area.onblur=()=>{if(SC.scrive({scelta,modifica},i,j)){modifica=null;aggiornaCelle();}};
    box.onclick=e=>{if(e.target===box)area.focus();};box.ondblclick=e=>{if(e.target===box)apri();};box.append(area);griglia.append(box);});});
   aggiornaCelle();attivo=griglia.querySelector('textarea[data-riga="'+r+'"][data-colonna="'+c+'"]');}
  let ridisegnaTratto=null;
  /* ⚠️ Un testo più grande (dimensione o interlinea) può non stare più in una riga alta a mano: la riga
     si alza al suo minimo (AppuntiTabelle.alzaAltezze) e il dialogo dice quale (prova a mano del 18
     novembre: prima l'anteprima restava com'era e il testo toccava il filo della griglia). */
  function cambia(k,v){tab.style[k]=v;
   if((k==='size'||k==='lineHeight')&&tab.heights){try{const {tabella,alzate}=T.alzaAltezze(tab);if(alzate.length){tab=tabella;const n=alzate.length>1;errore.textContent=(n?'Righe ':'Riga ')+alzate.map(i=>i+1).join(', ')+(n?' alzate':' alzata')+' a '+virgola(A.minimo(T.altezzaMinima(tab)))+' '+A.unita+': col testo più grande non ci stava'+(n?'no':'')+'.';}}catch(e){errore.textContent=e.message;}}
   aggiornaCelle();ridisegnaTratto?.();}
  /* ---- I campi con l'unità DENTRO (sesta tornata; rifatti dopo la settima prova a mano) ---------
     Il campo è il campo numerico dell'app, quello di «Dimensione»: lo stesso <input type=number> figlio
     diretto di .presenta-campo, con le sue freccine NATIVE (al passaggio e col fuoco, come lì). L'unità
     è un sovrimpresso che non si clicca: una copia invisibile del numero la spinge subito dopo le cifre.
     ⚠️ Prima: un riquadro e due frecce disegnati a mano — un secondo disegno per lo stesso gesto, e le
     frecce sporgevano sul bottone accanto. */
  function conUnita(lab,input,unita){const sopra=E('span',null,'note-tabella-sovrimpresso'),specchio=E('span',null,'note-tabella-specchio');sopra.setAttribute('aria-hidden','true');sopra.append(specchio,E('span',unita,'note-tabella-unita'));
   const posa=()=>{const st=getComputedStyle(input);sopra.style.font=st.font;sopra.style.letterSpacing=st.letterSpacing;sopra.style.paddingLeft=(parseFloat(st.paddingLeft)+parseFloat(st.borderLeftWidth))+'px';sopra.style.height=input.offsetHeight+'px';specchio.textContent=input.value||input.placeholder||'';};
   input.addEventListener('input',posa);lab.classList.add('note-tabella-valore');lab.append(input,sopra);requestAnimationFrame(posa);return lab;}
  /* Righe e colonne si aggiungono, tolgono e spostano dalla riga o colonna SCELTA nel menu
     «Tabella» (`scelta`); quella nuova, o spostata, resta scelta e diventa la cella attiva. Le
     operazioni di forma stanno nel modulo: colori, larghezze e altezze seguono righe e colonne. */
  function scegli(asse,i){scelta={asse,i};modifica=null;if(asse==='riga')r=i;else c=i;aggiornaCelle();mostra();}
  // Il clic su un pallino: lo sceglie, o spegne la scelta se era già lui.
  function premi(asse,i){scelta=SC.pallino(scelta,asse,i);modifica=null;if(scelta?.asse==='riga')r=i;if(scelta?.asse==='colonna')c=i;aggiornaCelle();mostra();}
  function aggiungi(asse,dopo){const i=scelta.i+(dopo?1:0),massimo=asse==='riga'?o.limiti.righe:o.limiti.colonne,quante=asse==='riga'?tab.rows.length:tab.rows[0].length;
   if(massimo&&quante>=massimo){errore.textContent='Una tabella '+o.limiti.dove+' ha al massimo '+massimo+(asse==='riga'?' righe.':' colonne.');return;}
   if(!cambiaTabella(t=>asse==='riga'?T.inserisciRiga(t,i):T.inserisciColonna(t,i)))return;disegna();scegli(asse,i);}
  function elimina(asse){const i=scelta.i;if((asse==='riga'?tab.rows.length:tab.rows[0].length)<=1){errore.textContent='Una tabella ha almeno una '+asse+'.';return;}
   const pieni=asse==='riga'?tab.rows[i].some(Boolean):tab.rows.some(row=>row[i]);if(pieni&&!confirm('Eliminare la '+asse+' '+(i+1)+' e il suo contenuto?'))return;
   if(!cambiaTabella(t=>asse==='riga'?T.eliminaRiga(t,i):T.eliminaColonna(t,i)))return;disegna();scegli(asse,Math.max(0,i-1));}
  function sposta(asse,da,a){if(da===a)return;if(!cambiaTabella(t=>asse==='riga'?T.spostaRiga(t,da,a):T.spostaColonna(t,da,a)))return;disegna();scegli(asse,a);griglia.querySelector('.note-tabella-pallino[data-asse="'+asse+'"][data-i="'+a+'"]')?.focus();}
  function campo(nome,key,{tipo='number',base,min,max,step,scelte,classe='',unita,aria=nome}={}){if(tipo==='color'){const lab=E('label',null,'presenta-campo'),b=bottone('',()=>ZainoPalette.apri({ancora:b,nome:aria,valore:b.value,valido:()=>dialog.open&&o.valido(),onSelect:v=>{cambia(key,v);ZainoPalette.campione(b,v);}}));b.classList.add('zaino-colore');b.setAttribute('aria-label',aria);b.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(b,tab.style[key]??base);lab.append(E('span',nome),b);return lab;}const lab=E('label',null,'presenta-campo '+classe),input=E(scelte?'select':'input');input.setAttribute('aria-label',aria);if(scelte)for(const o of ZainoMenu.opzioni(scelte.map(x=>x[0]),tab.style[key]??base,v=>scelte.find(x=>x[0]===v)?.[1]??String(v).replace('.',','))){const voce=new Option(o.testo,o.valore);voce.disabled=!!o.spenta;input.append(voce);}else{input.type=tipo;if(min!=null)input.min=min;if(max!=null)input.max=max;if(step)input.step=step;}input.value=tab.style[key]??base;input.onchange=()=>{const v=tipo==='number'&&!scelte?+input.value:scelte&&typeof base==='number'?+input.value:input.value;if(tipo==='number'&&!scelte&&!input.checkValidity()){input.reportValidity();return;}cambia(key,v);};lab.append(E('span',nome));if(unita)conUnita(lab,input,unita);else lab.append(input);return lab;}
  /* ⚠️ Un peso che il font nuovo non disegna si toglie DICENDOLO (prima spariva in silenzio): la
     tabella torna al nero o al regolare, secondo che fosse in grassetto, e il dialogo lo scrive. */
  function cambiaFont(id){const peso=tab.style.weight;if(peso==null||PresentaTesto.pesi(id).includes(peso))return;delete tab.style.weight;
   const resta=tab.style.bold?700:400;errore.textContent='«'+M.CARATTERI[id].nome+'» non ha il peso '+typo.nomePeso(peso)+': il testo passa a '+typo.nomePeso(resta)+(PresentaTesto.pesi(id).includes(resta)?'.':', che questo font non disegna.');}
  /* La scheda Testo: UN blocco, senza titoletto (richiesta dell'utente del 17 novembre 2026: via «Tutta la
     tabella» e via il secondo campo del font, quello della cella). Il Font segue la SCELTA — una cella, una
     riga, una colonna, tutta la tabella (AppuntiTabelle.fontCelle) — e così gli allineamenti; peso,
     dimensione, G/C/S, codice e interlinea restano di tutta la tabella. «Applica a» chiude la riga. */
  function testo(){const blocco=E('div',null,'note-tabella-cella-attiva'),box=E('div',null,'presenta-tipografia'),celle=SC.tutta(scelta)?null:posizioni();
   const idDi=css=>Object.keys(M.CARATTERI).find(k=>M.CARATTERI[k].css===css||M.CARATTERI[k].nome===css),fontTabella=idDi(tab.style.font)||idNota(),fontId=celle?idDi(T.fontVisto(tab,...celle[0]).font)||fontTabella:fontTabella;
   box.append(typo.sceltaCarattere('Font',fontId,id=>{if(!cambiaTabella(t=>T.fontCelle(t,celle,M.CARATTERI[id].css)))return;if(!celle)cambiaFont(id);aggiornaCelle();mostra();}),typo.sceltaPeso('Peso',fontTabella,tab.style.weight||(tab.style.bold?700:400),v=>{cambia('weight',v);tab.style.bold=v>=600;mostra();}),campo('Dimensione','size',{base:o.dimensione.base,min:o.dimensione.min,max:o.dimensione.max,classe:'presenta-dimensione',unita:'px'}));
   const formati=E('div',null,'tbar presenta-bar presenta-formati');
   /* «Codice» (<>) dopo «S»: la tabella intera a spaziatura fissa. ⚠️ Il blocco «Nel testo della
      cella» (Grassetto, Corsivo, Codice sulla parte scelta del testo) è andato via (prova a mano del
      18 novembre): ripeteva questi bottoni con un altro effetto. Il Markdown nelle celle resta. */
   for(const [k,n,l]of [['bold','Grassetto','G'],['italic','Corsivo','C'],['underline','Sottolineato','S'],['code','Codice','<>']].filter(x=>x[0]!=='code'||sa('codice'))){const b=bottone(l,()=>{cambia(k,!tab.style[k]);if(k==='bold')delete tab.style.weight;mostra();});b.title=n+' · intera tabella';b.setAttribute('aria-label',n);b.dataset.formato=k;b.setAttribute('aria-pressed',String(!!tab.style[k]));formati.append(b);}
   box.append(formati,campo('Interlinea','lineHeight',{base:1.4,scelte:[[1,'Compatta · 1'],[1.15,'Stretta · 1,15'],[1.4,'Normale · 1,4'],[1.6,'Ampia · 1,6'],[2,'Doppia · 2']],classe:'presenta-interlinea'}),allineamenti(),applicaA());
   blocco.append(box);opzioni.append(blocco);
  }
  /* Colori, allineamenti e larghezze (tabelle versione 2): la logica è in AppuntiTabelle
     (coloraCelle, estendiCella, coloriATutta, coloreScelto, allineaColonna, impostaLarghezza,
     colonneUguali), qui resta il cablaggio. ⚠️ Ogni comando parte dalla CELLA ATTIVA: un solo
     «Testo» e un solo «Sfondo», e i bottoni «Uguale a…» li portano a riga, colonna o tabella.
     Prima c'erano due «Testo» (della tabella e della cella) e «Sfondo» accanto a «Fondo». */
  function cambiaTabella(fn){try{tab=fn(tab);errore.textContent='';}catch(e){errore.textContent=e.message;return false;}return true;}
  function rifai(fn){if(cambiaTabella(fn)){aggiornaCelle();mostra();}}
  const testa=()=>r===0&&tab.header;
  /* ⚠️ Con una riga o colonna SCELTA (il suo numero) colori, allineamenti e misure valgono subito per tutta
     la scelta: prima cambiava la sola cella attiva, e il resto solo premendo «Applica a». */
  const posizioni=()=>SC.posizioni(tab.rows,scelta);
  // Il titoletto della scheda Tabella: la riga o la colonna scelta, altrimenti la cella da cui partono le misure.
  const dove=()=>{const x=asseScelto();return E('strong',x?(x.asse==='riga'?'Riga '+(x.i+1):'Colonna '+(x.i+1))+' · tutte le sue celle':testa()?'Intestazione · colonna '+(c+1):'Cella attiva · riga '+(r+1)+', colonna '+(c+1));};
  /* «Applica a»: lo stesso blocco nelle schede Tabella e Colore, col titoletto
     sopra e i bottoni sotto, allineati ai campi come gli altri controlli del dialogo. */
  /* ⚠️ Nella STESSA riga dei campi, a destra, non sotto (prova a mano del 18 novembre): il titoletto
     sta all'altezza delle etichette, i bottoni all'altezza dei campi. */
  function gruppo(titolo,...figli){const box=E('div',null,'note-tabella-applica'),riga=E('div',null,'note-tabella-applica-bottoni');riga.append(...figli);box.append(E('span',titolo,'note-tabella-titoletto'),riga);return box;}
  /* «Applica a»: UN bottone col quadrato in quattro quarti al posto dei bottoni a parola (richiesta dell'utente
     del 17 novembre 2026). Mostra dove agiscono i comandi — cella, riga, colonna, tutta la tabella — e la sua
     barra lo cambia, a partire dall'ultima cella toccata: è la stessa scelta dei pallini, vista da qui. Il
     componente è il bottone-menu a icone di ZainoTipografia (quello degli allineamenti); le icone e gli
     stati sono AppuntiTabelleScelta. */
  function applicaA(){return gruppo('Applica a',typo.sceltaIcone('Applica a',SC.ambito(scelta),SC.AMBITI.map(a=>[a,SC.NOMI[a]]),SC.icona,a=>{scelta=SC.daAmbito(a,r,c);modifica=null;aggiornaCelle();mostra();}));}
  /* Lo sfondo porta con sé il testo che ci si legge sopra (AppuntiTabelle.sfondoCelle): bianco sul
     fondo scuro, e via di nuovo sul fondo chiaro o «senza colore». Il testo scelto a mano resta. */
  /* Tutta la tabella, o la riga d'intestazione scelta col suo pallino: il colore va nello stile (AppuntiTabelle.coloraZona),
     e una tabella tutta di un colore resta versione 1. Una cella, una riga del corpo, una colonna: nelle celle. */
  const zona=()=>SC.tutta(scelta)?'tutta':scelta.asse==='riga'&&scelta.i===0&&tab.header?'intestazione':null;
  function coloraAttiva(key,v){rifai(t=>T.coloraZona(t,zona(),posizioni(),key,v));}
  /* Il campione mostra il colore che la cella HA (suo o ereditato dalla tabella); nella
     tavolozza il primo campione è «Senza colore», che toglie quello della cella. */
  // Il campione mostra il colore della prima cella della scelta (con tutta la tabella, la prima del corpo).
  function coloreCella(nome,key){const [i0,j0]=SC.tutta(scelta)&&tab.header&&tab.rows.length>1?[1,0]:posizioni()[0];const lab=E('label',null,'presenta-campo'),b=bottone('',()=>ZainoPalette.apri({ancora:b,nome:nome+' della cella',valore:b.value,nessuno:'Senza colore',valido:()=>dialog.open&&o.valido(),onSelect:v=>{try{coloraAttiva(key,T.coloreScelto(v));}catch(e){errore.textContent=e.message;}}}));
   b.classList.add('zaino-colore');b.setAttribute('aria-label',nome+' della cella');b.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(b,T.coloriVisti(tab,i0,j0)[key]||'none');
   if(b.value==='none')b.querySelector('span').textContent='Senza colore';lab.append(E('span',nome),b);return lab;}
  // Un blocco di comandi su una riga, senza titoletto (come la scheda Testo).
  function cellaAttiva(...comandi){const box=E('div',null,'note-tabella-cella-attiva'),riga=E('div',null,'presenta-tipografia');riga.append(...comandi);box.append(riga);return box;}
  function colore(){
   /* Dove i colori delle singole celle non si conservano (PRESENTA) resta il colore del testo di tutta la tabella. */
   if(!sa('coloreCelle')){const tutta=E('div',null,'note-tabella-cella-attiva'),riga=E('div',null,'presenta-tipografia');riga.append(campo('Testo','color',{tipo:'color',base:o.colore||'#111111',aria:'Colore del testo'}));tutta.append(E('strong','Tutta la tabella'),riga);opzioni.append(tutta);return;}
   const box=cellaAttiva(coloreCella('Testo','color'),coloreCella('Sfondo','background'),applicaA());
   opzioni.append(box);}
  /* ---- Gli allineamenti: TUTTI nella scheda Testo (prova a mano del 17 novembre) -------------
     ⚠️ Prima stavano in tre posti (Testo per la tabella, Allineamenti per la cella, «Allinea
     colonna» nella scheda Tabella) e si contraddicevano: uno nascondeva l'altro. Ora un blocco
     solo, che vale per TUTTA la tabella e toglie gli allineamenti propri di colonne e celle
     (AppuntiTabelle.allineaTutta); per una riga o una colonna sola si sceglie il suo numero. */
  const VERT={top:'start',middle:'center',bottom:'end'},DAVERT={start:'top',center:'middle',end:'bottom'};
  function allinea(k,v){rifai(t=>!sola()?T.allineaTutta(t,k,v):scelta.asse==='colonna'&&k==='align'?T.allineaColonna(t,scelta.i,v):T.coloraCelle(t,posizioni(),{[k]:v}));}
  /* Dove la destinazione non tiene gli allineamenti di righe e colonne (PRESENTA), l'allineamento è
     sempre quello di tutta la tabella, anche con un numero scelto. */
  const sola=()=>!SC.tutta(scelta)&&sa('allineamentoCelle');
  function allineamenti(){const [i,j]=posizioni()[0],visto=sola()?T.allineamentoVisto(tab,i,j):{align:tab.style.align||'left',verticalAlign:tab.style.verticalAlign||'top'};
   const box=gruppo('Allineamento',typo.sceltaAllineamento('Allineamento del testo',visto.align,false,v=>allinea('align',v)),...(sa('verticale')?[typo.sceltaAllineamento('Posizione nella cella',VERT[visto.verticalAlign],true,v=>allinea('verticalAlign',DAVERT[v]))]:[]));
   box.classList.add('note-tabella-allineamenti');return box;}
  /* ---- La scheda «Tabella» ---------------------------------------------------
     Un blocco solo. Altezza (mm) e larghezza (%) si applicano MENTRE si scrivono, alla riga e alla
     colonna della cella attiva (o della scelta), e la griglia le mostra subito; «Applica a» le porta
     a tutte le righe e a tutte le colonne. Con una riga o colonna scelta, nello stesso blocco:
     nuova prima, nuova dopo, elimina, fondi o separa (l'allineamento sta nella scheda Testo). */
  function numero(nome,unita,sigla,valore,{min,max,step,segnaposto},fa){const lab=E('label',null,'presenta-campo note-tabella-misura'),input=E('input');input.type='number';input.min=min;input.max=max;input.step=step;if(segnaposto)input.placeholder=segnaposto;input.value=valore??'';input.setAttribute('aria-label',nome+' in '+unita);
   /* Dal vivo, senza ridisegnare la scheda: il campo non perde il fuoco mentre si scrive. ⚠️ Un valore
      fuori misura non si ignora in silenzio (prima: `checkValidity` e via): lo dice il modello, nel
      riquadro dei messaggi, e il campo si borda di rosso finché non torna valido. */
   input.oninput=()=>{const ok=fa(input.value===''?null:+input.value);input.setAttribute('aria-invalid',String(ok===false));};
   lab.append(E('span',nome));conUnita(lab,input,sigla);return {lab,input};}
  function forme(){const n=tab.rows[0].length,x=asseScelto(),riga=x?.asse==='riga'?x.i:r,col=x?.asse==='colonna'?x.i:c,box=E('div',null,'note-tabella-cella-attiva');
   // L'altezza parte dal minimo della tabella: una riga di testo più 1 mm sopra e 1 sotto.
   /* ⚠️ Ciò che non va si dice nell'unità del campo (AppuntiTabelle.altezzaRifiutata), prima di chiedere al
      modello, che parla sempre in millimetri. */
   const alt=numero('Altezza',A.nome,A.unita,tab.heights?.[riga]==null?null:A.mostra(tab.heights[riga]),{min:A.minimo(T.altezzaMinima({...tab,style:{size:o.dimensione.base,...tab.style}})),max:A.massimo(150),step:A.passo,segnaposto:'auto'},v=>{const no=T.altezzaRifiutata(tab,v,A,o.dimensione.base);if(no){errore.textContent=no;return false;}const ok=cambiaTabella(t=>T.altezzaRiga(t,riga,v==null?null:A.conserva(v)));if(ok)aggiornaCelle();return ok;});
   const larg=numero('Larghezza','percentuale','%',Math.round(tab.widths?.[col]??100/n),{min:5,max:95,step:1},v=>{if(v==null)return true;const ok=cambiaTabella(t=>T.impostaLarghezza(t,col,v));if(ok)disegna();return ok;});
   if(n<2){larg.input.disabled=true;larg.lab.title='Con una colonna sola la larghezza è tutta la tabella.';}
   const campi=E('div',null,'presenta-tipografia');if(sa('misure'))campi.append(alt.lab,larg.lab);
   const righe=bottone('tutte le righe',()=>{const v=alt.input.value===''?null:+alt.input.value,no=T.altezzaRifiutata(tab,v,A,o.dimensione.base);if(no){errore.textContent=no;return;}rifai(t=>T.altezzaRighe(t,v==null?null:A.conserva(v)));}),colonne=bottone('tutte le colonne',()=>{if(cambiaTabella(t=>T.colonneUguali(t))){disegna();mostra();}});
   righe.title='L’altezza scritta a tutte le righe (vuota: automatiche)';colonne.title='Colonne tutte uguali';righe.setAttribute('aria-label','Applica a tutte le righe');colonne.setAttribute('aria-label','Applica a tutte le colonne');colonne.disabled=n<2;
   if(sa('misure'))campi.append(gruppo('Applica a',righe,colonne));box.append(dove(),campi);
   const u=T.unioneDi(tab,r,c);
   if(x){const {asse,i}=x,comandi=E('div',null,'note-tabella-applica-bottoni'),tutta=asse==='riga'?[i,0,1,n]:[0,i,tab.rows.length,1],fusa=T.unioneDi(tab,tutta[0],tutta[1]),gia=fusa&&fusa.join()===tutta.join();
    comandi.append(bottone('Nuova prima',()=>aggiungi(asse,false)),bottone('Nuova dopo',()=>aggiungi(asse,true)),bottone('Elimina',()=>elimina(asse)),...(!sa('unioni')?[]:[
     gia?bottone('Separa',()=>{if(cambiaTabella(t=>T.separa(t,tutta[0],tutta[1]))){disegna();mostra();}}):bottone('Fondi',()=>{if(cambiaTabella(t=>T.unisci(t,tutta[0],tutta[1],tutta[0]+tutta[2]-1,tutta[1]+tutta[3]-1))){r=tutta[0];c=tutta[1];disegna();mostra();}})]));
    for(const b of comandi.children)b.title=b.textContent+' · '+(asse==='riga'?'riga ':'colonna ')+(i+1);
    campi.append(gruppo(asse==='riga'?'Riga':'Colonna',...comandi.children));
    }
   else if(u&&sa('unioni')){const sep=bottone('Separa',()=>{if(cambiaTabella(t=>T.separa(t,r,c))){disegna();mostra();}});sep.title='Questa cella torna celle singole';campi.append(gruppo('Celle unite',sep));}
   else box.append(E('p','Tocca il numero di una riga o di una colonna per aggiungerne una prima o dopo, toglierla, '+(sa('unioni')?'fonderla ':'')+'o spostarla (trascinando il numero, o con Alt + frecce).','note-tabella-nota'));
   opzioni.append(box);}
  /* ---- Il tratto dei bordi: un menu a bolla con le anteprime (prova a mano del 18 novembre) ----
     Prima era una tendina di parole. Ogni voce disegna la sua linea con lo spessore e il colore della
     tabella (AppuntiTabelle.linea: lo stesso disegno della tabella vera); sotto, la distanza fra
     tratti e puntini, che il continuo non ha (vuota: quella del browser). Il menu resta aperto:
     si sceglie il tratto, poi la distanza, e le anteprime cambiano mentre si scrive. */
  const TRATTI=[['solid','Continuo'],['dashed','Tratteggiato'],['dotted','Puntinato']];
  function sceltaTratto(){const lab=E('div',null,'presenta-campo presenta-carattere note-tabella-tratto'),bt=bottone('',()=>{
    const lista=E('div',null,'note-tabella-tratti');lista.setAttribute('role','menu');lista.setAttribute('aria-label','Tratto');
    const voci=TRATTI.map(([v,nome])=>{const b=bottone('',()=>{cambia('borderStyle',v);disegnaMenu();});b.setAttribute('role','menuitemradio');b.setAttribute('aria-label','Tratto · '+nome);b.dataset.tratto=v;b.append(E('span',null,'note-tabella-linea'),E('span',nome));return b;});
    function disegnaMenu(){const st=tab.style.borderStyle||'solid';for(const b of voci){b.setAttribute('aria-checked',String(b.dataset.tratto===st));b.firstChild.style.cssText=T.linea({...tab.style,borderStyle:b.dataset.tratto});}ridisegnaTratto?.();}
    lista.addEventListener('keydown',e=>{const i=voci.indexOf(document.activeElement),passo={ArrowDown:1,ArrowUp:-1}[e.key];if(i<0||!passo)return;e.preventDefault();voci[(i+passo+voci.length)%voci.length].focus();});
    lista.append(...voci);disegnaMenu();
    const q=bt.getBoundingClientRect(),pop=popup('note-tabella-menu-tratto',lista,q.left,q.bottom+4);bt.setAttribute('aria-expanded','true');
    pop.addEventListener('toggle',e=>{if(e.newState==='closed'){bt.setAttribute('aria-expanded','false');if(bt.isConnected)bt.focus({preventScroll:true});}});
    lista.querySelector('[aria-checked=true]')?.focus();});
   function disegnaBottone(){const st=tab.style.borderStyle||'solid',l=E('span',null,'note-tabella-linea');l.style.cssText=T.linea(tab.style);bt.replaceChildren(l);bt.title='Tratto · '+TRATTI.find(x=>x[0]===st)[1]+(st!=='solid'&&tab.style.borderGap?' · distanza '+tab.style.borderGap+' px':'');}
   bt.setAttribute('aria-label','Tratto');bt.setAttribute('aria-haspopup','menu');bt.setAttribute('aria-expanded','false');disegnaBottone();ridisegnaTratto=()=>bt.isConnected&&disegnaBottone();lab.append(E('span','Tratto'),bt);return lab;}
  /* La distanza fra i tratti, sulla riga dei bordi PRIMA dello spessore (prova a mano del 18
     novembre: stava nella bolla del tratto). Col tratto continuo è spenta: più chiara del 40%, e non
     si clicca. Vuota («auto»): la distanza decisa dal browser. */
  function distanza(){const lab=E('label',null,'presenta-campo note-tabella-misura note-tabella-distanza'),input=E('input');input.type='number';input.min=1;input.max=20;input.step=1;input.placeholder='auto';input.setAttribute('aria-label','Distanza fra i tratti in pixel');input.value=tab.style.borderGap??'';
   input.oninput=()=>{const ok=input.value===''||input.checkValidity();input.setAttribute('aria-invalid',String(!ok));if(!ok){errore.textContent='La distanza fra i tratti va da 1 a 20 px.';return;}errore.textContent='';if(input.value==='')delete tab.style.borderGap;else tab.style.borderGap=+input.value;ridisegnaTratto?.();};
   lab.append(E('span','Distanza'));conUnita(lab,input,'px');
   const stato=()=>{const spento=(tab.style.borderStyle||'solid')==='solid';input.disabled=spento;lab.classList.toggle('disattivo',spento);lab.setAttribute('aria-disabled',String(spento));lab.title=spento?'Il tratto continuo non ha distanza':'Vuota: la distanza decisa dal browser';};stato();return {lab,stato};}
  function mostra(){opzioni.replaceChildren();ridisegnaTratto=null;for(const b of sezioni.children)b.setAttribute('aria-selected',String(b.dataset.sezione===sezione));
   if(sezione==='tabella')forme();
   if(sezione==='testo')testo();
   // «Colore» e non «Colore dei bordi» (prova a mano del 18 novembre): il nome accessibile resta intero.
   if(sezione==='bordi'){const box=E('div',null,'presenta-tipografia'),tratto=sceltaTratto(),d=distanza(),bottoneTratto=ridisegnaTratto;ridisegnaTratto=()=>{bottoneTratto?.();d.stato();};
    box.append(campo('Bordi','borderMode',{base:'rows',scelte:[['rows','Righe'],['grid','Griglia'],['none','Nessuno']]}),tratto,d.lab,campo('Spessore','borderWidth',{base:1,min:0,max:6,step:.5,unita:'px',classe:'note-tabella-misura note-tabella-spessore'}),campo('Colore','borderColor',{tipo:'color',base:'#999999',aria:'Colore dei bordi'}));opzioni.append(box);}
   if(sezione==='colore')colore();
  }
  const stile=bottone('Stile',()=>{const lista=E('div',null,'note-tabella-stili');for(const tema of Object.values(M.STILI)){const b=bottone(tema.nome,()=>{tab=T.daTema(tab,tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento));aperto.hidePopover();disegna();mostra();}),sample=E('div',null,'note-tabella-sample');sample.innerHTML=T.html(T.daTema({version:1,header:true,rows:[['A','B'],['1','2'],['3','4']]},tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento)));b.setAttribute('aria-label',tema.nome);b.prepend(sample);lista.append(b);}const b=stile.getBoundingClientRect();popup('note-tabella-presets',lista,b.left,b.bottom+4);});stile.setAttribute('aria-haspopup','menu');stile.classList.add('apre-menu');
  // La barra: il titolo e «Stile» (l'aspetto di tutta la tabella). Aggiungere, togliere e spostare righe e colonne sta nel menu «Tabella».
  /* Annulla e Applica sono di SOLA ICONA (x e spunta), nella barra del titolo a destra: la veste delle finestre
     Squig e Drawably (richiesta dell'utente del 17 novembre 2026). Il nome sta in aria-label e nel tooltip; il
     verde al passaggio lo dà .tbtn:hover. Prima stavano in un piede, a parola. */
  const icona=(nome,simbolo,fn)=>{const b=bottone('',fn);UiIcone.imposta(b,simbolo,nome);b.setAttribute('aria-label',nome);return b;};
  const applica=icona('Applica','check',()=>{try{o.applica(tab);dialog.close();}catch(e){errore.textContent=e.message;}});
  bar.append(E('strong','Tabella'));if(sa('stile'))bar.append(stile);bar.append(E('span',null,'tbspazio'),icona('Annulla','x',()=>dialog.close()),applica);
  sezioni.setAttribute('role','tablist');for(const [id,n]of [['tabella','Tabella'],['testo','Testo'],['bordi','Bordi'],['colore','Colore']].filter(([id])=>id==='bordi'?sa('bordi'):id==='colore'?sa('coloreCelle')||sa('coloreTesto'):true)){const b=bottone(n,()=>{sezione=id;mostra();});b.dataset.sezione=id;b.setAttribute('role','tab');sezioni.append(b);}
  const header=E('label',null,'note-tabella-intestazione'),check=E('input');check.type='checkbox';check.checked=tab.header;check.onchange=()=>{tab.header=check.checked;aggiornaCelle();};header.append(check,E('span','Prima riga di intestazione'));opzioni.id='noteTabellaOpzioni';opzioni.setAttribute('role','tabpanel');
  dialog.setAttribute('aria-label',o.nome);dialog.append(bar,sezioni,opzioni,...(sa('intestazione')?[header]:[]),griglia,errore);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  /* Esc a strati (AppuntiTabelleScelta.esc): chi scrive in una cella smette, poi la scelta si spegne, e solo
     quando non c'è niente da togliere Esc chiude il dialogo. Un menu o una tavolozza aperti se lo prendono
     loro. ⚠️ Il `cancel` del dialogo arriva DOPO il keydown: lo si ferma con la stessa decisione. */
  dialog.addEventListener('keydown',e=>{if(e.key!=='Escape'||dialog.querySelector(':popover-open'))return;const st=SC.esc({scelta,modifica});if(!st.consumato)return;
   e.preventDefault();e.stopPropagation();escPreso=true;setTimeout(()=>{escPreso=false;});scelta=st.scelta;modifica=st.modifica;aggiornaCelle();mostra();},true);
  dialog.addEventListener('cancel',e=>{if(escPreso)e.preventDefault();});
  /* Un clic fuori dalla cella aperta la richiude anche quando la finestra non ha il fuoco del sistema: lì il
     `blur` della casella non arriva (document.hasFocus() falso), e la cella restava aperta. */
  // Solo Tab porta il fuoco su una casella per sceglierla: Invio o Spazio in un menu che si chiude non contano.
  dialog.addEventListener('keydown',e=>{tastiera=e.key==='Tab';},true);
  dialog.addEventListener('pointerdown',e=>{tastiera=false;if(modifica&&!e.target.closest?.('.note-tabella-cella.scrive')){modifica=null;aggiornaCelle();}},true);document.body.append(dialog);disegna();mostra();dialog.showModal();
  /* ⚠️ Le celle si misurano ADESSO, a dialogo aperto: `disegna` le ha misurate quando il dialogo era ancora
     chiuso (altezza zero). Prima ci pensava solo l'evento di fuoco della prima cella, che una finestra senza
     il fuoco del sistema non riceve: lì il testo restava tagliato in caselle alte 12 px (misurato). */
  /* All'apertura nessuna cella è scelta: il fuoco va al primo pallino, non a una casella (che col fuoco si
     sceglierebbe). */
  aggiornaCelle();griglia.querySelector('.note-tabella-pallino').focus();return dialog;
 }
 function incolla(e){
  const s=noteStatoDaNodo(e.target);if(!s?.cur||!s.mde||e.target.closest('.editor-toolbar'))return;
  const testo=e.clipboardData?.getData('text/plain')||'';if(!testo.startsWith('```zaino-tabella\n'))return;
  e.preventDefault();e.stopPropagation();try{const t=T.leggi(testo.split('\n'));if(!t||t.fine!==testo.trim().split('\n').length-1)throw Error('Tabella copiata non valida.');mdbChiudi(true,s);s.mde.codemirror.replaceSelection('\n\n'+T.scrivi(t.tabella)+'\n\n','end','+tabella');noteAnteprimaRidisegna(s);}catch(err){toast('Tabella non incollata: '+err.message,false);}
 }
 document.addEventListener('paste',incolla,true);
 window.AppuntiTabelleUI={apri,editor};
}());
