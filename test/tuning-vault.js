'use strict';
/* LA RACCOLTA DI TUNING NEL VAULT (decisione dell'utente del 18 novembre 2026: «Tutta la raccolta»). TUNING/ in radice del
   vault, accanto a Zaini/: raccolta.json e preset-<tipo>.json. Chi aveva gli stili nel profilo li ritrova: COPIA, una volta
   per vault, mai sopra una TUNING/ che c'è già; il file del profilo resta. Tre casi (ADMIN): vault senza TUNING/ e profilo
   pieno; vault con TUNING/ e profilo pieno; tutti e due vuoti. In più: un file del profilo illeggibile non si copia e si
   dice; il tipo resta in lista bianca; una TUNING/ che è un collegamento simbolico si rifiuta; nei file niente percorsi. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const A=require('../lib/stili-archivio'),R=require('../App/assets/interfaccia/stili-raccolta'),P=require('../App/assets/interfaccia/preset-tuning');
const base=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-tuning-vault-'));
try{
 const raccolta=JSON.stringify(R.iniziale(()=>null)),tabelle=P.scrivi(P.salva(P.vuoto('tabella'),{id:'mia',nome:'Mia griglia',valore:{borderMode:'grid'}}));
 const sole=e=>({copiati:e.copiati,illeggibili:e.illeggibili,diversi:e.diversi});
 const nuovo=nome=>{const d=path.join(base,nome);fs.mkdirSync(d,{recursive:true});return d;};
 const profiloPieno=()=>{const p=nuovo('profilo-'+Math.random().toString(36).slice(2));A.salva(p,raccolta);A.salvaPreset(p,'tabella',tabelle);return p;};
 const fotografia=d=>fs.existsSync(d)?Object.fromEntries(fs.readdirSync(d).sort().map(f=>[f,fs.readFileSync(path.join(d,f),'utf8')])):null;

 // 1. Vault senza TUNING/ e profilo pieno: si copia, una volta; il profilo resta com'era.
 {const v=nuovo('vault-1'),p=profiloPieno(),prima=fotografia(p);
  assert.equal(A.cartella(v),path.join(fs.realpathSync(v),'TUNING'));
  assert.deepEqual(sole(A.copiaDalProfilo(v,p)),{copiati:['raccolta.json','preset-tabella.json'],illeggibili:[],diversi:[]});
  assert.equal(A.leggi(A.cartella(v)),raccolta);assert.equal(A.leggiPreset(A.cartella(v),'tabella'),tabelle);
  assert.deepEqual(fotografia(p),prima,'il profilo resta com’era: copia, non spostamento');
  assert.deepEqual(sole(A.copiaDalProfilo(v,p)),{copiati:[],illeggibili:[],diversi:[]},'una volta sola per vault');
  // Da qui si scrive nel vault, e il profilo non cambia.
  const altra=P.scrivi(P.salva(P.vuoto('tabella'),{id:'altra',nome:'Altra',valore:{borderMode:'rows'}}));A.salvaPreset(A.cartella(v),'tabella',altra);
  assert.equal(A.leggiPreset(A.cartella(v),'tabella'),altra);assert.deepEqual(fotografia(p),prima);}

 // 2. Vault con TUNING/ e profilo pieno (un altro computer, un altro vault): vince il vault, niente si sovrascrive né si perde.
 {const v=nuovo('vault-2'),p=profiloPieno(),suo=P.scrivi(P.salva(P.vuoto('tabella'),{id:'del-vault',nome:'Del vault',valore:{borderMode:'none'}}));
  A.salvaPreset(path.join(v,'TUNING'),'tabella',suo);const primaVault=fotografia(path.join(v,'TUNING')),primaProfilo=fotografia(p);
  assert.deepEqual(sole(A.copiaDalProfilo(v,p)),{copiati:[],illeggibili:[],diversi:['raccolta.json','preset-tabella.json']},'non fonde niente, ma dice che il profilo ha stili che il vault non ha (N3)');
  assert.deepEqual(fotografia(path.join(v,'TUNING')),primaVault,'la TUNING/ del vault non si tocca');assert.deepEqual(fotografia(p),primaProfilo,'e quella del profilo resta');
  assert.equal(A.leggi(A.cartella(v)),null,'la raccolta del vault è quella che c’è (qui: solo i preset)');}

 // 3. Tutti e due vuoti: niente, e nessuna cartella creata.
 {const v=nuovo('vault-3'),p=nuovo('profilo-vuoto');
  assert.deepEqual(sole(A.copiaDalProfilo(v,p)),{copiati:[],illeggibili:[],diversi:[]});assert(!fs.existsSync(path.join(v,'TUNING')),'la lettura non crea cartelle');
  assert.deepEqual(sole(A.copiaDalProfilo(v,path.join(base,'profilo-che-non-c-e'))),{copiati:[],illeggibili:[],diversi:[]});}

 // N4 — l'avviso UNA volta: l'impronta del profilo è stabile finché il profilo non cambia; i file illeggibili o diversi si dicono
 // solo se l'impronta è nuova per quel vault. La copia si dice sempre (avviene una volta sola).
 {const v=nuovo('vault-n4'),p=nuovo('profilo-n4');fs.writeFileSync(path.join(p,'raccolta.json'),'{rotto');
  const e1=A.copiaDalProfilo(v,p),e2=A.copiaDalProfilo(v,p);assert.equal(e1.impronta,e2.impronta,'stesso profilo, stessa impronta');assert.match(e1.impronta,/^[0-9a-f]{64}$/);
  assert.equal(A.daDire(e1,undefined),true,'la prima volta si dice');assert.equal(A.daDire(e2,e1.impronta),false,'al prossimo avvio no');
  fs.writeFileSync(path.join(p,'raccolta.json'),'{rotto di nuovo');const e3=A.copiaDalProfilo(v,p);assert.notEqual(e3.impronta,e1.impronta);assert.equal(A.daDire(e3,e1.impronta),true,'il profilo è cambiato: si dice di nuovo');
  assert.equal(A.daDire({copiati:['raccolta.json'],illeggibili:[],diversi:[],impronta:'x'},'x'),true,'una copia si dice sempre');
  assert.equal(A.daDire({copiati:[],illeggibili:[],diversi:[],impronta:'y'},undefined),false,'niente da dire');}

 // N5 — il salvataggio della raccolta (processo principale) non sovrascrive un raccolta.json rotto, come salvaPreset.
 {const d=nuovo('vault-n5');fs.writeFileSync(path.join(d,'raccolta.json'),'{rotto');
  assert.throws(()=>A.salva(d,raccolta),/Non lo sovrascrivo/);assert.equal(fs.readFileSync(path.join(d,'raccolta.json'),'utf8'),'{rotto','il file rotto resta com’era');}

 // Un file del profilo illeggibile non si copia (e si dice); gli altri sì.
 {const v=nuovo('vault-4'),p=nuovo('profilo-rotto');fs.writeFileSync(path.join(p,'raccolta.json'),'{rotto');A.salvaPreset(p,'tabella',tabelle);
  assert.deepEqual(sole(A.copiaDalProfilo(v,p)),{copiati:['preset-tabella.json'],illeggibili:['raccolta.json'],diversi:[]});
  assert(!fs.existsSync(path.join(v,'TUNING','raccolta.json')),'il file rotto resta nel profilo e basta');}

 // Il tipo resta in lista bianca, anche nella cartella del vault; una TUNING/ che è un collegamento si rifiuta.
 {const v=nuovo('vault-5'),fuori=nuovo('fuori-dal-vault');
  for(const t of ['../../x','__proto__','Tabella','../raccolta'])assert.throws(()=>A.leggiPreset(A.cartella(v),t),/Tipo di preset non valido/);
  fs.symlinkSync(fuori,path.join(v,'TUNING'));assert.throws(()=>A.cartella(v));assert.throws(()=>A.copiaDalProfilo(v,profiloPieno()));
  assert.deepEqual(fs.readdirSync(fuori),[],'niente si scrive fuori dal vault');}

 // Nei file niente percorsi: gli sfondi sono incorporati, e un vault spostato li ritrova.
 {const v=nuovo('vault-6'),p=profiloPieno();A.copiaDalProfilo(v,p);const dentro=fs.readFileSync(path.join(v,'TUNING','raccolta.json'),'utf8');
  for(const pezzo of [base,os.homedir(),'userData','/Users/','C:\\\\'])assert(!dentro.includes(pezzo),'nessun percorso nel file: '+pezzo);
  const spostato=path.join(base,'vault-6-spostato');fs.renameSync(v,spostato);assert.equal(A.leggi(A.cartella(spostato)),dentro,'il vault spostato ritrova la sua raccolta');}
 // Coi privilegi VERI dei canali (lib/sicurezza-app.js): la prima lettura può copiare in TUNING/ del vault; poi un canale di
 // lettura non scrive più, e nel profilo non scrive nessuno.
 {const Disco=require('../lib/permessi-disco'),Sic=require('../lib/sicurezza-app'),v=nuovo('vault-7'),dati=nuovo('dati-7'),p=path.join(dati,'tuning');
  fs.mkdirSync(p);A.salva(p,raccolta);const ctx={appDir:path.resolve(__dirname,'..'),userData:dati,temporanei:base,vault:v},con=(c,f)=>Disco.esegui(Sic.privilegi(c,{},ctx),f);
  assert.deepEqual(sole(con('stili:raccolta-leggi',()=>A.copiaDalProfilo(v,p))),{copiati:['raccolta.json'],illeggibili:[],diversi:[]},'la prima lettura copia');
  assert.equal(con('stili:raccolta-leggi',()=>A.leggi(A.cartella(v))),raccolta);
  assert.throws(()=>con('stili:raccolta-leggi',()=>A.salva(A.cartella(v),raccolta)),/negato/,'poi la lettura non scrive');
  assert(con('stili:raccolta-salva',()=>A.salva(A.cartella(v),raccolta)).ok,'il salvataggio sì, nel vault');
  assert.throws(()=>con('stili:raccolta-salva',()=>A.salva(p,raccolta)),/negato/,'e mai nel profilo');
  assert.throws(()=>con('stili:preset-salva',()=>A.salvaPreset(path.join(v,'Zaini'),'tabella',tabelle)),/negato/,'né altrove nel vault');}
 /* ⚠️ IL PACCHETTO NON PORTA TUNING/ (decisione dell'utente del 18 novembre 2026: l'esportazione «solo gli stili usati» si
    rimanda a quando esisterà l'esportazione degli zaini). Oggi il pacchetto `.studia.zip` è di UN CORSO (main.js, course:export:
    `zip` della cartella Corsi/<id> con cwd nella radice dei corsi): una TUNING/ piena in radice del vault non deve finirci, nemmeno
    un byte. Chi allarga il pacchetto se ne accorge qui. */
 {const {spawnSync}=require('node:child_process'),Pk=require('../lib/pacchetto'),C=require('../lib/corsi'),v=nuovo('vault-pacchetto'),segreto='SFONDO-PERSONALE-'+Math.random().toString(36).slice(2);
  fs.mkdirSync(path.join(v,'Corsi','botanica','MAPPE'),{recursive:true});fs.writeFileSync(path.join(v,'Corsi','botanica','_corso.md'),'---\ntitolo: Botanica\n---\n');fs.writeFileSync(path.join(v,'Corsi','botanica','01-foglie.md'),'# Foglie\n');
  fs.mkdirSync(path.join(v,'TUNING'));fs.writeFileSync(path.join(v,'TUNING','raccolta.json'),JSON.stringify({segreto}));fs.writeFileSync(path.join(v,'TUNING','preset-tabella.json'),segreto);
  const zip=path.join(base,'botanica'+Pk.EXT),{cmd,args}=Pk.comandoEsporta('botanica',zip,{appunti:true}),fatto=spawnSync(cmd,args,{cwd:C.radice(v)});assert.equal(fatto.status,0,String(fatto.stderr));
  const voci=spawnSync('unzip',['-Z1',zip]).stdout.toString().split('\n').filter(Boolean);assert(voci.includes('botanica/_corso.md'),'il corso c’è: '+voci);
  assert(!voci.some(x=>/(^|\/)TUNING(\/|$)/.test(x)),'nessuna voce di TUNING/ nel pacchetto: '+voci);
  const dentro=path.join(base,'estratto');fs.mkdirSync(dentro);spawnSync('unzip',['-q',zip,'-d',dentro]);
  const tutto=fs.readdirSync(dentro,{recursive:true}).map(f=>path.join(dentro,f)).filter(f=>fs.statSync(f).isFile()).map(f=>fs.readFileSync(f,'utf8')).join('\n');
  assert(!tutto.includes(segreto),'nemmeno un byte della raccolta nel pacchetto');}
 console.log('tuning-vault: la raccolta di TUNING nel vault, copiata una volta dal profilo e mai sopra quella del vault; tipo in lista bianca, collegamenti rifiutati, niente percorsi, niente TUNING/ nel pacchetto di un corso OK');
}finally{fs.rmSync(base,{recursive:true,force:true});}
