/* Comandi a celle: si sostituisce solo l'intervallo originale, in un passo Undo. */
(function(){
 'use strict';
 const T=AppuntiTabelle,E=(tag,text,cls)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;};
 function bottone(t,fn){const b=E('button',t,'tbtn');b.type='button';b.onclick=fn;return b;}
 // WebKit su macOS include questi pulsanti-campo nel giro di Tab con un indice esplicito.
 function bottoneCampo(apri){const b=bottone('',apri);b.tabIndex=0;return b;}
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
  // `iniziale`: la tabella com'era all'apertura, per sapere se uscendo verso TUNING si perde qualcosa.
  let tab=o.tabella;const iniziale=JSON.stringify(tab),sa=k=>o.supporta[k]!==false,A=o.altezza,virgola=x=>String(x).replace('.',',');
  const dialog=E('dialog',null,'note-tabella-dialog zaino-modale zaino-modale-grande tbar-ctl'+(o.classe?' '+o.classe:'')),bar=E('div',null,'tbar note-tabella-bar'),sezioni=E('div',null,'tbar note-tabella-sezioni'),opzioni=E('div',null,'note-tabella-opzioni'),griglia=E('div',null,'note-tabella-celle'),errore=E('output');errore.setAttribute('role','status');
  const M=PresentaModello,aiuto='Puoi usare la formattazione Markdown nelle celle. Il numero di una riga o di una colonna la sceglie tutta.';
  /* `scelta` e `modifica`: che cosa è scelto e quale cella è aperta per scrivere (AppuntiTabelleScelta, provato
     in Node). r, c = l'ultima cella toccata: da lì partono «Applica a» e le misure della scheda Tabella. */
  const SC=AppuntiTabelleScelta;
  let r=0,c=0,attivo,sezione='tabella',aperto,scelta=null,modifica=null,tastiera=false;
  const mac=typeof TastiNomi!=='undefined'&&TastiNomi.suMac(navigator);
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
  function aggiornaBordi(){
   for(const area of griglia.querySelectorAll('textarea')){
    const i=Number(area.dataset.riga),j=Number(area.dataset.colonna),bordo=area.nextElementSibling;
    bordo.style.cssText=T.bordi(tab.style,i,j);
    // La griglia dell'editor non ha border-collapse. Ogni lato condiviso si disegna una volta.
    if(i>0)bordo.style.borderTopWidth='0';
    if(j>0)bordo.style.borderLeftWidth='0';
   }
  }
  function aggiornaCelle(){const st=tab.style;
   for(const area of griglia.querySelectorAll('textarea')){const i=+area.dataset.riga,j=+area.dataset.colonna,box=area.parentElement,x=tab.cells?.[i]?.[j]||{},testa=!i&&tab.header;
    const fondo=x.background||(testa?st.headerBackground||st.background:st.background)||o.fondo||'var(--bg)',colore=x.color||(testa?st.headerColor||st.color:st.color)||o.colore||'var(--ink)';
    Object.assign(area.style,{fontFamily:x.font||(st.code?T.MONO:st.font||fontNota()),fontSize:(st.size||o.dimensione.base)+'px',fontWeight:st.weight||(st.bold?700:400),fontStyle:st.italic?'italic':'normal',textDecoration:st.underline?'underline':'none',lineHeight:st.lineHeight||1.4,paddingBlock:tab.heights?.[i]?'1mm':'',color:colore,background:fondo,textAlign:x.align||tab.aligns?.[j]||st.align||'left'});
    box.style.background=fondo;box.style.justifyContent=VALIGN[x.verticalAlign||st.verticalAlign||'top'];
    const scrive=SC.scrive({scelta,modifica},i,j);area.readOnly=!scrive;
    /* Il contorno della scelta è UNO attorno alle celle scelte (AppuntiTabelleScelta.lati, 18 novembre 2026): ogni cella
       disegna solo i lati che sono bordo della zona, e sui lati interni il riquadro sporge di un pixel in più perché i
       tratti delle vicine si saldino anche negli angoli interni (tabelle.css, .attiva::after). */
    const lato=SC.contiene(scelta,i,j)?SC.lati(scelta,i,j):null;
    /* ⚠️ Le celle si sovrappongono di un pixel (margin:-1px): il lato sinistro di una cella e il destro della vicina non
       cadono sullo stesso pixel. Per questo i lati sopra e a sinistra delle celle che non stanno sul bordo della tabella
       si spostano di un pixel: ogni tratto verde cade sulla stessa linea, chiunque lo disegni (senza, due celle che si
       toccano per l'angolo facevano uno scalino). */
    for(const [k,nome,spostato] of [['a','alto',i>0],['d','destra',false],['b','basso',false],['s','sinistra',j>0]]){const dentro=!!lato&&!lato[nome];box.style.setProperty('--sel-'+k,dentro?'0px':'2px');box.style.setProperty('--sel-e'+k,dentro||spostato?'-2px':'-1px');}
    for(const [k,v] of [['attiva',SC.contiene(scelta,i,j)],['scelta',inScelta(i,j)],['scrive',scrive]]){area.classList.toggle(k,v);box.classList.toggle(k,v);}
    adatta(area);}
   for(const p of griglia.querySelectorAll('.note-tabella-pallino'))p.setAttribute('aria-pressed',String(SC.acceso(scelta,p.dataset.asse,+p.dataset.i)));
   /* ⚠️ Un riquadro SOLO sopra la riga o la colonna scelta: prima ogni cella disegnava il suo bordo
      dentro, e fra due celle i bordi si sommavano o si interrompevano (tratti irregolari). */
   let cornice=griglia.querySelector('.note-tabella-selezione');if(!scelta||scelta.asse==='cella'||scelta.asse==='celle')cornice?.remove();
   else{if(!cornice){cornice=E('div',null,'note-tabella-selezione');cornice.setAttribute('aria-hidden','true');griglia.append(cornice);}
    const n=tab.rows.length,m=tab.rows[0].length;Object.assign(cornice.style,scelta.asse==='tabella'?{gridRow:'2 / span '+n,gridColumn:'2 / span '+m}:scelta.asse==='riga'?{gridRow:(scelta.i+2)+' / span 1',gridColumn:'2 / span '+m}:{gridRow:'2 / span '+n,gridColumn:(scelta.i+2)+' / span 1'});}
   // Le righe alte almeno quanto la loro altezza (in mm, come sul foglio).
   segni();
   griglia.style.gridTemplateRows='var(--tab-margine) '+tab.rows.map((_,i)=>tab.heights?.[i]?'minmax('+tab.heights[i]+'mm,auto)':'minmax(56px,auto)').join(' ');}
  /* ---- I segni «+» e «×» attorno al pallino scelto (richiesta dell'utente del 17 novembre 2026, sera) -----
     Una colonna scelta ha un «+» a sinistra e uno a destra (una colonna nuova da quella parte) e un «×» sopra
     (la toglie); una riga, i «+» sopra e sotto e il «×» a sinistra. Sono pallini al 65% di quello col numero:
     a riposo grigi (gray-300) su fondo trasparente, al passaggio il «+» verde (emerald-100 / emerald-700) e il
     «×» rosso (red-100 / red-700), dai token di comandi.css. Stanno in un involucro che occupa il posto del
     pallino nella griglia; la prima riga e la prima colonna della griglia hanno lo spazio per loro, così la
     griglia non salta quando compaiono. Fanno le stesse cose di prima («Nuova prima», «Nuova dopo»,
     «Elimina»): aggiungi() ed elimina(). */
  function segni(){griglia.querySelector('.note-tabella-attorno')?.remove();const x=asseScelto();if(!x)return;
   const {asse,i}=x,box=E('div',null,'note-tabella-attorno');box.dataset.asse=asse;box.setAttribute('role','group');box.setAttribute('aria-label',(asse==='riga'?'Riga ':'Colonna ')+(i+1));
   box.style.gridRow=asse==='riga'?(i+2)+' / span 1':'1 / span 1';box.style.gridColumn=asse==='riga'?'1 / span 1':(i+2)+' / span 1';
   const segno=(dove,tipo,nome,fn)=>{const b=E('button',null,'note-tabella-segno');b.type='button';b.dataset.segno=tipo;b.dataset.dove=dove;UiIcone.imposta(b,tipo==='togli'?'x':'plus',nome);b.setAttribute('aria-label',nome);b.onclick=fn;return b;};
   const n=i+1,parola=asse==='riga'?'riga':'colonna';
   box.append(segno('prima','aggiungi',asse==='riga'?'Nuova riga sopra':'Nuova colonna a sinistra',()=>aggiungi(asse,false)),
    segno('dopo','aggiungi',asse==='riga'?'Nuova riga sotto':'Nuova colonna a destra',()=>aggiungi(asse,true)),
    segno('fuori','togli','Elimina la '+parola+' '+n,()=>elimina(asse)));
   griglia.append(box);}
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
   griglia.style.gridTemplateColumns='var(--tab-margine) '+(tab.widths?tab.widths.map(w=>'minmax(80px,'+w+'fr)').join(' '):'repeat('+m+',minmax(100px,1fr))');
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
    /* Più celle (richiesta dell'utente del 17 novembre 2026, sera): col tasto della selezione multipla — ⌘ su
       macOS, Ctrl su Windows e Linux (TastiNomi.suMac) — una cella entra nella scelta o ne esce; con Maiuscolo
       si sceglie il rettangolo dall'ultima cella toccata. */
    area.onfocus=()=>{if(tastiera)tocca();};
    /* ⚠️ Il pointerdown sta sulla CELLA intera, non sulla sola casella: la casella è alta quanto il suo testo, e un
       clic nella parte vuota sotto (anche un ⌘-clic) dava il fuoco alla casella senza sceglierla — il «bordo
       grigio» e il ⌘-clic che non prendeva al primo colpo (prova a mano del 17 novembre 2026, tarda sera). */
    box.onpointerdown=e=>{if(e.button!==0||SC.scrive({scelta,modifica},i,j))return;
     if(e.shiftKey||SC.multiplo(e,mac)){e.preventDefault();modifica=null;scelta=e.shiftKey?SC.intervallo([r,c],[i,j]):SC.aggiungi(tab.rows,scelta,i,j);if(!e.shiftKey){r=i;c=j;}aggiornaCelle();mostra();return;}
     tocca();};
    area.ondblclick=e=>{if(SC.scrive({scelta,modifica},i,j))return;e.preventDefault();apri();};
    area.onkeydown=e=>{if((e.key==='Enter'||e.key==='F2')&&!SC.scrive({scelta,modifica},i,j)){e.preventDefault();apri();}};
    area.onblur=()=>{if(SC.scrive({scelta,modifica},i,j)){modifica=null;aggiornaCelle();}};
    box.onclick=e=>{if(e.target===box&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey)area.focus();};box.ondblclick=e=>{if(e.target===box)apri();};const bordo=E('span',null,'note-tabella-bordo');bordo.setAttribute('aria-hidden','true');
    box.append(area,bordo);griglia.append(box);});});
   aggiornaBordi();aggiornaCelle();attivo=griglia.querySelector('textarea[data-riga="'+r+'"][data-colonna="'+c+'"]');}
  let ridisegnaTratto=null;
  /* ⚠️ Un testo più grande (dimensione o interlinea) può non stare più in una riga alta a mano: la riga
     si alza al suo minimo (AppuntiTabelle.alzaAltezze) e il dialogo dice quale (prova a mano del 18
     novembre: prima l'anteprima restava com'era e il testo toccava il filo della griglia). */
  function cambia(k,v){tab.style[k]=v;if(k.startsWith('border'))aggiornaBordi();
   if((k==='size'||k==='lineHeight')&&tab.heights){try{const {tabella,alzate}=T.alzaAltezze(tab);if(alzate.length){tab=tabella;const n=alzate.length>1;errore.textContent=(n?'Righe ':'Riga ')+alzate.map(i=>i+1).join(', ')+(n?' alzate':' alzata')+' a '+virgola(A.minimo(T.altezzaMinima(tab)))+' '+A.unita+': col testo più grande non ci stava'+(n?'no':'')+'.';}}catch(e){errore.textContent=e.message;}}
   aggiornaCelle();ridisegnaTratto?.();}
  /* ---- I campi con l'unità DENTRO: quelli di ZainoCampi (interfaccia/campi.js), comuni con Squig e Drawably,
     larghi quanto il loro numero più lungo più l'unità e le freccine (17 novembre 2026, sera). */
  const conUnita=(...a)=>ZainoCampi.conUnita(...a);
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
  function campo(nome,key,{tipo='number',base,min,max,step,scelte,classe='',unita,aria=nome}={}){if(tipo==='color'){const lab=E('label',null,'presenta-campo'),b=bottoneCampo(()=>ZainoPalette.apri({ancora:b,nome:aria,valore:b.value,valido:()=>dialog.open&&o.valido(),onSelect:v=>{cambia(key,v);ZainoPalette.campione(b,v);}}));b.classList.add('zaino-colore');b.setAttribute('aria-label',aria);b.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(b,tab.style[key]??base);lab.append(E('span',nome),b);return lab;}const lab=E('label',null,'presenta-campo '+classe),input=E(scelte?'select':'input');input.setAttribute('aria-label',aria);if(scelte)for(const o of ZainoMenu.opzioni(scelte.map(x=>x[0]),tab.style[key]??base,v=>scelte.find(x=>x[0]===v)?.[1]??String(v).replace('.',','))){const voce=new Option(o.testo,o.valore);voce.disabled=!!o.spenta;input.append(voce);}else{input.type=tipo;if(min!=null)input.min=min;if(max!=null)input.max=max;if(step)input.step=step;}input.value=tab.style[key]??base;input.onchange=()=>{const v=tipo==='number'&&!scelte?+input.value:scelte&&typeof base==='number'?+input.value:input.value;if(tipo==='number'&&!scelte&&!input.checkValidity()){input.reportValidity();return;}cambia(key,v);};lab.append(E('span',nome));if(unita)conUnita(lab,input,unita);else lab.append(input);return lab;}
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
   const font=typo.sceltaCarattere('Font',fontId,id=>{if(!cambiaTabella(t=>T.fontCelle(t,celle,M.CARATTERI[id].css)))return;if(!celle)cambiaFont(id);aggiornaCelle();mostra();});
   box.append(font,typo.sceltaPeso('Peso',fontTabella,tab.style.weight||(tab.style.bold?700:400),v=>{cambia('weight',v);tab.style.bold=v>=600;mostra();}),campo('Dimensione','size',{base:o.dimensione.base,min:o.dimensione.min,max:o.dimensione.max,classe:'presenta-dimensione',unita:'px'}));
   const formati=E('div',null,'tbar presenta-bar presenta-formati');
   /* «Codice» (<>) dopo «S»: la tabella intera a spaziatura fissa. ⚠️ Il blocco «Nel testo della
      cella» (Grassetto, Corsivo, Codice sulla parte scelta del testo) è andato via (prova a mano del
      18 novembre): ripeteva questi bottoni con un altro effetto. Il Markdown nelle celle resta. */
   for(const [k,n,l]of [['bold','Grassetto','G'],['italic','Corsivo','C'],['underline','Sottolineato','S'],['code','Codice','<>']].filter(x=>x[0]!=='code'||sa('codice'))){const b=bottone(l,()=>{cambia(k,!tab.style[k]);if(k==='bold')delete tab.style.weight;mostra();});b.title=n+' · intera tabella';b.setAttribute('aria-label',n);b.dataset.formato=k;b.setAttribute('aria-pressed',String(!!tab.style[k]));formati.append(b);}
   box.append(formati,ZainoTipografia.scegliInterlinea('Interlinea',tab.style.lineHeight??1.4,v=>cambia('lineHeight',v)),allineamenti());
   blocco.append(box);opzioni.append(blocco);
  }
  /* Colori, allineamenti e larghezze (tabelle versione 2): la logica è in AppuntiTabelle
     (coloraCelle, estendiCella, coloriATutta, coloreScelto, allineaColonna, impostaLarghezza,
     colonneUguali), qui resta il cablaggio. ⚠️ Ogni comando parte dalla CELLA ATTIVA: un solo
     «Testo» e un solo «Sfondo», e i bottoni «Uguale a…» li portano a riga, colonna o tabella.
     Prima c'erano due «Testo» (della tabella e della cella) e «Sfondo» accanto a «Fondo». */
  function cambiaTabella(fn){try{tab=fn(tab);errore.textContent='';}catch(e){errore.textContent=e.message;return false;}return true;}
  function rifai(fn){if(cambiaTabella(fn)){aggiornaCelle();mostra();}}
  /* ⚠️ Con una riga o colonna SCELTA (il suo numero) colori, allineamenti e misure valgono subito per tutta
     la scelta: prima cambiava la sola cella attiva, e il resto solo premendo «Applica a». */
  const posizioni=()=>SC.posizioni(tab.rows,scelta);
  /* «Applica a»: lo stesso blocco nelle schede Tabella e Colore, col titoletto
     sopra e i bottoni sotto, allineati ai campi come gli altri controlli del dialogo. */
  /* ⚠️ Nella STESSA riga dei campi, a destra, non sotto (prova a mano del 18 novembre): il titoletto
     sta all'altezza delle etichette, i bottoni all'altezza dei campi. */
  function gruppo(titolo,...figli){const box=E('div',null,'note-tabella-applica'),riga=E('div',null,'note-tabella-applica-bottoni');riga.append(...figli);box.append(E('span',titolo,'note-tabella-titoletto'),riga);return box;}
  /* Lo sfondo porta con sé il testo che ci si legge sopra (AppuntiTabelle.sfondoCelle): bianco sul
     fondo scuro, e via di nuovo sul fondo chiaro o «senza colore». Il testo scelto a mano resta. */
  /* Tutta la tabella, o la riga d'intestazione scelta col suo pallino: il colore va nello stile (AppuntiTabelle.coloraZona),
     e una tabella tutta di un colore resta versione 1. Una cella, una riga del corpo, una colonna: nelle celle. */
  const zona=()=>SC.tutta(scelta)?'tutta':scelta.asse==='riga'&&scelta.i===0&&tab.header?'intestazione':null;
  function coloraAttiva(key,v){rifai(t=>T.coloraZona(t,zona(),posizioni(),key,v));}
  /* Il campione mostra il colore che la cella HA (suo o ereditato dalla tabella); nella
     tavolozza il primo campione è «Senza colore», che toglie quello della cella. */
  // Il campione mostra il colore della prima cella della scelta (con tutta la tabella, la prima del corpo).
  function coloreCella(nome,key){const [i0,j0]=SC.tutta(scelta)&&tab.header&&tab.rows.length>1?[1,0]:posizioni()[0];const lab=E('label',null,'presenta-campo'),b=bottoneCampo(()=>ZainoPalette.apri({ancora:b,nome:nome+' della cella',valore:b.value,nessuno:key==='background'?'Senza colore':undefined,valido:()=>dialog.open&&o.valido(),onSelect:v=>{try{coloraAttiva(key,T.coloreScelto(v));}catch(e){errore.textContent=e.message;}}}));
   b.classList.add('zaino-colore');b.setAttribute('aria-label',nome+' della cella');b.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(b,T.coloriVisti(tab,i0,j0)[key]||'none');
   if(b.value==='none')b.querySelector('span').textContent='Senza colore';lab.append(E('span',nome),b);return lab;}
  // Un blocco di comandi su una riga, senza titoletto (come la scheda Testo).
  function cellaAttiva(...comandi){const box=E('div',null,'note-tabella-cella-attiva'),riga=E('div',null,'presenta-tipografia');riga.append(...comandi);box.append(riga);return box;}
  function colore(){
   /* Dove i colori delle singole celle non si conservano (PRESENTA) resta il colore del testo di tutta la tabella. */
   if(!sa('coloreCelle')){const tutta=E('div',null,'note-tabella-cella-attiva'),riga=E('div',null,'presenta-tipografia');riga.append(campo('Testo','color',{tipo:'color',base:o.colore||'#111111',aria:'Colore del testo'}));tutta.append(E('strong','Tutta la tabella'),riga);opzioni.append(tutta);return;}
   const box=cellaAttiva(coloreCella('Testo','color'),coloreCella('Sfondo','background'));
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
   const box=E('div',null,'note-tabella-applica-bottoni note-tabella-allineamenti');box.append(typo.sceltaAllineamento('Allineamento del testo',visto.align,false,v=>allinea('align',v)),...(sa('verticale')?[typo.sceltaAllineamento('Posizione nella cella',VERT[visto.verticalAlign],true,v=>allinea('verticalAlign',DAVERT[v]))]:[]));
   return box;}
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
  /* Le misure seguono la SCELTA (richiesta dell'utente del 17 novembre 2026, sera): l'altezza vale per le righe che
     la scelta copre — una cella, la sua riga; una colonna o tutta la tabella, tutte le righe —, la larghezza per la
     sua colonna. ⚠️ Una scelta che copre più colonne (una riga, tutta la tabella, celle di colonne diverse) spegne
     la larghezza: le colonne si dividono in proporzione la larghezza del foglio o della slide. Via il titoletto
     della cella attiva, via «Applica a · tutte le righe / tutte le colonne», via «Nuova prima / Nuova dopo /
     Elimina» (sono i segni + e × attorno al pallino); restano «Fondi» e «Separa». */
  function forme(){const n=tab.rows[0].length,x=asseScelto(),righe=SC.righeDi(tab.rows,scelta),colonne=SC.colonneDi(tab.rows,scelta),col=colonne.length===1?colonne[0]:null,box=E('div',null,'note-tabella-cella-attiva');
   const tutte=righe.length===tab.rows.length,alte=righe.map(i=>tab.heights?.[i]??null),comune=alte.every(h=>h===alte[0])?alte[0]:null;
   // L'altezza parte dal minimo della tabella: una riga di testo più 1 mm sopra e 1 sotto.
   /* ⚠️ Ciò che non va si dice nell'unità del campo (AppuntiTabelle.altezzaRifiutata), prima di chiedere al
      modello, che parla sempre in millimetri. */
   const alt=numero('Altezza',A.nome,A.unita,comune==null?null:A.mostra(comune),{min:A.minimo(T.altezzaMinima({...tab,style:{size:o.dimensione.base,...tab.style}})),max:A.massimo(150),step:A.passo,segnaposto:'auto'},v=>{const no=T.altezzaRifiutata(tab,v,A,o.dimensione.base);if(no){errore.textContent=no;return false;}
    const mm=v==null?null:A.conserva(v),ok=cambiaTabella(t=>tutte?T.altezzaRighe(t,mm):righe.reduce((y,i)=>T.altezzaRiga(y,i,mm),t));if(ok)aggiornaCelle();return ok;});
   const larg=numero('Larghezza','percentuale','%',col==null?null:Math.round(tab.widths?.[col]??100/n),{min:5,max:95,step:1},v=>{if(v==null||col==null)return true;const ok=cambiaTabella(t=>T.impostaLarghezza(t,col,v));if(ok)disegna();return ok;});
   if(n<2||col==null){larg.input.disabled=true;larg.lab.classList.add('disattivo');larg.lab.setAttribute('aria-disabled','true');larg.lab.title=n<2?'Con una colonna sola la larghezza è tutta la tabella.':'Le colonne si dividono la larghezza del foglio in proporzione: per cambiarne una, scegli una sua cella o il suo numero.';}
   const campi=E('div',null,'presenta-tipografia');if(sa('misure'))campi.append(alt.lab,larg.lab);box.append(campi);
   if(sa('unioni')){
    const celle=scelta?SC.posizioni(tab.rows,scelta):[],prima=celle[0]||[];
    const unione=celle.length?T.unioneDi(tab,...prima):null;
    const gia=unione&&celle.every(([i,j])=>i>=unione[0]&&i<unione[0]+unione[2]&&j>=unione[1]&&j<unione[1]+unione[3]);
    const contigue=celle.length>1&&(righe.length===1||colonne.length===1)&&celle.length===(righe.at(-1)-righe[0]+1)*(colonne.at(-1)-colonne[0]+1);
    const fondi=bottone('Fondi',()=>{if(cambiaTabella(t=>T.unisci(t,righe[0],colonne[0],righe.at(-1),colonne.at(-1)))){r=righe[0];c=colonne[0];scelta=SC.cella(r,c);disegna();mostra();}});
    const separa=bottone('Separa',()=>{if(cambiaTabella(t=>T.separa(t,...prima))){disegna();mostra();}});
    fondi.disabled=!contigue||!!gia;separa.disabled=!gia;campi.append(fondi,separa);
   }
   opzioni.append(box);}
  /* ---- Il tratto dei bordi: un menu a bolla con le anteprime (prova a mano del 18 novembre) ----
     Prima era una tendina di parole. Ogni voce disegna la sua linea con lo spessore e il colore della
     tabella (AppuntiTabelle.linea: lo stesso disegno della tabella vera); sotto, la distanza fra
     tratti e puntini, che il continuo non ha (vuota: quella del browser). Il menu resta aperto:
     si sceglie il tratto, poi la distanza, e le anteprime cambiano mentre si scrive. */
  const TRATTI=[['solid','Continuo'],['dashed','Tratteggiato'],['dotted','Puntinato']];
  function sceltaTratto(){const lab=E('div',null,'presenta-campo presenta-carattere note-tabella-tratto'),bt=bottoneCampo(()=>{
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
   input.oninput=()=>{const ok=input.value===''||input.checkValidity();input.setAttribute('aria-invalid',String(!ok));if(!ok){errore.textContent='La distanza fra i tratti va da 1 a 20 px.';return;}errore.textContent='';if(input.value==='')delete tab.style.borderGap;else tab.style.borderGap=+input.value;aggiornaBordi();ridisegnaTratto?.();};
   lab.append(E('span','Distanza'));conUnita(lab,input,'px');
   const stato=()=>{const spento=(tab.style.borderStyle||'solid')==='solid';input.disabled=spento;lab.classList.toggle('disattivo',spento);lab.setAttribute('aria-disabled',String(spento));lab.title=spento?'Il tratto continuo non ha distanza':'Vuota: la distanza decisa dal browser';};stato();return {lab,stato};}
  function mostra(){opzioni.replaceChildren();ridisegnaTratto=null;for(const b of sezioni.children)b.setAttribute('aria-selected',String(b.dataset.sezione===sezione));
   if(sezione==='tabella')forme();
   if(sezione==='testo')testo();
   // «Colore» e non «Colore dei bordi» (prova a mano del 18 novembre): il nome accessibile resta intero.
   if(sezione==='bordi'){const box=E('div',null,'presenta-tipografia'),tratto=sceltaTratto(),d=distanza(),bottoneTratto=ridisegnaTratto;ridisegnaTratto=()=>{bottoneTratto?.();d.stato();};
    box.append(campo('Bordi','borderMode',{base:'rows',classe:'note-tabella-modo-bordi',scelte:[['rows','Righe'],['grid','Griglia'],['none','Nessuno']]}),tratto,d.lab,campo('Spessore','borderWidth',{base:1,min:0,max:6,step:.5,unita:'px',classe:'note-tabella-misura note-tabella-spessore'}),campo('Colore','borderColor',{tipo:'color',base:'#999999',aria:'Colore dei bordi'}));opzioni.append(box);}
   if(sezione==='colore')colore();
  }
  /* ---- Il menu «Stile» (18 novembre 2026, scelta dell'utente: «Menu con stili TUNING») --------------------------------
     Sopra gli stili pronti di sempre (PresentaModello.STILI, che vestono anche il testo); sotto, dopo il filetto dei menu, gli
     stili delle tabelle che l'utente ha fatto in TUNING (ZainoPreset.elenco('tabella'), solo i suoi: i preinstallati si
     clonano lì), applicati con AppuntiTabelle.applicaStile, che cambia lo stile della tabella e lascia il testo; in fondo
     «Apri TUNING» (senza puntini, 18 novembre 2026: come in STILE e LAYOUT di PRESENTA). ⚠️ Aprire TUNING chiude il dialogo: se ci sono modifiche non applicate lo si chiede prima. Il menu si
     rilegge a ogni apertura: uno stile fatto in TUNING c'è la volta dopo. */
  const esempio={version:1,header:true,rows:[['A','B'],['1','2'],['3','4']]};
  function voceStile(nome,tabella,fa){const b=bottone(nome,()=>{aperto.hidePopover();if(cambiaTabella(fa)){disegna();mostra();}}),sample=E('div',null,'note-tabella-sample');sample.innerHTML=T.html(tabella);b.setAttribute('aria-label',nome);b.prepend(sample);return b;}
  const comandi=bottone('…',()=>{const voci=E('div',null,'presenta-voci-menu'),copia=bottone('Copia',async()=>{aperto.hidePopover();try{await navigator.clipboard.writeText(T.scrivi(tab));}catch(e){errore.textContent='Copia della tabella non riuscita: '+e.message;}});voci.append(copia);const r=comandi.getBoundingClientRect();popup('note-tabella-menu',voci,r.left,r.bottom);});comandi.setAttribute('aria-label','Comandi della tabella');comandi.setAttribute('aria-haspopup','menu');comandi.classList.add('apre-menu');
  const stile=bottone('Stile',()=>{const menu=E('div',null,'note-tabella-stili-menu'),pronti=E('div',null,'note-tabella-stili');
   for(const tema of Object.values(M.STILI)){const css=M.CARATTERI[tema.font].css,testo=M.contrasto(tema.accento);pronti.append(voceStile(tema.nome,T.daTema(esempio,tema,css,testo),t=>T.daTema(t,tema,css,testo)));}
   menu.append(pronti,E('div',null,'ctx-sep'),E('span','I tuoi stili · TUNING','note-tabella-titoletto'));
   let tuoi=[],guasto='';try{tuoi=window.ZainoPreset?ZainoPreset.elenco('tabella').filter(v=>!v.protetto):[];}catch(e){guasto=e.message;}
   if(guasto)menu.append(E('p',guasto,'note-tabella-nota'));
   else if(!tuoi.length)menu.append(E('p','Non hai ancora stili tuoi: in TUNING si creano clonando un preinstallato.','note-tabella-nota'));
   else{const g=E('div',null,'note-tabella-stili');for(const v of tuoi){let anteprima;try{anteprima=T.applicaStile(esempio,v.valore);}catch(e){continue;}g.append(voceStile(v.nome,anteprima,t=>T.applicaStile(t,v.valore)));}menu.append(g);}
   if(window.ZainoTuning){const vai=bottone('Apri TUNING',()=>{aperto.hidePopover();if(JSON.stringify(tab)!==iniziale&&!confirm('Le modifiche alla tabella non ancora applicate andranno perse. Aprire TUNING?'))return;dialog.close();ZainoTuning.apri('tabella');});
    vai.classList.add('note-tabella-apri-tuning');vai.setAttribute('aria-label','Apri gli stili delle tabelle in TUNING');vai.title='Gli stili delle tabelle si creano e si cambiano in TUNING';menu.append(E('div',null,'ctx-sep'),vai);}
   const b=stile.getBoundingClientRect();popup('note-tabella-presets',menu,b.left,b.bottom+4);});stile.setAttribute('aria-haspopup','menu');stile.classList.add('apre-menu');
  // La barra: il titolo e «Stile» (l'aspetto di tutta la tabella). Aggiungere, togliere e spostare righe e colonne sta nel menu «Tabella».
  /* Annulla e Applica sono di SOLA ICONA (x e spunta), nella barra del titolo a destra: la veste delle finestre
     Squig e Drawably (richiesta dell'utente del 17 novembre 2026). Il nome sta in aria-label e nel tooltip; il
     verde al passaggio lo dà .tbtn:hover. Prima stavano in un piede, a parola. */
  const icona=(nome,simbolo,fn)=>{const b=bottone('',fn);UiIcone.imposta(b,simbolo,nome);b.setAttribute('aria-label',nome);return b;};
  const applica=icona('Applica','check',()=>{try{o.applica(tab);dialog.close();}catch(e){errore.textContent=e.message;}});
  // La barra del titolo di tutte le finestre (interfaccia/finestra.js): il titolo, «Stile», e in alto a destra la x e la spunta.
  ZainoFinestra.barra({dentro:bar,titolo:'Tabella',prima:[sa('stile')&&stile,comandi],chiudi:{nome:'Annulla',fn:()=>dialog.close()},conferma:applica});
  sezioni.setAttribute('role','tablist');for(const [id,n]of [['tabella','Tabella'],['testo','Testo'],['bordi','Bordi'],['colore','Colore']].filter(([id])=>id==='bordi'?sa('bordi'):id==='colore'?sa('coloreCelle')||sa('coloreTesto'):true)){const b=bottone(n,()=>{sezione=id;mostra();});b.dataset.sezione=id;b.setAttribute('role','tab');sezioni.append(b);}
  const header=E('label',null,'note-tabella-intestazione'),check=E('input');check.type='checkbox';check.checked=tab.header;check.onchange=()=>{tab.header=check.checked;aggiornaCelle();};header.append(check,E('span','Prima riga di intestazione'));opzioni.id='noteTabellaOpzioni';opzioni.setAttribute('role','tabpanel');
  dialog.setAttribute('aria-label',o.nome);dialog.append(bar,sezioni,opzioni,...(sa('intestazione')?[header]:[]),griglia,errore);dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  /* Esc (AppuntiTabelleScelta.esc): chi scrive in una cella smette; poi Esc spegne la scelta di celle, righe o colonne
     (18 novembre 2026). Il dialogo NON si chiude mai con Esc (17 novembre, tarda sera: un Esc di troppo lo chiudeva e
     si perdevano le modifiche). Un menu o una tavolozza aperti se lo prendono loro. ⚠️ Il `cancel` del dialogo si
     ferma sempre: anche un Esc che arrivasse lì non chiude. */
  dialog.addEventListener('keydown',e=>{if(e.key!=='Escape'||dialog.querySelector(':popover-open'))return;const st=SC.esc({scelta,modifica});if(!st.consumato)return;
   e.preventDefault();e.stopPropagation();scelta=st.scelta;modifica=st.modifica;aggiornaCelle();mostra();},true);
  dialog.addEventListener('cancel',e=>e.preventDefault());
  /* Un clic fuori dalla cella aperta la richiude anche quando la finestra non ha il fuoco del sistema: lì il
     `blur` della casella non arriva (document.hasFocus() falso), e la cella restava aperta. */
  // Solo Tab porta il fuoco su una casella per sceglierla: Invio o Spazio in un menu che si chiude non contano.
  dialog.addEventListener('keydown',e=>{tastiera=e.key==='Tab';},true);
  dialog.addEventListener('pointerdown',e=>{tastiera=false;if(modifica&&!e.target.closest?.('.note-tabella-cella.scrive')){modifica=null;aggiornaCelle();}},true);document.body.append(dialog);disegna();mostra();dialog.showModal();ZainoFinestra.fuoco(dialog);
  /* ⚠️ Le celle si misurano ADESSO, a dialogo aperto: `disegna` le ha misurate quando il dialogo era ancora
     chiuso (altezza zero). Prima ci pensava solo l'evento di fuoco della prima cella, che una finestra senza
     il fuoco del sistema non riceve: lì il testo restava tagliato in caselle alte 12 px (misurato). */
  /* All'apertura nessuna cella è scelta: il fuoco va al primo pallino, non a una casella (che col fuoco si
     sceglierebbe). */
  aggiornaCelle();return dialog;
 }
 function incolla(e){
  const s=noteStatoDaNodo(e.target);if(!s?.cur||!s.mde||e.target.closest('.editor-toolbar'))return;
  const testo=e.clipboardData?.getData('text/plain')||'';if(!testo.startsWith('```zaino-tabella\n'))return;
  e.preventDefault();e.stopPropagation();try{const t=T.leggi(testo.split('\n'));if(!t||t.fine!==testo.trim().split('\n').length-1)throw Error('Tabella copiata non valida.');mdbChiudi(true,s);s.mde.codemirror.replaceSelection('\n\n'+T.scrivi(t.tabella)+'\n\n','end','+tabella');noteAnteprimaRidisegna(s);}catch(err){toast('Tabella non incollata: '+err.message,false);}
 }
 document.addEventListener('paste',incolla,true);
 window.AppuntiTabelleUI={apri,editor};
}());
