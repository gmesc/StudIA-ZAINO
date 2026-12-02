'use strict';
const assert=require('node:assert/strict'),c=require('./cdp'),q=JSON.stringify;
const menu='.menu-bolla:popover-open';
const form='dialog[open] .dizionario-campi';
async function attendi(espressione){
 for(let i=0;i<120;i++){if(await c.val(espressione))return;await c.pausa(75);}
 throw Error('Attesa scaduta: '+espressione);
}
async function scegli(select,valore){
 await c.clicca(select);await c.clicca(menu+' [data-valore='+q(valore)+']');
}
(async()=>{
 await c.collega();const pronto="typeof LessicoPersonale==='object' && zainoAttivo()==='biologia'";
 await attendi(pronto);const vault=await c.val('vault.path');assert(vault.includes('studia-zaino-prova-'));
 await c.partiPulito();
 const prima=await c.val('({memoria:{...localStorage},banco:bancoStato(),file:NOTES.cur?.file})');
 let file;
 try{
  await c.val("localStorage.setItem('zaino.appunti.dizionario-personale.zainoprova','1');bancoForma('due-col');bancoAssegna('C','appunti')");
  const banco='.bsel[data-blocco=A]';
  await c.clicca(banco);
  const voci=await c.val("Object.fromEntries([...document.querySelectorAll('.menu-bolla:popover-open [data-valore]')].map(b=>[b.dataset.valore,b.textContent.trim()]))");
  for(const [id,testo] of Object.entries({appunti:'APPUNTI',presenta:'PRESENTAZIONE',fonte:'FONTI',mappa:'MAPPA',gobbo:'Gobbo',lim:'Lim',keyword:'Parole chiave',dizionario:'Dizionario'}))assert.equal(voci[id],testo);
  await c.clicca(menu+' [data-valore=dizionario]');
  await attendi("document.querySelector('#dizionarioLista').textContent.includes('zainoprovaLingua da assegnare')");
  await c.clicca('#dizionarioLista [aria-label="Modifica «zainoprova»"]');
  await c.fotoGesti('dizionario-modifica');
  await scegli(form+' select','it');
  const dati={termine:'ZainoVoce',singolare:'zainosing',plurale:'zainoplur',maschile:'zainomasc',femminile:'zainofemm',infinito:'zainoverbare'};
  await c.val(`(()=>{const f=document.querySelector('.dizionario-campi');for(const [k,v] of Object.entries(${q(dati)}))f.elements[k].value=v;})()`);
  await c.clicca('dialog[open] [aria-label="Salva termine"]');
  for(const parola of Object.values(dati))assert(await c.val('LessicoPersonale.parolaPersonale('+q(parola)+')'));
  assert(!await c.val("LessicoPersonale.parolaPersonale('zainoprova')"));
  await scegli('#dizionarioFiltro','en');assert.equal(await c.val("document.querySelector('#dizionarioLista').children.length"),0);
  await c.clicca('#dizionarioNuovo');
  assert.equal(await c.val("document.querySelector('.dizionario-campi [name=lingua]').value"),'en');
  await c.val("document.querySelector('.dizionario-campi [name=termine]').value='ZainoEnglish'");
  await c.clicca('dialog[open] [aria-label="Salva termine"]');
  await scegli('#dizionarioFiltro','it');
  assert.equal(await c.val("document.querySelector('#dizionarioLista strong').textContent"),'ZainoVoce');
  await c.invia('Page.reload');await c.pausa(700);await attendi(pronto);
  await attendi("document.querySelector('#dizionarioLista').textContent.includes('ZainoEnglish')");
  await c.fotoGesti('dizionario-banco');
  file=await c.val(`(()=>{const n=notesApi().save('biologia',null,{title:'Controllo del dizionario'},'ZainoVoce zainoplur conoscienza');notesReload();noteOpen(n.file,NOTES);return n.file;})()`);
  await c.clicca('#noteHost .note-vista-markdown');
  await c.clicca('#noteHost .note-lingua');await c.clicca('.note-dizionari-menu [data-lingua=it]');
  const segni="Array.from(document.querySelectorAll('#noteHost .CodeMirror-code .note-errore-ortografico'),e=>e.textContent)";
  await attendi(segni+".includes('conoscienza')");
  assert.deepEqual(await c.val(segni),['conoscienza']);
  await c.clicca('#dizionarioLista [aria-label="Rimuovi «ZainoVoce»"]');
  await c.clicca('dialog[open] [aria-label=Annulla]');
  assert(await c.val("LessicoPersonale.parolaPersonale('zainoplur')"));
  await c.clicca('#dizionarioLista [aria-label="Rimuovi «ZainoVoce»"]');
  await c.clicca('dialog[open] [aria-label=Rimuovi]');
  for(const parola of Object.values(dati))assert(!await c.val('LessicoPersonale.parolaPersonale('+q(parola)+')'));
  assert(await c.val("LessicoPersonale.parolaPersonale('ZainoEnglish')"));
  await attendi(segni+".includes('zainoplur') && "+segni+".includes('ZainoVoce')");
  console.log('Banco Dizionario: menu, dati precedenti, filtri, forme, creazione, riapertura, annullamento ed eliminazione.');
 }finally{
  if(file){await c.val('noteSvuota(NOTES)');require('../../lib/appunti').remove(vault,'biologia',file);}
  await c.val(`(()=>{localStorage.clear();for(const [k,v] of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();notesReload();if(${q(prima.file||'')})noteOpen(${q(prima.file||'')},NOTES);})()`);
  await c.invia('Page.reload');
 }
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>c.ws()?.close());
