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
  let r=0,c=0,attivo,sezione='testo',aperto;
  function popup(classe,contenuto,x,y){aperto?.remove();const pop=E('div',null,'popmenu presenta-menu '+classe);pop.popover='auto';pop.append(contenuto);dialog.append(pop);pop.showPopover();const b=pop.getBoundingClientRect();pop.style.left=Math.max(8,Math.min(x,innerWidth-b.width-8))+'px';pop.style.top=Math.max(8,Math.min(y,innerHeight-b.height-8))+'px';pop.addEventListener('toggle',e=>{if(e.newState==='closed')pop.remove();});aperto=pop;return pop;}
  const typo=ZainoTipografia.crea({popup,contesto:()=>()=>dialog.open});
  function aggiornaCelle(){for(const area of griglia.querySelectorAll('textarea')){const i=+area.dataset.riga,st=tab.style;Object.assign(area.style,{fontFamily:st.font||M.CARATTERI.zaino.css,fontSize:(st.size||17)+'px',fontWeight:st.weight||(st.bold?700:400),fontStyle:st.italic?'italic':'normal',textDecoration:st.underline?'underline':'none',textAlign:st.align||'left',lineHeight:st.lineHeight||1.4,color:!i&&tab.header?st.headerColor||st.color||'var(--ink)':st.color||'var(--ink)',background:!i&&tab.header?st.headerBackground||st.background||'var(--bg)':st.background||'var(--bg)'});
   // Versione 2: il colore della cella vince su quello della tabella, come nella resa.
   const j=+area.dataset.colonna,x=tab.cells?.[i]?.[j];if(x?.background)area.style.background=x.background;if(x?.color)area.style.color=x.color;
   area.style.textAlign=x?.align||tab.aligns?.[j]||st.align||'left';
   area.classList.toggle('attiva',i===r&&+area.dataset.colonna===c);}}
  function disegna(){griglia.replaceChildren();griglia.style.gridTemplateColumns=tab.widths?tab.widths.map(w=>'minmax(90px,'+w+'fr)').join(' '):'repeat('+tab.rows[0].length+',minmax(120px,1fr))';tab.rows.forEach((row,i)=>row.forEach((v,j)=>{const lab=E('label','Riga '+(i+1)+' · Colonna '+(j+1)),area=E('textarea');area.value=v;area.dataset.riga=i;area.dataset.colonna=j;area.title=aiuto;area.setAttribute('aria-label',lab.textContent);area.oninput=()=>tab.rows[i][j]=area.value;area.onfocus=()=>{const cambiata=r!==i||c!==j;r=i;c=j;attivo=area;aggiornaCelle();if(cambiata&&['colore','allineamenti','colonne'].includes(sezione))mostra();};lab.append(area);griglia.append(lab);}));aggiornaCelle();attivo=griglia.children[r*tab.rows[0].length+c]?.querySelector('textarea');}
  function cambia(k,v){tab.style[k]=v;aggiornaCelle();}
  function aggiungi(asse,dopo){try{if(asse==='riga')tab=T.inserisciRiga(tab,r+(dopo?1:0));else tab=T.inserisciColonna(tab,c+(dopo?1:0));}catch(e){errore.textContent=e.message;return;}if(dopo){if(asse==='riga')r++;else c++;}disegna();attivo?.focus();}
  function elimina(asse){if((asse==='riga'?tab.rows.length:tab.rows[0].length)<=1)return;const pieni=asse==='riga'?tab.rows[r].some(Boolean):tab.rows.some(row=>row[c]);if(pieni&&!confirm('Eliminare '+asse+' e contenuto?'))return;// Le operazioni di forma stanno nel modulo: colori e larghezze (versione 2) seguono righe e colonne.
  if(asse==='riga'){tab=T.eliminaRiga(tab,r);r=Math.max(0,r-1);}else{tab=T.eliminaColonna(tab,c);c=Math.max(0,c-1);}disegna();attivo?.focus();}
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
  function coloraAttiva(key,v){const colori={[key]:v};
   /* Su un fondo scuro il testo diventa bianco da solo, se non ne è stato scelto uno. Chi
      decide «scuro» è il contrasto di PRESENTA; il colore scritto è il bianco della tavolozza
      Tailwind (#ffffff), non il #fbfbfa del contrasto, che nella tavolozza sarebbe «≈ zinc-50». */
   if(key==='background'&&v&&!tab.cells?.[r]?.[c]?.color&&!/^#16181d$/i.test(M.contrasto(v)))colori.color='#ffffff';
   rifai(t=>T.coloraCelle(t,[[r,c]],colori));}
  /* Il campione mostra il colore che la cella HA (suo o ereditato dalla tabella); nella
     tavolozza il primo campione è «Senza colore», che toglie quello della cella. */
  function coloreCella(nome,key){const lab=E('label',null,'presenta-campo'),b=bottone('',()=>ZainoPalette.apri({ancora:b,nome:nome+' della cella',valore:b.value,nessuno:'Senza colore',valido:()=>dialog.open&&s.cur?.file===file,onSelect:v=>{try{coloraAttiva(key,T.coloreScelto(v));}catch(e){errore.textContent=e.message;}}}));
   b.classList.add('zaino-colore');b.setAttribute('aria-label',nome+' della cella');b.setAttribute('aria-haspopup','dialog');ZainoPalette.campione(b,T.coloriVisti(tab,r,c)[key]||'none');
   if(b.value==='none')b.querySelector('span').textContent='Senza colore';lab.append(E('span',nome),b);return lab;}
  function colore(){const box=E('div',null,'presenta-tipografia note-tabella-cella-attiva');
   box.append(dove(),coloreCella('Testo','color'),coloreCella('Sfondo','background'),
    bottone('Uguale a tutta la riga',()=>rifai(t=>T.estendiCella(t,r,c,'riga',['background','color']))),
    bottone('Uguale a tutta la colonna',()=>rifai(t=>T.estendiCella(t,r,c,'colonna',['background','color']))),
    bottone(testa()?'Uguale a tutta l’intestazione':'Uguale a tutta la tabella',()=>rifai(t=>T.coloriATutta(t,r,c))));
   opzioni.append(box);}
  function scelta(nome,valore,scelte,fa){const lab=E('label',null,'presenta-campo'),sel=E('select');sel.setAttribute('aria-label',nome);for(const [v,n]of scelte)sel.append(new Option(n,v));sel.value=valore??'';sel.onchange=()=>fa(sel.value||null);lab.append(E('span',nome),sel);return lab;}
  const ORIZZONTALE=[['left','A sinistra'],['center','Al centro'],['right','A destra']];
  function allineamenti(){const box=E('div',null,'presenta-tipografia note-tabella-cella-attiva'),x=tab.cells?.[r]?.[c]||{};
   box.append(dove(),scelta('Orizzontale',x.align,[['','Come la colonna'],...ORIZZONTALE],v=>rifai(t=>T.coloraCelle(t,[[r,c]],{align:v}))),
    scelta('Verticale',x.verticalAlign,[['','Come la tabella'],['top','In alto'],['middle','Al centro'],['bottom','In basso']],v=>rifai(t=>T.coloraCelle(t,[[r,c]],{verticalAlign:v}))),
    bottone('Uguale a tutta la riga',()=>rifai(t=>T.estendiCella(t,r,c,'riga',['align','verticalAlign']))),
    bottone('Uguale a tutta la colonna',()=>rifai(t=>T.estendiCella(t,r,c,'colonna',['align','verticalAlign']))));
   opzioni.append(box);}
  function colonne(){const n=tab.rows[0].length,box=E('div',null,'presenta-tipografia note-tabella-colonne');
   if(n<2)box.append(E('span','Con una colonna sola la larghezza è tutta la tabella.','note-tabella-nota'));
   else{tab.rows[0].forEach((_,j)=>{const lab=E('label',null,'presenta-campo'+(j===c?' attiva':'')),input=E('input');input.type='number';input.min=5;input.max=95;input.step=1;input.value=Math.round(tab.widths?.[j]??100/n);input.setAttribute('aria-label','Larghezza della colonna '+(j+1)+' in percentuale');
     input.onchange=()=>{if(!input.checkValidity()){input.reportValidity();return;}if(cambiaTabella(t=>T.impostaLarghezza(t,j,+input.value))){disegna();mostra();}};lab.append(E('span','Colonna '+(j+1)+' %'),input);box.append(lab);});
    // Il bottone e la sua spiegazione su una riga sola, alla misura dei campi: prima la nota stava più in alto del bottone.
    const uguali=E('div',null,'note-tabella-uguali');uguali.append(bottone('Colonne uguali',()=>{if(cambiaTabella(t=>T.colonneUguali(t))){disegna();mostra();}}),E('span','Le altre colonne si adattano: il totale resta 100%.','note-tabella-nota'));box.append(uguali);}
   /* UN comando per allineare, sulla colonna della cella attiva (quella col numero evidenziato
      qui sopra), invece di una tendina per ogni colonna. */
   const allinea=scelta('Allinea colonna',tab.aligns?.[c],[['','Come la tabella'],...ORIZZONTALE],v=>rifai(t=>T.allineaColonna(t,c,v)));
   allinea.classList.add('note-tabella-allinea');allinea.title='Vale per tutta la colonna '+(c+1)+', quella della cella attiva';allinea.querySelector('span').textContent='Allinea colonna · la '+(c+1);
   const due=E('div');due.append(box,allinea);opzioni.append(due);}
  function mostra(){opzioni.replaceChildren();for(const b of sezioni.children)b.setAttribute('aria-selected',String(b.dataset.sezione===sezione));if(sezione==='testo')testo();
   if(sezione==='bordi'){const box=E('div',null,'presenta-tipografia');box.append(campo('Bordi','borderMode',{base:'rows',scelte:[['rows','Righe'],['grid','Griglia'],['none','Nessuno']]}),campo('Tratto','borderStyle',{base:'solid',scelte:[['solid','Continuo'],['dashed','Tratteggiato'],['dotted','Puntinato']]}),campo('Spessore','borderWidth',{base:1,min:0,max:6,step:.5}),campo('Colore dei bordi','borderColor',{tipo:'color',base:'#999999'}));opzioni.append(box);}
   if(sezione==='colore')colore();
   if(sezione==='allineamenti')allineamenti();
   if(sezione==='colonne')colonne();
  }
  const stile=bottone('Stile',()=>{const lista=E('div',null,'note-tabella-stili');for(const tema of Object.values(M.STILI)){const b=bottone(tema.nome,()=>{tab=T.daTema(tab,tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento));aperto.hidePopover();disegna();mostra();}),sample=E('div',null,'note-tabella-sample');sample.innerHTML=T.html(T.daTema({version:1,header:true,rows:[['A','B'],['1','2'],['3','4']]},tema,M.CARATTERI[tema.font].css,M.contrasto(tema.accento)));b.setAttribute('aria-label',tema.nome);b.prepend(sample);lista.append(b);}const b=stile.getBoundingClientRect();popup('note-tabella-presets',lista,b.left,b.bottom+4);});stile.setAttribute('aria-haspopup','menu');
  bar.append(E('strong','Tabella'),...[['riga',false,'+ Riga sopra','sopra la cella attiva'],['riga',true,'+ Riga sotto','sotto la cella attiva'],['colonna',false,'+ Colonna a sinistra','a sinistra della cella attiva'],['colonna',true,'+ Colonna a destra','a destra della cella attiva']].map(([asse,dopo,nome,dove])=>{const b=bottone(nome,()=>aggiungi(asse,dopo));b.title='Aggiunge una '+asse+' '+dove;return b;}),bottone('Elimina riga',()=>elimina('riga')),bottone('Elimina colonna',()=>elimina('colonna')),stile);
  const piede=E('div',null,'tbar note-tabella-piede'),applica=bottone('Applica',()=>{
   try{if(s.versione!==versione||s.cur?.file!==file||cm.getValue()!==originale)throw Error('L’appunto è cambiato. Chiudi e riapri la tabella.');
    cm.replaceRange((nuovo?'\n\n':'')+T.scrivi(tab)+(nuovo?'\n\n':''),from,to,'+tabella');noteAnteprimaRidisegna(s);dialog.close();
   }catch(e){errore.textContent=e.message;}
  });applica.classList.add('acc');piede.append(E('span',null,'tbspazio'),bottone('Annulla',()=>dialog.close()),applica);
  sezioni.setAttribute('role','tablist');for(const [id,n]of [['testo','Testo'],['bordi','Bordi'],['colore','Colore'],['allineamenti','Allineamenti'],['colonne','Colonne']]){const b=bottone(n,()=>{sezione=id;mostra();});b.dataset.sezione=id;b.setAttribute('role','tab');sezioni.append(b);}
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
