'use strict';
/* Compila il laboratorio `editor-zaino.html` in un file solo, per aprirlo con un
 * doppio clic (file://, niente server). Tiptap viene dalla cartella dell'esperimento
 * (`npm ci --ignore-scripts` qui dentro, oppure STUDIA_TIPTAP_DIR), esbuild da
 * quella dell'app: nessuna dipendenza nuova per ZAINO. Il prodotto è ignorato da git.
 *
 *   node docs/esperimenti/tiptap-appunti/editor-zaino-build.cjs
 */
const path = require('node:path');
const fs = require('node:fs');
const qui = __dirname;
const dir = process.env.STUDIA_TIPTAP_DIR || qui;
const moduli = path.join(dir, 'node_modules');
if (!fs.existsSync(path.join(moduli, '@tiptap', 'core'))) {
  console.error('Tiptap non trovato in ' + moduli + ': installalo nella cartella dell’esperimento (vedi VERIFICA-TIPTAP-APPUNTI.md).');
  process.exit(1);
}
require('esbuild').build({
  entryPoints: [path.join(qui, 'editor-zaino-entry.js')],
  outfile: path.join(qui, 'editor-zaino-bundle.js'),
  bundle: true, platform: 'browser', format: 'iife', target: 'chrome120', minify: false,
  nodePaths: [moduli], loader: { '.md': 'text' }, logLevel: 'warning',
}).then(() => console.log('✓ editor-zaino-bundle.js'), e => { console.error(e.message); process.exitCode = 1; });
