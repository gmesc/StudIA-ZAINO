'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),c=require('./cdp'),q=JSON.stringify;
async function wait(e){for(let i=0;i<150;i++){if(await c.val(e))return;await c.pausa(100);}throw Error('Attesa: '+e);}
(async()=>{await c.collega();await wait(`typeof MappaAspettoUI!=='undefined'&&zainoAttivo()==='biologia'`);const vault=await c.val('vault.path');A(vault.includes('studia-zaino-prova-'));await c.partiPulito();const prima=await c.val('({banco:bancoStato(),tema:document.documentElement.dataset.theme,memoria:{...localStorage}})');let file,altra;const marker=require('node:path').join(require('node:path').dirname(vault),'dati/dialogo-salvataggio.json'),dialogoPrima=fs.existsSync(marker)?fs.readFileSync(marker):null;
try{
 await c.val("localStorage.setItem('zaino.aspetto.font','zaino')");
 const origine=await c.val('performance.timeOrigin');await c.invia('Page.reload');await wait(`performance.timeOrigin!==${origine}&&typeof MappaAspettoUI!=='undefined'&&zainoAttivo()==='biologia'&&!document.getElementById('veloAvvio')`);
 A(await c.val(`document.fonts.check('700 14px "Atkinson Hyperlegible"')&&getComputedStyle(document.getElementById('zainoScegli')).fontFamily.includes('Atkinson')`));
 A(await c.val(`!document.querySelector('[data-tab="aspetto"], #aspettoFont')`));
 /* La preferenza del font dell'interfaccia non tocca gli appunti: il loro font è quello dell'APPUNTO
    (appunti/carattere.js). ⚠️ Prima qui si controllava «gli appunti non sono in Atkinson», perché i
    documenti stavano in Helvetica; dal 18 novembre 2026 l'utente ha scelto Atkinson Hyperlegible come
    font degli appunti senza scelta, e la prova guarda la cosa che conta: da dove viene il font. */
 A(await c.val(`(()=>{const cm=getComputedStyle(document.querySelector('#noteHost .CodeMirror')).fontFamily.replace(/["']/g,''),nota=AppuntiCarattere.famiglie(AppuntiCarattere.id(NOTES.cur)).split(',')[0].replace(/["']/g,'');return cm.startsWith(nota);})()`),'gli appunti hanno il font dell’appunto, non quello dell’interfaccia');
 file=await c.val(`(async()=>{const r=await mappeApi().salva('biologia',null,{titolo:'Aspetto della mappa',nodi:[{id:'a',testo:'La pianta',origine:'utente'},{id:'b',testo:'Foglie',origine:'utente'},{id:'c',testo:'Radici',origine:'utente'}],archi:[{da:'a',a:'b'},{da:'a',a:'c'}]});bancoForma('uno');bancoAssegna('A','mappa');MAPPA.registro='mie';await mappaApriMia(r.file);return r.file;})()`);
 await wait(`document.querySelector('.bhead .bdoc .tlab')?.textContent==='Aspetto della mappa'`);
 A(await c.val(`!!document.querySelector('.bhead #mAmbito')&&!document.querySelector('.mtoolbar #mAmbito')`));
 altra=await c.val(`(async()=>{const r=await mappeApi().salva('biologia',null,{titolo:'Seconda mappa',nodi:[{id:'x',testo:'Un nodo'}],archi:[]});await mappaCaricaElenco();mappaAmbiti();return r.file;})()`);
 for(const [documento,titolo] of [[altra,'Seconda mappa'],[file,'Aspetto della mappa']]){
  await c.val(`(()=>{const s=document.querySelector('.bhead #mAmbito');s.value=${q(documento)};s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
  await wait(`MAPPA.mia.file===${q(documento)}&&document.querySelector('.bhead .bdoc .tlab')?.textContent===${q(titolo)}`);
 }
 await wait(`document.querySelectorAll('#mappaSvg .mnodo').length===3`);
 await c.clicca('#mappaSvg .mnodo[data-id="b"] rect');await wait("MAPPA.sel==='b'");
 const x0=await c.val("MAPPA.res.pos.b.x");
 for(let passo=1;passo<=2;passo++){
  for(const type of ['keyDown','keyUp'])await c.invia('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
  A.equal(await c.val('mappaNodoSel().x'),x0+passo,'il nodo risponde alla freccia '+passo);
 }
 await c.val("mappaAnnulla();mappaAnnulla()");await c.val(`document.getElementById('mVista').click()`);A.equal(await c.val(`document.querySelector('[data-aspetto="raggio"]').value`),'0');await wait(`Array.from(document.querySelectorAll('.mappa-preset-campione img')).every(i=>i.complete&&i.naturalWidth>0)`);await c.clicca('[data-preset="leggibile"]');
 A.equal(await c.val('MAPPA.vista.aspetto.font'),'atkinson');A.equal(await c.val(`document.querySelector('#mappaSvg .mnodo rect').getAttribute('rx')`),'8');
 A(await c.val(`document.querySelector('#mappaSvg .mnodo text').getAttribute('font-family').includes('Atkinson')`));
 A.equal(await c.val(`MAPPA.vista.aspetto.carta`),'#fffbed');
 await c.val('mappaAnnulla()');A.equal(await c.val('MAPPA.vista.aspetto.preset'),'originale');A.equal(await c.val(`document.querySelector('[data-aspetto="raggio"]').value`),'0');await c.val('mappaRipeti()');A.equal(await c.val('MAPPA.vista.aspetto.preset'),'leggibile');
 await c.val(`(()=>{const s=document.querySelector('[data-aspetto="fusione"]');s.value='multiply';s.dispatchEvent(new Event('change'));})()`);
 A.equal(await c.val('MAPPA.vista.aspetto.fusione'),'multiply');A.equal(await c.val("getComputedStyle(document.querySelector('#mappaSvg .mzoom>g')).mixBlendMode"),'multiply');
 // Campiona il nesso su un foglio grigio con i nodi rosa e Moltiplica attivo.
 const bianchi=await c.val(`(async()=>{
  const res=MappaLayouts.run({nodi:[{id:'a'},{id:'b'}],archi:[{da:'a',a:'b',rel:'comprende'}]},{linee:'dritto'});
  const out=MappaDisegna.svg(res,{aspetto:{fusione:'multiply',sfondo:'pieno',carta:'#808080',nodo:'#ffaabb'}});
  const {x,y}=res.archi[0].meta;
  const img=new Image();img.src='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="60" viewBox="'+[x-40,y-10,80,20].join(' ')+'">'+out.markup+'</svg>');await img.decode();
  const canvas=document.createElement('canvas');canvas.width=240;canvas.height=60;
  const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);const dati=ctx.getImageData(0,0,240,60).data;
  let n=0;for(let i=0;i<dati.length;i+=4)if(dati[i]===255 && dati[i+1]===255 && dati[i+2]===255 && dati[i+3]===255)n++;
  return n;
 })()`);A(bianchi>100,'alone raster bianco anche con Moltiplica');
 await c.val('mappaAnnulla()');A.equal(await c.val('MAPPA.vista.aspetto.fusione'),'normal');await c.val('mappaRipeti()');A.equal(await c.val('MAPPA.vista.aspetto.fusione'),'multiply');
 // Il bianco della foto si fonde con il foglio grigio anche nello SVG di stampa.
 const fusione=await c.val(`(async()=>{const foto=document.createElement('canvas');foto.width=20;foto.height=20;const f=foto.getContext('2d');f.fillStyle='#ffffff';f.fillRect(0,0,20,20);const valori=[];
  for(const fusione of ['normal','multiply']){const res=MappaLayouts.run({nodi:[{id:'x',testo:'Foto',immagine:{id:'prova',w:100,h:100}}],archi:[]},{}),out=MappaDisegna.svg(res,{aspetto:{sfondo:'pieno',carta:'#808080',nodo:'#ffffff',fusione},srcImmagine:()=>foto.toDataURL()});
   const tmp=document.createElementNS('http://www.w3.org/2000/svg','svg');tmp.innerHTML=out.markup;const n=tmp.querySelector('.mnodo image'),vb=out.viewBox.split(' ').map(Number),svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+vb[2]+'" height="'+vb[3]+'" viewBox="'+out.viewBox+'">'+out.markup+'</svg>',i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(svg);await i.decode();const c=document.createElement('canvas');c.width=vb[2];c.height=vb[3];const ctx=c.getContext('2d');ctx.drawImage(i,0,0);valori.push(Array.from(ctx.getImageData(+n.getAttribute('x')+(+n.getAttribute('width'))/2-vb[0],+n.getAttribute('y')+(+n.getAttribute('height'))/2-vb[1],1,1).data));
  }return valori;})()`);A.deepEqual(fusione,[[255,255,255,255],[128,128,128,255]],'Multiply reale sul bianco delle immagini');
 await c.val(`(()=>{const s=document.querySelector('[data-aspetto="sfondo"]');s.value='linee';s.dispatchEvent(new Event('change'));})()`);A(await c.val(`document.querySelector('.mtela').style.backgroundImage.includes('data:image/svg')`));
 await c.val('mappaFlush()');const disco=require('../../lib/mappe').apri(vault,'biologia',file).mappa;A.equal(disco.vista.aspetto.sfondo,'linee');A.equal(disco.vista.aspetto.font,'atkinson');A.equal(disco.vista.aspetto.fusione,'multiply');
 await c.val(`MAPPA.mia.file='';mappaApriMia(${q(file)})`);await wait(`MAPPA.mia.file===${q(file)}`);A.equal(await c.val('MAPPA.vista.aspetto.sfondo'),'linee');
 A.equal(await c.val('MAPPA.vista.aspetto.fusione'),'multiply');const stampata=await c.val('foglioMappa().html');A(stampata.includes('mix-blend-mode:multiply'));A(stampata.includes('#fffbed'));A(stampata.includes('<pattern'));A(stampata.includes('Atkinson'));
 fs.writeFileSync('/private/tmp/zaino-mappe-aspetto.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 // Tutte le carte locali si caricano e restano ferme quando la camera cambia.
 for(const tipo of ['cotone','naturale','chiara']){
  await c.val(`(()=>{const s=document.querySelector('[data-aspetto="sfondo"]');s.value='carta-${tipo}';s.dispatchEvent(new Event('change'));})()`);
  A(await c.val(`(async()=>{const i=new Image();i.src=new URL('assets/presentazioni/carte/${tipo}.png',document.baseURI);await i.decode();return i.naturalWidth>0;})()`));
 }
 const fondo=await c.val(`document.querySelector('.mtela').style.cssText`);
 await c.val(`closePops();MAPPA.z={k:1.2,x:25,y:15};mappaApplicaZoom()`);
 A.equal(await c.val(`document.querySelector('.mtela').style.cssText`),fondo);A.equal(await c.val(`document.querySelector('#mappaSvg .msfondo')`),null);
 const trasformazione=await c.val(`document.querySelector('#mappaSvg .mzoom').getAttribute('transform')`);
 const punto=await c.val(`(()=>{const r=document.getElementById('mappaSvg').getBoundingClientRect();return{x:r.left+40,y:r.top+40};})()`);
 await c.invia('Input.dispatchMouseEvent',{type:'mouseWheel',...punto,deltaX:0,deltaY:-120});await c.pausa(120);
 A.notEqual(await c.val(`document.querySelector('#mappaSvg .mzoom').getAttribute('transform')`),trasformazione);A.equal(await c.val(`document.querySelector('.mtela').style.cssText`),fondo);
 await c.val('mappaFlush()');A.equal(require('../../lib/mappe').apri(vault,'biologia',file).mappa.vista.aspetto.sfondo,'carta-chiara');
 await c.val(`MAPPA.mia.file='';mappaApriMia(${q(file)})`);await wait(`MAPPA.mia.file===${q(file)}`);A.equal(await c.val('MAPPA.vista.aspetto.sfondo'),'carta-chiara');
 A((await c.val('foglioMappa().html')).includes('carte/chiara.png'));
 const path=require('node:path'),uscita=fs.mkdtempSync(path.join(path.dirname(vault),'aspetto-')),destinazione=path.join(uscita,'carta.pdf');
 fs.writeFileSync(marker,JSON.stringify({filePath:destinazione}));const pdf=await c.val(`salvaPdf('mappa')`);A.equal(pdf,destinazione);A(fs.statSync(pdf).size>10000);
 // Campionamento raster del profilo SVG: gli angoli esterni sono trasparenti,
 // il fondo resta visibile dentro il bordo, nei due orientamenti.
 for(const orient of ['td','lr'])for(const raggio of [8,24])for(const immagine of [null,{id:'prova',w:1200,h:800},{id:'prova',w:300,h:1600},{id:'prova',w:1200,h:50}])for(const selezionato of [false,true]){
  const pixel=await c.val(`(async()=>{
   const a={...MAPPA.vista.aspetto,raggio:${raggio}},res=MappaLayouts.run({nodi:[{id:'x',testo:'Nodo',origine:'utente',immagine:${q(immagine)}}],archi:[]},{orient:'${orient}'});
   const foto=document.createElement('canvas');foto.width=100;foto.height=100;foto.getContext('2d').fillStyle='#ffffff';foto.getContext('2d').fillRect(0,0,100,100);
   const out=MappaDisegna.svg(res,{aspetto:a,sfondo:false,srcImmagine:()=>foto.toDataURL(),evidenzia:${selezionato?q('x'):'null'}}),tmp=document.createElementNS('http://www.w3.org/2000/svg','svg');tmp.innerHTML=out.markup;
   const nodo=tmp.querySelector('.mnodo'),rect=nodo.querySelector('rect');if(nodo.querySelector('.mbarra'))throw Error('Barra obsoleta ancora presente');
   const x=+rect.getAttribute('x'),y=+rect.getAttribute('y'),w=+rect.getAttribute('width'),h=+rect.getAttribute('height');
   const svg='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w*4+'" height="'+h*4+'" viewBox="'+[x,y,w,h].join(' ')+'">'+out.markup+'</svg>';
   const i=new Image();i.src='data:image/svg+xml,'+encodeURIComponent(svg);await i.decode();const c=document.createElement('canvas');c.width=w*4;c.height=h*4;const ctx=c.getContext('2d');ctx.drawImage(i,0,0);
   const p=(x,y)=>Array.from(ctx.getImageData(Math.floor(x*4),Math.floor(y*4),1,1).data);
   const bordo=nodo.querySelector('.mbordo'),colore=bordo?.getAttribute('stroke');
   if(nodo.querySelector('[stroke-dasharray]'))throw Error('Bordo del nodo tratteggiato');
   // Campiona il centro della verticale che si sovrappone alla foto.
   const imm=nodo.querySelector('image');
   const yBordo=imm?Math.max(.5,(Math.min(+imm.getAttribute('height'),h-Math.min(${raggio},h/2))-.5)/2):h/2;
   if(${!!immagine}&&${raggio}===24&&!${selezionato})window.__campioneBordo=c.toDataURL();
   return {bordo:p(w-.5,yBordo),colore:colore?.match(/[a-f0-9]{2}/gi)?.map(v=>parseInt(v,16)),angolo:p(.5,.5),altoDestro:p(w-.5,.5),bassoDestro:p(w-.5,h-.5),opposto:${!immagine&&orient==='td'}?p(w-.5,.5):p(.5,h-.5),centro:${!immagine&&orient==='td'}?p(w/2,3):p(3,h/2)};
  })()`);
  const caso=JSON.stringify({orient,raggio,immagine,selezionato});A.equal(pixel.angolo[3],immagine?255:0,caso);A.equal(pixel.altoDestro[3],immagine?255:0,caso);A.equal(pixel.bassoDestro[3],0,caso);A.equal(pixel.opposto[3],0,caso);A.equal(pixel.centro[3],255,caso);if(immagine)A.deepEqual(pixel.bordo.slice(0,3),pixel.colore,'Cornice sopra la foto: '+caso);
 }
 fs.writeFileSync('/private/tmp/zaino-nodo-immagine-bordo.png',Buffer.from((await c.val('window.__campioneBordo')).split(',')[1],'base64'));
 await c.val(`MAPPA.z={k:1,x:0,y:0};mappaApplicaZoom();document.getElementById('mVista').click()`);
 fs.writeFileSync(path.join(uscita,'carta.png'),Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));
 await c.val(`(()=>{const s=document.querySelector('[data-aspetto="sfondo"]');s.value='pieno';s.dispatchEvent(new Event('change'));})()`);A.equal(await c.val(`document.querySelector('.mtela').style.backgroundImage`),'none');
 await c.invia('Emulation.setDeviceMetricsOverride',{width:800,height:800,deviceScaleFactor:1,mobile:false});await c.val(`document.documentElement.dataset.theme='scuro';mappaRidisegna();closePops();document.getElementById('mVista').click()`);await c.pausa(150);const r=await c.val(`document.getElementById('mappaPop').getBoundingClientRect().toJSON()`);A(r.x>=0&&r.right<=801&&r.bottom<=801);A(await c.val(`getComputedStyle(document.querySelector('#mappaPop [data-aspetto=font]')).fontFamily.includes('Atkinson')`));fs.writeFileSync('/private/tmp/zaino-aspetto-stretto-scuro.png',Buffer.from((await c.invia('Page.captureScreenshot',{format:'png'})).result.data,'base64'));await c.invia('Emulation.clearDeviceMetricsOverride');
 console.log('✓ Aspetto UI e MAPPE: font locale, preset via mouse, nodi, sfondo, Undo/Redo, salvataggio/riapertura e stampa');
}finally{if(dialogoPrima)fs.writeFileSync(marker,dialogoPrima);else fs.rmSync(marker,{force:true});await c.invia('Emulation.clearDeviceMetricsOverride');await c.val(`(async()=>{closePops();document.documentElement.dataset.theme=${q(prima.tema)};await mappaFlush();bancoTogli('mappa');document.getElementById('settingsModal').hidden=true;localStorage.clear();for(const[k,v]of Object.entries(${q(prima.memoria)}))localStorage.setItem(k,v);BANCO.stato=${q(prima.banco)};bancoDisegna();})()`);for(const f of [file,altra].filter(Boolean))require('../../lib/mappe').rimuovi(vault,'biologia',f);if(file){await c.val(`MAPPA.mia.file='';MAPPA.mia.grafo=null;MAPPA.pila=null;mappaCaricaElenco()`);}}
c.ws().close();})().catch(e=>{console.error(e);c.ws()?.close();process.exitCode=1;});
