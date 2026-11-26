'use strict';
const A = require('node:assert/strict');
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
  const prima = await c.val('({banco:bancoStato(), preferenza:AppuntiVisuale.abilitato(), file:NOTES.cur?.file})');
  let file, ev, ritaglio;
  const problemi = [];
  try {
    file = await c.val(`(() => {
      AppuntiVisuale.imposta(true);
      bancoForma('uno'); bancoAssegna('A','appunti');
      const r = notesApi().save('biologia', null, {title:'Parità visuale'}, 'Una parola **importante** qui.\\n\\nSecondo paragrafo.\\n\\nTerzo paragrafo.\\n');
      notesReload(); noteOpen(r.file, NOTES); AppuntiA4.scegli(NOTES, 'scrittura'); return r.file;
    })()`);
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
    A.equal(await c.val('noteSave(false,NOTES,true)'), true, 'si salva dopo i due trascinamenti');
    const percorso = require('node:path').join(vault, 'Zaini/biologia/APPUNTI', file);
    const salvato = require('../../lib/appunti').parse(require('node:fs').readFileSync(percorso, 'utf8')).body;
    A(salvato.includes(testoRitaglio.trim()) && salvato.includes(testoKeyword), 'il file conserva gli ID del ritaglio e della keyword');
    await c.val('noteCronologia(NOTES,false)');
    A.equal(await c.val('NOTES.mde.value()'), dopoAlbum, 'un Annulla toglie soltanto la keyword');
    await c.val('noteCronologia(NOTES,false)');
    A.equal(await c.val('NOTES.mde.value()'), primaAlbum, 'un secondo Annulla toglie soltanto il ritaglio');
    console.log('✓ Scrittura visuale: keyword, codice, trascinamento, rimandi salvati e annullamento');
  } finally {
    await c.val(`(() => {
      if (${q(ev?.id || '')}) evidenzeApi().rimuovi('biologia', ${q(ev?.id || '')});
      if (${q(file || '')}) noteMolla();
      AppuntiVisuale.imposta(${q(prima.preferenza)});
      BANCO.stato = ${q(prima.banco)}; bancoDisegna();
      if (${q(prima.file || '')}) noteOpen(${q(prima.file || '')}, NOTES);
      evidenzeCarica(); evidenzeDisegna();
    })()`);
    if (file) {
      require('../../lib/appunti').remove(vault, 'biologia', file);
      await c.val('notesReload()');
    }
    if (ritaglio) require('../../lib/album').rimuovi(vault, 'biologia', ritaglio);
    c.ws().close();
  }
})().catch(e => { console.error(e); c.ws()?.close(); process.exitCode = 1; });
