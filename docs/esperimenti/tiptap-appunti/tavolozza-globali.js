/* La tavolozza Tailwind di ZAINO (App/assets/interfaccia/palette.js) è uno script del
 * browser che legge PresentaColori come globale, come nell'app dove i due file si caricano
 * in fila. Qui li si mette in fila allo stesso modo: questo modulo va importato PRIMA di
 * palette.js. Nessuna copia della tavolozza: si usano i file dell'app. */
import Colori from '../../../App/assets/presentazioni/colori.js';
window.PresentaColori = Colori;
