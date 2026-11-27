/* Formati di APPUNTI con un solo attributo numerico. Il resto dell'HTML resta testo. */
(function(root,f){
 if(typeof module==='object'&&module.exports)module.exports=f();else root.AppuntiFormatiInline=f();
}(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const valore=/^[1-9]00$/;
 const peso=v=>valore.test(String(v))?Number(v):null;
 const apri=(tipo,v)=>tipo==='underline'?'<u>':'<span data-zaino-peso="'+peso(v)+'">';
 const chiudi=tipo=>tipo==='underline'?'</u>':'</span>';

 // In sorgente i backtick e le escape sono letterali. Nella resa i tag già emessi
 // dal renderer (inclusi i loro attributi e il blocco code) non si analizzano.
 function intervalli(s,html=false){
  const tokens=html?
   /<code\b[^>]*>[\s\S]*?<\/code>|<\/?(?:p|li|h[1-6]|div|blockquote|br)\b[^>]*>|<[^>]+>|\\&lt;|&lt;(?:\/?u|\/span|span data-zaino-peso=&quot;([1-9]00)&quot;)&gt;/g:
   /\\.|(`+)[^`\n]*(?:\1(?!`))|<(?:\/?u|\/span|span data-zaino-peso="([1-9]00)")>/g;
  const out=[],pila=[];
  for(const m of s.matchAll(tokens)){
   const t=m[0],v=peso(m[html?1:2]);
   if(html&&t.startsWith('<')){
    if(/^<\/?(?:p|li|h[1-6]|div|blockquote|br)\b/.test(t))pila.length=0;
    continue;
   }
   if(t[0]==='\\'||t[0]==='`')continue;
   const tipo=/(?:u>|u&gt;)$/.test(t)?'underline':'zainoPeso';
   if(t.startsWith(html?'&lt;/':'</')){
    if(pila.at(-1)?.tipo!==tipo)continue;
    const aperto=pila.pop();
    out.push({...aperto,a:m.index,fine:m.index+t.length});
   }else if(tipo==='underline'||v!==null){
    pila.push({tipo,v,inizio:m.index,da:m.index+t.length});
   }
  }
  return out.sort((a,b)=>a.inizio-b.inizio);
 }
 function resa(html){
  if(!html.includes('&lt;'))return html;
  const cambi=intervalli(html,true).flatMap(r=>[
   [r.inizio,r.da,r.tipo==='underline'?'<u>':apri(r.tipo,r.v).slice(0,-1)+' style="font-weight:'+r.v+'">'],
   [r.a,r.fine,chiudi(r.tipo)]
  ]).sort((a,b)=>b[0]-a[0]);
  for(const [da,a,t] of cambi)html=html.slice(0,da)+t+html.slice(a);
  return html;
 }

 /* Modifica locale del sorgente. La selezione può delimitare una parte di un
    tratto: conserva il formato prima e dopo e riusa il sorgente intermedio. */
 function modifica(s,da,a,tipo,v,parti=[{da:0,a:s.length}]){
  const tratti=intervalli(s);
  if(da===a){
   if(!parti.some(p=>p.da<=da&&da<=p.a))return null;
   const attivo=tratti.findLast(r=>r.tipo===tipo&&r.da<=da&&da<=r.a);
   if(attivo){da=attivo.da;a=attivo.a;}
   else {
    const apertura=v===null?'':apri(tipo,v);
    return {inizio:da,fine:a,testo:apertura+(v===null?'':chiudi(tipo)),da:da+apertura.length,a:a+apertura.length};
   }
  }
  const scelte=parti.map(p=>({da:Math.max(da,p.da),a:Math.min(a,p.a)})).filter(p=>p.da<p.a);
  if(!scelte.length)return null;
  let inizio=scelte[0].da,fine=scelte.at(-1).a;
  for(const r of tratti){
   if(r.inizio<fine&&inizio<r.fine){inizio=Math.min(inizio,r.inizio);fine=Math.max(fine,r.fine);}
  }
  const delimitatori=new Map();
  for(const r of tratti){
   if(r.inizio<inizio||r.fine>fine)continue;
   delimitatori.set(r.inizio,r.da);delimitatori.set(r.a,r.fine);
  }
  const tagli=[...new Set([inizio,fine,...scelte.flatMap(p=>[p.da,p.a]),...delimitatori.keys(),...delimitatori.values()])].sort((x,y)=>x-y);
  const ordini=['underline','zainoPeso'];
  const aperti=[];
  let testo='',daNuovo,aNuovo;
  function sincronizza(mark){
   let i=0;
   while(i<aperti.length&&aperti[i].tipo===mark[i]?.tipo&&aperti[i].v===mark[i].v)i++;
   while(aperti.length>i)testo+=chiudi(aperti.pop().tipo);
   for(const r of mark.slice(i)){testo+=apri(r.tipo,r.v);aperti.push(r);}
  }
  let scelta=0;
  for(let i=0;i<tagli.length-1;i++){
   const x=tagli[i],y=tagli[i+1];
   if([...delimitatori].some(([daTag,aTag])=>daTag<=x&&y<=aTag))continue;
   while(scelta<scelte.length&&scelte[scelta].a<=x)scelta++;
   const scelto=scelta<scelte.length&&scelte[scelta].da<=x&&y<=scelte[scelta].a;
   const mark=ordini.map(k=>k===tipo&&scelto?(v===null?null:{tipo,v}):tratti.findLast(r=>r.tipo===k&&r.da<=x&&y<=r.a)).filter(Boolean);
   sincronizza(mark);
   if(scelto)daNuovo??=inizio+testo.length;
   testo+=s.slice(x,y);
   if(scelto)aNuovo=inizio+testo.length;
  }
  sincronizza([]);
  return {inizio,fine,testo,da:daNuovo??inizio,a:aNuovo??inizio};
 }

 return {peso,apri,chiudi,intervalli,resa,modifica};
}));
