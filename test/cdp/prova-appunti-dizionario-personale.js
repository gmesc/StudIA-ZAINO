'use strict';
const assert = require('node:assert/strict');
const c = require('./cdp');
const q = JSON.stringify;

async function attendi(espressione) {
  for (let i=0; i<120; i++) {
    if (await c.val(espressione)) return;
    await c.pausa(100);
  }
  throw Error('Attesa scaduta: '+espressione);
}

const pronto = "typeof AppuntiDizionari==='object' && zainoAttivo()==='biologia'";
const superficie = visuale => '#noteHost '+(visuale ? '.zv-doc' : '.CodeMirror-code');
function segni(visuale) {
  const sel = superficie(visuale)+' .note-errore-ortografico';
  return `Array.from(document.querySelectorAll(${q(sel)}),e=>e.textContent)`;
}

async function impara(parola,visuale) {
  const sel = superficie(visuale)+' .note-errore-ortografico';
  await attendi(`${segni(visuale)}.includes(${q(parola)})`);
  const punto = await c.val(`(()=>{
    const nodo=[...document.querySelectorAll(${q(sel)})].find(e=>e.textContent===${q(parola)});
    const r=nodo.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};
  })()`);
  for(const type of ['mousePressed','mouseReleased'])
    await c.invia('Input.dispatchMouseEvent',{type,...punto,button:'right',clickCount:1});
  const azione = '.note-strumenti-menu:popover-open > button';
  await attendi(`document.querySelector(${q(azione)})?.textContent===${q('Aggiungi «'+parola+'» al dizionario personale')}`);
  await c.clicca(azione);
  await attendi(`!${segni(visuale)}.some(p=>p.toLowerCase()===${q(parola.toLowerCase())}) && ${segni(visuale)}.includes('conoscienza')`);
}

(async()=>{
  await c.collega();await attendi(pronto);
  const vault=await c.val('vault.path');
  assert(vault.includes('studia-zaino-prova-'));
  await c.partiPulito();
  const prima=await c.val('({banco:bancoStato(),memoria:{...localStorage},file:NOTES.cur?.file,visuale:AppuntiVisuale.abilitato()})');
  const testo='Zainotermix zainotermix Quadernotermix conoscienza';
  let file;
  try {
    file=await c.val(`(()=>{
      AppuntiVisuale.imposta(true);bancoForma('uno');bancoAssegna('A','appunti');
      const n=notesApi().save('biologia',null,{title:'Dizionario personale '+Date.now()},${q(testo)});
      notesReload();noteOpen(n.file,NOTES);return n.file;
    })()`);
    await c.clicca('#noteHost .note-vista-markdown');
    await c.clicca('#noteHost .note-lingua');await c.clicca('.note-dizionari-menu [data-lingua=it]');
    await impara('Zainotermix',false);
    await c.clicca('#noteHost [data-note-vista="scrittura"]');
    await impara('Quadernotermix',true);
    assert.equal((await c.val('NOTES.mde.value()')).trimEnd(),testo);
    // Un renderer nuovo deve caricare il lessico dal profilo.
    await c.invia('Page.reload');await c.pausa(800);await attendi(pronto);
    await c.val(`bancoForma('uno');bancoAssegna('A','appunti');notesReload();noteOpen(${q(file)},NOTES)`);
    await attendi(`${segni(true)}.includes('conoscienza')`);
    assert.deepEqual(await c.val(segni(true)),['conoscienza']);
    await c.clicca('#noteHost .note-vista-markdown');
    await attendi(`${segni(false)}.includes('conoscienza')`);
    assert.deepEqual(await c.val(segni(false)),['conoscienza']);
    assert.equal((await c.val('NOTES.mde.value()')).trimEnd(),testo);
    console.log('Dizionario personale: aggiunta con clic destro dai due editor e riconoscimento dopo la riapertura.');
  } finally {
    await c.val('noteSvuota(NOTES)');
    if(file)require('../../lib/appunti').remove(vault,'biologia',file);
    await c.val(`(()=>{
      AppuntiVisuale.imposta(${prima.visuale});localStorage.clear();
      for(const [k,v] of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);
      notesReload();BANCO.stato=${q(prima.banco)};bancoDisegna();if(${q(prima.file||'')})noteOpen(${q(prima.file||'')},NOTES);
    })()`);
    await c.invia('Page.reload');
  }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>c.ws()?.close());
