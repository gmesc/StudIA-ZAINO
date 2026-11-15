'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {archivio} = require('../lib/promemoria');
const profilo = fs.mkdtempSync(path.join(os.tmpdir(), 'zaino-promemoria-'));
try {
  let ora = Date.UTC(2026, 10, 15, 10);
  const apri = () => archivio(profilo, () => ora);
  const agenda = apri();
  assert.deepEqual(agenda.elenco(), []);
  assert.throws(() => agenda.salva({titolo:'Passato', quando:ora}), /future/);
  assert.throws(() => agenda.salva({titolo:'   ', quando:ora+1}), /titolo/);
  const a = agenda.salva({titolo:'Verifica', quando:ora+120000});
  const b = agenda.salva({titolo:'Consegna', quando:ora+60000});
  assert.equal(apri().aggiornaScadenze().prossima, b.quando);
  agenda.salva({...a, titolo:'Verifica di storia', quando:ora+180000});
  ora = b.quando;
  assert.deepEqual(apri().aggiornaScadenze().scaduti.map(p=>p.id), [b.id]);
  assert.deepEqual(apri().aggiornaScadenze().scaduti, []);
  assert.deepEqual(apri().elenco().map(p=>p.titolo), ['Consegna','Verifica di storia']);
  assert.equal(apri().elenco()[0].avvisato, true);
  agenda.elimina(a.id);
  assert.equal(apri().aggiornaScadenze().prossima, undefined);
  assert.throws(() => agenda.salva({...a, quando:ora+60000}), /non esiste/);
  const file = path.join(profilo, 'promemoria.json');
  fs.renameSync(file, file+'.salvato');
  fs.symlinkSync(file+'.salvato', file);
  assert.throws(() => apri().elenco(), /simbolico/);
  console.log('Promemoria: validazione, persistenza, modifiche, scadenze senza duplicati e limiti di accesso.');
} finally {
  fs.rmSync(profilo, {recursive:true, force:true});
}
