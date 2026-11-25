'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const sorgente = fs.readFileSync(path.join(__dirname, '../App/assets/interfaccia/sfondi-ui.js'), 'utf8');
const png = 'data:image/png;base64,' + require('./fixtures/presentazioni').png.toString('base64');

async function prova(cambio, errore) {
  const elementi = [], applicati = [], prima = Promise.withResolvers();
  let salvataggi = 0;
  function elemento(tag) {
    const el = { tag, style: {}, options: [], value: '',
      classList: { add(nome) { el.className = [...new Set([...(el.className || '').split(/\s+/).filter(Boolean), nome])].join(' '); } },
      setAttribute(n, v) { this[n] = v; }, append() {}, prepend() {}, remove() {},
      click() { this.cliccato = true; },
      add(opzione) { if (!this.options.length) this.value = opzione.value; this.options.push(opzione); },
      addEventListener(tipo, fn) { this['on' + tipo] = fn; },
      showModal() { this.open = true; }, close() { this.open = false; this.onclose(); },
      getContext() { return {drawImage() {}}; }, toDataURL() { return png; }
    };
    elementi.push(el);
    return el;
  }
  const window = {}, document = {body: elemento('body'), createElement: elemento};
  const icona = (nome, simbolo, fn) => Object.assign(elemento('button'), {onclick: fn, 'aria-label': nome});
  const sfondi = {elenco: async () => ({nomi: ['Secondo.png']}), leggi: async () => ({dati: png}),
    salva: () => ++salvataggi === 1 ? prima.promise : Promise.resolve({nome: 'Nuovo.png'})};
  vm.runInNewContext(sorgente, {window, document, ZainoSfondi: require('../App/assets/interfaccia/sfondi'),
    ZainoFinestra: {icona, fuoco() {}, barra: () => ({barra: elemento('div')})}, UiIcone: {imposta() {}},
    vault: {sfondi}, Option: class { constructor(text, value) { Object.assign(this, {text, value}); } },
    Image: class { naturalWidth = 1; naturalHeight = 1; async decode() {} },
    URL: {createObjectURL: () => 'blob:prova', revokeObjectURL() {}}});
  window.ZainoSfondiUI.apri({tipo: 'mappa', conferma: s => applicati.push(s.nome)});
  const campo = n => elementi.find(e => e['aria-label'] === n);
  const dialogo = elementi.find(e => e.tag === 'dialog'), file = elementi.find(e => e.type === 'file');
  const usa = campo('Usa sfondo'), raccolta = campo('Sfondi del vault'), stato = elementi.find(e => e.tag === 'output');
  const pc = campo('Carica dal PC');
  assert.equal(pc.tag, 'button');
  assert(pc.className.split(' ').includes('presenta-fonte'));
  pc.onclick();
  assert.equal(file.cliccato, true, 'Il pulsante PC apre il selettore file');
  file.files = [{name: 'Primo.png', size: 70}];
  await file.onchange();
  const inCorso = usa.onclick();
  assert.equal(salvataggi, 1);
  if (cambio === 'immagine') {
    raccolta.value = 'Secondo.png';
    await raccolta.onchange();
  } else {
    const nome = campo('Nome dello sfondo');
    nome.value = 'Nuovo'; nome.oninput?.();
  }
  const messaggio = stato.textContent;
  prima.resolve(errore ? {error: 'Errore precedente'} : {nome: 'Primo.png'});
  await inCorso;
  assert.deepEqual(applicati, [], 'La risposta precedente non deve applicare lo sfondo');
  assert.equal(dialogo.open, true);
  assert.equal(usa.disabled, false);
  assert.equal(stato.textContent, messaggio, 'Un errore superato non cambia lo stato della nuova scelta');
  await usa.onclick();
  assert.deepEqual(applicati, [cambio === 'immagine' ? 'Secondo.png' : 'Nuovo']);
  assert.equal(dialogo.open, false);
}

(async () => {
  for (const cambio of ['immagine', 'nome']) for (const errore of [false, true]) await prova(cambio, errore);
  console.log('✓ Cambi di immagine e di nome durante il salvataggio, con successo o errore della richiesta precedente.');
})().catch(e => { console.error(e); process.exitCode = 1; });
