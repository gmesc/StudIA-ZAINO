'use strict';
/* L'editor delle tabelle è UNO, per APPUNTI e per PRESENTA, e una slide conserva TUTTA la tabella
   (decisione dell'utente del 17 novembre 2026: «estendi anche a PRESENTA l'editor delle tabelle di
   APPUNTI»). Qui si prova la parte pura: il ponte fra il blocco di una slide e la tabella dell'editor
   (AppuntiTabelle.delBlocco, daBlocco, aBlocco), il disegno unico (AppuntiTabelle.html in modo
   «eredita», chiamato da reveal-adapter.js), e la versione della presentazione.
   Quattro promesse:
   1. le presentazioni che esistono restano IDENTICHE — il blocco byte per byte, la slide regola per
      regola — anche nel caso peggiore (20×10, Markdown, formule, link, a capo);
   2. ogni impostazione dell'editor si conserva nel blocco e cambia davvero l'HTML della slide;
   3. la versione 2 c'è solo quando serve, e una ZAINO di prima la rifiuta dicendolo;
   4. un campo sconosciuto o nel posto sbagliato si rifiuta col suo nome, non si perde. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),T=require('../App/assets/appunti/tabelle'),M=require('../App/assets/presentazioni/modello'),C=require('../App/assets/presentazioni/reveal-adapter'),V=require('../lib/validate').validatePresentazione;
const copia=x=>JSON.parse(JSON.stringify(x)),ID='aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',OK={ok:true,errors:[]};
function documento(blocco){const d=M.crea('11111111-2222-3333-4444-555555555555');d.stacks[0].slides[0].blocks.push({id:ID,type:'table',slot:'body',...blocco});d.schemaVersion=M.versione(d);A.deepEqual(V(d),OK);return d;}
const blocco=d=>d.stacks[0].slides[0].blocks.find(b=>b.id===ID);
const tabella=d=>{const h=C.compila(d).html,i=h.indexOf('<table',h.indexOf('data-block-id="'+ID+'"'));return h.slice(i,h.indexOf('</table>',i)+8);};
const involucro=d=>{const h=C.compila(d).html,i=h.indexOf('<div class="presenta-blocco"');return h.slice(i,h.indexOf('<table',i));};
const salva=(d,nuovo)=>M.applica(d,{tipo:'blocco',slideId:d.stacks[0].slides[0].id,blockId:ID,block:nuovo});
// Dall'editor al documento: la tabella modificata diventa il blocco nuovo, con UNA operazione.
const modifica=(d,cambia)=>{const b=blocco(d),t=T.daBlocco(b,M.CARATTERI);cambia(t);const dopo=salva(d,T.aBlocco(t,b,M.CARATTERI));A.deepEqual(V(dopo),OK);return dopo;};

// ---- 1. Il caso peggiore di oggi resta identico: il blocco, la versione, la slide ---------------
{
 /* 20 righe × 10 colonne, il massimo di PRESENTA, con tutto ciò che una cella sa contenere, e uno stile
    che ha anche ciò che l'editor non tocca (riquadro, posizione) e i «false» scritti. */
 const ricche=['**Organismo**','_Regno_','`cod`','[link](https://example.org)','$x^2$','riga uno\nriga due','<b>non html</b>','~~no~~','a | b',''];
 const righe=Array.from({length:20},(_,i)=>ricche.map((c,j)=>i%3?c+' '+i+'.'+j:c));
 const stile={box:{x:7,y:20,width:86,height:50},verticalAlign:'center',fontFamily:'atkinson-next',fontSize:36,fontWeight:300,bold:false,italic:false,underline:true,lineHeight:1.15,align:'right',color:'#0f766e'};
 const d=documento({table:righe,style:stile}),b=blocco(d),prima=copia(b);
 A.equal(d.schemaVersion,1);
 const t=T.daBlocco(b,M.CARATTERI);
 A.deepEqual(t.rows,righe);A.notEqual(t.rows[0],b.table[0],'l’editor lavora su una copia');A.equal(t.header,true);
 A.deepEqual(t.style,{font:M.CARATTERI['atkinson-next'].css,size:36,weight:300,underline:true,lineHeight:1.15,align:'right',color:'#0f766e'});
 const nuovo=T.aBlocco(t,b,M.CARATTERI);
 A.deepEqual(nuovo,prima,'aperta e applicata senza toccare niente: il blocco è identico');A.equal(JSON.stringify(nuovo),JSON.stringify(prima),'anche nell’ordine delle chiavi: il file resta byte per byte');
 A.equal('tabella' in nuovo,false);A.deepEqual(b,prima,'e il blocco di partenza non è stato toccato');
 const dopo=salva(d,nuovo);A.equal(dopo.schemaVersion,1,'la presentazione resta versione 1');A.equal(tabella(dopo),tabella(d));
 /* ⚠️ La slide: il disegno nuovo è quello di PRIMA più regole che dicevano già la stessa cosa. Il codice
    di prima scriveva <table><tr><th>…; quello di adesso aggiunge classe, thead/tbody e, in ogni cella,
    il filetto e il margine che deck.css dava già a ogni cella di una slide. Tolte quelle, è lo stesso testo. */
 const R=require('../App/assets/presentazioni/reveal-adapter'),cella=c=>R.markdown(c,[],ID,true);
 const diPrima='<table>'+righe.map((r,i)=>'<tr>'+r.map(c=>'<'+(i?'td':'th')+'>'+cella(c)+'</'+(i?'td':'th')+'>').join('')+'</tr>').join('')+'</table>';
 const CELLA=' style="border:0;border-bottom:1px solid var(--muted);padding:8px;"',TAB=' class="note-tabella" style="border-collapse:collapse;width:100%;"';
 const adesso=tabella(d);A(adesso.includes(TAB)&&adesso.includes('<th'+CELLA+'>'));
 A.equal(adesso.replace(TAB,'').replaceAll(CELLA,'').replace(/<\/?(?:thead|tbody)>/g,''),diPrima,'il disegno nuovo è quello di prima, più regole che deck.css dava già');
 const css=fs.readFileSync(path.join(__dirname,'../App/assets/presentazioni/deck.css'),'utf8');
 A.match(css,/\.presenta-slide table\{border-collapse:collapse;width:100%\}/);A.match(css,/\.presenta-slide td,\.presenta-slide th\{border-bottom:1px solid var\(--muted\);padding:8px\}/);
 // Il testo lo veste il blocco, come prima: l'involucro non cambia, e nella tabella non c'è né corpo né font.
 A.match(involucro(d),/font-size:36px;.*--peso-testo:300;.*text-align:right/);A.doesNotMatch(adesso,/font-size|font-family|text-align|vertical-align/);
 // Un blocco senza stile resta senza stile: non nasce una chiave vuota.
 const nudo=blocco(documento({table:[['a','b'],['c','d']]}));A.equal(JSON.stringify(T.aBlocco(T.daBlocco(nudo,M.CARATTERI),nudo,M.CARATTERI)),JSON.stringify(nudo));
}

// ---- 2. Ogni impostazione dell'editor si conserva e cambia la slide -----------------------------
{
 const base=documento({table:[['a','b'],['c','d'],['e','f']],style:{box:{x:7,y:20,width:86,height:50}}}),h0=tabella(base),i0=involucro(base);
 // Le voci di TESTO stanno nello stile del blocco (la casa che usano già i comandi di PRESENTA), non nella tabella.
 const testo=[['font',t=>t.style.font=M.CARATTERI.georgia.css,/font-family:Georgia/,{fontFamily:'georgia'}],['dimensione',t=>t.style.size=140,/font-size:140px/,{fontSize:140}],
  ['peso',t=>{t.style.weight=800;t.style.bold=true;},/--peso-testo:800/,{fontWeight:800,bold:true}],['grassetto',t=>t.style.bold=true,/--peso-testo:700/,{bold:true}],
  ['corsivo',t=>t.style.italic=true,/font-style:italic/,{italic:true}],['sottolineato',t=>t.style.underline=true,/--sottolineato-testo:underline/,{underline:true}],
  ['interlinea',t=>t.style.lineHeight=1.6,/--interlinea:1\.6/,{lineHeight:1.6}],['allineamento',t=>t.style.align='center',/text-align:center/,{align:'center'}],['colore del testo',t=>t.style.color='#b91c1c',/color:#b91c1c/,{color:'#b91c1c'}]];
 for(const [nome,cambia,atteso,stile] of testo){const d=modifica(base,cambia),b=blocco(d);A.notEqual(involucro(d),i0,nome+': la slide cambia');A.match(involucro(d),atteso,nome);
  A.deepEqual(b.style,{...blocco(base).style,...stile},nome+': nello stile del blocco');A.equal('tabella' in b,false,nome+': non serve la tabella ricca');A.equal(d.schemaVersion,1,nome+': la presentazione resta versione 1');}
 // Tutto il RESTO sta in `tabella`, porta la presentazione in versione 2, e la slide lo disegna.
 const ricche=[
  ['senza intestazione',t=>t.header=false,h=>!/<th/.test(h)&&!/<thead/.test(h),{header:false}],
  ['bordi a griglia',t=>t.style.borderMode='grid',/border:1px solid var\(--muted\)/,{style:{borderMode:'grid'}}],
  ['nessun bordo',t=>t.style.borderMode='none',h=>!/border(?:-bottom)?:\d+px/.test(h),{style:{borderMode:'none'}}],
  ['tratto e distanza',t=>{t.style.borderStyle='dashed';t.style.borderGap=4;},/repeating-linear-gradient\(90deg,var\(--muted\)/,{style:{borderStyle:'dashed',borderGap:4}}],
  ['spessore',t=>t.style.borderWidth=3,/border-bottom:3px solid/,{style:{borderWidth:3}}],
  ['colore dei bordi',t=>t.style.borderColor='#ff0000',/border-bottom:1px solid #ff0000/,{style:{borderColor:'#ff0000'}}],
  ['sfondo della tabella',t=>t.style.background='#fef3c7',/<table[^>]*background-color:#fef3c7/,{style:{background:'#fef3c7'}}],
  ['intestazione colorata',t=>{t.style.headerBackground='#0f766e';t.style.headerColor='#ffffff';},/<th[^>]*background-color:#0f766e;color:#ffffff/,{style:{headerBackground:'#0f766e',headerColor:'#ffffff'}}],
  ['Codice',t=>t.style.code=true,/<table[^>]*font-family:ui-monospace/,{style:{code:true}}],
  ['posizione nella cella',t=>t.style.verticalAlign='bottom',/vertical-align:bottom/,{style:{verticalAlign:'bottom'}}],
  ['larghezze',t=>Object.assign(t,T.impostaLarghezza(t,0,30)),/table-layout:fixed.*<col style="width:30%"><col style="width:70%">/,{widths:[30,70]}],
  ['altezza di una riga',t=>Object.assign(t,T.altezzaRiga(t,1,40)),/<tr style="height:40mm">/,{heights:[null,40,null]}],
  ['celle unite',t=>Object.assign(t,T.unisci(t,1,0,2,0)),/<td rowspan="2"/,{merge:[[1,0,2,1]]}],
  ['colore di una cella',t=>Object.assign(t,T.coloraCelle(t,[[1,1]],{background:'#000000',color:'#ffffff'})),/<td[^>]*background-color:#000000;color:#ffffff/,null],
  ['allineamento di una colonna',t=>Object.assign(t,T.allineaColonna(t,1,'right')),/text-align:right/,{aligns:[null,'right']}],
  ['allineamento di una cella',t=>Object.assign(t,T.coloraCelle(t,[[2,0]],{align:'center',verticalAlign:'middle'})),/vertical-align:middle;text-align:center/,null]];
 for(const [nome,cambia,atteso,ricca] of ricche){
  const d=modifica(base,cambia),b=blocco(d),h=tabella(d);
  A.notEqual(h,h0,nome+': la slide cambia');if(typeof atteso==='function')A(atteso(h),nome+': '+h.slice(0,200));else A.match(h,atteso,nome);
  A.equal(d.schemaVersion,2,nome+': la presentazione passa in versione 2');A.equal(b.tabella.version,2);if(ricca)A.deepEqual(b.tabella,{version:2,...ricca},nome+': nel campo «tabella», e niente altro');
  A.deepEqual(b.style,blocco(base).style,nome+': lo stile del blocco non c’entra');/* Unendo due celle il testo di quella coperta passa in quella che resta: è la regola degli appunti. */
  A.deepEqual(b.table,nome==='celle unite'?[['a','b'],['c\ne','d'],['','f']]:blocco(base).table,nome+': le celle restano in «table»');
  // Conservata: riaperta nell'editor è la stessa tabella, e risalvata senza toccarla è lo stesso blocco.
  const t=T.daBlocco(b,M.CARATTERI),atteso2=T.daBlocco(blocco(base),M.CARATTERI);cambia(atteso2);A.deepEqual(t,T.daBlocco({...b},M.CARATTERI));A.deepEqual(T.valida({...t,version:2}),T.valida({...atteso2,version:2}),nome+': riaperta, è ciò che si era fatto');
  A.equal(JSON.stringify(T.aBlocco(t,b,M.CARATTERI)),JSON.stringify(b),nome+': risalvata senza modifiche, è lo stesso blocco');
  // Tolta l'impostazione, il blocco torna quello di prima e la presentazione torna versione 1.
  const indietro=salva(d,T.aBlocco(T.daBlocco(blocco(base),M.CARATTERI),b,M.CARATTERI));A.equal(JSON.stringify(blocco(indietro)),JSON.stringify(blocco(base)),nome+': tolta, il blocco è quello di prima');A.equal(indietro.schemaVersion,1,nome+': e la versione torna 1');
 }
 // Tutte insieme, col Markdown nelle celle: il testo resta del motore di PRESENTA.
 const tutte=modifica(documento({table:[['**a**','[l](https://example.org)'],['c','d'],['e','f']]}),t=>{for(const r of ricche)if(!['nessun bordo','senza intestazione'].includes(r[0]))r[1](t);});
 A.match(tabella(tutte),/<strong>a<\/strong>.*<a href="https:\/\/example\.org\/" target="_blank" rel="noopener noreferrer">l<\/a>/);
 // Celle e forma con le funzioni degli appunti; «Codice» acceso e rispento non lascia traccia.
 const forma=modifica(base,t=>{Object.assign(t,T.inserisciRiga(t,1));t.rows[1][0]='nuova';Object.assign(t,T.spostaColonna(t,0,1));});
 A.deepEqual(blocco(forma).table,[['b','a'],['','nuova'],['d','c'],['f','e']]);A.equal(forma.schemaVersion,1);
 const spento=modifica(base,t=>{t.style.code=true;t.style.code=false;});A.equal(JSON.stringify(blocco(spento)),JSON.stringify(blocco(base)));A.equal(spento.schemaVersion,1);
 // Togliere una voce di testo che c'era: spenta, non dimenticata (un «false» scritto ferma l'eredità dal tema).
 const acceso=blocco(documento({table:[['a']],style:{italic:true,fontSize:40}})),t=T.daBlocco(acceso,M.CARATTERI);t.style.italic=false;delete t.style.size;A.deepEqual(T.aBlocco(t,acceso,M.CARATTERI).style,{italic:false});
 A.throws(()=>{const x=T.daBlocco(blocco(base),M.CARATTERI);x.style.font='Comic Sans MS';T.aBlocco(x,blocco(base),M.CARATTERI);},/Carattere non disponibile/);
 // L'editor in PRESENTA non nasconde più niente.
 A.deepEqual(T.SUPPORTO_PRESENTA,{});
 // Copiata negli appunti, la tabella porta con sé anche la parte ricca.
 const copiata=T.daPresenta(blocco(modifica(base,t=>{t.style.borderMode='grid';Object.assign(t,T.impostaLarghezza(t,0,30));})),{},'#ffffff','Arial');
 A.equal(copiata.version,2);A.deepEqual(copiata.widths,[30,70]);A.equal(copiata.style.borderMode,'grid');A.equal(copiata.style.size,32);
}

// ---- 3. La versione: 2 solo quando serve, e chi non la conosce la rifiuta dicendolo -------------
{
 const semplice=documento({table:[['a','b']]}),ricca=modifica(semplice,t=>t.style.borderMode='grid');
 A.equal(M.versione(semplice),1);A.equal(M.versione(ricca),2);
 // Il numero non lo sceglie nessuno: uno che non corrisponde al contenuto si rifiuta, nei due versi.
 A.match(M.valida({...copia(ricca),schemaVersion:1}).errors.join(' '),/Versione del documento incoerente/);A.match(M.valida({...copia(semplice),schemaVersion:2}).errors.join(' '),/Versione del documento incoerente/);
 A.match(M.valida({...copia(semplice),schemaVersion:3}).errors.join(' '),/Versione del documento non supportata/);
 /* ⚠️ Una ZAINO di prima controllava `schemaVersion === 1` (modello.js) e `"const": 1` (lo schema): davanti
    a una presentazione con una tabella ricca dice «Versione del documento non supportata» e non la tocca.
    Qui si tiene fermo ciò che glielo fa dire: il numero. */
 A.equal(ricca.schemaVersion,2);A.equal(M.pubblica?M.pubblica(ricca).schemaVersion:2,2);
 const pubblicata=M.pubblica&&M.pubblica(ricca).stacks[0].slides[0].blocks.find(b=>b.table);if(pubblicata)A.deepEqual(pubblicata.tabella,{version:2,style:{borderMode:'grid'}},'la lista bianca della pubblicazione non mangia la tabella ricca');
 // Le altre operazioni tengono la versione: un titolo cambiato su una presentazione ricca resta 2.
 A.equal(M.applica(ricca,{tipo:'titolo',title:'Altro'}).schemaVersion,2);A.equal(M.applica(semplice,{tipo:'titolo',title:'Altro'}).schemaVersion,1);
 // I limiti di PRESENTA restano i suoi: 20 righe, 10 colonne, 2000 caratteri per cella.
 A.deepEqual(T.LIMITI_PRESENTA,{righe:20,colonne:10,cella:2000,dove:'in PRESENTA'});
 const righe=n=>documento({table:Array.from({length:n},()=>['x'])}),colonne=n=>documento({table:[Array.from({length:n},()=>'x')]});
 righe(20);colonne(10);A.throws(()=>righe(21));A.throws(()=>colonne(11));
 const lunga=documento({table:[['x']]});blocco(lunga).table[0][0]='x'.repeat(2001);A.equal(M.valida(lunga).ok,false);
}

// ---- 4. Un campo sconosciuto o nel posto sbagliato si rifiuta col suo nome ----------------------
{
 const con=tabella=>{const d=documento({table:[['a','b'],['c','d']]});blocco(d).tabella=tabella;d.schemaVersion=2;return M.valida(d).errors.join(' ');};
 A.equal(con({version:2,style:{borderMode:'grid'}}),'');
 A.match(con({version:2,futuro:1}),/Campo «futuro» della tabella sconosciuto: serve una ZAINO più recente/);
 A.match(con({version:2,rows:[['x','y'],['z','w']]}),/Le celle stanno in «table»/);
 A.match(con({version:2,style:{size:40}}),/Stile della tabella non supportato in una slide: size \(il testo si veste dal blocco\)/);
 A.match(con({version:2,style:{borderMode:'a pois'}}),/Stile della tabella non supportato: borderMode/);
 A.match(con({version:2,widths:[50]}),/Larghezze delle colonne non valide/);
 A.match(con([]),/Tabella della slide non valida/);
 // Solo una tabella può averlo; e lo schema, che è il primo a guardare, dice lo stesso.
 const d=M.crea('11111111-2222-3333-4444-555555555555');d.stacks[0].slides[0].blocks.push({id:ID,type:'text',slot:'body',markdown:'x',tabella:{version:2}});d.schemaVersion=2;
 A.match(M.valida(d).errors.join(' '),/Solo una tabella può avere il campo «tabella»/);
 const s=documento({table:[['a']]});blocco(s).tabella={version:2,inventato:true};s.schemaVersion=2;A.equal(V(s).ok,false,'lo schema rifiuta un campo inventato dentro «tabella»');
 A.throws(()=>T.daBlocco({type:'text'},M.CARATTERI),/non è una tabella/);A.throws(()=>T.delBlocco({table:[['a']],tabella:{version:2,rows:[['a']]}}),/Le celle stanno in «table»/);
}
// ---- 5. L'altezza delle righe: in una slide si scrive in pixel, e non deriva --------------------
{
 /* Decisione dell'utente («No, cambia unità»): in PRESENTA il campo dell'altezza mostra i pixel del foglio,
    quelli di «Dimensione»; negli appunti resta in millimetri. Il valore conservato è sempre in mm, e la
    conversione è quella del CSS: ciò che si scrive è ciò che la slide disegna. */
 const PX=T.MISURA_PX,MM=T.MISURA_MM,base=documento({table:[['a','b'],['c','d'],['e','f']],style:{fontSize:20}}),fitta=documento({table:[['a','b'],['c','d'],['e','f']],style:{fontSize:12,lineHeight:1}});
 A.deepEqual([PX.unita,PX.nome,PX.passo,MM.unita,MM.nome,MM.passo],['px','pixel',1,'mm','millimetri',.5]);
 /* Scrivo 40, riapro, leggo 40 — e così ogni intero dal minimo di una tabella fitta (corpo 12, interlinea 1:
    una riga di testo più il margine) al massimo del formato (150 mm). */
 const minimo=PX.minimo(T.altezzaMinima(T.daBlocco(blocco(fitta),M.CARATTERI))),massimo=PX.massimo(150);A.deepEqual([PX.minimo(5),minimo,massimo],[19,21,566]);
 for(let px=minimo;px<=massimo;px++){
  const d=modifica(fitta,t=>Object.assign(t,T.altezzaRiga(t,1,PX.conserva(px)))),mm=blocco(d).tabella.heights[1];
  A.equal(PX.mostra(T.daBlocco(blocco(d),M.CARATTERI).heights[1]),px,px+' px: riaperta, si legge lo stesso numero');
  A(Math.abs(mm*96/25.4-px)<0.02,px+' px: la slide disegna '+mm+' mm, cioè '+(mm*96/25.4)+' px');
  if(px===40){A.equal(mm,10.58);A.match(tabella(d),/<tr style="height:10\.58mm">/);
   // Risalvata dieci volte senza toccarla, non si sposta di un centesimo.
   let x=d;for(let i=0;i<10;i++)x=salva(x,T.aBlocco(T.daBlocco(blocco(x),M.CARATTERI),blocco(x),M.CARATTERI));A.equal(blocco(x).tabella.heights[1],10.58);}
 }
 // Negli appunti il campo resta a mezzi millimetri, e un'altezza di prima resta scritta uguale.
 for(const mm of [5,9.5,12,150])A.equal(MM.mostra(MM.conserva(mm)),mm);A.equal(MM.conserva(9.26),9.5);A.equal(MM.minimo(9.5),9.5);
 A.equal(T.valida({version:2,rows:[['a']],heights:[12.5]}).heights[0],12.5);
 // Ciò che non va si dice nell'unità di chi scrive: pixel in una slide, millimetri negli appunti.
 const t=T.daBlocco(blocco(base),M.CARATTERI);
 A.equal(T.altezzaRifiutata(t,null,PX),null);A.equal(T.altezzaRifiutata(t,60,PX),null);
 A.match(T.altezzaRifiutata(t,10,PX),/^Altezza troppo bassa: almeno \d+ px, /);A.match(T.altezzaRifiutata(t,900,PX),/al massimo 566 px/);
 A.match(T.altezzaRifiutata(t,3,MM),/almeno [\d,]+ mm/);A.match(T.altezzaRifiutata(t,200,MM),/al massimo 150 mm/);A.doesNotMatch(T.altezzaRifiutata(t,10,PX),/mm/);
 // Il minimo segue il corpo del testo: senza un corpo suo la tabella prende quello che le passa chi apre.
 const nuda=T.daBlocco(blocco(documento({table:[['a']]})),M.CARATTERI),mA=+/almeno (\d+) px/.exec(T.altezzaRifiutata(nuda,1,PX,17))[1],mB=+/almeno (\d+) px/.exec(T.altezzaRifiutata(nuda,1,PX,32))[1];A(mB>mA,'col corpo di una slide (32) il minimo è più alto che col 17 degli appunti: '+mA+' → '+mB);
 // Il minimo mostrato è accettato dal modello: nessun valore «giusto» che poi viene rifiutato.
 const min=+/almeno (\d+) px/.exec(T.altezzaRifiutata(t,1,PX,20))[1];A.equal(T.altezzaRifiutata(t,min,PX,20),null);T.altezzaRiga(t,0,PX.conserva(min));
 /* Una tabella copiata da una slide negli appunti porta la STESSA altezza, in millimetri: 40 px del foglio
    della slide sono 10,58 mm sul foglio degli appunti (la lunghezza è quella, la proporzione col foglio no:
    lo dice la consegna). Il verso opposto, da un appunto a una slide, oggi non esiste. */
 const copiata=T.daPresenta(blocco(modifica(base,x=>Object.assign(x,T.altezzaRiga(x,1,PX.conserva(40))))),{},'#ffffff','Arial');A.deepEqual(copiata.heights,[null,10.58,null]);A.equal(MM.mostra(copiata.heights[1]),10.58);
}
console.log('✓ Tabelle in PRESENTA: 20×10 identica (blocco, versione, disegno), 9 voci di testo nello stile del blocco, 16 impostazioni nella tabella ricca conservate e disegnate, versione 2 solo quando serve, campi sconosciuti rifiutati, altezze in pixel senza deriva per ogni intero da 21 a 566');
