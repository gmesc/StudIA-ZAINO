'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const { createRequire } = require('node:module');
const { EventEmitter } = require('node:events');
const { avvia } = require('../lib/istanza-unica');

async function prova() {
  const main = require.resolve('../main'), carica = createRequire(main);
  const profilo = path.join(os.tmpdir(),'profilo-fittizio'), chiamate = [];
  const app = {
    commandLine:{ hasSwitch:s => s === 'user-data-dir' },
    setName(){}, getPath(){ throw Error('La seconda istanza ha tentato di accedere ai dati.'); },
    requestSingleInstanceLock(){ chiamate.push('lock'); return false; },
    quit(){ chiamate.push('uscita'); }
  };
  // Il vero ingresso di ZAINO deve fermarsi prima dei servizi e delle finestre.
  const ingresso = vm.compileFunction(fs.readFileSync(main,'utf8'),['require','__dirname']);
  ingresso(m => m === 'electron' ? {app} : carica(m),path.dirname(main));
  assert.deepEqual(chiamate,['lock','uscita']);
  app.commandLine.hasSwitch = () => false;
  app.getPath = nome => { assert.equal(nome,'appData'); return profilo; };
  app.setPath = (nome,dir) => { assert.equal(nome,'userData'); assert.equal(dir,path.join(profilo,'studia-zaino')); chiamate.push('profilo'); };
  ingresso(m => m === 'electron' ? {app} : carica(m),path.dirname(main));
  assert.deepEqual(chiamate.slice(2),['profilo','lock','uscita']);

  let pronta, crea = 0, distrutta = false, minimizzata = true;
  const prima = Object.assign(new EventEmitter(),{
    requestSingleInstanceLock:() => true, whenReady:() => new Promise(r => { pronta=r; })
  });
  const eventi = [], banco = {isDestroyed:() => distrutta,isMinimized:() => minimizzata,
    restore:() => { minimizzata=false;eventi.push('ripristina'); },show:() => eventi.push('mostra'),focus:() => eventi.push('fuoco')};
  assert(avvia(prima, () => banco, () => { crea++;distrutta=false;return banco; }));
  prima.emit('second-instance');assert.deepEqual(eventi,[]);
  pronta();await Promise.resolve();
  assert.deepEqual(eventi,['ripristina','mostra','fuoco']);assert.equal(crea,0);
  distrutta=true;prima.emit('second-instance');pronta();await Promise.resolve();
  assert.equal(crea,1);assert.deepEqual(eventi.slice(3),['mostra','fuoco']);
  console.log('✓ Secondo avvio fermato prima dei servizi, profilo normale e dedicato, banco ripristinato o ricreato.');
}
prova().catch(e => { console.error(e);process.exitCode=1; });
