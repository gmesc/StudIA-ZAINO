'use strict';
/**
 * Il menu dell'app sul Mac (`lib/menu-app.js`).
 *
 * ⚠️ PERCHÉ QUESTA PROVA ESISTE. Finché l'app non dava un menu suo, Electron
 * metteva quello di serie, dove ⌘H è «Hide»: il tasto nascondeva la finestra
 * prima di arrivare all'appunto, e ⌘H («titolo più piccolo», la scorciatoia
 * della tabella degli appunti) non poteva funzionare né in Markdown né nella
 * Scrittura visuale. Le prove CDP non se ne accorgevano: mandano il tasto
 * direttamente alla pagina, senza passare dal menu. Questa lo guarda nel menu.
 *
 *   node test/menu-app.js
 */

const M = require('../lib/menu-app.js');
const fs = require('node:fs'), path = require('node:path');

let ko = 0, ok = 0;
function check(nome, cond, dettaglio) {
  if (cond) { ok++; return; }
  ko++;
  console.log('  ✗ ' + nome + (dettaglio ? '\n      ' + dettaglio : ''));
}
function sezione(t) { console.log('\n== ' + t); }
// Tutte le voci, sottomenu compresi.
const voci = t => t.flatMap(v => [v, ...(Array.isArray(v.submenu) ? voci(v.submenu) : [])]);

const mac = M.modello({ mac: true, nome: 'StudIA - ZAINO', nascondi: () => {} });

sezione('Sul Mac ⌘H resta all\'appunto');
{
  const tutte = voci(mac);
  const conH = tutte.filter(v => /^(cmd|command|cmdorctrl|commandorcontrol)\+h$/i.test(v.accelerator || ''));
  check('nessuna voce del menu prende ⌘H', conH.length === 0, JSON.stringify(conH.map(v => v.label || v.role)));
  // Il ruolo 'hide' porta con sé ⌘H anche senza scriverlo: non deve comparire.
  check('nessuna voce usa il ruolo «hide», che porta ⌘H di serie', !tutte.some(v => v.role === 'hide'));
  const nascondi = tutte.find(v => /^Hide /.test(v.label || ''));
  check('«Hide» resta nel menu dell\'app, senza tasto', !!nascondi && !nascondi.accelerator && typeof nascondi.click === 'function');
  check('«Hide Others» resta (⌥⌘H)', tutte.some(v => v.role === 'hideOthers'));
}

sezione('Sul Mac il resto è il menu di serie');
{
  /* Il menu Edit non è un ornamento: sul Mac ⌘C, ⌘V, ⌘X e ⌘A arrivano alla pagina
     attraverso le sue voci. Senza, copiare e incollare smetterebbero di funzionare. */
  const ruoli = mac.map(v => v.role || 'app');
  check('i menu di serie, nello stesso ordine', JSON.stringify(ruoli) === JSON.stringify(['app', 'fileMenu', 'editMenu', 'viewMenu', 'windowMenu', 'help']), JSON.stringify(ruoli));
  const app = voci(mac[0].submenu).map(v => v.role || v.type || 'hide');
  check('il menu dell\'app come quello di serie', JSON.stringify(app) === JSON.stringify(['about', 'separator', 'services', 'separator', 'hide', 'hideOthers', 'unhide', 'separator', 'quit']), JSON.stringify(app));
  check('il menu dell\'app porta il nome dell\'app', mac[0].label === 'StudIA - ZAINO');
}

sezione('Fuori dal Mac nulla cambia');
{
  check('nessun menu suo: resta quello di serie', M.modello({ mac: false, nome: 'StudIA - ZAINO', nascondi: () => {} }) === null);
  let posato = 'mai';
  M.installa({ mac: false, app: { name: 'x', hide() {} }, Menu: { buildFromTemplate: t => t, setApplicationMenu: m => { posato = m; } } });
  check('installa non tocca il menu', posato === 'mai');
  M.installa({ mac: true, app: { name: 'x', hide() {} }, Menu: { buildFromTemplate: t => ({ t }), setApplicationMenu: m => { posato = m; } } });
  check('sul Mac installa posa il menu', posato && Array.isArray(posato.t));
}

sezione('main.js lo installa');
{
  const main = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  check('main.js chiama menu-app', /require\('\.\/lib\/menu-app'\)\.installa\(/.test(main));
}

console.log('\n' + (ko ? '✗ ' + ko + ' falliti, ' : '✓ ') + ok + ' riusciti');
process.exitCode = ko ? 1 : 0;
