/* Geometria delle due aperture sullo stesso testo PDF, con i colori abilitati.
 * Eseguire nel banco fittizio biologia. */
const assert = require('node:assert/strict');
const { collega, invia, val, pausa, partiPulito, apriStrumento } = require('./cdp');

async function mouse(type, x, y, button, buttons) {
  await invia('Input.dispatchMouseEvent', {type, x, y, button, buttons, clickCount:1});
}

async function misura(id) {
  return val(`(() => {
    const m = document.getElementById(${JSON.stringify(id)});
    const r = m.getBoundingClientRect();
    const colori = [...m.querySelectorAll('.ctx-col')].map(b => b.getBoundingClientRect());
    const atteso = .35 * parseFloat(getComputedStyle(document.documentElement).fontSize);
    return {
      aperto: r.height > 0,
      dentro: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
      spaziati: colori.length === 5 && colori.slice(1).every((c,i) => Math.abs(c.left-colori[i].right-atteso) < .1),
      limiti: [r.left,r.top,r.right,r.bottom].map(Math.round)
    };
  })()`);
}

async function prova() {
  await partiPulito();
  assert.equal(await val('zainoAttivo()'), 'biologia');
  await apriStrumento('fonte');
  await val("openPdf('01 Botanica.pdf',1,'Botanica'),1");
  for (let i=0; i<80 && !await val("!!document.querySelector('#pdfFrame .textLayer span')"); i++) await pausa(150);
  const pane = await val(`(() => {
    const p=document.querySelector('#pdfPane');
    const t=document.querySelector('#pdfFrame .textLayer span');
    if (!t) return false;
    // Spostiamo il lettore intero per portare la stessa parola ai quattro angoli.
    // Selezione e hit test attraversano il vero layer di PDF.js.
    const r=p.getBoundingClientRect();
    document.body.append(p);
    Object.assign(p.style,{position:'fixed',left:'0',top:'0',width:r.width+'px',height:r.height+'px',zIndex:'150'});
    return true;
  })()`);
  assert.ok(pane, 'pagina PDF di prova');
  const errori=[];
  for (const [larghezza,altezza] of [[950,760],[540,300]]) {
    await invia('Emulation.setDeviceMetricsOverride',{width:larghezza,height:altezza,deviceScaleFactor:1,mobile:false});
    await pausa(250);
    for(const [destra,basso] of [[false,false],[true,false],[false,true],[true,true]]) {
      const c=await val(`(() => {
        selBarraChiudi(); selMenuChiudi(); getSelection().removeAllRanges();
        const p=document.querySelector('#pdfPane'); p.style.translate='none';
        const s=[...p.querySelectorAll('.textLayer span')].find(el=>el.firstChild?.nodeType===3 && el.textContent.trim().length>6);
        const r=document.createRange(); r.setStart(s.firstChild,0); r.setEnd(s.firstChild,4);
        const b=r.getBoundingClientRect();
        const x=${destra} ? innerWidth-6-b.width : 6, y=${basso} ? innerHeight-10 : 10;
        p.style.translate=(x-b.left)+'px '+(y-b.top-b.height/2)+'px';
        const nuovo=r.getBoundingClientRect();
        return {x:nuovo.left+1, fine:nuovo.right-1, y:nuovo.top+nuovo.height/2,
          colpibile:document.elementFromPoint(nuovo.left+1,y)?.closest('.textLayer')===s.closest('.textLayer')};
      })()`);
      assert.ok(c.colpibile,'riga PDF raggiungibile '+ JSON.stringify(c));
      await mouse('mousePressed',c.x,c.y,'left',1);
      await mouse('mouseMoved',c.fine,c.y,'left',1);
      await mouse('mouseReleased',c.fine,c.y,'left',0);
      await pausa(100);
      for(const id of ['selBarra','selMenu']){
        if(id==='selMenu'){
          await val('selBarraChiudi(),1');
          const mid=(c.x+c.fine)/2;
          await mouse('mousePressed',mid,c.y,'right',2);
          await mouse('mouseReleased',mid,c.y,'right',0);
        }
        const m=await misura(id);
        const nome=[larghezza,altezza,destra?'destra':'sinistra',basso?'basso':'alto',id].join(' ');
        console.log(nome,JSON.stringify(m));
        if(!m.aperto || !m.dentro || !m.spaziati) errori.push(nome);
        if(m.aperto && altezza===300){
          const raggiungibile=await val(`(async()=>{
            const m=document.getElementById(${JSON.stringify(id)});
            m.scrollTop=m.scrollHeight;
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
            const b=m.querySelector('[data-az="copia"]').getBoundingClientRect();
            return m.scrollTop>0 && b.height>0 && b.bottom<=innerHeight &&
              !!document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('[data-az="copia"]');
          })()`);
          if(!raggiungibile) errori.push(nome+' scorrimento');
        }
      }
    }
  }
  assert.deepEqual(errori,[]);
}
(async () => {
  await collega();
  try {
    await prova();
  } finally {
    await invia('Emulation.clearDeviceMetricsOverride', {});
    // Ripristina anche la posizione originale del lettore per il prossimo test.
    await invia('Page.reload', {});
  }
})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1);});
