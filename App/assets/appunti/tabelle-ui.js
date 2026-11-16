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
  const dialog=E('dialog',null,'note-tabella-dialog tbar-ctl'),bar=E('div',null,'tbar note-tabella-bar'),sezioni=E('div',null,'tbar note-tabella-sezioni'),opzioni=E('div',null,'note-tabella-opzioni'),griglia=E('div',null,'note-tabella-celle'),errore=E('output');errore.setAttribute('role','status');
  const M=PresentaModello,aiuto='Clicca una cella per scegliere dove aggiungere o eliminare righe e colonne. Puoi usare la formattazione Markdown nelle celle.';
  let r=0,c=0,attivo,sezione='tabella',aperto,scelta=null;
  function popup(classe,contenuto,x,y){aperto?.remove();const pop=E('div',null,'popmenu presenta-menu '+classe);pop.popover='auto';pop.append(contenuto);dialog.append(pop);pop.showPopover();const b=pop.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(x,innerWidth-b.width-8))+'px';pop.style.top=Math.max(8,Math.min(y,innerHeight-b.height-8))+'px';pop.addEventListener('toggle',e=>{if(e.newState==='closed')pop.remove();});aperto=pop;return pop;}
  const typo=ZainoTipografia.crea({popup,contesto:()=>()=>dialog.open});
  function aggiornaCelle(){for(const area of griglia.querySelectorAll('textarea')){const i=+area.dataset.riga,st=tab.style;Object.assign(area.style,{fontFamily:st.font||M.CARATTERI.zaino.css,fontSize:(st.size||17)+'px',fontWeight:st.weight||(st.bold?700:400),fontStyle:st.italic?'italic':'normal',textDecoration:st.underline?'underline':'none',textAlign:st.align||'left',lineHeight:st.lineHeight||1.4,color:!i&&tab.header?st.headerColor||st.color||'var(--ink)':st.color||'var(--ink)',background:!i&&tab.header?st.headerBackground||st.background||'var(--bg)':st.background||'var(--bg)'});
   // Versione 2: il colore della cella vince su quello della tabella, come nella resa.
   const j=+area.dataset.colonna,x=tab.cells?.[i]?.[j];if(x?.background)area.style.background=x.background;if(x?.color)area.style.color=x.color;
   area.style.textAlign=x?.align||tab.aligns?.[j]||st.align||'left';
   area.classList.toggle('attiva',i===r&&+area.dataset.colonna===c);}}
  function disegna(){griglia.replaceChildren();griglia.style.gridTemplateColumns=tab.widths?tab.widths.map(w=>'minmax(90px,'+w+'fr)').join(' '):'repeat('+tab.rows[0].length+',minmax(120px,1fr))';tab.rows.forEach((row,i)=>row.forEach((v,j)=>{const lab=E('label','Riga '+(i+1)+' · Colonna '+(j+1)),area=E('textarea');area.value=v;area.dataset.riga=i;area.dataset.colonna=j;area.title=aiuto;area.setAttribute('aria-label',lab.textContent);area.oninput=()=>tab.rows[i][j]=area.value;area.onfocus=()=>{const cambiata=r!==i||c!==j;r=i;c=j;attivo=area;aggiornaCelle();if(cambiata&&['tabella','colore','allineamenti'].includes(sezione))mostra();};lab.append(area);griglia.append(lab);}));aggiornaCelle();attivo=griglia.children[r*tab.rows[0].length+c]?.querySelector('textarea');}
  function cambia(k,v){tab.style[k]=v;aggiornaCelle();}
  /* Righe e colonne si aggiungono, tolgono e spostano dalla riga o colonna SCELTA nel menu
     «Tabella» (`scelta`); quella nuova, o spostata, resta scelta e diventa la cella attiva. Le
     operazioni di forma stanno nel modulo: colori, larghezze e altezze seguono righe e colonne. */
  function scegli(asse,i){scelta={asse,i};if(asse==='riga')r=i;else c=i;aggiornaCelle();mostra();}
  function aggiungi(asse,dopo){const i=scelta.i+(dopo?1:0);if(!cambiaTabella(t=>asse==='riga'?T.inserisciRiga(t,i):T.inserisciColonna(t,i)))return;disegna();scegli(asse,i);}
  function elimina(asse){const i=scelta.i;if((asse==='riga'?tab.rows.length:tab.rows[0].length)<=1){errore.textContent='Una tabella ha almeno una '+asse+'.';return;}
   const pieni=asse==='riga'?tab.rows[i].some(Boolean):tab.rows.some(row=>row[i]);if(pieni&&!confirm('Eliminare la '+asse+' '+(i+1)+' e il suo contenuto?'))return;
   if(!cambiaTabella(t=>asse==='riga'?T.eliminaRiga(t,i):T.eliminaColonna(t,i)))return;disegna();scegli(asse,Math.max(0,i-1));}
  function sposta(asse,da,a){if(da===a)return;if(!cambiaTabella(t=>asse==='riga'?T.spostaRiga(t,da,a):T.spostaColonna(t,da,a)))return;disegna();scegli(asse,a);opzioni.querySelector('.note-tabella-pallino[data-asse="'+asse+'"][data-i="'+a+'"]')?.focus();}
  function campo(nome,key,{tipo='number',base,min,max,step,scelte,classe=''}={}){if(tipo==='color'){const lab=E('label',null,'presenta-campo'),b=bottone('',()=>ZainoPalette.apri({ancora:b,nome,valore:b.value,valido:()=>dialog.open&&s.cur?.file===file,onSelect:v=>{cambia(key,v);ZainoPalette.campione(b,v);}}));b.classList.add('zaino-colore');b.setAttribute('aria-label',nome);b.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(b,tab.style[key]??base);lab.append(E('span',nome),b);return lab;}const lab=E('label',null,'presenta-campo '+classe),input=E(scelte?'select':'input');input.setAttribute('aria-label',nome);if(scelte)for(const [v,n]of scelte)input.append(new Option(n,v));else{input.type=tipo;if(min!=null)input.min=min;if(max!=null)input.max=max;if(step)input.step=step;}input.value=tab.style[key]??base;input.onchange=()=>{const v=tipo==='number'&&!scelte?+input.value:scelte&&typeof base==='number'?+input.value:input.value;if(tipo==='number'&&!scelte&&!input.checkValidity()){input.reportValidity();return;}cambia(key,v);};lab.append(E('span',nome),input);return lab;}
  function testo(){const box=E('div',null,'presenta-tipografia'),fontId=Object.keys(M.CARATTERI).find(k=>M.CARATTERI[k].css===tab.style.font||M.CARATTERI[k].nome===tab.style.font)||'zaino';
   box.append(typo.sceltaCarattere('Font',fontId,id=>{cambia('font',M.CARATTERI[id].css);if(!PresentaTesto.pesi(id).includes(tab.style.weight))delete tab.style.weight;mostra();}),typo.sceltaPeso('Peso',fontId,tab.style.weight||(tab.style.bold?700:400),v=>{cambia('weight',v);tab.style.bold=v>=600;mostra();}),campo('Dimensione','size',{base:17,min:8,max:100,classe:'presenta-dimensione'}));
   const formati=E('div',null,'tbar presenta-bar presenta-formati');
   for(const [k,n,l]of [['bold','Grassetto','G'],['italic','Corsivo','C'],['underline','Sottolineato','S']]){const b=bottone(l,()=>{cambia(k,!tab.style[k]);if(k==='bold')delete tab.style.weight;mostra();});b.title=n+' · intera tabella';b.setAttribute('aria-label',n);b.dataset.formato=k;b.setAttribute('aria-pressed',String(!!tab.style[k]));formati.append(b);}
   box.append(formati,typo.sceltaAllineamento('Allineamento del testo',tab.style.align||'left',false,v=>cambia('align',v)),typo.sceltaAllineamento('Posizione nella cella',({top:'start',middle:'center',bottom:'end'})[tab.style.verticalAlign]||'start',true,v=>cambia('verticalAlign',({start:'top',center:'middle',end:'bottom'})[v])),campo('Interlinea','lineHeight',{base:1.4,scelte:[[1,'Compatta · 1'],[1.15,'Stretta · 1,15'],[1.4,'Normale · 1,4'],[1.6,'Ampia · 1,6'],[2,'Doppia · 2']],classe:'presenta-interlinea'}));
   opzioni.append(box);
   const dettagli=E('div',null,'tbar note-tabella-formati-cella');for(const [nome,segno]of [['Grassetto nella cella','**'],['Corsivo nella cella','*'],['Codice nella cella','`']])dettagli.append(bottone(nome,()=>{if(!attivo)return;const da=attivo.selectionStart,a=attivo.selectionEnd,v=tab.rows[r][c];tab.rows[r][c]=v.slice(0,da)+segno+v.slice(da,a)+segno+v.slice(a);attivo.value=tab.rows[r][c];attivo.focus();attivo.setSelectionRange(da+segno.length,a+segno.length);}));opzioni.append(dettagli);
  }
  /* Colori, allineamenti e larghezze (tabelle versione 2): la logica è in AppuntiTabelle
     (coloraCelle, estendiCella, coloriATutta, coloreScelto, allineaColonna, impostaLarghezza,
     colonneUguali), qui resta il cablaggio. ⚠️ Ogni comando parte dalla CELLA ATTIVA: un solo
     «Testo» e un solo «Sfondo», e i bottoni «Uguale a…» li portano a riga, colonna o tabella.
     Prima c'erano due «Testo» (della tabella e della cella) e «Sfondo» accanto a «Fondo». */
  function cambiaTabella(fn){try{tab=fn(tab);errore.textContent='';}catch(e){errore.textContent=e.message;return false;}return true;}
  function rifai(fn){if(cambiaTabella(fn)){aggiornaCelle();mostra();}}
  const testa=()=>r===0&&tab.header;
  const dove=()=>E('strong',testa()?'Intestazione · colonna '+(c+1):'Cella attiva · riga '+(r+1)+', colonna '+(c+1));
  /* «Applica a:» e tre bottoni corti (riga, colonna, tabella o intestazione) al posto di «Uguale a
     tutta la…»: la cella attiva porta i suoi valori a tutta la sua riga, colonna, tabella. */
  function applicaA(...bottoni){const riga=E('div',null,'note-tabella-applica');riga.append(E('span','Applica a:','note-tabella-applica-titolo'),...bottoni);return riga;}
  function verso(nome,cosa,fn){const b=bottone(nome,fn);b.title=cosa+' di questa cella a tutta la '+nome;b.setAttribute('aria-label','Applica a tutta la '+nome);return b;}
  /* Lo sfondo porta con sé il testo che ci si legge sopra (AppuntiTabelle.sfondoCelle): bianco sul
     fondo scuro, e via di nuovo sul fondo chiaro o «senza colore». Il testo scelto a mano resta. */
  function coloraAttiva(key,v){rifai(t=>key==='background'?T.sfondoCelle(t,[[r,c]],v):T.coloraCelle(t,[[r,c]],{color:v}));}
  /* Il campione mostra il colore che la cella HA (suo o ereditato dalla tabella); nella
     tavolozza il primo campione è «Senza colore», che toglie quello della cella. */
  function coloreCella(nome,key){const lab=E('label',null,'presenta-campo'),b=bottone('',()=>ZainoPalette.apri({ancora:b,nome:nome+' della cella',valore:b.value,nessuno:'Senza colore',valido:()=>dialog.open&&s.cur?.file===file,onSelect:v=>{try{coloraAttiva(key,T.coloreScelto(v));}catch(e){errore.textContent=e.message;}}}));
   b.classList.add('zaino-colore');b.setAttribute('aria-label',nome+' della cella');b.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(b,T.coloriVisti(tab,r,c)[key]||'none');
   if(b.value==='none')b.querySelector('span').textContent='Senza colore';lab.append(E('span',nome),b);return lab;}
  // Sotto l'indicazione della cella attiva: i comandi, poi «Applica a:».
  function cellaAttiva(...comandi){const box=E('div',null,'note-tabella-cella-attiva'),riga=E('div',null,'presenta-tipografia');riga.append(...comandi);box.append(dove(),riga);return box;}
  function colore(){const colori=['background','color'];
   const box=cellaAttiva(coloreCella('Testo','color'),coloreCella('Sfondo','background'));
   box.append(applicaA(verso('riga','Testo e sfondo',()=>rifai(t=>T.estendiCella(t,r,c,'riga',colori))),verso('colonna','Testo e sfondo',()=>rifai(t=>T.estendiCella(t,r,c,'colonna',colori))),
    verso(testa()?'intestazione':'tabella','Testo e sfondo',()=>rifai(t=>T.coloriATutta(t,r,c)))));
   opzioni.append(box);}
  function tendina(nome,valore,scelte,fa){const lab=E('label',null,'presenta-campo'),sel=E('select');sel.setAttribute('aria-label',nome);for(const [v,n]of scelte)sel.append(new Option(n,v));sel.value=valore??'';sel.onchange=()=>fa(sel.value||null);lab.append(E('span',nome),sel);return lab;}
  const ORIZZONTALE=[['left','A sinistra'],['center','Al centro'],['right','A destra']],alli=['align','verticalAlign'];
  function allineamenti(){const x=tab.cells?.[r]?.[c]||{};
   const box=cellaAttiva(tendina('Orizzontale',x.align,[['','Come la colonna'],...ORIZZONTALE],v=>rifai(t=>T.coloraCelle(t,[[r,c]],{align:v}))),
    tendina('Verticale',x.verticalAlign,[['','Come la tabella'],['top','In alto'],['middle','Al centro'],['bottom','In basso']],v=>rifai(t=>T.coloraCelle(t,[[r,c]],{verticalAlign:v}))));
   // Per gli allineamenti niente «tabella»: quello di tutta la tabella sta nella sezione Testo.
   box.append(applicaA(verso('riga','Gli allineamenti',()=>rifai(t=>T.estendiCella(t,r,c,'riga',alli))),verso('colonna','Gli allineamenti',()=>rifai(t=>T.estendiCella(t,r,c,'colonna',alli)))));
   opzioni.append(box);}
  /* ---- Il menu «Tabella» -------------------------------------------------------
     La forma della tabella su una miniatura senza testo, coi colori e le proporzioni vere. I
     pallini sopra le colonne e a sinistra delle righe le scelgono; trascinati le spostano, e
     da tastiera lo fanno Alt + frecce sul pallino. Per la scelta: nuova prima o dopo, elimina, e
     l'altezza della riga o la larghezza e l'allineamento della colonna. Sotto, ciò che vale per
     tutte: altezza uguale o automatica, colonne uguali. */
  function pallino(asse,i){const b=E('button',null,'note-tabella-pallino');b.type='button';b.dataset.asse=asse;b.dataset.i=i;
   const nome=(asse==='riga'?'Riga ':'Colonna ')+(i+1);b.setAttribute('aria-label',nome);b.title=nome+' · clic per sceglierla, trascina per spostarla (o Alt + frecce)';
   b.setAttribute('aria-pressed',String(scelta?.asse===asse&&scelta.i===i));
   let trascinato=false;
   b.onclick=()=>{if(trascinato){trascinato=false;return;}scegli(asse,i);};
   b.onkeydown=e=>{if(!e.altKey)return;const passo={riga:{ArrowUp:-1,ArrowDown:1},colonna:{ArrowLeft:-1,ArrowRight:1}}[asse][e.key];if(!passo)return;e.preventDefault();const n=asse==='riga'?tab.rows.length:tab.rows[0].length,a=Math.max(0,Math.min(n-1,i+passo));sposta(asse,i,a);};
   b.onpointerdown=e=>{if(e.button!==0)return;const x0=e.clientX,y0=e.clientY,mini=b.closest('.note-tabella-mini');let a=i,mosso=false;b.setPointerCapture(e.pointerId);
    const fasce=()=>[...mini.querySelectorAll('.note-tabella-pallino[data-asse="'+asse+'"]')].map(p=>{const q=p.getBoundingClientRect();return asse==='riga'?[q.top,q.bottom]:[q.left,q.right];});
    b.onpointermove=m=>{if(!mosso&&Math.hypot(m.clientX-x0,m.clientY-y0)<5)return;mosso=true;a=T.posa(fasce(),asse==='riga'?m.clientY:m.clientX);mini.querySelectorAll('.bersaglio').forEach(p=>p.classList.remove('bersaglio'));mini.querySelector('.note-tabella-pallino[data-asse="'+asse+'"][data-i="'+a+'"]')?.classList.add('bersaglio');mini.classList.add('trascina');};
    b.onpointerup=()=>{b.onpointermove=b.onpointerup=null;mini.classList.remove('trascina');if(mosso){trascinato=true;sposta(asse,i,a);}};};
   return b;}
  function campoMm(nome,valore,fa){const lab=E('label',null,'presenta-campo note-tabella-mm'),input=E('input');input.type='number';input.min=5;input.max=150;input.step=.5;input.placeholder='auto';input.value=valore??'';input.setAttribute('aria-label',nome+' in millimetri');
   input.onchange=()=>{if(input.value===''){fa(null);return;}if(!input.checkValidity()){input.reportValidity();return;}fa(+input.value);};lab.append(E('span',nome+' (mm)'),input);return lab;}
  function pannello(){const box=E('div',null,'note-tabella-scelta');
   if(!scelta){box.append(E('p','Tocca il pallino di una riga o di una colonna per sceglierla; trascinalo per spostarla, o usa Alt + frecce.','note-tabella-nota'));return box;}
   const {asse,i}=scelta,riga=asse==='riga',titolo=riga?'Riga '+(i+1)+(i===0&&tab.header?' · intestazione':''):'Colonna '+(i+1),comandi=E('div',null,'presenta-tipografia');
   comandi.append(bottone('Nuova prima',()=>aggiungi(asse,false)),bottone('Nuova dopo',()=>aggiungi(asse,true)),bottone('Elimina',()=>elimina(asse)));
   for(const b of comandi.children)b.title=b.textContent+' · '+titolo.toLowerCase();
   const misure=E('div',null,'presenta-tipografia');
   if(riga)misure.append(campoMm('Altezza della riga',tab.heights?.[i],v=>rifai(t=>T.altezzaRiga(t,i,v))),bottone('Automatica',()=>rifai(t=>T.altezzaRiga(t,i,null))));
   else{const n=tab.rows[0].length;
    if(n>1){const lab=E('label',null,'presenta-campo'),input=E('input');input.type='number';input.min=5;input.max=95;input.step=1;input.value=Math.round(tab.widths?.[i]??100/n);input.setAttribute('aria-label','Larghezza della colonna in percentuale');
     input.onchange=()=>{if(!input.checkValidity()){input.reportValidity();return;}if(cambiaTabella(t=>T.impostaLarghezza(t,i,+input.value))){disegna();mostra();}};lab.append(E('span','Larghezza %'),input);misure.append(lab);}
    // Vale per tutta la colonna: le celle che avevano un orizzontale proprio lo lasciano.
    misure.append(tendina('Allinea colonna',tab.aligns?.[i],[['','Come la tabella'],...ORIZZONTALE],v=>rifai(t=>T.allineaColonna(t,i,v))));}
   box.append(E('strong',titolo),comandi,misure);return box;}
  function tutte(){const box=E('div',null,'presenta-tipografia note-tabella-tutte');let mm=tab.heights?.find(x=>x!=null)??10;
   box.append(E('strong','Tutta la tabella'),campoMm('Altezza delle righe',mm,v=>{mm=v;}),bottone('Uguale per tutte',()=>{if(mm!=null)rifai(t=>T.altezzaRighe(t,mm));}),bottone('Tutte automatiche',()=>rifai(t=>T.altezzaRighe(t,null))));
   if(tab.rows[0].length>1){const uguali=E('div',null,'note-tabella-uguali');uguali.append(bottone('Colonne uguali',()=>{if(cambiaTabella(t=>T.colonneUguali(t))){disegna();mostra();}}),E('span','Le altre colonne si adattano: il totale resta 100%.','note-tabella-nota'));box.append(uguali);}
   return box;}
  function forme(){const n=tab.rows.length,m=tab.rows[0].length,mini=E('div',null,'note-tabella-mini');
   mini.style.gridTemplateColumns='22px '+(tab.widths?tab.widths.map(w=>w+'fr'):Array(m).fill('1fr')).join(' ');mini.setAttribute('aria-label','Forma della tabella');
   mini.append(E('span'));for(let j=0;j<m;j++)mini.append(pallino('colonna',j));
   for(let i=0;i<n;i++){mini.append(pallino('riga',i));for(let j=0;j<m;j++){const x=E('span',null,'note-tabella-mini-cella'),v=T.coloriVisti(tab,i,j);
    x.classList.toggle('testa',i===0&&tab.header);x.classList.toggle('scelta',!!scelta&&(scelta.asse==='riga'?scelta.i===i:scelta.i===j));x.classList.toggle('attiva',i===r&&j===c);
    if(v.background)x.style.background=v.background;if(tab.heights?.[i])x.style.height=Math.min(44,8+tab.heights[i])+'px';mini.append(x);}}
   const box=E('div',null,'note-tabella-menu');box.append(mini,pannello());opzioni.append(box,tutte());}
  function mostra(){opzioni.replaceChildren();for(const b of sezioni.children)b.setAttribute('aria-selected',String(b.dataset.sezione===sezione));
   if(sezione==='tabella')forme();
   if(sezione==='testo')testo();
   if(sezione==='bordi'){const box=E('div',null,'presenta-tipografia');box.append(campo('Bordi','borderMode',{base:'rows',scelte:[['rows','Righe'],['grid','Griglia'],['none','Nessuno']]}),campo('Tratto','borderStyle',{base:'solid',scelte:[['solid','Continuo'],['dashed','Tratteggiato'],['dotted','Puntinato']]}),campo('Spessore','borderWidth',{base:1,min:0,max:6,step:.5}),campo('Colore dei bordi','borderColor',{tipo:'color',base:'#999999'}));opzioni.append(box);}
   if(sezione==='colore')colore();
   if(sezione==='allineamenti')allineamenti();
  }
  const stile=bottone('Stile',()=>{const lista=E('div',null,'note-tabella-stili');for(const tema of Object.values(M.STILI)){const b=bottone(tema.nome,()=>{tab=T.daTema(tab,tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento));aperto.hidePopover();disegna();mostra();}),sample=E('div',null,'note-tabella-sample');sample.innerHTML=T.html(T.daTema({version:1,header:true,rows:[['A','B'],['1','2'],['3','4']]},tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento)));b.setAttribute('aria-label',tema.nome);b.prepend(sample);lista.append(b);}const b=stile.getBoundingClientRect();popup('note-tabella-presets',lista,b.left,b.bottom+4);});stile.setAttribute('aria-haspopup','menu');
  // La barra: il titolo e «Stile» (l'aspetto di tutta la tabella). Aggiungere, togliere e spostare righe e colonne sta nel menu «Tabella».
  bar.append(E('strong','Tabella'),stile);
  const piede=E('div',null,'tbar note-tabella-piede'),applica=bottone('Applica',()=>{
   try{if(s.versione!==versione||s.cur?.file!==file||cm.getValue()!==originale)throw Error('L’appunto è cambiato. Chiudi e riapri la tabella.');
    cm.replaceRange((nuovo?'\n\n':'')+T.scrivi(tab)+(nuovo?'\n\n':''),from,to,'+tabella');noteAnteprimaRidisegna(s);dialog.close();
   }catch(e){errore.textContent=e.message;}
  });applica.classList.add('acc');piede.append(E('span',null,'tbspazio'),bottone('Annulla',()=>dialog.close()),applica);
  sezioni.setAttribute('role','tablist');for(const [id,n]of [['tabella','Tabella'],['testo','Testo'],['bordi','Bordi'],['colore','Colore'],['allineamenti','Allineamenti']]){const b=bottone(n,()=>{sezione=id;mostra();});b.dataset.sezione=id;b.setAttribute('role','tab');sezioni.append(b);}
  const header=E('label',null,'note-tabella-intestazione'),check=E('input');check.type='checkbox';check.checked=tab.header;check.onchange=()=>{tab.header=check.checked;aggiornaCelle();};header.append(check,E('span','Prima riga di intestazione'));opzioni.id='noteTabellaOpzioni';opzioni.setAttribute('role','tabpanel');
  dialog.setAttribute('aria-label','Modifica tabella negli appunti');dialog.append(bar,sezioni,opzioni,header,griglia,errore,piede);dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);disegna();mostra();dialog.showModal();griglia.querySelector('textarea').focus();
 }
 function incolla(e){
  const s=noteStatoDaNodo(e.target);if(!s?.cur||!s.mde||e.target.closest('.editor-toolbar'))return;
  const testo=e.clipboardData?.getData('text/plain')||'';if(!testo.startsWith('```zaino-tabella\n'))return;
  e.preventDefault();e.stopPropagation();try{const t=T.leggi(testo.split('\n'));if(!t||t.fine!==testo.trim().split('\n').length-1)throw Error('Tabella copiata non valida.');mdbChiudi(true,s);s.mde.codemirror.replaceSelection('\n\n'+T.scrivi(t.tabella)+'\n\n','end','+tabella');noteAnteprimaRidisegna(s);}catch(err){toast('Tabella non incollata: '+err.message,false);}
 }
 document.addEventListener('paste',incolla,true);
 window.AppuntiTabelleUI={apri};
}());
