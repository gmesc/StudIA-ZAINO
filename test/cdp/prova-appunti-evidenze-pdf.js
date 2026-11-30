'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const c = require('./cdp');
const q = JSON.stringify;

async function attendi(condizione) {
  for (let i = 0; i < 120; i++) {
    if (await c.val(condizione)) return;
    await c.pausa(80);
  }
  throw Error('Attesa scaduta: ' + condizione);
}

async function prova() {
  await c.collega();
  await attendi("typeof AppuntiA4==='object' && zainoAttivo()==='biologia'");
  const vault = await c.val('vault.path');
  assert(vault.includes('studia-zaino-prova-'));
  await c.partiPulito();
  const prima = await c.val('({banco:bancoStato(), memoria:{...localStorage}, file:NOTES.cur?.file, visuale:AppuntiVisuale.abilitato()})');
  const evidenze = require('../../lib/evidenze');
  const precedenti = evidenze.leggi(vault,'biologia').evidenze;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'appunti-evidenza-'));
  const pdf = path.join(tmp,'appunto.pdf');
  const marker = path.join(path.dirname(vault),'dati/dialogo-salvataggio.json');
  let file;
  try {
    file = await c.val(`(()=>{
      AppuntiVisuale.imposta(true); bancoForma('uno'); bancoAssegna('A','appunti');
      const r=notesApi().save('biologia',null,{title:'Prova colore '+Date.now()},'Prima frase **con colore** dopo.');
      notesReload(); noteOpen(r.file,NOTES); return r.file;
    })()`);
    await c.clicca('#noteHost [data-note-vista="scrittura"]');
    await attendi("!!document.querySelector('#noteHost .zv-doc strong')");
    assert(await c.val(`(()=>{
      const p=document.querySelector('#noteHost .zv-doc p'), intervallo=document.createRange();
      intervallo.setStart(p.firstChild,6); intervallo.setEnd(p.querySelector('strong').firstChild,10);
      return !!evidenzaScrivi(evidenzaPrepara(intervallo,'#ff00ff',{tratto:'overlay'}));
    })()`));
    await c.val("AppuntiA4.scegli(NOTES,'a4')");
    await attendi("document.querySelector('#noteHost .note-a4-paper') && !document.querySelector('#noteHost .note-a4').hasAttribute('aria-busy')");
    const testo = await c.val("Array.from(document.querySelectorAll('#noteHost .note-a4-flow mark'),n=>n.textContent).join('')");
    assert.equal(testo,'frase con colore');

    fs.writeFileSync(marker,q({filePath:pdf}));
    assert.equal(await c.val("salvaPdf('appunto',NOTES)"),pdf);
    const dati = fs.readFileSync(pdf).toString('base64');
    const pixel = await c.val(`(async()=>{
      pdfjsAvvia();
      const task=pdfjsLib.getDocument({data:Uint8Array.from(atob(${q(dati)}),s=>s.charCodeAt(0))});
      try {
        const documento=await task.promise, pagina=await documento.getPage(1);
        const viewport=pagina.getViewport({scale:1}), canvas=document.createElement('canvas');
        canvas.width=Math.ceil(viewport.width); canvas.height=Math.ceil(viewport.height);
        const ctx=canvas.getContext('2d');
        await pagina.render({canvasContext:ctx,viewport}).promise;
        const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
        let magenta=0;
        for(let i=0;i<rgba.length;i+=4) if(rgba[i]>220 && rgba[i+1]<50 && rgba[i+2]>220) magenta++;
        return magenta;
      } finally { await task.destroy(); }
    })()`);
    assert(pixel>50,'il PDF deve contenere il colore scelto per la frase');
    console.log('Evidenziazione da Scrittura visuale presente in A4 e nel PDF esportato');
  } finally {
    fs.rmSync(tmp,{recursive:true,force:true});
    await c.val("AppuntiA4.scegli(NOTES,'scrittura');noteSvuota(NOTES)");
    if(file) require('../../lib/appunti').remove(vault,'biologia',file);
    evidenze.salva(vault,'biologia',precedenti);
    await c.val(`(()=>{
      AppuntiVisuale.imposta(${prima.visuale}); evidenzeCarica(); notesReload();
      localStorage.clear(); for(const [k,v] of Object.entries(${q(prima.memoria)})) localStorage.setItem(k,v);
      BANCO.stato=${q(prima.banco)}; bancoDisegna();
      if(${q(prima.file||'')}) noteOpen(${q(prima.file||'')},NOTES);
    })()`);
  }
}
prova().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>c.ws()?.close());
