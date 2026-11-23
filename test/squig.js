'use strict';
const A=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const S=require('../App/assets/squig/catalogo'),Q=require('../App/assets/squig/tratti'),V=require('../App/assets/presentazioni/vettori'),M=require('../App/assets/presentazioni/modello'),R=require('../App/assets/interfaccia/stili-raccolta'),C=require('../lib/stili-community'),D=require('../App/assets/mappa/disegna'),L=require('../App/assets/mappa/layouts'),P=require('../lib/presentazioni'),X=require('../lib/presentazioni-export'),valida=require('../lib/validate').validatePresentazione;
(async()=>{
 await S.prepara();A.equal(S.catalogo.length,155);
 for(const d of S.catalogo)for(const fattore of [.5,1,1.5]){
  const s=S.nuova(d.kind);s.larghezza=Math.max(16,Math.min(2000,s.larghezza*fattore));s.altezza=Math.max(16,Math.min(2000,s.altezza*fattore));
  const svg=S.disegno(s);A(V.valida(svg),d.kind);A(svg.nodes.length,d.kind);A.deepEqual(svg,S.disegno(s),'tratti stabili tra riaperture: '+d.kind);
 }
 const s=S.nuova();s.proprieta.label='<script>alert("x")</script>';const h=V.html(S.disegno(s));A(!h.includes('<script>'));A(h.includes('&lt;'));
 for(const patch of [{componente:'__proto__'},{tema:'__proto__'},{larghezza:Infinity},{altezza:0},{seme:-1},{proprieta:{label:'a'.repeat(10001)}},{proprieta:{onclick:'alert(1)'}},{proprieta:{variant:'html'}},{proprieta:{icon:'left',glyph:'non-esiste'}}])A.throws(()=>S.disegno({...s,...patch}));
 for(const d of S.catalogo)for(const k of d.multilinea){
  A(d.controls.some(c=>c.key===k&&c.type==='text'),d.kind+' · '+k);
 }
 const righe=svg=>svg.nodes.filter(n=>n.tag==='text');
 const passo=(svg,nomi)=>nomi.map(t=>Number(righe(svg).find(n=>n.text===t).attrs.y));
 for(const [tipo,campo,storico] of [['sticky','label',18.9],['textarea','placeholder',18.9],['hero-minimal','headline',44.64],['mobile-onboarding','title',35.3]]){
  const a=S.nuova(tipo);
  a.proprieta[campo]='Prima\nSeconda';
  const standard=S.disegno(a);
  const posizione=passo(standard,['Prima','Seconda']);
  A(Math.abs(posizione[1]-posizione[0]-storico)<1e-9,tipo+' · spaziatura storica');
  a.proprieta.interlinea=2;
  const salvato=S.disegno(a),riaperto=S.disegno(JSON.parse(JSON.stringify(salvato)).squig);
  A.deepEqual(riaperto,salvato,tipo+' · interlinea e SVG dopo la riapertura');
  A(V.valida(salvato),tipo);
  const nuovo=passo(salvato,['Prima','Seconda']),dimensione=Number(righe(salvato).find(n=>n.text==='Prima').attrs['font-size']);
  A(Math.abs(nuovo[1]-nuovo[0]-dimensione*2)<1e-9,tipo+' · interlinea modificata');
 }
 const nota=S.nuova('sticky');nota.proprieta.label='Una\r\n\r\nTre';nota.proprieta.interlinea=1.6;
 const pos=passo(S.disegno(nota),['Una','Tre']);A(Math.abs(pos[1]-pos[0]-44.8)<1e-9,'la riga vuota occupa spazio');
 for(const interlinea of [null,'1.6',0,.99,2.01,Infinity,NaN]){
  const config={...nota,proprieta:{...nota.proprieta,interlinea}};
  A(!Q.configurazioneValida(config));A.throws(()=>S.disegno(config));
 }
 const pulsante=S.nuova('button');pulsante.proprieta.interlinea=1.6;
 A(!Q.configurazioneValida(pulsante));A.throws(()=>S.disegno(pulsante));
 const dannoso=S.disegno(S.nuova());dannoso.nodes.push({tag:'script',attrs:{},children:[]});A(!V.valida(dannoso));
 const raccolta=R.iniziale(()=>null),nuovi=raccolta.stili.filter(r=>r.id.includes('-squig-'));A.equal(nuovi.length,3);
 for(const r of nuovi){C.leggi(JSON.stringify(r.pacchetto),r.pacchetto.tipo);A(R.preinstallato(r));}
 const vecchia={versione:1,presetProtetti:true,stili:raccolta.stili.filter(r=>!r.id.includes('-squig-'))};A.equal(R.leggi(JSON.stringify(vecchia)).stili.length,raccolta.stili.length);A(R.leggi(JSON.stringify({...vecchia,presetProtetti:false})).stili.filter(r=>r.id.includes('-squig-')).every(r=>!r.nascosto),'nuovi preset visibili anche migrando la prima raccolta');
 const nascosta=R.cambia(raccolta,{tipo:'visibilita',id:nuovi[0].id,nascosto:true});A(R.leggi(JSON.stringify(nascosta)).stili.find(r=>r.id===nuovi[0].id).nascosto);
 const mappa=nuovi.find(r=>r.pacchetto.tipo==='mappa').pacchetto.stile,grafo={nodi:[{id:'uno',testo:'Squig',origine:'utente'}],archi:[]};
 const markup=D.svg(L.run(grafo,{}),{aspetto:mappa}).markup;A(markup.includes('mcontorno-squig'));A(markup.includes('mriempimento-squig'));A(markup.includes('Patrick Hand'));A(!markup.includes('stroke-dasharray='),'bordo continuo anche per i nodi utente');A(!D.svg(L.run(grafo,{}),{aspetto:{...mappa,tratto:'regolare'}}).markup.includes('mcontorno-squig'));
 A.equal(Q.contorno(150,70,{seme:12}),Q.contorno(150,70,{seme:12}));A.notEqual(Q.contorno(150,70,{seme:12}),Q.contorno(150,70,{seme:13}));
 const cartella=fs.mkdtempSync(path.join(os.tmpdir(),'zaino-squig-'));
 try{
  require('../lib/zaini').crea(cartella,'Scienze');let d=await P.crea(cartella,'scienze','Squig offline'),sid=d.stacks[0].slides[0].id;
  const drawing=S.disegno({...S.nuova('button'),proprieta:{label:'Procedi',variant:'outline'}});
  d=M.applica(d,{tipo:'inserisciBlocco',slideId:sid,block:{type:'drawing',slot:'body',drawing,style:{box:{x:20,y:30,width:40,height:20}}}});
  d=M.applica(d,{tipo:'inserisciComune',slideId:sid,type:'navbar'});
  let nav=d.stacks[0].slides[0].blocks.find(b=>b.type==='navbar');d=M.applica(d,{tipo:'blocco',slideId:sid,blockId:nav.id,block:require('../App/assets/interfaccia/stili').bloccoNavbar(nav,nuovi.find(r=>r.pacchetto.tipo==='navbar').pacchetto.stile)});
  const adesivo=S.disegno(nota);
  d=M.applica(d,{tipo:'inserisciBlocco',slideId:sid,block:{type:'drawing',slot:'body',drawing:adesivo,style:{box:{x:20,y:55,width:30,height:15}}}});
  A.equal(d.schemaVersion,4);
  A(valida(d).ok,JSON.stringify(valida(d).errors));d=await P.salva(cartella,'scienze',d,d.revision);const letto=P.leggi(cartella,'scienze',d.id);A.deepEqual(letto.stacks[0].slides[0].blocks.find(b=>b.type==='drawing').drawing,drawing);
  A.deepEqual(letto.stacks[0].slides[0].blocks.find(b=>b.drawing?.squig?.componente==='sticky').drawing,adesivo);
  const out=await X.esporta(cartella,'scienze',d.id,cartella,d.revision,P.impronta(d)),html=fs.readFileSync(path.join(out.cartella,'index.html'),'utf8');A(html.includes('Procedi'));A(html.includes('>Una</text>')&&html.includes('>Tre</text>'));A(html.includes('presenta-squig-cornice'));A(html.includes('Patrick Hand'));A(!html.includes('catalogo.js'),'l’export usa i vettori salvati senza caricare il catalogo');
  for(const f of ['fonts/PatrickHand-Regular.ttf','fonts/OFL-PatrickHand.txt','licenze/squig.txt','licenze/phosphor-icons.txt','licenze/roughjs.txt'])A(fs.statSync(path.join(out.cartella,f)).size>500,f);
 }finally{fs.rmSync(cartella,{recursive:true,force:true});}
 console.log('✓ Squig: 155 componenti × 3 misure, SVG sicuri e stabili, 3 stili coordinati, migrazione, mappe, salvataggio, font e licenze nell’export offline.');
})().catch(e=>{console.error(e);process.exitCode=1;});
