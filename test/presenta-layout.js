'use strict';
/* PRESENTA › LAYOUT (richiesta dell'utente del 18 novembre 2026): un layout — una disposizione preinstallata o fatta in
   TUNING — si applica a QUESTA slide o a TUTTE, in un passo solo di annulla, con l'operazione `disponiSlide` del modello. */
const A=require('node:assert/strict'),M=require('../App/assets/presentazioni/modello'),D=require('../App/assets/presentazioni/disposizioni');
let n=0;const id=()=>'id'+(++n);
let d=M.crea('z','Prova',id);
const s0=d.stacks[0].slides[0].id;
d=M.applica(d,{tipo:'inserisciBlocco',slideId:s0,block:{type:'shape',slot:'body',shape:'rectangle',style:{color:'#0f766e'}}},id);
d=M.applica(d,{tipo:'inserisciBlocco',slideId:s0,block:{type:'text',slot:'body',markdown:'Testo'}},id);
d=M.applica(d,{tipo:'aggiungiSlide',slideId:s0},id);
const slide=()=>d.stacks.flatMap(p=>p.slides),altra=slide().find(s=>s.id!==s0);
d=M.applica(d,{tipo:'inserisciBlocco',slideId:altra.id,block:{type:'text',slot:'body',markdown:'Altro'}},id);
A.equal(slide().length,2,'due slide');
const atteso=s=>M.disponi(s,'image-top').map(v=>JSON.stringify(v.box));
// Questa slide: cambia solo lei.
let prima=JSON.stringify(slide().find(s=>s.id!==s0).blocks.map(b=>b.style?.box));
let e=M.applica(d,{tipo:'disponiSlide',slideId:s0,modo:'image-top'},id);
const unica=e.stacks.flatMap(p=>p.slides);
A.deepEqual(unica.find(s=>s.id===s0).blocks.map(b=>JSON.stringify(b.style.box)),atteso(slide().find(s=>s.id===s0)),'questa slide prende i riquadri del layout');
A.equal(unica.find(s=>s.id===s0).layout,'free');A.equal(JSON.stringify(unica.find(s=>s.id!==s0).blocks.map(b=>b.style?.box)),prima,'l’altra non cambia');
// Tutte le slide, in un'operazione.
e=M.applica(d,{tipo:'disponiSlide',slideId:s0,modo:'image-top',tutte:true},id);
for(const s of e.stacks.flatMap(p=>p.slides))A.deepEqual(s.blocks.map(b=>JSON.stringify(b.style.box)),atteso(slide().find(x=>x.id===s.id)),'tutte le slide: '+s.id);
// Un layout fatto in TUNING (una disposizione come dati) vale come i preinstallati.
const mio=D.valida({...D.PRESET['image-left'].valore});
e=M.applica(d,{tipo:'disponiSlide',slideId:s0,modo:mio,tutte:true},id);
for(const s of e.stacks.flatMap(p=>p.slides))A.deepEqual(s.blocks.map(b=>JSON.stringify(b.style.box)),M.disponi(slide().find(x=>x.id===s.id),mio).map(v=>JSON.stringify(v.box)),'disposizione dell’utente: '+s.id);
// Un passo solo di annulla.
const storia=M.cronologia(d);storia.applica({tipo:'disponiSlide',slideId:s0,modo:'image-top',tutte:true});A.equal(storia.annullabile,true);storia.annulla();A.equal(JSON.stringify(storia.documento.stacks),JSON.stringify(d.stacks),'un Annulla toglie il layout da tutte le slide');
console.log('presenta-layout: un layout su questa slide o su tutte, preinstallato o di TUNING, in un passo di annulla OK');
