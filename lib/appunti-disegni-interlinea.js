'use strict';
const { randomUUID } = require('node:crypto');
const Segni = require('../App/assets/fonti/annotazioni');

// La 1.5 assegna un nuovo ID alla figura ad ogni applicazione, ma conserva
// l'ID dei suoi segni. La codifica v1 segue il testo nelle copie della figura.
const prefisso = 'zaino-lh1-';
const marcato = /^zaino-lh1-([12](?:_\d+)?)--([-\w]+)$/;

function codifica(scena) {
  const occupati = new Set(scena.segni.map(s => s.id));
  const segni = scena.segni.map(segno => {
    if (segno.lineHeight === undefined) return segno;
    const inizio = prefisso + String(segno.lineHeight).replace('.', '_') + '--';
    let id = inizio + segno.id;
    // Il modello storico accetta al massimo 80 caratteri. Gli UUID creati
    // dall'editor ci stanno. Per gli altri ID si riserva un alias libero.
    while (id.length > 80 || occupati.has(id)) id = inizio + randomUUID();
    occupati.add(id);
    return {...segno,id};
  });
  return {...scena,segni};
}

function gruppoTesto(vettore, scena, i) {
  const nodi = vettore?.drawing.nodes;
  const foglio = nodi?.[0];
  if (nodi?.length !== 1 || foglio.tag !== 'g' || foglio.children.length !== scena.segni.length) return;
  const s = scena.segni[i], gruppo = foglio.children[i];
  if (gruppo.tag !== 'g') return;
  const testo = gruppo.children.find(n => n.tag === 'text');
  // L'esportatore Annota conserva l'ordine dei segni. Controlla anche l'ancora
  // prima di ritoccare il testo del vettore storico.
  if (testo?.attrs.transform !== 'translate('+s.punti[0].join(' ')+') scale(1 -1)' ||
      Number(testo.attrs['font-size']) !== s.fontSize || !testo.children.length ||
      !testo.children.every(n => n.tag === 'tspan')) return;
  return {gruppo,testo};
}

function allineaVettore(s, {gruppo,testo}) {
  const passo = Segni.passoRiga(s);
  for (const [riga,span] of testo.children.entries()) {
    if (Object.hasOwn(span.attrs,'dy')) span.attrs.dy = String(riga ? passo : 0);
    else span.attrs.y = String(riga * passo);
  }
  // Anche i vecchi post-it restano leggibili nel disegno e nel suo SVG.
  if (s.tipo === 'postit') {
    const sfondo = gruppo.children.find(n => n.tag === 'rect');
    if (sfondo) {
      const {y,h} = Segni.riquadro(s,testo.children.length);
      Object.assign(sfondo.attrs,{y:String(y),height:String(h)});
    }
  }
}

function ripristina(scena, vettore) {
  const occupati = new Set(scena.segni.map(s => s.id));
  for (const [i,s] of scena.segni.entries()) {
    if (!Segni.haTesto(s)) continue;
    const m = marcato.exec(s.id);
    if (!m) continue;
    const h = Number(m[1].replace('_', '.'));
    if (h < 1 || h > 2 || h === Segni.INTERLINEA_BASE) continue;
    if (!occupati.has(m[2])) {
      occupati.delete(s.id);
      occupati.add(m[2]);
      s.id = m[2];
    }
    if (s.lineHeight !== undefined) continue;
    const svg = gruppoTesto(vettore,scena,i);
    // I renderer che conoscono l'interlinea scrivono y assoluti. Un loro
    // ritorno al valore di base può aver mantenuto nella scena il vecchio ID.
    if (svg?.testo.children.every(r => Object.hasOwn(r.attrs,'y') && !Object.hasOwn(r.attrs,'dy'))) continue;
    s.lineHeight = h;
    if (svg) allineaVettore(s,svg);
  }
}

module.exports = { codifica, ripristina };
