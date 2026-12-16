// «Innstillinger»: unntaksperioder, sikkerhetskopi (eksport), forbindelsestest og utlogging.

import { el, tegn, aapneArk, melding } from '../ui.js?v=1.4';
import {
  db, doc, setDoc, onSnapshot, serverTimestamp, loggUt, innloggetBruker, feilmelding,
} from '../firebase.js?v=1.4';
import {
  abonner, erLastet, hentUnntak, lagreUnntak, slettUnntak, eksporter,
} from '../data.js?v=1.4';
import {
  idag, leggTilDager, periodeTekst, antallDager, pentDato, merkedagerForAar,
} from '../dato.js?v=1.4';
import { VERSJON } from '../versjon.js?v=1.4';

export function vis(beholder) {
  const unntaksliste = el('div');

  function tegnUnntak() {
    if (!erLastet()) { tegn(unntaksliste, el('p', {}, 'Henter …')); return; }
    const alle = hentUnntak();
    const iDag = idag();
    const kommende = alle.filter((u) => u.slutt >= iDag);
    const tidligere = alle.filter((u) => u.slutt < iDag).reverse();
    const rad = (u) => el('button', { type: 'button', class: 'listerad', onclick: () => unntaksskjema(u) },
      el('span', { class: 'listerad-tekst' },
        el('span', { class: 'listerad-navn' }, u.navn),
        el('span', { class: 'listerad-under' }, periodeTekst(u.start, u.slutt))),
      el('span', { class: 'listerad-hoyre' }, `${antallDager(u.start, u.slutt)} dager`));
    tegn(unntaksliste,
      alle.length === 0 && el('p', { class: 'hjelpetekst' }, 'Ingen unntaksperioder ennå.'),
      kommende.length > 0 && el('div', { class: 'kort liste' }, kommende.map(rad)),
      tidligere.length > 0 && el('details', { class: 'tidligere' },
        el('summary', {}, `Tidligere (${tidligere.length})`),
        el('div', { class: 'kort liste' }, tidligere.map(rad))));
  }

  // ---------- Forbindelse ----------
  const status = el('p', {}, 'Sjekker forbindelsen …');
  const sistSjekket = el('p', {});
  const testDok = doc(db, 'meta', 'tilkoblingstest');

  // Lytter i sanntid: trykker den andre telefonen på knappen, oppdateres teksten her også.
  const stoppTest = onSnapshot(testDok,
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
    type: 'button', class: 'knapp sekundaer',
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
      el('h2', {}, 'Unntaksperioder'),
      el('p', {}, 'For jul, påske, ferier og lignende. Middagene i disse periodene telles ikke med '
        + 'i kostholdsstatusen, og forslagene tar ikke hensyn til kostrådene der.'),
      unntaksliste,
      el('button', { type: 'button', class: 'knapp primaer bred', onclick: () => unntaksskjema() },
        '+ Ny unntaksperiode')),
    el('section', { class: 'kort' },
      el('h2', {}, 'Sikkerhetskopi'),
      el('p', {}, 'Lagrer alle retter, verdier, planer og perioder i én fil. '
        + 'På iPhone velger du «Arkiver i Filer» for å ta vare på den.'),
      el('button', { type: 'button', class: 'knapp bred', onclick: lastNedKopi }, 'Lag sikkerhetskopi')),
    el('section', { class: 'kort' },
      el('h2', {}, 'Forbindelse'),
      status,
      sistSjekket,
      testKnapp),
    el('section', { class: 'kort' },
      el('h2', {}, 'Konto'),
      el('p', {}, `Innlogget som ${bruker ? bruker.email : '–'}`),
      // Bruker-ID-en må stå i sikkerhetsreglene (firestore.rules) for at kontoen skal få tilgang.
      bruker && el('p', { class: 'hjelpetekst bruker-id' }, 'Bruker-ID: ', el('span', { class: 'kode' }, bruker.uid)),
      el('button', { type: 'button', class: 'knapp', onclick: () => loggUt() }, 'Logg ut')),
    el('p', { class: 'hjelpetekst versjon' }, `Middagsboka versjon ${VERSJON}`));

  const stoppData = abonner(tegnUnntak);
  return () => { stoppTest(); stoppData(); };
}

// ---------- Sikkerhetskopi ----------

async function lastNedKopi() {
  if (!erLastet()) { melding('Vent litt, data hentes fortsatt'); return; }
  const tekst = JSON.stringify(eksporter(), null, 2);
  const filnavn = `middagsboka-${idag()}.json`;
  const fil = new File([tekst], filnavn, { type: 'application/json' });

  // På iPhone åpner dette delingsmenyen, der man kan velge «Arkiver i Filer».
  if (navigator.canShare && navigator.canShare({ files: [fil] })) {
    try {
      await navigator.share({ files: [fil], title: 'Middagsboka sikkerhetskopi' });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return; // brukeren lukket menyen
    }
  }
  // Ellers: vanlig nedlasting.
  const url = URL.createObjectURL(fil);
  const lenke = el('a', { href: url, download: filnavn });
  document.body.append(lenke);
  lenke.click();
  lenke.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  melding('Sikkerhetskopien er lastet ned');
}

// ---------- Ny eller endret unntaksperiode ----------

// Forslag til datoer når man trykker på et navn. Gir { start, slutt } eller null.
function forslagFor(navn) {
  const iDag = idag();
  const aar = Number(iDag.slice(0, 4));
  if (navn === 'Jul') {
    // Julaften til og med nyttårsdag. 1. januar hører til julen som nettopp var.
    const a = iDag <= `${aar}-01-01` ? aar - 1 : aar;
    return { start: `${a}-12-24`, slutt: `${a + 1}-01-01` };
  }
  if (navn === 'Påske') {
    // Palmesøndag til og med 2. påskedag.
    for (const a of [aar, aar + 1]) {
      const dager = Object.entries(merkedagerForAar(a));
      const start = dager.find(([, m]) => m.navn === 'Palmesøndag')[0];
      const slutt = dager.find(([, m]) => m.navn === '2. påskedag')[0];
      if (slutt >= iDag) return { start, slutt };
    }
  }
  return null;
}

const NAVNEFORSLAG = ['Jul', 'Påske', 'Vinterferie', 'Sommerferie', 'Høstferie'];

function unntaksskjema(unntak = null) {
  const ark = aapneArk({ tittel: unntak ? 'Endre unntaksperiode' : 'Ny unntaksperiode' });
  const alle = hentUnntak();

  const start = unntak ? unntak.start : idag();
  const slutt = unntak ? unntak.slutt : leggTilDager(start, 6);

  const navnInput = el('input', {
    id: 'unntak-navn', type: 'text', autocomplete: 'off', placeholder: 'For eksempel Sommerferie',
  });
  navnInput.value = unntak ? unntak.navn : '';
  const startInput = el('input', { id: 'unntak-start', type: 'date', value: start });
  const sluttInput = el('input', { id: 'unntak-slutt', type: 'date', value: slutt });
  const startTekst = el('p', { class: 'hjelpetekst' });
  const sluttTekst = el('p', { class: 'hjelpetekst' });
  const feil = el('p', { class: 'feil', role: 'alert' });

  function oppdaterTekster() {
    startTekst.textContent = startInput.value ? pentDato(startInput.value) : '';
    sluttTekst.textContent = sluttInput.value && startInput.value && sluttInput.value >= startInput.value
      ? `${pentDato(sluttInput.value)} · ${antallDager(startInput.value, sluttInput.value)} dager`
      : '';
  }
  // Flytter man startdatoen, følger sluttdatoen med, så lengden beholdes.
  let forrigeStart = start;
  startInput.addEventListener('change', () => {
    if (startInput.value && sluttInput.value && forrigeStart) {
      const lengde = antallDager(forrigeStart, sluttInput.value);
      if (lengde > 0) sluttInput.value = leggTilDager(startInput.value, lengde - 1);
    }
    forrigeStart = startInput.value;
    oppdaterTekster();
  });
  sluttInput.addEventListener('change', oppdaterTekster);
  oppdaterTekster();

  // Hurtigvalg for navn. Jul og påske fyller også inn datoene.
  const hurtigvalg = el('div', { class: 'knapperad navneforslag', role: 'group', 'aria-label': 'Forslag til navn' },
    NAVNEFORSLAG.map((navn) => el('button', {
      type: 'button', class: 'brikke',
      onclick: () => {
        navnInput.value = navn;
        const f = forslagFor(navn);
        if (f) {
          startInput.value = f.start;
          sluttInput.value = f.slutt;
          forrigeStart = f.start;
          oppdaterTekster();
        }
      },
    }, navn)));

  tegn(ark.kropp,
    el('div', { class: 'felt' }, el('label', { for: 'unntak-navn' }, 'Navn'), navnInput),
    !unntak && hurtigvalg,
    el('div', { class: 'felt' }, el('label', { for: 'unntak-start' }, 'Første dag'), startInput, startTekst),
    el('div', { class: 'felt' }, el('label', { for: 'unntak-slutt' }, 'Siste dag'), sluttInput, sluttTekst),
    unntak && el('p', { class: 'hjelpetekst' },
      'Sletter du perioden, blir middagene liggende, og de telles med i kostholdet igjen.'),
    unntak && el('button', {
      type: 'button', class: 'knapp faretekst',
      onclick: () => {
        if (!confirm(`Slette unntaksperioden «${unntak.navn}»?`)) return;
        slettUnntak(unntak.id);
        ark.lukk();
        melding('Unntaksperioden er slettet');
      },
    }, 'Slett unntaksperioden'));

  tegn(ark.bunn, feil, el('button', {
    type: 'button', class: 'knapp primaer bred',
    onclick: () => {
      const navn = navnInput.value.trim().replace(/\s+/g, ' ');
      const s = startInput.value;
      const e = sluttInput.value;
      if (!navn) { feil.textContent = 'Gi perioden et navn.'; navnInput.focus(); return; }
      if (!s || !e) { feil.textContent = 'Velg både første og siste dag.'; return; }
      if (e < s) { feil.textContent = 'Siste dag kan ikke være før første dag.'; return; }
      const kollisjon = alle.find((u) => u.id !== (unntak && unntak.id) && !(e < u.start || s > u.slutt));
      if (kollisjon) {
        feil.textContent = `Overlapper med «${kollisjon.navn}» (${periodeTekst(kollisjon.start, kollisjon.slutt)})`;
        return;
      }
      lagreUnntak(unntak && unntak.id, { navn: navn.charAt(0).toUpperCase() + navn.slice(1), start: s, slutt: e });
      ark.lukk();
      melding(unntak ? 'Unntaksperioden er endret' : 'Unntaksperioden er laget');
    },
  }, unntak ? 'Lagre' : 'Lag unntaksperiode'));
}
