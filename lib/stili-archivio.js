'use strict';
// Le immagini non consumano la quota localStorage. Il catalogo sta nel VAULT, in TUNING/ (18 novembre 2026; prima nel profilo): vedi in fondo.
const path=require('node:path'),D=require('./permessi-disco'),fs=D.fs,R=require('../App/assets/interfaccia/stili-raccolta'),P=require('../App/assets/interfaccia/preset-tuning');
const LIMITE=32*1024*1024;
function file(dir){return D.percorso(dir,path.join(dir,'raccolta.json'));}
function leggi(dir){const p=file(dir);if(!fs.existsSync(p))return null;if(fs.statSync(p).size>LIMITE)throw Error('La raccolta TUNING supera 32 MiB.');const raw=fs.readFileSync(p,'utf8');R.leggi(raw);return raw;}
function salva(dir,raw){if(typeof raw!=='string'||Buffer.byteLength(raw)>LIMITE)throw Error('La raccolta TUNING supera 32 MiB: esporta e rimuovi gli stili che non usi.');R.leggi(raw);const p=file(dir);fs.mkdirSync(dir,{recursive:true});require('./appunti').writeAtomic(p,raw);return {ok:true};}
/* I preset di TUNING che non sono stili della community (gli stili delle tabelle): un file per tipo,
   accanto alla raccolta. Si valida in lettura E in scrittura con lo stesso modulo del renderer: un file
   illeggibile è un errore dichiarato, e sopra di lui non si scrive niente. */
const LIMITE_PRESET=4*1024*1024;
function filePreset(dir,tipo){if(!P.TIPI.includes(tipo))throw Error('Tipo di preset non valido.');return D.percorso(dir,path.join(dir,'preset-'+tipo+'.json'));}
function leggiPreset(dir,tipo){const p=filePreset(dir,tipo);if(!fs.existsSync(p))return null;if(fs.statSync(p).size>LIMITE_PRESET)throw Error('I preset di TUNING ('+tipo+') superano 4 MiB.');const raw=fs.readFileSync(p,'utf8');P.leggi(tipo,raw);return raw;}
function salvaPreset(dir,tipo,raw){
 const p=filePreset(dir,tipo);if(typeof raw!=='string'||Buffer.byteLength(raw)>LIMITE_PRESET)throw Error('I preset di TUNING ('+tipo+') superano 4 MiB.');P.leggi(tipo,raw);
 // ⚠️ Un file che c'è e non si legge resta com'è: lo si dice, non lo si rimpiazza con una raccolta vuota.
 if(fs.existsSync(p))try{P.leggi(tipo,fs.readFileSync(p,'utf8'));}catch(e){throw Error(e.message+' Non lo sovrascrivo.');}
 fs.mkdirSync(dir,{recursive:true});require('./appunti').writeAtomic(p,raw);return {ok:true};
}
/* ⚠️ LA RACCOLTA DI TUNING STA NEL VAULT (decisione dell'utente del 18 novembre 2026: «Tutta la raccolta»). In TUNING/, in
   radice del vault accanto a Zaini/: raccolta.json (gli stili di mappe, slide e navbar, con gli sfondi INCORPORATI nel file,
   niente percorsi) e preset-<tipo>.json (stili delle tabelle, layout). Quello che è dell'utente sta nel vault e viaggia con lui,
   e un vault spostato su un altro computer ritrova i suoi stili e i suoi sfondi.
   Prima, dalla 1.5.0, stava nel profilo dell'app (userData/tuning), «personali e locali al profilo di ZAINO» (LEGGIMI del
   kit): ogni vault ora ha la sua raccolta. Il renderer passa solo il TIPO, mai un percorso; ogni percorso passa da
   permessi-disco (collegamenti simbolici rifiutati, niente uscita dal vault). */
const CARTELLA='TUNING';
function cartella(vault){return D.percorso(vault,path.join(vault,CARTELLA));}
/**
 * La copia dal profilo, UNA volta per vault: se il vault non ha ancora TUNING/ e il profilo ha dei file leggibili, li copia —
 * COPIA, non spostamento: il profilo resta com'è. Una TUNING/ che c'è già (un altro computer, un altro vault) non si tocca mai:
 * vince quella del vault, e quella del profilo non si perde. Un file del profilo che non si legge non si copia, e lo si dice.
 * @returns {{copiati:string[],illeggibili:string[]}}
 */
function copiaDalProfilo(vault,profilo){
 const dest=cartella(vault),esito={copiati:[],illeggibili:[]};
 if(fs.existsSync(dest)||!profilo||!fs.existsSync(profilo))return esito;
 const copie=[];
 const prova=(nome,leggiUno)=>{try{const raw=leggiUno();if(raw!=null)copie.push([nome,raw]);}catch(_){esito.illeggibili.push(nome);}};
 prova('raccolta.json',()=>leggi(profilo));
 for(const tipo of P.TIPI)prova('preset-'+tipo+'.json',()=>leggiPreset(profilo,tipo));
 if(!copie.length)return esito;
 fs.mkdirSync(dest,{recursive:true});
 for(const [nome,raw] of copie){require('./appunti').writeAtomic(D.percorso(dest,path.join(dest,nome)),raw);esito.copiati.push(nome);}
 return esito;
}
module.exports={CARTELLA,cartella,copiaDalProfilo,leggi,salva,leggiPreset,salvaPreset};
