'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {execFileSync} = require('node:child_process');
const M = require('../App/assets/presentazioni/modello'), P = require('../lib/presentazioni');
const R = require('../lib/presentazioni-risorse'), F = require('./fixtures/presentazioni');
const pk = require('../lib/pacchetto'), {scrivi} = require('../lib/pacchetto-scrittura');

async function prova() {
  const handlers = {}, frame = {url:'file:///finestra-di-prova'};
  const webContents = {mainFrame:frame}, win = {isDestroyed:()=>false,webContents};
  const ipcMain = {handle:(canale,fn)=>{handlers[canale]=fn;},on(){}};
  let accessi = 0;
  require('../lib/sicurezza-app').registra({ipcMain,finestra:()=>win,appFile:frame.url,
    contesto:()=>{accessi++;throw Error('La prova non deve aprire il profilo.');}});
  ipcMain.handle('course:export',()=>{throw Error('Il gestore non deve partire.');});
  for (const id of ['MCT','mct','Ct','LOH','Flow','FLOW']) {
    const r = await handlers['course:export']({sender:webContents,senderFrame:frame},{corso:id});
    assert.match(r.error,/zaino è protetto/);
    assert.throws(()=>pk.comandoEsporta(id,'nessun-file.zip',{}),/zaino è protetto/);
    await assert.rejects(scrivi(null,id,null,true),/zaino è protetto/);
  }
  assert.equal(accessi,0);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(),'zaino-pacchetto-fittizio-'));
  try {
    const z = require('../lib/zaini').crea(tmp,'Laboratorio').id;
    const radice=path.join(tmp,'Zaini'), dir=path.join(radice,z);
    fs.writeFileSync(path.join(dir,'_corso.md'),'# Laboratorio fittizio');
    let d=await P.crea(tmp,z,'Solo la slide salvata');
    const slideId=d.stacks[0].slides[0].id;
    async function aggiungi(doc,nome,bytes) {
      const file=path.join(tmp,nome);fs.writeFileSync(file,bytes);
      const imp=await R.importaFile(tmp,z,d.id,file,d.revision);
      return M.applica(doc,{tipo:'inserisciBlocco',slideId,...imp});
    }
    d=await aggiungi(d,'condivisa.png',F.png);
    d=await P.salva(tmp,z,d,d.revision);
    const bozza=await aggiungi(d,'solo-bozza.gif',F.gif);
    await P.bozza(tmp,z,bozza,d.revision);
    const nellaSlide=d.assets[M.risorseUsate(d)[0]].path;
    const inBozza=bozza.assets[M.risorseUsate(bozza)[1]].path;
    const percorso=z+'/PRESENTAZIONI/'+path.basename(P.directory(tmp,z,d.id))+'/';
    const destinazione=path.join(tmp,'laboratorio.zip');
    await scrivi(radice,z,destinazione,true);
    const indice=()=>execFileSync('unzip',['-Z1',destinazione],{encoding:'utf8'}).split('\n');
    assert.deepEqual(indice().filter(n=>n.includes('/assets/')&&!n.endsWith('/')),[percorso+nellaSlide]);
    assert.deepEqual(execFileSync('unzip',['-p',destinazione,percorso+nellaSlide]),F.png);
    assert(!indice().some(n=>n.includes('_bozza')));
    assert.deepEqual(fs.readFileSync(path.join(P.directory(tmp,z,d.id),inBozza)),F.gif);
    assert.deepEqual(P.recupera(tmp,z,d.id).documento,bozza);
    const prima=fs.readFileSync(destinazione);
    fs.writeFileSync(path.join(P.directory(tmp,z,d.id),nellaSlide),'modificata');
    await assert.rejects(scrivi(radice,z,destinazione,true),/media salvato/);
    assert.deepEqual(fs.readFileSync(destinazione),prima,'il pacchetto precedente resta integro');
    await scrivi(radice,z,destinazione,false);
    assert(!indice().some(n=>n.startsWith(z+'/PRESENTAZIONI/')));
  } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
}
module.exports=prova;
if(require.main===module)prova().then(()=>console.log('Pacchetto: identità protette prima del vault, media salvati nello ZIP e bozze solo locali.')).catch(e=>{console.error(e);process.exitCode=1;});
