(function(){
  'use strict';
  const api = window.vault?.promemoria;
  if (!api) return;

  const apri = document.getElementById('promemoriaBtn');
  const dialogo = document.getElementById('promemoriaDialog');
  const form = document.getElementById('promemoriaForm');
  const titolo = form.elements.titolo;
  const quando = form.elements.quando;
  const salva = form.querySelector('[type=submit]');
  const annulla = document.getElementById('promemoriaAnnulla');
  const elenco = document.getElementById('promemoriaElenco');
  const stato = document.getElementById('promemoriaStato');
  const formato = new Intl.DateTimeFormat('it-IT', {dateStyle:'medium', timeStyle:'short'});
  let id = null;
  let revisione = 0;

  function dataLocale(ms) {
    const data = new Date(ms);
    return new Date(ms - data.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  function impostaForm(voce) {
    id = voce?.id ?? null;
    titolo.value = voce?.titolo ?? '';
    quando.value = voce ? dataLocale(voce.quando) : '';
    salva.textContent = voce ? 'Salva modifica' : 'Aggiungi promemoria';
    annulla.hidden = !voce;
    stato.textContent = '';
  }
  function bottone(icona, nome, azione) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tbtn';
    UiIcone.imposta(b, icona, nome);
    b.onclick = azione;
    return b;
  }
  async function aggiorna() {
    const corrente = ++revisione;
    const dati = await api.elenco();
    if (corrente !== revisione) return;
    if (!dati.ok) throw Error(dati.error);
    const scaduti = dati.elenco.filter(p => p.avvisato).length;
    apri.toggleAttribute('data-scaduti', scaduti > 0);
    apri.setAttribute('aria-label', scaduti ? `Promemoria · ${scaduti} scaduti` : 'Promemoria');
    if (!dialogo.open) return;
    elenco.replaceChildren();
    for (const voce of dati.elenco) {
      const riga = document.createElement('li');
      const testo = document.createElement('div');
      const nome = document.createElement('strong');
      const data = document.createElement('time');
      nome.textContent = voce.titolo;
      data.dateTime = new Date(voce.quando).toISOString();
      data.textContent = formato.format(voce.quando) + (voce.avvisato ? ' · Scaduto' : '');
      testo.append(nome, data);
      const modifica = bottone('pencil', 'Modifica ' + voce.titolo, () => {
        impostaForm(voce);
        titolo.focus();
      });
      const elimina = bottone('trash-2', 'Elimina ' + voce.titolo, async () => {
        elimina.disabled = true;
        try {
          const risultato = await api.elimina(voce.id);
          if (!risultato.ok) throw Error(risultato.error);
          if (id === voce.id) impostaForm();
          await aggiorna();
          titolo.focus();
          stato.textContent = 'Promemoria eliminato.';
        } catch (e) {
          errore(e);
          elimina.disabled = false;
        }
      });
      riga.append(testo, modifica, elimina);
      elenco.append(riga);
    }
    if (!dati.elenco.length) {
      const vuoto = document.createElement('li');
      vuoto.textContent = 'Nessun promemoria salvato.';
      elenco.append(vuoto);
    }
  }
  function errore(e) {
    if (dialogo.open) stato.textContent = e.message;
    else toast('Promemoria: ' + e.message, false);
  }

  apri.hidden = false;
  function apriPromemoria() {
    impostaForm();
    dialogo.showModal();
    ZainoFinestra.fuoco(dialogo);
    aggiorna().catch(errore);
  }
  apri.onclick = apriPromemoria;
  document.getElementById('noteMemoApri').onclick = () => {
    document.getElementById('noteMemoDialog').close();
    apriPromemoria();
  };
  /* Il memo (/memo): col fuoco sulla finestra (gesti 2) Invio apre ancora il promemoria, come quando il fuoco stava su «Apri
     promemoria» (/memo e Invio, senza mouse). Su un altro bottone Invio preme quello. */
  document.getElementById('noteMemoDialog').addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target === e.currentTarget) { e.preventDefault(); document.getElementById('noteMemoApri').click(); }
  });
  document.getElementById('promemoriaChiudi').onclick = () => dialogo.close();
  annulla.onclick = () => { impostaForm(); titolo.focus(); };
  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (salva.disabled) return;
    salva.disabled = true;
    try {
      const ms = new Date(quando.value).getTime();
      if (!Number.isFinite(ms) || dataLocale(ms) !== quando.value || ms <= Date.now()) {
        quando.focus();
        throw Error('Scegli una data e un’ora future valide.');
      }
      const risultato = await api.salva({id, titolo:titolo.value, quando:ms});
      if (!risultato.ok) throw Error(risultato.error);
      impostaForm();
      await aggiorna();
      titolo.focus();
      stato.textContent = 'Promemoria salvato.';
    } catch (e) { errore(e); }
    finally { salva.disabled = false; }
  });
  api.onScaduti(voci => {
    toast(voci.length === 1 ? 'Promemoria: ' + voci[0].titolo : `${voci.length} promemoria scaduti`, true);
    aggiorna().catch(errore);
  });
  aggiorna().catch(errore);
}());
