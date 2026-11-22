'use strict';

// Electron assegna il lock al profilo selezionato prima di questa chiamata.
function avvia(app, finestra, crea) {
  if (!app.requestSingleInstanceLock()) {
    app.quit();
    return false;
  }
  app.on('second-instance', () => app.whenReady().then(() => {
    let banco = finestra();
    if (!banco || banco.isDestroyed()) banco = crea();
    if (banco.isMinimized()) banco.restore();
    banco.show();
    banco.focus();
  }));
  return true;
}
module.exports = { avvia };
