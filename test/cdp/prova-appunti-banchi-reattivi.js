'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const appunti = require('../../lib/appunti');
const c = require('./cdp');
const q = JSON.stringify;

async function attendi(expr) {
  for (let i = 0; i < 100; i++) {
    if (await c.val(expr)) return;
    await c.pausa(80);
  }
  throw Error('Attesa scaduta: ' + expr);
}

async function battitura(stato, vista, file, vault, altroStrumento) {
  const visuale = vista === 'visuale';
  const frase = visuale ? 'visualeconiduepannelli' : 'markdownconiduepannelli';
  const host = stato === 'NOTES' ? '#noteHost' : '#noteHost2';
  const vicino = altroStrumento || (stato === 'NOTES' ? '#noteHost2 .zv-doc' : '#noteHost .zv-doc');
  await c.clicca(host + (visuale ? ' [data-note-vista="scrittura"]' : ' .note-vista-markdown'));
  const originale = await c.val(`(() => {
    const s = ${stato}, cm = s.mde.codemirror, el = noteHost(s).querySelector('.zv-doc');
    if (${visuale}) {
      el.focus();
    } else {
      cm.focus(); cm.setCursor({line:0,ch:0});
    }
    return cm.getValue();
  })()`);
  await attendi(`AppuntiVisuale.attiva(${stato})===${visuale} && noteHost(${stato}).contains(document.activeElement)`);
  await c.pausa(300);
  if (visuale) {
    await c.val(`(() => {
      const blocco = noteHost(${stato}).querySelector('.zv-doc > :first-child');
      getSelection().collapse(blocco.firstChild.nodeType === Node.TEXT_NODE ? blocco.firstChild : blocco, 0);
    })()`);
    await c.val('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');
  }
  // Un solo osservatore per fotogramma. I tasti successivi partono anche se il
  // renderer non ha ancora elaborato i precedenti, come durante la battitura.
  await c.val(`(() => {
    const root = document.querySelector(${q(host)}), frase = ${q(frase)};
    const inVista = () => ${visuale}
      ? root.querySelector('.zv-doc > :first-child')?.textContent || ''
      : root.querySelector('.CodeMirror-code pre.CodeMirror-line')?.textContent || '';
    const tempi = [];
    window.__tempiAppunti = tempi;
    window.__osservaAppunti = function osserva() {
      const testo = inVista(), ora = performance.timeOrigin + performance.now();
      while (tempi.length < frase.length && testo.startsWith(frase.slice(0,tempi.length+1))) tempi.push(ora);
      if (tempi.length < frase.length) window.__frameAppunti = requestAnimationFrame(osserva);
    };
    window.__frameAppunti = requestAnimationFrame(window.__osservaAppunti);
  })()`);
  const invii = [], risposte = [];
  for (const lettera of frase) {
    invii.push(Date.now());
    const tasto = { key:lettera, code:'Key'+lettera.toUpperCase(), windowsVirtualKeyCode:lettera.toUpperCase().charCodeAt(0) };
    risposte.push(c.invia('Input.dispatchKeyEvent',{...tasto,type:'keyDown',text:lettera}),
      c.invia('Input.dispatchKeyEvent',{...tasto,type:'keyUp'}));
    await c.pausa(80);
  }
  await Promise.all(risposte);
  await attendi(`__tempiAppunti.length===${frase.length}`);
  const tempi = await c.val('__tempiAppunti');
  const ms = tempi.map((t,i)=>Math.round(t-invii[i])).sort((a,b)=>a-b);
  const p95 = ms[Math.ceil(ms.length*.95)-1];
  await attendi(`!${stato}.dirty && !${stato}.salvataggioInCorso`);
  const salvato = appunti.parse(fs.readFileSync(path.join(appunti.dir(vault,'biologia'),file),'utf8')).body;
  assert.equal(salvato.trimEnd(),(frase+originale).trimEnd());
  const affiancati = await c.val(`(() => {
    const attivo = document.querySelector(${q(host)}).getBoundingClientRect();
    const altro = document.querySelector(${q(vicino)}).getBoundingClientRect();
    return attivo.width > 0 && altro.width > 0 && altro.height > 0 &&
      (altro.left >= attivo.right - 1 || attivo.left >= altro.right - 1);
  })()`);
  assert(affiancati, 'i due banchi devono rimanere visibili fianco a fianco');
  console.log(`${vista} ${host} accanto a ${vicino} · p95 ${p95} ms · massimo ${ms.at(-1)} ms · testo salvato`);
  return p95;
}

(async()=>{
  await c.collega();
  await c.invia('Emulation.setFocusEmulationEnabled',{enabled:true});
  await attendi("typeof zainoAttivo==='function' && zainoAttivo()==='biologia'");
  const vault = await c.val('window.vault.path');
  assert(vault.includes('studia-zaino-prova-'),'solo vault di prova');
  await c.partiPulito();
  const prima = await c.val(`(() => {
    if(!noteFlush())throw Error('Salvataggio preliminare');
    return {banco:bancoStato(), memoria:{...localStorage}, abilitato:AppuntiVisuale.abilitato(),
      file:noteStati().slice(0,2).map(s=>s.cur?.file||'')};
  })()`);
  const creati=[];
  try {
    for(const lungo of [false,true]){
      creati.push(await c.val(`(() => {
        const corpo=${lungo} ? 'Testo iniziale.\\n\\n'+Array.from({length:900},(_,i)=>'# Titolo '+i+'\\n\\nTesto con **grassetto** e *corsivo*.').join('\\n\\n') : '';
        const esito=notesApi().save('biologia',null,{title:'Battitura '+Date.now()},corpo);
        if(!esito.file)throw Error('Creazione appunto fittizio');return esito.file;
      })()`));
    }
    await c.val(`AppuntiVisuale.imposta(true);bancoForma('due-col');bancoAssegna('A','appunti');bancoAssegna('C','appunti2');
      notesReload();noteOpen(${q(creati[0])},NOTES);noteOpen(${q(creati[1])},noteStati()[1]);
      for(const s of [NOTES,noteStati()[1]])noteHost(s).querySelector('[data-note-vista="scrittura"]').click();`);
    await attendi("!!document.querySelector('#noteHost2 .zv-doc h1')?.getClientRects().length");
    const misure=[];
    misure.push(await battitura('NOTES','markdown',creati[0],vault));
    misure.push(await battitura('NOTES','visuale',creati[0],vault));
    misure.push(await battitura('noteStati()[1]','visuale',creati[1],vault));
    misure.push(await battitura('noteStati()[1]','markdown',creati[1],vault));
    await c.val("bancoAssegna('C','mappa')");
    await attendi("document.querySelector('#mappaView').getBoundingClientRect().width > 0");
    misure.push(await battitura('NOTES','markdown',creati[0],vault,'#mappaView'));
    misure.push(await battitura('NOTES','visuale',creati[0],vault,'#mappaView'));
    assert(misure.every(ms=>ms<100),'p95 inferiore a 100 ms in entrambi i banchi: '+misure);
  } finally {
    await c.val(`(async()=>{
      cancelAnimationFrame(window.__frameAppunti);delete window.__frameAppunti;delete window.__osservaAppunti;delete window.__tempiAppunti;
      for(const s of noteStati().slice(0,2))if(${q(creati)}.includes(s.cur?.file))noteSvuota(s);
      for(const f of ${q(creati)})await notesApi().remove('biologia',f);
      AppuntiVisuale.imposta(${prima.abilitato});notesReload();
      for(const [i,f] of ${q(prima.file)}.entries())if(f)noteOpen(f,noteStati()[i]);
      localStorage.clear();for(const [k,v] of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);
      BANCO.stato=${q(prima.banco)};bancoDisegna();
    })()`);
  }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>c.ws()?.close());
