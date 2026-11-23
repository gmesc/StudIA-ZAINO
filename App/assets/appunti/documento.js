/* Un albero di contenuto, senza DOM né percorsi del computer. Il main valida
 * nuovamente questo contratto: un'immagine mancante non sparisce dall'export. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();else root.AppuntiDocumento=factory();
}(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  var TAG=new Set('root p h1 h2 h3 h4 h5 h6 div span strong b em i u s del sup sub code pre blockquote ul ol li table thead tbody tfoot tr td th br hr a mark img callout figura'.split(' '));
  function valida(doc){
    if(!doc||typeof doc.titolo!=='string'||doc.titolo.length>1000||!doc.albero)throw Error('Appunto non valido.');
    if(doc.interlinea!=null&&(!Number.isFinite(doc.interlinea)||doc.interlinea<1||doc.interlinea>2))throw Error("Interlinea dell’appunto non valida.");
    var nodi=0,testo=0,immagini=0;
    function visita(n,livello){
      if(!n||typeof n!=='object'||++nodi>100000||livello>60)throw Error('Appunto troppo complesso.');
      if(n.tag==='#text'){
        if(typeof n.testo!=='string'||(testo+=n.testo.length)>5000000)throw Error('Testo troppo grande.');
        return;
      }
      if(!TAG.has(n.tag)||!Array.isArray(n.figli))throw Error('Elemento DOCX non supportato: '+String(n.tag));
      if(n.tag==='img'){
        if(typeof n.dati!=='string'||!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(n.dati))throw Error('Immagine non incorporata.');
        if(n.visuale&&(!['inline','front','back'].includes(n.visuale.layer)||!['left','center','right'].includes(n.visuale.align)||['x','y'].some(k=>n.visuale[k]!==undefined&&(!Number.isFinite(n.visuale[k])||Math.abs(n.visuale[k])>10000))))throw Error('Posizione della figura non valida.');
        if(n.vettore){const v=typeof module==='object'?require('./svg'):AppuntiSvg;v.valida(n.vettore);}
        immagini+=n.dati.length+(n.vettore?JSON.stringify(n.vettore).length:0);
        if(immagini>100000000||!(n.larghezza>0&&n.larghezza<=10000&&n.altezza>0&&n.altezza<=10000))throw Error('Immagine troppo grande.');
      }
      if(n.larghezze!=null&&(n.tag!=='table'||!Array.isArray(n.larghezze)||n.larghezze.length>20||!n.larghezze.every(function(x){return Number.isFinite(x)&&x>0&&x<=100;})))throw Error('Larghezze della tabella non valide.');
      // L'altezza minima di una riga di tabella (versione 2), in mm. ⚠️ `altezzaRiga`, non `altezza`: quella è delle immagini, in pixel.
      if(n.altezzaRiga!=null&&(n.tag!=="tr"||!Number.isFinite(n.altezzaRiga)||n.altezzaRiga<1||n.altezzaRiga>200))throw Error('Altezza della riga non valida.');
      ['riferimento','href','postilla'].forEach(function(k){if(n[k]!=null&&(typeof n[k]!=='string'||n[k].length>10000))throw Error('Riferimento non valido.');});
      n.figli.forEach(function(f){visita(f,livello+1);});
    }
    visita(doc.albero,0);return doc;
  }
  function colore(v,fallback){return typeof v==='string'&&/^[0-9a-f]{6}$/i.test(v)?v:(fallback||'111111');}
  function carta(col){var c=colore(col);return [0,2,4].map(function(i){return Math.round(parseInt(c.slice(i,i+2),16)*.09+255*.91).toString(16).padStart(2,'0');}).join('');}
  function testo(n){return n.tag==='#text'?n.testo:(n.figli||[]).map(testo).join('');}
  return {valida:valida,colore:colore,carta:carta,testo:testo};
}));
