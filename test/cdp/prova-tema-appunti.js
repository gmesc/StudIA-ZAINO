'use strict';
const assert=require('node:assert/strict');
const c=require('./cdp');

(async()=>{
 await c.collega();
 assert((await c.val('vault.path')).includes('studia-zaino-prova-'),'Serve il vault fittizio');
 const prima=await c.val('({tema:document.documentElement.dataset.theme,preferenza:localStorage.getItem("studia.tema"),banco:bancoStato()})');
 try{
  await c.val("document.documentElement.dataset.theme='chiaro';bancoForma('due-col');bancoAssegna('A','appunti');bancoAssegna('C','appunti2')");
  await c.val("notesReload();noteOpen(NOTES.list[0].file,NOTES);if(!NOTES.mde.isPreviewActive())NOTES.mde.togglePreview()");
  for(let i=0;i<50&&!await c.val("!!document.querySelector('#noteHost .editor-preview-active')");i++)await c.pausa(80);
  const coloriCarta=()=>c.val(`(()=>{const s=getComputedStyle(document.querySelector('#noteHost .editor-preview-active'));return [s.backgroundColor,s.color];})()`);
  assert.deepEqual(await coloriCarta(),['rgb(255, 255, 255)','rgb(22, 24, 29)']);
  const stato=()=>c.val(`['A','C'].map(b=>{
   const split=document.querySelector('.blocco[data-blocco="'+b+'"]');
   const tasto=split.querySelector('[data-tema-appunti]');
   return {sfondo:getComputedStyle(split.querySelector('.CodeMirror')||split).getPropertyValue('--panel').trim(),
    icona:tasto?.firstElementChild?.isEqualNode(document.querySelector('#themeToggle .i-sun svg'))?'sole':tasto?.firstElementChild?.isEqualNode(document.querySelector('#themeToggle .i-moon svg'))?'luna':'',
    nome:tasto?.getAttribute('aria-label'),primaDiDimensione:tasto?.nextElementSibling?.hasAttribute('data-lettura')};
  })`);
  const giorno={icona:'luna',sfondo:'#ffffff',nome:'Passa al tema scuro in questo banco Appunti',primaDiDimensione:true};
  const notte={icona:'sole',sfondo:'#171a21',nome:'Passa al tema chiaro in questo banco Appunti',primaDiDimensione:true};
  assert.deepEqual(await stato(),[giorno,giorno]);
  await c.clicca('.blocco[data-blocco=A] [data-tema-appunti]');
  assert.deepEqual(await stato(),[notte,giorno]);
  assert.deepEqual(await coloriCarta(),['rgb(23, 26, 33)','rgb(236, 238, 242)']);
  assert.equal(await c.val('document.documentElement.dataset.theme'),'chiaro');
  await c.val("document.querySelector('#themeToggle').click()");
  assert.deepEqual(await stato(),[notte,notte]);
  await c.val("document.querySelector('#themeToggle').click()");
  assert.deepEqual(await stato(),[notte,giorno]);
  await c.val("AppuntiA4.scegli(NOTES,'a4')");
  for(let i=0;i<50&&!await c.val("!!document.querySelector('#noteHost .note-a4-paper')");i++)await c.pausa(80);
  assert.equal(await c.val("getComputedStyle(document.querySelector('#noteHost .note-a4-paper')).backgroundColor"),'rgb(23, 26, 33)');
  await c.val("AppuntiA4.scegli(NOTES,'scrittura')");
  await c.val("bancoAssegna('A','mappa')");
  assert.equal(await c.val("!!document.querySelector('.blocco[data-blocco=A]:is([data-tema-banco],:has([data-tema-appunti]))')"),false);
  const altezze=await c.val("['A','C'].map(id=>document.querySelector('.blocco[data-blocco='+id+'] .bhead').getBoundingClientRect().height)");
  assert.equal(altezze[0],altezze[1],'Appunti e Mappe condividono la stessa altezza di testata');
  await c.clicca('#mVista');
  const tendine=await c.val("Array.from(document.querySelectorAll('#mAspetto label>select'),s=>s.offsetHeight)");
  assert.equal(tendine.length,3);
  assert(tendine.every(h=>h>0&&h===tendine[0]));
  assert.equal(tendine[0],await c.val("document.querySelector('#mAspetto .campo-pixel input').offsetHeight"));
  await c.val('closePops()');
  const coloriMappa=()=>c.val("({base:mappaTema(),gruppi:mappaGruppi(),lavagna:MappaAspetto.tema(MappaAspetto.PRESET.lavagna.aspetto,mappaTema())})");
  const coloriChiari=await coloriMappa();
  await c.val("document.querySelector('#themeToggle').click()");
  assert.deepEqual(await coloriMappa(),coloriChiari);
  assert.equal(coloriChiari.base.bg,'#fbfbfa');assert.equal(coloriChiari.lavagna.bg,'#172a2a');
  console.log('✓ Due banchi Appunti indipendenti, icone accessibili, ordine dei comandi e riuso dello split.');
 }finally{
  await c.val('document.documentElement.dataset.theme='+JSON.stringify(prima.tema)+';stanzaScrivi("studia.tema",'+JSON.stringify(prima.preferenza)+');BANCO.stato='+JSON.stringify(prima.banco)+';bancoSalva();bancoDisegna();location.reload()');
 }
 process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
