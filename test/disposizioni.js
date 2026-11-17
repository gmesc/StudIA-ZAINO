'use strict';
/* Le disposizioni delle slide come dati (presentazioni/disposizioni.js): le tre di sempre danno gli
   STESSI riquadri della formula di prima, numero per numero; quelle dell'utente si validano. */
const assert=require('node:assert/strict'),D=require('../App/assets/presentazioni/disposizioni'),M=require('../App/assets/presentazioni/modello');

/* L'oracolo: `disponi` com'era fino al 18 novembre 2026 (modello.js), senza gli oggetti comuni. */
function vecchia(s,modo){
 const iniziale=()=>({x:7,y:6,width:86,height:18});
 const media=s.blocks.filter(b=>['image','video','audio'].includes(b.type)),testi=s.blocks.filter(b=>b.type!=='title'&&!media.includes(b));
 return s.blocks.map(b=>{if(b.type==='title')return {id:b.id,box:iniziale(b)};const gruppo=media.includes(b)?media:testi,i=gruppo.indexOf(b),immagine=media.includes(b),sinistra=modo==='image-left'?immagine:!immagine;
  const box=modo==='image-top'?{x:7,y:immagine?27+i*30/gruppo.length:62+i*30/gruppo.length,width:86,height:27/gruppo.length}:modo==='text-only'?{x:7,y:28+s.blocks.filter(x=>x.type!=='title').indexOf(b)*60/(s.blocks.length-1),width:86,height:56/(s.blocks.length-1)}:{x:sinistra?7:53,y:29+i*59/gruppo.length,width:40,height:55/gruppo.length};
  return {id:b.id,box};});
}
// Slide di ogni forma: da 0 a 4 immagini (di tre tipi) e da 0 a 4 testi, mescolati, con e senza titolo.
const tipiMedia=['image','video','audio'],tipiTesto=['text','list','math','shape','table'],slide=[];
for(const titolo of [true,false])for(let m=0;m<=4;m++)for(let t=0;t<=4;t++){
 if(!m&&!t&&!titolo)continue;const blocks=[];if(titolo)blocks.push({id:'T',type:'title'});
 for(let k=0;k<Math.max(m,t);k++){if(k<t)blocks.push({id:'t'+k,type:tipiTesto[k%5]});if(k<m)blocks.push({id:'m'+k,type:tipiMedia[k%3]});}
 if(m+t>2)blocks.reverse();slide.push({blocks});
}
let confronti=0;
for(const s of slide)for(const modo of ['image-left','text-left','image-top','text-only']){
 // text-only senza titolo: la sola differenza voluta (prima divideva per «oggetti − 1»).
 if(modo==='text-only'&&!s.blocks.some(b=>b.type==='title'))continue;
 assert.deepEqual(D.scatole(s.blocks,modo),vecchia(s,modo),modo+' · '+s.blocks.map(b=>b.type).join(','));
 assert.deepEqual(M.disponi({blocks:s.blocks},modo),vecchia(s,modo),'M.disponi passa dai dati: '+modo);confronti++;
}
assert(confronti>150,'confronti fatti: '+confronti);
// Con navbar e numero di pagina: stessa proiezione nell'area utile, ora anche per una disposizione dell'utente.
{
 const comune={id:'nav',type:'navbar',orientation:'horizontal',style:{box:{x:7,y:2,width:86,height:6}}},s={blocks:[{id:'T',type:'title'},{id:'a',type:'text'},{id:'i',type:'image'},comune]};
 const mia={...D.PRESET['image-left'].valore,spazio:4};
 assert.deepEqual(M.disponi(s,mia),M.disponi(s,'image-left'),'un oggetto uguale a un preinstallato dà gli stessi riquadri, anche con gli oggetti comuni');
 assert.deepEqual(M.disponi(s,'image-left').find(v=>v.id==='nav').box,comune.style.box,'la navbar non si muove');
}
// Senza zona delle immagini: tutto in colonna, nell'ordine della slide.
{
 const d={titolo:{x:5,y:5,width:90,height:15},immagini:null,testi:{x:5,y:25,width:90,height:70},spazio:2},r=D.scatole([{id:'T',type:'title'},{id:'i',type:'image'},{id:'a',type:'text'}],d);
 assert.deepEqual(r.map(v=>v.box),[{x:5,y:5,width:90,height:15},{x:5,y:25,width:90,height:34},{x:5,y:60,width:90,height:34}]);
}
// Le disposizioni dell'utente: errori dichiarati, mai riquadri fuori dalla slide.
const base=D.PRESET['image-left'].valore;
assert.deepEqual(D.valida(JSON.parse(JSON.stringify(base))),{...base,titolo:{...base.titolo},immagini:{...base.immagini},testi:{...base.testi}});
assert.throws(()=>D.valida({...base,testi:{x:60,y:29,width:45,height:59}}),/Testi: la zona esce dalla slide/);
assert.throws(()=>D.valida({...base,titolo:{x:7,y:6,width:1,height:18}}),/Titolo: la zona esce/);
assert.throws(()=>D.valida({...base,immagini:{x:7,y:29,width:40}}),/Immagini: manca un numero/);
assert.throws(()=>D.valida({...base,immagini:{x:'7',y:29,width:40,height:59}}),/manca un numero/);
assert.throws(()=>D.valida({...base,testi:{...base.testi,z:1}}),/campo «z» sconosciuto/);
assert.throws(()=>D.valida({...base,colonne:2}),/serve una ZAINO più recente/);
assert.throws(()=>D.valida({...base,spazio:-1}),/da 0 in su/);
assert.throws(()=>D.valida({...base,spazio:58}),/più alto della zona/);
assert.throws(()=>D.valida(null),/non valida/);
assert.throws(()=>D.scatole([],'a-caso'),/non disponibile/);
assert.throws(()=>M.disponi({blocks:[{id:'a',type:'text'}]},{...base,spazio:'4'}),/da 0 in su/,'PRESENTA rifiuta una disposizione guasta prima di spostare qualcosa');
// Ogni riquadro di un preinstallato è un riquadro valido per PRESENTA, fino a quattro oggetti per zona.
for(const id of D.OFFERTE)for(const s of slide.filter(s=>s.blocks.filter(b=>b.type!=='title').length<=4))for(const v of D.scatole(s.blocks,id)){const b=v.box;assert(b.x>=0&&b.y>=0&&b.width>=2&&b.height>=2&&b.x+b.width<=100.001&&b.y+b.height<=100.001,id+' '+JSON.stringify(b));}
// La miniatura d'esempio: titolo, un'immagine, due testi.
assert.deepEqual(D.esempio('image-top').map(v=>v.tipo),['title','image','text','text']);
assert.deepEqual(D.OFFERTE,['image-left','text-left','image-top']);
console.log('✓ disposizioni come dati: '+confronti+' slide identiche alla formula di prima; zone e spazio validati');
