'use strict';
const A = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const c = require('./cdp');
const q = JSON.stringify;
const doc = '#noteHost .zv-doc';
const azioni = '#noteHost .editor-toolbar';

async function aspetta(expr) {
  for (let i = 0; i < 80; i++) {
    if (await c.val(expr)) return;
    await c.pausa(50);
  }
  throw Error('Attesa: ' + expr);
}

(async () => {
  await c.collega();
  await aspetta('typeof zainoAttivo === "function" && zainoAttivo() === "biologia"');
  const vault = await c.val('vault.path');
  A.match(vault, /studia-zaino-prova-/);
  await c.partiPulito();
  const prima = await c.val(`({banco:bancoStato(), preferenza:AppuntiVisuale.abilitato(),
    appunti:noteStati().map(s=>({file:s.cur?.file,vista:noteHost(s)?.dataset.noteVista,
      motore:noteHost(s)?.dataset.noteMotore,anteprima:s.mde?.isPreviewActive()})),
    pdf:ANTEPRIMA.tipo==='pdf'?{file:ANTEPRIMA.file,page:ANTEPRIMA.page}:null})`);
  let file, citazione, ev, evMarkdown, ritaglio, foto, pdfProvato = false;
  const problemi = [];
  try {
    file = await c.val(`(() => {
      AppuntiVisuale.imposta(true);
      bancoForma('uno'); bancoAssegna('A','appunti');
      return notesApi().save('biologia', null, {title:'Parità visuale'}, 'Una parola **importante** qui.\\n\\nSecondo paragrafo.\\n\\nTerzo paragrafo.\\n\\n_Ultimo blocco intatto_.\\n').file;
    })()`);
    const percorso = path.join(vault, 'Zaini/biologia/APPUNTI', file);
    const intestazione = 'tags: [biologia, esame]\nriassunto: |\n  Due righe\n  di riassunto.\n';
    const originale = fs.readFileSync(percorso, 'utf8');
    A(originale.includes('\n---\n'), 'la nota di prova ha un’intestazione');
    fs.writeFileSync(percorso, originale.replace('\n---\n', '\n'+intestazione+'---\n'));
    await c.val(`notesReload(); noteOpen(${q(file)}, NOTES); AppuntiA4.scegli(NOTES, 'scrittura');`);
    await aspetta(`!!document.querySelector(${q(doc + ' strong')})`);
    ev = await c.val(`(() => {
      const m = testoDaRadice(document.querySelector(${q(doc)}), '');
      const i = m.testo.indexOf('importante');
      const selettore = EvidenzeAncoraggio.daTesto(m.testo, i, i + 'importante'.length);
      const r = evidenzeApi().aggiungi('biologia', {...selettore, appunto:NOTES.cur.file, keyword:true});
      if (r?.error) throw Error(r.error);
      evidenzeCarica(); evidenzeDisegna();
      return evidenzeDi({tipo:'appunto',file:NOTES.cur.file}).find(e => e.exact === 'importante');
    })()`);
    A(ev, 'keyword registrata nell’appunto');
    const segni = `[...CSS.highlights.values()].flatMap(h => [...h]).filter(r =>
      document.querySelector(${q(doc)}).contains(r.startContainer)).map(r => r.toString())`;
    if (!(await c.val(segni)).includes('importante')) problemi.push('La keyword non è evidenziata nella vista visuale');
    await c.val(`EvidenzeAppunti.vai(${q(ev)})`);
    if (await c.val('getSelection().toString()') !== 'importante') problemi.push('Vai alla keyword non seleziona la parola nella vista visuale');

    const punto = paragrafo => c.val(`(() => {
        const pp = [...document.querySelectorAll(${q(doc + ' p')})];
        const p = pp.find(p => p.textContent.includes(${q(paragrafo)}));
        if (!p) throw Error('Paragrafo assente: ' + JSON.stringify(pp.map(p => p.textContent)));
        const t = p.lastChild, r = document.createRange();
        r.setStart(t,t.length-1); r.setEnd(t,t.length);
        const box = r.getBoundingClientRect(); return {x:box.right - .2, y:box.top + box.height / 2};
      })()`);
    await c.clicca(azioni + ' button.code');
    const codice = await c.val(`document.querySelector(${q(doc + ' pre code')})?.textContent`);
    if (codice !== 'Una parola importante qui.') problemi.push('Il pulsante Codice non produce un blocco di codice: ' + q(codice));
    await c.val('noteCronologia(NOTES,false)');
    await aspetta(`${segni}.includes('importante')`);

    ritaglio = await c.val(`(() => {
      const tela = document.createElement('canvas'); tela.width = tela.height = 12;
      tela.getContext('2d').fillRect(0, 0, 12, 12);
      const r = window.vault.album.salva('biologia', {origine:'ritaglio', materiale:'01 Botanica.pdf', pagina:1,
        rect:{x:0,y:0,w:12,h:12}, didascalia:'Ritaglio della prova', dati:tela.toDataURL('image/png')});
      if (r.error) throw Error(r.error);
      return r.voce.id;
    })()`);
    const posa = async (paragrafo, voci) => {
      const {x, y} = await punto(paragrafo);
      const data = {items:voci.map(([mimeType, data]) => ({mimeType, data})), dragOperationsMask:1};
      for (const type of ['dragEnter', 'dragOver', 'drop']) await c.invia('Input.dispatchDragEvent', {type, x, y, data});
      await c.pausa(120);
    };
    const testoRitaglio = await c.val(`albumMarkdown(albumVoce(${q(ritaglio)}))`);
    const primaAlbum = await c.val('NOTES.mde.value()');
    await c.val(`(() => {
      const p=document.querySelector(${q(doc + ' p:last-of-type')});
      const r=document.createRange(); r.selectNodeContents(p); AppuntiVisuale.seleziona(NOTES,r);
    })()`);
    await posa('importante', [['application/x-studia-album', ritaglio], ['text/plain', testoRitaglio.trim()]]);
    const dopoAlbum = await c.val('NOTES.mde.value()');
    const posizioneRitaglio = dopoAlbum.indexOf(testoRitaglio.trim());
    if (!(posizioneRitaglio > dopoAlbum.indexOf('qui.') && posizioneRitaglio < dopoAlbum.indexOf('Secondo paragrafo.')) || !await c.val(`!!document.querySelector(${q(doc + ' .zv-zainoFigura img')})`)) {
      problemi.push('Il ritaglio di ALBUM non viene posato dopo il paragrafo indicato: ' + q(dopoAlbum));
    }
    const testoKeyword = await c.val(`kwMarkdown(${q(ev)})`);
    await posa('Terzo paragrafo.', [['application/x-studia-evidenza', ev.id], ['text/plain', testoKeyword]]);
    if (!await c.val(`document.querySelector(${q(doc + ' mark[data-ev]')})?.dataset.ev === ${q(ev.id)}`)) {
      problemi.push('La keyword trascinata non conserva il rimando alla sua origine');
    }
    A.deepEqual(problemi, []);
    await aspetta(`${segni}.includes('importante')`);
    const citazioneKeyword=doc+' mark[data-ev='+q(ev.id)+']';
    const primaColore=await c.val('NOTES.mde.value()'), primaAnnulla=await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo');
    await c.val(`kwRicolora(${q(ev.id)},'#1598a5');kwCambiaTratto(${q(ev.id)},'overlay')`);
    const nuovoAspetto=await c.val(`(() => {
      const m=document.querySelector(${q(citazioneKeyword)});
      return {colore:m.style.getPropertyValue('--ev'),tratto:m.dataset.tratto};
    })()`);
    A.deepEqual(nuovoAspetto,{colore:'#1598a5',tratto:'overlay'},'la citazione visuale segue il colore e il tratto della keyword');
    A.equal(await c.val('NOTES.mde.value()'),primaColore,'cambiare il colore della keyword non riscrive il corpo');
    A.equal(await c.val('AppuntiVisuale.cronologiaStato(NOTES).undo'),primaAnnulla,'il ridisegno non crea un passo Annulla');
    A.equal(await c.val('noteSave(false,NOTES,true)'), true, 'si salva dopo i due trascinamenti');
    const salvato = require('../../lib/appunti').parse(fs.readFileSync(percorso, 'utf8')).body;
    A(salvato.includes(testoRitaglio.trim()) && salvato.includes(testoKeyword), 'il file conserva gli ID del ritaglio e della keyword');
    await c.val('noteCronologia(NOTES,false)');
    A.equal(await c.val('NOTES.mde.value()'), dopoAlbum, 'un Annulla toglie soltanto la keyword');
    await c.val('noteCronologia(NOTES,false)');
    A.equal(await c.val('NOTES.mde.value()'), primaAlbum, 'un secondo Annulla toglie soltanto il ritaglio');
    await c.val('noteCronologia(NOTES,true); noteCronologia(NOTES,true)');
    foto = await c.val(`(() => {
      const tela=document.createElement('canvas');tela.width=tela.height=16;
      tela.getContext('2d').fillRect(0,0,16,16);
      const r=window.vault.album.salva('biologia',{origine:'foto',materiale:'Foto sintetica.png',didascalia:'Foto sintetica',dati:tela.toDataURL('image/png')});
      if(r.error) throw Error(r.error);
      return r.voce.id;
    })()`);
    const testoFoto = await c.val(`albumMarkdown(albumVoce(${q(foto)}))`);
    const primaFoto = await c.val('NOTES.mde.value()');
    await posa('Secondo paragrafo.', [['application/x-studia-album', foto], ['text/plain', testoFoto.trim()]]);
    await aspetta('!!document.querySelector("#albBolla.open [data-alb=interanulla]")');
    await c.clicca('#albBolla [data-alb=interanulla]');
    const conFoto = await c.val('NOTES.mde.value()');
    const posizioneFoto = conFoto.indexOf(testoFoto.trim());
    A(posizioneFoto > conFoto.indexOf('Secondo paragrafo.') && posizioneFoto < conFoto.indexOf('Terzo paragrafo.'), 'il riferimento alla foto è al punto di rilascio');
    await c.val('noteCronologia(NOTES,false)');
    A.equal(await c.val('NOTES.mde.value()'), primaFoto, 'un Annulla toglie solo la foto');
    await c.val('noteCronologia(NOTES,true)');
    A.equal(await c.val('noteSave(false,NOTES,true)'), true);
    const disco = fs.readFileSync(percorso,'utf8');
    A(disco.includes('\n'+intestazione+'---\n'), 'il salvataggio visuale conserva il frontmatter estraneo');
    A(disco.includes('_Ultimo blocco intatto_.'), 'si conserva la sintassi del blocco intatto');
    await c.val(`noteMolla(); noteOpen(${q(file)},NOTES); AppuntiA4.scegli(NOTES,'scrittura');`);
    await aspetta(`document.querySelectorAll(${q(doc+' .zv-zainoFigura img')}).length===2 && !!document.querySelector(${q(citazioneKeyword)})`);
    A.equal(await c.val('NOTES.mde.value()'), conFoto, 'riaprendo la nota si ritrovano foto, ritaglio e keyword');
    const elenchi = '10. prima\n    1. figlia\n   11. alla pari\n+ trattino\n* pallino\n- [x] compito\n';
    await c.val(`NOTES.mde.value(${q(elenchi)})`);
    const stili = await c.val(`(() => {
      const d = document.querySelector(${q(doc)}), n = d.querySelector('ol');
      return n && {
        voci:n.children.length, figlie:n.querySelectorAll('li ol').length,
        inizio:getComputedStyle(n).getPropertyValue('--inizio'),
        trattino:!!d.querySelector(':scope > ul.el-trattino'),
        spunta:d.querySelector('ul[data-type="taskList"] input')?.checked,
        marcatoreCompito:getComputedStyle(d.querySelector('ul[data-type="taskList"] li'),'::before').content
      };
    })()`);
    A.deepEqual(stili, {voci:2, figlie:1, inizio:'10', trattino:true, spunta:true, marcatoreCompito:'none'});
    A.equal(await c.val('NOTES.mde.value()'), elenchi, 'mostrare gli elenchi non riscrive il corpo');
    const seleziona = (primo, ultimo = primo) => c.val(`(() => {
      const editore=document.querySelector(${q(doc)});
      const inizio=editore.querySelector(${q(primo)}).firstChild;
      const fine=editore.querySelector(${q(ultimo)}).firstChild;
      const r=document.createRange();r.setStart(inizio,0);r.setEnd(fine,fine.length);
      return AppuntiVisuale.seleziona(NOTES,r);
    })()`);
    await c.val(`NOTES.mde.value(${q('1. padre\n   + figlia\n2. altra voce\n')})`);
    A(await seleziona('ul.el-trattino p'));
    const marcatore = azioni+' .note-elenco-marcatore';
    A.equal(await c.val(`document.querySelector(${q(marcatore)}).dataset.segno`),'trattino','la barra riconosce il sottoelenco dove si trova la selezione');
    await c.clicca(marcatore);
    await c.clicca('.note-elenchi-menu:popover-open [data-valore="pallino"]');
    A.equal(await c.val('NOTES.mde.value()'),'1. padre\n   * figlia\n2. altra voce\n','il segno cambia soltanto nel sottoelenco');

    await c.val(`NOTES.mde.value(${q('+ Elenco esistente\n\nUno.\n\nDue.\n\n* Preferito\n')})`);
    A(await seleziona(':scope > ul:last-child p'));
    A.equal(await c.val(`document.querySelector(${q(marcatore)}).dataset.segno`),'pallino');
    A(await seleziona(':scope > p:first-of-type', ':scope > p:last-of-type'));
    await c.clicca(azioni+' .note-elenchi');
    await c.clicca('.note-elenchi-menu:popover-open [data-valore="ul"]');
    A.equal(await c.val('NOTES.mde.value()'),'+ Elenco esistente\n\n* Uno.\n* Due.\n\n* Preferito\n','la barra converte tutta la selezione conservando il segno dell’elenco adiacente');
    const salto = await c.val(`(() => {
      const barra=document.querySelector(${q(azioni)}), indice=noteEl('noteDirty',NOTES);
      const larghezza=barra.style.width, nascosto=indice.hidden;
      try {
        for (let w=340;w<=850;w++) {
          barra.style.width=w+'px';indice.hidden=true;const prima=barra.offsetHeight;
          indice.hidden=false;const dopo=barra.offsetHeight;
          if (prima!==dopo) return {w,prima,dopo};
        }
        return null;
      } finally {barra.style.width=larghezza;indice.hidden=nascosto;}
    })()`);
    A.equal(salto,null,'il pallino di salvataggio non sposta il testo al primo carattere');
    await c.val(`bancoForma('due-col');bancoAssegna('A','appunti');bancoAssegna('C','fonte');
      NOTES.mde.value(${q('Primo paragrafo.\n')})`);
    A(await seleziona(':scope > p'));
    await c.val('getSelection().collapseToEnd()');
    await aspetta("AppuntiVisuale.markdownSelezionato(NOTES)===''");
    for (const type of ['keyDown','keyUp']) {
      await c.invia('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,
        ...(type==='keyDown'?{text:'\r'}:{})});
    }
    const cursore = await c.val(`(() => {
      const d=document.querySelector(${q(doc)}),p=d.lastElementChild,s=getSelection();
      return {fuoco:document.activeElement===d,ultimo:p.contains(s.anchorNode),
        vuoto:p.textContent==='',collassato:s.isCollapsed,altezza:p.offsetHeight};
    })()`);
    A(cursore.fuoco&&cursore.ultimo&&cursore.vuoto&&cursore.collassato&&cursore.altezza>0,
      'Invio porta il cursore su una nuova riga nello split: '+q(cursore));
    await c.invia('Input.insertText',{text:'Secondo paragrafo.'});
    A.equal(await c.val('NOTES.mde.value()'),'Primo paragrafo.\n\nSecondo paragrafo.\n');
    await c.val(`NOTES.mde.value(${q('Leggi [la pagina tre](pdf:01#p=3).\n')})`);
    const link = doc + ' a[data-zref="pdf:01#p=3"]';
    await aspetta(`!!document.querySelector(${q(link)})`);
    const posLink = await c.val(`(() => {
      const r=document.querySelector(${q(link)}).getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2};
    })()`);
    const modifiers = await c.val('TastiNomi.suMac(navigator)?4:2');
    pdfProvato = true;
    for (const type of ['mousePressed','mouseReleased']) await c.invia('Input.dispatchMouseEvent',
      {...posLink,type,button:'left',clickCount:1,modifiers});
    await aspetta(`ANTEPRIMA.file==='01 Botanica.pdf' && PDFJS.viewer?.currentPageNumber===3 &&
      !!document.querySelector('#pdfFrame .page[data-page-number="3"] .textLayer span')`);
    const primaVoce = ':scope > ol > li:first-child p', elenco = '1. Prima voce.\n2. Seconda voce.\n';
    const preparaVoce = async () => {
      await c.val(`NOTES.mde.value(${q(elenco)})`);
      A(await seleziona(primaVoce));
    };
    await preparaVoce();
    await c.clicca(azioni+' .ncb-cita');
    const citato = await c.val('NOTES.mde.value()');
    if (citato !== '1. [Prima voce.](pdf:01#p=3)\n2. Seconda voce.\n') problemi.push('Cita non usa la selezione nella prima voce: '+q(citato));

    await preparaVoce();
    await c.clicca(azioni+' .ncb-data');
    const oggi = await c.val('noteDataOdierna()'), dataNellaVoce = await c.val('NOTES.mde.value()');
    if (dataNellaVoce !== '1. '+oggi+'\n2. Seconda voce.\n') problemi.push('Data non usa la selezione nella prima voce: '+q(dataNellaVoce));

    await preparaVoce();
    await c.clicca(azioni+' .ncb-emoji');
    const pulsanteEmoji = '#emojiPop[open] #emojiGrid button[data-emo]';
    await aspetta(`!!document.querySelector(${q(pulsanteEmoji)})`);
    const emoji = await c.val(`document.querySelector(${q(pulsanteEmoji)}).dataset.emo`);
    await c.clicca(pulsanteEmoji);
    const emojiNellaVoce = await c.val('NOTES.mde.value()');
    if (emojiNellaVoce !== '1. '+emoji+'\n2. Seconda voce.\n') problemi.push('Emoji non usa la selezione nella prima voce: '+q(emojiNellaVoce));
    A.deepEqual(problemi, []);

    // Il gesto su una keyword in un titolo editabile segue un riferimento realmente registrato.
    const s2 = 'noteStati()[1]';
    const rimando = '[==importante==](ev:' + ev.id + ')';
    const contesto = Array.from({length:32}, (_, i) => 'Paragrafo fittizio ' + (i + 1) + '.').join('\n\n');
    const corpoOrigine = 'Altrove si legge **importante**.\n\n' + contesto +
      '\n\nUna parola **importante** qui.\n\nSecondo paragrafo.\n\nTerzo paragrafo.\n\n_Ultimo blocco intatto_.\n';
    const centro = 'Prima  dopo.\n';
    const titoloCitato = centro + '\n#### Titolo · *' + rimando + '*\n\n«*' + rimando + '*»\n';
    const doc2 = '#noteHost2 .zv-doc';
    citazione = await c.val(`(() => {
      NOTES.mde.value(${q(corpoOrigine)});
      if(!closeEditor(NOTES))throw Error('Impossibile conservare l’appunto di origine');
      const r = notesApi().save('biologia',null,{title:'Titolo con keyword'},${q(titoloCitato)});
      if(r.error)throw Error(r.error);
      bancoForma('due-col');bancoAssegna('A','appunti');bancoAssegna('C','appunti2');
      notesReload();noteOpen(r.file,${s2});AppuntiA4.scegli(${s2},'scrittura');return r.file;
    })()`);
    const segnoCitato = `${doc2} > h4 mark.evid[data-ev="${ev.id}"]`;
    await aspetta(`!!document.querySelector(${q(segnoCitato)})`);
    if (!await c.val(`!!document.querySelector(${q(doc2 + ' > p:last-child em mark.evid')})`))
      problemi.push('Il rimando in corsivo in fondo all’appunto è protetto');
    const pos = await c.clicca(segnoCitato);
    A.equal(await c.val('NOTES.cur'), null, 'un clic semplice resta nell’appunto di partenza');
    for (const type of ['mousePressed', 'mouseReleased']) await c.invia('Input.dispatchMouseEvent', {
      ...pos, type, button:'left', buttons:type==='mousePressed'?1:0, clickCount:1, modifiers,
    });
    const origineInVista = `(() => {
      if(NOTES.cur?.file!==${q(file)}||!AppuntiVisuale.attiva(NOTES))return false;
      const sel=getSelection();
      const box=document.querySelector('#noteHost .note-visuale').getBoundingClientRect();
      const r=sel.rangeCount&&sel.getRangeAt(0).getBoundingClientRect();
      return sel.toString()==='importante' && sel.anchorNode?.parentElement?.closest('p')?.textContent==='Una parola importante qui.' &&
        r && r.top>=box.top && r.bottom<=box.bottom;
    })()`;
    await aspetta(origineInVista);

    await c.val(`bancoForma('tre-sx');bancoAssegna('B','keyword');keywordDisegna();AppuntiA4.scegli(${s2},'scrittura')`);
    const puntoCursore = await c.val(`(() => {
      const t=document.querySelector(${q(doc2 + ' > p')}).firstChild,r=document.createRange();
      r.setStart(t,6);r.setEnd(t,7);AppuntiVisuale.seleziona(${s2},r);
      getSelection().collapseToStart();
      return getSelection().anchorOffset;
    })()`);
    A.equal(puntoCursore,6);
    await aspetta(`AppuntiVisuale.markdownSelezionato(${s2})==='' && noteStatoAttivo()===${s2}`);
    await c.val(`(() => {
      const chip=document.querySelector(${q('[data-kw="' + ev.id + '"]')});
      const b=chip.getBoundingClientRect();
      chip.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true,clientX:b.left,clientY:b.top}));
    })()`);
    await c.clicca('#kwMenu [data-kwaz="appunti"]');
    const conLink = centro.replace('  ', ' ' + rimando + ' ');
    const corpoInserito = await c.val(`${s2}.mde.value()`);
    if (corpoInserito !== titoloCitato.replace(centro, conLink))
      problemi.push('«Negli appunti» non inserisce il solo rimando al cursore: ' + q(corpoInserito));
    if (!await c.val(`noteFlushStato(${s2})`)) problemi.push('Il rimando inserito non si salva');

    await c.clicca('#noteHost2 .note-vista-markdown');
    await c.val(`${s2}.mde.value(${q(centro)});${s2}.mde.codemirror.setCursor({line:0,ch:6})`);
    const appuntato = await c.val(`noteAppend('importante',null,'',${q(ev.id)})`);
    if (!appuntato || await c.val(`${s2}.mde.value()`) !== conLink)
      problemi.push('«Appunta» non inserisce le sole parole evidenziate al cursore Markdown: ' + q(await c.val(`${s2}.mde.value()`)));

    // Le ancore registrate sul sorgente possono avere delimitatori assenti nella resa visuale.
    evMarkdown = await c.val(`(() => {
      const testo=NOTES.mde.value(), inizio=testo.lastIndexOf('importante');
      const selettore=EvidenzeAncoraggio.daTesto(testo,inizio,inizio+'importante'.length);
      const radice=document.querySelector(${q(doc)});
      const resa=evMappaDi({tipo:'appunto',radice}).testo;
      if(!selettore.prefix.endsWith('**') || !selettore.suffix.startsWith('**') ||
        EvidenzeAncoraggio.risolvi(resa,[selettore]).trovate.length)
        throw Error('La sonda deve ritrovare la parola usando il Markdown');
      const r=evidenzeApi().aggiungi('biologia',{...selettore,appunto:NOTES.cur.file,keyword:true});
      if(r.error)throw Error(r.error);
      evidenzeCarica();
      return r.evidenza.id;
    })()`);
    // I rimandi adiacenti restano protetti quando fonderli cambierebbe il sorgente.
    const rimandoMarkdown = '[==importante==](ev:' + evMarkdown + ')';
    const protetto = '#### *' + rimandoMarkdown + rimandoMarkdown + '*\n';
    await c.val(`if(!closeEditor(NOTES))throw Error('Impossibile chiudere l’origine');${s2}.mde.value(${q(protetto)})`);
    await c.clicca('#noteHost2 .note-viste [data-note-vista="scrittura"]');
    const linkProtetto = doc2 + ' .zv-zainoOpaco a.evlink:first-of-type';
    await aspetta(`!!document.querySelector(${q(linkProtetto)})`);
    const pProtetto = await c.clicca(linkProtetto);
    A.equal(await c.val('NOTES.cur'), null, 'anche il rimando protetto richiede ⌘+clic');
    for (const type of ['mousePressed', 'mouseReleased']) await c.invia('Input.dispatchMouseEvent', {
      ...pProtetto, type, button:'left', buttons:type==='mousePressed'?1:0, clickCount:1, modifiers,
    });
    await aspetta(origineInVista);
    A.deepEqual(problemi, []);
    console.log('✓ Scrittura visuale: keyword, codice, trascinamento, annullamento, elenchi, barra, cursore e fonti');
  } finally {
    await c.val(`(() => {
      for (const id of ${q([ev?.id, evMarkdown].filter(Boolean))}) evidenzeApi().rimuovi('biologia', id);
      if (${q(file || '')}) noteMolla();
      if (${pdfProvato}) closePdf();
      AppuntiVisuale.imposta(${q(prima.preferenza)});
      BANCO.stato = ${q(prima.banco)}; bancoDisegna();
      ${q(prima.appunti)}.forEach((v,i)=>{
        const s=noteStati()[i];
        if(!v.file||!noteOpen(v.file,s))return;
        AppuntiA4.scegli(s,v.vista||'scrittura');
        if(v.vista==='a4')return;
        if(v.anteprima&&!s.mde.isPreviewActive())s.mde.togglePreview();
        else if(v.motore==='markdown')noteHost(s)?.querySelector('.note-vista-markdown')?.click();
        else if(v.motore==='visuale')noteHost(s)?.querySelector('.note-viste [data-note-vista="scrittura"]')?.click();
      });
      if (${pdfProvato && !!prima.pdf}) openPdf(${q(prima.pdf?.file || '')}, ${q(prima.pdf?.page || 1)}, null, true);
      evidenzeCarica(); evidenzeDisegna();
    })()`);
    if (file || citazione) {
      for (const f of [file, citazione].filter(Boolean)) require('../../lib/appunti').remove(vault, 'biologia', f);
      await c.val('notesReload()');
    }
    if (ritaglio) require('../../lib/album').rimuovi(vault, 'biologia', ritaglio);
    if (foto) require('../../lib/album').rimuovi(vault, 'biologia', foto);
    c.ws().close();
  }
})().catch(e => { console.error(e); c.ws()?.close(); process.exitCode = 1; });
