'use strict';
/* I preset di TUNING che non sono stili della community (interfaccia/preset-tuning.js): validazione,
   preinstallati protetti, nuovo e clona con nomi unici, serializzazione stabile, archivio su disco. */
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const P=require('../App/assets/interfaccia/preset-tuning'),T=require('../App/assets/appunti/tabelle'),A=require('../lib/stili-archivio');

// ---- Stili delle tabelle ------------------------------------------------------------------------
{
 const s0=P.vuoto('tabella'),tutti=P.elenco(s0);
 assert.deepEqual(tutti.map(v=>v.id),['semplice','griglia','intestazione','tratteggiata','codice']);
 assert(tutti.every(v=>v.protetto));
 assert(tutti.every(v=>!v.valore.background),'nessun preinstallato colora le celle: il testo segue il tema (scuro compreso)');
 assert(tutti.every(v=>!v.valore.headerBackground===!v.valore.headerColor),'un fondo dell’intestazione porta il suo testo, e viceversa');
 // Ogni preinstallato è uno stile che una tabella accetta e disegna.
 for(const v of tutti){assert.deepEqual(Object.keys(v.valore).filter(k=>!P.CHIAVI_TABELLA.includes(k)),[]);T.html({version:1,rows:[['a','b'],['c','d']],style:v.valore});}
 // Le chiavi sono quelle della tabella, più l'allineamento orizzontale (18 novembre 2026); niente altre voci di testo.
 assert.deepEqual([...P.CHIAVI_TABELLA].sort(),['align','background','borderColor','borderGap','borderMode','borderStyle','borderWidth','code','headerBackground','headerColor','verticalAlign']);
 // Dopo la fusione col ramo delle tabelle: ogni chiave di STILE_TABELLA è anche una chiave dei preset.
 if(T.STILE_TABELLA)assert.deepEqual(T.STILE_TABELLA.filter(k=>!P.CHIAVI_TABELLA.includes(k)),[],'STILE_TABELLA ha una chiave che i preset non conoscono');
 // «Allineamento»: sinistra, centro, destra; la tabella lo disegna in ogni cella.
 assert.deepEqual(P.valida('tabella',{align:'center',borderMode:'grid'}),{borderMode:'grid',align:'center'});
 assert(T.html({version:1,rows:[['a','b'],['c','d']],style:P.valida('tabella',{align:'right'})}).includes('text-align:right'));
 assert.throws(()=>P.valida('tabella',{align:'justify'}),/non supportato/);
 assert.throws(()=>P.valida('tabella',{font:'Arial'}),/non fa parte dello stile/);
 assert.throws(()=>P.valida('tabella',{borderWidth:9}),/non supportato/,'il giudice dei valori è valida() delle tabelle');
 assert.throws(()=>P.valida('tabella',{background:'rosso'}),/non supportato/);
 assert.throws(()=>P.valida('tabella',[]),/non valido/);
 assert.deepEqual(P.valida('tabella',{code:false,borderColor:'#000000',borderMode:'grid'}),{borderMode:'grid',borderColor:'#000000'},'ordine fisso, «false» tolto');
 assert.throws(()=>P.valida('ombra',{}),/Tipo di preset non valido/);

 // I preinstallati non si modificano né si eliminano.
 assert.throws(()=>P.salva(s0,{id:'griglia',nome:'Griglia',valore:{borderMode:'none'}}),/non si modificano/);
 assert.throws(()=>P.elimina(s0,'griglia'),/non si eliminano/);

 // Nuovo: il primo preinstallato, con un nome libero; diventa un preset solo salvando.
 const n1=P.nuovo(s0);assert.equal(n1.id,null);assert.equal(n1.nome,'Tabella personale');assert.deepEqual(n1.valore,tutti[0].valore);
 const s1=P.salva(s0,{...n1,id:'a1'});assert.equal(s0.voci.length,0,'salva non tocca lo stato di partenza');
 assert.equal(P.nuovo(s1).nome,'Tabella personale 2');
 // Clona: «(copia)», poi numerato; vale anche per un preinstallato.
 const c1=P.clona(s1,'griglia');assert.equal(c1.nome,'Griglia (copia)');assert.deepEqual(c1.valore,tutti[1].valore);
 const s2=P.salva(s1,{...c1,id:'a2'});assert.equal(P.clona(s2,'griglia').nome,'Griglia (copia) 2');
 assert.equal(P.clona(s2,'a1').nome,'Tabella personale (copia)');
 assert.equal(P.clona(s2,'a2').nome,'Griglia (copia) 2','la copia di una copia non accumula «(copia)»');
 assert.throws(()=>P.clona(s2,'nessuno'),/non più disponibile/);
 // Nomi unici, maiuscole a parte, preinstallati compresi; rinominare se stesso col suo nome va bene.
 assert.throws(()=>P.salva(s2,{id:'a3',nome:'  griglia ',valore:{}}),/Esiste già/);
 assert.throws(()=>P.salva(s2,{id:'a1',nome:'GRIGLIA (COPIA)',valore:{}}),/Esiste già/);
 const s3=P.salva(s2,{id:'a1',nome:'Tabella personale',valore:{borderMode:'none'}});assert.deepEqual(s3.voci.find(v=>v.id==='a1').valore,{borderMode:'none'});
 assert.throws(()=>P.salva(s2,{id:'a3',nome:' ',valore:{}}),/Dai un nome/);
 assert.throws(()=>P.salva(s2,{id:'a3',nome:'x'.repeat(41),valore:{}}),/al massimo 40/);
 assert.throws(()=>P.salva(s2,{id:'../x',nome:'Altro',valore:{}}),/Identificatore/);
 assert.throws(()=>P.salva(s2,{id:'a3',nome:'Altro',valore:{borderWidth:-1}}),/non supportato/);
 // Un nome lungo: la base si accorcia, il numero resta.
 const lungo='L'.repeat(40),s4=P.salva(s3,{id:'b1',nome:lungo,valore:{}});assert.equal(P.nomeUnico(s4,lungo),'L'.repeat(38)+' 2');assert.equal(P.clona(s4,'b1').nome.length,40);
 // Eliminare: le voci dell'utente sì.
 const s5=P.elimina(s4,'b1');assert(!s5.voci.some(v=>v.id==='b1'));assert.throws(()=>P.elimina(s5,'b1'),/non più disponibile/);

 // Serializzazione: stabile, leggibile in un diff, e torna uguale.
 const testo=P.scrivi(s3);assert.equal(testo,P.scrivi(P.leggi('tabella',testo)));assert(testo.endsWith('\n'));assert.deepEqual(P.leggi('tabella',testo),s3);
 assert(!testo.includes('"protetto"'),'i preinstallati non finiscono nel file');
 // Un file sbagliato è un errore DICHIARATO, mai una raccolta vuota.
 assert.throws(()=>P.leggi('tabella','{'),/non sono leggibili/);
 assert.throws(()=>P.leggi('tabella',JSON.stringify({...JSON.parse(testo),tipo:'disposizione'})),/non valido/);
 assert.throws(()=>P.leggi('tabella',JSON.stringify({...JSON.parse(testo),versione:2})),/più recente/);
 assert.throws(()=>P.leggi('tabella',JSON.stringify({...JSON.parse(testo),nuovo:1})),/serve una ZAINO più recente/);
 const doppio=JSON.parse(testo);doppio.voci.push({...doppio.voci[0],id:'z9'});assert.throws(()=>P.leggi('tabella',JSON.stringify(doppio)),/Due preset/);
 const rubato=JSON.parse(testo);rubato.voci[0].id='griglia';assert.throws(()=>P.leggi('tabella',JSON.stringify(rubato)),/Identificatore/,'una voce del file non può prendere il posto di un preinstallato');
 const campo=JSON.parse(testo);campo.voci[0].colore='#fff';assert.throws(()=>P.leggi('tabella',JSON.stringify(campo)),/sconosciuto/);
 const valore=JSON.parse(testo);valore.voci[0].valore={borderMode:'onde'};assert.throws(()=>P.leggi('tabella',JSON.stringify(valore)),/Preset «Tabella personale»/);
}

// ---- Disposizioni delle slide ---------------------------------------------------------------------
{
 const Dsp=require('../App/assets/presentazioni/disposizioni'),M=require('../App/assets/presentazioni/modello'),s0=P.vuoto('disposizione'),tutti=P.elenco(s0);
 assert.deepEqual(tutti.map(v=>[v.id,v.nome]),[['image-left','Immagine a sinistra'],['text-left','Testo a sinistra'],['image-top','Immagine sopra']],'i preinstallati sono le tre della scheda «Disposizione»');
 assert(tutti.every(v=>v.protetto));
 assert.throws(()=>P.salva(s0,{id:'image-top',nome:'Immagine sopra',valore:tutti[2].valore}),/non si modificano/);
 assert.throws(()=>P.elimina(s0,'image-left'),/non si eliminano/);
 const n=P.nuovo(s0);assert.equal(n.nome,'Layout personale');assert.deepEqual(n.valore,tutti[0].valore);
 assert.equal(P.leggi('disposizione',JSON.stringify({...s0,voci:[{id:'vecchio',nome:'Vecchio',valore:n.valore}]})).voci[0].valore.spazio,n.valore.spazio);
 const mia={...n.valore,testi:{...n.valore.testi,x:50,width:43},spazio:6},s1=P.salva(s0,{id:'d1',nome:n.nome,valore:mia});
 assert.equal(P.clona(s1,'image-top').nome,'Immagine sopra (copia)');assert.equal(P.nuovo(s1).nome,'Layout personale 2');
 assert.throws(()=>P.salva(s1,{id:'d2',nome:'testo a sinistra',valore:mia}),/Esiste già/);
 assert.throws(()=>P.salva(s1,{id:'d2',nome:'Larga',valore:{...mia,testi:{x:50,y:29,width:60,height:59}}}),/esce dalla slide/);
 const sconosciuto=JSON.parse(P.scrivi(s1));sconosciuto.voci[0].valore.colonne=2;
 assert.throws(()=>P.leggi('disposizione',JSON.stringify(sconosciuto)),/serve una ZAINO più recente/);
 const testo=P.scrivi(s1);assert.deepEqual(P.leggi('disposizione',testo),s1);
 // Quello che sta nel file PRESENTA lo usa così com'è.
 const slide={blocks:[{id:'T',type:'title'},{id:'i',type:'image'},{id:'a',type:'text'}]},box=M.disponi(slide,P.leggi('disposizione',testo).voci[0].valore);
 assert.deepEqual(box.find(v=>v.id==='a').box,{x:50,y:29,width:43,height:53});
 assert.deepEqual(M.disponi(slide,tutti[1].valore),M.disponi(slide,'text-left'),'il preinstallato di TUNING è la disposizione di PRESENTA');
 assert.equal(Dsp.PRESET['image-left'].nome,tutti[0].nome);
}

// Il formato dipende dai dati: la 1.5 legge anche percentuali frazionarie.
{
 const tipo='disposizione',vuoto=P.vuoto(tipo);
 const storico={id:'storia',nome:'Storia',valore:{...P.nuovo(vuoto).valore,spazio:10.5}};
 const v1={...vuoto,voci:[storico]},aperto=P.leggi(tipo,JSON.stringify(v1));
 const file=s=>JSON.parse(P.scrivi(s));
 assert.deepEqual(file(vuoto),vuoto);
 assert.deepEqual(file(P.salva(aperto,storico)),v1);
 const rinominato=P.salva(aperto,{...storico,nome:'Storia antica'});
 assert.equal(file(rinominato).versione,1);
 assert.equal(file(P.salva(rinominato,{...P.clona(rinominato,'storia'),id:'copia'})).versione,1);
 const conPixel=px=>({id:'ottica',nome:'Ottica',valore:{...storico.valore,spazio:px/7.2},spazioPx:px});
 // 13 px tornano esattamente a 13 anche passando dal campo percentuale della 1.5.
 const compatibile=P.salva(aperto,conPixel(13));
 assert.equal(file(compatibile).versione,1);
 assert.equal(file(compatibile).voci[1].valore.spazio*7.2,13);
 // Due pixel distinti possono dare lo stesso Number in percentuale.
 assert.notEqual((15/7.2)*7.2,15);
 const mista=P.salva(aperto,conPixel(15)),suDisco=file(mista);
 assert.equal(suDisco.versione,2);assert.equal(suDisco.voci[1].valore.spazioPx,15);
 const riletta=P.leggi(tipo,JSON.stringify(suDisco));
 assert.deepEqual(riletta.voci[0].valore,storico.valore,'anche la percentuale v1 resta esatta nella raccolta mista');
 const ottica=P.elenco(riletta).find(v=>v.id==='ottica');
 assert.equal(ottica.spazioPx,15);assert.equal(ottica.valore.spazio,15/7.2);
 assert.equal(file(P.salva(riletta,{id:ottica.id,nome:'Ottica nuova',valore:ottica.valore})).voci[1].valore.spazioPx,15);
 assert.equal(file(P.salva(riletta,{...P.clona(riletta,'ottica'),id:'clone'})).voci[2].valore.spazioPx,15);
 assert.deepEqual(file(P.elimina(riletta,'ottica')),v1);
 const ambigua=JSON.parse(JSON.stringify(suDisco));ambigua.voci[1].valore.spazio=0;
 assert.throws(()=>P.leggi(tipo,JSON.stringify(ambigua)),/Spazio/);
 const futura=JSON.stringify({...suDisco,versione:3});assert.throws(()=>P.leggi(tipo,futura),/più recente/);
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-layout-v1-'));
 try{
  const raw='\uFEFF'+JSON.stringify(v1,null,4).replace(/\n/g,'\r\n')+'\r\n';
  A.salvaPreset(dir,tipo,raw);
  const letto=P.leggi(tipo,A.leggiPreset(dir,tipo));
  A.salvaPreset(dir,tipo,P.scrivi(P.salva(letto,storico)));
  assert.equal(A.leggiPreset(dir,tipo),raw,'un Salva invariato conserva anche tutti i byte originali');
  A.salvaPreset(dir,tipo,P.scrivi(mista));assert.deepEqual(JSON.parse(A.leggiPreset(dir,tipo)),suDisco);
  fs.writeFileSync(path.join(dir,'preset-disposizione.json'),futura);
  assert.throws(()=>A.salvaPreset(dir,tipo,P.scrivi(mista)),/Non lo sovrascrivo/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}

// ---- L’archivio (nel vault, in TUNING/, dal 18 novembre 2026: qui una cartella qualunque) ------------------------------
{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-preset-'));
 try{
  assert.equal(A.leggiPreset(dir,'tabella'),null,'nessun file: nessun preset dell’utente');
  const s=P.salva(P.vuoto('tabella'),{id:'x1',nome:'Mia',valore:{borderMode:'grid'}}),testo=P.scrivi(s);
  assert.deepEqual(A.salvaPreset(dir,'tabella',testo),{ok:true});assert.equal(A.leggiPreset(dir,'tabella'),testo);
  assert(fs.existsSync(path.join(dir,'preset-tabella.json')));
  assert.throws(()=>A.salvaPreset(dir,'tabella','{"formato":"altro"}'),/non valido/);
  assert.throws(()=>A.leggiPreset(dir,'../raccolta'),/Tipo di preset non valido/);
  // Un file guasto resta com'è: leggerlo è un errore, e salvarci sopra pure.
  fs.writeFileSync(path.join(dir,'preset-tabella.json'),'{guasto');
  assert.throws(()=>A.leggiPreset(dir,'tabella'),/non sono leggibili/);
  assert.throws(()=>A.salvaPreset(dir,'tabella',testo),/Non lo sovrascrivo/);
  assert.equal(fs.readFileSync(path.join(dir,'preset-tabella.json'),'utf8'),'{guasto');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
// ---- I confini del disco dei due canali IPC (lib/sicurezza-app.js) ------------------------------
{
 const Disco=require('../lib/permessi-disco'),Sicurezza=require('../lib/sicurezza-app');
 // I preset stanno nel VAULT, in TUNING/ (18 novembre 2026), non più nel profilo.
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-preset-ipc-')),profilo=path.join(dir,'dati'),vault=path.join(dir,'vault'),archivio=path.join(vault,'TUNING'),ctx={appDir:path.resolve(__dirname,'..'),userData:profilo,temporanei:dir,vault};
 const con=(canale,f)=>Disco.esegui(Sicurezza.privilegi(canale,{},ctx),f),testo=P.scrivi(P.salva(P.vuoto('tabella'),{id:'x1',nome:'Mia',valore:{}}));
 try{
  fs.mkdirSync(profilo);fs.mkdirSync(vault);
  assert.equal(con('stili:preset-leggi',()=>A.leggiPreset(archivio,'tabella')),null);
  assert(con('stili:preset-salva',()=>A.salvaPreset(archivio,'tabella',testo)).ok);assert.equal(con('stili:preset-leggi',()=>A.leggiPreset(archivio,'tabella')),testo);
  assert.throws(()=>con('stili:preset-leggi',()=>A.salvaPreset(archivio,'tabella',testo)),/negato/,'il canale di lettura non scrive');
  assert.throws(()=>con('stili:preset-salva',()=>A.salvaPreset(path.join(dir,'altro'),'tabella',testo)),/negato/,'si scrive solo in TUNING/ del vault');
  assert.throws(()=>con('stili:preset-salva',()=>A.salvaPreset(path.join(profilo,'tuning'),'tabella',testo)),/negato/,'e non più nel profilo');
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
console.log('✓ preset di TUNING: tabelle e disposizioni (validazione, protetti, nuovo, clona, nomi unici, file)');
