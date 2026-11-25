'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp');
const q=JSON.stringify;let marker,trattenuto,prima,vault;const creati=[],daRimuovere=new Set();
async function aspetta(expr){for(let i=0;i<100;i++){if(await c.val(expr))return;await c.pausa(100);}throw Error('Attesa scaduta: '+expr);}
async function prova(){
 await c.collega();await c.partiPulito();
 vault=await c.val('window.vault.path');assert(vault.includes('studia-zaino-prova-'),'solo vault sintetico');
 const dati=path.join(path.dirname(vault),'dati'),d=path.join(vault,'Zaini/biologia/APPUNTI');marker=path.join(dati,'appunti-salvataggio-lento');
 trattenuto=path.join(dati,'appunti-salvataggio-trattenuto');
 const registro=path.join(dati,'appunti-salvataggi.jsonl');
 prima=await c.val(`(()=>{
  if(!noteFlush())throw Error('Salvataggio preliminare di APPUNTI fallito');
  const chiavi=['studia.aperto','studia.banco.c.biologia','studia.banco.c.biologia.zoom','studia.banco.c.biologia.appunti'];
  return {banco:JSON.parse(JSON.stringify(bancoStato())),attivo:BANCO.attivo,zaino:corsoAttivo(),vistaA4:AppuntiA4.attiva(NOTES),
   note:noteStati().map(s=>({id:s.id,file:s.cur?.file||'',bozza:s.cur?'':s.mde?.value()||''})),
   memoria:Object.fromEntries(chiavi.map(k=>[k,localStorage.getItem(k)]))};
 })()`);
 await c.val(`cambiaZaino('biologia',true);bancoForma('quattro');bancoAssegna('A','fonte');bancoAssegna('C','fonte2');bancoAssegna('B','appunti');bancoAssegna('D','lim');`);
 for(const title of ['Asincrono uno','Asincrono due']){
  const esito=await c.val(`window.vault.notes.save('biologia',null,{title:${q(title)}},'Testo base')`);
  assert(esito?.file,'creazione dell’appunto fittizio: '+q(esito));
  creati.push(esito.file);daRimuovere.add(esito.file);
 }
 await c.val(`notesReload();noteOpen(${q(creati[0])},NOTES);AppuntiA4.scegli(NOTES,'scrittura');if(NOTES.mde.isSideBySideActive())NOTES.mde.toggleSideBySide();NOTES.mde.codemirror.focus();NOTES.mde.codemirror.setCursor({line:0,ch:0});`);
 await aspetta('NOTES.mde.codemirror.hasFocus()');
 fs.writeFileSync(marker,'1');fs.writeFileSync(trattenuto,'1');
 const inizioRegistro=fs.existsSync(registro)?fs.statSync(registro).size:0;
 await c.invia('Input.insertText',{text:'Prima. '});
 assert((await c.val('NOTES.mde.value()')).includes('Prima. '),'la prima digitazione raggiunge la scrittura Markdown');
 assert(await c.val(`(()=>{window.__esito=null;var p=noteSave(true,NOTES);if(!p?.then)return false;p.then(r=>__esito=r);return true;})()`),'la porta dell’autosave deve essere asincrona');
 const iniziata=()=>fs.existsSync(registro)&&fs.readFileSync(registro).subarray(inizioRegistro).toString('utf8').split('\n').filter(Boolean).some(riga=>{
  const evento=JSON.parse(riga);return evento.fase==='inizio'&&evento.file===creati[0];
 });
 for(let i=0;i<100&&!iniziata();i++)await c.pausa(50);
 assert(iniziata(),'il salvataggio è arrivato nel processo principale');
 await c.invia('Input.insertText',{text:'Durante. '});
 assert((await c.val('NOTES.mde.value()')).includes('Durante. '),'la seconda digitazione entra mentre il disco è trattenuto');
 assert(await c.val(`new Promise(r=>requestAnimationFrame(()=>r(__esito===null)))`),'il fotogramma avanza prima della risposta del disco');
 assert(!fs.readFileSync(path.join(d,creati[0]),'utf8').includes('Prima. '),'la scrittura è ancora trattenuta');
 fs.rmSync(trattenuto,{force:true});
 await aspetta('__esito!==null');assert.equal(await c.val('__esito'),true,'la scrittura trattenuta si completa');
 assert(await c.val('NOTES.dirty'),'i nuovi tasti restano da salvare');
 // Cambio documento durante la seconda scrittura: il flush aspetta e l'ack vecchio non tocca il nuovo editor.
 await c.val(`window.__secondo=noteSave(true,NOTES);true`);
 await c.invia('Input.insertText',{text:'Ultimo. '});
 assert(await c.val(`noteOpen(${q(creati[1])},NOTES)`));await c.pausa(100);
 assert.equal(await c.val('NOTES.cur.file'),creati[1]);assert.equal((await c.val('NOTES.mde.value()')).trim(),'Testo base');
 assert(fs.readFileSync(path.join(d,creati[0]),'utf8').includes('Prima. Durante. Ultimo. '));
 // La rinomina usa la stessa coda e non lascia un file fantasma.
 await c.val(`noteOpen(${q(creati[0])},NOTES);NOTES.mde.codemirror.focus();NOTES.mde.codemirror.replaceRange('Rinomina. ',{line:0,ch:0});window.__rinomina=noteSave(true,NOTES);true`);
 const rinominato=await c.val(`(()=>{if(!noteFlushStato(NOTES))throw Error('flush');return window.vault.notes.rename('biologia',${q(creati[0])},'Asincrono rinominato');})()`);
 assert(rinominato.file&&!rinominato.error,q(rinominato));const vecchio=creati[0];creati[0]=rinominato.file;daRimuovere.add(rinominato.file);
 assert(!fs.existsSync(path.join(d,vecchio)));assert(fs.readFileSync(path.join(d,creati[0]),'utf8').includes('Rinomina. '));
 await c.val(`noteSvuota(NOTES);notesReload();noteOpen(${q(creati[0])},NOTES);NOTES.mde.codemirror.replaceRange('Prima del reload. ',{line:0,ch:0});window.__reload=noteSave(true,NOTES);true`);
 await c.invia('Page.reload');await c.pausa(1800);await aspetta(`typeof NOTES!=='undefined' && window.vault?.path===${q(vault)}`);
 assert(fs.readFileSync(path.join(d,creati[0]),'utf8').includes('Prima del reload. '));
 await c.val(`notesReload();noteOpen(${q(creati[0])},NOTES)`);
 assert((await c.val('NOTES.mde.value()')).includes('Prima del reload. '),'la nota salvata resta visibile dopo la riapertura');
 // Un salvataggio già partito precede la rimozione, mai il contrario.
 await c.val(`NOTES.mde.codemirror.replaceRange('Da cestinare. ',{line:0,ch:0});window.__rimozione=noteSave(true,NOTES);true`);
 assert(await c.val(`window.vault.notes.remove('biologia',${q(creati[0])})`));await c.pausa(1200);assert(!fs.existsSync(path.join(d,creati[0])));
 await c.val('noteSvuota(NOTES)');creati.shift();
 /* ⚠️ L'intestazione che ZAINO non conosce (tag di Obsidian, una chiave futura) resta, da OGNI
    salvataggio dell'app: l'autosalvataggio dopo la scrittura, ⌘S nella Scrittura in Markdown, «Salva»
    dal foglio A4 (renderer → note:salva → saveAsync). Si provano tutti e tre e poi si confronta: su
    main, prima della correzione, il messaggio dice quali perdono (ADMIN, 18 novembre). Poi: un
    intestazione illeggibile non si riscrive, e l'appunto resta da salvare. */
 fs.rmSync(marker,{force:true});
 const pt=path.join(d,creati[0]),estranee='tags: [biologia, esame]\naliases: ["Appunto mio"]\nchiave-futura: "x"\nriassunto: |\n  Due righe\n  di riassunto.\n';
 const esiti={},scriviConTag=async corpo=>{await c.val('noteSvuota(NOTES)');await c.pausa(100);fs.writeFileSync(pt,'---\ntitle: "Asincrono due"\ncreato: "2026-11-18T09:00:00.000Z"\nmodificato: "2026-11-18T09:00:00.000Z"\n'+estranee+'---\n\n'+corpo+'\n');};
 const suDisco=async testo=>{for(let k=0;k<100&&!fs.readFileSync(pt,'utf8').includes(testo);k++)await c.pausa(100);const t=fs.readFileSync(pt,'utf8');return t.includes(testo)?(t.includes('\n'+estranee+'---\n\n')?'tag conservati':'TAG PERSI'):'non salvato';};
 const apri=`notesReload();noteOpen(${q(creati[0])},NOTES);AppuntiA4.scegli(NOTES,'scrittura');NOTES.mde.codemirror.focus();NOTES.mde.codemirror.setCursor({line:0,ch:0});`;
 // Si cerca solo il testo battuto: dove cade il cursore lo decide la riapertura.
 // 1. Autosalvataggio: si scrive e basta, il timer (1,8 s) salva da sé.
 await scriviConTag('Base uno.');await c.val(apri);await c.pausa(150);await c.invia('Input.insertText',{text:'Autosalvato. '});
 esiti.autosalvataggio=await suDisco('Autosalvato.');
 // 2. ⌘S nella Scrittura in Markdown: il timer si ferma, salva solo il tasto.
 await scriviConTag('Base due.');await c.val(apri);await c.pausa(150);await c.invia('Input.insertText',{text:'Comando S. '});await c.val('clearTimeout(NOTES.timer);NOTES.timer=null');
 await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'s',code:'KeyS',modifiers:4,windowsVirtualKeyCode:83});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'s',code:'KeyS',modifiers:4,windowsVirtualKeyCode:83});
 esiti.comandoS=await suDisco('Comando S.');
 // 3. «Salva» dal foglio A4: il testo cambiato in scrittura, poi il foglio, poi il bottone.
 await scriviConTag('Base tre.');await c.val(apri);await c.pausa(150);await c.invia('Input.insertText',{text:'Dal foglio. '});await c.val(`clearTimeout(NOTES.timer);NOTES.timer=null;AppuntiA4.scegli(NOTES,'a4')`);
 await aspetta(`AppuntiA4.attiva(NOTES)&&!!document.querySelector('#noteHost .note-a4-paper')`);await c.clicca('#noteSave');
 esiti.foglioA4=await suDisco('Dal foglio.');await c.val(`AppuntiA4.scegli(NOTES,'scrittura')`);
 assert.deepEqual(esiti,{autosalvataggio:'tag conservati',comandoS:'tag conservati',foglioA4:'tag conservati'},'ogni salvataggio dell’app conserva l’intestazione: '+q(esiti));
 const conTag=fs.readFileSync(pt,'utf8');
 const rotto=conTag.replace('\n'+estranee,'\n'+estranee+'riga che non è una chiave\n');fs.writeFileSync(pt,rotto);
 await c.val(`notesReload();noteOpen(${q(creati[0])},NOTES);NOTES.mde.codemirror.replaceRange('Non salvato. ',{line:0,ch:0});window.__rotto=null;noteSave(true,NOTES).then(r=>__rotto=r);true`);
 await aspetta('window.__rotto!==null');assert.equal(await c.val('__rotto'),false,'il salvataggio si rifiuta');assert.equal(fs.readFileSync(pt,'utf8'),rotto,'e il file non si tocca');
 assert(await c.val('NOTES.dirty'),'l’appunto resta da salvare');
 await c.val('NOTES.mde.codemirror.undo();NOTES.dirty=false;noteSvuota(NOTES)');
 console.log('✓ testo e frame durante disco lento; ultimo testo al cambio, rinomina, reload e rimozione ordinata; l’intestazione che ZAINO non conosce resta, quella illeggibile non si riscrive');
}

async function ripristina(){
 const errori=[];
 const tenta=async azione=>{try{await azione();return true;}catch(e){errori.push(e);return false;}};
 // La rimozione usa la stessa coda del salvataggio: i marker vanno tolti prima di aspettarla.
 for(const f of [trattenuto,marker].filter(Boolean))await tenta(()=>fs.rmSync(f,{force:true}));
 if(prima&&await tenta(()=>aspetta(`typeof noteSvuota==='function'&&window.vault?.path===${q(vault)}`))){
  const generati=[...daRimuovere];
  await tenta(()=>c.val(`{
   const generati=${q(generati)};
   noteStati().filter(s=>s.courseId==='biologia'&&generati.includes(s.cur?.file)).forEach(noteSvuota);
  }`));
  for(const f of generati)await tenta(async()=>{
   await c.val(`window.vault.notes.remove('biologia',${q(f)})`);
   assert(!fs.existsSync(path.join(vault,'Zaini/biologia/APPUNTI',f)),`appunto fittizio ancora presente: ${f}`);
  });
  await tenta(()=>c.val(`(async()=>{
   const prima=${q(prima)};
   const memoria=()=>Object.entries(prima.memoria).forEach(([k,v])=>v==null?localStorage.removeItem(k):localStorage.setItem(k,v));
   memoria();
   if(corsoAttivo()!==prima.zaino)await cambiaZaino(prima.zaino,true);
   if(corsoAttivo()!==prima.zaino)throw Error('Ripristino dello zaino fallito');
   BANCO.stato=prima.banco;BANCO.attivo=prima.attivo;bancoDisegna();
   notesReload();
   for(const n of prima.note){
    const s=noteStati().find(s=>s.id===n.id);
    if(n.file){if(s.cur?.file!==n.file&&!noteOpen(n.file,s,{ripristina:true}))throw Error('Ripristino dell’appunto fallito: '+n.file);}
    else if(s.cur||(s.mde?.value()||'')!==n.bozza){noteSvuota(s);if(n.bozza)noteCaricaCorpo(n.bozza,s);}
   }
   if(AppuntiA4.attiva(NOTES)!==prima.vistaA4&&!AppuntiA4.scegli(NOTES,prima.vistaA4?'a4':'scrittura'))throw Error('Ripristino della vista APPUNTI fallito');
   memoria();
  })()`));
 }
 if(errori.length)throw new AggregateError(errori,'Ripristino della prova APPUNTI asincroni');
}

(async()=>{
 let esito=0;
 try{await prova();}catch(e){console.error(e);esito=1;}
 try{await ripristina();}catch(e){console.error(e);esito=1;}
 process.exit(esito);
})();
