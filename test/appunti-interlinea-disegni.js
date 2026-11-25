'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF1cAAAAASUVORK5CYII=';
const zaino = 'ottica';
const nota = 'Lenti.md';
const creaTesto = (id, testo, y, lineHeight) => ({
  id, testo, tipo: 'testo', pagina: 1, punti: [[20,y],[20,y]],
  colore: '#105040', spessore: 2, opacita: 1, fontSize: 16, fontUi: 'zaino',
  ...(lineHeight === undefined ? {} : {lineHeight})
});
const testoIntatto = creaTesto('prima', 'Prima riga\nSeconda riga', 300, 1.6);

// Stessa struttura di AnnotazioniUI.svg(). Il renderer 1.5 usa dy al posto di y.
function disegno(segni, storico = false) {
  const gruppi = segni.map(s => {
    const passo = s.fontSize * (storico ? 1.2 : s.lineHeight ?? 1.2);
    const righe = s.testo.split('\n').map((text, i) => ({
      tag: 'tspan', attrs: {x:'0', [storico ? 'dy' : 'y']: String(storico && i ? passo : i*passo)},
      text, children: []
    }));
    const testo = {tag:'text', attrs:{transform:'translate('+s.punti[0].join(' ')+') scale(1 -1)',
      'font-size':String(s.fontSize),fill:s.colore}, children:righe};
    return {tag:'g',attrs:{opacity:'1'},children:[testo]};
  });
  const foglio = {tag:'g',attrs:{transform:'matrix(1 0 0 -1 0 420)'},children:gruppi};
  return {png, annotazioni:{versione:1,larghezza:800,altezza:420,segni},
    vettore:{drawing:{viewBox:'0 0 800 420',scene:[],nodes:[foglio]},fonts:[]}};
}

function prova(fase, vault) {
  const storico = fase.startsWith('modifica15');
  const creaPreesistente = fase === 'crea-preesistente';
  const da = storico ? process.env.ZAINO_APPUNTI_LETTORE_15 :
    creaPreesistente ? process.env.ZAINO_APPUNTI_LETTORE_PRECEDENTE : '';
  const radice = da || path.resolve(__dirname,'..');
  const sync = require(path.join(radice,'lib/vault-sincrono'));
  const disco = require(path.join(radice,'lib/permessi-disco'));
  const sicurezza = require(path.join(radice,'lib/sicurezza-app'));
  const note = require('../lib/appunti');
  const figure = require('../App/assets/appunti/figure');
  const percorso = path.join(note.dir(vault,zaino),'_disegni');
  const appDir = path.join(radice,'App');
  const chiama = (gruppo,metodo,...args) => {
    const regole = sicurezza.privilegi('vault:sync',{gruppo,metodo,args},{vault,appDir,userData:vault,temporanei:vault});
    const r = disco.esegui(regole,()=>sync.esegui(vault,gruppo,metodo,args));
    assert.ok(!r?.error,r?.error);
    return r;
  };
  const collegamento = path.join(vault,'figura-iniziale');
  const attuale = () => {
    const aperta = note.apri(vault,zaino,nota);
    assert.ok(aperta.nota,aperta.error);
    const figura = figure.leggi(aperta.nota.body.trim().split('\n'),0);
    return path.basename(figura.src,'.svg');
  };
  function salva(dati,crea = false) {
    const r = chiama('disegni','salva',zaino,dati);
    assert.ok(r.id);
    const md = figure.scrivi({src:r.src,caption:'Lente',percento:100,style:{align:'left'}});
    const esito = chiama('notes','save',zaino,crea ? null : nota,{title:'Lenti'},md);
    assert.equal(esito.file,nota);
    return r;
  }
  if (fase === 'crea' || creaPreesistente) {
    require('../lib/zaini').crea(vault,'Ottica');
    const dati = disegno([testoIntatto,creaTesto('vicino','Testo iniziale',180)]);
    const r = salva(dati,true);
    if (creaPreesistente && !da) {
      // In assenza dello snapshot precedente si ricrea la scena preesistente
      // con interlinea e con gli ID che usava quell'app.
      fs.writeFileSync(path.join(percorso,r.id+'.annotazioni.json'),JSON.stringify(dati.annotazioni));
    }
    fs.writeFileSync(collegamento,r.id);
    return;
  }
  const id = attuale();
  if (fase === 'anteprima-preesistente') {
    const p = path.join(percorso,id+'.annotazioni.json');
    const url = chiama('disegni','srcUrl',zaino,id);
    const svg = Buffer.from(url.split(',')[1],'base64').toString('utf8');
    assert.ok(svg.includes('y="25.6">Seconda riga'));
    const prima = fs.readFileSync(p,'utf8');
    chiama('disegni','srcUrl',zaino,id);
    assert.equal(fs.readFileSync(p,'utf8'),prima,'la protezione si applica una volta');
    return;
  }
  if (storico) {
    const originale = chiama('disegni','leggi',zaino,id);
    // In un archivio sorgente senza Git si riproduce la riscrittura della 1.5
    // usando gli ID su disco e scartando il campo che la 1.5 non conosce.
    const scena = process.env.ZAINO_APPUNTI_LETTORE_15 ? originale.annotazioni :
      JSON.parse(fs.readFileSync(path.join(percorso,id+'.annotazioni.json'),'utf8'));
    if (!process.env.ZAINO_APPUNTI_LETTORE_15) {
      for (const s of scena.segni) delete s.lineHeight;
    }
    assert.ok(scena.segni.every(s=>s.lineHeight === undefined),'la 1.5 scarta il campo');
    scena.segni[1].testo = fase === 'modifica15' ? 'Modificato dalla 1.5' : 'Aggiornato di nuovo dalla 1.5';
    const r = salva(disegno(scena.segni,true));
    assert.notEqual(r.id,id);
    return;
  }
  const letta = chiama('disegni','leggi',zaino,id);
  const [primo,vicino] = letta.annotazioni.segni;
  const iniziale = fs.readFileSync(collegamento,'utf8');
  assert.notEqual(id,iniziale);
  assert.equal(primo.testo,testoIntatto.testo);
  assert.equal(chiama('disegni','leggi',zaino,iniziale).annotazioni.segni[0].lineHeight,1.6);
  if (fase === 'ripristina') {
    delete primo.lineHeight;
    salva(disegno(letta.annotazioni.segni));
    return;
  }
  const ripristinata = fase === 'riapri-default';
  const valore = ripristinata ? 1.2 : 1.6;
  assert.equal(primo.lineHeight ?? 1.2,valore,'interlinea nella figura corrente');
  assert.equal(vicino.testo,ripristinata ? 'Aggiornato di nuovo dalla 1.5' : 'Modificato dalla 1.5');
  const tspan = letta.vettore.drawing.nodes[0].children[0].children[0].children[1];
  assert.equal(Number(tspan.attrs.y ?? tspan.attrs.dy),16*valore,'interlinea nel vettore per il DOCX');
  const url = chiama('disegni','srcUrl',zaino,id);
  const svg = Buffer.from(url.split(',')[1],'base64').toString('utf8');
  assert.ok(svg.includes('>Seconda riga</tspan>'));
  assert.ok(svg.includes('="'+16*valore+'">Seconda riga'), 'interlinea nell’anteprima');
  console.log(JSON.stringify({fase,pid:process.pid,interlinea:valore,testoVicino:vicino.testo,figuraCorrente:id}));
}

function esegui(fasi) {
  const vault = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'zaino-interlinea-disegni-')));
  try {
    for (const fase of fasi)
      execFileSync(process.execPath,[__filename,fase,vault],{stdio:['ignore','inherit','inherit']});
  } finally { fs.rmSync(vault,{recursive:true,force:true}); }
}
if (process.argv[2]) prova(process.argv[2],process.argv[3]);
else {
  esegui(['crea','modifica15','riapri','ripristina','modifica15-default','riapri-default']);
  esegui(['crea-preesistente','anteprima-preesistente','modifica15','riapri']);
}
