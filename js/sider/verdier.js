// «Verdier»: hoveddeler, tilbehør og grønt. Her kan man rette navn, kategori og fullkorn,
// og slette verdier som ingen retter bruker.

import { el, tegn, aapneArk, knapperad, melding } from '../ui.js?v=1.0';
import {
  abonner, erLastet, hentVerdier, antallRetterMedVerdi, finnVerdiMedNavn, oppdaterVerdi, slettVerdi,
} from '../data.js?v=1.0';
import { FELT, KATEGORIER } from '../modell.js?v=1.0';
import { verdiMerke } from '../verdivelger.js?v=1.0';

export function vis(beholder) {
  const innhold = el('div');

  function tegnAlt() {
    if (!erLastet()) { tegn(innhold, el('p', {}, 'Henter …')); return; }
    tegn(innhold, FELT.map((f) => {
      const verdier = hentVerdier(f.id);
      return el('section', { class: 'verdigruppe' },
        el('h2', {}, `${f.flertall} (${verdier.length})`),
        verdier.length === 0
          ? el('p', { class: 'hjelpetekst' }, 'Ingen ennå. De dukker opp her når du lager retter.')
          : el('div', { class: 'kort liste' }, verdier.map((v) => {
            const n = antallRetterMedVerdi(v);
            return el('button', { type: 'button', class: 'listerad', onclick: () => redigerVerdi(v) },
              el('span', { class: 'listerad-navn' }, v.navn),
              verdiMerke(f.id, v),
              el('span', { class: 'listerad-hoyre' }, `${n} ${n === 1 ? 'rett' : 'retter'}`));
          })));
    }));
  }

  tegn(beholder,
    el('a', { href: '#kartotek', class: 'tilbake' }, '‹ Kartotek'),
    el('p', {}, 'Verdiene lages automatisk når du skriver dem inn i en rett. Trykk på en verdi for å endre den.'),
    innhold);
  return abonner(tegnAlt);
}

function redigerVerdi(v) {
  const ark = aapneArk({ tittel: 'Rediger verdi' });
  const navn = el('input', { id: 'verdi-navn', type: 'text', autocomplete: 'off' });
  navn.value = v.navn;
  const feil = el('p', { class: 'feil', role: 'alert' });
  const brukt = antallRetterMedVerdi(v);

  let ekstra = null;
  if (v.felt === 'hoveddel') {
    ekstra = knapperad({
      etikett: 'Kategori', klasse: 'rutenett', verdi: v.kategori,
      valg: KATEGORIER.map((k) => ({ id: k.id, etikett: `${k.emoji} ${k.navn}` })),
    });
  } else if (v.felt === 'tilbehor') {
    ekstra = knapperad({
      etikett: 'Fullkorn', verdi: v.fullkorn ? 'ja' : 'nei',
      valg: [{ id: 'ja', etikett: '🌾 Ja, fullkorn' }, { id: 'nei', etikett: 'Nei' }],
    });
  }

  tegn(ark.kropp,
    el('div', { class: 'felt' }, el('label', { for: 'verdi-navn' }, 'Navn'), navn),
    ekstra && el('div', { class: 'felt' },
      el('p', { class: 'etikett' }, v.felt === 'hoveddel' ? 'Kategori' : 'Fullkorn'), ekstra.node),
    el('p', { class: 'hjelpetekst' }, brukt
      ? `Brukes i ${brukt} ${brukt === 1 ? 'rett' : 'retter'}. Endringer gjelder alle.`
      : 'Brukes ikke i noen retter.'),
    brukt === 0 && el('button', {
      type: 'button', class: 'knapp faretekst',
      onclick: () => {
        if (!confirm(`Slette «${v.navn}»?`)) return;
        slettVerdi(v.id);
        ark.lukk();
        melding('Verdien er slettet');
      },
    }, 'Slett verdien'));

  tegn(ark.bunn, feil, el('button', {
    type: 'button', class: 'knapp primaer bred',
    onclick: () => {
      const nyttNavn = navn.value.trim();
      if (!nyttNavn) { feil.textContent = 'Verdien trenger et navn.'; return; }
      const finnes = finnVerdiMedNavn(v.felt, nyttNavn);
      if (finnes && finnes.id !== v.id) { feil.textContent = `«${finnes.navn}» finnes allerede.`; return; }
      const endringer = { navn: nyttNavn };
      if (v.felt === 'hoveddel') endringer.kategori = ekstra.hent();
      if (v.felt === 'tilbehor') endringer.fullkorn = ekstra.hent() === 'ja';
      oppdaterVerdi(v.id, endringer);
      ark.lukk();
      melding('Verdien er lagret');
    },
  }, 'Lagre'));
}
