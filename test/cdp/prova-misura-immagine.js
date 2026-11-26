'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const c = require('./cdp');
const q = JSON.stringify;

const selettore = '#noteHost .note-a4 .note-visual img.figimg';
const bolla = '.note-figure-menu:popover-open';
const dimensione = bolla + ' input[data-chiave="dimensione"]';

async function aspetta(expr) {
  for (let i = 0; i < 100; i++) {
    const valore = await c.val(expr);
    if (valore) return valore;
    await c.pausa(100);
  }
  throw Error('Attesa: ' + expr);
}

async function immagine(indice) {
  await c.val('AppuntiA4.pronta(NOTES).then(()=>true)');
  return aspetta(`(()=>{
    const img=document.querySelectorAll(${q(selettore)})[${indice}];
    if(!img?.naturalWidth)return null;
    const r=img.getBoundingClientRect(),colonna=img.closest('.note-visual').getBoundingClientRect();
    return {larghezza:r.width,colonna:colonna.width,naturale:img.naturalWidth};
  })()`);
}

async function apriBolla(indice) {
  await immagine(indice);
  const p = await c.val(`(()=>{
    const img=document.querySelectorAll(${q(selettore)})[${indice}];
    img.scrollIntoView({block:'nearest'});
    const r=img.getBoundingClientRect();
    return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};
  })()`);
  await c.invia('Input.dispatchMouseEvent', {type:'mouseMoved', ...p, button:'none'});
  await c.invia('Input.dispatchMouseEvent', {type:'mousePressed', ...p, button:'right', buttons:2, clickCount:1});
  await c.invia('Input.dispatchMouseEvent', {type:'mouseReleased', ...p, button:'right', buttons:0, clickCount:1});
  await aspetta(`!!document.querySelector(${q(dimensione)})?.getClientRects().length`);
}

async function riduci() {
  await c.val(`document.querySelector(${q(dimensione)}).focus()`);
  for (let i = 0; i < 10; i++) {
    for (const type of ['keyDown', 'keyUp'])
      await c.invia('Input.dispatchKeyEvent', {type,key:'ArrowLeft',code:'ArrowLeft',windowsVirtualKeyCode:37});
  }
}

(async () => {
  await c.collega();
  await c.partiPulito();
  assert((await c.val('vault.path')).includes('studia-zaino-prova-'));
  const zaino = await c.val("zainoCrea('Zaino misura')");
  assert(zaino, 'creato lo zaino dedicato alla figura');
  await aspetta(`zainoAttivo()===${q(zaino)}`);

  await c.apriStrumento('foto');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zaino-misura-'));
  const fileImmagine = path.join(dir, 'Panorama.png');
  try {
    const png = await c.val(`(()=>{
      const tela=document.createElement('canvas');tela.width=1400;tela.height=900;
      const g=tela.getContext('2d');g.fillStyle='#2f8f83';g.fillRect(0,0,1400,900);
      return tela.toDataURL('image/png').split(',')[1];
    })()`);
    fs.writeFileSync(fileImmagine, Buffer.from(png,'base64'));
    await c.scegliFile([fileImmagine], {usa:'fotoTrascinate(files).then(()=>true)'});
  } finally {
    fs.rmSync(dir, {recursive:true,force:true});
  }
  const id = await aspetta(`window.vault.album.elenco(${q(zaino)},'foto').voci[0]?.id`);
  const rimando = '![Panorama](album:'+id+')';

  await c.apriStrumento('appunti');
  const file = await c.val(`(()=>{
    const n=notesApi().save(${q(zaino)},null,{title:'Prova misura'},${q(rimando)});
    notesReload();noteOpen(n.file,NOTES);return n.file;
  })()`);
  await c.clicca('#noteHost [data-note-vista="a4"]');

  const prima = await immagine(0);
  assert.equal(prima.naturale,1400);
  assert(prima.larghezza<=prima.colonna+1,'il ritaglio entra nella colonna');
  await apriBolla(0);
  const misura = await c.val(`document.querySelector(${q(dimensione)}).value`);
  assert.equal(misura,'100','la prima figura occupa la colonna');
  await riduci();
  await c.clicca(bolla+' [data-figura-applica]');
  assert((await immagine(0)).larghezza<prima.larghezza,'Dimensione restringe la figura');
  await c.clicca('#noteSave');
  await aspetta('!NOTES.dirty');
  const salvato = await c.val(`notesApi().list(${q(zaino)}).find(n=>n.file===${q(file)})?.body`);
  assert(salvato.includes('![Panorama|90%](album:'+id+')'),'la misura e l’identità dell’immagine si salvano');

  await apriBolla(0);
  await riduci();
  await c.clicca(bolla+' [data-figura-annulla]');
  assert.equal(await c.val('NOTES.mde.value()'),salvato,'Annulla torna alla misura confermata');

  // Due occorrenze dello stesso asset devono conservare misure indipendenti.
  await c.val(`NOTES.mde.value(${q(rimando+'\n\n'+rimando)});AppuntiA4.aggiorna(NOTES)`);
  await apriBolla(1);
  await riduci();
  await c.clicca(bolla+' [data-figura-applica]');
  const due = await c.val("NOTES.mde.value().split('\\n').filter(r=>r.startsWith('!['))");
  assert.deepEqual(due,[rimando,'![Panorama|90%](album:'+id+')']);
  await apriBolla(0);
  await c.clicca(bolla+' [data-chiave="album"]');
  await aspetta(`FOTOV.aperta===${q(id)}&&!document.querySelector('#fotoVista').hidden`);
  await c.val("noteMolla();cambiaZaino('biologia',true)");
  console.log('✓ Figura in A4: Dimensione, salvataggio, Annulla, indipendenza delle occorrenze e originale nell’album');
  process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});
