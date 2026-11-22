'use strict';
const path = require('node:path');
const { createHash, randomUUID } = require('node:crypto');
const disco = require('./permessi-disco'), fs = disco.fs;
const appunti = require('./appunti');
const suffisso = '..v1.json';
const ritiro = '..ritiro-v1.json';

// La 1.5 esclude i nomi che iniziano per punto. La copia è un normale JSON v1,
// indipendente dal file che la 1.5 apre e sostituisce.
function copia(nome) { return '.' + nome + suffisso; }
function condivisa(nome) {
  return typeof nome==='string' && appunti.nomeValido(nome) && !/^[._]/.test(nome) && /\.json$/i.test(nome);
}
function originale(nome, finale=suffisso) {
  if (typeof nome !== 'string' || !nome.startsWith('.') || !nome.endsWith(finale)) return '';
  const file = nome.slice(1, -finale.length);
  return condivisa(file) ? file : '';
}
function leggi(p) {
  try { return fs.readFileSync(p); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}
function identica(dir, nome) {
  const bytes = leggi(path.join(dir, copia(nome)));
  const pubblici = bytes && leggi(path.join(dir, nome));
  return !!pubblici && pubblici.equals(bytes);
}
function pulisciGemella(dir, nome, impronta) {
  if (!impronta || !condivisa(nome)) return;
  const p=path.join(dir,copia(nome)), bytes=leggi(p);
  if (bytes && createHash('sha256').update(bytes).digest('hex')===impronta) fs.unlinkSync(p);
}
function visibile(dir, nome) {
  const file = originale(nome);
  return file ? !identica(dir, file) : !/^[._]/.test(nome);
}
function riferimenti(dir,nome,bytes) {
  if (!condivisa(nome)) return {};
  const salvata=leggi(path.join(dir,copia(nome)));
  if (!salvata) return {};
  return salvata.equals(bytes) ? {fileVersione:copia(nome)} : {altraVersione:copia(nome)};
}
function nelGruppo(stato, nomi) {
  if (!stato) return stato;
  const elenchi = [stato.liberi, ...stato.gruppi.map(g => g.files)];
  const assegnati = new Set(elenchi.flat());
  for (const nome of nomi) {
    const file = originale(nome);
    if (!file || assegnati.has(nome)) continue;
    const elenco = elenchi.find(e => e.includes(file));
    if (elenco) elenco.splice(elenco.indexOf(file) + 1, 0, nome);
  }
  return stato;
}

function baseRitirata(dir,nome) { return path.join(dir,'.'+nome+ritiro); }
function conservaRitiro(dir,ritirata) {
  const recupero='Recupero mappa '+randomUUID()+'.json';
  fs.renameSync(ritirata,path.join(dir,recupero));
  return recupero;
}
// Si esegue sotto il lucchetto, anche dopo un riavvio. Una base ritirata prima
// dell'arresto può già contenere l'ultima scrittura della 1.5.
function recupera(dir,nome) {
  const ritirata=baseRitirata(dir,nome), bytes=leggi(ritirata);
  if(!bytes)return;
  const pubblico=path.join(dir,nome);
  disco.completaFileNuovo(pubblico);
  if(!leggi(pubblico))disco.conFileNuovo(pubblico,bytes,pubblica=>pubblica && pubblica());
  if(leggi(pubblico)?.equals(bytes))fs.unlinkSync(ritirata);
  else conservaRitiro(dir,ritirata);
}
function inAttesa(dir,nome) { return condivisa(nome) && fs.existsSync(baseRitirata(dir,nome)); }
function riservata(dir,nome) { return condivisa(nome) && (fs.existsSync(path.join(dir,copia(nome))) || inAttesa(dir,nome)); }

// I due editor possono aver aperto la stessa base. Il nome storico resta suo
// se la 1.5 lo rioccupa, anche dopo l'ultima lettura della versione nuova.
function salva(dir, nome, base, testo) {
  const confermata = copia(nome), pubblico = path.join(dir, nome), privato = path.join(dir, confermata);
  const precedente = leggi(privato);
  if (precedente && (!base || !precedente.equals(base))) return {conflitto:true};
  appunti.writeAtomic(privato, testo);
  const separata = () => ({file:confermata, fileVersione:confermata,
    avviso:'Le due versioni della mappa sono conservate. La modifica della 1.5 resta in «' + nome + '».'});
  const condivisa = {file:nome, fileVersione:confermata};
  if (!base) return disco.conFileNuovo(pubblico,testo,pubblica=>{
    if(pubblica)return pubblica() ? condivisa : separata();
    try { fs.copyFileSync(privato,pubblico,fs.constants.COPYFILE_EXCL); return condivisa; }
    catch(e){if(e.code==='EEXIST')return separata();throw e;}
  });
  if (!leggi(pubblico)?.equals(base)) return separata();

  // Prepara il file completo e verifica il supporto alla pubblicazione esclusiva
  // prima di spostare la base. Su volumi privi di tale operazione restano due copie.
  return disco.conFileNuovo(pubblico, testo, pubblica => {
    if (!pubblica) return {file:confermata, fileVersione:confermata,
      avviso:'Su questo volume la versione aggiornata è stata conservata separatamente.'};
    const ritirato = baseRitirata(dir,nome);
    if (fs.existsSync(ritirato)) throw Error('Riapri la mappa per completare il salvataggio precedente.');
    try { fs.renameSync(pubblico, ritirato); }
    catch (e) { if (e.code === 'ENOENT') return separata(); throw e; }
    const bytes = fs.readFileSync(ritirato);
    if (!bytes.equals(base)) {
      // Il recupero resta apribile se durante il ripristino arriva una terza scrittura.
      const ripristinata = disco.conFileNuovo(pubblico, bytes, inserisci => inserisci && inserisci());
      if (ripristinata && leggi(pubblico)?.equals(bytes)) fs.unlinkSync(ritirato);
      else return {...separata(), avviso:'Un’altra revisione della 1.5 è conservata in «' + conservaRitiro(dir,ritirato) + '».'};
      return separata();
    }
    const inserita = pubblica();
    fs.unlinkSync(ritirato);
    return inserita ? condivisa : separata();
  });
}

module.exports = {condivisa, originale, riferimenti, origineRitiro:nome=>originale(nome,ritiro), inAttesa, riservata, recupera,
  pulisciGemella, visibile, nelGruppo, salva};
