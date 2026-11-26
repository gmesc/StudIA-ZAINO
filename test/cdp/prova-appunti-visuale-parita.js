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
  let file, ev;
  const problemi = [];
  try {
    file = await c.val(`(() => {
      AppuntiVisuale.imposta(true);
      bancoForma('uno'); bancoAssegna('A','appunti');
      const r = notesApi().save('biologia', null, {title:'Parità visuale'}, 'Una parola **importante** qui.\\n\\nSecondo paragrafo.\\n');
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

    await c.clicca(doc + ' p:last-of-type');
    await c.clicca(azioni + ' button.code');
    const codice = await c.val(`document.querySelector(${q(doc + ' pre code')})?.textContent`);
    if (codice !== 'Secondo paragrafo.') problemi.push('Il pulsante Codice non produce un blocco di codice: ' + q(codice));
    A.deepEqual(problemi, []);
    await aspetta(`${segni}.includes('importante')`);
    console.log('✓ Scrittura visuale: evidenziazione e navigazione keyword, blocco di codice dalla barra');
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
    c.ws().close();
  }
})().catch(e => { console.error(e); c.ws()?.close(); process.exitCode = 1; });
