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
 d=M.applica(d,{tipo:'inserisciBlocco',slideId:prima,block:{type:'text',slot:'body',markdown:'Foglia',style:{box}}});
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
 }
 await win.loadFile(file);await run('PresentaPlayer.ready');
 await verificaMovimento(v=>`PresentaPlayer.comando({azione:'vai',h:0,v:${v},fragmentIndex:-1});`);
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
 await verificaMovimento(v=>`window.postMessage({tipo:'vai',presenta:'stati-test',posizione:{h:0,v:${v},fragmentIndex:-1}},'*');`);
 d.settings.reducedMotion=true;fs.writeFileSync(file,X.html(d).html);await win.loadFile(file);await run('PresentaPlayer.ready');
 await run("PresentaPlayer.comando({azione:'vai',h:0,v:1,fragmentIndex:-1});new Promise(requestAnimationFrame)");
 assert.equal(await run("document.querySelectorAll('section.present [data-auto-animate-target]').length"),0);
 win.destroy();console.log('✓ Testo nel riquadro e traiettoria progressiva tra due stati, avanti e indietro.');app.exit(0);
}).catch(e=>{console.error(e);app.exit(1);});
app.on('will-quit',()=>{clearTimeout(scadenza);fs.rmSync(tmp,{recursive:true,force:true});});
