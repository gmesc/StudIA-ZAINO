'use strict';
const A = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), c = require('./cdp'), q = JSON.stringify;
const L = require('../../lib/appunti');
async function wait(e) {
  for (let i = 0; i < 120; i++) { if (await c.val(e)) return; await c.pausa(80); }
  throw Error('Attesa: '+e);
}
const campo = '#noteHost .note-peso select', font = '#noteHost .ncb-carattere';
async function scegliFont(id) {
  await c.clicca(font);
  await c.clicca('.note-carattere-menu [data-font="'+id+'"]');
  await wait('!NOTES.dirty&&!NOTES.salvataggioInCorso&&noteHost(NOTES).dataset.fontAppunto==='+q(id));
}
async function scegliPeso(peso) {
  await c.clicca(campo);
  await wait("!!document.querySelector('.menu-bolla:popover-open')");
  await c.clicca('.menu-bolla:popover-open [data-valore="'+peso+'"]');
}
async function sottolinea() {
  for (const type of ['keyDown','keyUp']) await c.invia('Input.dispatchKeyEvent',{
    type,key:'u',code:'KeyU',windowsVirtualKeyCode:85,modifiers:4
  });
}
(async()=>{
  await c.collega();
  await wait("zainoAttivo()==='biologia'&&typeof AppuntiVisuale!=='undefined'");
  const vault = await c.val('window.vault.path');
  A(vault.includes('studia-zaino-prova-'));
  await c.partiPulito();
  const prima = await c.val('({banco:bancoStato(),memoria:{...localStorage}})');
  let file;
  try {
    file = await c.val(`(()=>{const f=notesApi().save('biologia',null,{title:'Pesi di prova'},'Albero foglia seme.').file;
      notesReload();AppuntiVisuale.imposta(true);bancoForma('uno');bancoAssegna('A','appunti');noteOpen(f,NOTES);return f;})()`);
    await wait("AppuntiVisuale.attiva(NOTES)&&!!document.querySelector('#noteHost .zv-doc p')");
    A.equal(await c.val('noteHost(NOTES).dataset.fontAppunto'),'atkinson');
    A(await c.val(`document.querySelector(${q(font)}).nextElementSibling.matches('.note-peso')`));
    await scegliFont('barlow');
    await c.val("(()=>{const p=document.querySelector('#noteHost .zv-doc p');p.closest('.zv-doc').focus();getSelection().setBaseAndExtent(p.firstChild,0,p.firstChild,6);})()");
    await wait("getSelection().toString()==='Albero'");
    await sottolinea();
    await wait("document.querySelector('#noteHost .zv-doc u')?.textContent==='Albero'");
    await scegliPeso(300);
    await wait(`document.querySelector('#noteHost .zv-doc [data-zaino-peso="300"]')?.textContent==='Albero'`);
    const scritto = await c.val('NOTES.mde.value()');
    for (const id of ['atkinson','cormorant-garamond']) {
      await scegliFont(id);
      A.equal(await c.val('NOTES.mde.value()'),scritto);
      A.equal(L.parse(fs.readFileSync(path.join(L.dir(vault,'biologia'),file),'utf8')).body.trimEnd(),scritto.trimEnd());
    }
    A(await c.val("document.fonts.load('300 18px Cormorant Garamond').then(x=>x.length===1&&x[0].status==='loaded')"));
    await c.clicca('#noteHost .note-vista-markdown');
    await wait("!AppuntiVisuale.attiva(NOTES)&&document.querySelector('#noteHost .CodeMirror').offsetParent!==null");
    await c.val("(()=>{const cm=NOTES.mde.codemirror,x=cm.getLine(0).indexOf('foglia');cm.focus();cm.setSelection({line:0,ch:x},{line:0,ch:x+6});})()");
    await sottolinea();
    await wait("NOTES.mde.value().includes('<u>foglia</u>')");
    await scegliPeso(500);
    await wait(`NOTES.mde.value().includes('data-zaino-peso="500">foglia</span>')`);
    await c.clicca('#noteHost .note-viste [data-note-vista="scrittura"]');
    await wait(`AppuntiVisuale.attiva(NOTES)&&document.querySelector('#noteHost .zv-doc [data-zaino-peso="500"]')?.textContent==='foglia'`);
    await wait('!NOTES.dirty&&!NOTES.salvataggioInCorso');
    const salvato = L.parse(fs.readFileSync(path.join(L.dir(vault,'biologia'),file),'utf8'));
    A.equal(salvato.meta.font,'cormorant-garamond');
    A(salvato.body.includes('data-zaino-peso="300">Albero</span>'));
    A(salvato.body.includes('data-zaino-peso="500">foglia</span>'));
    await c.val(`noteMolla();noteOpen(${q(file)},NOTES)`);
    await wait("AppuntiVisuale.attiva(NOTES)&&document.querySelectorAll('#noteHost .zv-doc u').length===2");
    A.equal(await c.val(`document.querySelector('#noteHost .zv-doc [data-zaino-peso="300"]').textContent`),'Albero');
    A.deepEqual(await c.val(`(()=>{const t=document.createElement('template');t.innerHTML=renderNoteMd(NOTES.mde.value());
      return [...t.content.querySelectorAll('u [data-zaino-peso]')].map(e=>[e.textContent,e.style.fontWeight]);})()`),
      [['Albero','300'],['foglia','500']]);
    await c.val("(()=>{const p=document.querySelector('#noteHost .zv-doc p');p.closest('.zv-doc').focus();getSelection().selectAllChildren(p);})()");
    await wait(`document.querySelector(${q(campo)}).value==='misto'`);
    await scegliPeso('');
    await wait("!NOTES.mde.value().includes('data-zaino-peso=')&&document.querySelectorAll('#noteHost .zv-doc u').length===2");
    console.log('✓ APPUNTI: ⌘U e peso per parola in Scrittura visuale e Markdown, cambio di famiglia, salvataggio e riapertura');
  } finally {
    await c.val(`(()=>{AppuntiVisuale.imposta(false);noteMolla();localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);
    if(file)L.remove(vault,'biologia',file);
    c.ws()?.close();
  }
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
