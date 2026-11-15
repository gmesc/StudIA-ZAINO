'use strict';
const assert = require('node:assert/strict');
const c = require('./cdp');
const q = JSON.stringify;
async function attendi(expr) {
  for (let i=0; i<120; i++) {
    if (await c.val(expr)) return;
    await c.pausa(100);
  }
  throw Error('Attesa scaduta: ' + expr);
}
(async () => {
  await c.collega();
  await attendi("typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'&&!document.getElementById('veloAvvio')");
  const vault = await c.val('window.vault.path');
  assert(vault.includes('studia-zaino-prova-'));
  await c.partiPulito();
  await c.val("notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(NOTES.list[0].file,NOTES);AppuntiA4.scegli(NOTES,'scrittura');NOTES.mde.codemirror.setCursor({line:0,ch:0})");
  const prima = await c.val('NOTES.mde.value()');
  const data = await c.val("new Intl.DateTimeFormat('it-IT',{dateStyle:'long'}).format(new Date())");
  if (!await c.val("document.querySelector('.ncb-data').getBoundingClientRect().width>0")) await c.clicca('.ncb-more');
  await c.clicca('.ncb-data');
  assert.equal(await c.val('NOTES.mde.value()'), data + prima);
  await c.val("NOTES.mde.codemirror.undo()");
  assert.equal(await c.val('NOTES.mde.value()'), prima);

  await c.clicca('#promemoriaBtn');
  await attendi("document.getElementById('promemoriaDialog').open");
  const form = "document.getElementById('promemoriaForm')";
  await c.val(`(()=>{const f=${form},d=new Date(Date.now()+3600000);f.elements.titolo.value='Consegna di prova';f.elements.quando.value=new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);f.requestSubmit();})()`);
  await attendi("document.querySelector('#promemoriaElenco strong')?.textContent==='Consegna di prova'");
  await c.clicca('#promemoriaElenco [aria-label="Modifica Consegna di prova"]');
  assert.equal(await c.val(form+'.elements.titolo.value'), 'Consegna di prova');
  await c.val(`${form}.elements.titolo.value='Consegna aggiornata';${form}.requestSubmit()`);
  await attendi("document.querySelector('#promemoriaElenco strong')?.textContent==='Consegna aggiornata'");
  const breve = await c.val(`(async()=>{const api=vault.promemoria;await api.salva({titolo:'Scadenza di prova',quando:Date.now()+1600});return (await api.elenco()).elenco.find(r=>r.titolo==='Scadenza di prova').id;})()`);
  await attendi("document.querySelector('#promemoriaElenco time')?.textContent.includes('Scaduto')");
  assert(await c.val("document.getElementById('promemoriaBtn').hasAttribute('data-scaduti')"));
  await c.clicca('#promemoriaElenco [aria-label="Elimina Consegna aggiornata"]');
  await attendi("document.getElementById('promemoriaElenco').children.length===1");
  await c.val(`vault.promemoria.elimina(${q(breve)})`);
  await c.clicca('#promemoriaChiudi');
  console.log('Appunti e promemoria: inserimento al cursore, Undo, dialogo, modifica, avviso e rimozione.');
  c.ws().close();
})().catch(e => {console.error(e); c.ws()?.close(); process.exitCode=1;});
