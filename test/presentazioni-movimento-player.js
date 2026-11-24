'use strict';
// Misura i fotogrammi di due stati creati dall’editor, nel player del banco e nell’HTML offline.
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const M=require('../App/assets/presentazioni/modello'),X=require('../lib/presentazioni-export');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-movimento-'));
app.setPath('userData',path.join(tmp,'profilo'));
const scadenza=setTimeout(()=>{console.error('Tempo scaduto nel player di prova');app.exit(1);},30000);
app.whenReady().then(async()=>{
 const {cartella}=await require('../bin/presenta-demo').genera(path.join(tmp,'export'));
 let d=M.crea('00000000-0000-4000-8000-000000000001','Movimento');
 const prima=d.stacks[0].slides[0].id,box={x:8,y:12,width:25,height:20};
 d=M.applica(d,{tipo:'inserisciBlocco',slideId:prima,block:{type:'text',slot:'body',markdown:'Foglia',style:{box,color:'#c32846'}}});
 d=M.applica(d,{tipo:'statoSuccessivo',slideId:prima,direzione:'sotto'});
 const seconda=d.stacks[0].slides[1];
 d=M.applica(d,{tipo:'posizionaBlocchi',slideId:seconda.id,boxes:seconda.blocks.map(b=>({id:b.id,box:{...box,x:62,y:66}}))});
 const file=path.join(cartella,'movimento.html');fs.writeFileSync(file,X.html(d).html);
 const win=new BrowserWindow({show:false,width:1000,height:650,webPreferences:{backgroundThrottling:false,sandbox:true}});
 win.webContents.session.webRequest.onBeforeRequest((r,cb)=>cb({cancel:!r.url.startsWith('file:')}));
 const run=js=>win.webContents.executeJavaScript(js,true);
 async function verificaMovimento(comando){
  if(await run("matchMedia('(prefers-reduced-motion: reduce)').matches"))return;
  for(const v of [1,0]){
   const dati=await run(`(async()=>{
    const misura=()=>{
     const b=document.querySelector('section.present>.presenta-slide>.presenta-blocco[data-type=text]');
     const range=new Range();range.selectNodeContents(b.querySelector('.presenta-contenuto'));
     const testo=range.getBoundingClientRect(),box=b.getBoundingClientRect();
     return {x:testo.left,y:testo.top,visibile:testo.left>=box.left-1&&testo.right<=box.right+1&&testo.top>=box.top-1&&testo.bottom<=box.bottom+1};
    };
    const origine=misura(),campioni=[];
    ${comando(v)}
    const inizio=performance.now();
    while(performance.now()-inizio<800){await new Promise(requestAnimationFrame);campioni.push(misura());}
    return {origine,campioni};
   })()`);
   const {origine,campioni}=dati,fine=campioni.at(-1),dx=fine.x-origine.x,dy=fine.y-origine.y;
   assert(Math.abs(dx)>100&&Math.abs(dy)>80,JSON.stringify({origine,fine}));
   const fuori=campioni.filter(p=>!p.visibile).length;
   assert.equal(fuori,0,'testo fuori dal suo riquadro in '+fuori+' campioni verso lo stato '+v);
   const avanti=campioni.map(p=>(p.x-origine.x)/dx);
   assert(avanti.some(t=>t>.15&&t<.85),'posizioni intermedie presenti');
   assert(avanti.every((t,i)=>t>=-.02&&t<=1.02&&(!i||t>=avanti[i-1]-.02)),'moto continuo tra i due estremi');
  }
  for(const v of [1,0]){
   const zona=await run(`(async()=>{
    ${comando(v)}
    for(let i=0;i<80;i++){
     await new Promise(requestAnimationFrame);
     const b=document.querySelector('section.present>.presenta-slide>[data-type=text]');
     const animazione=b.getAnimations().find(a=>a.transitionProperty==='transform');
     if(!animazione)continue;
     const progresso=animazione.effect.getComputedTiming().progress;
     if(progresso<.35||progresso>.65)continue;
     animazione.pause();await animazione.ready;
     const r=b.getBoundingClientRect();
     return {x:Math.ceil(r.x),y:Math.ceil(r.y),width:Math.floor(r.width),height:Math.floor(r.height)};
    }
    throw Error('Il testo non attraversa il centro della traiettoria');
   })()`);
   const foto=await win.webContents.capturePage(zona),pixel=foto.toBitmap();
   let inchiostro=0;
   for(let i=0;i<pixel.length;i+=4)if(pixel[i+2]>175&&pixel[i+2]<215&&pixel[i+1]<65&&pixel[i]>50&&pixel[i]<90)inchiostro++;
   assert(inchiostro>20,'il testo deve essere dipinto a metà percorso');
   await run(`Promise.all(document.getAnimations().filter(a=>a.playState==='paused').map(a=>{a.play();return a.finished}))`);
  }

 }
 await win.loadFile(file);await run('PresentaPlayer.ready');
 await verificaMovimento(v=>`PresentaPlayer.comando({azione:${v?"'avanti'":"'indietro'"}});`);
 await win.loadFile(path.join(__dirname,'../App/presentazioni-player/index.html'));
 const documento=require('../App/assets/presentazioni/reveal-adapter').compila(d);
 await run(`(async()=>{
  window.postMessage({tipo:'quadro',presenta:'stati-test',provaAnimazioni:true,documento:${JSON.stringify(documento)}},'*');
  for(let i=0;i<200;i++){
   if(document.querySelector('.reveal').dataset.pronto==='true')return;
   await new Promise(r=>setTimeout(r,20));
  }
  throw Error('Il player del banco non è pronto');
 })()`);
 // Le anteprime già aperte possono avere l’identità sul contenuto, come nelle viste precedenti.
 await run("for(const b of document.querySelectorAll('.presenta-blocco[data-id]')){b.querySelector('.presenta-contenuto').dataset.id=b.dataset.id;delete b.dataset.id;}");
 await verificaMovimento(v=>`window.postMessage({tipo:'passoAnimazione',presenta:'stati-test',indietro:${!v}},'*');`);
 const orizzontale=M.copia(d);
 orizzontale.stacks.push({id:crypto.randomUUID(),slides:orizzontale.stacks[0].slides.splice(1)});
 fs.writeFileSync(file,X.html(orizzontale).html);await win.loadFile(file);await run('PresentaPlayer.ready');
 await verificaMovimento(v=>`PresentaPlayer.comando({azione:${v?"'avanti'":"'indietro'"}});`);
 const dissolvenza=M.applica(d,{tipo:'transizioneStati',slideId:prima,modo:'fade'});
 assert.equal(dissolvenza.schemaVersion,8);
 assert(require('../lib/validate').validatePresentazione(dissolvenza).ok);
 assert(M.pubblica(dissolvenza).stacks[0].slides.every(s=>s.autoAnimate.transition==='fade'));
 assert.deepEqual(M.applica(dissolvenza,{tipo:'transizioneStati',slideId:seconda.id,modo:'move'}),d);
 fs.writeFileSync(file,X.html(dissolvenza).html);await win.loadFile(file);await run('PresentaPlayer.ready');
 if(!await run("matchMedia('(prefers-reduced-motion: reduce)').matches")){
  assert(await run(`(async()=>{PresentaPlayer.comando({azione:'avanti'});for(let i=0;i<80;i++){await new Promise(requestAnimationFrame);
   const e=document.querySelector('section.present>.presenta-slide[data-auto-animate-target^="unmatched"]');
   if(e&&+getComputedStyle(e).opacity>.05&&+getComputedStyle(e).opacity<.95)return true;
  }return false})()`),'dissolvenza visibile nel player');
 }

 d.settings.reducedMotion=true;fs.writeFileSync(file,X.html(d).html);await win.loadFile(file);await run('PresentaPlayer.ready');
 await run("PresentaPlayer.comando({azione:'vai',h:0,v:1,fragmentIndex:-1});new Promise(requestAnimationFrame)");
 assert.equal(await run("document.querySelectorAll('section.present [data-auto-animate-target]').length"),0);
 win.destroy();console.log('✓ Testo nel riquadro e traiettoria progressiva tra due stati, avanti e indietro.');app.exit(0);
}).catch(e=>{console.error(e);app.exit(1);});
app.on('will-quit',()=>{clearTimeout(scadenza);fs.rmSync(tmp,{recursive:true,force:true});});
