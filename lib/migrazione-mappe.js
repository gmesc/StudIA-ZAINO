'use strict';

const path = require('node:path');
const disco = require('./permessi-disco');
const zaini = require('./zaini');
const { zainoValido } = require('./zaino-only');
const mappe = require('./mappe');

// L’avvio e la scelta del vault passano qui prima che il banco possa aprire una mappa.
function proteggiVault(vault) {
  const radice = zaini.radice(vault);
  let voci;
  try {
    voci = disco.esegui({ lettura: [vault] }, () => disco.fs.readdirSync(radice, { withFileTypes: true }));
  } catch (e) { return e.code === 'ENOENT' ? [] : [e.message]; }
  const errori = [];
  for (const voce of voci) {
    if (!voce.isDirectory() || voce.name.startsWith('.')) continue;
    const id = voce.name;
    try {
      const cartella = path.join(radice, id, mappe.CARTELLA);
      disco.esegui({ radice: vault, lettura: [vault], scrittura: [cartella, path.join(radice,id,require('./mappe-scrittura').AREA)] }, () => {
        if (zainoValido(vault, id)) mappe.proteggiMappeZaino(vault, id);
      });
    } catch (e) { errori.push(id + ' — ' + e.message); }
  }
  return errori;
}

module.exports = { proteggiVault };
