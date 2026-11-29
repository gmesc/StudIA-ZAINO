'use strict';
/* La Scrittura visuale nell'app viva (Ticket 2, fase «WYSIWYG di base» del piano).
 * Cablaggio, non logica: la logica la provano test/appunti-specchio.js e
 * test/appunti-visuale.js. Qui: che cosa si vede, che cosa arriva a CodeMirror e al
 * disco, e chi governa l'annulla. Gesti veri (mouse e tastiera via CDP) dove il
 * gesto è la cosa da provare.
 *   STUDIA_PORTA=9365 bash bin/prova-zaino.sh prova-appunti-visuale.js */
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), c = require('./cdp'), q = JSON.stringify;
async function wait(e, n = 150) { for (let i = 0; i < n; i++) { if (await c.val(e)) return; await c.pausa(80); } throw Error('Attesa: ' + e); }
const tasto = async (key, code, vk, mod = 0, testo) => { for (const type of ['keyDown', 'keyUp']) await c.invia('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk, modifiers: mod, ...(type === 'keyDown' && testo ? { text: testo } : {}) }); await c.pausa(60); };
const clic = async (p, n = 1) => { for (const type of ['mousePressed', 'mouseReleased']) await c.invia('Input.dispatchMouseEvent', { type, x: p.x, y: p.y, button: 'left', clickCount: n }); await c.pausa(80); };
// Il punto a schermo subito dopo `cerca` (o sulla parola, `dentro`) nella superficie del banco.
const punto = (host, cerca, dentro) => c.val(`(()=>{const root=document.querySelector(${q(host)}+' .zv-doc'),w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let t;while((t=w.nextNode())&&!t.textContent.includes(${q(cerca)}));if(!t)return null;const i=t.textContent.indexOf(${q(cerca)}),r=document.createRange();r.setStart(t,${dentro ? 'i+1' : 'i+' + cerca.length});r.setEnd(t,${dentro ? 'i+2' : 'i+' + cerca.length});const b=r.getBoundingClientRect();return {x:b.left+${dentro ? 'b.width/2' : '1'},y:b.top+b.height/2};})()`);
async function bottone(sel) {
  await c.rivelaStrumentoAppunti(sel);
  return c.val(`(()=>{const b=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2};})()`);
}
const CORPO = ['# Fotosintesi', '', 'La _fotosintesi_ converte la **luce solare** in energia chimica.', '', 'Un secondo paragrafo, scritto a mano con una snake_case.', '',
  '> [!nota] Da ricordare', '> Avviene nei cloroplasti, vedi [p. 3](pdf:01#p=3).', '', '* clorofilla', '* acqua', '', '%%nota privata%%', ''].join('\n');

(async () => {
  await c.collega(); await wait("typeof zainoAttivo==='function'&&typeof noteOpen==='function'&&zainoAttivo()==='biologia'");
  const vault = await c.val('vault.path'); A(vault.includes('studia-zaino-prova-'), 'solo vault sintetico');
  await c.partiPulito();
  const prima = await c.val('({banco:bancoStato(),memoria:{...localStorage}})');
  const disco = f => require('../../lib/appunti').parse(fs.readFileSync(path.join(vault, 'Zaini/biologia/APPUNTI', f), 'utf8')).body;
  // Come lo scrive lib/appunti.serialize da sempre: il bianco in fondo diventa un solo a capo.
  const salvato = t => String(t).replace(/\s+$/, '') + '\n';
  const preferenza = 'document.getElementById("setAppuntiVisuale")';
  async function ricaricaPreferenza() {
    const avvio = await c.val('performance.timeOrigin');
    await c.invia('Page.reload');
    await wait(`performance.timeOrigin!==${avvio}&&document.readyState==='complete'&&typeof AppuntiVisuale!=='undefined'&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'&&!!${preferenza}`);
    return c.val(`[AppuntiVisuale.abilitato(),${preferenza}.checked]`);
  }
  let file = [];
  try {
    await c.val("localStorage.removeItem('studia.appunti.visuale')");
    A.deepEqual(await ricaricaPreferenza(), [true,true], 'al primo avvio Scrittura visuale è accesa anche in Impostazioni');
    file = await c.val(`(()=>{const f=[${q(CORPO)},'Il secondo appunto.\\n'].map((b,i)=>notesApi().save('biologia',null,{title:'Visuale '+(i?'due':'uno')},b).file);notesReload();
      bancoForma('due-col');bancoAssegna('A','appunti');bancoAssegna('C','appunti2');noteOpen(f[0],NOTES);AppuntiA4.scegli(NOTES,'scrittura');return f;})()`);
    await wait('!!NOTES.cur&&!!document.querySelector("#noteHost .zv-doc h1")'); await c.pausa(200);

    // 1. Si vede la superficie, non il Markdown; a zero modifiche niente da salvare né da annullare.
    const vista = await c.val(`({motore:noteHost(NOTES).dataset.noteMotore,cm:document.querySelector('#noteHost .CodeMirror').offsetParent===null,
      h1:document.querySelector('#noteHost .zv-doc h1').textContent,riquadro:!!document.querySelector('#noteHost .zv-doc .ucallout.uc-nota .uc-head'),
      conservato:document.querySelector('#noteHost .zv-atomo')?.textContent||'',testo:NOTES.mde.value(),dirty:NOTES.dirty,h:AppuntiVisuale.cronologiaStato(NOTES)})`);
    A.equal(vista.motore, 'visuale'); A(vista.cm, 'CodeMirror nascosto'); A.equal(vista.h1, 'Fotosintesi'); A(vista.riquadro, 'il riquadro col markup dell’anteprima');
    A.equal(vista.testo, CORPO, 'aprire non riscrive niente'); A.equal(vista.dirty, false); A.deepEqual(vista.h, { undo: 0, redo: 0 }, 'appena aperto, niente da annullare (R9)');

    // 2. Più paragrafi, battuti davvero: arriva a CodeMirror solo il blocco toccato, poi al disco.
    await clic(await punto('#noteHost', 'energia chimica.'));
    await c.invia('Input.insertText', { text: ' Serve la clorofilla.' }); await tasto('Enter', 'Enter', 13, 0, '\r');
    await c.invia('Input.insertText', { text: 'Paragrafo nato con Invio.' }); await c.pausa(150);
    const scritto = await c.val('NOTES.mde.value()');
    A(scritto.includes('energia chimica. Serve la clorofilla.\n\nParagrafo nato con Invio.'), scritto);
    for (const r of ['Un secondo paragrafo, scritto a mano con una snake_case.', '* clorofilla', '%%nota privata%%', '> Avviene nei cloroplasti, vedi [p. 3](pdf:01#p=3).']) A(scritto.includes(r), 'blocco non toccato intatto: ' + r);
    await wait('!NOTES.dirty'); A.equal(disco(file[0]), salvato(await c.val('NOTES.mde.value()')), 'l’autosalvataggio scrive il testo dello specchio');

    // 3. I formati dalla barra di APPUNTI li fa la superficie.
    await clic(await punto('#noteHost', 'Paragrafo', true), 2);
    await clic(await bottone('#noteHost .editor-toolbar button.bold'));
    A(await c.val('NOTES.mde.value().includes("**Paragrafo** nato con Invio.")'), 'grassetto dalla barra');
    // Il menu ¶ scrive in CodeMirror al cursore: la superficie gliel'ha portato sul suo blocco.
    await clic(await bottone('#noteHost .note-stile-testo')); await wait("!!document.querySelector('.note-stili-menu:popover-open')");
    await clic(await bottone('.note-stili-menu button[data-livello="1"]')); await c.pausa(100);
    A(await c.val('NOTES.mde.value().includes("\\n# **Paragrafo** nato con Invio.")'), 'titolo dal menu ¶: ' + (await c.val('NOTES.mde.value()')).slice(0, 200));
    A(await c.val(`[...document.querySelectorAll('#noteHost .zv-doc h1')].some(h=>h.textContent==='Paragrafo nato con Invio.')`), 'la superficie lo mostra come titolo');

    // 4. Annulla e ripeti: bottoni e ⌘Z/⌘⇧Z passano dalla superficie, il testo segue.
    const passi = await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo'); A(passi >= 3, 'passi: ' + passi);
    await clic(await bottone('#noteHost .editor-toolbar .ncb-undo'));
    A(await c.val('NOTES.mde.value().includes("\\n**Paragrafo** nato con Invio.")'), 'il bottone ↶ toglie il titolo');
    await tasto('z', 'KeyZ', 90, 4); A(await c.val('NOTES.mde.value().includes("\\nParagrafo nato con Invio.")'), '⌘Z toglie il grassetto');
    await tasto('z', 'KeyZ', 90, 4 | 8); A(await c.val('NOTES.mde.value().includes("**Paragrafo** nato")'), '⌘⇧Z lo rimette');
    A.equal(await c.val('document.querySelector("#noteHost .ncb-redo").getAttribute("aria-disabled")'), 'false', 'il bottone ↷ segue la superficie');

    // 5. Un inserimento da fuori (la chat, una citazione) arriva alla superficie come UN passo d'annulla.
    const primaFuori = await c.val('NOTES.mde.value()');
    await c.val(`noteInserisci('Aggiunto da fuori [p. 2](pdf:01#p=2)',NOTES)`); await c.pausa(150);
    A(await c.val(`[...document.querySelectorAll('#noteHost .zv-doc p')].some(p=>p.textContent==='Aggiunto da fuori p. 2')`), 'l’inserimento si vede nella superficie');
    await c.val('noteCronologia(NOTES,false)'); await c.pausa(100);
    A.equal(await c.val('NOTES.mde.value()'), primaFuori, 'un ⌘Z toglie l’inserimento intero, e il testo torna identico');

    // 6. Il foglio A4: la superficie si nasconde, l'annulla resta suo; al ritorno il fuoco va nella superficie.
    await c.val("AppuntiA4.scegli(NOTES,'a4')"); await wait("!!document.querySelector('#noteHost .note-a4-paper')");
    A.equal(await c.val('noteHost(NOTES).dataset.noteMotore+"/"+document.querySelector("#noteHost .note-visuale").hidden'), 'markdown/true');
    await c.val('noteCronologia(NOTES,true)'); A(await c.val('NOTES.mde.value().includes("Aggiunto da fuori")'), 'ripeti nel foglio A4');
    await c.val('noteAlternaVista(NOTES)'); await c.pausa(150);
    A.equal(await c.val('noteHost(NOTES).dataset.noteMotore'), 'visuale');
    A(await c.val('document.activeElement.classList.contains("zv-doc")&&document.activeElement.closest("#noteHost")!==null'), 'tornando in Scrittura si scrive nella superficie, non nel CodeMirror nascosto');

    // 7. La vista Markdown: si scrive in CodeMirror; tornando in Scrittura la superficie lo mostra.
    await clic(await bottone('#noteHost .note-vista-markdown'));
    A(await c.val("document.querySelector('#noteHost .CodeMirror').offsetParent!==null&&document.querySelector('#noteHost .note-vista-markdown').getAttribute('aria-pressed')==='true'"), 'Markdown visibile e premuto');
    await c.val("(()=>{const cm=NOTES.mde.codemirror;cm.focus();cm.setCursor(cm.lastLine(),0);})()"); await c.invia('Input.insertText', { text: 'Scritto in Markdown con **forza**.' }); await c.pausa(100);
    A(await c.val("document.querySelector('#noteHost .zv-doc').textContent.includes('Scritto in Markdown')") === false, 'mentre si scrive in Markdown la superficie aspetta');
    await clic(await bottone('#noteHost .note-viste [data-note-vista="scrittura"]')); await c.pausa(150);
    A(await c.val(`[...document.querySelectorAll('#noteHost .zv-doc strong')].some(s=>s.textContent==='forza')`), 'la superficie riletta mostra ciò che si è scritto in Markdown');

    // 8. IME e incolla.
    await clic(await punto('#noteHost', 'Scritto in Markdown'));
    await c.invia('Input.imeSetComposition', { text: 'perche', selectionStart: 6, selectionEnd: 6 }); await c.pausa(60);
    await c.invia('Input.imeSetComposition', { text: 'perché', selectionStart: 6, selectionEnd: 6 }); await c.pausa(60);
    await c.invia('Input.insertText', { text: ' perché' }); await c.pausa(150);
    const ime = await c.val('NOTES.mde.value()'); A.equal((ime.match(/perch/g) || []).length, 1, 'la composizione arriva una volta sola: ' + ime.slice(-80));
    await c.val(`(()=>{const dt=new DataTransfer();dt.setData('text/plain','Riga incollata uno\\n\\nRiga incollata due');document.querySelector('#noteHost .zv-doc').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true}));})()`); await c.pausa(150);
    A(await c.val('/Riga incollata uno\\n\\nRiga incollata due/.test(NOTES.mde.value())'), 'l’incolla diventa paragrafi nel testo');
    const primaHtml = await c.val('NOTES.mde.value()');
    await c.pausa(500);
    const incollato = '<p>Leggi <a href="https://example.org/voce_(test)?a=1&amp;b=2"><strong>questa fonte</strong></a> oppure <a href="mailto:info@example.org">scrivi</a>. <a href="javascript:void(0)">testo semplice</a>.</p><script>script estraneo</script>';
    await c.val(`(() => {
      const dati=new DataTransfer();dati.setData('text/html',${q(incollato)});
      document.querySelector('#noteHost .zv-doc').dispatchEvent(new ClipboardEvent('paste',{clipboardData:dati,bubbles:true,cancelable:true}));
    })()`);
    const indirizzoIncollato = 'https://example.org/voce_%28test%29?a=1&b=2';
    A.deepEqual(await c.val(`Array.from(document.querySelectorAll('#noteHost .zv-doc [data-zref]')).filter(a=>['questa fonte','scrivi'].includes(a.textContent)).map(a=>[a.textContent,a.dataset.zref,!!(a.closest('strong')||a.querySelector('strong'))])`),
      [['questa fonte',indirizzoIncollato,true],['scrivi','mailto:info@example.org',false]], 'l’incolla HTML conserva collegamenti e grassetto');
    const dopoHtml = await c.val('NOTES.mde.value()');
    A(dopoHtml.includes(indirizzoIncollato) && dopoHtml.includes('[scrivi](mailto:info@example.org)'), 'i collegamenti sono scritti nel corpo');
    A(dopoHtml.includes('testo semplice') && !dopoHtml.includes('javascript:') && !dopoHtml.includes('script estraneo'), 'un indirizzo non supportato conserva il testo e lo script viene scartato');
    A.equal(await c.val('AppuntiVisuale.rifiutaSalvataggio(NOTES)'), null, 'il corpo incollato passa il giro del codec');
    await tasto('z', 'KeyZ', 90, 4);
    A.equal(await c.val('NOTES.mde.value()'), primaHtml, 'Annulla toglie tutto il contenuto incollato');
    await wait('!NOTES.dirty');

    // 9. Due banchi: ognuno il suo testo e il suo annulla.
    await c.val(`noteOpen(${q(file[1])},noteStati()[1])`); await wait('!!noteStati()[1].cur&&!!document.querySelector("#noteHost2 .zv-doc")'); await c.pausa(200);
    await clic(await punto('#noteHost2', 'Il secondo appunto.')); await c.invia('Input.insertText', { text: ' Solo qui.' }); await c.pausa(100);
    const due = await c.val('({a:NOTES.mde.value().includes("Solo qui"),b:noteStati()[1].mde.value(),ha:AppuntiVisuale.cronologiaStato(NOTES).undo,hb:AppuntiVisuale.cronologiaStato(noteStati()[1]).undo})');
    A(!due.a && due.b === 'Il secondo appunto. Solo qui.\n' && due.hb >= 1 && due.ha >= 1, q(due));
    await wait('!noteStati()[1].dirty');

    // 10. Spostare un appunto fra banchi conserva documento, annulla e selezione (R10, decisione del 15 novembre).
    const primaSposta = await c.val('({testo:NOTES.mde.value(),h:AppuntiVisuale.cronologiaStato(NOTES)})');
    await c.val(`noteOpen(${q(file[0])},noteStati()[1])`); await wait(`noteStati()[1].cur?.file===${q(file[0])}&&!NOTES.cur`); await c.pausa(150);
    const dopoSposta = await c.val('({testo:noteStati()[1].mde.value(),h:AppuntiVisuale.cronologiaStato(noteStati()[1]),vuoto:NOTES.mde.value(),hv:AppuntiVisuale.cronologiaStato(NOTES)})');
    A.equal(dopoSposta.testo, primaSposta.testo); A.deepEqual(dopoSposta.h, primaSposta.h, 'l’annulla viaggia col documento');
    A.equal(dopoSposta.vuoto, ''); A.deepEqual(dopoSposta.hv, { undo: 0, redo: 0 }, 'il banco lasciato non annulla l’appunto che se n’è andato');
    await c.val('noteCronologia(noteStati()[1],false)'); A.notEqual(await c.val('noteStati()[1].mde.value()'), primaSposta.testo, 'l’annulla spostato funziona nel banco nuovo');
    await c.val('noteCronologia(noteStati()[1],true)'); A.equal(await c.val('noteStati()[1].mde.value()'), primaSposta.testo);

    // 11. Cambiare appunto nel banco: documento nuovo, annulla da zero (R9).
    await c.val(`noteOpen(${q(file[1])},noteStati()[1])`); await wait(`noteStati()[1].cur?.file===${q(file[1])}`); await c.pausa(150);
    A.deepEqual(await c.val('AppuntiVisuale.cronologiaStato(noteStati()[1])'), { undo: 0, redo: 0 }, 'cambio appunto: niente da annullare');
    A.equal(await c.val('noteStati()[1].mde.value()'), 'Il secondo appunto. Solo qui.\n');
    A.equal(disco(file[0]), salvato(primaSposta.testo), 'l’appunto lasciato è salvato com’era');

    // 11b. Le tabelle: si scrive nelle celle (Invio va a capo nella cella), e il dialogo di sempre lo apre «Modifica tabella».
    const tf=await c.val(`(()=>{const r=notesApi().save('biologia',null,{title:'Visuale tabella'},'Prima.\\n\\n'+AppuntiTabelle.scrivi({version:1,header:true,style:{},rows:[['Organulo','Funzione'],['Ribosoma','Proteine']]})+'\\n\\nDopo.\\n');notesReload();noteOpen(r.file,NOTES);AppuntiA4.scegli(NOTES,'scrittura');return r.file;})()`);
    file.push(tf);await wait('!!document.querySelector("#noteHost .zv-doc table")');await c.pausa(150);
    A.equal(await c.val('document.querySelector("#noteHost .note-visuale-tabella").hidden'),true,'fuori dalla tabella il bottone non c’è');
    await clic(await punto('#noteHost', 'Proteine'));await tasto('Enter','Enter',13,0,'\r');await c.invia('Input.insertText',{text:'e enzimi'});await c.pausa(150);
    const cella=await c.val(`(()=>{const r=NOTES.mde.value().split('\\n'),i=r.indexOf('\\x60\\x60\\x60zaino-tabella');return AppuntiTabelle.leggi(r,i).tabella;})()`);
    A.equal(cella.rows[1][1],'Proteine\ne enzimi','Invio in una cella va a capo nella cella');A.equal(cella.version,1,'e la tabella resta versione 1');
    A.equal(await c.val('document.querySelector("#noteHost .note-visuale-tabella").hidden'),false,'col cursore nella tabella compare «Modifica tabella»');
    await clic(await bottone('#noteHost .note-visuale-tabella'));await wait("!!document.querySelector('.note-tabella-dialog[open]')");
    A.deepEqual(await c.val(`[...document.querySelectorAll('.note-tabella-celle textarea')].map(x=>x.value)`),['Organulo','Funzione','Ribosoma','Proteine\ne enzimi'],'si apre la tabella del cursore');
    const passiTab=await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo');
    await c.clicca('.note-tabella-dialog .note-tabella-pallino[aria-label="Riga 2"]');
    await c.clicca('.note-tabella-dialog button[aria-label="Nuova riga sotto"]');
    await c.clicca('.note-tabella-dialog button[aria-label="Applica"]');
    await wait("!document.querySelector('.note-tabella-dialog[open]')");await c.pausa(150);
    A.equal(await c.val('document.querySelectorAll("#noteHost .zv-doc table tr").length'),3,'Applica arriva nella superficie');
    A(await c.val('document.activeElement.classList.contains("zv-doc")'),'chiuso il dialogo si torna a scrivere nel testo, non sul bottone');
    A.equal(await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo'),passiTab+1,'Applica è un passo d’annulla');
    await tasto('z','KeyZ',90,4);A.equal(await c.val('document.querySelectorAll("#noteHost .zv-doc table tr").length'),2,'⌘Z toglie la riga');
    A(await c.val('NOTES.mde.value().includes("Proteine\\\\ne enzimi")'),'e lascia la cella scritta prima');
    /* ⚠️ La strada che sbagliava: il bottone Tabella della BARRA prende il fuoco al clic, e chiuso il
       dialogo il browser lo rimetteva lì. Si deve tornare a scrivere nel testo. */
    await clic(await punto('#noteHost', 'Ribosoma'));await clic(await bottone('#noteHost .editor-toolbar .ncb-tabella'));await wait("!!document.querySelector('.note-tabella-dialog[open]')");
    A.equal(await c.val('document.activeElement.closest(".note-tabella-dialog")!==null'),true,'il dialogo ha il fuoco');
    await c.clicca('.note-tabella-dialog button[aria-label="Annulla"]');await wait("!document.querySelector('.note-tabella-dialog[open]')");await c.pausa(100);
    A(await c.val('document.activeElement.classList.contains("zv-doc")'),'chiuso il dialogo aperto dalla barra, il fuoco torna nel testo: '+await c.val('document.activeElement.className'));
    await wait('!NOTES.dirty');

    /* 11c. I difetti visti dall'utente (17 novembre). Un appunto che finisce con un riquadro: con la
       tastiera se ne esce (Invio su riga vuota, freccia giù), un clic sotto scrive sotto, e un a capo
       in fondo al riquadro non rende l'appunto non salvabile. */
    const apri=async(titolo,corpo)=>{const fx=await c.val(`(()=>{const r=notesApi().save('biologia',null,{title:${q(titolo)}},${q(corpo)});notesReload();noteOpen(r.file,NOTES);AppuntiA4.scegli(NOTES,'scrittura');return r.file;})()`);file.push(fx);await wait('!!document.querySelector("#noteHost .zv-doc")&&NOTES.cur?.file==='+q(fx));await c.pausa(150);return fx;};
    const avviso=()=>c.val('({hidden:document.querySelector("#noteHost .note-visuale-avviso").hidden,testo:document.querySelector("#noteHost .note-visuale-avviso").textContent})');
    const tabellaProtetta = require('../../App/assets/appunti/tabelle').scrivi({
      version: 2, header: true, style: {}, rows: [['Cella protetta']], cells: [[{ font: 'Georgia, serif' }]],
    });
    const titoloRimando = '#### Titolo di prova · «*[==«Lanterna fittizia»==](ev:abcdef123456)*» e *[[01-scheda|Rimando interno]]* e *$x$*';
    const fProtetto = await apri('Visuale rimando in corsivo', titoloRimando + '\n\n' + tabellaProtetta + '\n\nUltimo paragrafo.\n');
    const modificaMarkdown = '#noteHost .zv-zainoOpaco > .note-visuale-modifica';
    const comandoVisibile = () => c.val(`!!document.querySelector(${q(modificaMarkdown)})?.getClientRects().length`);
    const testoEvidenze = () => c.val('evMappaDi({tipo:"appunto",radice:document.querySelector("#noteHost .zv-doc")}).testo');
    const primaEvidenze = await testoEvidenze();
    A(!primaEvidenze.includes('Modifica in Markdown'), 'il comando nascosto è fuori dal testo delle evidenze');
    A(await c.val('!!document.querySelector("#noteHost .zv-doc > h4 mark[data-ev=abcdef123456]")?.closest("em")'), 'il titolo è modificabile e il rimando resta evidenziato e in corsivo');
    A(await c.val('!!document.querySelector("#noteHost .zv-doc > h4 em .zv-wiki") && !!document.querySelector("#noteHost .zv-doc > h4 em .zv-formula")'), 'rimando interno e formula sono in corsivo');
    A.equal((await avviso()).hidden, true, 'il blocco protetto non apre un avviso generale');
    A.equal(await comandoVisibile(), false, 'il comando è nascosto prima della selezione');
    await clic(await punto('#noteHost', 'Titolo di prova'));
    await c.invia('Input.insertText', { text: ' aggiornato' });
    A.equal(await c.val('noteSave(false,NOTES)'), true, 'il titolo si salva anche accanto a un blocco protetto');
    await wait('!NOTES.dirty');
    const aggiornato = titoloRimando.replace('di prova ·', 'di prova aggiornato ·') + '\n\n' + tabellaProtetta + '\n\nUltimo paragrafo.\n';
    A.equal(disco(fProtetto), aggiornato, 'nel file restano il rimando e il blocco protetto');
    const aggiornatoEvidenze = await testoEvidenze();
    await clic(await punto('#noteHost', 'Cella protetta', true));
    await wait(`!!document.querySelector(${q(modificaMarkdown)})?.getClientRects().length`);
    A.equal(await c.val(`document.querySelector(${q(modificaMarkdown)}).textContent`), 'Modifica in Markdown');
    A.equal(await testoEvidenze(), aggiornatoEvidenze, 'anche il comando visibile resta fuori dal testo delle evidenze');
    const posizioneTail = await punto('#noteHost', 'Ultimo paragrafo.', true);
    await clic(posizioneTail);
    A.equal(await comandoVisibile(), false, 'il comando sparisce quando si sceglie un altro blocco');
    await clic(await punto('#noteHost', 'Cella protetta', true));
    await tasto('Tab', 'Tab', 9);
    A(await c.val(`document.activeElement.matches(${q(modificaMarkdown)})`), 'Tab porta al comando del blocco selezionato');
    await tasto('Enter', 'Enter', 13, 0, '\r');
    await wait('noteHost(NOTES).dataset.noteMotore==="markdown"');
    A.deepEqual(await c.val('(({line,ch})=>({line,ch}))(NOTES.mde.codemirror.getCursor())'), { line: 2, ch: 0 }, 'il cursore è all’inizio del blocco Markdown');
    A(await c.val('NOTES.mde.codemirror.hasFocus()'), 'si può scrivere subito in Markdown');
    A.equal(await c.val('NOTES.mde.value()'), aggiornato, 'aprire Markdown non modifica il testo');
    await c.val(`(()=>{const cm=NOTES.mde.codemirror;cm.replaceRange('Paragrafo riscritto.',{line:2,ch:0},{line:${tabellaProtetta.split('\n').length + 1},ch:3});})()`);
    await clic(await bottone('#noteHost .note-viste [data-note-vista="scrittura"]'));
    await wait('noteHost(NOTES).dataset.noteMotore==="visuale"');
    A(await c.val('!document.querySelector("#noteHost .zv-zainoOpaco")&&document.querySelector("#noteHost .zv-doc").textContent.includes("Paragrafo riscritto.")'), 'sostituito il blocco con Markdown supportato, si può scrivere in visuale');

    await apri('Visuale riquadro','Ciao.\n\n> [!nota] Nota\n> ddfdf\n');
    await clic(await punto('#noteHost','ddfdf'));await tasto('Enter','Enter',13,0,'\r');await tasto('Enter','Enter',13,0,'\r');await c.invia('Input.insertText',{text:'fuori'});await c.pausa(500);
    A.equal(await c.val('NOTES.mde.value()'),'Ciao.\n\n> [!nota] Nota\n> ddfdf\n\nfuori\n','Invio su riga vuota in fondo al riquadro esce sotto, senza lasciarla dentro');
    A.equal((await avviso()).hidden,true,'e si salva');
    await clic(await punto('#noteHost','ddfdf'));await tasto('Enter','Enter',13,8,'\r');await c.pausa(600);
    A.equal((await avviso()).hidden,true,'⚠️ un a capo in fondo al riquadro non rende l’appunto non salvabile');
    A.equal(await c.val('noteSave(false,NOTES)'),true,'il salvataggio passa');
    await apri('Visuale freccia','Ciao.\n\n> [!nota] Nota\n> ddfdf\n');
    await clic(await punto('#noteHost','ddfdf'));await tasto('ArrowDown','ArrowDown',40);await c.invia('Input.insertText',{text:'sotto'});await c.pausa(200);
    A.match(await c.val('NOTES.mde.value()'),/> ddfdf\n\nsotto\n$/,'freccia giù dall’ultimo riquadro crea la riga sotto');
    const formulaFinale = '$$\nx^2\n$$\n';
    await apri('Visuale cursore dopo la formula', formulaFinale);
    await clic(await bottone('#noteHost .zv-blockMath'));
    await tasto('ArrowRight', 'ArrowRight', 39);
    await wait('!!document.querySelector("#noteHost .zv-doc .ProseMirror-gapcursor")');
    await tasto('ArrowDown', 'ArrowDown', 40);
    A(await c.val(`(() => {
      const doc=document.querySelector('#noteHost .zv-doc'), p=doc.lastElementChild, s=getSelection();
      return document.activeElement===doc && p.matches('p') && p.contains(s.anchorNode) && s.isCollapsed;
    })()`), 'freccia giù dallo spazio dopo la formula apre una riga scrivibile con il cursore');
    A.equal(await c.val('NOTES.mde.value()'), formulaFinale, 'la riga vuota non modifica il sorgente');
    await c.invia('Input.insertText', {text:'Dopo la formula.'});
    A.equal(await c.val('NOTES.mde.value()'), formulaFinale+'\nDopo la formula.\n');
    await apri('Visuale clic sotto','Ciao.\n\n> [!nota] Nota\n> ddfdf\n');
    const giu=await c.val(`(()=>{const d=document.querySelector('#noteHost .zv-doc'),u=d.lastElementChild.getBoundingClientRect(),b=document.querySelector('#noteHost .note-visuale').getBoundingClientRect();return {x:u.left+40,y:Math.min(b.bottom-10,u.bottom+60)};})()`);
    await clic(giu);await c.invia('Input.insertText',{text:'giu'});await c.pausa(200);
    A.match(await c.val('NOTES.mde.value()'),/> ddfdf\n\ngiu\n$/,'un clic sotto l’ultimo blocco scrive sotto');
    /* Anche dopo un paragrafo scritto (prova a mano del 18 novembre): il cursore compare su una riga
       nuova sotto, dov'è il clic. ⚠️ Prima finiva in coda all'ultima parola. Finché non si scrive il
       testo resta com'era. */
    await apri('Visuale clic sotto il testo','Ciao.\n\nUltimo paragrafo.\n');
    const giu2=await c.val(`(()=>{const d=document.querySelector('#noteHost .zv-doc'),u=d.lastElementChild.getBoundingClientRect(),b=document.querySelector('#noteHost .note-visuale').getBoundingClientRect();return {x:u.left+40,y:Math.min(b.bottom-10,u.bottom+60)};})()`);
    await clic(giu2);await c.pausa(100);
    const sotto=await c.val(`(()=>{const s=getSelection(),n=s.anchorNode,p=(n&&n.nodeType===1?n:n?.parentElement)?.closest('p'),u=[...document.querySelectorAll('#noteHost .zv-doc > p')].find(x=>x.textContent==='Ultimo paragrafo.');return {riga:!!p&&p!==u&&p.textContent===''&&p.getBoundingClientRect().top>=u.getBoundingClientRect().bottom-1,md:NOTES.mde.value(),sporco:NOTES.dirty};})()`);
    A.deepEqual(sotto,{riga:true,md:'Ciao.\n\nUltimo paragrafo.\n',sporco:false},'un clic sotto il testo mette il cursore su una riga nuova, sotto, senza cambiare il testo');
    await c.invia('Input.insertText',{text:'nuova'});await c.pausa(200);
    A.equal(await c.val('NOTES.mde.value()'),'Ciao.\n\nUltimo paragrafo.\n\nnuova\n','e ciò che si scrive va lì');
    await apri('Visuale selezione dopo A4', 'Primo **punto** e ultimo.\n\nSecondo blocco.\n');
    await clic(await punto('#noteHost', 'punto', true), 2);
    A.equal(await c.val('getSelection().toString()'), 'punto');
    await tasto('j', 'KeyJ', 74, 4);
    await wait('!!document.querySelector("#noteHost .note-a4-paper")');
    await tasto('j', 'KeyJ', 74, 4);
    A.equal(await c.val('getSelection().toString()'), 'punto', 'tornando dal foglio A4 resta selezionato lo stesso testo');
    A(await c.val('document.activeElement.classList.contains("zv-doc")'), 'il ritorno da A4 riporta il fuoco al testo');
    const corpoCursore = 'Una **parola** [fonte](pdf:01#p=3) e bersaglio finale.\n';
    await apri('Visuale cursore e formati', corpoCursore);
    const ancora = () => c.val(`(() => {
      const s=getSelection(), root=document.querySelector('#noteHost .zv-doc p');
      if (!root?.contains(s.anchorNode) || !s.isCollapsed) return null;
      const r=document.createRange();r.selectNodeContents(root);r.setEnd(s.anchorNode,s.anchorOffset);
      return r.toString();
    })()`);
    await clic(await bottone('#noteHost .note-vista-markdown'));
    await c.val(`NOTES.mde.codemirror.setCursor(0, ${corpoCursore.indexOf('bersaglio') + 3})`);
    await clic(await bottone('#noteHost .note-viste [data-note-vista="scrittura"]'));
    A.equal(await ancora(), 'Una parola fonte e ber', 'da Markdown il cursore atterra nella stessa parola');
    await tasto('j', 'KeyJ', 74, 4);
    await wait('!!document.querySelector("#noteHost .note-a4-paper p")');
    const puntoA4 = await c.val(`(() => {
      const p=document.querySelector('#noteHost .note-a4-paper p'), t=p.lastChild;
      const da=t.textContent.indexOf('bersaglio')+3, r=document.createRange();
      r.setStart(t,da);r.setEnd(t,da+1);
      const b=r.getBoundingClientRect();return {x:b.left+.25,y:b.top+b.height/2};
    })()`);
    await clic(puntoA4);await clic(puntoA4,2);
    A.equal(await ancora(), 'Una parola fonte e ber', 'il doppio clic da A4 apre il testo nello stesso punto');
    const voceFiglia = '   1. Una **piccola** voce';
    await apri('Visuale selezione Markdown', '1. Voce madre\n'+voceFiglia+'\n2. Voce seguente\n');
    await clic(await bottone('#noteHost .note-vista-markdown'));
    const inizioFiglia = voceFiglia.indexOf('piccola');
    await c.val(`(() => {
      const cm=NOTES.mde.codemirror;
      cm.replaceRange(' aggiornata',{line:2,ch:cm.getLine(2).length});
      cm.setSelection({line:1,ch:${inizioFiglia + 'piccola'.length}},{line:1,ch:${inizioFiglia}});
    })()`);
    await clic(await bottone('#noteHost .note-viste [data-note-vista="scrittura"]'));
    A.deepEqual(await c.val(`(() => {
      const s=getSelection(), p=s.anchorNode?.parentElement?.closest('p');
      return [s.toString(),p?.textContent,s.anchorOffset > s.focusOffset];
    })()`), ['piccola','Una piccola voce',true], 'da Markdown si conserva l’intervallo e il verso della selezione nella voce figlia');
    A(await c.val('document.querySelector("#noteHost .zv-doc").textContent.includes("Voce seguente aggiornata")'), 'al ritorno si vede anche la modifica Markdown');
    // Il menu ¶ su una voce d'elenco: la voce selezionata diventa titolo (esce dall'elenco), non l'ultima.
    await apri('Visuale elenco','- uno\n- inviare via piattaforma\n- tre\n- quattro\n');
    A.equal(await c.val('getComputedStyle(document.querySelector("#noteHost .zv-doc li p")).marginBottom'),'0px','le voci d’elenco senza lo stacco dei paragrafi');
    await clic(await punto('#noteHost','piattaforma',true),2);
    await clic(await bottone('#noteHost .note-stile-testo'));await wait("!!document.querySelector('.note-stili-menu:popover-open')");
    await clic(await bottone('.note-stili-menu button[data-livello="2"]'));await c.pausa(200);
    A.equal(await c.val('NOTES.mde.value()'),'- uno\n\n## inviare via piattaforma\n\n- tre\n- quattro\n','il titolo va sulla voce selezionata, che esce dall’elenco');
    A.equal(await c.val('document.querySelectorAll("#noteHost .zv-doc h2").length'),1,'e una sola voce diventa titolo');

    /* 11d. I riquadri e le tabelle nella superficie (seconda prova a mano, 17 novembre). ⚠️ Prima il
       menu dei riquadri scriveva in CodeMirror in coda alla riga del blocco: «> [!nota] Nota» diventava
       testo, salvato protetto con le barre rovesce. */
    const k2=await c.val('CALLOUTS[1].k'),l2=await c.val('calloutDef(CALLOUTS[1].k).label'),l1=await c.val('calloutDef(CALLOUTS[0].k).label'),k1=await c.val('CALLOUTS[0].k');
    await apri('Visuale bolla','Ciao.\n');
    await clic(await punto('#noteHost','Ciao.'));await tasto('Enter','Enter',13,0,'\r');await c.invia('Input.insertText',{text:'>'});await c.invia('Input.insertText',{text:' '});
    await wait("!!document.querySelector('#calloutMenu[open] button[data-cal].scelto')");
    await tasto('ArrowDown','ArrowDown',40);await tasto('Enter','Enter',13,0,'\r');await c.invia('Input.insertText',{text:'dentro'});await c.pausa(200);
    A.equal(await c.val('NOTES.mde.value()'),'Ciao.\n\n> [!'+k2+'] '+l2+'\n> dentro\n','«> » apre la bolla; freccia giù e Invio fanno il secondo riquadro');
    A(await c.val('!!document.querySelector("#noteHost .zv-doc .ucallout.uc-'+k2+'")'),'e la superficie lo disegna come riquadro');
    await apri('Visuale citazione','Ciao.\n');
    await clic(await punto('#noteHost','Ciao.'));await tasto('Enter','Enter',13,0,'\r');await c.invia('Input.insertText',{text:'>'});await c.invia('Input.insertText',{text:' '});await wait("!!document.querySelector('#calloutMenu[open]')");
    await c.invia('Input.insertText',{text:'citata'});await c.pausa(200);
    A.equal(await c.val('NOTES.mde.value()'),'Ciao.\n\n> citata\n','chi continua a scrivere tiene la citazione');
    A.equal(await c.val('document.querySelector("#calloutMenu").hasAttribute("open")'),false,'e la bolla se ne va');
    await apri('Visuale barra riquadro','Ciao.\n');
    await clic(await punto('#noteHost','Ciao.'));await clic(await bottone('#noteHost .editor-toolbar .ncb-callout'));await wait("!!document.querySelector('#calloutMenu[open] button[data-cal]')");
    await clic(await bottone('#calloutMenu button[data-cal="'+k1+'"]'));await c.pausa(200);
    A.equal(await c.val('NOTES.mde.value()'),'> [!'+k1+'] '+l1+'\n> Ciao.\n','il 📜 della barra fa del paragrafo un riquadro, senza barre rovesce');
    // La tabella nella superficie col vestito dell'anteprima.
    await apri('Visuale tabella vestita','Prima.\n\n'+await c.val(`AppuntiTabelle.scrivi(AppuntiTabelle.altezzaRiga(AppuntiTabelle.allineaColonna({version:1,header:true,style:{headerBackground:'#0f766e',headerColor:'#ffffff',borderMode:'rows'},rows:[['A','B'],['1','2']]},1,'right'),1,12))`)+'\n');
    const vest=await c.val(`(()=>{const t=document.querySelector('#noteHost .zv-doc table'),th=t.querySelector('th'),tr=t.querySelectorAll('tr')[1],td=tr.querySelectorAll('td')[1],s=getComputedStyle;return {fondo:s(th).backgroundColor,allinea:s(th).textAlign,alta:tr.getBoundingClientRect().height,destra:s(td).textAlign,griglia:s(td).borderLeftWidth};})()`);
    A.equal(vest.fondo,'rgb(15, 118, 110)','l’intestazione col suo fondo');A.notEqual(vest.allinea,'center','l’intestazione non centrata');
    A(Math.abs(vest.alta-12*96/25.4)<3,'la riga alta 12 mm: '+vest.alta);A.equal(vest.destra,'right','la colonna allineata a destra');A.equal(vest.griglia,'0px','bordi a righe, non a griglia');

    /* 11g. I tasti della tabella dei tasti (? nella barra) valgono anche qui. Prova a mano del 18
       novembre: ⇧⌘H non faceva niente. Erano tasti di EasyMDE, e con la superficie in vista CodeMirror
       è nascosto: i suoi tasti non arrivano. Gli stessi tasti, la stessa cosa del bottone. */
    await apri('Visuale tasti','Primo.\n');
    const riga=()=>c.val('NOTES.mde.value().split("\\n")[0]');
    await clic(await punto('#noteHost','Primo'));
    const H=[4,'h','KeyH',72],SH=[4|8,'H','KeyH',72],dai=async([m,k,cd,vk])=>{await tasto(k,cd,vk,m);await c.pausa(80);};
    await dai(H);A.equal(await riga(),'# Primo.','⌘H: il testo diventa titolo 1');
    await dai(H);A.equal(await riga(),'## Primo.','⌘H: titolo più piccolo');
    await dai(SH);A.equal(await riga(),'# Primo.','⇧⌘H: titolo più grande');
    await dai(SH);A.equal(await riga(),'Primo.','⇧⌘H dal titolo 1 torna testo, come in Markdown');
    await dai(SH);A.equal(await riga(),'###### Primo.','⇧⌘H dal testo dà il titolo 6, come in Markdown');
    await dai(H);A.equal(await riga(),'Primo.','⌘H dal titolo 6 torna testo');
    for(const [m,k,cd,vk,atteso,nome] of [[4,'l','KeyL',76,'* Primo.','⌘L: elenco puntato'],[4|1,'l','KeyL',76,'1. Primo.','⌘⌥L: elenco numerato'],[4,"'",'Quote',222,'> Primo.','⌘\': citazione'],[4|1,'c','KeyC',67,'```','⌘⌥C: blocco di codice']]){
      await dai([m,k,cd,vk]);A.equal(await riga(),atteso,nome+': '+q(await c.val('NOTES.mde.value()')));
      await dai([m,k,cd,vk]);A.equal(await riga(),'Primo.',nome+', di nuovo: torna testo');
    }
    await apri('Visuale collegamenti', 'Prima **la parola** dopo.\n');
    const fuocoFinestra = 'document.activeElement.matches("#uiModal[open] > .um-card")';
    const raggiungiIndirizzo = async () => {
      await wait(fuocoFinestra);
      await tasto('Tab', 'Tab', 9);
      await wait('document.activeElement.id === "umInput"');
    };
    await clic(await punto('#noteHost', 'parola', true), 2);
    const primaLink = await c.val('NOTES.mde.value()');
    await dai([4, 'k', 'KeyK', 75]);
    A(await c.val('document.querySelector("#uiModal").hasAttribute("open")'),
      '⌘K deve aprire un campo in cui scrivere l’indirizzo. Corpo: ' + q(await c.val('NOTES.mde.value()')));
    A.equal(await c.val('NOTES.mde.value()'), primaLink, 'aprire il dialogo non cambia l’appunto');
    await raggiungiIndirizzo();
    const indirizzo = 'https://example.org/scheda';
    await c.invia('Input.insertText', { text: indirizzo });
    await tasto('Enter', 'Enter', 13);
    const rimandoWeb = '#noteHost .zv-doc .zv-rimando';
    A.deepEqual(await c.val(`(()=>{const a=document.querySelector(${q(rimandoWeb)});return [a.dataset.zref,a.textContent,!!(a.closest('strong')||a.querySelector('strong'))];})()`),
      [indirizzo, 'parola', true], 'il link mantiene il testo al punto scelto e il grassetto');
    A(await c.val('document.activeElement.classList.contains("zv-doc")'), 'confermando si torna a scrivere');
    A.equal(await c.val('AppuntiVisuale.rifiutaSalvataggio(NOTES)'), null, 'il collegamento conserva la formattazione nel giro del codec');
    await clic(await punto('#noteHost', 'parola', true));
    await clic(await bottone('#noteHost .editor-toolbar button.link'));
    await raggiungiIndirizzo();
    A.equal(await c.val('document.activeElement.value'), indirizzo, 'il bottone modifica l’indirizzo del link al cursore');
    await c.invia('Input.insertText', { text: indirizzo + '/nuova' });
    await tasto('Enter', 'Enter', 13);
    A.equal(await c.val(`document.querySelector(${q(rimandoWeb)}).dataset.zref`), indirizzo + '/nuova');
    await tasto('z', 'KeyZ', 90, 4);
    A.equal(await c.val(`document.querySelector(${q(rimandoWeb)}).dataset.zref`), indirizzo, 'Annulla ripristina l’indirizzo iniziale');
    await tasto('z', 'KeyZ', 90, 4);
    A.equal(await c.val('NOTES.mde.value()'), primaLink, 'un altro Annulla toglie il link e conserva il testo');
    await clic(await punto('#noteHost', 'dopo.'));
    await dai([4, 'k', 'KeyK', 75]);
    await wait(fuocoFinestra);
    await tasto('Escape', 'Escape', 27);
    A.equal(await c.val('NOTES.mde.value()'), primaLink, 'Esc chiude senza cambiare il testo');
    A(await c.val('document.activeElement.classList.contains("zv-doc")'), 'Esc restituisce il cursore al testo');
    await dai([4, 'k', 'KeyK', 75]);
    await raggiungiIndirizzo();
    await c.invia('Input.insertText', { text: 'titolo senza indirizzo' });
    await tasto('Enter', 'Enter', 13);
    A.equal(await c.val('NOTES.mde.value()'), primaLink, 'un indirizzo invalido non modifica l’appunto');
    await dai([4, 'k', 'KeyK', 75]);
    await raggiungiIndirizzo();
    await c.invia('Input.insertText', { text: indirizzo });
    await tasto('Enter', 'Enter', 13);
    A.equal(await c.val(`document.querySelector(${q(rimandoWeb)}).textContent`), indirizzo, 'senza selezione l’indirizzo fa anche da etichetta');
    await clic(await punto('#noteHost', 'scheda', true));
    await dai([4, 'k', 'KeyK', 75]);
    await raggiungiIndirizzo();
    await tasto('Backspace', 'Backspace', 8);
    await tasto('Enter', 'Enter', 13);
    A.equal(await c.val(`document.querySelector(${q(rimandoWeb)}) === null`), true, 'svuotare il campo rimuove il link');
    A((await c.val('NOTES.mde.value()')).includes(indirizzo), 'il testo del link rimosso resta nell’appunto');

    // Le scorciatoie lavorano anche con CodeMirror nascosto.
    const destroSu=async p=>{for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:'right',clickCount:1});await c.pausa(120);};
    await apri('Visuale anteprima','Primo.\n');
    await clic(await punto('#noteHost','Primo'));await tasto('F9','F9',120);
    A(await c.val("!NOTES.mde.isSideBySideActive()&&!document.querySelector('#noteHost .note-visuale').hidden"),'F9 lascia aperta la Scrittura visuale');
    await tasto('j','KeyJ',74,4);
    await wait("AppuntiA4.attiva(NOTES)&&!!document.querySelector('#noteHost .note-a4-paper')");
    await tasto('j','KeyJ',74,4);
    await wait("!AppuntiA4.attiva(NOTES)&&document.activeElement.matches('#noteHost .zv-doc')");
    // ⌘+clic su un rimando apre la fonte (lo stesso link dell'anteprima); un clic semplice mette il cursore.
    await apri('Visuale fonte','Leggi [la pagina tre](pdf:01#p=3) qui.\n');
    await c.val(`window.__link=[];document.addEventListener('click',window.__spia=e=>{const a=e.target.closest&&e.target.closest('a.plink,a.vlink,a.wlink,a.clink');if(a){window.__link.push(a.dataset.page||'');e.preventDefault();e.stopImmediatePropagation();}},true)`);
    const sulRimando=await punto('#noteHost','pagina',true);
    await clic(sulRimando);A.deepEqual(await c.val('window.__link'),[],'un clic semplice sul rimando non apre la fonte');
    for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:sulRimando.x,y:sulRimando.y,button:'left',clickCount:1,modifiers:4});await c.pausa(150);
    A.deepEqual(await c.val('window.__link'),['3'],'⌘+clic sul rimando apre la fonte, alla sua pagina');
    await c.val(`document.removeEventListener('click',window.__spia,true)`);
    // /data + Invio scrive la data; ⌘Z rimette «/data». /memo + Invio apre il menu dei promemoria.
    await apri('Visuale comandi','Primo.\n');
    const oggi=await c.val('noteDataOdierna()');
    await clic(await punto('#noteHost','Primo.'));await tasto('Enter','Enter',13,0,'\r');await c.invia('Input.insertText',{text:'Oggi /data'});await tasto('Enter','Enter',13,0,'\r');await c.pausa(200);
    A.equal(await c.val('NOTES.mde.value()'),'Primo.\n\nOggi '+oggi+'\n','/data + Invio scrive la data, e non va a capo');
    await tasto('z','KeyZ',90,4);await c.pausa(120);A.equal(await c.val('NOTES.mde.value()'),'Primo.\n\nOggi /data\n','⌘Z rimette «/data»');
    await c.val(`(()=>{const v=NOTES.mde.codemirror;v.setCursor({line:2,ch:10});v.focus();})()`);
    await c.invia('Input.insertText',{text:' `/data'});await tasto('Enter','Enter',13,0,'\r');await c.pausa(150);
    A.doesNotMatch(await c.val('NOTES.mde.value()'),new RegExp(oggi.replace(/\./g,'\\.')),'dentro un codice /data resta com’è: '+q(await c.val('NOTES.mde.value()')));
    if(await c.val('!document.getElementById("promemoriaBtn").hidden')){
      await c.invia('Input.insertText',{text:'/memo'});await tasto('Enter','Enter',13,0,'\r');
      await wait("document.getElementById('noteMemoDialog').open");
      A.doesNotMatch(await c.val('NOTES.mde.value()'),/\/memo/,'/memo + Invio si toglie e apre il menu dei promemoria');
      await tasto('Escape','Escape',27);await wait("!document.getElementById('noteMemoDialog').open");
    }
    // Il menu della selezione: doppio clic su una parola, tasto destro, «Keyword».
    await apri('Visuale selezione','Una parola importante qui.\n');
    const sulla=await punto('#noteHost','importante',true);await clic(sulla);await clic(sulla,2);await c.pausa(100);
    A.equal(await c.val('getSelection().toString()'),'importante','il doppio clic sceglie la parola');
    await destroSu(sulla);await wait('selMenuAperto()');
    A.equal(await c.val('document.querySelector("#selMenu .ctx-head").textContent'),'importante','il tasto destro sulla selezione apre il menu della selezione');
    A(await c.val('!document.querySelector("#selMenu [data-az=appunta]").disabled&&!document.querySelector("#selMenu [data-az=keyword]").disabled'),'con Appunta e Keyword');
    await c.clicca('#selMenu [data-az="keyword"]');
    await wait(`EVIDENZE.elenco.some(e=>e.appunto===NOTES.cur.file&&e.exact==='importante')`);
    // L'ortografia: la lingua della barra, la parola sottolineata, il tasto destro, il suggerimento, ⌘Z.
    await apri('Visuale ortografia','La conoscienza offre conoscenza.\n');
    await c.val(`document.querySelector('#noteHost .note-lingua').click();document.querySelector('.note-dizionari-menu [data-lingua=it]').click()`);
    await wait("!!document.querySelector('#noteHost .note-visuale .note-errore-ortografico')");
    A.equal(await c.val('document.querySelector("#noteHost .note-visuale .note-errore-ortografico").textContent'),'conoscienza','si sottolinea la parola sbagliata, e solo quella');
    await clic(await punto('#noteHost','offre'));
    await destroSu(await bottone('#noteHost .note-visuale .note-errore-ortografico'));
    await wait("[...document.querySelectorAll('.note-strumenti-menu:popover-open button')].some(b=>b.textContent==='conoscenza')");
    A.equal(await c.val('selMenuAperto()'),false,'i suggerimenti, non il menu della selezione');
    await c.val(`[...document.querySelectorAll('.note-strumenti-menu:popover-open button')].find(b=>b.textContent==='conoscenza').click()`);await c.pausa(150);
    A.equal(await c.val('NOTES.mde.value()'),'La conoscenza offre conoscenza.\n','il suggerimento corregge la parola');
    await wait("!document.querySelector('#noteHost .note-visuale .note-errore-ortografico')");
    await tasto('z','KeyZ',90,4);await c.pausa(120);A.equal(await c.val('NOTES.mde.value()'),'La conoscienza offre conoscenza.\n','⌘Z la rimette, in un passo');

    /* 11i. Il disegno dalla superficie (prova a mano del 18 novembre). Prima Annota passava
       dall'anteprima di EasyMDE e la lasciava accesa: la superficie spariva, la copia del testo sotto
       la tela non andava a capo, e la figura nasceva grande quanto tutta la tela (il riquadro verde
       largo come il foglio, il testo spinto giù). Ora si disegna sul foglio A4, Applica stringe la
       figura ai segni, e si torna a scrivere. */
    { const tracciaSu=async(sel,a,b)=>{const r=await c.val(`(()=>{const r=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})()`),p=t=>({x:r.x+t[0]*r.w,y:r.y+t[1]*r.h});await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',buttons:1,clickCount:1,...p(a)});for(let i=1;i<=5;i++)await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',buttons:1,...p([a[0]+(b[0]-a[0])*i/5,a[1]+(b[1]-a[1])*i/5])});await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,...p(b)});};
    const vistaOra=()=>c.val('({vista:document.querySelector("#noteHost").dataset.noteVista,motore:document.querySelector("#noteHost").dataset.noteMotore,anteprima:NOTES.mde.isPreviewActive(),annota:!!document.querySelector("#noteHost .note-annota")})');
    await apri('Visuale disegno','Primo paragrafo, abbastanza lungo da andare a capo quando la riga del banco finisce.\n\nSecondo paragrafo.\n');
    await clic(await punto('#noteHost','Secondo'));
    await c.val(`document.querySelector('#noteHost .ncb-disegno').click()`);await wait("!!document.querySelector('#noteHost .note-annota-frame[data-a4] .note-annota-foglio svg')");
    A.deepEqual(await vistaOra(),{vista:'a4',motore:'markdown',anteprima:false,annota:true},'dalla superficie si disegna sul foglio A4, non nell’anteprima');
    await c.val(`document.querySelector('#noteHost .note-annota-bar [data-tool=rettangolo]').click()`);await tracciaSu('#noteHost .note-annota-foglio svg',[.3,.2],[.45,.3]);await c.pausa(150);
    await c.val(`document.querySelector('#noteHost [data-applica-disegno]').click()`);await wait("!document.querySelector('#noteHost .note-annota')");await c.pausa(300);
    A.deepEqual(await vistaOra(),{vista:'scrittura',motore:'visuale',anteprima:false,annota:false},'dopo Applica si torna alla superficie');
    const fig=await c.val(`(()=>{const l=NOTES.mde.value().split('\\n'),i=l.findIndex(x=>AppuntiFigure.inizio(x));return AppuntiFigure.leggi(l,i);})()`);
    A(fig&&fig.style.a4&&fig.style.a4.larghezza<60&&fig.style.a4.x>20,'la figura è stretta ai segni e sta dove sono stati disegnati: '+q(fig&&fig.style));
    const misure=await c.val(`(()=>{const i=document.querySelector('#noteHost .zv-zainoFigura img').getBoundingClientRect(),d=document.querySelector('#noteHost .zv-doc').getBoundingClientRect();return {i:i.width,d:d.width};})()`);
    A(misure.i<misure.d*.4,'nella superficie la figura non è larga come il foglio: '+q(misure));
    await wait('document.querySelector("#noteHost .zv-zainoFigura img")?.naturalWidth>0');
    await destroSu(await bottone('#noteHost .zv-zainoFigura img'));await wait("!!document.querySelector('.note-figure-menu:popover-open')");
    const voci=await c.val(`[...document.querySelectorAll('.note-figure-menu button')].map(b=>b.getAttribute('aria-label')||b.textContent)`);
    A(voci.includes('Modifica disegno · sul foglio A4')&&voci.some(v=>/^Elimina figura/.test(v)),'il menu della figura ha Modifica disegno ed Elimina, come quello dell’anteprima: '+q(voci));
    await c.val(`[...document.querySelectorAll('.note-figure-menu button')].find(b=>b.textContent==='Modifica disegno').click()`);
    await wait("document.querySelectorAll('#noteHost .note-annota-foglio svg [data-segno]').length===1");
    const telaA4=await c.val(`(()=>{const f=document.querySelector('#noteHost .note-annota-foglio'),a=f.parentElement.getBoundingClientRect(),r=f.getBoundingClientRect();return {l:Math.round(r.left-a.left),w:Math.round(r.width),aw:Math.round(a.width)};})()`);
    A(telaA4.l===0&&Math.abs(telaA4.w-telaA4.aw)<=1,'Modifica riapre il disegno sulla tela intera del foglio: '+q(telaA4));
    await c.val(`document.querySelector('#noteHost [data-annulla-disegno]').click()`);await wait("!document.querySelector('#noteHost .note-annota')");await c.pausa(200);
    A.equal((await vistaOra()).motore,'visuale','e Annulla torna alla superficie'); }

    /* 11e. La figura LIBERA nella superficie (prova a mano del 18 novembre): sta sopra le righe come
       sul foglio A4 e nell'anteprima, un clic la prende come là (menu e maniglia), e trascinata si
       sposta dove si vuole, senza cambiare il testo. ⚠️ Prima (17 novembre) stava fra i paragrafi in
       un riquadro verde e si trascinava fra i blocchi: qui in un posto, sul foglio in un altro. */
    const tela=await c.val(`(()=>{const k=document.createElement('canvas');k.width=300;k.height=180;const g=k.getContext('2d');g.fillStyle='#0f766e';g.fillRect(0,0,300,180);return k.toDataURL('image/png');})()`);
    // Il PNG di un disegno porta la scena di Excalidraw: qui un pezzo tEXt col suo tipo, prima della fine.
    const png=Buffer.from(tela.split(',')[1],'base64'),dati=Buffer.from('Description\0application/vnd.excalidraw+json'),pezzo=Buffer.alloc(12+dati.length);
    pezzo.writeUInt32BE(dati.length,0);pezzo.write('tEXt',4,'latin1');dati.copy(pezzo,8);pezzo.writeUInt32BE(require('node:zlib').crc32(pezzo.subarray(4,8+dati.length)),8+dati.length);
    const src=await c.val(`(()=>{const r=window.vault.disegni.salva('biologia',{png:${q('data:image/png;base64,'+Buffer.concat([png.subarray(0,png.length-12),pezzo,png.subarray(png.length-12)]).toString('base64'))}});if(r.error)throw Error(r.error);return r.src;})()`);
    const FIG=await c.val(`AppuntiFigure.scrivi({src:${q(src)},caption:'Foglia',percento:40,style:{align:'left',layer:'front',x:0,y:0,a4:{pagina:2,x:10,y:10,larghezza:60}}})`);
    const figura=()=>c.val(`(()=>{const r=NOTES.mde.value().split('\\n'),i=r.findIndex(x=>x.startsWith('![')),v=AppuntiFigure.leggi(r,i);return {riga:i,caption:v.caption,percento:v.percento,style:v.style,righe:v.fine-v.da+1};})()`);
    const senzaFigura=t=>t.split('\n').filter(l=>!l.startsWith('![')&&!l.startsWith('<!-- zaino-figura')).join('\n');
    await apri('Visuale figura','Prima.\n\n'+FIG+'\n\n> [!nota] Nota\n> sotto la foto\n\nIn mezzo.\n\nUltimo.\n');
    await wait('!!document.querySelector("#noteHost .zv-zainoFigura img")?.complete&&document.querySelector("#noteHost .zv-zainoFigura img").naturalWidth>0');
    const posa=await c.val(`(()=>{const b=s=>document.querySelector('#noteHost '+s).getBoundingClientRect(),a=b('.zv-zainoFigura'),i=b('.zv-zainoFigura img'),r=b('.zv-doc .ucallout'),sopra=document.elementFromPoint(i.left+i.width/2,i.top+i.height/2);return {atomo:[a.top,a.bottom],img:[i.top,i.bottom],riquadro:r.top,davanti:!!sopra?.closest('.zv-zainoFigura'),bordo:getComputedStyle(document.querySelector('#noteHost .zv-zainoFigura')).borderTopStyle};})()`);
    A(posa.img[1]-posa.img[0]>20,'la foto si vede: '+q(posa));
    A(posa.atomo[1]-posa.atomo[0]<2,'il suo blocco non occupa spazio fra i paragrafi: '+q(posa));
    A(posa.riquadro<posa.img[1]-5&&posa.davanti,'la foto sta davanti alle righe che seguono, come sul foglio: '+q(posa));A.equal(posa.bordo,'none','niente tratteggio intorno alla foto');
    let casa=await bottone('#noteHost .zv-zainoFigura img');
    await clic(casa);await c.pausa(150);
    A(await c.val('!!document.querySelector(".note-figure-menu:popover-open")&&!!document.querySelector(".note-figure-posizione")'),'un clic sulla foto la prende come sul foglio: menu e maniglia');
    A.equal(await c.val('getComputedStyle(document.querySelector("#noteHost .zv-zainoFigura img")).outlineStyle'),'none','e niente riquadro verde del testo');
    await clic(await bottone('.note-figure-menu [data-figura-applica]'));A.equal(await c.val('document.querySelectorAll(".note-figure-menu,.note-figure-posizione").length'),0,'✓ chiude il menu');
    const primaDrag=await figura(),testoPrima=await c.val('NOTES.mde.value()'),nelTesto=()=>c.val(`(()=>{const i=document.querySelector('#noteHost .zv-zainoFigura img').getBoundingClientRect(),d=document.querySelector('#noteHost .zv-doc').getBoundingClientRect();return {x:i.left-d.left,y:i.top-d.top};})()`),posto0=await nelTesto();casa=await bottone('#noteHost .zv-zainoFigura img');
    await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x:casa.x,y:casa.y,button:'left',buttons:1,clickCount:1});
    for(let i=1;i<=6;i++){await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:casa.x+10*i,y:casa.y+7*i,button:'left',buttons:1});await c.pausa(30);}
    await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:casa.x+60,y:casa.y+42,button:'left',buttons:0,clickCount:1});await c.pausa(200);
    // Rispetto al testo: diventato «modificato», l'appunto allarga il segnale nella barra, che a metà banco va a capo e sposta giù tutto.
    const dopoDrag=await figura(),posto=await nelTesto();
    A(dopoDrag.style.x>primaDrag.style.x&&dopoDrag.style.y>primaDrag.style.y&&dopoDrag.style.layer==='front','trascinata, la foto si sposta sulla pagina: '+q({primaDrag,dopoDrag}));
    A(Math.abs(posto.x-posto0.x-60)<3&&Math.abs(posto.y-posto0.y-42)<3,'e la superficie la mostra dove la si è lasciata: '+q({posto0,posto}));
    A.equal(senzaFigura(await c.val('NOTES.mde.value()')),senzaFigura(testoPrima),'il testo resta com’era');A.equal(dopoDrag.riga,primaDrag.riga,'e la figura resta alla sua riga');
    A.equal(await c.val('document.querySelectorAll(".note-figure-menu").length'),0,'il trascinamento non apre il menu');
    // Fra i paragrafi (menu, icona di Word, ✓): torna un blocco del testo, che si sceglie e si trascina fra i blocchi.
    await destroSu(await bottone('#noteHost .zv-zainoFigura img'));await wait("!!document.querySelector('.note-figure-menu:popover-open')");
    await clic(await bottone('.note-figure-menu [data-livello=inline]'));await c.pausa(150);await clic(await bottone('.note-figure-menu [data-figura-applica]'));
    A.equal((await figura()).style.layer,'inline','«Fra i paragrafi»');
    const FIG2=await c.val(`(()=>{const r=NOTES.mde.value().split('\\n'),i=r.findIndex(x=>x.startsWith('!['));return r.slice(i,AppuntiFigure.leggi(r,i).fine+1).join('\\n');})()`);
    const posa2=await c.val(`(()=>{const b=s=>document.querySelector('#noteHost '+s).getBoundingClientRect(),a=b('.zv-zainoFigura'),i=b('.zv-zainoFigura img'),r=b('.zv-doc .ucallout');return {atomo:[a.top,a.bottom],img:[i.top,i.bottom],riquadro:r.top};})()`);
    A(posa2.atomo[0]<=posa2.img[0]+1&&posa2.atomo[1]>=posa2.img[1]-1&&posa2.riquadro>=posa2.img[1]-1,'fra i paragrafi la foto sta nel suo blocco, e il riquadro seguente sotto: '+q(posa2));
    await clic(await bottone('#noteHost .zv-zainoFigura img'));await c.pausa(150);
    A.equal(await c.val('document.querySelectorAll(".note-figure-menu,.note-figure-posizione").length'),0,'un clic sulla foto fra i paragrafi non apre i comandi della pagina');
    A(await c.val('document.querySelector("#noteHost .zv-zainoFigura").classList.contains("ProseMirror-selectednode")'),'il clic sceglie la foto');
    /* Il cursore altrove: la foto si prende senza sceglierla prima. ⚠️ Una foto già scelta si trascina
       anche se il suo blocco non è trascinabile, e la prova restava verde col difetto. */
    await clic(await punto('#noteHost','Prima.'));A(!(await c.val('document.querySelector("#noteHost .ProseMirror-selectednode")')),'la foto non è più scelta');
    let presa;const ascolta=raw=>{const m=JSON.parse(raw);if(m.method==='Input.dragIntercepted')presa=m.params.data;};c.ws().on('message',ascolta);await c.invia('Input.setInterceptDrags',{enabled:true});
    try{
      const da=await bottone('#noteHost .zv-zainoFigura img'),a=await punto('#noteHost','Ultimo.');
      await c.invia('Input.dispatchMouseEvent',{type:'mousePressed',x:da.x,y:da.y,button:'left',buttons:1,clickCount:1});
      for(let i=1;i<=8&&!presa;i++){await c.invia('Input.dispatchMouseEvent',{type:'mouseMoved',x:da.x+(a.x-da.x)*i/8,y:da.y+(a.y-da.y)*i/8,button:'left',buttons:1});await c.pausa(40);}
      for(let i=0;i<20&&!presa;i++)await c.pausa(50);A(presa,'la foto si prende per trascinarla');
      for(const type of ['dragEnter','dragOver','drop'])await c.invia('Input.dispatchDragEvent',{type,x:a.x,y:a.y,data:presa});
    }finally{await c.invia('Input.dispatchMouseEvent',{type:'mouseReleased',x:0,y:0,button:'left',buttons:0,clickCount:1});await c.invia('Input.setInterceptDrags',{enabled:false});c.ws().off('message',ascolta);}
    await c.pausa(200);
    const spostato=await c.val('NOTES.mde.value()');
    A(spostato.indexOf('In mezzo.')<spostato.indexOf('![')&&spostato.split(FIG2).length===2,'la foto lasciata in fondo ci arriva, una volta sola e intatta: '+spostato);
    A(spostato.startsWith('Prima.\n\n> [!nota] Nota\n> sotto la foto\n\nIn mezzo.\n\n'),'e il testo prima resta: '+spostato);
    // Il bottone «T» del banco e la colonna del foglio A4.
    const corpo=()=>c.val(`(()=>{const d=document.querySelector('#noteHost .zv-doc'),p=d.querySelector('p'),r=d.getBoundingClientRect(),v=document.querySelector('#noteHost .note-visuale'),h=v.getBoundingClientRect();return {fs:parseFloat(getComputedStyle(p).fontSize),w:r.width,sx:r.left-h.left-v.clientLeft,dx:h.left+v.clientLeft+v.clientWidth-r.right};})()`);
    const cento=await corpo();
    await c.val("BancoPresentazione.zoom('appunti',150)");await c.pausa(100);const grande=await corpo();
    await c.val("BancoPresentazione.zoom('appunti',75)");await c.pausa(100);const piccolo=await corpo();
    await c.val("BancoPresentazione.zoom('appunti',100)");
    A(Math.abs(grande.fs/cento.fs-1.5)<.02&&Math.abs(piccolo.fs/cento.fs-.75)<.02,'il bottone T ingrandisce e rimpicciolisce la superficie: '+q({cento,grande,piccolo}));
    A(piccolo.w<=40.16*piccolo.fs+1.8*16+1,'la colonna non supera la misura del foglio A4: '+q(piccolo));
    A(Math.abs(piccolo.sx-piccolo.dx)<2&&piccolo.sx>8,'e sta al centro del riquadro: '+q(piccolo));

    /* 11f. Quarta prova a mano (17 novembre). Un clic sulla figura la sceglie e ⌘+clic apre la fonte
       (⚠️ prima un clic la apriva subito: la figura sta in un link); il tasto destro apre il suo menu;
       mentre si scrive niente cornice verde intorno al testo. */
    await c.val(`window.__fonte=0;window.__spia=e=>{if(e.target.closest('.zv-zainoFigura a')){window.__fonte++;e.preventDefault();}};document.addEventListener('click',window.__spia)`);
    try{
      await clic(await bottone('#noteHost .zv-zainoFigura img'));await c.pausa(100);
      A.equal(await c.val('window.__fonte'),0,'un clic sulla figura non apre la fonte');
      A(await c.val('document.querySelector("#noteHost .zv-zainoFigura").classList.contains("ProseMirror-selectednode")'),'la sceglie');
      const fi=await bottone('#noteHost .zv-zainoFigura img');
      for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:fi.x,y:fi.y,button:'left',clickCount:1,modifiers:4});await c.pausa(100);
      A.equal(await c.val('window.__fonte'),1,'⌘+clic apre la fonte');
    }finally{await c.val('document.removeEventListener("click",window.__spia);delete window.__spia')}
    await c.val('document.querySelectorAll(".popmenu:popover-open").forEach(p=>p.hidePopover())');
    /* Il tasto destro apre IL menu delle figure, lo stesso del foglio A4 e dell'anteprima (prova a mano
       del 18 novembre: là diceva «Larghezza», qui «Dimensione»). La posizione con le icone di Word;
       libera, l'allineamento si spegne. ✕ e ✓ in alto: ✕ annulla tutto ciò che si è fatto nel menu,
       ✓ lo tiene; Esc non chiude. */
    const destro=async()=>{const p=await bottone('#noteHost .zv-zainoFigura img');for(const type of ['mousePressed','mouseReleased'])await c.invia('Input.dispatchMouseEvent',{type,x:p.x,y:p.y,button:'right',clickCount:1});await wait("!!document.querySelector('.note-figure-menu:popover-open')");};
    await destro();
    A.equal(await c.val('document.querySelectorAll(".note-figure-menu").length'),1,'il tasto destro apre il menu della figura, e solo quello');
    const voci=await c.val(`[...document.querySelectorAll('.note-figure-menu :is(label,.note-figure-nome)')].map(x=>x.firstChild.textContent.trim())`);
    A.deepEqual(voci,['Dimensione','Didascalia','Posizione','Allineamento'],'dimensione, didascalia, posizione e allineamento');
    A.deepEqual(await c.val(`[...document.querySelectorAll('.note-figure-head button')].map(b=>b.getAttribute('aria-label'))`),['Annulla le modifiche','Applica'],'✕ e ✓ in alto');
    A.deepEqual(await c.val(`[...document.querySelectorAll('.note-figure-menu [data-livello]')].map(b=>b.dataset.livello+':'+b.querySelector('svg')?.dataset.icona+':'+!b.textContent.trim())`),['inline:figura-fra-paragrafi:true','front:figura-davanti:true','back:figura-dietro:true'],'la posizione con tre icone, come in Word');
    fs.writeFileSync('/private/tmp/zaino-visuale-figura.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
    const passi0=await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo'),spenti=()=>c.val(`[...document.querySelectorAll('.note-figure-menu [data-allinea]')].map(b=>b.disabled)`);
    A.deepEqual(await spenti(),[false,false,false],'fra i paragrafi l’allineamento si sceglie');
    await clic(await bottone('.note-figure-menu [data-livello=front]'));await c.pausa(150);
    A.equal((await figura()).style.layer,'front','«Libera, davanti al testo»');A.deepEqual(await spenti(),[true,true,true],'libera, l’allineamento si spegne');
    A(await c.val('!!document.querySelector(".note-figure-posizione")'),'e compare la maniglia per spostarla');
    await clic(await bottone('.note-figure-menu [data-livello=inline]'));await c.pausa(150);
    let fv=await figura();A.equal(fv.style.layer,'inline','«Fra i paragrafi»: la figura scorre col testo');A.equal(fv.style.a4,undefined,'e non resta fissata sulla pagina dell’A4');
    await clic(await bottone('.note-figure-menu [data-allinea="right"]'));await c.pausa(150);
    fv=await figura();A.equal(fv.style.align,'right','allineata a destra');
    A.equal(await c.val('document.querySelector("#noteHost .zv-zainoFigura .note-visual").dataset.align'),'right','e la superficie la mostra a destra');
    await c.val(`(()=>{const x=document.querySelector('.note-figure-menu input[type=range]');x.value='60';x.dispatchEvent(new Event('change'));})()`);await c.pausa(150);
    A.equal((await figura()).percento,60,'la dimensione');
    await c.val(`(()=>{const x=document.querySelector('.note-figure-menu [aria-label="Didascalia della figura"]');x.value='Foglia verde';x.dispatchEvent(new Event('change'));})()`);await c.pausa(150);
    fv=await figura();A.equal(fv.caption,'Foglia verde','la didascalia');A.equal(fv.righe,2,'col suo commento zaino-figura');
    A.equal(await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo'),passi0+5,'ogni modifica è un passo d’annulla');
    A(await c.val('document.querySelector(".note-figure-menu").matches(":popover-open")'),'il menu resta aperto fra una modifica e l’altra');
    await tasto('Escape','Escape',27);A(await c.val('!!document.querySelector(".note-figure-menu:popover-open")'),'Esc non lo chiude');
    await clic(await bottone('.note-figure-menu [data-figura-applica]'));A.equal(await c.val('document.querySelectorAll(".note-figure-menu").length'),0,'✓ lo chiude');
    A(await c.val('document.activeElement.classList.contains("zv-doc")'),'e si torna al testo');
    await tasto('z','KeyZ',90,4);A.equal((await figura()).caption,'Foglia','⌘Z toglie la didascalia, e solo quella');
    const tenuto=await c.val('NOTES.mde.value()'),passi1=await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo');
    await destro();
    await c.val(`(()=>{const x=document.querySelector('.note-figure-menu input[type=range]');x.value='30';x.dispatchEvent(new Event('change'));})()`);await c.pausa(150);
    await clic(await bottone('.note-figure-menu [data-livello=back]'));await c.pausa(150);
    fv=await figura();A(fv.percento===30&&fv.style.layer==='back','nel menu le modifiche si vedono subito: '+q(fv));
    await clic(await bottone('.note-figure-menu [data-figura-annulla]'));await c.pausa(150);
    A.equal(await c.val('document.querySelectorAll(".note-figure-menu").length'),0,'✕ chiude il menu');
    A.equal(await c.val('NOTES.mde.value()'),tenuto,'✕ annulla tutte le modifiche fatte nel menu');
    A.equal(await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo'),passi1,'senza lasciare passi d’annulla');
    await clic(await punto('#noteHost','In mezzo.'));
    A.deepEqual(await c.val(`(()=>{const s=getComputedStyle(document.querySelector('#noteHost .zv-doc'));return [s.boxShadow,s.outlineStyle];})()`),['none','none'],'mentre si scrive niente cornice intorno al testo');

    // 12. ⚠️ Un salvataggio che perderebbe qualcosa si rifiuta: il disco resta com'era e si dice perché.
    await c.val(`window.__verifica=ZainoMarkdownCodec.scriviVerificato;ZainoMarkdownCodec.scriviVerificato=function(){const u=window.__verifica.apply(this,arguments);return {...u,ok:false,problemi:[{tipo:'token',token:{tipo:'rimando-pdf',riga:3,testo:'[p. 2](pdf:01#p=2)'},dettaglio:'rimando di prova perso'}]};}`);
    try {
      await clic(await punto('#noteHost2', 'Solo qui.')); await c.invia('Input.insertText', { text: ' Da non salvare.' }); await c.pausa(100);
      A.equal(await c.val('noteSave(false,noteStati()[1])'), false, 'noteSave rifiuta');
      const r = await c.val('({dirty:noteStati()[1].dirty,avviso:document.querySelector("#noteHost2 .note-visuale-avviso").textContent,hidden:document.querySelector("#noteHost2 .note-visuale-avviso").hidden})');
      A(r.dirty && !r.hidden && /si perderebbe un rimando alla riga 3/.test(r.avviso) && !/[{}]/.test(r.avviso), 'il rifiuto si dice a parole: '+q(r));
      A.equal(await c.val('document.querySelector("#noteHost2 .note-visuale-avviso").title'),'rimando di prova perso','il dettaglio tecnico sta nel suggerimento');
      A.equal(disco(file[1]), 'Il secondo appunto. Solo qui.\n', 'il disco non cambia');
      A.equal(await c.val('noteFlushStato(noteStati()[1])'), false, 'e non si esce dall’appunto');
    } finally { await c.val('ZainoMarkdownCodec.scriviVerificato=window.__verifica;delete window.__verifica'); }
    A.equal(await c.val('noteSave(false,noteStati()[1])'), true, 'tolta la perdita, si salva');
    await wait('!noteStati()[1].dirty'); A.equal(disco(file[1]), 'Il secondo appunto. Solo qui. Da non salvare.\n');

    // 13. Spenta la preferenza, torna CodeMirror col testo di adesso.
    await c.val(preferenza + '.click()'); await c.pausa(100);
    const spenta = await c.val(`({sup:document.querySelectorAll('.note-visuale').length,motore:noteHost(NOTES).dataset.noteMotore||'',cm:document.querySelector('#noteHost2 .CodeMirror').offsetParent!==null,md:document.querySelectorAll('.note-vista-markdown').length,h:noteStati()[1].mde.codemirror.historySize()})`);
    A.deepEqual({ sup: spenta.sup, motore: spenta.motore, cm: spenta.cm, md: spenta.md }, { sup: 0, motore: '', cm: true, md: 0 });
    fs.writeFileSync('/private/tmp/zaino-appunti-visuale.png', Buffer.from((await c.invia('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
    A.deepEqual(await ricaricaPreferenza(), [false,false], 'la disattivazione resta dopo il riavvio della finestra');
    await c.val(preferenza + '.click()');
    A.deepEqual(await ricaricaPreferenza(), [true,true], 'anche la riattivazione resta dopo il riavvio');
    console.log('✓ Scrittura visuale: superficie, specchio sul disco, formati, annulla (anche in A4 e dopo un inserimento), vista Markdown, IME e incolla, due banchi, spostamento con l’annulla, cambio appunto, salvataggio rifiutato, preferenza spenta');
  } finally {
    await c.val(`document.querySelector('#uiModal[open] #umCancel')?.click()`);
    await c.val(`AppuntiVisuale.imposta(false);noteMolla();localStorage.clear();for(const[k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna()`);
    for (const f of file) require('../../lib/appunti').remove(vault, 'biologia', f);
  }
  c.ws().close();
})().catch(e => { console.error(e); c.ws()?.close(); process.exitCode = 1; });
