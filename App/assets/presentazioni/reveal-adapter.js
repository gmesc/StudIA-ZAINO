/* Resa comune di slide e note. Il Markdown passa da un albero di token consentiti. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory(require('marked'),require('katex'),require('./modello'),require('./testo'),require('./animazioni'),require('./fonti'),require('../../../lib/validate').validatePresentazione,require('../squig/tratti'),require('../appunti/tabelle'));else root.PresentaReveal=factory(root.marked,root.katex,root.PresentaModello,root.PresentaTesto,root.PresentaAnimazioni,root.PresentaFonti,undefined,root.ZainoSquigTratti,root.AppuntiTabelle);})(typeof window==='undefined'?this:window,function(marked,katex,M,T,A,F,valida,Q,Tb){
 'use strict';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const parser=new marked.Marked({gfm:true,breaks:false});
 parser.use({extensions:[{name:'formulaZaino',level:'inline',start:s=>{const a=['\\(','\\[','$$'].map(x=>s.indexOf(x)).filter(x=>x>=0);return a.length?Math.min(...a):undefined;},tokenizer(s){
  for(const [apri,chiudi,display] of [['\\(','\\)',false],['\\[','\\]',true],['$$','$$',true]])if(s.startsWith(apri)){const fine=s.indexOf(chiudi,apri.length);if(fine>=0)return {type:'formulaZaino',raw:s.slice(0,fine+chiudi.length),latex:s.slice(apri.length,fine),display};}
 }}]});
 function formula(latex,display,errors,contesto){
  try{return katex.renderToString(latex,{displayMode:display,throwOnError:true,trust:false,strict:'error',maxExpand:1000,maxSize:20,output:'htmlAndMathml'});}
  catch(e){errors.push({contesto,error:e.message});return '<span class="presenta-formula-errore" role="status">Formula da correggere: <code>'+esc(latex)+'</code></span>';}
 }
 function markdown(testo,errors=[],contesto='testo',inline=false,riferimenti){
  function tokens(ts){return (ts||[]).map(token).join('');}
  function token(t){
   const inner=()=>t.tokens?tokens(t.tokens):esc(t.text||'');
   switch(t.type){
    case 'space':case 'def':return '';
    case 'formulaZaino':return formula(t.latex,t.display,errors,contesto);
    case 'paragraph':return inline?inner():'<p>'+inner()+'</p>';
    case 'heading':return inline?inner():'<h'+t.depth+'>'+inner()+'</h'+t.depth+'>';
    case 'text':case 'escape':return inner();
    case 'strong':return '<strong>'+inner()+'</strong>';
    case 'em':return '<em>'+inner()+'</em>';
    case 'del':return '<del>'+inner()+'</del>';
    case 'br':return '<br>';
    case 'hr':return '<hr>';
    case 'blockquote':return '<blockquote>'+inner()+'</blockquote>';
    case 'codespan':return '<code>'+esc(t.text)+'</code>';
    case 'code':return '<pre><code>'+esc(t.text)+'</code></pre>';
    case 'html':return esc(t.raw);
    case 'image':return esc(t.text);
    case 'link':{
     let u;try{u=new URL(t.href);}catch(_){}return u&&['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?'<a href="'+esc(u.href)+'"'+(t.title?' title="'+esc(t.title)+'"':'')+' target="_blank" rel="noopener noreferrer">'+inner()+'</a>':inner();
    }
    case 'list':{const tag=t.ordered?'ol':'ul';return '<'+tag+'>'+t.items.map(i=>'<li>'+tokens(i.tokens)+'</li>').join('')+'</'+tag+'>';}
    case 'table':return '<table><thead><tr>'+t.header.map(c=>'<th>'+tokens(c.tokens)+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(r=>'<tr>'+r.map(c=>'<td>'+tokens(c.tokens)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
    default:return esc(t.raw||'');
   }
  }
  const lexer=new parser.Lexer(parser.defaults);
  Object.assign(lexer.tokens.links,riferimenti);
  const albero=lexer.lex(testo);
  if(inline==='frammento')inline=albero.length===1&&albero[0].type==='paragraph';
  return tokens(albero);
 }
 function testoDaMarkdown(testo){
  const out=[];
  function atomo(frammento,style){
   out.push(Object.keys(style).length?{markdown:frammento,style}:{markdown:frammento});
  }
  function inline(ts,style={},link){for(const t of ts||[]){
   if(['strong','em'].includes(t.type))inline(t.tokens,{...style,[t.type==='strong'?'bold':'italic']:true},link);
   else if(t.type==='link'&&T.linkValido(t.href))inline(t.tokens,style,t);
   // Gli atomi Markdown non hanno il campo link. Il loro frammento deve
   // conservare la destinazione, anche nei collegamenti per riferimento.
   else if(link&&!['text','escape'].includes(t.type)){
    const href=new URL(link.href).href;
    const titolo=link.title?' "'+link.title.replace(/["\\]/g,'\\$&')+'"':'';
    const etichetta='['+t.raw+']';
    atomo(link.raw.startsWith(etichetta+'(') ? link.raw : etichetta+'(<'+href+'>'+titolo+')',style);
   }
   else if(t.type==='formulaZaino'&&!style.bold&&!style.italic)out.push({latex:t.latex,display:t.display});
   else if(t.type==='br')out.push({text:'\n'});
   else if(['text','escape'].includes(t.type)){if(t.tokens)inline(t.tokens,style,link);else out.push({text:t.text,...(Object.keys(style).length?{style}:{}),...(link?{link:link.href}:{}),...(link?.title?{linkTitle:link.title}:{})});}
   else atomo(t.raw||t.text||'',style);
  }}
  for(const t of parser.lexer(testo)){if(t.type==='space')continue;if(out.length)out.push({text:'\n\n'});if(t.type==='paragraph'||t.type==='text')inline(t.tokens||[{type:'text',text:t.text}]);else out.push({markdown:t.raw});}
  return T.normalizza(out);
 }
 function frammentiHTML(ns,errors,contesto){
  T.esigi(ns);
  // Una citazione può usare una definizione che sta in un altro frammento dello stesso testo.
  const atomi=ns.filter(n=>n.markdown!==undefined);
  const riferimenti=atomi.length>1 ? parser.lexer(T.markdown(ns)).links : undefined;
  return ns.map(n=>{
   if(n.latex!==undefined)return formula(n.latex,n.display,errors,contesto);
   if(n.markdown!==undefined)return markdown(T.markdown([n]),errors,contesto,'frammento',riferimenti);
   let s='<span style="'+esc(T.css(n.style,M.CARATTERI))+'">'+esc(n.text).replace(/\n/g,'<br>')+'</span>';
   if(n.link)s='<a href="'+esc(n.link)+'"'+(n.linkTitle?' title="'+esc(n.linkTitle)+'"':'')+' target="_blank" rel="noopener noreferrer">'+s+'</a>';
   return s;
  });
 }
 function testoHTML(ns,errors=[],contesto='testo'){return frammentiHTML(ns,errors,contesto).join('');}
 function fragments(contenuto,id,s){
  const azioni=A.tempi(A.sequenza(s.animations)).filter(a=>a.targetId===id),primo=azioni[0];
  for(const a of azioni.reverse())contenuto='<div class="fragment presenta-animazione" data-effetto="'+a.effect+'" data-entrata="'+(a===primo&&A.effetti[a.effect].entrata)+'" data-animazione="'+esc(JSON.stringify(a))+'" data-fragment-index="'+M.indiceFragment(a.step)+'">'+contenuto+'</div>';
  return contenuto;
 }
 function stile(b){
  const s=b.style||{},out=[];
  if(s.column)out.push('grid-column:'+s.column+' / span '+(s.span||6));else if(s.span)out.push('grid-column:span '+s.span);
  if(s.row)out.push('grid-row:'+s.row+' / span '+(s.rowSpan||1));if(s.fontSize)out.push('font-size:'+s.fontSize+'px');
  if(s.box)out.push('left:'+s.box.x+'%','top:'+s.box.y+'%','width:'+s.box.width+'%','height:'+s.box.height+'%');if(s.verticalAlign)out.push('justify-content:'+({start:'flex-start',center:'center',end:'flex-end'})[s.verticalAlign]);
  if(s.fontFamily)out.push('font-family:'+M.CARATTERI[s.fontFamily].css);
  if(s.fontWeight!==undefined||s.bold!==undefined)out.push('--peso-testo:'+T.peso(s));if(s.italic!==undefined)out.push('font-style:'+(s.italic?'italic':'normal'));
  if(s.underline!==undefined)out.push('--sottolineato-testo:'+(s.underline?'underline':'none'));if(s.lineHeight)out.push('--interlinea:'+s.lineHeight);
  if(s.appearance)out.push(M.aspettoCSS(s.appearance));
  if(s.color)out.push('color:'+s.color);if(s.align)out.push('text-align:'+s.align);return out.join(';');
 }
 function carta(tipo){
  if(!Object.hasOwn(M.CARTE,tipo))throw Error('Carta non valida.');return '<img class="presenta-carta" src="carte/'+tipo+'.png" alt="" aria-hidden="true">';
 }
 function personale(s){return '<img class="presenta-carta" src="'+esc(s.dati)+'" alt="" aria-hidden="true" style="object-fit:'+s.adatta+'">';}
 function compila(documento,{fonti=false}={}){
  if(valida){const r=valida(documento);if(!r.ok)throw Error(r.errors.join('; '));}M.esigi(documento);const d=M.pubblica(documento),errors=[],testi={},origini=new Map(fonti?M.posizioni(documento).flatMap(p=>p.slide.blocks).filter(b=>F.rimando(b)).map(b=>[b.id,b.source.kind]):[]);
  function testo(b,inline=false){
   const ns=b.richText||testoDaMarkdown(b.markdown);
   const parti=frammentiHTML(ns,b.richText?errors:[],b.id);
   testi[b.id]={nodes:ns,atomi:ns.map((n,i)=>n.text===undefined?parti[i]:null)};
   const html=b.richText?parti.join(''):markdown(b.markdown,errors,b.id,inline);
   return '<span class="presenta-testo" data-ricco="'+!!b.richText+'" data-testo-id="'+esc(b.id)+'">'+html+'</span>';
  }
  function blocco(b,s,h,v){
   let contenuto='';
   if(b.type==='page-number')contenuto='<span class="presenta-numero-pagina">'+M.numeroPagina(h,v,d.stacks.length)+'</span>';
   else if(b.type==='navbar'){
    const passi=M.passi(d,h,v,b.scope),squig=b.style?.navbar?.tratto==='squig'&&b.variant!=='progress';
    const cornice=i=>{const cerchio=b.variant==='steps',w=cerchio?40:160,h=40;return '<svg class="presenta-squig-cornice" aria-hidden="true" viewBox="-2 -2 '+(w+4)+' '+(h+4)+'" preserveAspectRatio="none">'+(cerchio?'<ellipse class="presenta-squig-fondo" cx="20" cy="20" rx="20" ry="20"/>':'<rect class="presenta-squig-fondo" width="160" height="40" rx="3"/>')+'<path d="'+Q.contorno(w,h,{forma:cerchio?'cerchio':'rettangolo',seme:Q.seme('navbar-'+b.variant+'-'+i)})+'" vector-effect="non-scaling-stroke"/></svg>';};
    function titoliPasso(p){
     if(b.variant!=='progress'||p.v===0)return '<span class="presenta-step-titolo">'+esc(p.title)+'</span>';
     const madre=d.stacks[p.h].slides[0].title||'Senza titolo',prefisso=madre+' · ';
     const dettaglio=p.title.startsWith(prefisso)&&p.title.length>prefisso.length?p.title.slice(prefisso.length):p.title;
     return ' <span class="presenta-step-titolo presenta-step-madre">'+esc(madre)+'</span> <span class="presenta-step-titolo presenta-step-dettaglio">'+esc(dettaglio)+'</span>';
    }
    const contrastoSlide=M.contrasto(coloreSfondo(M.sfondoSlide(d,s)));
    contenuto='<nav class="presenta-navbar'+(b.style?.navbar?.stepExtra?' presenta-navbar-estesa':'')+'" data-tratto="'+(squig?'squig':'regolare')+'" data-variante="'+b.variant+'" data-orientamento="'+(b.orientation||'horizontal')+'" data-zoom="'+(b.activeZoom??1)+'" style="--nav-passi:'+passi.length+';--step-zoom:'+(b.activeZoom??1)+';--nav-cifre:'+Math.max(1,...passi.map(p=>String(p.numero).length))+';'+M.graficaNavbarCSS(b.style?.navbar,b.style?.color||contrastoSlide,contrastoSlide)+'" aria-label="Slide della presentazione">'+passi.map((p,i)=>'<button type="button" data-nav-h="'+p.h+'" data-nav-v="'+p.v+'"'+(p.attivo?' aria-current="step"':'')+' title="'+esc(p.numero+' · '+p.title)+'">'+(squig&&b.variant==='tabs'?cornice(i):'')+'<span class="presenta-step-contenuto"><span class="presenta-step-numero">'+(squig&&b.variant==='steps'?cornice(i):'')+p.numero+'</span>'+titoliPasso(p)+'</span></button>').join('')+'</nav>';
   }
   else if(b.type==='drawing')contenuto=M.vettori.html(b.drawing,b.id+'-');
   else if(b.type==='title')contenuto='<h2>'+testo(b,true)+'</h2>';
   else if(b.type==='text')contenuto=origini.get(b.id)==='pdf'?'<span class="presenta-link-fonte" role="link" tabindex="0" aria-haspopup="dialog" data-apri-fonte title="Apri fonte">'+testo(b,true)+'</span>':testo(b);
   else if(b.type==='shape'){const figura={rectangle:'<rect x="2" y="2" width="96" height="96"/>',ellipse:'<ellipse cx="50" cy="50" rx="48" ry="48"/>',arrow:'<path d="M2 35H60V10L98 50L60 90V65H2Z"/>'}[b.shape];contenuto='<svg class="presenta-forma" role="img" aria-label="'+({rectangle:'Rettangolo',ellipse:'Ellisse',arrow:'Freccia'})[b.shape]+'" viewBox="0 0 100 100" preserveAspectRatio="none" fill="currentColor">'+figura+'</svg>';}
   /* La tabella la disegna il modulo delle tabelle degli appunti, in modo «eredita»: lo STESSO disegno
      per anteprima, player, proiezione ed esportazione (tutti passano da qui), e per le tabelle di prima
      come per quelle ricche. Il testo di ogni cella resta del motore di PRESENTA (formule, link). */
   else if(b.type==='table')contenuto=Tb.html(Tb.delBlocco(b),c=>markdown(c,errors,b.id,true),{eredita:true});
   else if(b.type==='math')contenuto=formula(b.latex,b.display,errors,b.id);
   else if(b.type==='list')contenuto='<ul>'+b.items.map(i=>'<li>'+fragments(testo(i),i.id,s)+'</li>').join('')+'</ul>';
   else{
    const a=d.assets[b.assetId],src=a.path;
    if(b.type==='image'){
     const c=b.crop;contenuto=c?'<svg class="presenta-immagine-ritagliata" role="img" aria-label="'+esc(b.alt||'')+'" viewBox="'+[c.x*c.aspect,c.y,c.width*c.aspect,c.height].join(' ')+'"><image href="'+esc(src)+'" width="'+100*c.aspect+'" height="100" preserveAspectRatio="none" /></svg>':'<img src="'+esc(src)+'" alt="'+esc(b.alt||'')+'">';
    }
    else{const fragment=b.start!==undefined||b.end!==undefined?'#t='+(b.start||0)+(b.end!==undefined?','+b.end:''):'';contenuto='<'+b.type+' controls preload="none"'+(b.autoplay?' data-autoplay':'')+' src="'+esc(src+fragment)+'"></'+b.type+'>';}
    if(b.caption)contenuto+='<figcaption>'+markdown(b.caption,errors,b.id)+'</figcaption>';
   }
   const identita=b.matchId?' data-id="'+esc(b.matchId)+'"':'';
   if(b.style?.highlight)contenuto='<mark style="background-color:'+b.style.highlight+';color:var(--ink)">'+contenuto+'</mark>';
   contenuto='<div class="presenta-contenuto"'+(b.style?.scale?' style="transform:scale('+b.style.scale+')"':'')+'>'+contenuto+'</div>';
   return '<div class="presenta-blocco"'+identita+' data-slot="'+b.slot+'" data-movimento="'+s.animations.some(a=>a.targetId===b.id&&['Percorso','Evidenza'].includes(A.effetti[a.effect].gruppo))+'" data-block-id="'+esc(b.id)+'" data-type="'+b.type+'"'+(origini.has(b.id)?' data-fonte="true"':'')+(b.hidden?' hidden':'')+' style="'+esc(stile({...b,style:{...(s.layout==='free'&&b.type==='title'?{fontSize:54}:{}),...b.style,...(s.layout!=='free'&&!M.comune(b)?{box:undefined}:{})}}))+'">'+fragments(contenuto,b.id,s)+'</div>';
  }
  const coloreSfondo=f=>M.coloreSfondo(d,f);
  function slide(s,h,v){const fondo=M.sfondoSlide(d,s),bg=fondo.backgroundMedia,a=bg&&d.assets[bg.assetId],comune=M.sfondoCondiviso(d,s),media=a?' data-'+(comune?'common-':'background-')+(a.kind==='video'?'video':'image')+'="'+esc(a.path)+'" data-background-size="'+bg.fit+'"'+(!comune&&a.kind==='video'?(bg.loop!==false?' data-background-video-loop':'')+(bg.muted!==false?' data-background-video-muted':''):''):'';const animate=s.autoAnimate.enabled&&!d.settings.reducedMotion?' data-auto-animate data-auto-animate-id="'+esc(s.autoAnimate.groupId)+'" data-auto-animate-duration="'+s.autoAnimate.duration+'"'+(s.autoAnimate.transition==='fade'?' data-transizione-stati="fade"':' data-auto-animate-unmatched="false"'):'';
   return '<section'+animate+media+(bg?.clip?' data-clip-video="'+esc(JSON.stringify(bg.clip))+'"':'')+(comune?' data-sfondo-comune="true"':'')+' data-background-color="'+esc(coloreSfondo(fondo))+'" aria-label="'+esc(s.title)+'"><div class="presenta-slide"'+(a||comune?' data-sfondo-media="true"':'')+' data-layout="'+s.layout+'" style="'+esc('font-family:'+M.CARATTERI[d.settings.fontFamily||M.FONT_PREDEFINITO].css)+';--slide-height:'+d.settings.height+'px;background-color:'+(a||comune?'transparent':coloreSfondo(fondo))+';--ink:'+M.contrasto(coloreSfondo(fondo))+';--muted:'+M.contrasto(coloreSfondo(fondo))+';color:'+M.contrasto(coloreSfondo(fondo))+';">'+(!comune&&fondo.backgroundCustom?personale(fondo.backgroundCustom):fondo.backgroundPattern?carta(fondo.backgroundPattern):'')+s.blocks.map(b=>blocco(b,s,h,v)).join('')+'</div></section>';
  }
  const fondo=d.backgroundCommon,bg=fondo?.backgroundMedia,asset=bg&&d.assets[bg.assetId];
  const comune=fondo?'<template class="presenta-sfondo-template"><div class="presenta-sfondo-comune" aria-hidden="true" style="background-color:'+esc(coloreSfondo(fondo))+'">'+(asset?asset.kind==='video'?'<video src="'+esc(asset.path)+'" playsinline preload="auto"'+(bg.loop!==false?' loop':'')+(bg.muted!==false?' muted':'')+' data-silenzioso="'+(bg.muted!==false)+'" style="object-fit:'+bg.fit+'"></video>':'<img src="'+esc(asset.path)+'" alt="" style="object-fit:'+bg.fit+'">':fondo.backgroundCustom?personale(fondo.backgroundCustom):fondo.backgroundPattern?carta(fondo.backgroundPattern):'')+'</div></template>':'';
  const html=comune+d.stacks.map((p,h)=>p.slides.length>1?'<section>'+p.slides.map((s,v)=>slide(s,h,v)).join('')+'</section>':slide(p.slides[0],h,0)).join('');
  return {html,errors,settings:d.settings,title:d.title,testi};
 }
 return {carta,compila,markdown,formula,esc,testoDaMarkdown,testoHTML};
});
