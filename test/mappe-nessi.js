'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

const corso = 'scienze';
const stile = {pesoLink:800, spessoreLink:3, testoLink:'#123456'};
const altro = {pesoLink:400, spessoreLink:1.5, testoLink:'#abcdef'};
const file = 'Connessioni..v2.json';

function verifica(vista, valori) {
  for (const k of Object.keys(stile)) assert.equal(vista.aspetto[k], valori[k], k);
}

function fase(azione, vault) {
  const M = require('../lib/mappe');
  const A = require('../lib/appunti');
  const percorso = path.join(M.dir(vault, corso), file);
  if (azione === 'crea') {
    require('../lib/zaini').crea(vault, corso);
    const doc = {titolo:'Connessioni', nodi:[{id:'a',testo:'Prima'},{id:'b',testo:'Dopo'}],
      archi:[{da:'a',a:'b'}], vista:{aspetto:{pesoNodo:600,...stile}},
      memorie:[{nome:'Studio',creato:'2026-05-01',vista:{aspetto:altro}}]};
    const r = M.salva(vault, corso, null, doc);
    assert.equal(r.file,file,r.error);
    return;
  }
  if (azione === 'prima-apertura') {
    // File di una release precedente alla protezione, copiato senza altri file.
    const bytes = fs.readFileSync(percorso);
    const dir = path.dirname(percorso);
    const nome = 'Importata..v2.json';
    const doc = JSON.parse(bytes);
    doc.creato = '2026-03-01T10:24:00.000Z';
    doc.titolo = 'Importata';
    delete doc.vista.aspetto.pesoNodo;
    const originale = M.serializza(doc);
    fs.writeFileSync(path.join(dir,nome),originale);
    M.proteggiMappeZaino(vault,corso);
    assert.equal(fs.readFileSync(path.join(dir,nome),'utf8'),originale);
    const intermedia = process.env.ZAINO_MAPPE_LETTORE_INTERMEDIO;
    if (intermedia) {
      const I = require(intermedia);
      const prima = I.apri(vault,corso,nome);
      assert.ok(prima.mappa,prima.error);
      const rinominata = I.rinomina(vault,corso,nome,'Nome nuovo',prima.impronta);
      assert.ok(rinominata.file,rinominata.error);
      const nuova = M.apri(vault,corso,rinominata.file);
      assert.ok(nuova.mappa,nuova.error);
      verifica(nuova.mappa.vista,stile);
      verifica(nuova.mappa.memorie[0].vista,altro);
    }
    return;
  }
  if (azione === 'intermedia') {
    if (process.env.ZAINO_MAPPE_LETTORE_INTERMEDIO) {
      const I = require(process.env.ZAINO_MAPPE_LETTORE_INTERMEDIO);
      const r = I.apri(vault, corso, file);
      assert.ok(r.mappa,r.error);
      r.mappa.nodi[0].testo = 'Modifica ordinaria';
      const salvata = I.salva(vault, corso, file, r.mappa, undefined, r.impronta);
      assert.equal(salvata.file,file,salvata.error);
    } else {
      // Riproduce la riscrittura del lettore v2 quando il suo snapshot Git è assente.
      const doc = JSON.parse(fs.readFileSync(percorso));
      doc.nodi[0].testo = 'Modifica ordinaria';
      for (const v of [doc.vista, ...doc.memorie.filter(Boolean).map(m => m.vista)])
        for (const k of Object.keys(stile)) delete v.aspetto[k];
      A.writeAtomic(percorso, M.serializza(M.entroFormato(doc)));
    }
    return;
  }
  const r = M.apri(vault, corso, file);
  assert.ok(r.mappa,r.error);
  assert.equal(r.mappa.nodi[0].testo,'Modifica ordinaria');
  assert.equal(r.mappa.vista.aspetto.pesoNodo,600);
  if (azione === 'riapri') {
    verifica(r.mappa.vista,stile);
    verifica(r.mappa.memorie[0].vista,altro);
    const inElenco = M.list(vault, corso).find(m => m.file === file);
    verifica(inElenco.vista,stile);
    return;
  }
  if (azione === 'ripristina') {
    for (const k of Object.keys(stile)) delete r.mappa.vista.aspetto[k];
    r.mappa.memorie[0] = null;
    const s = M.salva(vault, corso, file, r.mappa, undefined, r.impronta);
    assert.equal(s.file,file,s.error);
    return;
  }
  assert.equal(azione,'riapri-default');
  verifica(r.mappa.vista,{});
  assert.equal(r.mappa.memorie[0],null);
}

if (process.argv[2]) fase(process.argv[2],process.argv[3]);
else {
  const vault = fs.mkdtempSync(path.join(os.tmpdir(),'zaino-nessi-'));
  try {
    for (const azione of ['crea','prima-apertura','intermedia','riapri','ripristina','intermedia','riapri-default']) {
      execFileSync(process.execPath,[__filename,azione,vault],{stdio:['ignore','inherit','inherit']});
      console.log('✓ '+azione);
    }
  } finally { fs.rmSync(vault,{recursive:true,force:true}); }
}
