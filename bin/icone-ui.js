/* Incorpora solo le icone usate: node bin/icone-ui.js /percorso/lucide-static-1.61.0/package */
'use strict';
const fs=require('fs'),path=require('path'),dir=process.argv[2];
const names=["link", "eye", "eye-off", "pencil", "trash-2", "plus", "minus", "x", "chevron-left", "chevron-right", "chevron-up", "chevron-down", "calendar-days", "search", "scissors", "layers", "ruler", "palette", "play", "square", "printer", "file-down", "undo-2", "redo-2", "settings", "maximize", "move-horizontal", "arrow-down", "arrow-right", "network", "list-filter", "scan-text", "panel-top", "panels-top-left", "route", "maximize-2", "list-tree", "pause", "rotate-ccw", "check", "circle-check", "circle-x", "target", "graduation-cap", "lightbulb", "star", "book-open", "brain", "volume-2", "type", "import", "download", "library", "sun", "moon", "message-square", "columns-2", "save", "smile", "quote", "bookmark", "paperclip", "bold", "italic", "heading", "list", "list-ordered", "code", "help-circle", "chevrons-left", "chevrons-right", "music", "video", "image", "shapes", "file-text", "arrow-up", "copy", "git-branch", "notebook-pen", "notebook-text", "notebook", "lock-keyhole", "unlock-keyhole", "circle-alert", "triangle-alert", "info", "puzzle", "list-todo", "eraser", "highlighter", "underline", "pilcrow", "external-link", "chart-column", "refresh-cw", "panel-left", "panel-left-close", "panel-left-open", "zoom-in", "zoom-out", "chevron-last", "chevron-first"];
const lucide=Object.fromEntries(names.map(n=>[n,fs.readFileSync(path.join(dir,'icons',n+'.svg'),'utf8').replace(/^[\s\S]*?<svg[^>]*>/,'').replace(/<\/svg>\s*$/,'').trim()]));
const locali={};
locali['magnete']="<path d=\"M4 4v9a8 8 0 0 0 16 0V4h-5v9a3 3 0 0 1-6 0V4zM4 9h5m6 0h5\"/>";
locali['circle']='<circle cx="12" cy="12" r="9"/>';
locali['laser-pointer']='<path d="m4 20 9-9m-7 8-1-1M14 4V2m4 4 2-2m0 6h2"/><circle cx="14" cy="10" r="2"/>';
locali['figura-fra-paragrafi']="<path d=\"M3 4h18M3 20h18\"/><rect x=\"7\" y=\"8\" width=\"10\" height=\"8\" rx=\"1\"/>";
locali['figura-davanti']="<path d=\"M3 5h18M3 10h18M3 15h18M3 20h18\"/><rect x=\"8\" y=\"7\" width=\"8\" height=\"11\" rx=\"1\" fill=\"currentColor\"/>";
locali['figura-dietro']="<rect x=\"8\" y=\"7\" width=\"8\" height=\"11\" rx=\"1\" fill=\"currentColor\" fill-opacity=\".25\" stroke=\"none\"/><path d=\"M3 5h18M3 10h18M3 15h18M3 20h18\"/>";
locali['mouse-pointer-2']='<path d="m5 3 14 9-7 1-3 7Z"/>';
locali['pencil-draw']="<path d=\"m15 3 5 5-8 8-5 1 1-5z\"/><path d=\"m13 5 5 5\"/><path d=\"M3 21c3-5 6 3 9-1s5 3 9-1\"/>";
// La bacchetta di «Sistema la slide» (PRESENTA, tessera del LAYOUT e menu «…» della miniatura): disegnata a mano, era un SVG dentro editor.js.
locali['bacchetta']="<path d=\"m4 20 12-12 4 4L8 24z\" transform=\"translate(0 -3)\"/><path d=\"m13 8 4 4M5 3v4M3 5h4M19 2v4M17 4h4M20 17v4M18 19h4\"/>";
locali['list-line-height']='<path d="M5 3v18m-3-15 3-3 3 3m-6 12 3 3 3-3M12 5h9M12 12h9M12 19h9" />';
// Le icone disegnate a mano vengono PRIMA di quelle di Lucide, come nel file committato: così rigenerare non cambia l'ordine.
const dati={...locali,...lucide};
const helper=`
 function attributo(t){return String(t).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
 function svg(nome,titolo){if(!dati[nome])throw Error('Icona non disponibile: '+nome);return '<svg class="ui-icon" data-icona="'+nome+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(titolo?'<title>'+attributo(titolo)+'</title>':'')+dati[nome]+'</svg>';}
 function imposta(el,nome,titolo){if(!el)return;el.innerHTML=svg(nome);if(titolo)el.title=titolo;if(!el.title)el.title=el.getAttribute('aria-label')||'';if(!el.getAttribute('aria-label')&&el.title)el.setAttribute('aria-label',el.title);}
 function uri(nome){return 'data:image/svg+xml,'+encodeURIComponent(svg(nome).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ').replace('currentColor','#000'));}
 return {svg:svg,imposta:imposta,uri:uri};
`;
fs.writeFileSync('App/assets/interfaccia/icone.js',`/* Lucide 1.61.0 (ISC) e matita con tratto locale. Generato da bin/icone-ui.js. Licenza in assets/licenze/lucide.txt. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.UiIcone=factory();}(typeof self!=='undefined'?self:this,function(){
 var dati=${JSON.stringify(dati,null,1)};
${helper}}));
`);
