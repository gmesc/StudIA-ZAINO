'use strict';
const path = require('node:path');
const {execFile, spawn} = require('node:child_process');
const esegui = require('node:util').promisify(execFile);
const {createInterface} = require('node:readline');
const D = require('./permessi-disco'), fs = D.fs;
const P = require('./presentazioni'), modello = require('../App/assets/presentazioni/modello');
const pacchetto = require('./pacchetto');
const risorse = require('./presentazioni-risorse');
const versioniMappe = require('./mappe-versioni-v1');

async function indice(zip) {
  const {stdout} = await esegui('unzip', ['-Z1', zip], {encoding:'utf8', maxBuffer:64*1024*1024});
  return stdout.split('\n').filter(Boolean);
}

function comprimiBase(radice, comando, avanza) {
  return new Promise((resolve,reject) => {
    const p = spawn(comando.cmd, comando.args, {cwd:radice, stdio:['ignore','pipe','pipe']});
    let errore = '', fatti = 0, ultimo = 0;
    createInterface({input:p.stdout}).on('line', riga => {
      if (!/^\s*(adding|updating):/.test(riga)) return;
      fatti++;
      if (avanza && Date.now()-ultimo>200) { ultimo=Date.now(); avanza(fatti); }
    });
    p.stderr.on('data', d => { errore+=String(d); });
    p.on('error', reject);
    p.on('close', code => code===0 ? resolve(fatti) : reject(Error(errore.trim() || 'Creazione dello ZIP fallita.')));
  });
}

// Il nome di una mappa può contenere parentesi quadre. unzip accetta un pattern:
// per confrontare la voce esatta serve trattare i caratteri speciali come testo.
async function stessiByteNelloZip(zip, voce, bytes) {
  const letterale = Array.from(voce, c => '[]?*\\'.includes(c) ? '\\'+c : c).join('');
  const p = spawn('unzip',['-p',zip,letterale],{stdio:['ignore','pipe','ignore']});
  const fine = new Promise((resolve,reject) => { p.on('error',reject); p.on('close',resolve); });
  let offset = 0, uguali = true;
  const confronta = async () => {
    for await (const blocco of p.stdout) {
      if (!bytes.subarray(offset,offset+blocco.length).equals(blocco)) uguali=false;
      offset+=blocco.length;
    }
  };
  const [codice] = await Promise.all([fine,confronta()]);
  if (codice!==0) throw Error('Impossibile rileggere la mappa «'+voce+'» dallo ZIP.');
  return uguali && offset===bytes.length;
}

async function preparaVersioniMappe(radice,id,zip,voci,banco) {
  const dir = D.percorso(radice,path.join(radice,id,pacchetto.MAPPE));
  let nomi;
  try { nomi=await fs.promises.readdir(dir); }
  catch(e){if(e.code==='ENOENT')return 0;throw e;}
  if(nomi.some(versioniMappe.origineRitiro)) throw Error('Un salvataggio di mappe è in corso. Riapri la mappa e riprova.');
  const presenti=new Set(voci), copiaDir=path.join(banco,id,pacchetto.MAPPE);
  let quante=0;
  for(const nome of nomi) {
    const originale=versioniMappe.originale(nome);
    if(!originale)continue;
    const bytes=await fs.promises.readFile(D.percorso(radice,path.join(dir,nome)));
    const voce=[id,pacchetto.MAPPE,originale].join('/');
    let pubblici;
    try { pubblici=await fs.promises.readFile(D.percorso(radice,path.join(dir,originale))); }
    catch(e){if(e.code!=='ENOENT')throw e;}
    if(presenti.has(voce)!==!!pubblici || (pubblici && !await stessiByteNelloZip(zip,voce,pubblici)))
      throw Error('Le mappe sono cambiate durante l’esportazione. Riprova.');
    if(pubblici?.equals(bytes))continue;
    await fs.promises.mkdir(copiaDir,{recursive:true});
    await fs.promises.writeFile(path.join(copiaDir,nome),bytes,{flag:'wx'});
    quante++;
  }
  return quante;
}

// Il documento nello ZIP è la fotografia autorevole anche se nel frattempo la slide viene risalvata.
async function preparaMedia(radice, id, zip, voci, banco) {
  const attesi = new Set();
  for (const voce of voci) {
    const [corso, raccolta, cartella, file, ...altri] = voce.split('/');
    if (corso!==id || raccolta!==P.CARTELLA || altri.length || ![P.FILE_STORICO,P.FILE_CORRENTE].includes(file)) continue;
    const identita = cartella.startsWith(P.PREFIX_PROTETTA) ? cartella.slice(P.PREFIX_PROTETTA.length) : cartella;
    if (!/^[a-f0-9-]{36}$/.test(identita)) throw Error('Cartella della presentazione non riconosciuta.');
    const {stdout} = await esegui('unzip', ['-p', zip, voce], {encoding:'buffer', maxBuffer:P.MAX});
    const d = JSON.parse(stdout);
    P.verifica(d,d.zainoId,identita);
    for (const chiave of modello.risorseUsate(d)) {
      const a = d.assets[chiave], nome = [id,raccolta,cartella,a.path].join('/');
      if (attesi.has(nome)) continue;
      const origine = D.percorso(radice,path.join(radice,nome));
      const copia = path.join(banco,nome);
      await fs.promises.mkdir(path.dirname(copia),{recursive:true});
      await fs.promises.copyFile(origine,copia,fs.constants.COPYFILE_EXCL);
      const hash = await risorse.impronta(copia);
      if (hash.size!==a.size || hash.sha256!==a.sha256) throw Error('Un media salvato è cambiato durante l’esportazione.');
      attesi.add(nome);
    }
  }
  return attesi;
}

async function scrivi(radice, id, destinazione, appunti, avanza) {
  pacchetto.esigiEsportabile(id);
  const cartella = D.percorso(radice,path.join(radice,id));
  const rel = path.relative(cartella,path.join(await fs.promises.realpath(path.dirname(destinazione)),path.basename(destinazione)));
  if (!rel || (!path.isAbsolute(rel) && rel!=='..' && !rel.startsWith('..'+path.sep))) throw Error('Salva il pacchetto fuori dalla cartella esportata.');
  const archivi = () => appunti ? P.archivi(cartella) : {correnti:[],separati:[],incompleti:[]};
  const iniziali = archivi();
  const tmp = await fs.promises.mkdtemp(path.join(path.dirname(destinazione),'.pacchetto-'));
  try {
    const zip = path.join(tmp,'corso.zip');
    const comando = pacchetto.comandoEsporta(id,zip,{appunti,presentazioniCorrenti:iniziali.correnti,
      presentazioniSeparate:iniziali.separati,presentazioniIncomplete:iniziali.incompleti});
    const quanti = await comprimiBase(radice,comando,avanza);
    let voci = await indice(zip);
    const coerente = () => {
      const {correnti,separati}=archivi();
      if (!pacchetto.presentazioniCondivisibili(id,voci,correnti,separati)) throw Error('Le presentazioni sono cambiate durante l’esportazione. Riprova.');
    };
    coerente();
    const banco = path.join(tmp,'integrazioni');
    const mappe = await preparaVersioniMappe(radice,id,zip,voci,banco);
    const attesi = appunti ? await preparaMedia(radice,id,zip,voci,banco) : new Set();
    if (mappe || attesi.size) {
      await esegui('zip',['-q','-0','-r',zip,id],{cwd:banco});
      voci = await indice(zip);
      coerente();
    }
    const presenti = voci.filter(voce=>{
      const p=voce.split('/');
      return p[0]===id && p[1]===P.CARTELLA && p[3]==='assets' && !voce.endsWith('/');
    });
    if (presenti.length!==attesi.size || new Set(presenti).size!==attesi.size || presenti.some(nome=>!attesi.has(nome))) throw Error('I media del pacchetto non corrispondono alle slide salvate.');
    const info = pacchetto.esamina(voci);
    if (!info.ok) throw Error(info.motivo);
    const size = (await fs.promises.stat(zip)).size;
    await fs.promises.rename(zip,destinazione);
    return {info,size,file_count:quanti+mappe+attesi.size};
  } finally {
    await fs.promises.rm(tmp,{recursive:true,force:true});
  }
}
module.exports={scrivi};
