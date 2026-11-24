'use strict';
// Riproduzione del file HTML su Electron con video, vault e profilo sintetici.
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const M=require('../App/assets/presentazioni/modello'),X=require('../lib/presentazioni-export');
const dati=require('./fixtures/presentazioni').video;
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-clip-player-'));
app.setPath('userData',path.join(tmp,'profilo'));
app.whenReady().then(async()=>{
 const {cartella}=await require('../bin/presenta-demo').genera(path.join(tmp,'export'));
 const sha256=createHash('sha256').update(dati).digest('hex');
 const asset={kind:'video',mimeType:'video/webm',size:dati.length,sha256,path:'assets/'+sha256+'.webm'};
 fs.writeFileSync(path.join(cartella,asset.path),dati);
 const win=new BrowserWindow({show:false,webPreferences:{backgroundThrottling:false,sandbox:true}});
 win.webContents.session.webRequest.onBeforeRequest((r,cb)=>cb({cancel:!r.url.startsWith('file:')}));
 const run=js=>win.webContents.executeJavaScript(js,true);
 const file=path.join(cartella,'clip.html');
 for(const mode of ['once','loop','bounce']){
  let d=M.crea('00000000-0000-4000-8000-000000000001','Sfondo video');
  const clip={start:.3,end:.8,rate:1.5,mode};
  d=M.applica(d,{tipo:'sfondoMedia',slideId:d.stacks[0].slides[0].id,assetId:'video',asset,backgroundMedia:{assetId:'video',fit:'cover',clip}});
  d=M.applica(d,{tipo:'sfondoTutte',slideId:d.stacks[0].slides[0].id});
  fs.writeFileSync(file,X.html(d).html);await win.loadFile(file);await run('PresentaPlayer.ready');
  const tempi=await run(`(async()=>{
   const m=document.querySelector('.presenta-sfondo-comune video');
   if(m.readyState<2)await new Promise(r=>m.addEventListener('loadeddata',r,{once:true}));
   await m.play();const t=[];
   for(let i=0;i<26;i++){await new Promise(r=>setTimeout(r,50));t.push(m.currentTime);}
   return {t,pausa:m.paused,velocita:m.playbackRate};
  })()`);
  assert.equal(tempi.velocita,clip.rate);
  assert(tempi.t.every(t=>t>=clip.start-.05&&t<clip.end+.12),'tratto '+mode);
  if(mode==='once')assert(tempi.pausa&&Math.abs(tempi.t.at(-1)-clip.end)<.12);
  if(mode==='loop')assert(tempi.t.some((t,i)=>i&&tempi.t[i-1]-t>.2));
  if(mode==='bounce')assert(tempi.t.some((t,i,a)=>i>1&&a[i-2]>a[i-1]+.01&&a[i-1]>t+.01));
 }
 console.log('✓ HTML locale: tratto, velocità, arresto, loop e andata e ritorno.');
 win.destroy();app.exit(0);
}).catch(e=>{console.error(e);app.exit(1);});
app.on('will-quit',()=>fs.rmSync(tmp,{recursive:true,force:true}));
