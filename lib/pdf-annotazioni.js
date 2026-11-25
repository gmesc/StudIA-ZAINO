'use strict';
const path=require('node:path'),{createHash,randomUUID}=require('node:crypto'),D=require('./permessi-disco'),fs=D.fs,A=require('./appunti'),F=require('./fonti'),M=require('../App/assets/fonti/annotazioni');
// L'impronta segue anche una rinomina; lo stesso documento nei due split
// condivide il registro. Una revisione impedisce di sovrascrivere un'altra vista.
async function fonte(v,z,file){
 require('./fonti-ai').verifica(v,z);const originale=F.percorso(v,z,file);
 if(!originale||!file.toLowerCase().endsWith('.pdf'))throw Error('Fonte PDF non disponibile.');
 const p=D.percorso(v,originale),st=await fs.promises.stat(p);if(st.size>128*1024*1024)throw Error('Le annotazioni supportano PDF fino a 128 MB.');
 const bytes=await fs.promises.readFile(p),id=createHash('sha256').update(bytes).digest('hex');
 const note=A.dir(v,z);
 return {p,bytes,id,registro:D.percorso(v,path.join(note,'_annotazioni-pdf',id+'.json')),
  interlinee:D.percorso(v,path.join(note,'_interlinee-pdf',id+'.json'))};
}
function leggiJson(file,massimo){
 try{
  if(fs.statSync(file).size>massimo)throw Error('Registro delle annotazioni troppo grande.');
  return JSON.parse(fs.readFileSync(file,'utf8'));
 }catch(e){if(e.code==='ENOENT')return undefined;throw e;}
}
function elencoInterlinee(d){
 return d.segni.filter(s=>s.lineHeight!==undefined).map(({id,tipo,lineHeight})=>[id,tipo,lineHeight]);
}
function leggiInterlinee(file){
 const dati=leggiJson(file,512*1024);
 if(dati===undefined)return;
 if(dati?.versione!==1||!Number.isSafeInteger(dati.revisione)||dati.revisione<0||!Array.isArray(dati.voci)||dati.voci.length>2000)
  throw Error('Registro delle interlinee PDF non valido.');
 const ids=new Set();
 for(const voce of dati.voci){
  if(!Array.isArray(voce)||voce.length!==3)throw Error('Interlinea PDF non valida.');
  const [id,tipo,h]=voce;
  if(typeof id!=='string'||!/^[-\w]{1,80}$/.test(id)||ids.has(id)||!['testo','postit'].includes(tipo)||!Number.isFinite(h)||h<1||h>2)
   throw Error('Interlinea PDF non valida.');
  ids.add(id);
 }
 return dati;
}
function esclusiva(f,fn){
 return require('./lucchetto-scrittura').esegui(path.join(path.dirname(f.interlinee),'lucchetti'),f.id,fn,
  {occupato:'Un altro editor sta salvando le annotazioni PDF. Riprova.',attesaMs:1500});
}
function contenuto(f){
 const raw=leggiJson(f.registro,8*1024*1024),salvate=leggiInterlinee(f.interlinee);
 if(raw===undefined)return {documento:M.vuoto(),salvate};
 const documento=M.valida(raw),voci=elencoInterlinee(documento);
 // La 1.5 riscrive tutti i segni e scarta gli attributi sconosciuti. Conserva ID e tipo.
 if(raw.interlineeComplete!==true&&!voci.length&&salvate&&documento.revisione>salvate.revisione){
  const perId=new Map(salvate.voci.map(([id,tipo,h])=>[id,{tipo,h}]));
  for(const s of documento.segni){
   const stile=perId.get(s.id);
   if(stile&&stile.tipo===s.tipo)s.lineHeight=stile.h;
  }
 }else if((raw.interlineeComplete===true||voci.length)&&
          (JSON.stringify(voci)!==JSON.stringify(salvate?.voci??[])||salvate?.revisione>documento.revisione)){
  // Include i registri scritti prima della protezione e un salvataggio interrotto.
  return {documento,salvate,daProteggere:{versione:1,revisione:documento.revisione,voci}};
 }
 return {documento,salvate};
}
function leggiProtetto(f){
 const stato=contenuto(f);
 if(stato.daProteggere){
  A.writeAtomic(f.interlinee,JSON.stringify(stato.daProteggere));
  stato.salvate=stato.daProteggere;
 }
 return stato;
}
async function leggi(v,z,file){
 const f=await fonte(v,z,file),stato=contenuto(f);
 const effettivo=stato.daProteggere?await esclusiva(f,()=>leggiProtetto(f)):stato;
 return {id:f.id,...effettivo.documento};
}
async function salva(v,z,file,id,dati){
 const d=M.valida(dati),f=await fonte(v,z,file);if(f.id!==id)throw Error('Il PDF è cambiato: riaprilo prima di annotare.');
 return esclusiva(f,()=>scrivi(f,d));
}
function scrivi(f,d){
 const {documento:prima,salvate}=leggiProtetto(f);
 if(prima.revisione!==d.revisione){
  // La prima rinomina può essere già riuscita. Un ritentativo identico conferma
  // la stessa revisione dopo aver ripristinato la protezione.
  if(prima.revisione===d.revisione+1&&JSON.stringify(prima.segni)===JSON.stringify(d.segni))return {id:f.id,...prima};
  throw Error('Le annotazioni sono cambiate in un’altra vista. Riapri il documento per aggiornarle.');
 }
 d.revisione++;
 const voci=elencoInterlinee(d);
 const completo=voci.length||salvate?{...d,interlineeComplete:true}:d;
 const json=JSON.stringify(completo,null,2)+'\n';if(Buffer.byteLength(json)>8*1024*1024)throw Error('Registro delle annotazioni troppo grande. Riduci il numero di segni.');
 fs.mkdirSync(path.dirname(f.registro),{recursive:true});
 if(JSON.stringify(voci)===JSON.stringify(salvate?.voci??[])){
  A.writeAtomic(f.registro,json);
 }else{
  // Prepara entrambi i contenuti prima della pubblicazione. Se la seconda rinomina
  // fallisce, il registro principale è completo e la riapertura ripristina la protezione.
  fs.mkdirSync(path.dirname(f.interlinee),{recursive:true});
  const tmp=f.interlinee+'.tmp-'+randomUUID();
  A.writeAtomic(tmp,JSON.stringify({versione:1,revisione:d.revisione,voci}));
  try{A.writeAtomic(f.registro,json);fs.renameSync(tmp,f.interlinee);}
  finally{try{fs.unlinkSync(tmp);}catch(e){if(e.code!=='ENOENT')throw e;}}
 }
 return {id:f.id,...d};
}
async function esporta(v,z,file){
 const f=await fonte(v,z,file),d=contenuto(f).documento,{PDFDocument,rgb,LineCapStyle,StandardFonts}=require('pdf-lib'),pdf=await PDFDocument.load(f.bytes),pages=pdf.getPages(),font=await pdf.embedFont(StandardFonts.Helvetica);
 // Il TTF è per l'export: il decoder WOFF2 di fontkit rompe il subset dei glifi.
 const caratteri={zaino:font};if(d.segni.some(s=>M.haTesto(s)&&s.fontUi==='atkinson')){pdf.registerFontkit(require('@pdf-lib/fontkit'));caratteri.atkinson=await pdf.embedFont(await fs.promises.readFile(path.join(__dirname,'../App/assets/presentazioni/fonts/AtkinsonHyperlegible-Regular.ttf')),{subset:true});}
 for(const s of d.segni){const p=pages[s.pagina-1];if(!p)throw Error('Una pagina annotata non esiste più.');const c=s.colore.slice(1),color=rgb(...[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)/255));
  if(M.haTesto(s)){
   const carattere=caratteri[s.fontUi||'zaino'];
   try{
    const disponibili=new Set(carattere.getCharacterSet());for(const lettera of s.testo){if(!'\n\r'.includes(lettera)&&!disponibili.has(lettera.codePointAt(0)))throw Error('carattere non disponibile: '+lettera);}
    const righe=M.righe(s,t=>carattere.widthOfTextAtSize(t,s.fontSize));
    if(s.tipo==='postit'){const r=M.riquadro(s,righe.length),f=s.fondo.slice(1);p.drawRectangle({x:r.x,y:r.y,width:r.w,height:r.h,color:rgb(...[0,2,4].map(i=>parseInt(f.slice(i,i+2),16)/255)),opacity:s.opacita});}
    p.drawText(righe.join('\n'),{x:s.punti[0][0],y:s.punti[0][1],font:carattere,size:s.fontSize,lineHeight:M.passoRiga(s),color,opacity:s.opacita});
   }catch(e){throw Error('Impossibile esportare il testo con il font scelto: '+e.message);}continue;
  }
  // Un solo tratto per segno: sovrapporre segmenti separati scurirebbe
  // le giunture quando l'opacità è inferiore al 100%.
  const percorso=M.percorso(s,true);
  for(const pieno of M.pieni(s)){const d=M.percorsoPunti([pieno.map(([x,y])=>[x,-y])])+' Z';p.drawSvgPath(d,{x:0,y:0,color,opacity:s.opacita});}
  p.drawSvgPath(percorso,{x:0,y:0,borderColor:color,borderWidth:s.spessore,borderOpacity:s.opacita,borderLineCap:LineCapStyle.Round});
 }
 return {originale:f.p,bytes:await pdf.save()};
}
module.exports={leggi,salva,esporta};
