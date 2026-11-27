/* Il pannello usa le stesse operazioni della mappa: una scelta, un Undo. */
(function(){
 'use strict';const A=MappaAspetto,E=(t,txt,cls)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cls)e.className=cls;return e;},host=document.getElementById('mAspetto'),campi={},preset=[];
 const linee=document.getElementById('mLinee');
 if(linee){linee.setAttribute('aria-label','Forma delle freccie');const contenitore=linee.parentElement;contenitore.append(ZainoTipografia.veste(linee,'freccia'));}
 function cambia(fn){if(!mappaMie()||!MAPPA.mia.grafo)return;try{mappaAnnullabile('Aspetto della mappa');MAPPA.vista=fn(MAPPA.vista);mappaVistaCambiata();mappaTocca();mappaSincronizzaComandi();mappaRidisegna();}catch(e){toast(e.message,false);}}
 function valore(k,v){cambia(vista=>{
  const prima=A.normalizza(vista.aspetto),mod={...prima,[k]:v};
  if(k==='spessore' && prima.spessoreLink===undefined && +v!==prima.spessore)mod.spessoreLink=prima.spessore;
  return {...vista,aspetto:A.normalizza(mod)};
 });}
 const dettagli=E('details'),titolo=E('summary','Stile e sfondo');dettagli.open=true;const griglia=E('div',null,'mappa-preset');
 function galleria(){
  griglia.replaceChildren();preset.length=0;
  let raccolta;try{raccolta=ZainoRaccolta.elenco('mappa');}catch(e){toast(e.message,false);return;}
  for(const r of raccolta){const p=r.pacchetto,b=E('button',null,'tbtn mappa-preset-voce');b.type='button';b.dataset.stileId=r.id;
   if(r.id.startsWith('mappa-'))b.dataset.preset=r.id.slice(6);
   const a=A.normalizza(p.stile),campione=E('span',null,'mappa-preset-campione');campione.style.background=a.carta||'var(--bg)';
   const miniatura=E('img');miniatura.alt='';miniatura.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 48"><path d="M36 24H84" stroke="'+(a.legame||'#64748b')+'" stroke-width="'+(a.spessoreLink??a.spessore)+'"/><rect x="4" y="10" width="38" height="28" rx="'+a.raggio+'" fill="'+(a.nodo||'#ffffff')+'" stroke="'+(a.bordo||'#64748b')+'"/><rect x="78" y="10" width="38" height="28" rx="'+a.raggio+'" fill="'+(a.nodo||'#ffffff')+'" stroke="'+(a.bordo||'#64748b')+'"/></svg>');campione.append(miniatura);
   b.append(campione,E('span',p.nome));b.onclick=async()=>{const file=MAPPA.mia.file,z=corsoAttivo();const res=await vault.stili.verifica('mappa',JSON.stringify(p));if(!res.stile){toast(res.error,false);return;}if(file!==MAPPA.mia.file||z!==corsoAttivo())return;cambia(v=>{const n=ZainoStili.vista(v,p.stile);if(b.dataset.preset)n.aspetto.preset=b.dataset.preset;return n;});};griglia.append(b);preset.push(b);
  }
 }
 galleria();window.addEventListener('zaino-stili-cambiati',()=>{galleria();sincronizza();});
 const form=E('div',null,'mappa-aspetto-campi');
 function select(k,nome,voci){const tipo=({font:'font',pesoNodo:'peso',pesoLink:'peso',interlineaNodo:'interlinea'})[k];const lab=E('label',nome),s=E('select');s.setAttribute('aria-label',nome);s.dataset.aspetto=k;for(const [v,n]of voci)s.append(new Option(n,v));s.onchange=()=>valore(k,s.value);lab.append(tipo?ZainoTipografia.veste(s,tipo):s);campi[k]=s;}
 select('tratto','Tratto dei riquadri',[['regolare','Regolare'],['squig','Squig'],['drawably','Drawably']]);select('font','Font della mappa',Object.entries(PresentaModello.CARATTERI).map(([k,v])=>[k,v.nome]));
 select('pesoNodo','Peso testo dei nodi',[]);
 select('pesoLink','Peso del testo dei nessi',[]);
 select('interlineaNodo','Interlinea dei nodi',[[1.25,'1,25'],...[1,1.15,1.5,2].map(n=>[n,String(n).replace('.',',')])]);
 const allineamento=ZainoTipografia.sceltaAllineamento('Allineamento dei nodi','center',false,v=>valore('allineamentoNodo',v));
 const etichettaAllineamento=E('label','Allineamento dei nodi');
 etichettaAllineamento.append(allineamento);
 campi.allineamentoNodo=allineamento.querySelector('select');
 campi.allineamentoNodo.dataset.aspetto='allineamentoNodo';
 select('sfondo','Sfondo',Object.entries(A.SFONDI));select('fusione','Fusione dei contenuti',[['normal','Normale'],['multiply','Moltiplica']]);campi.fusione.title='Applica la fusione a nodi, immagini, testi e collegamenti sopra lo sfondo della mappa.';
 const condivisi=new Option('Sfondi del vault…','raccolta');campi.sfondo.add(condivisi);
 const scegliTipoSfondo=campi.sfondo.onchange;
 campi.sfondo.onchange=()=>{
  if(campi.sfondo.value!=='raccolta'){scegliTipoSfondo();return;}
  sincronizza();
  if(window.apriSfondiDemo){window.apriSfondiDemo();return;}
  const file=MAPPA.mia.file,z=corsoAttivo();
  ZainoSfondiUI.apri({tipo:'mappa',valore:MAPPA.vista.aspetto?.sfondoPersonale,conferma:sfondo=>{
   if(MAPPA.mia.file!==file||corsoAttivo()!==z)throw Error('La mappa aperta è cambiata.');
   cambia(v=>({...v,aspetto:A.normalizza({...v.aspetto,sfondo:'personale',sfondoPersonale:sfondo})}));
  }});
 };
 for(const [k,n]of [['carta','Colore dello sfondo'],['segno','Puntini e linee'],['nodo','Fondo dei nodi'],['testo','Colore del testo dei nodi'],['testoLink','Colore del testo dei nessi'],['bordo','Bordi dei nodi neutri'],['legame','Collegamenti']]){const lab=E('label',n),i=E('button',null,'tbtn zaino-colore');i.type='button';i.setAttribute('aria-label',n);i.setAttribute('aria-haspopup','dialog');i.dataset.aspetto=k;i.onclick=()=>{const file=MAPPA.mia.file,corso=corsoAttivo();ZainoPalette.apri({ancora:i,nome:n,valore:i.value,azioni:k==='testoLink'?[['Dalla relazione',()=>valore(k,''),!i.value]]:[],nessuno:k==='nodo'?'Senza sfondo':k==='bordo'?'Senza bordo':null,valido:()=>MAPPA.mia.file===file&&corsoAttivo()===corso,onSelect:v=>valore(k,v)});};lab.append(i);campi[k]=i;}
 for(const [k,n,min,max,step]of [['raggio','Smusso angoli',0,24,1],['spessore','Spessore dei riquadri',.5,4,.5],['spessoreLink','Spessore delle freccie',.5,4,.5],['freccia','Frecce',3,20,1],['passo','Distanza del pattern',12,64,2]]){
  const i=E('input'),lab=ZainoCampi.numeroPx(i,n,min,max,step);
  i.dataset.aspetto=k;i.onchange=()=>{if(i.value&&i.reportValidity())valore(k,+i.value);};
  campi[k]=i;
 }
 function gruppo(nome,chiave,voci){
  const gruppo=E('fieldset',null,'mappa-gruppo');gruppo.dataset.gruppo=chiave;
  gruppo.append(E('legend',nome));
  const riga=E('div',null,'mappa-aspetto-riga');
  for(const [k,titolo] of voci){
   const lab=campi[k].closest('label');lab.firstChild.textContent=titolo;riga.append(lab);
  }
  gruppo.append(riga);return gruppo;
 }
 function sezione(nome,chiave,...gruppi){
  const sezione=E('section',null,'mappa-sezione');sezione.dataset.sezione=chiave;
  const titolo=E('h3',nome);sezione.setAttribute('aria-label',nome);sezione.append(titolo,...gruppi);form.append(sezione);
 }
 sezione('Testi','font',
  gruppo('Testi','comune',[['font',''],['allineamentoNodo',''],['interlineaNodo','']]),
  gruppo('Nodi','nodi',[['pesoNodo','Peso'],['testo','Colore']]),gruppo('Nessi','testo-link',[['pesoLink','Peso'],['testoLink','Colore']]));
 sezione('Nodi','forme',
  gruppo('Nodi','riquadri',[['tratto','Tratto'],['raggio','Smusso'],['spessore','Spessore'],['bordo','Neutri'],['nodo','Sfondo'],['fusione','Fusione']]),
  gruppo('Freccie','link',[['spessoreLink','Spessore'],['freccia','Freccia'],['legame','Colore']]));
 sezione('Sfondo','sfondo',gruppo('Sfondo','carta',[['sfondo','Tipo'],['passo','Distanza'],['carta','Sfondo'],['segno','Pattern']]));
 campi.freccia.title='Dimensione base con tratto da 1 px. La punta cresce insieme allo spessore dei tratti.';
 const community=E('button','Stili della community…','tbtn');community.type='button';
 community.onclick=()=>{const file=MAPPA.mia.file,z=corsoAttivo();
  ZainoStiliUI.apri({tipo:'mappa',nome:'Stile mappa',stile:ZainoStili.mappa(MAPPA.vista),destinazione:'Applica alla mappa aperta. Puoi annullare la modifica.',
   valido:()=>mappaMie()&&!!MAPPA.mia.grafo&&MAPPA.mia.file===file&&corsoAttivo()===z,applica:p=>cambia(v=>ZainoStili.vista(v,p.stile))});};
 const tuning=E('button','Gestisci in TUNING','tbtn');tuning.type='button';tuning.onclick=()=>{closePops();ZainoTuning.apri('mappa');};
 dettagli.append(titolo,griglia,form,community,tuning);host.append(dettagli);
 function sincronizza(){
  const v=A.normalizza(MAPPA.vista.aspetto),t=A.tema(v,mappaTema()),attiva=mappaMie()&&!!MAPPA.mia.grafo;
  const fallback={carta:t.bg,segno:'#d4d7dc',nodo:t.panel,testo:t.ink,bordo:t.line,legame:t.muted};
  community.disabled=!attiva;
  campi.sfondo.querySelector('[value=personale]').disabled=!v.sfondoPersonale;
  for(const b of preset){b.disabled=!attiva;b.setAttribute('aria-pressed',String(v.preset===b.dataset.preset));}
  for(const [k,c] of Object.entries(campi)){
   c.disabled=!attiva||(k==='carta'&&v.sfondo.startsWith('carta-'))||(['segno','passo'].includes(k)&&!['punti','linee'].includes(v.sfondo));
   const valore=k==='font'?PresentaModello.fontVisibile(v.font):k==='spessoreLink'?(v.spessoreLink??v.spessore):v[k]===''?(fallback[k]||''):v[k];
   if(k==='pesoNodo'||k==='pesoLink'){
    ZainoTipografia.aggiornaPesi(c,v.font,v[k],'Dallo stile');
   }else if(k==='testoLink'&&!valore){
    c.value='';delete c.dataset.colore;c.textContent='Dalla relazione';c.title='Colore definito dal tipo di relazione';
   }else if(c.tagName==='BUTTON'){
    ZainoPalette.campione(c,valore);
   }else{
    c.value=valore??(k==='allineamentoNodo'?'center':k==='interlineaNodo'?1.25:'');
    if(c.tagName==='SELECT')ZainoTipografia.aggiornaScelta(c);
   }
  }
 }
 window.MappaAspettoUI={sincronizza};sincronizza();
}());
