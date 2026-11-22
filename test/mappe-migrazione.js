'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const M = require('../lib/mappe');
const gruppi = require('../lib/gruppi-fonti');
const G = require('../App/assets/fonti/gruppi');
const { proteggiVault } = require('../lib/migrazione-mappe');

const corso = 'scienze', storico = 'Luce.json', protetto = 'Luce..v2.json';
const v2 = Buffer.from('{"formato":2,"titolo":"Luce","nodi":[{"id":"n","testo":"Ottica"}],"vista":{"aspetto":{"pesoNodo":800}}}\n');
const v1 = Buffer.from('{"formato":1,"titolo":"Lezione","nodi":[{"id":"n","testo":"Ultimo salvataggio 1.5"}]}\n');
const [fase, vault] = process.argv.slice(2);

const interruzioni = ['ritiro','visibile','privata'];
if (interruzioni.includes(fase)) {
  const rename = fs.renameSync;
  fs.renameSync = (da,a,...args) => {
    const r = rename(da,a,...args);
    const privata = path.basename(a) === storico && path.basename(path.dirname(a)).startsWith('preparazione-v2-');
    const visibile = path.basename(a).startsWith('Recupero migrazione ');
    const ritiro = da === path.join(M.dir(vault,corso),storico) && path.basename(a).startsWith('Recupero mappa ');
    if ({privata,visibile,ritiro}[fase]) process.exit(67);
    return r;
  };
  proteggiVault(vault);
  throw Error('Il processo non ha raggiunto il punto di interruzione.');
} else if (fase === 'riapri') {
  assert.deepEqual(proteggiVault(vault),[]);
  const dir = M.dir(vault,corso);
  assert.deepEqual(M.elenco(vault,corso).mappe.map(m=>m.file).sort(),['Lezione.json',protetto]);
  assert.equal(M.apri(vault,corso,protetto).mappa.vista.aspetto.pesoNodo,800);
  assert.equal(M.apri(vault,corso,'Lezione.json').mappa.nodi[0].testo,'Ultimo salvataggio 1.5');
  assert.deepEqual(fs.readFileSync(path.join(dir,protetto)),v2);
  assert.deepEqual(fs.readFileSync(path.join(dir,'Lezione.json')),v1);
  assert.deepEqual(gruppi.leggi(vault,corso,'mappe').stato.gruppi[0].files,[protetto]);
  assert.deepEqual(fs.readdirSync(path.join(path.dirname(dir),require('../lib/mappe-scrittura').AREA)),[]);
} else {
  for (const punto of interruzioni) {
    const fittizio = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(),'zaino-migrazione-')));
    try {
      assert.equal(require('../lib/zaini').crea(fittizio,corso).id,corso);
      const dir = M.dir(fittizio,corso);
      fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,storico),v2);
      fs.writeFileSync(path.join(dir,'Lezione.json'),v1);
      const prima = gruppi.leggi(fittizio,corso,'mappe').stato;
      const stato = G.sposta(G.crea(prima,'lezione','Lezione'),storico,'lezione');
      assert.equal(gruppi.salva(fittizio,corso,stato,'mappe').error,'');
      // Ogni processo termina prima che inizi il successivo.
      for (const azione of [punto,'riapri','riapri']) {
        const r = spawnSync(process.execPath,[__filename,azione,fittizio],{encoding:'utf8',timeout:20000});
        assert.equal(r.status,azione===punto ? 67 : 0,r.error?.message || r.stderr);
      }
      console.log('✓ Una sola v2 nel suo gruppo dopo due riavvii — '+punto);
    } finally { fs.rmSync(fittizio,{recursive:true,force:true}); }
  }
}
