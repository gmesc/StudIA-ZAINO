'use strict';
const { randomUUID } = require('node:crypto');
const Segni = require('../App/assets/fonti/annotazioni');

// La 1.5 assegna un nuovo ID alla figura ad ogni applicazione, ma conserva
// l'ID dei suoi segni. La codifica v1 segue il testo nelle copie della figura.
const prefisso = 'zaino-lh1-';
const marcato = /^zaino-lh1-([12](?:_\d+)?)--([-\w]+)$/;

function leggiId(id) {
  const m = marcato.exec(id);
  if (!m) return;
  const lineHeight = Number(m[1].replace('_', '.'));
  if (lineHeight >= 1 && lineHeight <= 2 && lineHeight !== Segni.INTERLINEA_BASE)
    return {id:m[2],lineHeight};
}

function codifica(scena) {
  const occupati = new Set(scena.segni.map(s => s.id));
  let aggiornata = false;
  const segni = scena.segni.map(segno => {
    if (segno.lineHeight === undefined) return segno;
    const prima = leggiId(segno.id);
    if (prima?.lineHeight === segno.lineHeight) return segno;
    const inizio = prefisso + String(segno.lineHeight).replace('.', '_') + '--';
    let id = inizio + (prima?.id ?? segno.id);
    // Il modello storico accetta al massimo 80 caratteri. Gli UUID creati
    // dall'editor ci stanno. Per gli altri ID si riserva un alias libero.
    while (id.length > 80 || occupati.has(id)) id = inizio + randomUUID();
    occupati.add(id);
    aggiornata = true;
    return {...segno,id};
  });
  return aggiornata ? {...scena,segni} : scena;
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
    const m = leggiId(s.id);
    if (!m) continue;
    if (!occupati.has(m.id)) {
      occupati.delete(s.id);
      occupati.add(m.id);
      s.id = m.id;
    }
    if (s.lineHeight !== undefined) continue;
    const svg = gruppoTesto(vettore,scena,i);
    // I renderer che conoscono l'interlinea scrivono y assoluti. Un loro
    // ritorno al valore di base può aver mantenuto nella scena il vecchio ID.
    const passoBase = Segni.passoRiga(s);
    if (svg?.testo.children.every((r,i) =>
      Number(r.attrs.y) === i*passoBase && !Object.hasOwn(r.attrs,'dy'))) continue;
    s.lineHeight = m.lineHeight;
    if (svg) allineaVettore(s,svg);
  }
}

module.exports = { codifica, ripristina };
