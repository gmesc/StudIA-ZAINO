'use strict';
/* PRESENTA: una presentazione che non si apre non svuota più l'elenco dello zaino (cancelletto del 18 novembre 2026).
   Nello zaino di prova: una buona, un JSON rotto, una creata da una ZAINO più nuova, un note.txt. La buona si apre come
   sempre; sotto, nella barra laterale (la riga d'avviso .zs-vuoto.zs-no col triangolo) e in fondo alla tendina
   «Apri una presentazione…» (gruppo «Non si aprono», voci spente), una riga per ciascuna con la ragione. I file restano
   com'erano. Foto nei due temi in /private/tmp/zaino-presenta-elenco-*.png. */
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),c=require('./cdp'),q=JSON.stringify;
async function wait(e,che){for(let i=0;i<150;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+(che||e));}
async function foto(nome,sel){const r=await c.val(`(()=>{const r=document.querySelector(${q(sel)}).getBoundingClientRect();return {x:Math.max(0,r.x-8),y:Math.max(0,r.y-8),width:r.width+16,height:r.height+16,scale:2};})()`);const f=await c.invia('Page.captureScreenshot',{format:'png',clip:r});fs.writeFileSync('/private/tmp/zaino-presenta-elenco-'+nome+'.png',Buffer.from(f.result.data,'base64'));}
(async()=>{
 await c.collega();await wait("!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'");await c.partiPulito();
 const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'),'solo sullo zaino di prova: '+vault);
 const prima=await c.val(`({banco:bancoStato(),attivo:BANCO.attivo,tema:document.documentElement.dataset.theme||'',memoria:{...localStorage}})`);
 const P=require('../../lib/presentazioni'),dir=path.join(vault,'Zaini/biologia/PRESENTAZIONI'),rotta='bbbbbbbb-0000-4000-8000-000000000001',futura='bbbbbbbb-0000-4000-8000-000000000002';let buona;
 try{
  buona=await P.crea(vault,'biologia','Lezione buona');
  const scrivi=(id,testo)=>{fs.mkdirSync(path.join(dir,id));fs.writeFileSync(path.join(dir,id,'presentazione.json'),testo);};
  scrivi(rotta,'{"schemaVersion":1,"title":"Rot');scrivi(futura,JSON.stringify({...P.leggi(vault,'biologia',buona.id),id:futura,title:'Dal futuro',schemaVersion:99},null,2));
  fs.writeFileSync(path.join(dir,'note.txt'),'scritto in Obsidian');
  const fotografia=()=>JSON.stringify(fs.readdirSync(dir,{recursive:true}).sort().map(f=>{const p=path.join(dir,f);return [f,fs.statSync(p).isFile()?fs.readFileSync(p,'utf8'):'cartella'];}));const disco=fotografia();
  await c.val("bancoForma('uno');bancoAssegna('A','presenta')");await wait("!!document.querySelector('#presentaPane [aria-label=PRESENTAZIONE]')");
  await c.val(`ZainoPresenta.apri(${q(buona.id)})`);await wait(`ZainoPresenta.documento?.id===${q(buona.id)}`,'la buona si apre');
  await wait("document.querySelectorAll('#zs-presenta [data-non-si-apre]').length===3",'tre righe nella barra laterale');
  const barra=await c.val(`(()=>{const s=document.getElementById('zs-presenta');return {voci:[...s.querySelectorAll('.zs-item > button[data-materiale]')].map(b=>b.title),righe:[...s.querySelectorAll('[data-non-si-apre]')].map(r=>r.textContent.trim()),icone:[...s.querySelectorAll('[data-non-si-apre] svg')].map(i=>i.dataset.icona),classi:[...new Set([...s.querySelectorAll('[data-non-si-apre]')].map(r=>r.className))],dopo:[...s.children].findIndex(e=>e.matches('[data-non-si-apre]'))>[...s.children].findIndex(e=>e.tagName==='UL')};})()`);
  A.deepEqual(barra.voci,['Lezione buona'],'le altre nella lista come sempre');
  A.deepEqual(barra.righe,['Non si apre: '+rotta+' — file illeggibile','Non si apre: “Dal futuro” — creata da una ZAINO più nuova','Non è una presentazione: note.txt']);
  A.deepEqual(barra.icone,['triangle-alert','triangle-alert','triangle-alert']);A.deepEqual(barra.classi,['zs-vuoto zs-no'],'la riga d’avviso che la barra laterale ha già');A(barra.dopo,'le righe stanno sotto la lista');
  const tendina=await c.val(`(()=>{const s=document.getElementById('presentaDocumenti'),g=s.querySelector('optgroup');return {voci:[...s.options].filter(o=>!o.disabled).map(o=>o.textContent),gruppo:g?.label,spente:[...(g?.children||[])].map(o=>o.disabled+' '+o.textContent)};})()`);
  A.deepEqual(tendina.voci,['Apri una presentazione…','Lezione buona']);A.equal(tendina.gruppo,'Non si aprono');A.deepEqual(tendina.spente,barra.righe.map(r=>'true '+r),'in fondo alla tendina, spente, con la stessa frase');
  for(const tema of ['chiaro','scuro']){
   await c.val(`document.documentElement.dataset.theme=${q(tema)}`);await c.pausa(200);await foto(tema+'-barra','#zs-presenta');
   await c.clicca('#presentaDocumenti');await wait("!!document.querySelector('.zaino-menu-bolla:popover-open, [popover]:popover-open')",'la bolla della tendina');await c.pausa(200);
   const bolla=await c.val(`(()=>{const b=document.querySelector('[popover]:popover-open');return {testa:b.querySelector('.ctx-head')?.textContent,spente:b.querySelectorAll('[aria-disabled=true]').length};})()`);
   A.deepEqual(bolla,{testa:'Non si aprono',spente:3},'nella bolla: la testatina del gruppo e le tre voci spente');
   await foto(tema+'-tendina','[popover]:popover-open');
   await c.invia('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await c.invia('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await wait("!document.querySelector('[popover]:popover-open')");
  }
  A.equal(fotografia(),disco,'i file che non si aprono restano com’erano');
  console.log('✓ PRESENTA: un file che non si apre non svuota l’elenco; la buona si apre e sotto, in barra laterale e in fondo alla tendina, una riga per ciascuna con la ragione; nessun file toccato');
 }finally{
  await c.val(`(async()=>{document.querySelectorAll('[popover]:popover-open').forEach(p=>{try{p.hidePopover();}catch(e){}});try{await ZainoPresenta.flush();}catch(e){}try{ZainoPresenta.chiudi();}catch(e){}
   if(${q(prima.tema)})document.documentElement.dataset.theme=${q(prima.tema)};else delete document.documentElement.dataset.theme;
   localStorage.clear();for(const [k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};BANCO.attivo=${q(prima.attivo)};bancoDisegna();return true;})()`).catch(e=>console.log('⚠️ ripristino: '+e.message));
  for(const f of [rotta,futura,'note.txt'])fs.rmSync(path.join(dir,f),{recursive:true,force:true});
  if(buona)fs.rmSync(P.directory(vault,'biologia',buona.id),{recursive:true,force:true});// zaino di prova: si toglie dal disco, senza passare dal Cestino
  const avvio=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait(`performance.timeOrigin!==${avvio}&&!!window.ZainoPresenta&&typeof zainoAttivo==='function'&&zainoAttivo()==='biologia'`,'l’app ricaricata');
 }
 c.ws().close();
})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
