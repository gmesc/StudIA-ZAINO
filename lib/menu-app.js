'use strict';
/**
 * Il menu dell'app sul Mac: quello di serie di Electron, tranne ⌘H.
 *
 * Senza un menu suo, Electron mette il suo, dove ⌘H è «Hide»: il tasto
 * nasconde la finestra prima di arrivare alla pagina. Ma negli appunti ⌘H è
 * «titolo più piccolo» (la tabella delle scorciatoie, in Markdown e nella
 * Scrittura visuale), e col menu di serie non poteva funzionare mai. Qui
 * «Hide» resta, si sceglie col mouse, e ⌘H va all'appunto. ⌥⌘H («Hide Others»)
 * non cambia.
 *
 * ⚠️ Il ruolo 'hide' porta ⌘H con sé anche se non lo si scrive: per questo la
 * voce è fatta a mano, con l'azione e senza tasto. Il resto sono i ruoli di
 * serie, nello stesso ordine di Electron: il menu Edit in particolare serve,
 * perché sul Mac ⌘C, ⌘V, ⌘X e ⌘A arrivano alla pagina attraverso le sue voci.
 *
 * Fuori dal Mac il menu di serie non ha «Hide», e non si tocca.
 */

/** Il modello del menu, oppure null dove si tiene quello di serie. */
function modello({ mac, nome, nascondi }) {
  if (!mac) return null;
  return [
    { label: nome, submenu: [
      { role: 'about' }, { type: 'separator' },
      { role: 'services' }, { type: 'separator' },
      { label: 'Hide ' + nome, click: nascondi },
      { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' },
      { role: 'quit' },
    ] },
    { role: 'fileMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
    { role: 'help', submenu: [] },
  ];
}

/** Posa il menu: si chiama a app pronta (app.whenReady). */
function installa({ mac, app, Menu }) {
  const t = modello({ mac, nome: app.name, nascondi: () => app.hide() });
  if (t) Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

module.exports = { modello, installa };
