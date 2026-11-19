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
async function tasto(key, code, windowsVirtualKeyCode) {
  for (const type of ['keyDown','keyUp']) await c.invia('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode});
}
async function centrato(id) {
  const ok = await c.val(`(()=>{const e=document.getElementById(${q(id)}),r=e.getBoundingClientRect();
    return e.open&&Math.abs(r.left+r.width/2-innerWidth/2)<=1&&Math.abs(r.top+r.height/2-innerHeight/2)<=1&&
      getComputedStyle(e,'::backdrop').backgroundColor===getComputedStyle(document.getElementById('settingsModal')).backgroundColor;
  })()`);
  assert(ok, 'Menu centrato con lo stesso sfondo delle Impostazioni: ' + id);
}
(async () => {
  await c.collega();
  await attendi("typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'&&!document.getElementById('veloAvvio')");
  const vault = await c.val('window.vault.path');
  assert(vault.includes('studia-zaino-prova-'));
  await c.partiPulito();
  await c.val("notesReload();bancoForma('uno');bancoAssegna('A','appunti');noteOpen(NOTES.list[0].file,NOTES);AppuntiA4.scegli(NOTES,'scrittura');NOTES.mde.codemirror.setCursor({line:0,ch:0})");
  const prima = await c.val('NOTES.mde.value()');
  const data = await c.val(`(()=>{const parti=Object.fromEntries(new Intl.DateTimeFormat('it-IT',
    {day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(new Date()).map(p=>[p.type,p.value]));
    return [parti.day,parti.month,parti.year].join('.');
  })()`);
  assert.match(data,/^\d{2}\.\d{2}\.\d{4}$/);
  if (!await c.val("document.querySelector('.ncb-data').getBoundingClientRect().width>0")) await c.clicca('.ncb-more');
  await c.clicca('.ncb-data');
  assert.equal(await c.val('NOTES.mde.value()'), data + prima);
  await c.val("NOTES.mde.codemirror.undo()");
  assert.equal(await c.val('NOTES.mde.value()'), prima);

  const cm = 'NOTES.mde.codemirror';
  const scrivi = async testo => {
    await c.val(`(()=>{const c=${cm};c.setValue(${q(testo)});c.setCursor(c.lastLine(),c.getLine(c.lastLine()).length);c.focus();})()`);
  };
  await scrivi('Oggi ');
  await c.invia('Input.insertText',{text:'/data'});
  await tasto('Enter','Enter',13);
  assert.equal(await c.val(`${cm}.getValue()`),'Oggi ' + data);
  await c.val(`${cm}.undo()`);
  assert.equal(await c.val(`${cm}.getValue()`),'Oggi /data');
  await scrivi('- elenco');
  await tasto('Enter','Enter',13);
  assert.equal(await c.val(`${cm}.getValue()`),'- elenco\n- ');
  await scrivi('~~~\n/data');
  await tasto('Enter','Enter',13);
  assert.equal(await c.val(`${cm}.getValue()`),'~~~\n/data\n');

  await c.invia('Emulation.setDeviceMetricsOverride',{width:540,height:680,deviceScaleFactor:1,mobile:false});
  await scrivi('');
  await c.invia('Input.insertText',{text:'/memo'});
  await tasto('Enter','Enter',13);
  await attendi("document.getElementById('noteMemoDialog').open");
  assert.equal(await c.val(`${cm}.getValue()`),'');
  await centrato('noteMemoDialog');
  await tasto('Escape','Escape',27);
  await attendi("!document.getElementById('noteMemoDialog').open");
  assert(await c.val(`${cm}.hasFocus()`));
  await c.invia('Input.insertText',{text:'/memo'});
  await tasto('Enter','Enter',13);
  await attendi("document.getElementById('noteMemoDialog').open");
  /* Gesti 2: all'apertura il fuoco è sulla finestra del memo, non su «Apri promemoria»; Invio apre il promemoria lo stesso. */
  assert.equal(await c.val('document.activeElement.id'),'noteMemoDialog');
  await tasto('Enter','Enter',13);
  await attendi("document.getElementById('promemoriaDialog').open && !document.getElementById('noteMemoDialog').open");
  await centrato('promemoriaDialog');
  await c.invia('Emulation.clearDeviceMetricsOverride',{});
  await c.clicca('#promemoriaChiudi');
  await scrivi(prima);
  await c.clicca('#promemoriaBtn');
  await attendi("document.getElementById('promemoriaDialog').open");
  await centrato('promemoriaDialog');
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
  console.log('Appunti e promemoria: /data, /memo, Invio normale, menu centrati e gestione dei promemoria.');
  c.ws().close();
})().catch(e => {console.error(e); c.ws()?.close(); process.exitCode=1;});
