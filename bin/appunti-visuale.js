'use strict';
/* Il motore della Scrittura visuale: `App/assets/appunti/vendor/visuale.js`.
 *
 * Tiptap NON sta in `node_modules` dell'app: viene dalla cartella dell'esperimento
 * (`docs/esperimenti/tiptap-appunti`, versioni bloccate dal suo package-lock, installata
 * con `npm ci --ignore-scripts` come dice VERIFICA-TIPTAP-APPUNTI.md) o da
 * STUDIA_TIPTAP_DIR. esbuild è quello dell'app. Il pacchetto, le licenze di ogni
 * pacchetto che ci finisce dentro e la provenienza sono committati: l'app non compila
 * niente all'avvio e il .dmg non ha bisogno dell'esperimento.
 *
 *   node bin/appunti-visuale.js             rigenera
 *   node bin/appunti-visuale.js --verifica  controlla che i file committati siano
 *                                            quelli che i sorgenti darebbero
 *
 * ⚠️ Senza la cartella dell'esperimento la verifica NON passa in silenzio: dice che non
 * ha potuto verificare ed esce con 2, così chi la lancia sa che cosa ha visto. */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const radice = path.join(__dirname, '..');
const esperimento = process.env.STUDIA_TIPTAP_DIR || path.join(radice, 'docs/esperimenti/tiptap-appunti');
const moduli = path.join(esperimento, 'node_modules');
const USCITA = path.join(radice, 'App/assets/appunti/vendor/visuale.js');
const PROVENIENZA = path.join(radice, 'App/assets/appunti/vendor/visuale-PROVENIENZA.json');
const LICENZE = path.join(radice, 'App/assets/licenze/appunti-visuale.txt');
const verifica = process.argv.includes('--verifica');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');

function pacchettoDi(file) {
  // Il pacchetto npm a cui appartiene un file del bundle: la cartella con il package.json più vicino.
  let dir = path.dirname(file);
  while (dir.startsWith(moduli) && dir !== moduli) {
    const pj = path.join(dir, 'package.json');
    if (fs.existsSync(pj)) { const p = JSON.parse(fs.readFileSync(pj, 'utf8')); if (p.name && p.version) return { dir, p }; }
    dir = path.dirname(dir);
  }
  return null;
}
function licenzaDi(dir) {
  const nome = fs.readdirSync(dir).find(f => /^licen[cs]e(\.md|\.txt)?$/i.test(f));
  return nome ? fs.readFileSync(path.join(dir, nome), 'utf8').trim() : null;
}

(async () => {
  if (!fs.existsSync(path.join(moduli, '@tiptap', 'core'))) {
    const msg = 'Tiptap non trovato in ' + path.relative(radice, moduli) + ': installalo nella cartella dell’esperimento (VERIFICA-TIPTAP-APPUNTI.md) o indica STUDIA_TIPTAP_DIR.';
    if (verifica) { console.log('… Motore della Scrittura visuale NON verificato: ' + msg); process.exitCode = 2; return; }
    throw Error(msg);
  }
  const lock = JSON.parse(fs.readFileSync(path.join(esperimento, 'package-lock.json'), 'utf8'));
  const r = await require('esbuild').build({
    absWorkingDir: radice, entryPoints: ['App/assets/appunti/visuale-entry.js'], bundle: true, minify: true,
    format: 'iife', globalName: 'ZainoVisuale', footer: { js: 'if(typeof module==="object"&&module.exports)module.exports=ZainoVisuale;' },
    platform: 'browser', target: 'chrome120', nodePaths: [moduli], write: false, metafile: true,
    legalComments: 'none', logLevel: 'warning',
  });
  const bundle = Buffer.from(r.outputFiles[0].contents);
  // Ogni pacchetto di cui è finito almeno un file nel bundle, con la sua licenza.
  const visti = new Map();
  for (const file of Object.keys(r.metafile.inputs)) {
    const assoluto = path.resolve(radice, file), x = pacchettoDi(assoluto);
    if (x && !visti.has(x.p.name)) visti.set(x.p.name, x);
  }
  const pacchetti = [...visti.values()].sort((a, b) => a.p.name.localeCompare(b.p.name)).map(({ dir, p }) => {
    const voce = lock.packages && lock.packages['node_modules/' + p.name];
    if (!voce || voce.version !== p.version) throw Error('Pacchetto fuori dal package-lock dell’esperimento: ' + p.name + '@' + p.version);
    const testo = licenzaDi(dir);
    if (!testo) throw Error('Licenza non trovata per ' + p.name + '@' + p.version);
    return { nome: p.name, versione: p.version, licenza: p.license || '', integrita: voce.integrity, testo };
  });
  const licenze = Buffer.from('Scrittura visuale di APPUNTI — i pacchetti dentro App/assets/appunti/vendor/visuale.js\n' +
    'Generato da bin/appunti-visuale.js: non si modifica a mano.\n\n' +
    pacchetti.map(x => '=== ' + x.nome + ' ' + x.versione + ' (' + x.licenza + ') ===\n\n' + x.testo + '\n').join('\n'));
  const provenienza = Buffer.from(JSON.stringify({
    motore: 'Tiptap ' + JSON.parse(fs.readFileSync(path.join(moduli, '@tiptap/core/package.json'), 'utf8')).version,
    sorgente: 'App/assets/appunti/visuale-entry.js', lock: 'docs/esperimenti/tiptap-appunti/package-lock.json',
    sha256: hash(bundle), pacchetti: pacchetti.map(({ testo, ...x }) => x),
  }, null, 2) + '\n');
  let diversi = [];
  for (const [file, bytes] of [[USCITA, bundle], [PROVENIENZA, provenienza], [LICENZE, licenze]]) {
    if (verifica) { if (!fs.existsSync(file) || !fs.readFileSync(file).equals(bytes)) diversi.push(path.relative(radice, file)); }
    else { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, bytes); }
  }
  if (diversi.length) throw Error('Motore della Scrittura visuale da rigenerare (node bin/appunti-visuale.js): ' + diversi.join(', '));
  console.log('✓ Motore della Scrittura visuale ' + (verifica ? 'corrisponde ai sorgenti' : 'rigenerato') + ': ' + bundle.length + ' byte, ' + pacchetti.length + ' pacchetti, sha256 ' + hash(bundle).slice(0, 12));
})().catch(e => { console.error(e.message); process.exitCode = 1; });
