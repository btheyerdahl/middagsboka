// «Ingredienser»: alle ingredienser, gruppert etter kategori. Her kan man rette navn og kategori,
// slette ingredienser som ingen retter bruker, og lage og endre egne kategorier.

import { el, tegn, aapneArk, knapperad, melding } from '../ui.js?v=1.3';
import {
  abonner, erLastet, hentVerdier, antallRetterMedVerdi, finnVerdiMedNavn, oppdaterVerdi, slettVerdi,
  hentKategorier, hentKategori, antallVerdierMedKategori, lagreKategori, slettKategori,
} from '../data.js?v=1.3';
import { normaliser, TELLER } from '../modell.js?v=1.3';
import { kategorivelger } from '../verdivelger.js?v=1.3';

let sokTekst = '';

export function vis(beholder) {
  const innhold = el('div');
  const sok = el('input', {
    type: 'search', placeholder: 'Søk etter ingrediens', 'aria-label': 'Søk etter ingrediens', autocomplete: 'off',
  });
  sok.value = sokTekst;
  sok.addEventListener('input', () => { sokTekst = sok.value; tegnAlt(); });

  function tegnAlt() {
    if (!erLastet()) { tegn(innhold, el('p', {}, 'Henter …')); return; }
    const s = normaliser(sokTekst);
    const alle = hentVerdier().filter((v) => !s || normaliser(v.navn).includes(s));
    const kategorier = [...hentKategorier(), hentKategori(null)];
    const grupper = kategorier.map((k) => ({
      k, verdier: alle.filter((v) => hentKategori(v.kategori).id === k.id),
    })).filter((g) => g.verdier.length);

    const egne = hentKategorier().filter((k) => k.egen);

    tegn(innhold,
      grupper.length === 0 && el('p', { class: 'hjelpetekst' },
        s ? 'Ingen ingredienser passer søket.' : 'Ingen ingredienser ennå. De dukker opp her når du lager retter.'),
      grupper.map(({ k, verdier }) => el('section', { class: 'verdigruppe' },
        el('h2', {}, `${k.emoji} ${k.navn} (${verdier.length})`),
        el('div', { class: 'kort liste' }, verdier.map((v) => {
          const n = antallRetterMedVerdi(v);
          return el('button', { type: 'button', class: 'listerad', onclick: () => redigerVerdi(v) },
            el('span', { class: 'listerad-navn' }, v.navn),
            el('span', { class: 'listerad-hoyre' }, `${n} ${n === 1 ? 'rett' : 'retter'}`));
        })))),
      !s && el('section', { class: 'verdigruppe' },
        el('h2', {}, 'Egne kategorier'),
        egne.length === 0
          ? el('p', { class: 'hjelpetekst' }, 'Ingen egne kategorier ennå.')
          : el('div', { class: 'kort liste' }, egne.map((k) => {
            const n = antallVerdierMedKategori(k.id);
            const teller = TELLER.find((t) => t.id === k.teller);
            return el('button', { type: 'button', class: 'listerad', onclick: () => redigerKategori(k) },
              el('span', { class: 'listerad-tekst' },
                el('span', { class: 'listerad-navn' }, `${k.emoji} ${k.navn}`),
                teller && el('span', { class: 'listerad-under' }, `Teller som ${teller.navn.slice(3).toLowerCase()}`)),
              el('span', { class: 'listerad-hoyre' }, `${n} ${n === 1 ? 'ingrediens' : 'ingredienser'}`));
          })),
        el('button', { type: 'button', class: 'knapp bred sekundaer', onclick: () => redigerKategori(null) },
          '+ Ny kategori')));
  }

  tegn(beholder,
    el('a', { href: '#kartotek', class: 'tilbake' }, '‹ Kartotek'),
    el('p', {}, 'Ingrediensene lages når du skriver dem inn i en rett. Trykk på en ingrediens for å endre den.'),
    sok,
    innhold);
  return abonner(tegnAlt);
}

function redigerVerdi(v) {
  const ark = aapneArk({ tittel: 'Rediger ingrediens' });
  const navn = el('input', { id: 'verdi-navn', type: 'text', autocomplete: 'off' });
  navn.value = v.navn;
  const feil = el('p', { class: 'feil', role: 'alert' });
  const brukt = antallRetterMedVerdi(v);
  let valgtKategori = v.kategori || null;

  tegn(ark.kropp,
    el('div', { class: 'felt' }, el('label', { for: 'verdi-navn' }, 'Navn'), navn),
    el('div', { class: 'felt' },
      el('p', { class: 'etikett' }, 'Kategori'),
      kategorivelger({ valgt: valgtKategori, vedValg: (id) => { valgtKategori = id; } })),
    el('p', { class: 'hjelpetekst' }, brukt
      ? `Brukes i ${brukt} ${brukt === 1 ? 'rett' : 'retter'}. Endringer gjelder alle.`
      : 'Brukes ikke i noen retter.'),
    brukt === 0 && el('button', {
      type: 'button', class: 'knapp faretekst',
      onclick: () => {
        if (!confirm(`Slette «${v.navn}»?`)) return;
        slettVerdi(v.id);
        ark.lukk();
        melding('Ingrediensen er slettet');
      },
    }, 'Slett ingrediensen'));

  tegn(ark.bunn, feil, el('button', {
    type: 'button', class: 'knapp primaer bred',
    onclick: () => {
      const nyttNavn = navn.value.trim();
      if (!nyttNavn) { feil.textContent = 'Ingrediensen trenger et navn.'; return; }
      const finnes = finnVerdiMedNavn(nyttNavn);
      if (finnes && finnes.id !== v.id) { feil.textContent = `«${finnes.navn}» finnes allerede.`; return; }
      oppdaterVerdi(v.id, { navn: nyttNavn, kategori: valgtKategori });
      ark.lukk();
      melding('Ingrediensen er lagret');
    },
  }, 'Lagre'));
}

function redigerKategori(k) {
  const ark = aapneArk({ tittel: k ? 'Endre kategori' : 'Ny kategori' });
  const navn = el('input', { id: 'kat-navn', type: 'text', autocomplete: 'off', autocapitalize: 'sentences', placeholder: 'F.eks. Skalldyr' });
  navn.value = k ? k.navn : '';
  const emoji = el('input', { id: 'kat-emoji', type: 'text', autocomplete: 'off', class: 'emojifelt', placeholder: '🏷️' });
  emoji.value = k ? k.emoji : '';
  const teller = knapperad({
    etikett: 'Teller i kostholdet som',
    verdi: (k && k.teller) || 'ingen',
    valg: TELLER.map((t) => ({ id: t.id, etikett: t.navn })),
  });
  const feil = el('p', { class: 'feil', role: 'alert' });
  const brukt = k ? antallVerdierMedKategori(k.id) : 0;

  tegn(ark.kropp,
    el('div', { class: 'felt' }, el('label', { for: 'kat-navn' }, 'Navn'), navn),
    el('div', { class: 'felt' }, el('label', { for: 'kat-emoji' }, 'Emoji (valgfritt)'), emoji),
    el('div', { class: 'felt' }, el('p', { class: 'etikett' }, 'Teller i kostholdet som'), teller.node),
    el('p', { class: 'hjelpetekst' }, '«Grønt» gir 🥦 og «Fullkorn» gir 🌾 i statuslinjen under planen.'),
    k && el('p', { class: 'hjelpetekst' }, brukt
      ? `${brukt} ${brukt === 1 ? 'ingrediens har' : 'ingredienser har'} denne kategorien, så den kan ikke slettes.`
      : 'Ingen ingredienser har denne kategorien.'),
    k && brukt === 0 && el('button', {
      type: 'button', class: 'knapp faretekst',
      onclick: () => {
        if (!confirm(`Slette kategorien «${k.navn}»?`)) return;
        slettKategori(k.id);
        ark.lukk();
        melding('Kategorien er slettet');
      },
    }, 'Slett kategorien'));

  tegn(ark.bunn, feil, el('button', {
    type: 'button', class: 'knapp primaer bred',
    onclick: () => {
      const n = navn.value.trim();
      if (!n) { feil.textContent = 'Kategorien trenger et navn.'; return; }
      const finnes = hentKategorier().find((x) => normaliser(x.navn) === normaliser(n));
      if (finnes && (!k || finnes.id !== k.id)) { feil.textContent = `Kategorien «${finnes.navn}» finnes allerede.`; return; }
      const t = teller.hent();
      lagreKategori(k && k.id, { navn: n, emoji: emoji.value, teller: t === 'ingen' ? null : t });
      ark.lukk();
      melding(k ? 'Kategorien er lagret' : 'Kategorien er laget');
    },
  }, k ? 'Lagre' : 'Lag kategori'));
}

