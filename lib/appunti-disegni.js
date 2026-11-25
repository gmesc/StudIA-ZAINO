'use strict';
// Ogni aggiornamento crea una nuova coppia SVG/PNG: Undo conserva gli originali.
const path=require('node:path'),{randomUUID}=require('node:crypto'),{pathToFileURL}=require('node:url');
const D=require('./permessi-disco'),fs=D.fs,F=require('./fonti-ai'),A=require('./appunti'),S=require('./formati-sicuri');
const SVG=require('../App/assets/appunti/svg'),Segni=require('../App/assets/appunti/annotazioni');
const Interlinea=require('./appunti-disegni-interlinea');
const ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
function file(v,z,id){if(!ID.test(id))throw Error('Disegno non valido.');F.verifica(v,z);return D.percorso(v,path.join(A.dir(v,z),'_disegni',id+'.png'));}
function bytes(p){if(fs.statSync(p).size>24*1024*1024)throw Error('Disegno troppo grande.');const b=fs.readFileSync(p);verifica(b);return b;}
function verifica(b){const r=S.verificaBuffer(b,'.png',{estensioni:['.png']});if(!r.ok)throw Error(r.error);if(b.length>24*1024*1024||b.length<24||b.readUInt32BE(16)<1||b.readUInt32BE(20)<1||b.readUInt32BE(16)>10000||b.readUInt32BE(20)>10000)throw Error('Disegno troppo grande.');}
function salva(v,z,dati) {
 const annotazioni = dati?.annotazioni ? Segni.valida(dati.annotazioni) : null;
 const vettore = dati?.vettore;
 if(annotazioni && (!annotazioni.segni.length || !vettore)) throw Error('Il disegno richiede segni e una anteprima vettoriale.');
 if(vettore) SVG.valida(vettore);
 const png = dati && typeof dati === 'object' ? dati.png : dati;
 if(typeof png !== 'string' || png.length > 34*1024*1024 || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(png)) throw Error('Immagine del disegno non valida.');
 const b = Buffer.from(png.split(',')[1],'base64');
 verifica(b);
 if(!annotazioni && !b.includes(Buffer.from('application/vnd.excalidraw+json'))) throw Error('Il PNG non contiene i dati modificabili Excalidraw.');
 const scena = annotazioni && JSON.stringify(Interlinea.codifica(annotazioni));
 if(scena && Buffer.byteLength(scena)>4*1024*1024) throw Error('Disegno troppo grande.');
 const id = randomUUID(), p = file(v,z,id);
 fs.mkdirSync(path.dirname(p),{recursive:true});
 if(vettore){
  A.writeAtomic(p.replace(/\.png$/,'.svg'),SVG.html(vettore));
  A.writeAtomic(p.replace(/\.png$/,'.json'),JSON.stringify(vettore));
 }
 if(scena) A.writeAtomic(p.replace(/\.png$/,'.annotazioni.json'),scena);
 A.writeAtomic(p,b);
 return {ok:true,id,src:'_disegni/'+id+(vettore?'.svg':'.png')};
}
function vettore(p){const j=p.replace(/\.png$/,'.json');if(!fs.existsSync(j))return null;if(fs.statSync(j).size>16*1024*1024)throw Error('SVG troppo grande.');return SVG.valida(JSON.parse(fs.readFileSync(j,'utf8')));}
function leggiAnnotazioni(p,vettore) {
 const j = p.replace(/\.png$/,'.annotazioni.json');
 if(!fs.existsSync(j)) return;
 if(fs.statSync(j).size>4*1024*1024) throw Error('Disegno troppo grande.');
 const scena = Segni.valida(JSON.parse(fs.readFileSync(j,'utf8')));
 Interlinea.ripristina(scena,vettore);
 return scena;
}
function leggi(v,z,id) {
 const p = file(v,z,id), d = vettore(p), annotazioni = leggiAnnotazioni(p,d);
 return {ok:true,...(annotazioni?{annotazioni}:{}),...(d?{vettore:d}:{}),dati:'data:image/png;base64,'+bytes(p).toString('base64')};
}
function srcUrl(v,z,id,o={}) {
 const p = file(v,z,id);
 bytes(p);
 const d = vettore(p);
 if(d){
  // L'anteprima resta visibile anche quando la scena modificabile è illeggibile.
  try { leggiAnnotazioni(p,d); } catch {}
  return 'data:image/svg+xml;base64,'+Buffer.from(SVG.html(d)).toString('base64');
 }
 return o.urlPerFile?o.urlPerFile(p):pathToFileURL(p).href;
}
module.exports={salva,leggi,srcUrl};
