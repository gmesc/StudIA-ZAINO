'use strict';
const assert=require('node:assert/strict');
const {crea}=require('../lib/appunti-docx');
const M=require('../App/assets/appunti/documento');
const {unzipSync,strFromU8}=require('fflate');
const t=testo=>({tag:'#text',testo});
const e=(tag,figli=[],extra={})=>({tag,figli,...extra});
const png='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1cAAAAASUVORK5CYII=';
(async()=>{
  const dati={titolo:'Esperimento & fonti',font:'Arial',albero:e('root',[
    e('h1',[t('Titolo')]),
    e('p',[t('Prima '),e('strong',[e('em',[t('grassetto corsivo')])]),t(' dopo '),e('mark',[t('Segno')],{colore:'12ABEF'}),e('u',[t('sottolineato')]),e('s',[t('barrato')])]),
    e('p',[e('a',[t('Sito')],{href:'https://example.org/a?x=1&y=2'}),e('a',[t('Citazione')],{href:'#',riferimento:'Biologia.pdf, p. 7'})]),
    e('callout',[e('p',[t('ATTENZIONE')],{testata:true,colore:'B45309'}),e('p',[t('Contenuto modificabile')]),e('ol',[e('li',[t('Primo')]),e('li',[e('p',[t('Secondo')]),e('p',[t('Continuazione senza numero')])])],{inizio:3})],{colore:'F59E0B'}),
    e('figura',[e('img',[],{dati:png,larghezza:600,altezza:400,percento:50,alt:'Campione'}),e('p',[t('Didascalia')],{didascalia:true})]),
    e('table',[t('\n'),e('tr',[e('th',[t('Colonna')]),e('th',[t('Valore')])]),e('tr',[e('td',[t('Uno')]),e('td',[t('Due')])])]),
    e('pre',[t('riga uno\nriga due')]),e('p',[])
  ])};
  const buffer=await crea(dati),zip=unzipSync(buffer);
  const leggi=n=>strFromU8(zip[n]);
  const xml=leggi('word/document.xml');
  const personalizzato=unzipSync(await crea({...dati,interlinea:1.6}));
  assert(strFromU8(personalizzato['word/document.xml']).includes('w:line="384"'));
  assert.throws(()=>M.valida({...dati,interlinea:'1.6'}),/Interlinea/);
  const rel=leggi('word/_rels/document.xml.rels');
  const foot=leggi('word/footer1.xml');
  assert(xml.includes('grassetto corsivo')&&xml.includes('<w:b/>')&&xml.includes('<w:i/>'));
  assert(xml.includes('12ABEF')&&xml.includes('<w:strike/>')&&xml.includes('<w:u'));
  assert(xml.includes('<w:caps/>')&&xml.includes('Contenuto modificabile')&&xml.includes('F59E0B')&&xml.includes(M.carta('F59E0B')));
  assert(xml.includes('[Fonte: Biologia.pdf, p. 7]'));
  assert(rel.includes('https://example.org/a?x=1&amp;y=2')&&!rel.includes('Target="#"'));
  assert(Object.keys(zip).filter(n=>/^word\/media\/.*\.png$/.test(n)).length===1);
  assert(xml.includes('Didascalia')&&xml.includes('Colonna')&&xml.includes('<w:br/>'));
  const elenchi=unzipSync(await crea({titolo:'Liste',albero:e('root',[e('p',[]),e('p',[e('br')]),e('ul',[e('li',[t('Voce')])],{segno:'spunta'})])}));
  const pag=strFromU8(elenchi['word/document.xml']);assert.match(pag,/w:after="40"[^>]*w:line="300"/);
  assert(!pag.includes('<w:br/>'));assert.match(strFromU8(elenchi['word/numbering.xml']),/w:val="◯"/);
  const num=leggi('word/numbering.xml');assert(num.includes('<w:start w:val="3"'));
  assert.equal((xml.match(/<w:numPr>/g)||[]).length,2,'continuazione senza un numero aggiunto');
  assert(foot.includes('Esperimento &amp; fonti')&&foot.includes('PAGE')&&foot.includes('NUMPAGES'));
  assert((leggi('word/settings.xml')).includes('updateFields'));
  assert(xml.includes('w:w="11906"')&&xml.includes('w:h="16838"'),'A4');
  await assert.rejects(()=>crea({titolo:'No',albero:e('root',[e('img',[],{dati:'file:///etc/passwd',larghezza:1,altezza:1})])}),/incorporata/);
  await assert.rejects(()=>crea({titolo:'No',albero:e('root',[e('script',[t('alert(1)')])])}),/non supportato/);
  await assert.rejects(()=>crea({titolo:'No',albero:e('root',[e('img',[],{dati:'data:image/png;base64,YQ==',larghezza:1,altezza:1})])}),/PNG non valida/);
  let profondo=t('fondo');for(let i=0;i<65;i++)profondo=e('span',[profondo]);
  assert.throws(()=>M.valida({titolo:'No',albero:profondo}),/complesso/);
  console.log('✓ DOCX: formattazioni, callout, immagini, fonti, liste, tabella, footer e validazione');
  /* Tabelle versione 2: le larghezze arrivano come dato della tabella (n.larghezze) e
     diventano colonne di Word in proporzione; il colore di una cella arriva dal suo stile. */
  const v2=await crea({titolo:'Tabella v2',font:'Arial',albero:e('root',[
    e('table',[e('tr',[e('th',[t('Organulo')]),e('th',[t('Funzione')])]),e('tr',[e('td',[t('Mitocondrio')],{stile:{background:'fde047'}}),e('td',[t('ATP')])])],{larghezze:[25,75]})])});
  const xv=strFromU8(unzipSync(v2)['word/document.xml']);
  assert(xv.includes('<w:gridCol w:w="2410"/>')&&xv.includes('<w:gridCol w:w="7229"/>'),'colonne di Word in proporzione alle larghezze');
  assert(/<w:shd [^>]*w:fill="FDE047"/i.test(xv),'il colore della cella arriva in Word');
  const uguali=strFromU8(unzipSync(await crea({titolo:'v1',font:'Arial',albero:e('root',[e('table',[e('tr',[e('td',[t('a')]),e('td',[t('b')])])])])}))['word/document.xml']);
  assert((uguali.match(/<w:gridCol w:w="4819"\/>/g)||[]).length===2,'senza larghezze le colonne restano uguali, come prima');
  assert.throws(()=>M.valida({titolo:'No',albero:e('root',[e('table',[],{larghezze:[50,'x']})])}),/Larghezze/);
  assert.throws(()=>M.valida({titolo:'No',albero:e('root',[e('p',[],{larghezze:[100]})])}),/Larghezze/);
  console.log('✓ DOCX: larghezze delle colonne e colori per cella delle tabelle versione 2');
  /* Le altezze delle righe (17 novembre): un'altezza MINIMA in mm diventa una riga di Word alta
     «almeno» tanto (twip = mm × 1440 / 25,4); senza altezza la riga resta automatica. */
  const alte=strFromU8(unzipSync(await crea({titolo:'Altezze',font:'Arial',albero:e('root',[e('table',[e('tr',[e('td',[t('a')])],{altezzaRiga:12}),e('tr',[e('td',[t('b')])])])])}))['word/document.xml']);
  assert(/<w:trHeight w:val="680" w:hRule="atLeast"\/>/.test(alte),'12 mm → 680 twip, «almeno»');
  assert.equal((alte.match(/<w:trHeight/g)||[]).length,1,'la riga senza altezza resta automatica');
  /* ELENCHI annidati (richieste dell'utente, 17 novembre 2026): UNA numerazione per tutto l'albero, così Word compone «1.», «1.1»,
     «1.1.1» e riparte da solo sotto ogni voce; il rientro è quello dei livelli (nessun rientro scritto sul paragrafo); solo il
     primo livello parte dal numero scritto; i numeri hanno il font dell'appunto; il trattino è «–» a ogni livello; un elenco
     di tipo diverso dentro un altro ha la sua numerazione. */
  {const ol=(l,f,i=1)=>e('ol',f,{livello:l,inizio:i}),ul=(l,f,o={})=>e('ul',f,{livello:l,...o}),li=f=>e('li',f);
   const albero=e('root',[ol(0,[li([t('uno'),ol(1,[li([t('uno-uno'),ol(2,[li([t('uno-uno-uno')])],4)]),li([t('uno-due')])],2)]),li([t('due')])],3)]);
   const z=unzipSync(await crea({titolo:'Elenchi',font:'Atkinson Hyperlegible',albero})),doc=strFromU8(z['word/document.xml']),num=strFromU8(z['word/numbering.xml']);
   assert.deepEqual([...new Set([...doc.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map(m=>m[1]))],['2'],'una numerazione sola per tutto l\'albero');
   assert.deepEqual([...doc.matchAll(/<w:ilvl w:val="(\d)"\/>/g)].map(m=>m[1]),['0','1','2','1','0'],'i livelli sono quelli del rientro');
   assert(!/<w:ind /.test(doc),'nessun rientro scritto sul paragrafo: lo dà il livello');
   const abs=num.slice(num.indexOf('w:abstractNumId="2"')),lvl=k=>abs.slice(abs.indexOf('<w:lvl w:ilvl="'+k+'"'),abs.indexOf('</w:lvl>',abs.indexOf('<w:lvl w:ilvl="'+k+'"')));
   assert.deepEqual([0,1,2,3].map(k=>/<w:lvlText w:val="([^"]*)"/.exec(lvl(k))[1]),['%1.','%1.%2','%1.%2.%3','%1.%2.%3.%4'],'i numeri si compongono: la radice si vede');
   assert.deepEqual([0,1,2].map(k=>/<w:start w:val="(\d+)"/.exec(lvl(k))[1]),['3','1','1'],'solo il primo livello parte dal numero scritto');
   assert(/Atkinson Hyperlegible/.test(lvl(1)),'il numero ha il font dell\'appunto');
   for(const k of [0,3,8]){
    const livello=lvl(k);
    assert.match(livello,/<w:lvlJc w:val="right"/,'il bordo destro del numero è fisso anche con più cifre');
    assert.match(livello,/<w:suff w:val="tab"/);
    const testo=/<w:ind[^>]*w:left="(\d+)"/.exec(livello)[1];
    assert(livello.includes('<w:tab w:val="num" w:pos="'+testo+'"'),'il testo ha una tabulazione esplicita al suo rientro');
   }
   const tratti=strFromU8(unzipSync(await crea({titolo:'Trattini',font:'Arial',albero:e('root',[ul(0,[li([t('a'),ul(1,[li([t('b')])],{segno:'trattino'})])],{segno:'trattino'})])}))['word/numbering.xml']);
   assert.equal((tratti.slice(tratti.indexOf('w:abstractNumId="2"')).match(/<w:lvlText w:val="–"/g)||[]).length,9,'il trattino è lo stesso a tutti i livelli');
   const dentro=strFromU8(unzipSync(await crea({titolo:'Dentro',font:'Arial',albero:e('root',[ol(0,[li([t('a'),ul(1,[li([t('b')])])])])])}))['word/document.xml']);
   assert.equal(new Set([...dentro.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map(m=>m[1])).size,1,'un puntato dentro un numerato sta nella stessa numerazione (il livello 1 è un pallino)');
   const misto=strFromU8(unzipSync(await crea({titolo:'Misto',font:'Arial',albero:e('root',[ol(0,[li([t('a'),ol(1,[li([t('b')])])]),li([t('c'),ul(1,[li([t('d')])])])])])}))['word/document.xml']);
   assert.equal(new Set([...misto.matchAll(/<w:numId w:val="(\d+)"\/>/g)].map(m=>m[1])).size,2,'tipi diversi allo stesso livello: il secondo ha la sua numerazione');
   const vuota=strFromU8(unzipSync(await crea({titolo:'Vuota',font:'Arial',albero:e('root',[ol(0,[li([t('a'),ol(1,[li([])])])])])}))['word/document.xml']);
   assert.deepEqual([...vuota.matchAll(/<w:ilvl w:val="(\d)"\/>/g)].map(m=>m[1]),['0','1'],'una voce vuota annidata resta al suo livello');}
  console.log('✓ DOCX: elenchi annidati — una numerazione, numeri composti, rientri dei livelli, trattino, font');
  assert.throws(()=>M.valida({titolo:'No',albero:e('root',[e('table',[e('tr',[],{altezzaRiga:900})])])}),/Altezza/);
  assert.throws(()=>M.valida({titolo:'No',albero:e('root',[e('p',[],{altezzaRiga:10})])}),/Altezza/);
  console.log('✓ DOCX: altezze minime delle righe delle tabelle');
  // Le celle unite (17 novembre): la resa dà colspan e rowspan, Word li fa celle larghe (gridSpan) e alte (vMerge).
  const unite=strFromU8(unzipSync(await crea({titolo:'Unite',font:'Arial',albero:e('root',[e('table',[e('tr',[e('td',[t('a')],{colspan:1,rowspan:2}),e('td',[t('b')])]),e('tr',[e('td',[t('c')])]),e('tr',[e('td',[t('d e')],{colspan:2,rowspan:1})])])])}))['word/document.xml']);
  assert((unite.match(/w:vMerge/g)||[]).length===2&&/w:gridSpan w:val="2"/.test(unite),'celle unite in Word');
  console.log('✓ DOCX: celle unite larghe e alte');
})().catch(e=>{console.error(e);process.exitCode=1;});
