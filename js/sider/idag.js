// «I dag» (startsiden): dagens middag stort og tydelig, kortet for å skåre gårsdagens middag,
// og resten av perioden.

import { el, tegn } from '../ui.js?v=1.1';
import { abonner, erLastet, periodeForDato, aktuellPeriode } from '../data.js?v=1.1';
import { idag, pentDato, merkedag, datoerMellom, periodeTekst } from '../dato.js?v=1.1';
import { dagInnhold, dagRad } from '../plandag.js?v=1.1';
import { skaarkort } from '../skaarkort.js?v=1.1';

export function vis(beholder) {
  function tegnSide() {
    if (!erLastet()) { tegn(beholder, el('p', {}, 'Henter …')); return; }
    const dato = idag();
    const m = merkedag(dato);
    const innhold = dagInnhold(dato);
    const rett = innhold.rett;

    const dagens = el('section', { class: 'kort dagens' },
      el('p', { class: 'overtekst' }, pentDato(dato)),
      m && el('p', {}, el('span', { class: 'merke' }, m.navn)),
      innhold.type
        ? [
          el('p', { class: 'stor' },
            innhold.emoji && el('span', { 'aria-hidden': 'true' }, `${innhold.emoji} `),
            innhold.tittel),
          innhold.deler && el('p', { class: 'dagens-deler' }, innhold.deler),
          rett && rett.notat && el('p', { class: 'dagens-notat' }, rett.notat),
          rett && rett.lenke && el('a', {
            class: 'knapp', href: rett.lenke, target: '_blank', rel: 'noopener',
          }, 'Åpne oppskriften'),
        ]
        : [
          el('p', { class: 'stor' }, 'Ingen middag planlagt'),
          el('a', { class: 'knapp primaer', href: '#plan' }, 'Gå til planen'),
        ]);

    // Resten av perioden: perioden vi er i, eller neste periode hvis vi er mellom to.
    const periode = periodeForDato(dato) || aktuellPeriode();
    let resten = null;
    if (periode && periode.slutt > dato) {
      const datoer = datoerMellom(periode.start > dato ? periode.start : dato, periode.slutt).filter((d) => d > dato);
      if (datoer.length) {
        resten = el('section', {},
          el('h2', { class: 'seksjonstittel' },
            periode.start > dato ? `Neste periode (${periodeTekst(periode.start, periode.slutt)})` : 'Resten av perioden'),
          el('div', { class: 'dagliste' }, datoer.map((d) => dagRad(d))));
      }
    }

    tegn(beholder, dagens, skaarkort(), resten);
  }

  return abonner(tegnSide);
}
