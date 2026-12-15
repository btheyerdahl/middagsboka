// «Innstillinger». Unntaksperioder og eksport kommer i steg 9.
// Foreløpig: en enkel test av databasen, og utlogging.

import { el, tegn } from '../ui.js';
import {
  db, doc, setDoc, onSnapshot, serverTimestamp, loggUt, innloggetBruker, feilmelding,
} from '../firebase.js';

export function vis(beholder) {
  const status = el('p', {}, 'Sjekker forbindelsen …');
  const sistSjekket = el('p', {});
  const testDok = doc(db, 'meta', 'tilkoblingstest');

  // Lytter i sanntid: trykker den andre telefonen på knappen, oppdateres teksten her også.
  const stopp = onSnapshot(testDok,
    (snap) => {
      status.textContent = '✅ Databasen virker.';
      const data = snap.data();
      if (data && data.tidspunkt) {
        const tid = data.tidspunkt.toDate().toLocaleString('nb-NO', { dateStyle: 'short', timeStyle: 'short' });
        sistSjekket.textContent = `Sist testet: ${tid}`;
      } else {
        sistSjekket.textContent = 'Ikke testet ennå.';
      }
    },
    (err) => { status.textContent = `❌ ${feilmelding(err)}`; });

  const testKnapp = el('button', {
    class: 'knapp',
    onclick: async () => {
      try {
        await setDoc(testDok, { tidspunkt: serverTimestamp() });
      } catch (err) {
        status.textContent = `❌ ${feilmelding(err)}`;
      }
    },
  }, 'Test lagring');

  const bruker = innloggetBruker();

  tegn(beholder,
    el('section', { class: 'kort' },
      el('h2', {}, 'Forbindelse'),
      status,
      sistSjekket,
      testKnapp),
    el('section', { class: 'kort' },
      el('h2', {}, 'Konto'),
      el('p', {}, `Innlogget som ${bruker ? bruker.email : '–'}`),
      el('button', { class: 'knapp', onclick: () => loggUt() }, 'Logg ut')));

  return stopp;
}
