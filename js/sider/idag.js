// «I dag»: dagens middag og resten av perioden. Bygges ut i steg 3.

import { el, tegn } from '../ui.js';
import { idag, pentDato, merkedag, dagtype } from '../dato.js';

export function vis(beholder) {
  const dato = idag();
  const m = merkedag(dato);
  tegn(beholder,
    el('section', { class: 'kort dagens' },
      el('p', { class: 'overtekst' }, pentDato(dato)),
      m && el('p', { class: 'merkelapp' }, m.navn),
      el('p', { class: 'stor' }, 'Ingen middag planlagt ennå'),
      el('p', {}, `I dag er det ${dagtype(dato)}. Planlegging kommer i et senere steg.`)));
}
